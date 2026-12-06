create schema ls_private;
revoke all on schema ls_private from public;
grant usage on schema ls_private to anon,authenticated,service_role;
alter default privileges in schema ls_private revoke execute on functions from public;

create function ls_private.active() returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.profiles where id=auth.uid() and suspended_at is null)
$$;
create function ls_private.role(p_role public.app_role) returns boolean language sql stable security definer set search_path='' as $$
  select ls_private.active() and exists(select 1 from public.user_roles where user_id=auth.uid() and role=p_role)
$$;
create function ls_private.owns(p_course uuid) returns boolean language sql stable security definer set search_path='' as $$
  select ls_private.role('instructor') and exists(select 1 from public.courses where id=p_course and instructor_id=auth.uid())
$$;
create function ls_private.manages(p_course uuid) returns boolean language sql stable security definer set search_path='' as $$
  select ls_private.role('admin') or ls_private.owns(p_course)
$$;
create function ls_private.manages_version(p_version uuid) returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.course_versions v where v.id=p_version and ls_private.manages(v.course_id))
$$;
create function ls_private.public_version(p_version uuid) returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.courses where published_version_id=p_version and status<>'archived')
$$;
create function ls_private.studies(p_version uuid) returns boolean language sql stable security definer set search_path='' as $$
  select ls_private.active() and exists(select 1 from public.enrollments where student_id=auth.uid() and version_id=p_version and status in ('active','completed'))
$$;
create function ls_private.learns(p_course uuid) returns boolean language sql stable security definer set search_path='' as $$
  select ls_private.active() and exists(select 1 from public.enrollments where student_id=auth.uid() and course_id=p_course and status in ('active','completed'))
$$;
create function ls_private.enrollment_readable(p_enrollment uuid) returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.enrollments where id=p_enrollment and
    ((student_id=auth.uid() and ls_private.active()) or ls_private.manages(course_id)))
$$;
create function ls_private.lesson_readable(p_lesson uuid) returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.lessons where id=p_lesson and
    (ls_private.manages_version(version_id) or ls_private.studies(version_id) or (is_preview and ls_private.public_version(version_id))))
$$;
create function ls_private.quiz_readable(p_quiz uuid, p_answers boolean default false) returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.quizzes where id=p_quiz and
    (ls_private.manages_version(version_id) or (not p_answers and is_published and ls_private.studies(version_id))))
$$;
create function ls_private.order_readable(p_order uuid) returns boolean language sql stable security definer set search_path='' as $$
  select ls_private.role('admin') or (ls_private.active() and exists(select 1 from public.orders where id=p_order and buyer_id=auth.uid()))
$$;
grant execute on all functions in schema ls_private to anon,authenticated,service_role;

do $$ declare tbl text; begin
  foreach tbl in array array['profiles','user_roles','categories','courses','course_versions','course_sections','lessons','lesson_resources',
    'carts','cart_items','orders','order_items','payments','stripe_webhook_events','enrollments','lesson_progress','certificates',
    'quizzes','questions','question_options','question_answer_keys','quiz_attempts','quiz_attempt_answers','course_reviews','admin_audit_logs']
  loop
    execute format('alter table public.%I enable row level security',tbl);
    execute format('revoke all on public.%I from anon,authenticated',tbl);
    execute format('grant select on public.%I to authenticated',tbl);
    execute format('grant all on public.%I to service_role',tbl);
  end loop;
end $$;
grant select on public.categories,public.courses,public.course_versions,public.course_sections,public.lessons,public.lesson_resources to anon;
revoke select on public.stripe_webhook_events from authenticated;
grant update(full_name,bio) on public.profiles to authenticated;

create policy profile_read on public.profiles for select to authenticated using (id=auth.uid() or ls_private.role('admin'));
create policy profile_update on public.profiles for update to authenticated using (id=auth.uid() and ls_private.active()) with check (id=auth.uid() and ls_private.active());
create policy roles_read on public.user_roles for select to authenticated using (user_id=auth.uid() or ls_private.role('admin'));
create policy categories_read on public.categories for select using (true);
create policy courses_read on public.courses for select using (
  (published_version_id is not null and status<>'archived') or ls_private.manages(id) or ls_private.learns(id)
);
-- Keep internal review feedback and draft IDs out of direct public queries.
revoke select on public.courses from anon,authenticated;
grant select(id,instructor_id,slug,status,published_version_id,published_at,created_at,updated_at) on public.courses to anon,authenticated;
create policy version_read on public.course_versions for select using (
  ls_private.public_version(id) or ls_private.studies(id) or ls_private.manages(course_id)
);
create policy section_read on public.course_sections for select using (
  ls_private.public_version(version_id) or ls_private.studies(version_id) or ls_private.manages_version(version_id)
);
create policy lesson_read on public.lessons for select using (ls_private.lesson_readable(id));
create policy resource_read on public.lesson_resources for select using (ls_private.lesson_readable(lesson_id));
create policy carts_read on public.carts for select to authenticated using (user_id=auth.uid() and ls_private.active());
create policy cart_items_read on public.cart_items for select to authenticated using (
  exists(select 1 from public.carts c where c.id=cart_id and c.user_id=auth.uid())
);
create policy orders_read on public.orders for select to authenticated using (ls_private.order_readable(id));
create policy order_items_read on public.order_items for select to authenticated using (ls_private.order_readable(order_id));
create policy payments_read on public.payments for select to authenticated using (ls_private.order_readable(order_id));
create policy enrollments_read on public.enrollments for select to authenticated using (ls_private.enrollment_readable(id));
create policy progress_read on public.lesson_progress for select to authenticated using (ls_private.enrollment_readable(enrollment_id));
create policy certificates_read on public.certificates for select to authenticated using (
  exists(select 1 from public.enrollments e where e.id=enrollment_id and e.status='completed'
    and ((e.student_id=auth.uid() and ls_private.active()) or ls_private.role('admin')))
);
create policy quizzes_read on public.quizzes for select to authenticated using (ls_private.quiz_readable(id));
create policy questions_read on public.questions for select to authenticated using (ls_private.quiz_readable(quiz_id));
create policy options_read on public.question_options for select to authenticated using (
  exists(select 1 from public.questions q where q.id=question_id and ls_private.quiz_readable(q.quiz_id))
);
create policy answer_keys_read on public.question_answer_keys for select to authenticated using (
  exists(select 1 from public.questions q where q.id=question_id and ls_private.quiz_readable(q.quiz_id,true))
);
create policy attempts_read on public.quiz_attempts for select to authenticated using (ls_private.enrollment_readable(enrollment_id));
create policy attempt_answers_read on public.quiz_attempt_answers for select to authenticated using (
  exists(select 1 from public.quiz_attempts a where a.id=attempt_id and ls_private.enrollment_readable(a.enrollment_id))
);
create policy reviews_read on public.course_reviews for select using (
  ls_private.role('admin') or (student_id=auth.uid() and ls_private.active())
);
create policy audit_read on public.admin_audit_logs for select to authenticated using (ls_private.role('admin'));

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
  ('avatars','avatars',true,2097152,array['image/webp']),
  ('course-thumbnails','course-thumbnails',false,5242880,array['image/jpeg','image/png','image/webp']),
  ('course-videos','course-videos',false,524288000,array['video/mp4','video/webm']),
  ('lesson-resources','lesson-resources',false,26214400,array['application/pdf','text/plain','text/vtt']),
  ('certificates','certificates',false,5242880,array['application/pdf'])
on conflict (id) do update set public=excluded.public, file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
-- Storage mutations use signed upload capabilities or the avatar processor.
-- Private objects are signed after a fresh RLS-protected content lookup.

revoke execute on function public.touch_updated_at(), public.register_profile() from public,anon,authenticated;
