-- Bangla Chorcha (বাংলা চর্চা) — HSC 2027 & 2028
-- 02_rls.sql: Row Level Security & Access Helpers

alter table public.app_config enable row level security;
alter table public.admin_users enable row level security;
alter table public.chapters enable row level security;
alter table public.questions enable row level security;
alter table public.students enable row level security;
alter table public.roster enable row level security;
alter table public.wrong_bank enable row level security;
alter table public.practice_logs enable row level security;
alter table public.live_tests enable row level security;
alter table public.test_attempts enable row level security;
alter table public.question_reports enable row level security;

-- Helper: check whether current Supabase Auth JWT belongs to admin_users
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, extensions
as $$
  select exists (
    select 1 from public.admin_users where user_id = auth.uid()
  );
$$;

-- Helper: claim first admin automatically if admin_users is empty (first-run teacher setup)
-- Note: Only succeeds when zero admins exist OR caller is already in admin_users.
create or replace function public.admin_claim(p_display_name text default 'শিক্ষক')
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_count integer;
begin
  if v_uid is null then
    raise exception 'অননুমোদিত: আগে লগইন করুন';
  end if;
  select email into v_email from auth.users where id = v_uid;
  select count(*) into v_count from public.admin_users;
  if v_count = 0 then
    insert into public.admin_users(user_id, email, display_name)
    values (v_uid, coalesce(v_email, ''), p_display_name)
    on conflict (user_id) do nothing;
  end if;
  if not public.is_admin() then
    raise exception 'এই ইমেইলটি শিক্ষক প্যানেলে অনুমোদিত নয়';
  end if;
  return jsonb_build_object('ok', true, 'email', v_email, 'user_id', v_uid);
end;
$$;

-- Direct table access locked down for anon; everything flows through vetted RPCs.
-- Authenticated admins may also read/manage tables cleanly if needed.
drop policy if exists "admin_all_config" on public.app_config;
create policy "admin_all_config" on public.app_config for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admin_all_chapters" on public.chapters;
create policy "admin_all_chapters" on public.chapters for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admin_all_questions" on public.questions;
create policy "admin_all_questions" on public.questions for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admin_all_students" on public.students;
create policy "admin_all_students" on public.students for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admin_all_roster" on public.roster;
create policy "admin_all_roster" on public.roster for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admin_all_wrong" on public.wrong_bank;
create policy "admin_all_wrong" on public.wrong_bank for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admin_all_logs" on public.practice_logs;
create policy "admin_all_logs" on public.practice_logs for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admin_all_tests" on public.live_tests;
create policy "admin_all_tests" on public.live_tests for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admin_all_attempts" on public.test_attempts;
create policy "admin_all_attempts" on public.test_attempts for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admin_all_reports" on public.question_reports;
create policy "admin_all_reports" on public.question_reports for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admin_self_row" on public.admin_users;
create policy "admin_self_row" on public.admin_users for select using (user_id = auth.uid());
