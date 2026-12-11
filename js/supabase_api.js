/**
 * বাংলা চর্চা — Supabase + LocalStorage সিঙ্ক লেয়ার (BC_API)
 * Supabase কনফিগার করা থাকলে সরাসরি PostgREST RPC ও Auth-এর সাথে সিঙ্ক হয়।
 * কনফিগার না করা থাকলে বা অফলাইন থাকলে localStorage + BC_SEED ভিত্তিক লোকাল ইঞ্জিনে চলে।
 */
window.BC_API = (function () {
  var LOCAL_KEY = 'bc_local_db_v1';
  var SES_KEY = 'bc_ses';
  var ADMIN_SES_KEY = 'bc_admin_ses';
  var QUEUE_KEY = 'bc_sync_queue';
  var DEV_KEY = 'bc_device_id';

  function getDeviceId() {
    var id = localStorage.getItem(DEV_KEY);
    if (!id) {
      id = 'dev_' + Math.random().toString(36).slice(2) + Date.now().toString(36);
      localStorage.setItem(DEV_KEY, id);
    }
    return id;
  }

  function hasSupabase() {
    var cfg = window.APP_CONFIG || {};
    return !!(cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY);
  }

  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      var r = (Math.random() * 16) | 0;
      return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
    });
  }

  function normalizeAns(a) {
    if (Array.isArray(a)) return JSON.stringify(a);
    return String(a === undefined || a === null ? '' : a).trim();
  }

  function isMatch(uAns, rAns) {
    if (uAns === undefined || uAns === null || uAns === '') return false;
    return normalizeAns(uAns) === normalizeAns(rAns);
  }

  /* ---------------- Local Fallback Store ---------------- */
  function loadLocalDb() {
    var seed = window.BC_SEED || { chapters: [], questions: [] };
    var raw = localStorage.getItem(LOCAL_KEY);
    if (!raw) {
      var fresh = {
        version: seed.version || 1,
        config: {
          app_name: (window.APP_CONFIG && window.APP_CONFIG.APP_NAME) || 'বাংলা চর্চা',
          college_name: (window.APP_CONFIG && window.APP_CONFIG.COLLEGE_NAME) || 'এইচএসসি ২০২৭–২০২৮ সিলেবাস (বাংলা ১ম ও ২য় পত্র)',
          teacher_name: (window.APP_CONFIG && window.APP_CONFIG.TEACHER_NAME) || 'শিক্ষক',
          notice: 'এইচএসসি ২০২৭ ও ২০২৮ সিলেবাসের গদ্য, কবিতা, সহপাঠ ও ব্যাকরণ চর্চা এখন একসাথে!',
          wb_master: 2,
          reg_open: true,
          roster_only: false,
          maintenance: false,
          guest_log_enabled: true,
          class_exams: { 'একাদশ': ['half', 'annual', 'test'], 'দ্বাদশ': ['half', 'annual', 'test'] }
        },
        chapters: JSON.parse(JSON.stringify(seed.chapters || [])),
        questions: JSON.parse(JSON.stringify(seed.questions || [])),
        students: [],
        roster: [],
        wrong_bank: [],
        practice_logs: [],
        live_tests: [],
        test_attempts: [],
        question_reports: []
      };
      localStorage.setItem(LOCAL_KEY, JSON.stringify(fresh));
      return fresh;
    }
    var db = JSON.parse(raw);
    // Upgrade seed questions/chapters if seed version bumped
    if (!db.version || (seed.version && db.version < seed.version)) {
      var existingQIds = {};
      (db.questions || []).forEach(function (q) { existingQIds[q.id] = true; });
      (seed.questions || []).forEach(function (sq) {
        if (!existingQIds[sq.id]) db.questions.push(sq);
      });
      var existingCIds = {};
      (db.chapters || []).forEach(function (c) { existingCIds[c.id] = true; });
      (seed.chapters || []).forEach(function (sc) {
        if (!existingCIds[sc.id]) db.chapters.push(sc);
      });
      db.version = seed.version;
      localStorage.setItem(LOCAL_KEY, JSON.stringify(db));
    }
    return db;
  }

  function saveLocalDb(db) {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(db));
  }

  /* ---------------- Supabase HTTP Helpers ---------------- */
  async function supaRpc(fn, params, jwt) {
    var cfg = window.APP_CONFIG;
    var headers = {
      'Content-Type': 'application/json',
      apikey: cfg.SUPABASE_ANON_KEY
    };
    if (jwt) {
      headers.Authorization = 'Bearer ' + jwt;
    } else if (cfg.SUPABASE_ANON_KEY && cfg.SUPABASE_ANON_KEY.indexOf('eyJ') === 0) {
      headers.Authorization = 'Bearer ' + cfg.SUPABASE_ANON_KEY;
    }
    var lastErr;
    for (var i = 0; i < 2; i++) {
      try {
        var res = await fetch(cfg.SUPABASE_URL + '/rest/v1/rpc/' + fn, {
          method: 'POST',
          headers: headers,
          body: JSON.stringify(params || {})
        });
        var text = await res.text();
        var data = text ? JSON.parse(text) : null;
        if (!res.ok) {
          var httpErr = new Error((data && (data.message || data.error_description || data.hint)) || ('RPC ত্রুটি: ' + res.status));
          httpErr.isHttp = true;
          httpErr.status = res.status;
          throw httpErr;
        }
        return data;
      } catch (err) {
        lastErr = err;
        if (err.isHttp && err.status >= 400 && err.status < 500) throw err;
        await new Promise(function (r) { setTimeout(r, 350 * (i + 1)); });
      }
    }
    throw lastErr;
  }

  function getAdminSession() {
    try { return JSON.parse(localStorage.getItem(ADMIN_SES_KEY) || 'null'); } catch (e) { return null; }
  }

  async function adminLoginSupabase(email, password) {
    var cfg = window.APP_CONFIG;
    if (!hasSupabase()) {
      // Local demo teacher login fallback when Supabase not yet configured
      var ses = { access_token: 'local-admin-token', user: { email: email || 'teacher@local' }, local: true };
      localStorage.setItem(ADMIN_SES_KEY, JSON.stringify(ses));
      return { ok: true, local: true, email: ses.user.email };
    }
    var res = await fetch(cfg.SUPABASE_URL + '/auth/v1/token?grant_type=password', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: cfg.SUPABASE_ANON_KEY
      },
      body: JSON.stringify({ email: email, password: password })
    });
    var data = await res.json();
    if (!res.ok) {
      throw new Error(data.error_description || data.msg || 'লগইন ব্যর্থ হয়েছে');
    }
    localStorage.setItem(ADMIN_SES_KEY, JSON.stringify(data));
    // Claim first admin if needed or verify existing admin
    try {
      await supaRpc('admin_whoami', {}, data.access_token);
    } catch (e) {
      await supaRpc('admin_claim', { p_display_name: cfg.TEACHER_NAME || 'শিক্ষক' }, data.access_token);
    }
    return { ok: true, email: data.user && data.user.email };
  }

  function adminLogout() {
    localStorage.removeItem(ADMIN_SES_KEY);
  }

  /* ---------------- Unified RPC Dispatcher ---------------- */
  async function call(fn, params, options) {
    options = options || {};
    var jwt = options.admin ? (getAdminSession() && getAdminSession().access_token) : null;

    if (hasSupabase() && !(options.admin && getAdminSession() && getAdminSession().local)) {
      try {
        var res = await supaRpc(fn, params, jwt);
        // Attempt flushing queued offline logs in background
        flushQueue();
        return res;
      } catch (err) {
        if (options.admin || !options.fallbackLocal || (err.isHttp && err.status >= 400 && err.status < 500)) throw err;
      }
    }

    return execLocalRpc(fn, params || {});
  }

  /* ---------------- Sync Queue for Offline Logs ---------------- */
  function queueOffline(fn, params) {
    try {
      var q = JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]');
      q.push({ fn: fn, params: params, ts: Date.now() });
      localStorage.setItem(QUEUE_KEY, JSON.stringify(q.slice(-50)));
    } catch (e) {}
  }

  async function flushQueue() {
    if (!hasSupabase()) return;
    var raw = localStorage.getItem(QUEUE_KEY);
    if (!raw) return;
    var q = [];
    try { q = JSON.parse(raw); } catch (e) { return; }
    if (!q.length) return;
    var remain = [];
    for (var i = 0; i < q.length; i++) {
      try {
        await supaRpc(q[i].fn, q[i].params);
      } catch (e) {
        remain.push(q[i]);
      }
    }
    localStorage.setItem(QUEUE_KEY, JSON.stringify(remain));
  }

  /* ---------------- Local RPC Emulator ---------------- */
  function execLocalRpc(fn, p) {
    var db = loadLocalDb();
    var nowIso = new Date().toISOString();

    if (fn === 'app_meta') {
      var chapters = db.chapters
        .filter(function (c) { return c.active !== false; })
        .sort(function (a, b) { return (a.paper - b.paper) || ((a.sort_order || 0) - (b.sort_order || 0)); })
        .map(function (c) {
          var qs = db.questions.filter(function (q) {
            return q.chapter_id === c.id && q.status === 'approved' && q.active !== false && q.in_practice !== false;
          });
          var byKind = {}, byStyle = {}, boardQ = 0;
          qs.forEach(function (q) {
            byKind[q.kind] = (byKind[q.kind] || 0) + 1;
            byStyle[q.style] = (byStyle[q.style] || 0) + 1;
            if (q.board && q.board.trim()) boardQ++;
          });
          return Object.assign({}, c, { total_q: qs.length, board_q: boardQ, by_kind: byKind, by_style: byStyle });
        });
      return { server_time: nowIso, config: db.config, chapters: chapters };
    }

    if (fn === 'st_register') {
      if (!db.config.reg_open) throw new Error('নতুন অ্যাকাউন্ট খোলা সাময়িকভাবে বন্ধ আছে');
      if (db.config.roster_only) {
        var inR = db.roster.some(function (r) { return r.cls === p.p_cls && r.dept === p.p_dept && r.roll === p.p_roll.trim(); });
        if (!inR) throw new Error('তোমার রোল শিক্ষক নির্ধারিত রোস্টারে নেই');
      }
      var dup = db.students.some(function (s) { return s.cls === p.p_cls && s.dept === p.p_dept && s.roll === p.p_roll.trim(); });
      if (dup) throw new Error('এই শ্রেণি, বিভাগ ও রোলে আগে থেকেই অ্যাকাউন্ট আছে। লগইন করো।');
      var st = {
        id: uuid(), cls: p.p_cls, dept: p.p_dept, roll: p.p_roll.trim(),
        name: p.p_name.trim(), dob: p.p_dob || '', pin: String(p.p_pin).trim(),
        suspended: false, current_activity: 'সদ্য নিবন্ধিত', last_seen: nowIso, created_at: nowIso
      };
      db.students.push(st);
      saveLocalDb(db);
      return { id: st.id, cls: st.cls, dept: st.dept, roll: st.roll, name: st.name };
    }

    if (fn === 'st_login') {
      var found = db.students.find(function (s) {
        return s.cls === p.p_cls && s.dept === p.p_dept && s.roll === p.p_roll.trim();
      });
      if (!found) throw new Error('এই তথ্যে কোনো অ্যাকাউন্ট পাওয়া যায়নি');
      if (found.suspended) throw new Error('তোমার অ্যাকাউন্টটি স্থগিত করা হয়েছে');
      if (found.pin !== String(p.p_pin).trim()) throw new Error('পিন নম্বর ভুল হয়েছে');
      found.last_seen = nowIso;
      found.current_activity = 'হোমপেজে';
      saveLocalDb(db);
      return { id: found.id, cls: found.cls, dept: found.dept, roll: found.roll, name: found.name };
    }

    if (fn === 'st_ping') {
      var pst = db.students.find(function (s) { return s.id === p.p_student_id; });
      if (pst) {
        pst.last_seen = nowIso;
        pst.current_activity = p.p_activity || '';
        saveLocalDb(db);
      }
      return null;
    }

    if (fn === 'pr_start') {
      var chapMap = {};
      db.chapters.forEach(function (c) { chapMap[c.id] = c; });
      var pool = [];
      if (p.p_wb_only && p.p_student_id) {
        var wbRows = db.wrong_bank.filter(function (w) {
          return w.student_id === p.p_student_id && (!p.p_wb_chapter || w.chapter_id === p.p_wb_chapter);
        });
        pool = wbRows.map(function (w) {
          return db.questions.find(function (q) { return q.id === w.question_id && q.active !== false; });
        }).filter(Boolean);
      } else {
        pool = db.questions.filter(function (q) {
          var ch = chapMap[q.chapter_id];
          if (!ch || ch.active === false) return false;
          if (q.status !== 'approved' || q.active === false || q.in_practice === false) return false;
          if (p.p_paper && q.paper !== p.p_paper) return false;
          if (p.p_chapter_ids && p.p_chapter_ids.length && p.p_chapter_ids.indexOf(q.chapter_id) === -1) return false;
          if (p.p_kinds && p.p_kinds.length && p.p_kinds.indexOf(q.kind) === -1) return false;
          if (p.p_styles && p.p_styles.length && p.p_styles.indexOf(q.style) === -1) return false;
          if (p.p_board_only && !(q.board && q.board.trim())) return false;
          return true;
        });
      }
      // Shuffle (weighted by chapter weight if p_weighted)
      pool = pool.slice().sort(function (a, b) {
        var wa = p.p_weighted ? Math.max((chapMap[a.chapter_id] && chapMap[a.chapter_id].weight) || 5, 1) : 1;
        var wb = p.p_weighted ? Math.max((chapMap[b.chapter_id] && chapMap[b.chapter_id].weight) || 5, 1) : 1;
        return (Math.random() / wa) - (Math.random() / wb);
      });
      var lim = Math.min(p.p_limit || 20, 100);
      return pool.slice(0, lim).map(function (q) {
        var ch = chapMap[q.chapter_id] || {};
        return {
          id: q.id, chapter_id: q.chapter_id, chapter_title: ch.title || '',
          paper: q.paper, kind: q.kind, style: q.style, stem: q.stem || '',
          q: q.q, opts: q.opts || [], board: q.board || '', book_ref: q.book_ref || '',
          grp_key: q.grp_key || '', subtopic: q.subtopic || '', extra: q.extra || {}
        };
      });
    }

    if (fn === 'pr_check') {
      var qObj = db.questions.find(function (q) { return q.id === p.p_question_id; });
      if (!qObj) throw new Error('প্রশ্নটি পাওয়া যায়নি');
      var ok = isMatch(p.p_user_ans, qObj.ans);
      if (p.p_student_id) {
        var master = db.config.wb_master || 2;
        var idx = db.wrong_bank.findIndex(function (w) { return w.student_id === p.p_student_id && w.question_id === qObj.id; });
        if (ok) {
          if (idx > -1) {
            db.wrong_bank[idx].streak_ok += 1;
            db.wrong_bank[idx].updated_at = nowIso;
            if (db.wrong_bank[idx].streak_ok >= master) db.wrong_bank.splice(idx, 1);
          }
        } else {
          if (idx > -1) {
            db.wrong_bank[idx].wrong_count += 1;
            db.wrong_bank[idx].streak_ok = 0;
            db.wrong_bank[idx].updated_at = nowIso;
          } else {
            db.wrong_bank.push({
              student_id: p.p_student_id, question_id: qObj.id, chapter_id: qObj.chapter_id,
              wrong_count: 1, streak_ok: 0, updated_at: nowIso
            });
          }
        }
        saveLocalDb(db);
      }
      return { ok: ok, ans: qObj.ans, exp: qObj.exp || '', book_ref: qObj.book_ref || '' };
    }

    if (fn === 'pr_finish') {
      var ansMap = p.p_answers || {};
      var qids = p.p_q_ids || [];
      var master2 = db.config.wb_master || 2;
      var correct = 0;
      var reviews = qids.map(function (qid) {
        var q = db.questions.find(function (item) { return item.id === qid; });
        if (!q) return null;
        var uAns = ansMap[qid];
        var ok = isMatch(uAns, q.ans);
        if (ok) correct++;
        if (p.p_student_id) {
          var wi = db.wrong_bank.findIndex(function (w) { return w.student_id === p.p_student_id && w.question_id === qid; });
          if (ok) {
            if (wi > -1) {
              db.wrong_bank[wi].streak_ok += 1;
              if (db.wrong_bank[wi].streak_ok >= master2) db.wrong_bank.splice(wi, 1);
            }
          } else {
            if (wi > -1) {
              db.wrong_bank[wi].wrong_count += 1;
              db.wrong_bank[wi].streak_ok = 0;
              db.wrong_bank[wi].updated_at = nowIso;
            } else {
              db.wrong_bank.push({
                student_id: p.p_student_id, question_id: qid, chapter_id: q.chapter_id,
                wrong_count: 1, streak_ok: 0, updated_at: nowIso
              });
            }
          }
        }
        return { id: qid, user_ans: uAns, ok: ok, ans: q.ans, exp: q.exp || '', book_ref: q.book_ref || '' };
      }).filter(Boolean);

      if (p.p_student_id || db.config.guest_log_enabled) {
        db.practice_logs.unshift({
          id: uuid(), student_id: p.p_student_id || null, is_guest: !p.p_student_id,
          chapter_id: p.p_chapter_id || null, mode: p.p_mode || 'chapter',
          total_q: qids.length, correct_q: correct, duration_sec: p.p_duration_sec || 0, created_at: nowIso
        });
      }
      saveLocalDb(db);
      return { total: qids.length, correct: correct, reviews: reviews };
    }

    if (fn === 'wb_summary') {
      var chapById = {};
      db.chapters.forEach(function (c) { chapById[c.id] = c; });
      var grp = {};
      db.wrong_bank.filter(function (w) { return w.student_id === p.p_student_id; }).forEach(function (w) {
        if (!grp[w.chapter_id]) {
          var c = chapById[w.chapter_id] || {};
          grp[w.chapter_id] = { chapter_id: w.chapter_id, title: c.title || w.chapter_id, paper: c.paper || 1, section: c.section || '', sort_order: c.sort_order || 0, cnt: 0 };
        }
        grp[w.chapter_id].cnt++;
      });
      return Object.values(grp);
    }

    if (fn === 'wb_list') {
      var cMap = {};
      db.chapters.forEach(function (c) { cMap[c.id] = c; });
      return db.wrong_bank.filter(function (w) {
        return w.student_id === p.p_student_id && (!p.p_chapter_id || w.chapter_id === p.p_chapter_id);
      }).map(function (w) {
        var q = db.questions.find(function (qq) { return qq.id === w.question_id; });
        if (!q) return null;
        return Object.assign({}, q, {
          chapter_title: (cMap[q.chapter_id] && cMap[q.chapter_id].title) || '',
          wrong_count: w.wrong_count, streak_ok: w.streak_ok, updated_at: w.updated_at
        });
      }).filter(Boolean);
    }

    if (fn === 'wb_remove') {
      db.wrong_bank = db.wrong_bank.filter(function (w) {
        return !(w.student_id === p.p_student_id && w.question_id === p.p_question_id);
      });
      saveLocalDb(db);
      return null;
    }

    if (fn === 'st_progress') {
      var logs = db.practice_logs.filter(function (l) { return l.student_id === p.p_student_id; });
      var cMap2 = {};
      db.chapters.forEach(function (c) { cMap2[c.id] = c; });
      var totalQ = 0, correctQ = 0, totalSec = 0, byCh = {};
      logs.forEach(function (l) {
        totalQ += l.total_q || 0;
        correctQ += l.correct_q || 0;
        totalSec += l.duration_sec || 0;
        if (l.chapter_id) {
          if (!byCh[l.chapter_id]) {
            var ch = cMap2[l.chapter_id] || {};
            byCh[l.chapter_id] = { chapter_id: l.chapter_id, title: ch.title || l.chapter_id, paper: ch.paper || 1, sessions: 0, total_q: 0, correct_q: 0 };
          }
          byCh[l.chapter_id].sessions++;
          byCh[l.chapter_id].total_q += l.total_q || 0;
          byCh[l.chapter_id].correct_q += l.correct_q || 0;
        }
      });
      return {
        stats: {
          sessions: logs.length, total_q: totalQ, correct_q: correctQ, total_sec: totalSec,
          wb_count: db.wrong_bank.filter(function (w) { return w.student_id === p.p_student_id; }).length
        },
        chapters: Object.values(byCh),
        recent: logs.slice(0, 20).map(function (l) {
          return Object.assign({}, l, { chapter_title: (cMap2[l.chapter_id] && cMap2[l.chapter_id].title) || '' });
        })
      };
    }

    if (fn === 'report_question') {
      db.question_reports.unshift({
        id: uuid(), question_id: p.p_question_id, student_id: p.p_student_id || null,
        reason: p.p_reason || 'ভুল উত্তর', note: p.p_note || '', resolved: false, created_at: nowIso
      });
      saveLocalDb(db);
      return { ok: true };
    }

    if (fn === 'test_info') {
      var code = String(p.p_code || '').trim().toUpperCase();
      var lt = db.live_tests.find(function (t) { return t.code.toUpperCase() === code; });
      if (!lt) throw new Error('এই কোডে কোনো টেস্ট পাওয়া যায়নি');
      return Object.assign({}, lt, { server_time: nowIso });
    }

    if (fn === 'join_test') {
      var code2 = String(p.p_code || '').trim().toUpperCase();
      var lt2 = db.live_tests.find(function (t) { return t.code.toUpperCase() === code2; });
      if (!lt2) throw new Error('এই কোডে কোনো টেস্ট পাওয়া যায়নি');
      if (lt2.status === 'closed') throw new Error('এই টেস্টের সময় শেষ হয়ে গেছে');
      var att = db.test_attempts.find(function (a) {
        return a.test_id === lt2.id && ((p.p_student_id && a.student_id === p.p_student_id) || (!p.p_student_id && p.p_device_key && a.device_key === p.p_device_key));
      });
      if (!att) {
        att = {
          id: uuid(), test_id: lt2.id, student_id: p.p_student_id || null,
          guest_name: p.p_guest_name || '', guest_roll: p.p_guest_roll || '',
          device_key: p.p_device_key || '', answers: {}, score: 0, total: lt2.q_ids.length,
          tab_leaves: 0, status: 'active', started_at: nowIso, submitted_at: null
        };
        db.test_attempts.push(att);
        saveLocalDb(db);
      }
      var cm = {}; db.chapters.forEach(function (c) { cm[c.id] = c.title; });
      var tqs = lt2.q_ids.map(function (qid) {
        var q = db.questions.find(function (qq) { return qq.id === qid; });
        if (!q) return null;
        return {
          id: q.id, chapter_id: q.chapter_id, chapter_title: cm[q.chapter_id] || '',
          kind: q.kind, style: q.style, stem: q.stem || '', q: q.q, opts: q.opts || [], board: q.board || '', extra: q.extra || {}
        };
      }).filter(Boolean);
      return {
        attempt_id: att.id, status: att.status, answers: att.answers, started_at: att.started_at, tab_leaves: att.tab_leaves,
        test: Object.assign({}, lt2, { server_time: nowIso }), questions: tqs
      };
    }

    if (fn === 'save_answers') {
      var att2 = db.test_attempts.find(function (a) { return a.id === p.p_attempt_id; });
      if (att2 && att2.status === 'active') {
        if (p.p_answers) att2.answers = p.p_answers;
        if (typeof p.p_tab_leaves === 'number') att2.tab_leaves = p.p_tab_leaves;
        saveLocalDb(db);
      }
      return null;
    }

    if (fn === 'submit_attempt') {
      var att3 = db.test_attempts.find(function (a) { return a.id === p.p_attempt_id; });
      if (!att3) throw new Error('অংশগ্রহণ খুঁজে পাওয়া যায়নি');
      var lt3 = db.live_tests.find(function (t) { return t.id === att3.test_id; });
      var fAns = p.p_answers || att3.answers || {};
      var sc = 0;
      lt3.q_ids.forEach(function (qid) {
        var q = db.questions.find(function (qq) { return qq.id === qid; });
        if (q && isMatch(fAns[qid], q.ans)) sc++;
      });
      att3.answers = fAns;
      att3.score = sc;
      att3.total = lt3.q_ids.length;
      if (typeof p.p_tab_leaves === 'number') att3.tab_leaves = p.p_tab_leaves;
      att3.status = 'submitted';
      att3.submitted_at = att3.submitted_at || nowIso;
      saveLocalDb(db);
      return { attempt_id: att3.id, score: sc, total: att3.total, show_result_mode: lt3.show_result_mode, test_status: lt3.status };
    }

    if (fn === 'get_result') {
      var att4 = db.test_attempts.find(function (a) { return a.id === p.p_attempt_id; });
      if (!att4) throw new Error('ফলাফল পাওয়া যায়নি');
      var lt4 = db.live_tests.find(function (t) { return t.id === att4.test_id; });
      if (lt4.show_result_mode === 'after_close' && lt4.status !== 'closed') {
        return { locked: true, message: 'শিক্ষক টেস্ট বন্ধ করার পর ফলাফল ও উত্তর দেখতে পাবে।' };
      }
      var cm4 = {}; db.chapters.forEach(function (c) { cm4[c.id] = c.title; });
      var items = lt4.q_ids.map(function (qid) {
        var q = db.questions.find(function (qq) { return qq.id === qid; });
        if (!q) return null;
        var ua = att4.answers[qid];
        return Object.assign({}, q, { chapter_title: cm4[q.chapter_id] || '', user_ans: ua, ok: isMatch(ua, q.ans) });
      }).filter(Boolean);
      return { locked: false, score: att4.score, total: att4.total, test_title: lt4.title, items: items };
    }

    /* ---------------- Admin Local Handlers ---------------- */
    if (fn === 'admin_live') {
      var drafts = db.questions.filter(function (q) { return q.status === 'draft'; }).length;
      var reps = db.question_reports.filter(function (r) { return !r.resolved; }).length;
      var todayStr = nowIso.slice(0, 10);
      var todayLogs = db.practice_logs.filter(function (l) { return (l.created_at || '').slice(0, 10) === todayStr; });
      var tQ = 0, tS = 0;
      todayLogs.forEach(function (l) { tQ += l.total_q || 0; tS += l.duration_sec || 0; });
      return {
        stats: {
          online: db.students.length ? 1 : 0,
          in_test: db.test_attempts.filter(function (a) { return a.status === 'active'; }).length,
          today_students: todayLogs.length,
          today_sec: tS,
          today_q: tQ,
          total_accounts: db.students.length,
          drafts: drafts,
          reports: reps
        },
        active_students: db.students.slice(0, 10),
        chart_14d: [{ day: todayStr.slice(5), sessions: todayLogs.length, answers: tQ }],
        chapter_accuracy: []
      };
    }

    if (fn === 'admin_chapters') {
      return db.chapters.map(function (c) {
        var qs = db.questions.filter(function (q) { return q.chapter_id === c.id; });
        return Object.assign({}, c, {
          approved_q: qs.filter(function (q) { return q.status === 'approved'; }).length,
          draft_q: qs.filter(function (q) { return q.status === 'draft'; }).length,
          board_q: qs.filter(function (q) { return q.board && q.board.trim(); }).length
        });
      });
    }

    if (fn === 'admin_save_chapter') {
      var row = p.p_row || {};
      var ci = db.chapters.findIndex(function (c) { return c.id === row.id; });
      if (ci > -1) db.chapters[ci] = Object.assign({}, db.chapters[ci], row);
      else db.chapters.push(row);
      saveLocalDb(db);
      return { ok: true };
    }

    if (fn === 'admin_questions') {
      var cm5 = {}; db.chapters.forEach(function (c) { cm5[c.id] = c.title; });
      return db.questions.filter(function (q) {
        if (p.p_chapter_id && q.chapter_id !== p.p_chapter_id) return false;
        if (p.p_status && q.status !== p.p_status) return false;
        if (p.p_kind && q.kind !== p.p_kind) return false;
        if (p.p_search) {
          var s = p.p_search.toLowerCase();
          if ((q.q || '').toLowerCase().indexOf(s) === -1 && (q.stem || '').toLowerCase().indexOf(s) === -1 && (q.board || '').toLowerCase().indexOf(s) === -1) return false;
        }
        return true;
      }).slice(0, p.p_limit || 150).map(function (q) {
        return Object.assign({}, q, { chapter_title: cm5[q.chapter_id] || '' });
      });
    }

    if (fn === 'admin_save_question') {
      var qData = Object.assign({}, p.p_q);
      if (!qData.id) {
        qData.id = uuid();
        qData.created_at = nowIso;
        db.questions.unshift(qData);
      } else {
        var qi = db.questions.findIndex(function (q) { return q.id === qData.id; });
        if (qi > -1) db.questions[qi] = Object.assign({}, db.questions[qi], qData);
        else db.questions.unshift(qData);
      }
      saveLocalDb(db);
      return { ok: true, id: qData.id };
    }

    if (fn === 'admin_bulk_questions') {
      var ids = p.p_ids || [];
      if (p.p_action === 'delete') {
        db.questions = db.questions.filter(function (q) { return ids.indexOf(q.id) === -1; });
      } else {
        db.questions.forEach(function (q) {
          if (ids.indexOf(q.id) === -1) return;
          if (p.p_action === 'approve') q.status = 'approved';
          if (p.p_action === 'draft') q.status = 'draft';
          if (p.p_action === 'activate') q.active = true;
          if (p.p_action === 'deactivate') q.active = false;
        });
      }
      saveLocalDb(db);
      return { ok: true };
    }

    if (fn === 'admin_import') {
      var arr = p.p_items || [];
      arr.forEach(function (item) {
        db.questions.unshift(Object.assign({
          id: uuid(), paper: 1, kind: 'mcq', style: 'সাধারণ বহুনির্বাচনি',
          stem: '', opts: [], exp: '', board: '', book_ref: '', grp_key: '', subtopic: '',
          extra: {}, status: p.p_default_status || 'draft', active: true, in_practice: true, in_test: true, created_at: nowIso
        }, item));
      });
      saveLocalDb(db);
      return { inserted: arr.length };
    }

    if (fn === 'admin_reports') {
      var cm6 = {}; db.chapters.forEach(function (c) { cm6[c.id] = c.title; });
      return db.question_reports.map(function (r) {
        var q = db.questions.find(function (qq) { return qq.id === r.question_id; }) || {};
        var st = db.students.find(function (ss) { return ss.id === r.student_id; }) || {};
        return Object.assign({}, r, { q: q.q || '', chapter_id: q.chapter_id || '', chapter_title: cm6[q.chapter_id] || '', student_name: st.name || 'অতিথি', student_roll: st.roll || '-' });
      });
    }

    if (fn === 'admin_resolve_report') {
      var ri = db.question_reports.findIndex(function (r) { return r.id === p.p_report_id; });
      if (ri > -1) db.question_reports[ri].resolved = true;
      saveLocalDb(db);
      return null;
    }

    if (fn === 'admin_students') {
      return db.students.filter(function (s) {
        if (!p.p_search) return true;
        var sq = p.p_search.toLowerCase();
        return s.name.toLowerCase().indexOf(sq) > -1 || s.roll.toLowerCase().indexOf(sq) > -1;
      }).map(function (s) {
        var logs = db.practice_logs.filter(function (l) { return l.student_id === s.id; });
        var tq = 0, cq = 0; logs.forEach(function (l) { tq += l.total_q || 0; cq += l.correct_q || 0; });
        return Object.assign({}, s, {
          sessions: logs.length, total_q: tq, correct_q: cq,
          wb_count: db.wrong_bank.filter(function (w) { return w.student_id === s.id; }).length
        });
      });
    }

    if (fn === 'admin_student_action') {
      var si = db.students.findIndex(function (s) { return s.id === p.p_student_id; });
      if (si > -1) {
        if (p.p_action === 'suspend') db.students[si].suspended = true;
        if (p.p_action === 'unsuspend') db.students[si].suspended = false;
        if (p.p_action === 'reset_pin') db.students[si].pin = p.p_new_pin || '1234';
        if (p.p_action === 'delete') db.students.splice(si, 1);
        saveLocalDb(db);
      }
      return { ok: true };
    }

    if (fn === 'admin_promote_batch') {
      var cnt = 0;
      db.students.forEach(function (s) { if (s.cls === 'একাদশ') { s.cls = 'দ্বাদশ'; cnt++; } });
      saveLocalDb(db);
      return { promoted: cnt };
    }

    if (fn === 'admin_roster_list') return db.roster || [];

    if (fn === 'admin_roster_save') {
      var rows = p.p_rows || [];
      rows.forEach(function (r) {
        var ix = db.roster.findIndex(function (x) { return x.cls === p.p_cls && x.dept === p.p_dept && x.roll === r.roll; });
        if (ix > -1) db.roster[ix].name = r.name;
        else db.roster.push({ id: uuid(), cls: p.p_cls, dept: p.p_dept, roll: r.roll, name: r.name });
      });
      saveLocalDb(db);
      return { saved: rows.length };
    }

    if (fn === 'admin_tests') {
      return db.live_tests.map(function (t) {
        var atts = db.test_attempts.filter(function (a) { return a.test_id === t.id; });
        return Object.assign({}, t, {
          joined_count: atts.length,
          submitted_count: atts.filter(function (a) { return a.status === 'submitted'; }).length
        });
      });
    }

    if (fn === 'admin_create_test') {
      var pl = p.p_payload || {};
      var pool = db.questions.filter(function (q) {
        if (q.status !== 'approved' || q.active === false || q.in_test === false) return false;
        if (pl.chapter_ids && pl.chapter_ids.length && pl.chapter_ids.indexOf(q.chapter_id) === -1) return false;
        return true;
      }).sort(function () { return Math.random() - 0.5; });
      var qIds = (pl.q_ids && pl.q_ids.length) ? pl.q_ids : pool.slice(0, pl.total_q || 20).map(function (q) { return q.id; });
      var codeGen = Math.random().toString(36).slice(2, 8).toUpperCase();
      var testObj = {
        id: uuid(), code: codeGen, title: pl.title || 'ক্লাস টেস্ট', paper: pl.paper || 1,
        cls: pl.cls || 'সকল', dept: pl.dept || 'সকল', guest_mode: pl.guest_mode || 'name_roll',
        total_q: qIds.length, duration_min: pl.duration_min || 20, timer_mode: pl.timer_mode || 'individual',
        show_result_mode: pl.show_result_mode || 'immediate', q_ids: qIds, start_at: nowIso, status: 'live', created_at: nowIso
      };
      db.live_tests.unshift(testObj);
      saveLocalDb(db);
      return testObj;
    }

    if (fn === 'admin_test_detail') {
      var td = db.live_tests.find(function (t) { return t.id === p.p_test_id; });
      if (!td) throw new Error('টেস্ট পাওয়া যায়নি');
      var cm7 = {}; db.chapters.forEach(function (c) { cm7[c.id] = c.title; });
      var atts2 = db.test_attempts.filter(function (a) { return a.test_id === td.id; }).map(function (a) {
        var st = db.students.find(function (s) { return s.id === a.student_id; }) || {};
        return Object.assign({}, a, {
          display_name: st.name || a.guest_name || 'বেনামি',
          display_roll: st.roll || a.guest_roll || '-',
          cls: st.cls || '-', dept: st.dept || '-'
        });
      });
      var tq2 = td.q_ids.map(function (qid, idx) {
        var q = db.questions.find(function (qq) { return qq.id === qid; }) || {};
        return { id: q.id, q: q.q, ans: q.ans, chapter_id: q.chapter_id, chapter_title: cm7[q.chapter_id] || '', ord: idx + 1 };
      });
      return { test: td, attempts: atts2, questions: tq2 };
    }

    if (fn === 'admin_test_action') {
      var ti = db.live_tests.findIndex(function (t) { return t.id === p.p_test_id; });
      if (ti > -1) {
        if (p.p_action === 'start') {
          db.live_tests[ti].status = 'live';
          db.live_tests[ti].start_at = new Date(Date.now() + (p.p_delay_min || 0) * 60000).toISOString();
        }
        if (p.p_action === 'close') db.live_tests[ti].status = 'closed';
        if (p.p_action === 'delete') db.live_tests.splice(ti, 1);
        saveLocalDb(db);
      }
      return { ok: true };
    }

    if (fn === 'admin_reset_attempt') {
      db.test_attempts = db.test_attempts.filter(function (a) { return a.id !== p.p_attempt_id; });
      saveLocalDb(db);
      return null;
    }

    if (fn === 'admin_save_settings') {
      db.config = Object.assign({}, db.config, p.p_cfg || {});
      saveLocalDb(db);
      return { ok: true };
    }

    if (fn === 'admin_backup') {
      return {
        exported_at: nowIso, config: db.config, chapters: db.chapters,
        questions: db.questions, students: db.students, roster: db.roster
      };
    }

    throw new Error('অজানা অ্যাকশন: ' + fn);
  }

  return {
    hasSupabase: hasSupabase,
    getDeviceId: getDeviceId,
    call: call,
    queueOffline: queueOffline,
    flushQueue: flushQueue,
    adminLogin: adminLoginSupabase,
    adminLogout: adminLogout,
    getAdminSession: getAdminSession,
    getStudentSession: function () {
      try { return JSON.parse(localStorage.getItem(SES_KEY) || 'null'); } catch (e) { return null; }
    },
    setStudentSession: function (s) {
      if (s) localStorage.setItem(SES_KEY, JSON.stringify(s));
      else localStorage.removeItem(SES_KEY);
    }
  };
})();
