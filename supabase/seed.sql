insert into public.categories(name,slug,description) values
  ('Development','development','Software, web development, and programming fundamentals.'),
  ('Design','design','Interfaces, design systems, and creative skills.'),
  ('Data science','data-science','Query, interpret, and communicate data.'),
  ('Business','business','Workflows and skills for running a business.')
on conflict(slug) do nothing;

-- Run this file after setting learnsphere.seed.instructor to a verified test account UUID.
-- The optional learner must also be an existing verified test account.
do $$
declare
  actor uuid := nullif(current_setting('learnsphere.seed.instructor',true),'')::uuid;
  learner uuid := nullif(current_setting('learnsphere.seed.student',true),'')::uuid;
  category uuid; course uuid; version uuid; section uuid; quiz_lesson uuid; resource_lesson uuid; quiz uuid;
  question uuid; correct uuid; asset_path text;
begin
  if actor is null then return; end if;
  if not exists(select 1 from public.user_roles where user_id=actor and role='instructor') then
    raise exception 'Assign the test instructor role before loading sample courses';
  end if;

  select id into category from public.categories where slug='data-science';
  insert into public.courses(instructor_id,slug,status)
  values(actor,'sql-field-notes','published')
  on conflict(slug) do nothing returning id into course;
  if course is not null then
    insert into public.course_versions(course_id,title,description,thumbnail_path,difficulty_level,category_id,price_amount,learning_outcomes,requirements,sealed_at)
    values(course,'SQL Field Notes','Work through the everyday queries behind product analytics. Practice filtering, ordering, and joining data with short exercises.',
      'demo:data','beginner',category,3900,array['Extract rows with clear filtering conditions','Think through table relationships'],array['A computer and an interest in data'],now())
    returning id into version;
    insert into public.course_sections(version_id,title,description,position)
    values(version,'Reading a new dataset','Get comfortable working with rows, columns, and filters.',0) returning id into section;
    insert into public.lessons(version_id,section_id,title,description,lesson_type,content,duration_seconds,position,is_preview)
    values(version,section,'Think in rows','Identify what a row represents before writing a query.','text',
      'A table of orders has one row per order. Before joining tables, check which columns identify rows and whether the join might repeat them. Try describing the meaning of one row in a customers table.',420,0,true);
    insert into public.lessons(version_id,section_id,title,description,lesson_type,content,duration_seconds,position)
    values(version,section,'A query worth reading','Use a deliberate sequence of clauses.','text',
      'Start with SELECT and FROM. Add WHERE to narrow the result. Use ORDER BY before LIMIT when you need the most recent or highest values. Practice with SELECT id FROM orders ORDER BY created_at DESC LIMIT 10.',600,1)
    returning id into resource_lesson;
    asset_path := 'demo/sql-field-notes.txt';
    if exists(select 1 from storage.objects where bucket_id='lesson-resources' and name=asset_path) then
      insert into public.lesson_resources(lesson_id,file_name,file_path,file_type,file_size)
      select resource_lesson,'SQL Field Notes.txt',name,'text/plain',(metadata->>'size')::bigint from storage.objects
        where bucket_id='lesson-resources' and name=asset_path;
    end if;
    insert into public.lessons(version_id,section_id,title,lesson_type,position)
    values(version,section,'Check your SQL reasoning','quiz',2) returning id into quiz_lesson;
    insert into public.quizzes(version_id,lesson_id,title,description,passing_percentage,is_final_assessment)
    values(version,quiz_lesson,'Query fundamentals','Apply the ideas covered in the first two lessons.',70,true) returning id into quiz;
    insert into public.questions(quiz_id,question_text,question_type,points,position)
    values(quiz,'Which clause filters rows before ordering the results?','single_choice',1,0) returning id into question;
    insert into public.question_options(question_id,option_text,position) values(question,'WHERE',0) returning id into correct;
    insert into public.question_options(question_id,option_text,position) values(question,'LIMIT',1),(question,'ORDER BY',2);
    insert into public.question_answer_keys(question_id,correct_option_ids) values(question,array[correct]);
    update public.courses set working_version_id=version,published_version_id=version,published_at=now() where id=course;
    if learner is not null and learner<>actor and exists(select 1 from public.user_roles where user_id=learner and role='student') then
      insert into public.enrollments(student_id,course_id,version_id) values(learner,course,version);
      insert into public.course_reviews(course_id,student_id,rating,review_text) values(
        course,learner,5,'Sample review for this test dataset: the examples made the order of SQL clauses easier to understand.');
    end if;
  end if;

  for category,asset_path in select id,slug from public.categories where slug in ('design','development') loop
    course := null;
    insert into public.courses(instructor_id,slug,status)
    values(actor,case when asset_path='design' then 'practical-interface-design' else 'build-for-the-web' end,'published')
    on conflict(slug) do nothing returning id into course;
    if course is null then continue; end if;
    insert into public.course_versions(course_id,title,description,thumbnail_path,difficulty_level,category_id,price_amount,learning_outcomes,requirements,sealed_at)
    values(course,case when asset_path='design' then 'Practical Interface Design' else 'Build for the Web' end,
      case when asset_path='design' then 'Develop interface design fundamentals by working through layout, typography, and accessible components.'
      else 'Build responsive pages with semantic HTML and CSS. Practice layout, spacing, and using native elements effectively.' end,
      'demo:'||asset_path,'beginner',category,4900,array['Apply consistent spacing','Evaluate a page on multiple screen sizes'],array['A modern browser'],now())
    returning id into version;
    insert into public.course_sections(version_id,title,position) values(version,'Foundations',0) returning id into section;
    insert into public.lessons(version_id,section_id,title,lesson_type,content,duration_seconds,position,is_preview)
    values(version,section,'Start with structure','text','Write down what your reader needs to find first. Use a short heading and group related controls together. Check whether the reading order works at a narrow width.',300,0,true),
      (version,section,'Test your layout','text','Make a small layout with a heading, a paragraph, and a primary action. Tab through the controls and check that focus is visible. Resize the browser to see where the layout needs to wrap.',720,1,false);
    update public.courses set working_version_id=version,published_version_id=version,published_at=now() where id=course;
  end loop;
end $$;
