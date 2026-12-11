-- Bangla Chorcha (বাংলা চর্চা) — HSC 2027 & 2028
-- 03_rpcs.sql: Student & Admin PostgREST RPC Functions

-- ============================================================
-- 1. PUBLIC & STUDENT RPCs
-- ============================================================

-- App metadata: config, active chapters, question counts per chapter & style
create or replace function public.app_meta()
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_cfg jsonb;
  v_chaps jsonb;
  v_now timestamptz := now();
begin
  select to_jsonb(c) into v_cfg from public.app_config c where id = 1;

  select coalesce(jsonb_agg(row_to_json(t) order by t.paper, t.sort_order), '[]'::jsonb)
  into v_chaps
  from (
    select
      ch.id,
      ch.paper,
      ch.section,
      ch.title,
      ch.author,
      ch.exam_tier,
      ch.weight,
      ch.active,
      ch.in_syllabus_27_28,
      ch.source_ref,
      ch.sort_order,
      coalesce(qstats.total_q, 0) as total_q,
      coalesce(qstats.board_q, 0) as board_q,
      coalesce(qstats.by_kind, '{}'::jsonb) as by_kind,
      coalesce(qstats.by_style, '{}'::jsonb) as by_style
    from public.chapters ch
    left join lateral (
      select
        count(*)::int as total_q,
        count(*) filter (where length(trim(q.board)) > 0)::int as board_q,
        (
          select jsonb_object_agg(k, cnt)
          from (select kind as k, count(*)::int as cnt from public.questions qk where qk.chapter_id = ch.id and qk.status = 'approved' and qk.active and qk.in_practice group by kind) s1
        ) as by_kind,
        (
          select jsonb_object_agg(st, cnt)
          from (select style as st, count(*)::int as cnt from public.questions qs where qs.chapter_id = ch.id and qs.status = 'approved' and qs.active and qs.in_practice group by style) s2
        ) as by_style
      from public.questions q
      where q.chapter_id = ch.id and q.status = 'approved' and q.active and q.in_practice
    ) qstats on true
    where ch.active = true
  ) t;

  return jsonb_build_object(
    'server_time', v_now,
    'config', v_cfg,
    'chapters', v_chaps
  );
end;
$$;

-- Student Registration
create or replace function public.st_register(
  p_cls text,
  p_dept text,
  p_roll text,
  p_name text,
  p_dob text,
  p_pin text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_cfg record;
  v_student record;
begin
  select * into v_cfg from public.app_config where id = 1;
  if not v_cfg.reg_open then
    raise exception 'নতুন অ্যাকাউন্ট খোলা সাময়িকভাবে বন্ধ আছে';
  end if;

  if length(trim(p_pin)) < 4 then
    raise exception 'কমপক্ষে ৪ সংখ্যার পিন দিন';
  end if;

  if v_cfg.roster_only then
    if not exists (
      select 1 from public.roster
      where cls = p_cls and dept = p_dept and roll = trim(p_roll)
    ) then
      raise exception 'তোমার রোল শিক্ষক নির্ধারিত রোস্টারে নেই';
    end if;
  end if;

  insert into public.students (cls, dept, roll, name, dob, pin_hash)
  values (p_cls, p_dept, trim(p_roll), trim(p_name), trim(coalesce(p_dob, '')), crypt(trim(p_pin), gen_salt('bf')))
  returning id, cls, dept, roll, name, suspended into v_student;

  return jsonb_build_object(
    'id', v_student.id,
    'cls', v_student.cls,
    'dept', v_student.dept,
    'roll', v_student.roll,
    'name', v_student.name
  );
exception
  when unique_violation then
    raise exception 'এই শ্রেণি, বিভাগ ও রোলে আগে থেকেই অ্যাকাউন্ট আছে। লগইন করো।';
end;
$$;

-- Student Login
create or replace function public.st_login(
  p_cls text,
  p_dept text,
  p_roll text,
  p_pin text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_st record;
begin
  select * into v_st from public.students
  where cls = p_cls and dept = p_dept and roll = trim(p_roll);

  if not found then
    raise exception 'এই তথ্যে কোনো অ্যাকাউন্ট পাওয়া যায়নি';
  end if;
  if v_st.suspended then
    raise exception 'তোমার অ্যাকাউন্টটি সাময়িকভাবে স্থগিত করা হয়েছে';
  end if;
  if v_st.pin_hash <> crypt(trim(p_pin), v_st.pin_hash) then
    raise exception 'পিন নম্বর ভুল হয়েছে';
  end if;

  update public.students set last_seen = now(), current_activity = 'হোমপেজে' where id = v_st.id;

  return jsonb_build_object(
    'id', v_st.id,
    'cls', v_st.cls,
    'dept', v_st.dept,
    'roll', v_st.roll,
    'name', v_st.name
  );
end;
$$;

-- Student Heartbeat
create or replace function public.st_ping(p_student_id uuid, p_activity text default '')
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  update public.students
  set last_seen = now(), current_activity = coalesce(p_activity, '')
  where id = p_student_id;
end;
$$;

-- Start Practice / Model / Custom Quiz (returns questions without leaking answers unless card self-check or immediate helper)
create or replace function public.pr_start(
  p_chapter_ids text[] default null,
  p_paper smallint default null,
  p_kinds text[] default null,
  p_styles text[] default null,
  p_board_only boolean default false,
  p_limit integer default 20,
  p_weighted boolean default false,
  p_student_id uuid default null,
  p_wb_only boolean default false,
  p_wb_chapter text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_qs jsonb;
begin
  if p_wb_only and p_student_id is not null then
    select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb) into v_qs
    from (
      select q.id, q.chapter_id, c.title as chapter_title, q.paper, q.kind, q.style,
             q.stem, q.q, q.opts, q.board, q.book_ref, q.grp_key, q.subtopic, q.extra
      from public.wrong_bank wb
      join public.questions q on q.id = wb.question_id
      join public.chapters c on c.id = q.chapter_id
      where wb.student_id = p_student_id
        and (p_wb_chapter is null or wb.chapter_id = p_wb_chapter)
        and q.active = true
      order by wb.updated_at desc
      limit least(coalesce(p_limit, 30), 100)
    ) t;
    return v_qs;
  end if;

  select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb) into v_qs
  from (
    select q.id, q.chapter_id, c.title as chapter_title, q.paper, q.kind, q.style,
           q.stem, q.q, q.opts, q.board, q.book_ref, q.grp_key, q.subtopic, q.extra
    from public.questions q
    join public.chapters c on c.id = q.chapter_id
    where q.status = 'approved'
      and q.active = true
      and q.in_practice = true
      and c.active = true
      and (p_paper is null or q.paper = p_paper)
      and (p_chapter_ids is null or cardinality(p_chapter_ids) = 0 or q.chapter_id = any(p_chapter_ids))
      and (p_kinds is null or cardinality(p_kinds) = 0 or q.kind = any(p_kinds))
      and (p_styles is null or cardinality(p_styles) = 0 or q.style = any(p_styles))
      and (not p_board_only or length(trim(q.board)) > 0)
    order by
      case when p_weighted then random() / greatest(c.weight, 1)::float else random() end
    limit least(coalesce(p_limit, 20), 100)
  ) t;

  return v_qs;
end;
$$;

-- Check Single Practice Question Immediately & Update Mistake Notebook
create or replace function public.pr_check(
  p_question_id uuid,
  p_user_ans jsonb,
  p_student_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_q record;
  v_ok boolean := false;
  v_master integer := 2;
  v_wb record;
begin
  select q.*, c.weight into v_q from public.questions q join public.chapters c on c.id = q.chapter_id where q.id = p_question_id;
  if not found then
    raise exception 'প্রশ্নটি পাওয়া যায়নি';
  end if;

  v_ok := (p_user_ans = v_q.ans) or (p_user_ans::text = v_q.ans::text);

  if p_student_id is not null then
    select wb_master into v_master from public.app_config where id = 1;
    if v_ok then
      select * into v_wb from public.wrong_bank where student_id = p_student_id and question_id = p_question_id;
      if found then
        if v_wb.streak_ok + 1 >= v_master then
          delete from public.wrong_bank where student_id = p_student_id and question_id = p_question_id;
        else
          update public.wrong_bank set streak_ok = streak_ok + 1, updated_at = now() where student_id = p_student_id and question_id = p_question_id;
        end if;
      end if;
    else
      insert into public.wrong_bank (student_id, question_id, chapter_id, wrong_count, streak_ok, updated_at)
      values (p_student_id, p_question_id, v_q.chapter_id, 1, 0, now())
      on conflict (student_id, question_id) do update
      set wrong_count = public.wrong_bank.wrong_count + 1, streak_ok = 0, updated_at = now();
    end if;
  end if;

  return jsonb_build_object(
    'ok', v_ok,
    'ans', v_q.ans,
    'exp', v_q.exp,
    'book_ref', v_q.book_ref
  );
end;
$$;

-- Finish Practice Session: batch-grade remaining questions (for end-of-exam feedback mode) + record log
create or replace function public.pr_finish(
  p_student_id uuid default null,
  p_chapter_id text default null,
  p_mode text default 'chapter',
  p_duration_sec integer default 0,
  p_answers jsonb default '{}'::jsonb,
  p_q_ids uuid[] default '{}'
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_qid uuid;
  v_q record;
  v_uans jsonb;
  v_ok boolean;
  v_correct integer := 0;
  v_total integer := coalesce(cardinality(p_q_ids), 0);
  v_reviews jsonb := '[]'::jsonb;
  v_master integer := 2;
  v_cfg record;
begin
  select * into v_cfg from public.app_config where id = 1;
  v_master := v_cfg.wb_master;

  foreach v_qid in array p_q_ids loop
    select q.* into v_q from public.questions q where q.id = v_qid;
    continue when not found;
    v_uans := p_answers -> (v_qid::text);
    v_ok := (v_uans is not null) and (v_uans = v_q.ans or v_uans::text = v_q.ans::text);

    if v_ok then
      v_correct := v_correct + 1;
      if p_student_id is not null then
        update public.wrong_bank set streak_ok = streak_ok + 1, updated_at = now()
        where student_id = p_student_id and question_id = v_qid;
        delete from public.wrong_bank
        where student_id = p_student_id and question_id = v_qid and streak_ok >= v_master;
      end if;
    else
      if p_student_id is not null then
        insert into public.wrong_bank (student_id, question_id, chapter_id, wrong_count, streak_ok, updated_at)
        values (p_student_id, v_qid, v_q.chapter_id, 1, 0, now())
        on conflict (student_id, question_id) do update
        set wrong_count = public.wrong_bank.wrong_count + 1, streak_ok = 0, updated_at = now();
      end if;
    end if;

    v_reviews := v_reviews || jsonb_build_array(jsonb_build_object(
      'id', v_qid,
      'user_ans', v_uans,
      'ok', v_ok,
      'ans', v_q.ans,
      'exp', v_q.exp,
      'book_ref', v_q.book_ref
    ));
  end loop;

  if p_student_id is not null or v_cfg.guest_log_enabled then
    insert into public.practice_logs (student_id, is_guest, chapter_id, mode, total_q, correct_q, duration_sec)
    values (p_student_id, p_student_id is null, p_chapter_id, p_mode, v_total, v_correct, greatest(p_duration_sec, 0));
  end if;

  return jsonb_build_object(
    'total', v_total,
    'correct', v_correct,
    'reviews', v_reviews
  );
end;
$$;

-- Mistake Notebook Summary & List
create or replace function public.wb_summary(p_student_id uuid)
returns jsonb
language sql
security definer
set search_path = public, extensions
as $$
  select coalesce(jsonb_agg(row_to_json(t) order by t.paper, t.sort_order), '[]'::jsonb)
  from (
    select wb.chapter_id, c.title, c.paper, c.section, c.sort_order, count(*)::int as cnt
    from public.wrong_bank wb
    join public.chapters c on c.id = wb.chapter_id
    where wb.student_id = p_student_id
    group by wb.chapter_id, c.title, c.paper, c.section, c.sort_order
  ) t;
$$;

create or replace function public.wb_list(p_student_id uuid, p_chapter_id text default null)
returns jsonb
language sql
security definer
set search_path = public, extensions
as $$
  select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb)
  from (
    select wb.wrong_count, wb.streak_ok, wb.updated_at,
           q.id, q.chapter_id, c.title as chapter_title, q.kind, q.style, q.stem, q.q, q.opts, q.ans, q.exp, q.board, q.book_ref
    from public.wrong_bank wb
    join public.questions q on q.id = wb.question_id
    join public.chapters c on c.id = q.chapter_id
    where wb.student_id = p_student_id
      and (p_chapter_id is null or wb.chapter_id = p_chapter_id)
    order by wb.updated_at desc
  ) t;
$$;

create or replace function public.wb_remove(p_student_id uuid, p_question_id uuid)
returns void
language sql
security definer
set search_path = public, extensions
as $$
  delete from public.wrong_bank where student_id = p_student_id and question_id = p_question_id;
$$;

-- Student Progress Analytics
create or replace function public.st_progress(p_student_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_stats jsonb;
  v_by_chap jsonb;
  v_recent jsonb;
begin
  select jsonb_build_object(
    'sessions', count(*)::int,
    'total_q', coalesce(sum(total_q), 0)::int,
    'correct_q', coalesce(sum(correct_q), 0)::int,
    'total_sec', coalesce(sum(duration_sec), 0)::int,
    'wb_count', (select count(*)::int from public.wrong_bank where student_id = p_student_id)
  ) into v_stats
  from public.practice_logs where student_id = p_student_id;

  select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb) into v_by_chap
  from (
    select pl.chapter_id, c.title, c.paper, count(*)::int as sessions,
           sum(pl.total_q)::int as total_q, sum(pl.correct_q)::int as correct_q
    from public.practice_logs pl
    join public.chapters c on c.id = pl.chapter_id
    where pl.student_id = p_student_id and pl.chapter_id is not null
    group by pl.chapter_id, c.title, c.paper
    order by sum(pl.total_q) desc
  ) t;

  select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb) into v_recent
  from (
    select pl.id, pl.mode, pl.chapter_id, c.title as chapter_title, pl.total_q, pl.correct_q, pl.duration_sec, pl.created_at
    from public.practice_logs pl
    left join public.chapters c on c.id = pl.chapter_id
    where pl.student_id = p_student_id
    order by pl.created_at desc
    limit 20
  ) t;

  return jsonb_build_object('stats', v_stats, 'chapters', v_by_chap, 'recent', v_recent);
end;
$$;

-- Student Error Report on a Question
create or replace function public.report_question(
  p_question_id uuid,
  p_student_id uuid default null,
  p_reason text default 'ভুল উত্তর',
  p_note text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  insert into public.question_reports(question_id, student_id, reason, note)
  values (p_question_id, p_student_id, coalesce(p_reason, 'ভুল উত্তর'), coalesce(p_note, ''));
  return jsonb_build_object('ok', true);
end;
$$;

-- ============================================================
-- 2. LIVE CLASSROOM TEST RPCs (স্যারের টেস্ট)
-- ============================================================

create or replace function public.test_info(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_t record;
begin
  select * into v_t from public.live_tests where upper(trim(code)) = upper(trim(p_code));
  if not found then
    raise exception 'এই কোডে কোনো টেস্ট পাওয়া যায়নি';
  end if;
  return jsonb_build_object(
    'id', v_t.id,
    'code', v_t.code,
    'title', v_t.title,
    'paper', v_t.paper,
    'cls', v_t.cls,
    'dept', v_t.dept,
    'guest_mode', v_t.guest_mode,
    'total_q', v_t.total_q,
    'duration_min', v_t.duration_min,
    'timer_mode', v_t.timer_mode,
    'show_result_mode', v_t.show_result_mode,
    'start_at', v_t.start_at,
    'status', v_t.status,
    'server_time', now()
  );
end;
$$;

create or replace function public.join_test(
  p_code text,
  p_student_id uuid default null,
  p_guest_name text default '',
  p_guest_roll text default '',
  p_device_key text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_t record;
  v_att record;
  v_qs jsonb;
begin
  select * into v_t from public.live_tests where upper(trim(code)) = upper(trim(p_code));
  if not found then
    raise exception 'এই কোডে কোনো টেস্ট পাওয়া যায়নি';
  end if;
  if v_t.status = 'closed' then
    raise exception 'এই টেস্টের সময় শেষ হয়ে গেছে';
  end if;

  if p_student_id is not null then
    select * into v_att from public.test_attempts where test_id = v_t.id and student_id = p_student_id limit 1;
  elsif length(trim(p_device_key)) > 0 then
    select * into v_att from public.test_attempts where test_id = v_t.id and device_key = p_device_key limit 1;
  end if;

  if not found then
    insert into public.test_attempts (test_id, student_id, guest_name, guest_roll, device_key, total)
    values (v_t.id, p_student_id, trim(coalesce(p_guest_name, '')), trim(coalesce(p_guest_roll, '')), coalesce(p_device_key, ''), jsonb_array_length(v_t.q_ids))
    returning * into v_att;
  end if;

  select coalesce(jsonb_agg(row_to_json(qt) order by qt.ord), '[]'::jsonb) into v_qs
  from (
    select q.id, q.chapter_id, c.title as chapter_title, q.kind, q.style, q.stem, q.q, q.opts, q.board, q.extra, u.ord
    from jsonb_array_elements_text(v_t.q_ids) with ordinality as u(qid, ord)
    join public.questions q on q.id = u.qid::uuid
    join public.chapters c on c.id = q.chapter_id
  ) qt;

  return jsonb_build_object(
    'attempt_id', v_att.id,
    'status', v_att.status,
    'answers', v_att.answers,
    'started_at', v_att.started_at,
    'tab_leaves', v_att.tab_leaves,
    'test', jsonb_build_object(
      'id', v_t.id, 'code', v_t.code, 'title', v_t.title, 'duration_min', v_t.duration_min,
      'timer_mode', v_t.timer_mode, 'start_at', v_t.start_at, 'show_result_mode', v_t.show_result_mode,
      'status', v_t.status, 'server_time', now()
    ),
    'questions', v_qs
  );
end;
$$;

create or replace function public.save_answers(
  p_attempt_id uuid,
  p_answers jsonb,
  p_tab_leaves integer default null
)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  update public.test_attempts
  set answers = coalesce(p_answers, answers),
      tab_leaves = coalesce(p_tab_leaves, tab_leaves)
  where id = p_attempt_id and status = 'active';
end;
$$;

create or replace function public.submit_attempt(
  p_attempt_id uuid,
  p_answers jsonb default null,
  p_tab_leaves integer default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_att record;
  v_t record;
  v_final_ans jsonb;
  v_score integer := 0;
  v_total integer := 0;
  v_qid text;
  v_q record;
  v_uans jsonb;
begin
  select * into v_att from public.test_attempts where id = p_attempt_id;
  if not found then raise exception 'অংশগ্রহণ খুঁজে পাওয়া যায়নি'; end if;
  select * into v_t from public.live_tests where id = v_att.test_id;

  v_final_ans := coalesce(p_answers, v_att.answers);

  for v_qid in select jsonb_array_elements_text(v_t.q_ids) loop
    v_total := v_total + 1;
    select * into v_q from public.questions where id = v_qid::uuid;
    continue when not found;
    v_uans := v_final_ans -> v_qid;
    if v_uans is not null and (v_uans = v_q.ans or v_uans::text = v_q.ans::text) then
      v_score := v_score + 1;
    end if;
  end loop;

  update public.test_attempts
  set answers = v_final_ans,
      score = v_score,
      total = v_total,
      tab_leaves = coalesce(p_tab_leaves, tab_leaves),
      status = 'submitted',
      submitted_at = coalesce(submitted_at, now())
  where id = p_attempt_id;

  return jsonb_build_object(
    'attempt_id', p_attempt_id,
    'score', v_score,
    'total', v_total,
    'show_result_mode', v_t.show_result_mode,
    'test_status', v_t.status
  );
end;
$$;

create or replace function public.get_result(p_attempt_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_att record;
  v_t record;
  v_items jsonb := '[]'::jsonb;
  v_qid text;
  v_q record;
  v_uans jsonb;
begin
  select * into v_att from public.test_attempts where id = p_attempt_id;
  if not found then raise exception 'ফলাফল পাওয়া যায়নি'; end if;
  select * into v_t from public.live_tests where id = v_att.test_id;

  if v_t.show_result_mode = 'after_close' and v_t.status <> 'closed' then
    return jsonb_build_object(
      'locked', true,
      'message', 'শিক্ষক টেস্ট বন্ধ করার পর ফলাফল ও উত্তর দেখতে পাবে।'
    );
  end if;

  for v_qid in select jsonb_array_elements_text(v_t.q_ids) loop
    select q.*, c.title as chapter_title into v_q
    from public.questions q join public.chapters c on c.id = q.chapter_id
    where q.id = v_qid::uuid;
    continue when not found;
    v_uans := v_att.answers -> v_qid;
    v_items := v_items || jsonb_build_array(jsonb_build_object(
      'id', v_q.id, 'chapter_title', v_q.chapter_title, 'kind', v_q.kind, 'style', v_q.style,
      'stem', v_q.stem, 'q', v_q.q, 'opts', v_q.opts, 'ans', v_q.ans, 'exp', v_q.exp,
      'board', v_q.board, 'user_ans', v_uans,
      'ok', (v_uans is not null and (v_uans = v_q.ans or v_uans::text = v_q.ans::text))
    ));
  end loop;

  return jsonb_build_object(
    'locked', false,
    'score', v_att.score,
    'total', v_att.total,
    'test_title', v_t.title,
    'items', v_items
  );
end;
$$;

-- ============================================================
-- 3. TEACHER ADMIN RPCs (Require public.is_admin())
-- ============================================================

create or replace function public.admin_whoami()
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_row record;
begin
  select * into v_row from public.admin_users where user_id = auth.uid();
  if not found then
    raise exception 'শিক্ষক অনুমোদন পাওয়া যায়নি';
  end if;
  return to_jsonb(v_row);
end;
$$;

create or replace function public.admin_live()
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_online integer;
  v_in_test integer;
  v_today_students integer;
  v_today_sec integer;
  v_today_q integer;
  v_total_accounts integer;
  v_drafts integer;
  v_reports integer;
  v_active_list jsonb;
  v_chart jsonb;
  v_chapters jsonb;
begin
  if not public.is_admin() then raise exception 'অননুমোদিত'; end if;

  select count(*)::int into v_online from public.students where last_seen > now() - interval '3 minutes';
  select count(*)::int into v_in_test from public.test_attempts where status = 'active' and started_at > now() - interval '2 hours';
  select count(distinct coalesce(student_id::text, id::text))::int,
         coalesce(sum(duration_sec), 0)::int,
         coalesce(sum(total_q), 0)::int
  into v_today_students, v_today_sec, v_today_q
  from public.practice_logs where created_at >= date_trunc('day', now());

  select count(*)::int into v_total_accounts from public.students;
  select count(*)::int into v_drafts from public.questions where status = 'draft';
  select count(*)::int into v_reports from public.question_reports where resolved = false;

  select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb) into v_active_list
  from (
    select id, cls, dept, roll, name, current_activity, last_seen
    from public.students
    where last_seen > now() - interval '15 minutes'
    order by last_seen desc
    limit 25
  ) t;

  select coalesce(jsonb_agg(row_to_json(t) order by t.day), '[]'::jsonb) into v_chart
  from (
    select to_char(d::date, 'MM-DD') as day,
           coalesce(count(pl.id), 0)::int as sessions,
           coalesce(sum(pl.total_q), 0)::int as answers
    from generate_series(current_date - interval '13 days', current_date, interval '1 day') d
    left join public.practice_logs pl on pl.created_at::date = d::date
    group by d::date
  ) t;

  select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb) into v_chapters
  from (
    select c.id, c.title, c.paper, count(pl.id)::int as sessions,
           coalesce(sum(pl.total_q), 0)::int as total_q,
           coalesce(sum(pl.correct_q), 0)::int as correct_q
    from public.practice_logs pl
    join public.chapters c on c.id = pl.chapter_id
    group by c.id, c.title, c.paper
    order by sum(pl.total_q) desc
    limit 12
  ) t;

  return jsonb_build_object(
    'stats', jsonb_build_object(
      'online', v_online, 'in_test', v_in_test, 'today_students', v_today_students,
      'today_sec', v_today_sec, 'today_q', v_today_q, 'total_accounts', v_total_accounts,
      'drafts', v_drafts, 'reports', v_reports
    ),
    'active_students', v_active_list,
    'chart_14d', v_chart,
    'chapter_accuracy', v_chapters
  );
end;
$$;

create or replace function public.admin_chapters()
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if not public.is_admin() then raise exception 'অননুমোদিত'; end if;
  return (
    select coalesce(jsonb_agg(row_to_json(t) order by t.paper, t.sort_order), '[]'::jsonb)
    from (
      select ch.*,
        (select count(*)::int from public.questions q where q.chapter_id = ch.id and q.status = 'approved') as approved_q,
        (select count(*)::int from public.questions q where q.chapter_id = ch.id and q.status = 'draft') as draft_q,
        (select count(*)::int from public.questions q where q.chapter_id = ch.id and length(trim(q.board)) > 0) as board_q
      from public.chapters ch
    ) t
  );
end;
$$;

create or replace function public.admin_save_chapter(p_row jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if not public.is_admin() then raise exception 'অননুমোদিত'; end if;
  insert into public.chapters(id, paper, section, title, author, exam_tier, weight, active, in_syllabus_27_28, source_ref, sort_order)
  values (
    p_row->>'id',
    (p_row->>'paper')::smallint,
    p_row->>'section',
    p_row->>'title',
    coalesce(p_row->>'author', ''),
    coalesce(p_row->>'exam_tier', 'half'),
    coalesce((p_row->>'weight')::int, 5),
    coalesce((p_row->>'active')::boolean, true),
    coalesce((p_row->>'in_syllabus_27_28')::boolean, true),
    coalesce(p_row->>'source_ref', ''),
    coalesce((p_row->>'sort_order')::int, 0)
  )
  on conflict (id) do update set
    exam_tier = excluded.exam_tier,
    weight = excluded.weight,
    active = excluded.active,
    in_syllabus_27_28 = excluded.in_syllabus_27_28,
    title = excluded.title,
    author = excluded.author;
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.admin_questions(
  p_chapter_id text default null,
  p_status text default null,
  p_kind text default null,
  p_search text default null,
  p_limit integer default 100
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if not public.is_admin() then raise exception 'অননুমোদিত'; end if;
  return (
    select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb)
    from (
      select q.*, c.title as chapter_title
      from public.questions q
      join public.chapters c on c.id = q.chapter_id
      where (p_chapter_id is null or q.chapter_id = p_chapter_id)
        and (p_status is null or q.status = p_status)
        and (p_kind is null or q.kind = p_kind)
        and (p_search is null or length(trim(p_search)) = 0 or q.q ilike '%' || p_search || '%' or q.stem ilike '%' || p_search || '%' or q.board ilike '%' || p_search || '%')
      order by q.created_at desc
      limit least(coalesce(p_limit, 100), 300)
    ) t
  );
end;
$$;

create or replace function public.admin_save_question(p_q jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_id uuid;
begin
  if not public.is_admin() then raise exception 'অননুমোদিত'; end if;
  v_id := nullif(p_q->>'id', '')::uuid;

  if v_id is null then
    insert into public.questions(chapter_id, paper, kind, style, stem, q, opts, ans, exp, board, book_ref, grp_key, subtopic, extra, status, active, in_practice, in_test)
    values (
      p_q->>'chapter_id', (p_q->>'paper')::smallint, p_q->>'kind', coalesce(p_q->>'style', 'সাধারণ বহুনির্বাচনি'),
      coalesce(p_q->>'stem', ''), p_q->>'q', coalesce(p_q->'opts', '[]'::jsonb), coalesce(p_q->'ans', '0'::jsonb),
      coalesce(p_q->>'exp', ''), coalesce(p_q->>'board', ''), coalesce(p_q->>'book_ref', ''), coalesce(p_q->>'grp_key', ''),
      coalesce(p_q->>'subtopic', ''), coalesce(p_q->'extra', '{}'::jsonb), coalesce(p_q->>'status', 'approved'),
      coalesce((p_q->>'active')::boolean, true), coalesce((p_q->>'in_practice')::boolean, true), coalesce((p_q->>'in_test')::boolean, true)
    ) returning id into v_id;
  else
    update public.questions set
      chapter_id = p_q->>'chapter_id', paper = (p_q->>'paper')::smallint, kind = p_q->>'kind',
      style = coalesce(p_q->>'style', style), stem = coalesce(p_q->>'stem', ''), q = p_q->>'q',
      opts = coalesce(p_q->'opts', '[]'::jsonb), ans = coalesce(p_q->'ans', '0'::jsonb),
      exp = coalesce(p_q->>'exp', ''), board = coalesce(p_q->>'board', ''), book_ref = coalesce(p_q->>'book_ref', ''),
      grp_key = coalesce(p_q->>'grp_key', ''), subtopic = coalesce(p_q->>'subtopic', ''),
      extra = coalesce(p_q->'extra', '{}'::jsonb), status = coalesce(p_q->>'status', 'approved'),
      active = coalesce((p_q->>'active')::boolean, true),
      in_practice = coalesce((p_q->>'in_practice')::boolean, true),
      in_test = coalesce((p_q->>'in_test')::boolean, true)
    where id = v_id;
  end if;

  return jsonb_build_object('ok', true, 'id', v_id);
end;
$$;

create or replace function public.admin_bulk_questions(p_ids uuid[], p_action text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if not public.is_admin() then raise exception 'অননুমোদিত'; end if;
  if p_action = 'approve' then
    update public.questions set status = 'approved' where id = any(p_ids);
  elsif p_action = 'draft' then
    update public.questions set status = 'draft' where id = any(p_ids);
  elsif p_action = 'activate' then
    update public.questions set active = true where id = any(p_ids);
  elsif p_action = 'deactivate' then
    update public.questions set active = false where id = any(p_ids);
  elsif p_action = 'delete' then
    delete from public.questions where id = any(p_ids);
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.admin_import(p_items jsonb, p_default_status text default 'draft')
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_item jsonb;
  v_cnt integer := 0;
begin
  if not public.is_admin() then raise exception 'অননুমোদিত'; end if;
  for v_item in select jsonb_array_elements(p_items) loop
    insert into public.questions(chapter_id, paper, kind, style, stem, q, opts, ans, exp, board, book_ref, grp_key, subtopic, extra, status)
    values (
      v_item->>'chapter_id',
      coalesce((v_item->>'paper')::smallint, 1),
      coalesce(v_item->>'kind', 'mcq'),
      coalesce(v_item->>'style', 'সাধারণ বহুনির্বাচনি'),
      coalesce(v_item->>'stem', ''),
      v_item->>'q',
      coalesce(v_item->'opts', '[]'::jsonb),
      coalesce(v_item->'ans', '0'::jsonb),
      coalesce(v_item->>'exp', ''),
      coalesce(v_item->>'board', ''),
      coalesce(v_item->>'book_ref', ''),
      coalesce(v_item->>'grp_key', ''),
      coalesce(v_item->>'subtopic', ''),
      coalesce(v_item->'extra', '{}'::jsonb),
      coalesce(v_item->>'status', p_default_status)
    );
    v_cnt := v_cnt + 1;
  end loop;
  return jsonb_build_object('inserted', v_cnt);
end;
$$;

create or replace function public.admin_reports()
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if not public.is_admin() then raise exception 'অননুমোদিত'; end if;
  return (
    select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb)
    from (
      select r.*, q.q, q.chapter_id, c.title as chapter_title, s.name as student_name, s.roll as student_roll
      from public.question_reports r
      join public.questions q on q.id = r.question_id
      join public.chapters c on c.id = q.chapter_id
      left join public.students s on s.id = r.student_id
      order by r.resolved asc, r.created_at desc
      limit 200
    ) t
  );
end;
$$;

create or replace function public.admin_resolve_report(p_report_id uuid)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if not public.is_admin() then raise exception 'অননুমোদিত'; end if;
  update public.question_reports set resolved = true where id = p_report_id;
end;
$$;

create or replace function public.admin_students(p_search text default null)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if not public.is_admin() then raise exception 'অননুমোদিত'; end if;
  return (
    select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb)
    from (
      select s.id, s.cls, s.dept, s.roll, s.name, s.suspended, s.last_seen, s.created_at,
        (select count(*)::int from public.practice_logs pl where pl.student_id = s.id) as sessions,
        (select coalesce(sum(pl.total_q), 0)::int from public.practice_logs pl where pl.student_id = s.id) as total_q,
        (select coalesce(sum(pl.correct_q), 0)::int from public.practice_logs pl where pl.student_id = s.id) as correct_q,
        (select count(*)::int from public.wrong_bank wb where wb.student_id = s.id) as wb_count
      from public.students s
      where (p_search is null or length(trim(p_search)) = 0 or s.name ilike '%' || p_search || '%' or s.roll ilike '%' || p_search || '%')
      order by s.last_seen desc
      limit 300
    ) t
  );
end;
$$;

create or replace function public.admin_student_action(p_student_id uuid, p_action text, p_new_pin text default null)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if not public.is_admin() then raise exception 'অননুমোদিত'; end if;
  if p_action = 'suspend' then
    update public.students set suspended = true where id = p_student_id;
  elsif p_action = 'unsuspend' then
    update public.students set suspended = false where id = p_student_id;
  elsif p_action = 'reset_pin' then
    update public.students set pin_hash = crypt(coalesce(nullif(p_new_pin,''), '1234'), gen_salt('bf')) where id = p_student_id;
  elsif p_action = 'delete' then
    delete from public.students where id = p_student_id;
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.admin_promote_batch()
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_cnt integer := 0;
begin
  if not public.is_admin() then raise exception 'অননুমোদিত'; end if;
  update public.students set cls = 'দ্বাদশ' where cls = 'একাদশ';
  get diagnostics v_cnt = row_count;
  return jsonb_build_object('promoted', v_cnt);
end;
$$;

create or replace function public.admin_roster_list()
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if not public.is_admin() then raise exception 'অননুমোদিত'; end if;
  return (select coalesce(jsonb_agg(row_to_json(r) order by r.cls, r.dept, r.roll), '[]'::jsonb) from public.roster r);
end;
$$;

create or replace function public.admin_roster_save(p_cls text, p_dept text, p_rows jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_r jsonb;
  v_cnt integer := 0;
begin
  if not public.is_admin() then raise exception 'অননুমোদিত'; end if;
  for v_r in select jsonb_array_elements(p_rows) loop
    insert into public.roster(cls, dept, roll, name)
    values (p_cls, p_dept, trim(v_r->>'roll'), trim(v_r->>'name'))
    on conflict (cls, dept, roll) do update set name = excluded.name;
    v_cnt := v_cnt + 1;
  end loop;
  return jsonb_build_object('saved', v_cnt);
end;
$$;

create or replace function public.admin_tests()
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if not public.is_admin() then raise exception 'অননুমোদিত'; end if;
  return (
    select coalesce(jsonb_agg(row_to_json(t) order by t.created_at desc), '[]'::jsonb)
    from (
      select lt.*,
        (select count(*)::int from public.test_attempts ta where ta.test_id = lt.id) as joined_count,
        (select count(*)::int from public.test_attempts ta where ta.test_id = lt.id and ta.status = 'submitted') as submitted_count
      from public.live_tests lt
    ) t
  );
end;
$$;

create or replace function public.admin_create_test(p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_code text;
  v_qids jsonb;
  v_chaps text[];
  v_total integer := coalesce((p_payload->>'total_q')::int, 20);
  v_test record;
begin
  if not public.is_admin() then raise exception 'অননুমোদিত'; end if;

  v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
  if p_payload ? 'q_ids' and jsonb_array_length(p_payload->'q_ids') > 0 then
    v_qids := p_payload->'q_ids';
  else
    select array_agg(x) into v_chaps from jsonb_array_elements_text(coalesce(p_payload->'chapter_ids', '[]'::jsonb)) x;
    select coalesce(jsonb_agg(q.id), '[]'::jsonb) into v_qids
    from (
      select id from public.questions
      where status = 'approved' and active = true and in_test = true
        and (v_chaps is null or cardinality(v_chaps) = 0 or chapter_id = any(v_chaps))
      order by random()
      limit v_total
    ) q;
  end if;

  insert into public.live_tests(code, title, paper, cls, dept, guest_mode, total_q, duration_min, timer_mode, show_result_mode, q_ids, start_at, status)
  values (
    v_code,
    p_payload->>'title',
    coalesce((p_payload->>'paper')::smallint, 1),
    coalesce(p_payload->>'cls', 'সকল'),
    coalesce(p_payload->>'dept', 'সকল'),
    coalesce(p_payload->>'guest_mode', 'name_roll'),
    jsonb_array_length(v_qids),
    coalesce((p_payload->>'duration_min')::int, 20),
    coalesce(p_payload->>'timer_mode', 'individual'),
    coalesce(p_payload->>'show_result_mode', 'immediate'),
    v_qids,
    coalesce((p_payload->>'start_at')::timestamptz, now()),
    coalesce(p_payload->>'status', 'live')
  ) returning * into v_test;

  return to_jsonb(v_test);
end;
$$;

create or replace function public.admin_test_detail(p_test_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_test record;
  v_attempts jsonb;
  v_questions jsonb;
begin
  if not public.is_admin() then raise exception 'অননুমোদিত'; end if;
  select * into v_test from public.live_tests where id = p_test_id;
  if not found then raise exception 'টেস্ট পাওয়া যায়নি'; end if;

  select coalesce(jsonb_agg(row_to_json(t) order by t.score desc, t.submitted_at asc), '[]'::jsonb) into v_attempts
  from (
    select ta.*, coalesce(s.name, ta.guest_name, 'বেনামি') as display_name,
           coalesce(s.roll, ta.guest_roll, '-') as display_roll,
           coalesce(s.cls, '-') as cls, coalesce(s.dept, '-') as dept
    from public.test_attempts ta
    left join public.students s on s.id = ta.student_id
    where ta.test_id = p_test_id
  ) t;

  select coalesce(jsonb_agg(row_to_json(qt) order by qt.ord), '[]'::jsonb) into v_questions
  from (
    select q.id, q.q, q.ans, q.chapter_id, c.title as chapter_title, u.ord
    from jsonb_array_elements_text(v_test.q_ids) with ordinality as u(qid, ord)
    join public.questions q on q.id = u.qid::uuid
    join public.chapters c on c.id = q.chapter_id
  ) qt;

  return jsonb_build_object('test', to_jsonb(v_test), 'attempts', v_attempts, 'questions', v_questions);
end;
$$;

create or replace function public.admin_test_action(p_test_id uuid, p_action text, p_delay_min integer default 0)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if not public.is_admin() then raise exception 'অননুমোদিত'; end if;
  if p_action = 'start' then
    update public.live_tests set status = 'live', start_at = now() + (coalesce(p_delay_min,0) || ' minutes')::interval where id = p_test_id;
  elsif p_action = 'close' then
    update public.live_tests set status = 'closed' where id = p_test_id;
  elsif p_action = 'delete' then
    delete from public.live_tests where id = p_test_id;
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.admin_reset_attempt(p_attempt_id uuid)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if not public.is_admin() then raise exception 'অননুমোদিত'; end if;
  delete from public.test_attempts where id = p_attempt_id;
end;
$$;

create or replace function public.admin_save_settings(p_cfg jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if not public.is_admin() then raise exception 'অননুমোদিত'; end if;
  update public.app_config set
    app_name = coalesce(p_cfg->>'app_name', app_name),
    college_name = coalesce(p_cfg->>'college_name', college_name),
    teacher_name = coalesce(p_cfg->>'teacher_name', teacher_name),
    notice = coalesce(p_cfg->>'notice', notice),
    wb_master = coalesce((p_cfg->>'wb_master')::int, wb_master),
    reg_open = coalesce((p_cfg->>'reg_open')::boolean, reg_open),
    roster_only = coalesce((p_cfg->>'roster_only')::boolean, roster_only),
    maintenance = coalesce((p_cfg->>'maintenance')::boolean, maintenance),
    guest_log_enabled = coalesce((p_cfg->>'guest_log_enabled')::boolean, guest_log_enabled),
    class_exams = coalesce(p_cfg->'class_exams', class_exams),
    updated_at = now()
  where id = 1;
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.admin_backup()
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if not public.is_admin() then raise exception 'অননুমোদিত'; end if;
  return jsonb_build_object(
    'exported_at', now(),
    'config', (select to_jsonb(c) from public.app_config c where id = 1),
    'chapters', (select coalesce(jsonb_agg(c), '[]'::jsonb) from public.chapters c),
    'questions', (select coalesce(jsonb_agg(q), '[]'::jsonb) from public.questions q),
    'students', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'cls', cls, 'dept', dept, 'roll', roll, 'name', name, 'created_at', created_at)), '[]'::jsonb) from public.students),
    'roster', (select coalesce(jsonb_agg(r), '[]'::jsonb) from public.roster r)
  );
end;
$$;

notify pgrst, 'reload schema';
