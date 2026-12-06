create function ls_private.clone_version(p_source uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare v uuid; s record; l record; q record; x record; o record;
  new_section uuid; new_lesson uuid; new_quiz uuid; new_question uuid; new_option uuid; keys uuid[];
begin
  insert into public.course_versions(course_id,title,description,thumbnail_path,difficulty_level,language,category_id,price_amount,currency,learning_outcomes,requirements)
  select course_id,title,description,thumbnail_path,difficulty_level,language,category_id,price_amount,currency,learning_outcomes,requirements
  from public.course_versions where id=p_source returning id into v;
  for s in select * from public.course_sections where version_id=p_source loop
    insert into public.course_sections(version_id,title,description,position) values(v,s.title,s.description,s.position) returning id into new_section;
    for l in select * from public.lessons where section_id=s.id loop
      insert into public.lessons(version_id,section_id,title,description,lesson_type,content,video_path,duration_seconds,position,is_preview,is_required)
      values(v,new_section,l.title,l.description,l.lesson_type,l.content,l.video_path,l.duration_seconds,l.position,l.is_preview,l.is_required)
      returning id into new_lesson;
      insert into public.lesson_resources(lesson_id,file_name,file_path,file_type,file_size)
      select new_lesson,file_name,file_path,file_type,file_size from public.lesson_resources where lesson_id=l.id;
      for q in select * from public.quizzes where lesson_id=l.id loop
        insert into public.quizzes(version_id,lesson_id,title,description,passing_percentage,attempts_allowed,time_limit_seconds,is_final_assessment,is_published)
        values(v,new_lesson,q.title,q.description,q.passing_percentage,q.attempts_allowed,q.time_limit_seconds,q.is_final_assessment,q.is_published)
        returning id into new_quiz;
        for x in select * from public.questions where quiz_id=q.id loop
          insert into public.questions(quiz_id,question_text,question_type,points,position)
          values(new_quiz,x.question_text,x.question_type,x.points,x.position) returning id into new_question;
          keys := '{}';
          for o in select opt.*,opt.id=any(k.correct_option_ids) as correct from public.question_options opt
            join public.question_answer_keys k on k.question_id=opt.question_id where opt.question_id=x.id loop
            insert into public.question_options(question_id,option_text,position)
            values(new_question,o.option_text,o.position) returning id into new_option;
            if o.correct then keys := array_append(keys,new_option); end if;
          end loop;
          insert into public.question_answer_keys(question_id,correct_option_ids) values(new_question,keys);
        end loop;
      end loop;
    end loop;
  end loop;
  return v;
end $$;

create function public.create_course(p_title text,p_currency text) returns uuid language plpgsql security definer set search_path='' as $$
declare c uuid := gen_random_uuid(); v uuid; base text;
begin
  if not ls_private.role('instructor') then raise exception 'Access denied'; end if;
  if char_length(trim(p_title)) not between 1 and 160 then raise exception 'Enter a course title'; end if;
  base := trim(both '-' from regexp_replace(lower(left(trim(p_title),100)),'[^a-z0-9]+','-','g'));
  insert into public.courses(id,instructor_id,slug) values(c,auth.uid(),coalesce(nullif(base,''),'course')||'-'||left(c::text,12));
  insert into public.course_versions(course_id,title,currency) values(c,trim(p_title),p_currency) returning id into v;
  update public.courses set working_version_id=v where id=c;
  return c;
end $$;

create function public.author_courses(p_area text) returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(to_jsonb(row) order by row.updated_at desc),'[]') from (
    select c.id,c.slug,c.status,c.published_version_id,c.review_feedback,c.updated_at,c.submitted_at,v.title,p.full_name instructor,
      (select count(*) from public.enrollments e where e.course_id=c.id and e.status<>'revoked') enrollments
    from public.courses c join public.course_versions v on v.id=c.working_version_id join public.profiles p on p.id=c.instructor_id
    where (p_area='admin' and ls_private.role('admin')) or (p_area='instructor' and ls_private.owns(c.id))
  ) row
$$;

create function public.author_course(p_course uuid) returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('course',to_jsonb(c),'version',to_jsonb(v))
  from public.courses c join public.course_versions v on v.id=c.working_version_id
  where c.id=p_course and ls_private.manages(c.id)
$$;

create function public.save_course(p_course uuid,p_op text,p_data jsonb default '{}') returns uuid language plpgsql security definer set search_path='' as $$
declare c public.courses; v uuid; target uuid; parent uuid; pos int; other_id uuid; other_pos int;
  q uuid; item record; opt record; new_id uuid; keys uuid[]; question_kind public.question_type;
begin
  select * into c from public.courses where id=p_course for update;
  if c.id is null or not ls_private.owns(c.id) then raise exception 'Access denied'; end if;
  v := c.working_version_id;
  if p_op='revise' then
    if c.status<>'published' then raise exception 'Only published courses can be revised'; end if;
    v := ls_private.clone_version(c.published_version_id);
    update public.courses set working_version_id=v,status='draft',review_feedback=null where id=c.id;
    return v;
  end if;
  if c.status not in ('draft','rejected') then raise exception 'This revision is read only'; end if;
  if p_op='submit' then
    if not exists(select 1 from public.course_versions where id=v and category_id is not null and length(trim(description))>=30)
       or not exists(select 1 from public.lessons where version_id=v and is_required)
       or exists(select 1 from public.lessons l left join public.quizzes z on z.lesson_id=l.id where l.version_id=v and
         ((l.lesson_type='text' and trim(l.content)='') or (l.lesson_type='video' and l.video_path is null)
          or (l.lesson_type='resource' and not exists(select 1 from public.lesson_resources where lesson_id=l.id))
          or (l.lesson_type='quiz' and (z.id is null or not z.is_published or not exists(select 1 from public.questions where quiz_id=z.id)))))
    then raise exception 'Add a category, a description of at least 30 characters, and complete the required curriculum before submitting'; end if;
    update public.courses set status='pending_review',submitted_at=now(),review_feedback=null where id=c.id;
  elsif p_op='details' then
    update public.course_versions set title=trim(p_data->>'title'),description=p_data->>'description',
      category_id=nullif(p_data->>'category_id','')::uuid,difficulty_level=(p_data->>'difficulty_level')::public.difficulty,
      language=p_data->>'language',price_amount=(p_data->>'price_amount')::bigint,
      learning_outcomes=array(select jsonb_array_elements_text(p_data->'learning_outcomes')),
      requirements=array(select jsonb_array_elements_text(p_data->'requirements')) where id=v;
  elsif p_op='section' then
    target := nullif(p_data->>'id','')::uuid;
    if target is null then
      insert into public.course_sections(version_id,title,description,position)
      values(v,trim(p_data->>'title'),coalesce(p_data->>'description',''),coalesce((select max(position)+1 from public.course_sections where version_id=v),0))
      returning id into target;
    else
      update public.course_sections set title=trim(p_data->>'title'),description=coalesce(p_data->>'description','') where id=target and version_id=v;
      if not found then raise exception 'Section not found'; end if;
    end if;
    return target;
  elsif p_op='lesson' then
    parent := (p_data->>'section_id')::uuid;
    target := nullif(p_data->>'id','')::uuid;
    if not exists(select 1 from public.course_sections where id=parent and version_id=v) then raise exception 'Section not found'; end if;
    if target is null then
      insert into public.lessons(section_id,version_id,title,description,lesson_type,content,duration_seconds,position,is_preview,is_required)
      values(parent,v,trim(p_data->>'title'),coalesce(p_data->>'description',''),(p_data->>'lesson_type')::public.lesson_type,
        coalesce(p_data->>'content',''),(p_data->>'duration_seconds')::int,
        coalesce((select max(position)+1 from public.lessons where section_id=parent),0),
        (p_data->>'is_preview')::boolean,(p_data->>'is_required')::boolean) returning id into target;
    else
      update public.lessons set title=trim(p_data->>'title'),description=coalesce(p_data->>'description',''),
        lesson_type=(p_data->>'lesson_type')::public.lesson_type,content=coalesce(p_data->>'content',''),
        duration_seconds=(p_data->>'duration_seconds')::int,is_preview=(p_data->>'is_preview')::boolean,
        is_required=(p_data->>'is_required')::boolean where id=target and version_id=v and section_id=parent;
      if not found then raise exception 'Lesson not found'; end if;
      if p_data->>'lesson_type'<>'quiz' then delete from public.quizzes where lesson_id=target; end if;
    end if;
    return target;
  elsif p_op in ('move-section','move-lesson') then
    target := (p_data->>'id')::uuid;
    if p_data->>'direction' not in ('up','down') then raise exception 'Invalid direction'; end if;
    if p_op='move-section' then
      select position into pos from public.course_sections where id=target and version_id=v;
      select id,position into other_id,other_pos from public.course_sections where version_id=v and
        ((p_data->>'direction'='up' and position<pos) or (p_data->>'direction'='down' and position>pos))
      order by abs(position-pos) limit 1;
      if other_id is not null then update public.course_sections set position=case when id=target then other_pos else pos end where id in (target,other_id); end if;
    else
      select position,section_id into pos,parent from public.lessons where id=target and version_id=v;
      select id,position into other_id,other_pos from public.lessons where section_id=parent and
        ((p_data->>'direction'='up' and position<pos) or (p_data->>'direction'='down' and position>pos))
      order by abs(position-pos) limit 1;
      if other_id is not null then update public.lessons set position=case when id=target then other_pos else pos end where id in (target,other_id); end if;
    end if;
    if pos is null then raise exception 'Curriculum item not found'; end if;
  elsif p_op='delete-section' then
    delete from public.course_sections where id=(p_data->>'id')::uuid and version_id=v;
  elsif p_op='delete-lesson' then
    delete from public.lessons where id=(p_data->>'id')::uuid and version_id=v;
  elsif p_op='delete-resource' then
    delete from public.lesson_resources r using public.lessons l where r.id=(p_data->>'id')::uuid and r.lesson_id=l.id and l.version_id=v;
  elsif p_op='quiz' then
    target := (p_data->>'lesson_id')::uuid;
    if not exists(select 1 from public.lessons where id=target and version_id=v and lesson_type='quiz') then raise exception 'Quiz lesson not found'; end if;
    if jsonb_typeof(p_data->'questions')<>'array' or jsonb_array_length(p_data->'questions') not between 1 and 40 then raise exception 'Add between 1 and 40 questions'; end if;
    insert into public.quizzes(version_id,lesson_id,title,description,passing_percentage,attempts_allowed,is_final_assessment)
    values(v,target,trim(p_data->>'title'),coalesce(p_data->>'description',''),(p_data->>'passing_percentage')::int,
      (p_data->>'attempts_allowed')::int,(p_data->>'is_final_assessment')::boolean)
    on conflict(lesson_id) do update set title=excluded.title,description=excluded.description,
      passing_percentage=excluded.passing_percentage,attempts_allowed=excluded.attempts_allowed,is_final_assessment=excluded.is_final_assessment
    returning id into q;
    delete from public.questions where quiz_id=q;
    for item in select value,ordinality from jsonb_array_elements(p_data->'questions') with ordinality loop
      question_kind := (item.value->>'question_type')::public.question_type;
      if length(trim(item.value->>'question_text')) not between 1 and 1000 or
        jsonb_array_length(item.value->'options') not between 2 and 8 then raise exception 'Invalid question or options'; end if;
      insert into public.questions(quiz_id,question_text,question_type,points,position)
      values(q,trim(item.value->>'question_text'),question_kind,(item.value->>'points')::int,item.ordinality-1) returning id into target;
      keys := '{}';
      for opt in select value,ordinality from jsonb_array_elements(item.value->'options') with ordinality loop
        if length(trim(opt.value->>'text')) not between 1 and 500 then raise exception 'Invalid answer option'; end if;
        insert into public.question_options(question_id,option_text,position) values(target,trim(opt.value->>'text'),opt.ordinality-1) returning id into new_id;
        if (opt.value->>'correct')::boolean is true then keys := array_append(keys,new_id); end if;
      end loop;
      if cardinality(keys)=0 or (question_kind<>'multiple_choice' and cardinality(keys)<>1) or
        (question_kind='true_false' and ((item.value->'options')#>>'{0,text}'<>'True' or (item.value->'options')#>>'{1,text}'<>'False'
          or jsonb_array_length(item.value->'options')<>2)) then raise exception 'Invalid answer key'; end if;
      insert into public.question_answer_keys(question_id,correct_option_ids) values(target,keys);
    end loop;
  else raise exception 'Unknown course operation';
  end if;
  return v;
end $$;

create function public.attach_media(p_actor uuid,p_course uuid,p_version uuid,p_lesson uuid,p_bucket text,p_path text,
  p_name text,p_type text,p_size bigint) returns void language plpgsql security definer set search_path='' as $$
declare c public.courses;
begin
  select * into c from public.courses where id=p_course for update;
  if c.id is null or c.instructor_id<>p_actor or c.working_version_id<>p_version or c.status not in ('draft','rejected')
    or not exists(select 1 from public.profiles p join public.user_roles r on r.user_id=p.id where p.id=p_actor and p.suspended_at is null and r.role='instructor')
    or split_part(p_path,'/',1)<>p_actor::text or split_part(p_path,'/',2)<>p_course::text
    or split_part(p_path,'/',3)<>p_version::text
    or not exists(select 1 from storage.objects where bucket_id=p_bucket and name=p_path
      and metadata->>'mimetype'=p_type and (metadata->>'size')::bigint=p_size)
  then raise exception 'Upload could not be verified'; end if;
  if p_bucket='course-thumbnails' and p_lesson is null then
    update public.course_versions set thumbnail_path=p_path where id=p_version;
  elsif p_bucket='course-videos' and exists(select 1 from public.lessons where id=p_lesson and version_id=p_version and lesson_type='video') then
    update public.lessons set video_path=p_path where id=p_lesson;
  elsif p_bucket='lesson-resources' and exists(select 1 from public.lessons where id=p_lesson and version_id=p_version) then
    insert into public.lesson_resources(lesson_id,file_name,file_path,file_type,file_size)
    values(p_lesson,left(p_name,150),p_path,p_type,p_size) on conflict(lesson_id,file_path) do nothing;
  else raise exception 'File does not match the selected lesson';
  end if;
end $$;

revoke execute on function public.create_course(text,text),public.author_courses(text),public.author_course(uuid),
  public.save_course(uuid,text,jsonb),public.attach_media(uuid,uuid,uuid,uuid,text,text,text,text,bigint) from public,anon,authenticated;
grant execute on function public.create_course(text,text),public.author_courses(text),public.author_course(uuid),public.save_course(uuid,text,jsonb) to authenticated;
grant execute on function public.attach_media(uuid,uuid,uuid,uuid,text,text,text,text,bigint) to service_role;
