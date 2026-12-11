-- Bangla Chorcha (বাংলা চর্চা) — HSC 2027 & 2028
-- 01_schema.sql: Core Tables & Indexes for Supabase PostgreSQL

create extension if not exists pgcrypto;

-- 1. App Configuration (Single Row id = 1)
create table if not exists public.app_config (
  id integer primary key default 1 check (id = 1),
  app_name text not null default 'বাংলা চর্চা',
  college_name text not null default 'উচ্চ মাধ্যমিক বাংলা ১ম ও ২য় পত্র (২০২৭–২০২৮)',
  teacher_name text not null default 'শিক্ষক',
  notice text not null default '',
  wb_master integer not null default 2 check (wb_master between 1 and 5),
  reg_open boolean not null default true,
  roster_only boolean not null default false,
  maintenance boolean not null default false,
  guest_log_enabled boolean not null default true,
  class_exams jsonb not null default '{"একাদশ":["half","annual","test"],"দ্বাদশ":["half","annual","test"]}'::jsonb,
  updated_at timestamptz not null default now()
);

insert into public.app_config (id) values (1) on conflict (id) do nothing;

-- 2. Admin Allowlist (Maps Supabase Auth users to Teacher Admin access)
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  display_name text not null default 'শিক্ষক',
  created_at timestamptz not null default now()
);

-- 3. HSC 2027-2028 Chapters (Paper 1 & Paper 2)
create table if not exists public.chapters (
  id text primary key,
  paper smallint not null check (paper in (1, 2)),
  section text not null, -- 'গদ্য' | 'কবিতা' | 'উপন্যাস' | 'নাটক' | 'ব্যাকরণ'
  title text not null,
  author text not null default '',
  exam_tier text not null default 'half' check (exam_tier in ('half', 'annual', 'test')),
  weight integer not null default 5 check (weight between 0 and 100),
  active boolean not null default true,
  in_syllabus_27_28 boolean not null default true,
  source_ref text not null default '',
  sort_order integer not null default 0
);

-- 4. Multi-Format Question Bank (6 interactive types)
create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  chapter_id text not null references public.chapters(id) on delete cascade,
  paper smallint not null check (paper in (1, 2)),
  kind text not null check (kind in ('mcq', 'identify', 'two', 'pick', 'fix', 'card')),
  style text not null default 'সাধারণ বহুনির্বাচনি',
  stem text not null default '',
  q text not null,
  opts jsonb not null default '[]'::jsonb,
  ans jsonb not null,
  exp text not null default '',
  board text not null default '',
  book_ref text not null default '',
  grp_key text not null default '',
  subtopic text not null default '',
  extra jsonb not null default '{}'::jsonb,
  status text not null default 'approved' check (status in ('approved', 'draft')),
  active boolean not null default true,
  in_practice boolean not null default true,
  in_test boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_questions_chapter on public.questions(chapter_id, status, active);
create index if not exists idx_questions_paper on public.questions(paper, kind, status, active);

-- 5. Student Accounts
create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  cls text not null check (cls in ('একাদশ', 'দ্বাদশ')),
  dept text not null check (dept in ('বিজ্ঞান', 'মানবিক', 'ব্যবসায় শিক্ষা')),
  roll text not null,
  name text not null,
  dob text not null default '',
  pin_hash text not null,
  suspended boolean not null default false,
  current_activity text not null default '',
  last_seen timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (cls, dept, roll)
);

-- 6. Approved Student Roster (Optional Whitelist)
create table if not exists public.roster (
  id uuid primary key default gen_random_uuid(),
  cls text not null check (cls in ('একাদশ', 'দ্বাদশ')),
  dept text not null check (dept in ('বিজ্ঞান', 'মানবিক', 'ব্যবসায় শিক্ষা')),
  roll text not null,
  name text not null,
  created_at timestamptz not null default now(),
  unique (cls, dept, roll)
);

-- 7. Mistake Notebook (ভুলের খাতা)
create table if not exists public.wrong_bank (
  student_id uuid not null references public.students(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  chapter_id text not null references public.chapters(id) on delete cascade,
  wrong_count integer not null default 1,
  streak_ok integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (student_id, question_id)
);

-- 8. Practice Activity Logs (Student & Guest)
create table if not exists public.practice_logs (
  id uuid primary key default gen_random_uuid(),
  student_id uuid references public.students(id) on delete set null,
  is_guest boolean not null default false,
  chapter_id text,
  mode text not null default 'chapter',
  total_q integer not null default 0,
  correct_q integer not null default 0,
  duration_sec integer not null default 0,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_practice_logs_day on public.practice_logs(created_at desc);
create index if not exists idx_practice_logs_student on public.practice_logs(student_id, created_at desc);

-- 9. Live Classroom Tests (স্যারের টেস্ট)
create table if not exists public.live_tests (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  title text not null,
  paper smallint not null default 1,
  cls text not null default 'সকল',
  dept text not null default 'সকল',
  guest_mode text not null default 'name_roll' check (guest_mode in ('anon', 'name_or_roll', 'name_roll')),
  total_q integer not null default 30,
  duration_min integer not null default 30,
  timer_mode text not null default 'individual' check (timer_mode in ('shared', 'individual')),
  show_result_mode text not null default 'immediate' check (show_result_mode in ('immediate', 'after_close')),
  q_ids jsonb not null default '[]'::jsonb,
  start_at timestamptz not null default now(),
  status text not null default 'live' check (status in ('scheduled', 'live', 'closed')),
  created_at timestamptz not null default now()
);

-- 10. Live Test Attempts
create table if not exists public.test_attempts (
  id uuid primary key default gen_random_uuid(),
  test_id uuid not null references public.live_tests(id) on delete cascade,
  student_id uuid references public.students(id) on delete set null,
  guest_name text not null default '',
  guest_roll text not null default '',
  device_key text not null default '',
  answers jsonb not null default '{}'::jsonb,
  score integer not null default 0,
  total integer not null default 0,
  tab_leaves integer not null default 0,
  status text not null default 'active' check (status in ('active', 'submitted')),
  started_at timestamptz not null default now(),
  submitted_at timestamptz
);

create index if not exists idx_attempts_test on public.test_attempts(test_id, status);

-- 11. Question Error Reports
create table if not exists public.question_reports (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions(id) on delete cascade,
  student_id uuid references public.students(id) on delete set null,
  reason text not null default 'ভুল উত্তর',
  note text not null default '',
  resolved boolean not null default false,
  created_at timestamptz not null default now()
);
