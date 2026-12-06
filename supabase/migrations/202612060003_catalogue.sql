create function public.catalogue(p_query text default '',p_category text default '',p_level text default '',
  p_price text default '',p_sort text default 'newest',p_page int default 1,p_size int default 9)
returns jsonb language sql stable security definer set search_path='' as $$
  with matching as (
    select c.id,c.slug,c.published_at,v.title,v.description,v.thumbnail_path,v.difficulty_level,v.language,
      v.price_amount,v.currency,k.name category,k.slug category_slug,p.full_name instructor,
      (select count(*) from public.enrollments e where e.course_id=c.id and e.status<>'revoked') popularity,
      coalesce((select round(avg(r.rating),1) from public.course_reviews r where r.course_id=c.id and not r.hidden),0) rating
    from public.courses c join public.course_versions v on v.id=c.published_version_id
    join public.profiles p on p.id=c.instructor_id left join public.categories k on k.id=v.category_id
    where c.status<>'archived'
      and (p_query='' or position(lower(left(p_query,120)) in lower(v.title||' '||v.description||' '||coalesce(k.name,'')))>0)
      and (p_category='' or k.slug=p_category) and (p_level='' or v.difficulty_level::text=p_level)
      and (p_price='' or (p_price='under-50' and v.price_amount<5000) or (p_price='50-plus' and v.price_amount>=5000))
  ), page as (
    select * from matching
    order by case when p_sort='price-low' then price_amount end asc,
      case when p_sort='price-high' then price_amount end desc,
      case when p_sort='popular' then popularity end desc,published_at desc,id
    limit least(greatest(p_size,1),48) offset (least(greatest(p_page,1),10000)-1)*least(greatest(p_size,1),48)
  )
  select jsonb_build_object('items',coalesce((select jsonb_agg(to_jsonb(page)) from page),'[]'::jsonb),
    'total',(select count(*) from matching))
$$;

create function public.course_public(p_slug text) returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('id',c.id,'slug',c.slug,'version',to_jsonb(v)-'sealed_at',
    'category',k.name,'instructor',jsonb_build_object('name',p.full_name,'bio',p.bio,'avatar_path',p.avatar_path),
    'sections',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'title',s.title,'description',s.description,
      'lessons',coalesce((select jsonb_agg(jsonb_build_object('id',l.id,'title',l.title,'duration_seconds',l.duration_seconds,
        'lesson_type',l.lesson_type,'is_preview',l.is_preview) order by l.position) from public.lessons l where l.section_id=s.id),'[]'))
        order by s.position) from public.course_sections s where s.version_id=v.id),'[]'),
    'reviews',coalesce((select jsonb_agg(to_jsonb(review)) from (
      select r.id,r.rating,r.review_text,r.created_at,student.full_name as author
      from public.course_reviews r join public.profiles student on student.id=r.student_id
      where r.course_id=c.id and not r.hidden order by r.created_at desc limit 20) review),'[]'),
    'rating',(select round(avg(rating),1) from public.course_reviews where course_id=c.id and not hidden),
    'review_count',(select count(*) from public.course_reviews where course_id=c.id and not hidden))
  from public.courses c join public.course_versions v on v.id=c.published_version_id
  join public.profiles p on p.id=c.instructor_id left join public.categories k on k.id=v.category_id
  where c.slug=p_slug and c.status<>'archived'
$$;

create function public.platform_stats() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object(
  'courses',(select count(*) from public.courses where published_version_id is not null and status<>'archived'),
  'instructors',(select count(distinct instructor_id) from public.courses where published_version_id is not null and status<>'archived'),
  'certificates',(select count(*) from public.certificates c join public.enrollments e on e.id=c.enrollment_id where e.status='completed'))
$$;

create function public.verify_certificate(p_code uuid) returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('student_name',c.student_name,'course_title',c.course_title,'issued_at',c.issued_at,'certificate_code',c.certificate_code)
  from public.certificates c join public.enrollments e on e.id=c.enrollment_id
  where c.certificate_code=p_code and e.status='completed'
$$;

revoke execute on function public.catalogue(text,text,text,text,text,int,int), public.course_public(text), public.platform_stats(), public.verify_certificate(uuid) from public;
grant execute on function public.catalogue(text,text,text,text,text,int,int), public.course_public(text), public.platform_stats(), public.verify_certificate(uuid) to anon,authenticated;
