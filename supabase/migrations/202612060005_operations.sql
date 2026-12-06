create function ls_private.audit(p_action text,p_type text,p_id uuid,p_metadata jsonb default '{}') returns void
language sql security definer set search_path='' as $$
  insert into public.admin_audit_logs(admin_id,action,entity_type,entity_id,metadata) values(auth.uid(),p_action,p_type,p_id,p_metadata)
$$;

create function public.admin_operation(p_op text,p_id uuid default null,p_data jsonb default '{}') returns void
language plpgsql security definer set search_path='' as $$
declare c public.courses; f text; target uuid := p_id;
begin
  if not ls_private.role('admin') then raise exception 'Access denied'; end if;
  case p_op
    when 'approve','reject','archive' then
      select * into c from public.courses where id=p_id for update;
      if c.id is null then raise exception 'Course not found'; end if;
      if p_op='archive' then
        update public.courses set status='archived',reviewed_by=auth.uid() where id=p_id;
      else
        if c.status<>'pending_review' then raise exception 'Course is not pending review'; end if;
        if p_op='approve' then
          update public.course_versions set sealed_at=now() where id=c.working_version_id;
          update public.courses set status='published',published_version_id=working_version_id,reviewed_by=auth.uid(),published_at=now(),review_feedback=null where id=p_id;
        else
          f := trim(p_data->>'feedback');
          if f is null or length(f) not between 1 and 2000 then raise exception 'Explain what the instructor should revise'; end if;
          update public.courses set status='rejected',reviewed_by=auth.uid(),review_feedback=f where id=p_id;
        end if;
      end if;
      perform ls_private.audit(p_op,'course',p_id,jsonb_build_object('feedback',f));
    when 'grant-instructor','remove-instructor','suspend','reactivate' then
      perform pg_advisory_xact_lock(920524);
      if not ls_private.role('admin') then raise exception 'Access denied'; end if;
      if not exists(select 1 from public.profiles where id=p_id) then raise exception 'User not found'; end if;
      if p_op='grant-instructor' then
        insert into public.user_roles(user_id,role) values(p_id,'instructor') on conflict do nothing;
      elsif p_op='remove-instructor' then
        delete from public.user_roles where user_id=p_id and role='instructor';
      elsif p_op='suspend' then
        if exists(select 1 from public.user_roles where user_id=p_id and role='admin') and
           not exists(select 1 from public.user_roles r join public.profiles p on p.id=r.user_id
             where r.role='admin' and p.suspended_at is null and p.id<>p_id) then
          raise exception 'The final active administrator cannot be suspended';
        end if;
        update public.profiles set suspended_at=now() where id=p_id;
      else
        update public.profiles set suspended_at=null where id=p_id;
      end if;
      perform ls_private.audit(p_op,'user',p_id);
    when 'category-save','category-delete' then
      if p_op='category-delete' then
        if exists(select 1 from public.course_versions where category_id=p_id) then raise exception 'This category is in use'; end if;
        delete from public.categories where id=p_id;
      elsif p_id is null then
        insert into public.categories(name,slug,description) values(trim(p_data->>'name'),p_data->>'slug',coalesce(p_data->>'description','')) returning id into target;
      else
        update public.categories set name=trim(p_data->>'name'),slug=p_data->>'slug',description=coalesce(p_data->>'description','') where id=p_id;
      end if;
      perform ls_private.audit(p_op,'category',target);
    when 'review-hide','review-show' then
      update public.course_reviews set hidden=(p_op='review-hide') where id=p_id;
      if not found then raise exception 'Review not found'; end if;
      perform ls_private.audit(p_op,'review',p_id);
    else raise exception 'Unknown administrative action';
  end case;
end $$;

create function public.admin_users(p_query text default '',p_role text default '',p_page int default 1)
returns jsonb language sql stable security definer set search_path='' as $$
  with users as (
    select p.id,p.full_name,p.created_at,p.suspended_at,u.email,u.last_sign_in_at,
      array(select role from public.user_roles r where r.user_id=p.id) roles
    from public.profiles p join auth.users u on u.id=p.id
    where ls_private.role('admin') and
      (p_query='' or position(lower(left(p_query,120)) in lower(p.full_name||' '||coalesce(u.email,'')))>0) and
      (p_role='' or exists(select 1 from public.user_roles r where r.user_id=p.id and r.role::text=p_role))
  )
  select jsonb_build_object('total',(select count(*) from users),'items',
    coalesce((select jsonb_agg(to_jsonb(page)) from
      (select * from users order by created_at desc,id limit 25 offset (least(greatest(p_page,1),10000)-1)*25) page),'[]'))
$$;

create function public.dashboard_stats(p_kind text) returns jsonb language sql stable security definer set search_path='' as $$
  with course_rows as (
    select c.id,c.status,c.published_version_id from public.courses c
    where (p_kind='admin' and ls_private.role('admin')) or (p_kind='instructor' and ls_private.owns(c.id))
  ), enrollment_rows as (
    select e.* from public.enrollments e where e.course_id in (select id from course_rows)
  )
  select jsonb_build_object(
    'users',case when p_kind='admin' and ls_private.role('admin') then (select count(*) from public.profiles) else 0 end,
    'students',case when p_kind='admin' and ls_private.role('admin') then (select count(*) from public.user_roles where role='student') else 0 end,
    'instructors',case when p_kind='admin' and ls_private.role('admin') then (select count(*) from public.user_roles where role='instructor') else 0 end,
    'courses',(select count(*) from course_rows),'published',(select count(*) from course_rows where published_version_id is not null and status<>'archived'),
    'pending',(select count(*) from course_rows where status='pending_review'),'enrollments',(select count(*) from enrollment_rows where status<>'revoked'),
    'orders',case when p_kind='admin' and ls_private.role('admin') then (select count(*) from public.orders where status in ('paid','partially_refunded','refunded')) else 0 end,
    'gross',coalesce((select jsonb_agg(to_jsonb(g)) from (
      select i.currency,sum(i.unit_price_amount) amount from public.order_items i join public.orders o on o.id=i.order_id
      where o.status in ('paid','partially_refunded','refunded') and i.course_id in (select id from course_rows) group by i.currency) g),'[]'),
    'recent',coalesce((select jsonb_agg(to_jsonb(r)) from (
      select e.id,e.course_id,e.enrolled_at,e.status,v.title,p.full_name from enrollment_rows e
      join public.course_versions v on v.id=e.version_id join public.profiles p on p.id=e.student_id
      order by e.enrolled_at desc limit 25) r),'[]'))
$$;

create function public.student_courses() returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(to_jsonb(row) order by row.last_activity desc),'[]') from (
    select e.id,e.course_id,e.version_id,e.status,e.enrolled_at,e.completed_at,c.slug,v.title,v.thumbnail_path,p.full_name instructor,
      coalesce((select count(*) filter(where lp.completed_at is not null)*100/nullif(count(*),0)
        from public.lessons l left join public.lesson_progress lp on lp.lesson_id=l.id and lp.enrollment_id=e.id
        where l.version_id=e.version_id and l.is_required),0) progress,
      coalesce((select max(updated_at) from public.lesson_progress where enrollment_id=e.id),e.enrolled_at) last_activity,
      coalesce((select l.id from public.lesson_progress lp join public.lessons l on l.id=lp.lesson_id
        where lp.enrollment_id=e.id order by lp.updated_at desc limit 1),
        (select l.id from public.lessons l join public.course_sections s on s.id=l.section_id
         where l.version_id=e.version_id order by s.position,l.position limit 1)) lesson_id
    from public.enrollments e join public.courses c on c.id=e.course_id join public.course_versions v on v.id=e.version_id
    join public.profiles p on p.id=c.instructor_id where e.student_id=auth.uid() and ls_private.active() and e.status<>'revoked'
  ) row
$$;

create function ls_private.check_completion(p_enrollment uuid) returns boolean language plpgsql security definer set search_path='' as $$
declare e public.enrollments;
begin
  select * into e from public.enrollments where id=p_enrollment for update;
  if e.status='completed' then return true; end if;
  if e.status<>'active' or not exists(select 1 from public.lessons where version_id=e.version_id and is_required)
    or exists(select 1 from public.lessons l where l.version_id=e.version_id and l.is_required
      and not exists(select 1 from public.lesson_progress p where p.enrollment_id=e.id and p.lesson_id=l.id and p.completed_at is not null))
    or exists(select 1 from public.quizzes q where q.version_id=e.version_id and q.is_final_assessment and q.is_published
      and not exists(select 1 from public.quiz_attempts a where a.quiz_id=q.id and a.enrollment_id=e.id and a.passed))
  then return false; end if;
  update public.enrollments set status='completed',completed_at=now() where id=e.id;
  insert into public.certificates(enrollment_id,student_name,course_title)
    select e.id,p.full_name,v.title from public.profiles p cross join public.course_versions v
    where p.id=e.student_id and v.id=e.version_id on conflict (enrollment_id) do nothing;
  return true;
end $$;

create function public.save_progress(p_lesson uuid,p_position int default null,p_complete boolean default false)
returns boolean language plpgsql security definer set search_path='' as $$
declare l public.lessons; e public.enrollments;
begin
  select * into l from public.lessons where id=p_lesson;
  select * into e from public.enrollments where version_id=l.version_id and student_id=auth.uid() and status in ('active','completed') for update;
  if e.id is null or not ls_private.active() then raise exception 'An active enrollment is required'; end if;
  if p_complete and l.lesson_type='quiz' then raise exception 'Pass the quiz to complete the lesson'; end if;
  if p_position is not null and (l.lesson_type<>'video' or p_position<0 or p_position>86400) then raise exception 'Invalid video position'; end if;
  insert into public.lesson_progress(enrollment_id,lesson_id,version_id,last_position_seconds,completed_at)
    values(e.id,p_lesson,e.version_id,coalesce(p_position,0),case when p_complete then now() end)
    on conflict (enrollment_id,lesson_id) do update set last_position_seconds=coalesce(p_position,lesson_progress.last_position_seconds),
      completed_at=coalesce(lesson_progress.completed_at,excluded.completed_at),updated_at=now();
  return ls_private.check_completion(e.id);
end $$;

create function public.submit_quiz(p_quiz uuid,p_answers jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare q public.quizzes; e public.enrollments; a uuid; n int; total int := 0; earned int := 0; points int;
  x record; submitted uuid[]; passed boolean; result jsonb := '[]';
begin
  select * into q from public.quizzes where id=p_quiz and is_published;
  select * into e from public.enrollments where version_id=q.version_id and student_id=auth.uid() and status in ('active','completed') for update;
  if e.id is null or not ls_private.active() then raise exception 'An active enrollment is required'; end if;
  if jsonb_typeof(p_answers)<>'object' or octet_length(p_answers::text)>25000 then raise exception 'Invalid answers'; end if;
  select count(*)+1 into n from public.quiz_attempts where quiz_id=q.id and enrollment_id=e.id;
  if n>q.attempts_allowed then raise exception 'No attempts remaining'; end if;
  for x in select t.*,k.correct_option_ids from public.questions t join public.question_answer_keys k on k.question_id=t.id where t.quiz_id=q.id order by position loop
    submitted := array(select distinct value::uuid from jsonb_array_elements_text(coalesce(p_answers->x.id::text,'[]')));
    if exists(select 1 from unnest(submitted) as s(id) where not exists(select 1 from public.question_options o where o.id=s.id and o.question_id=x.id))
      or (x.question_type<>'multiple_choice' and cardinality(submitted)>1) then raise exception 'Invalid answer option'; end if;
    points := case when submitted @> x.correct_option_ids and submitted <@ x.correct_option_ids then x.points else 0 end;
    total := total+x.points;
    earned := earned+points;
    result := result||jsonb_build_array(jsonb_build_object('question_id',x.id,'submitted',submitted,'awarded',points));
  end loop;
  if total=0 then raise exception 'This quiz has no questions'; end if;
  passed := earned*100>=q.passing_percentage*total;
  insert into public.quiz_attempts(quiz_id,enrollment_id,version_id,attempt_number,score,maximum_score,passed)
  values(q.id,e.id,e.version_id,n,earned,total,passed) returning id into a;
  insert into public.quiz_attempt_answers(attempt_id,question_id,submitted_option_ids,awarded_points)
  select a,(v->>'question_id')::uuid,array(select jsonb_array_elements_text(v->'submitted')::uuid),(v->>'awarded')::int
  from jsonb_array_elements(result) v;
  if passed then
    insert into public.lesson_progress(enrollment_id,lesson_id,version_id,completed_at) values(e.id,q.lesson_id,e.version_id,now())
    on conflict(enrollment_id,lesson_id) do update set completed_at=coalesce(lesson_progress.completed_at,excluded.completed_at),updated_at=now();
    perform ls_private.check_completion(e.id);
  end if;
  return jsonb_build_object('score',earned,'maximum_score',total,'passed',passed,'attempt',n);
end $$;

create function public.write_review(p_course uuid,p_rating int,p_text text) returns void language plpgsql security definer set search_path='' as $$
begin
  if not ls_private.learns(p_course) then raise exception 'An active enrollment is required'; end if;
  insert into public.course_reviews(course_id,student_id,rating,review_text) values(p_course,auth.uid(),p_rating,trim(p_text))
  on conflict(course_id,student_id) do update set rating=excluded.rating,review_text=excluded.review_text;
end $$;

revoke execute on function public.admin_operation(text,uuid,jsonb), public.admin_users(text,text,int), public.dashboard_stats(text),
  public.student_courses(),public.save_progress(uuid,int,boolean),public.submit_quiz(uuid,jsonb),public.write_review(uuid,int,text) from public,anon,authenticated;
grant execute on function public.admin_operation(text,uuid,jsonb), public.admin_users(text,text,int), public.dashboard_stats(text),
  public.student_courses(),public.save_progress(uuid,int,boolean),public.submit_quiz(uuid,jsonb),public.write_review(uuid,int,text) to authenticated;
