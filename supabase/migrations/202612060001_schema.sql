create type public.app_role as enum ('student','instructor','admin');
create type public.course_status as enum ('draft','pending_review','published','rejected','archived');
create type public.difficulty as enum ('beginner','intermediate','advanced','all_levels');
create type public.lesson_type as enum ('video','text','resource','quiz');
create type public.question_type as enum ('single_choice','multiple_choice','true_false');
create type public.order_status as enum ('pending','paid','failed','cancelled','partially_refunded','refunded');
create type public.enrollment_status as enum ('active','completed','revoked');

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text not null check (char_length(full_name) between 1 and 120),
  avatar_path text, bio text not null default '' check (char_length(bio) <= 2000),
  suspended_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.user_roles (
  user_id uuid references public.profiles on delete cascade,
  role public.app_role, created_at timestamptz not null default now(),
  primary key (user_id, role)
);
create table public.categories (
  id uuid primary key default gen_random_uuid(), name text unique not null check (char_length(name) between 1 and 80),
  slug text unique not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text not null default '', created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.courses (
  id uuid primary key default gen_random_uuid(), instructor_id uuid not null references public.profiles,
  slug text unique not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  status public.course_status not null default 'draft',
  working_version_id uuid, published_version_id uuid,
  review_feedback text, reviewed_by uuid references public.profiles,
  submitted_at timestamptz, published_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.course_versions (
  id uuid primary key default gen_random_uuid(), course_id uuid not null references public.courses on delete cascade,
  title text not null check (char_length(title) between 1 and 160),
  description text not null default '' check (char_length(description) <= 12000),
  thumbnail_path text, difficulty_level public.difficulty not null default 'beginner',
  language text not null default 'English', category_id uuid references public.categories on delete set null,
  price_amount bigint not null default 4900 check (price_amount between 100 and 1000000),
  currency text not null default 'usd' check (currency in ('usd','eur','gbp','cad','aud','sgd')),
  learning_outcomes text[] not null default '{}', requirements text[] not null default '{}',
  sealed_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (id, course_id)
);
alter table public.courses
  add foreign key (working_version_id, id) references public.course_versions(id,course_id),
  add foreign key (published_version_id, id) references public.course_versions(id,course_id);
create table public.course_sections (
  id uuid primary key default gen_random_uuid(), version_id uuid not null references public.course_versions on delete cascade,
  title text not null check (char_length(title) between 1 and 160), description text not null default '', position int not null check (position >= 0),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique(version_id, position) deferrable initially deferred, unique(id, version_id)
);
create table public.lessons (
  id uuid primary key default gen_random_uuid(), section_id uuid not null, version_id uuid not null,
  title text not null check (char_length(title) between 1 and 160), description text not null default '',
  lesson_type public.lesson_type not null, content text not null default '', video_path text,
  duration_seconds int not null default 0 check (duration_seconds between 0 and 86400),
  position int not null check (position >= 0), is_preview boolean not null default false,
  is_required boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  foreign key (section_id,version_id) references public.course_sections(id,version_id) on delete cascade,
  unique(section_id, position) deferrable initially deferred, unique(id,version_id),
  check (not is_preview or lesson_type <> 'quiz')
);
create table public.lesson_resources (
  id uuid primary key default gen_random_uuid(), lesson_id uuid not null references public.lessons on delete cascade,
  file_name text not null, file_path text not null, file_type text not null, file_size bigint not null check (file_size > 0),
  created_at timestamptz not null default now(), unique (lesson_id,file_path)
);
create table public.carts (
  id uuid primary key default gen_random_uuid(), user_id uuid unique not null references public.profiles on delete cascade,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.cart_items (
  id uuid primary key default gen_random_uuid(), cart_id uuid not null references public.carts on delete cascade,
  course_id uuid not null references public.courses, created_at timestamptz not null default now(), unique(cart_id, course_id)
);
create table public.orders (
  id uuid primary key default gen_random_uuid(), buyer_id uuid not null references public.profiles,
  total_amount bigint not null check (total_amount > 0), currency text not null,
  status public.order_status not null default 'pending', expires_at timestamptz not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.order_items (
  id uuid primary key default gen_random_uuid(), order_id uuid not null references public.orders on delete cascade,
  course_id uuid not null, version_id uuid not null, course_title_snapshot text not null,
  unit_price_amount bigint not null check (unit_price_amount > 0), currency text not null,
  created_at timestamptz not null default now(), unique(order_id,course_id), unique(id,course_id,version_id),
  foreign key(version_id,course_id) references public.course_versions(id,course_id)
);
create table public.payments (
  id uuid primary key default gen_random_uuid(), order_id uuid unique not null references public.orders,
  stripe_checkout_session_id text unique, stripe_payment_intent_id text unique, stripe_refund_id text unique,
  amount bigint not null check (amount > 0), refunded_amount bigint not null default 0 check (refunded_amount between 0 and amount),
  refund_requested_at timestamptz, refund_requested_by uuid references public.profiles,
  currency text not null, status public.order_status not null default 'pending',
  paid_at timestamptz, refunded_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.stripe_webhook_events (
  event_id text primary key, event_type text not null, processing_status text not null check (processing_status in ('processed','ignored')),
  processed_at timestamptz not null default now(), created_at timestamptz not null default now()
);
create table public.enrollments (
  id uuid primary key default gen_random_uuid(), student_id uuid not null references public.profiles,
  course_id uuid not null, version_id uuid not null, order_item_id uuid unique,
  status public.enrollment_status not null default 'active',
  enrolled_at timestamptz not null default now(), completed_at timestamptz, revoked_at timestamptz,
  foreign key (version_id,course_id) references public.course_versions(id,course_id),
  foreign key (order_item_id,course_id,version_id) references public.order_items(id,course_id,version_id),
  unique (id,version_id)
);
create unique index enrollments_current on public.enrollments(student_id,course_id) where status in ('active','completed');
create table public.lesson_progress (
  id uuid primary key default gen_random_uuid(), enrollment_id uuid not null, lesson_id uuid not null, version_id uuid not null,
  last_position_seconds int not null default 0 check (last_position_seconds between 0 and 86400),
  completed_at timestamptz, updated_at timestamptz not null default now(),
  foreign key (enrollment_id,version_id) references public.enrollments(id,version_id) on delete cascade,
  foreign key (lesson_id,version_id) references public.lessons(id,version_id),
  unique(enrollment_id,lesson_id)
);
create table public.certificates (
  id uuid primary key default gen_random_uuid(), enrollment_id uuid unique not null references public.enrollments,
  certificate_code uuid unique not null default gen_random_uuid(), student_name text not null, course_title text not null,
  issued_at timestamptz not null default now(), file_path text
);
create table public.quizzes (
  id uuid primary key default gen_random_uuid(), version_id uuid not null references public.course_versions on delete cascade,
  lesson_id uuid not null unique, title text not null, description text not null default '',
  passing_percentage int not null default 70 check (passing_percentage between 1 and 100),
  attempts_allowed int not null default 3 check (attempts_allowed between 1 and 25),
  time_limit_seconds int check (time_limit_seconds > 0),
  is_final_assessment boolean not null default false, is_published boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  foreign key (lesson_id,version_id) references public.lessons(id,version_id) on delete cascade,
  unique(id,version_id)
);
create unique index quizzes_one_final on public.quizzes(version_id) where is_final_assessment;
create table public.questions (
  id uuid primary key default gen_random_uuid(), quiz_id uuid not null references public.quizzes on delete cascade,
  question_text text not null, question_type public.question_type not null,
  points int not null default 1 check (points between 1 and 100), position int not null check (position >= 0),
  created_at timestamptz not null default now(), unique (quiz_id,position) deferrable initially deferred
);
create table public.question_options (
  id uuid primary key default gen_random_uuid(), question_id uuid not null references public.questions on delete cascade,
  option_text text not null, position int not null check (position >= 0), unique(question_id,position) deferrable initially deferred
);
create table public.question_answer_keys (
  question_id uuid primary key references public.questions on delete cascade,
  correct_option_ids uuid[] not null check (cardinality(correct_option_ids) > 0),
  created_at timestamptz not null default now()
);
create table public.quiz_attempts (
  id uuid primary key default gen_random_uuid(), quiz_id uuid not null, enrollment_id uuid not null, version_id uuid not null,
  attempt_number int not null check (attempt_number > 0), score int not null check (score >= 0),
  maximum_score int not null check (maximum_score > 0 and score <= maximum_score), passed boolean not null,
  started_at timestamptz not null default now(), submitted_at timestamptz not null default now(), created_at timestamptz not null default now(),
  foreign key (quiz_id,version_id) references public.quizzes(id,version_id),
  foreign key (enrollment_id,version_id) references public.enrollments(id,version_id),
  unique (quiz_id,enrollment_id,attempt_number)
);
create table public.quiz_attempt_answers (
  id uuid primary key default gen_random_uuid(), attempt_id uuid not null references public.quiz_attempts on delete cascade,
  question_id uuid not null references public.questions, submitted_option_ids uuid[] not null,
  awarded_points int not null check (awarded_points >= 0), created_at timestamptz not null default now(),
  unique (attempt_id,question_id)
);
create table public.course_reviews (
  id uuid primary key default gen_random_uuid(), course_id uuid not null references public.courses,
  student_id uuid not null references public.profiles, rating int not null check (rating between 1 and 5),
  review_text text not null check (char_length(review_text) between 1 and 3000), hidden boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(course_id,student_id)
);
create table public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(), admin_id uuid not null references public.profiles,
  action text not null, entity_type text not null, entity_id uuid,
  metadata jsonb not null default '{}', created_at timestamptz not null default now()
);
create index user_roles_lookup on public.user_roles(role,user_id);
create index courses_instructor on public.courses(instructor_id,status);
create index courses_catalogue on public.courses(published_at desc,id) where published_version_id is not null and status <> 'archived';
create index versions_catalogue on public.course_versions(category_id,difficulty_level,price_amount);
create index lessons_version on public.lessons(version_id);
create index orders_buyer on public.orders(buyer_id,status,created_at desc);
create index order_items_course on public.order_items(course_id);
create index enrollments_course on public.enrollments(course_id,status);
create index enrollments_student on public.enrollments(student_id,enrolled_at desc);
create index enrollments_version on public.enrollments(version_id,student_id,status);
create index reviews_course on public.course_reviews(course_id,created_at desc) where not hidden;
create index audit_recent on public.admin_audit_logs(created_at desc);

create function public.touch_updated_at() returns trigger language plpgsql set search_path='' as $$
begin new.updated_at := now(); return new; end $$;
do $$ declare tbl text; begin
  foreach tbl in array array['profiles','categories','courses','course_versions','course_sections','lessons','carts','orders','payments','quizzes','course_reviews']
  loop execute format('create trigger touch_updated_at before update on public.%I for each row execute function public.touch_updated_at()',tbl); end loop;
end $$;

create function public.register_profile() returns trigger language plpgsql security definer set search_path='' as $$
begin
  insert into public.profiles(id,full_name) values(new.id, coalesce(nullif(left(trim(new.raw_user_meta_data->>'full_name'),120),''),'Learner'));
  insert into public.user_roles(user_id,role) values(new.id,'student');
  return new;
end $$;
create trigger learnsphere_register after insert on auth.users for each row execute function public.register_profile();
insert into public.profiles(id,full_name)
select id,coalesce(nullif(left(trim(raw_user_meta_data->>'full_name'),120),''),'Learner') from auth.users on conflict do nothing;
insert into public.user_roles(user_id,role) select id,'student' from public.profiles on conflict do nothing;
