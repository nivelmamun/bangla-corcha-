/**
 * বাংলা চর্চা — শিক্ষক অ্যাডমিন প্যানেল (SPA)
 * SHOBDOSRENI/admin.html-এর অনুকরণে তৈরি।
 */
(function () {
  var C = window.BC_COMMON;
  var API = window.BC_API;

  var A = {
    chapters: [],
    liveTimer: null
  };

  function el(id) { return document.getElementById(id); }

  function go(hash) {
    if (location.hash === hash) route();
    else location.hash = hash;
  }

  function isLoggedIn() {
    return !!API.getAdminSession();
  }

  function setTabsVisible(vis) {
    el('adm-tabs').style.display = vis ? '' : 'none';
    el('adm-logout').style.display = vis ? '' : 'none';
  }

  function highlightTab(hash) {
    document.querySelectorAll('.tab-btn').forEach(function (b) {
      var h = b.getAttribute('data-h');
      var on = hash.indexOf(h) === 0 || (h === '#/tests' && (hash.indexOf('#/new') === 0 || hash.indexOf('#/test/') === 0)) ||
        (h === '#/bank' && hash.indexOf('#/edit') === 0) ||
        (h === '#/students' && hash.indexOf('#/roster') === 0);
      b.classList.toggle('on', on);
    });
  }

  async function boot() {
    if (!isLoggedIn()) {
      setTabsVisible(false);
      renderLoginGate();
      return;
    }
    setTabsVisible(true);
    try {
      A.chapters = await API.call('admin_chapters', {}, { admin: true });
    } catch (e) {
      API.adminLogout();
      setTabsVisible(false);
      renderLoginGate(e.message);
      return;
    }
    route();
  }

  function renderLoginGate(errMsg) {
    var hasSupa = API.hasSupabase();
    el('adm-app').innerHTML =
      '<div class="card" style="max-width:440px;margin:28px auto">' +
      '<h2 class="h2">শিক্ষক লগইন</h2>' +
      '<p class="muted">' +
      (hasSupa
        ? 'Supabase Auth ইমেইল ও পাসওয়ার্ড দিয়ে ঢুকুন।'
        : 'এখনো Supabase সংযুক্ত নয় — নিচে “ডেমো শিক্ষক লগইন” বাটনে ঢুকে <b>সেটিংস</b> থেকে Supabase কানেক্ট করতে পারবেন।') +
      '</p>' +
      (errMsg ? '<div class="exp-box wrong" style="margin-bottom:10px">' + C.esc(errMsg) + '</div>' : '') +
      '<div class="field"><label>ইমেইল</label><input class="inp" type="email" id="al-em" placeholder="teacher@college.edu" value="' + (hasSupa ? '' : 'teacher@local') + '" /></div>' +
      '<div class="field"><label>পাসওয়ার্ড</label><input class="inp" type="password" id="al-pw" placeholder="••••••••" value="' + (hasSupa ? '' : 'demo1234') + '" /></div>' +
      '<button class="btn pri block" id="al-go">' + (hasSupa ? 'ঢুকুন' : 'ডেমো শিক্ষক হিসেবে ঢুকুন') + '</button>' +
      '</div>';

    el('al-go').onclick = async function () {
      try {
        await API.adminLogin(el('al-em').value.trim(), el('al-pw').value);
        C.toast('স্বাগতম শিক্ষক!');
        await boot();
      } catch (e) {
        C.toast(e.message || 'লগইন ব্যর্থ');
      }
    };
  }

  function route() {
    clearInterval(A.liveTimer);
    if (!isLoggedIn()) return renderLoginGate();

    var hash = location.hash || '#/live';
    highlightTab(hash);

    if (hash === '#/live' || hash === '') return renderLive();
    if (hash === '#/tests') return renderTests();
    if (hash === '#/new') return renderNewTest();
    if (hash.indexOf('#/test/') === 0) return renderTestDetail(hash.slice(7));
    if (hash === '#/bank') return renderBank();
    if (hash.indexOf('#/edit') === 0) return renderQuestionEditor(hash.slice(7));
    if (hash === '#/import') return renderImport();
    if (hash === '#/reports') return renderReports();
    if (hash === '#/students') return renderStudents();
    if (hash === '#/roster') return renderRoster();
    if (hash === '#/syllabus') return renderSyllabus();
    if (hash === '#/settings') return renderSettings();
    renderLive();
  }

  /* ============================================================
   * 1. LIVE DASHBOARD (#/live)
   * ============================================================ */
  async function renderLive() {
    el('adm-app').innerHTML = '<div class="card">ড্যাশবোর্ড লোড হচ্ছে…</div>';
    async function paint() {
      try {
        var d = await API.call('admin_live', {}, { admin: true });
        var st = d.stats || {};
        el('tab-bank').textContent = '📚 প্রশ্ন ব্যাংক' + (st.drafts ? ' (' + C.toBn(st.drafts) + ')' : '');
        el('tab-rep').textContent = '⚑ রিপোর্ট' + (st.reports ? ' (' + C.toBn(st.reports) + ')' : '');

        var html =
          '<div class="adm-grid">' +
          statCard(C.toBn(st.online || 0), 'এখন অ্যাপে') +
          statCard(C.toBn(st.in_test || 0), 'এখন টেস্টে') +
          statCard(C.toBn(st.today_students || 0), 'আজ চর্চা সেশন') +
          statCard(C.toBn(Math.round((st.today_sec || 0) / 60)) + ' মি.', 'আজ মোট সময়') +
          statCard(C.toBn(st.today_q || 0), 'আজ উত্তর') +
          statCard(C.toBn(st.total_accounts || 0), 'মোট শিক্ষার্থী') +
          '</div>';

        if (st.drafts || st.reports) {
          html +=
            '<div class="notice-bar">⏳ অনুমোদনের অপেক্ষায় খসড়া প্রশ্ন: <b>' + C.toBn(st.drafts || 0) +
            'টি</b> • অমীমাংসিত রিপোর্ট: <b>' + C.toBn(st.reports || 0) + 'টি</b></div>';
        }

        // 14-day Chart
        var chart = d.chart_14d || [];
        var maxAns = Math.max.apply(null, chart.map(function (c) { return c.answers || 1; }).concat([10]));
        html += '<div class="split-2">' +
          '<div class="card"><h3 class="h3">গত ১৪ দিনের অনুশীলন</h3><div class="bar-chart">' +
          chart.map(function (c) {
            var h = Math.max(4, Math.round(((c.answers || 0) / maxAns) * 95));
            return '<div class="bar-col" title="' + c.day + ': ' + c.answers + ' উত্তর">' +
              '<div class="bar-fill" style="height:' + h + 'px"></div>' +
              '<div style="font-size:10.5px;color:var(--muted)">' + C.toBn(c.day) + '</div></div>';
          }).join('') +
          '</div></div>';

        // Active students
        var act = d.active_students || [];
        html += '<div class="card"><h3 class="h3">সাম্প্রতিক সক্রিয় শিক্ষার্থী</h3>' +
          (act.length
            ? '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>নাম</th><th>শ্রেণি/রোল</th><th>কী করছে</th></tr></thead><tbody>' +
            act.map(function (s) {
              return '<tr><td><b>' + C.esc(s.name) + '</b></td><td>' + C.esc(s.cls) + ' • ' + C.toBn(s.roll) + '</td><td>' + C.esc(s.current_activity || '-') + '</td></tr>';
            }).join('') + '</tbody></table></div>'
            : '<p class="muted">এই মুহূর্তে কেউ অনলাইনে নেই।</p>') +
          '</div></div>';

        el('adm-app').innerHTML = html;
      } catch (e) {
        el('adm-app').innerHTML = '<div class="card">ত্রুটি: ' + C.esc(e.message) + '</div>';
      }
    }
    await paint();
    A.liveTimer = setInterval(function () {
      if ((location.hash || '#/live') === '#/live') paint();
    }, 30000);
  }

  function statCard(n, l) {
    return '<div class="adm-stat"><div class="n">' + n + '</div><div class="l">' + l + '</div></div>';
  }

  /* ============================================================
   * 2. LIVE CLASSROOM TESTS (#/tests, #/new, #/test/:id)
   * ============================================================ */
  async function renderTests() {
    var tests = await API.call('admin_tests', {}, { admin: true });
    var html =
      '<div class="card"><div class="row" style="justify-content:space-between">' +
      '<div><h2 class="h2" style="margin:0">📝 স্যারের লাইভ টেস্ট</h2><div class="muted">ক্লাসরুমে কোড দিয়ে পরীক্ষা নিন ও এক্সেলে রিপোর্ট ডাউনলোড করুন</div></div>' +
      '<button class="btn pri" id="nt-btn">+ নতুন টেস্ট তৈরি</button></div></div>';

    if (!tests.length) {
      html += '<div class="card"><p class="muted">এখনো কোনো টেস্ট তৈরি করা হয়নি।</p></div>';
    } else {
      html += '<div class="card tbl-wrap"><table class="tbl"><thead><tr><th>কোড</th><th>শিরোনাম</th><th>প্রশ্ন / সময়</th><th>অংশগ্রহণ</th><th>অবস্থা</th><th></th></tr></thead><tbody>' +
        tests.map(function (t) {
          return '<tr><td><span class="badge blue" style="font-size:14px;letter-spacing:1px">' + C.esc(t.code) + '</span></td>' +
            '<td><b>' + C.esc(t.title) + '</b><div class="muted">' + C.esc(t.cls) + ' • ' + C.esc(t.dept) + '</div></td>' +
            '<td>' + C.toBn(t.total_q) + 'টি • ' + C.toBn(t.duration_min) + ' মি.</td>' +
            '<td>' + C.toBn(t.submitted_count || 0) + '/' + C.toBn(t.joined_count || 0) + '</td>' +
            '<td><span class="badge ' + (t.status === 'live' ? 'green' : 'warn') + '">' + (t.status === 'live' ? 'চলমান' : 'বন্ধ') + '</span></td>' +
            '<td><button class="btn sm" data-tid="' + C.esc(t.id) + '">ড্যাশবোর্ড →</button></td></tr>';
        }).join('') + '</tbody></table></div>';
    }
    el('adm-app').innerHTML = html;
    el('nt-btn').onclick = function () { go('#/new'); };
    el('adm-app').querySelectorAll('button[data-tid]').forEach(function (b) {
      b.onclick = function () { go('#/test/' + b.getAttribute('data-tid')); };
    });
  }

  function renderNewTest() {
    var readyCh = A.chapters.filter(function (c) { return (c.approved_q || 0) > 0; });
    var html =
      '<div class="card"><div class="row" style="margin-bottom:10px"><button class="btn sm" onclick="location.hash=\'#/tests\'">← পেছনে</button>' +
      '<h2 class="h2" style="margin:0">নতুন লাইভ টেস্ট তৈরি করুন</h2></div>' +
      '<div class="field"><label>টেস্টের শিরোনাম</label><input class="inp" id="ct-title" value="বাংলা ১ম ও ২য় পত্র ক্লাস টেস্ট" /></div>' +
      '<div class="split-2">' +
      '<div class="field"><label>প্রশ্ন সংখ্যা</label><input class="inp" type="number" id="ct-q" value="20" min="1" max="100" /></div>' +
      '<div class="field"><label>সময় (মিনিট)</label><input class="inp" type="number" id="ct-min" value="20" min="1" max="120" /></div>' +
      '</div>' +
      '<div class="split-2">' +
      '<div class="field"><label>ফলাফল কখন দেখবে?</label><select class="inp" id="ct-res"><option value="immediate">জমা দেওয়ার সাথে সাথেই</option><option value="after_close">শিক্ষক টেস্ট বন্ধ করার পর</option></select></div>' +
      '<div class="field"><label>অতিথি/অ্যাকাউন্টহীন শিক্ষার্থী</label><select class="inp" id="ct-gst"><option value="name_roll">নাম ও রোল বাধ্যতামূলক</option><option value="anon">বেনামি অনুমোদিত</option></select></div>' +
      '</div>' +
      '<div class="field"><label>কোন অধ্যায়গুলো থেকে প্রশ্ন আসবে?</label>' +
      '<div style="max-height:200px;overflow-y:auto;border:1px solid var(--line);border-radius:10px;padding:8px">' +
      readyCh.map(function (c) {
        return '<label class="row" style="padding:3px 0"><input type="checkbox" class="ct-ch" value="' + C.esc(c.id) + '" checked /> ' + C.esc(c.title) + ' (' + C.toBn(c.approved_q) + 'টি)</label>';
      }).join('') +
      '</div></div>' +
      '<button class="btn pri block" id="ct-go">টেস্ট তৈরি ও কোড চালু করো →</button>' +
      '</div>';
    el('adm-app').innerHTML = html;

    el('ct-go').onclick = async function () {
      var cids = [];
      el('adm-app').querySelectorAll('.ct-ch:checked').forEach(function (x) { cids.push(x.value); });
      if (!cids.length) return C.toast('কমপক্ষে একটি অধ্যায় নির্বাচন করুন');
      try {
        var created = await API.call('admin_create_test', {
          p_payload: {
            title: el('ct-title').value.trim(),
            total_q: Number(el('ct-q').value) || 20,
            duration_min: Number(el('ct-min').value) || 20,
            show_result_mode: el('ct-res').value,
            guest_mode: el('ct-gst').value,
            chapter_ids: cids
          }
        }, { admin: true });
        C.toast('টেস্ট তৈরি হয়েছে! কোড: ' + created.code);
        go('#/test/' + created.id);
      } catch (e) { C.toast(e.message); }
    };
  }

  async function renderTestDetail(tid) {
    var d = await API.call('admin_test_detail', { p_test_id: tid }, { admin: true });
    var t = d.test;
    var atts = d.attempts || [];
    var qs = d.questions || [];

    var html =
      '<div class="card"><div class="row" style="justify-content:space-between">' +
      '<div><button class="btn sm" onclick="location.hash=\'#/tests\'">← তালিকা</button> <h2 class="h2" style="display:inline;margin-left:8px">' + C.esc(t.title) + '</h2></div>' +
      '<div class="row">' +
      (t.status !== 'closed' ? '<button class="btn acc sm" id="td-close">টেস্ট বন্ধ করুন</button>' : '<button class="btn pri sm" id="td-open">পুনরায় চালু</button>') +
      '<button class="btn soft sm" id="td-xls">📊 Excel (৫-শিট)</button>' +
      '<button class="btn bad sm" id="td-del">মুছুন</button>' +
      '</div></div>' +
      '<div style="text-align:center;margin:14px 0">' +
      '<div class="muted">শিক্ষার্থীরা এই কোডটি দিয়ে ঢুকবে:</div>' +
      '<div class="code-big">' + C.esc(t.code) + '</div>' +
      '<div class="muted">বাংলায়: <b>' + C.toBn(t.code) + '</b> • প্রশ্ন: ' + C.toBn(t.total_q) + 'টি • সময়: ' + C.toBn(t.duration_min) + ' মি.</div>' +
      '</div></div>';

    html += '<div class="card tbl-wrap"><h3 class="h3">অংশগ্রহণকারী (' + C.toBn(atts.length) + ' জন)</h3>' +
      (atts.length
        ? '<table class="tbl"><thead><tr><th>নাম</th><th>রোল</th><th>স্কোর</th><th>অ্যাপ ছেড়েছে</th><th>অবস্থা</th><th></th></tr></thead><tbody>' +
        atts.map(function (a) {
          return '<tr><td><b>' + C.esc(a.display_name) + '</b></td><td>' + C.toBn(a.display_roll) + '</td>' +
            '<td><b>' + C.toBn(a.score) + '/' + C.toBn(a.total) + '</b></td>' +
            '<td>' + (a.tab_leaves > 0 ? '<span class="badge bad">' + C.toBn(a.tab_leaves) + ' বার</span>' : '০') + '</td>' +
            '<td>' + (a.status === 'submitted' ? 'জমা দিয়েছে' : 'চলছে') + '</td>' +
            '<td><button class="btn sm" data-reset="' + C.esc(a.id) + '">আবার দিতে দিন</button></td></tr>';
        }).join('') + '</tbody></table>'
        : '<p class="muted">এখনো কেউ যোগ দেয়নি।</p>') +
      '</div>';

    el('adm-app').innerHTML = html;
    if (el('td-close')) el('td-close').onclick = async function () {
      await API.call('admin_test_action', { p_test_id: tid, p_action: 'close' }, { admin: true });
      renderTestDetail(tid);
    };
    if (el('td-open')) el('td-open').onclick = async function () {
      await API.call('admin_test_action', { p_test_id: tid, p_action: 'start' }, { admin: true });
      renderTestDetail(tid);
    };
    el('td-del').onclick = async function () {
      if (!confirm('টেস্টটি মুছে ফেলবেন?')) return;
      await API.call('admin_test_action', { p_test_id: tid, p_action: 'delete' }, { admin: true });
      go('#/tests');
    };
    el('adm-app').querySelectorAll('button[data-reset]').forEach(function (b) {
      b.onclick = async function () {
        await API.call('admin_reset_attempt', { p_attempt_id: b.getAttribute('data-reset') }, { admin: true });
        renderTestDetail(tid);
      };
    });
    el('td-xls').onclick = function () {
      var sheet1 = [['নাম', 'রোল', 'শ্রেণি', 'স্কোর', 'মোট', 'শতাংশ', 'অ্যাপ ছেড়েছে', 'অবস্থা']].concat(
        atts.map(function (a) {
          return [a.display_name, a.display_roll, a.cls, a.score, a.total, a.total ? Math.round((a.score / a.total) * 100) + '%' : '0%', a.tab_leaves || 0, a.status];
        })
      );
      var sheet2 = [['ক্রম', 'অধ্যায়', 'প্রশ্ন']].concat(qs.map(function (q) { return [q.ord, q.chapter_title, q.q]; }));
      var chapStats = {};
      qs.forEach(function (q) { chapStats[q.chapter_title] = (chapStats[q.chapter_title] || 0) + 1; });
      var sheet3 = [['অধ্যায়', 'প্রশ্ন সংখ্যা']].concat(Object.keys(chapStats).map(function (k) { return [k, chapStats[k]]; }));
      var sheet4 = [['শিক্ষার্থী', 'প্রশ্ন আইডি', 'উত্তর']].concat(
        atts.flatMap(function (a) {
          var ans = a.answers || {};
          return qs.map(function (q) { return [a.display_name, q.ord, JSON.stringify(ans[q.id] || '')]; });
        })
      );
      var sheet5 = [['তথ্য', 'মান'], ['শিরোনাম', t.title], ['কোড', t.code], ['মোট প্রশ্ন', t.total_q], ['সময় (মি.)', t.duration_min]];
      window.BC_XLSX.downloadWorkbook('test-' + t.code + '.xls', [
        { name: 'ফলাফল', rows: sheet1 },
        { name: 'প্রশ্ন বিশ্লেষণ', rows: sheet2 },
        { name: 'অধ্যায়ভিত্তিক', rows: sheet3 },
        { name: 'শিক্ষার্থীর উত্তর', rows: sheet4 },
        { name: 'টেস্টের তথ্য', rows: sheet5 }
      ]);
    };
  }

  /* ============================================================
   * 3. QUESTION BANK (#/bank) & EDITOR (#/edit/:id)
   * ============================================================ */
  var bankFilter = { chapter_id: '', status: '', search: '' };

  async function renderBank() {
    var qs = await API.call('admin_questions', {
      p_chapter_id: bankFilter.chapter_id || null,
      p_status: bankFilter.status || null,
      p_search: bankFilter.search || null,
      p_limit: 120
    }, { admin: true });

    var html =
      '<div class="card"><div class="row" style="justify-content:space-between;margin-bottom:10px">' +
      '<h2 class="h2" style="margin:0">📚 প্রশ্ন ব্যাংক (' + C.toBn(qs.length) + 'টি দেখানো হচ্ছে)</h2>' +
      '<button class="btn pri" id="bk-new">+ নতুন প্রশ্ন যোগ করুন</button></div>' +
      '<div class="row" style="margin-bottom:10px">' +
      '<select class="inp" id="bk-ch" style="max-width:250px"><option value="">সব অধ্যায়</option>' +
      A.chapters.map(function (c) { return '<option value="' + C.esc(c.id) + '" ' + (bankFilter.chapter_id === c.id ? 'selected' : '') + '>' + C.esc(c.title) + '</option>'; }).join('') +
      '</select>' +
      '<select class="inp" id="bk-st" style="max-width:160px"><option value="">সব অবস্থা</option><option value="approved" ' + (bankFilter.status === 'approved' ? 'selected' : '') + '>অনুমোদিত</option><option value="draft" ' + (bankFilter.status === 'draft' ? 'selected' : '') + '>খসড়া (Draft)</option></select>' +
      '<input class="inp" id="bk-sq" style="flex:1;min-width:180px" placeholder="প্রশ্ন বা বোর্ড খুঁজুন…" value="' + C.esc(bankFilter.search) + '" />' +
      '<button class="btn" id="bk-go">খুঁজুন</button></div>' +
      '<div class="row" style="gap:6px">' +
      '<button class="btn sm soft" id="bk-app">✓ নির্বাচিত অনুমোদন</button>' +
      '<button class="btn sm bad" id="bk-del">নির্বাচিত মুছুন</button>' +
      '</div></div>';

    html += '<div class="card tbl-wrap"><table class="tbl"><thead><tr><th><input type="checkbox" id="bk-all" /></th><th>অধ্যায় ও ধরন</th><th>প্রশ্ন</th><th>বোর্ড/সূত্র</th><th>অবস্থা</th><th></th></tr></thead><tbody>' +
      qs.map(function (q) {
        return '<tr><td><input type="checkbox" class="bk-sel" value="' + C.esc(q.id) + '" /></td>' +
          '<td><b>' + C.esc(q.chapter_title) + '</b><div class="muted">' + C.esc(q.style || q.kind) + '</div></td>' +
          '<td>' + C.esc((q.q || '').slice(0, 110)) + ((q.q || '').length > 110 ? '…' : '') + '</td>' +
          '<td>' + (q.board ? '<span class="badge blue">' + C.esc(q.board) + '</span>' : '<span class="muted">-</span>') + '</td>' +
          '<td><span class="badge ' + (q.status === 'approved' ? 'green' : 'warn') + '">' + (q.status === 'approved' ? 'চালু' : 'খসড়া') + '</span></td>' +
          '<td><button class="btn sm" data-eq="' + C.esc(q.id) + '">সম্পাদনা</button></td></tr>';
      }).join('') + '</tbody></table></div>';

    el('adm-app').innerHTML = html;
    el('bk-new').onclick = function () { go('#/edit/'); };
    el('bk-go').onclick = function () {
      bankFilter.chapter_id = el('bk-ch').value;
      bankFilter.status = el('bk-st').value;
      bankFilter.search = el('bk-sq').value;
      renderBank();
    };
    el('bk-all').onchange = function (e) {
      el('adm-app').querySelectorAll('.bk-sel').forEach(function (x) { x.checked = e.target.checked; });
    };
    function getSel() {
      var arr = []; el('adm-app').querySelectorAll('.bk-sel:checked').forEach(function (x) { arr.push(x.value); }); return arr;
    }
    el('bk-app').onclick = async function () {
      var ids = getSel(); if (!ids.length) return;
      await API.call('admin_bulk_questions', { p_ids: ids, p_action: 'approve' }, { admin: true });
      renderBank();
    };
    el('bk-del').onclick = async function () {
      var ids = getSel(); if (!ids.length || !confirm('মুছে ফেলবেন?')) return;
      await API.call('admin_bulk_questions', { p_ids: ids, p_action: 'delete' }, { admin: true });
      renderBank();
    };
    el('adm-app').querySelectorAll('button[data-eq]').forEach(function (b) {
      b.onclick = function () { go('#/edit/' + b.getAttribute('data-eq')); };
    });
  }

  async function renderQuestionEditor(qid) {
    var q = {
      id: '', chapter_id: (A.chapters[0] && A.chapters[0].id) || '', paper: 1,
      kind: 'mcq', style: 'সাধারণ বহুনির্বাচনি', stem: '', q: '',
      opts: ['', '', '', ''], ans: 0, exp: '', board: '', book_ref: '', extra: {},
      status: 'approved', active: true, in_practice: true, in_test: true
    };
    if (qid) {
      var list = await API.call('admin_questions', { p_limit: 300 }, { admin: true });
      var found = list.find(function (x) { return x.id === qid; });
      if (found) q = JSON.parse(JSON.stringify(found));
    }

    function draw() {
      var html =
        '<div class="card"><div class="row" style="margin-bottom:10px"><button class="btn sm" onclick="location.hash=\'#/bank\'">← প্রশ্ন ব্যাংক</button>' +
        '<h2 class="h2" style="margin:0">' + (q.id ? 'প্রশ্ন সম্পাদনা' : 'নতুন প্রশ্ন যোগ করুন') + '</h2></div>' +
        '<div class="split-2">' +
        '<div class="field"><label>অধ্যায়</label><select class="inp" id="eq-ch">' +
        A.chapters.map(function (c) { return '<option value="' + C.esc(c.id) + '" ' + (q.chapter_id === c.id ? 'selected' : '') + '>' + C.esc(c.title) + ' (' + (c.paper === 1 ? '১ম' : '২য়') + ' পত্র)</option>'; }).join('') +
        '</select></div>' +
        '<div class="field"><label>প্রশ্নের ধরন (Kind)</label><select class="inp" id="eq-kind">' +
        ['mcq', 'identify', 'two', 'pick', 'fix', 'card'].map(function (k) {
          return '<option value="' + k + '" ' + (q.kind === k ? 'selected' : '') + '>' + C.kindLabel(k) + '</option>';
        }).join('') +
        '</select></div></div>' +
        '<div class="split-2">' +
        '<div class="field"><label>উপধরন / স্টাইল</label><input class="inp" id="eq-sty" value="' + C.esc(q.style) + '" placeholder="যেমন: বহুপদী সমাপ্তিসূচক / জ্ঞানমূলক" /></div>' +
        '<div class="field"><label>বোর্ড ও সাল (ঐচ্ছিক)</label><input class="inp" id="eq-brd" value="' + C.esc(q.board) + '" placeholder="যেমন: ঢা. বো. ২০২৪" /></div>' +
        '</div>' +
        '<div class="field"><label>উদ্দীপক / অনুচ্ছেদ (ঐচ্ছিক)</label><textarea class="inp" id="eq-stem" rows="3">' + C.esc(q.stem) + '</textarea></div>' +
        '<div class="field"><label>মূল প্রশ্ন (identify হলে [[শব্দ]] এভাবে লিখুন)</label><textarea class="inp" id="eq-q" rows="2">' + C.esc(q.q) + '</textarea></div>';

      if (q.kind === 'mcq') {
        var opts = q.opts && q.opts.length ? q.opts : ['', '', '', ''];
        html += '<div class="field"><label>৪টি অপশন ও সঠিক উত্তর</label>' +
          opts.map(function (o, i) {
            return '<div class="row" style="margin-bottom:6px"><input type="radio" name="eq-ans" value="' + i + '" ' + (Number(q.ans) === i ? 'checked' : '') + ' />' +
              '<span style="width:24px;font-weight:700">' + C.OPT_LETTERS[i] + ')</span>' +
              '<input class="inp eq-opt" style="flex:1" value="' + C.esc(o) + '" /></div>';
          }).join('') + '</div>';
      } else if (q.kind === 'identify') {
        html += '<div class="field"><label>সঠিক শব্দশ্রেণি</label><select class="inp" id="eq-id-ans">' +
          C.WORD_CLASSES.map(function (w) { return '<option ' + (q.ans === w ? 'selected' : '') + '>' + w + '</option>'; }).join('') +
          '</select></div>';
      } else if (q.kind === 'card') {
        html += '<div class="field"><label>নমুনা উত্তর</label><textarea class="inp" id="eq-card-ans" rows="3">' + C.esc((q.extra && q.extra.model_ans) || '') + '</textarea></div>';
      } else {
        html += '<div class="field"><label>উত্তর ও অতিরিক্ত তথ্য (JSON)</label>' +
          '<textarea class="inp" id="eq-json-ans" rows="4">' + C.esc(JSON.stringify({ ans: q.ans, extra: q.extra }, null, 2)) + '</textarea></div>';
      }

      html +=
        '<div class="split-2">' +
        '<div class="field"><label>ব্যাখ্যা</label><textarea class="inp" id="eq-exp" rows="2">' + C.esc(q.exp) + '</textarea></div>' +
        '<div class="field"><label>বোর্ড বইয়ের সূত্র</label><input class="inp" id="eq-ref" value="' + C.esc(q.book_ref) + '" placeholder="বোর্ড বইয়ের মূলপাঠ, পৃষ্ঠা-২৭" /></div>' +
        '</div>' +
        '<button class="btn pri block" id="eq-save">প্রশ্ন সেভ করুন ✓</button></div>';

      el('adm-app').innerHTML = html;
      el('eq-kind').onchange = function () { q.kind = el('eq-kind').value; draw(); };
      el('eq-save').onclick = async function () {
        var ch = A.chapters.find(function (c) { return c.id === el('eq-ch').value; });
        var payload = {
          id: q.id || undefined,
          chapter_id: el('eq-ch').value,
          paper: ch ? ch.paper : 1,
          kind: el('eq-kind').value,
          style: el('eq-sty').value.trim(),
          board: el('eq-brd').value.trim(),
          stem: el('eq-stem').value.trim(),
          q: el('eq-q').value.trim(),
          exp: el('eq-exp').value.trim(),
          book_ref: el('eq-ref').value.trim(),
          status: 'approved', active: true, in_practice: true, in_test: true
        };
        if (payload.kind === 'mcq') {
          var oArr = []; el('adm-app').querySelectorAll('.eq-opt').forEach(function (inp) { oArr.push(inp.value.trim()); });
          var rad = el('adm-app').querySelector('input[name="eq-ans"]:checked');
          payload.opts = oArr;
          payload.ans = rad ? Number(rad.value) : 0;
        } else if (payload.kind === 'identify') {
          payload.ans = el('eq-id-ans').value;
        } else if (payload.kind === 'card') {
          payload.extra = { model_ans: el('eq-card-ans').value.trim() };
          payload.ans = 'self_ok';
        } else {
          try {
            var parsed = JSON.parse(el('eq-json-ans').value);
            payload.ans = parsed.ans;
            payload.extra = parsed.extra || {};
          } catch (e) { return C.toast('JSON ফরম্যাট ঠিক নেই'); }
        }
        await API.call('admin_save_question', { p_q: payload }, { admin: true });
        C.toast('প্রশ্ন সংরক্ষিত হয়েছে!');
        go('#/bank');
      };
    }
    draw();
  }

  /* ============================================================
   * 4. BULK JSON IMPORT (#/import) & REPORTS (#/reports)
   * ============================================================ */
  function renderImport() {
    el('adm-app').innerHTML =
      '<div class="card"><h2 class="h2">📥 বাল্ক JSON প্রশ্ন আমদানি</h2>' +
      '<p class="muted">নিচে JSON অ্যারে পেস্ট করুন অথবা <code>.json</code> ফাইল নির্বাচন করুন। আমদানির পর প্রশ্নগুলো খসড়া (Draft) অথবা সরাসরি অনুমোদিত হিসেবে যুক্ত হবে।</p>' +
      '<div class="field"><label>অবস্থা</label><select class="inp" id="imp-st" style="max-width:220px"><option value="approved">সরাসরি অনুমোদিত</option><option value="draft">খসড়া (যাচাইয়ের জন্য)</option></select></div>' +
      '<div class="field"><label>JSON ফাইল আপলোড (ঐচ্ছিক)</label><input type="file" id="imp-file" accept=".json" /></div>' +
      '<div class="field"><label>JSON ডেটা</label><textarea class="inp" id="imp-txt" rows="8" placeholder=\'[{"chapter_id":"p1_oporichita","paper":1,"kind":"mcq","style":"সাধারণ বহুনির্বাচনি","q":"প্রশ্ন...","opts":["ক","খ","গ","ঘ"],"ans":0,"exp":"ব্যাখ্যা","board":"ঢা. বো. ২০২৪"}]\'></textarea></div>' +
      '<button class="btn pri" id="imp-go">আমদানি করুন →</button></div>';

    el('imp-file').onchange = function (e) {
      var f = e.target.files[0]; if (!f) return;
      var rd = new FileReader();
      rd.onload = function () { el('imp-txt').value = rd.result; };
      rd.readAsText(f);
    };
    el('imp-go').onclick = async function () {
      try {
        var arr = JSON.parse(el('imp-txt').value);
        if (!Array.isArray(arr)) throw new Error('JSON অবশ্যই অ্যারে [...] হতে হবে');
        var res = await API.call('admin_import', { p_items: arr, p_default_status: el('imp-st').value }, { admin: true });
        C.toast(C.toBn(res.inserted) + 'টি প্রশ্ন যুক্ত হয়েছে!');
        go('#/bank');
      } catch (e) { C.toast(e.message); }
    };
  }

  async function renderReports() {
    var reps = await API.call('admin_reports', {}, { admin: true });
    el('adm-app').innerHTML =
      '<div class="card"><h2 class="h2">⚑ শিক্ষার্থীর পাঠানো ভুল রিপোর্ট (' + C.toBn(reps.length) + ')</h2>' +
      (!reps.length ? '<p class="muted">কোনো রিপোর্ট নেই।</p>' :
        '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>অধ্যায় ও প্রশ্ন</th><th>কারণ ও নোট</th><th>শিক্ষার্থী</th><th>অবস্থা</th><th></th></tr></thead><tbody>' +
        reps.map(function (r) {
          return '<tr><td><b>' + C.esc(r.chapter_title) + '</b><div class="muted">' + C.esc((r.q || '').slice(0, 80)) + '</div></td>' +
            '<td><b>' + C.esc(r.reason) + '</b><div class="muted">' + C.esc(r.note) + '</div></td>' +
            '<td>' + C.esc(r.student_name) + ' (' + C.toBn(r.student_roll) + ')</td>' +
            '<td>' + (r.resolved ? '<span class="badge green">সমাধান হয়েছে</span>' : '<span class="badge bad">অমীমাংসিত</span>') + '</td>' +
            '<td>' + (!r.resolved ? '<button class="btn sm pri" data-res="' + C.esc(r.id) + '">✓ সমাধান</button>' : '') + '</td></tr>';
        }).join('') + '</tbody></table></div>') +
      '</div>';

    el('adm-app').querySelectorAll('button[data-res]').forEach(function (b) {
      b.onclick = async function () {
        await API.call('admin_resolve_report', { p_report_id: b.getAttribute('data-res') }, { admin: true });
        renderReports();
      };
    });
  }

  /* ============================================================
   * 5. STUDENTS & ROSTER (#/students, #/roster)
   * ============================================================ */
  async function renderStudents() {
    var sts = await API.call('admin_students', { p_search: null }, { admin: true });
    el('adm-app').innerHTML =
      '<div class="card"><div class="row" style="justify-content:space-between;margin-bottom:10px">' +
      '<h2 class="h2" style="margin:0">🎓 শিক্ষার্থী তালিকা (' + C.toBn(sts.length) + ' জন)</h2>' +
      '<div class="row"><button class="btn sm soft" id="st-prom">একাদশ → দ্বাদশ উত্তীর্ণ</button>' +
      '<button class="btn sm" onclick="location.hash=\'#/roster\'">📋 রোস্টার তালিকা</button>' +
      '<button class="btn sm pri" id="st-xls">Excel ডাউনলোড</button></div></div>' +
      (!sts.length ? '<p class="muted">এখনো কোনো শিক্ষার্থী অ্যাকাউন্ট খোলেনি।</p>' :
        '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>নাম</th><th>শ্রেণি/বিভাগ/রোল</th><th>সেশন</th><th>সঠিক/মোট</th><th>ভুলের খাতা</th><th>অ্যাকশন</th></tr></thead><tbody>' +
        sts.map(function (s) {
          return '<tr><td><b>' + C.esc(s.name) + '</b></td><td>' + C.esc(s.cls) + ' • ' + C.esc(s.dept) + ' • ' + C.toBn(s.roll) + '</td>' +
            '<td>' + C.toBn(s.sessions) + '</td><td>' + C.toBn(s.correct_q) + '/' + C.toBn(s.total_q) + '</td>' +
            '<td>' + C.toBn(s.wb_count) + '</td>' +
            '<td><button class="btn sm" data-pin="' + C.esc(s.id) + '">পিন ১২৩৪</button> ' +
            '<button class="btn sm bad" data-del="' + C.esc(s.id) + '">মুছুন</button></td></tr>';
        }).join('') + '</tbody></table></div>') +
      '</div>';

    el('st-prom').onclick = async function () {
      if (!confirm('সকল একাদশ শ্রেণির শিক্ষার্থীকে দ্বাদশ শ্রেণিতে উন্নীত করবেন?')) return;
      var r = await API.call('admin_promote_batch', {}, { admin: true });
      C.toast(C.toBn(r.promoted) + ' জন উন্নীত হয়েছে');
      renderStudents();
    };
    el('st-xls').onclick = function () {
      var rows = [['নাম', 'শ্রেণি', 'বিভাগ', 'রোল', 'সেশন', 'মোট প্রশ্ন', 'সঠিক', 'ভুলের খাতা']].concat(
        sts.map(function (s) { return [s.name, s.cls, s.dept, s.roll, s.sessions, s.total_q, s.correct_q, s.wb_count]; })
      );
      window.BC_XLSX.downloadWorkbook('students-progress.xls', [{ name: 'শিক্ষার্থী', rows: rows }]);
    };
    el('adm-app').querySelectorAll('button[data-pin]').forEach(function (b) {
      b.onclick = async function () {
        await API.call('admin_student_action', { p_student_id: b.getAttribute('data-pin'), p_action: 'reset_pin', p_new_pin: '1234' }, { admin: true });
        C.toast('পিন ১২৩৪ সেট হয়েছে');
      };
    });
    el('adm-app').querySelectorAll('button[data-del]').forEach(function (b) {
      b.onclick = async function () {
        if (!confirm('অ্যাকাউন্টটি মুছবেন?')) return;
        await API.call('admin_student_action', { p_student_id: b.getAttribute('data-del'), p_action: 'delete' }, { admin: true });
        renderStudents();
      };
    });
  }

  async function renderRoster() {
    var list = await API.call('admin_roster_list', {}, { admin: true });
    el('adm-app').innerHTML =
      '<div class="card"><div class="row" style="margin-bottom:10px"><button class="btn sm" onclick="location.hash=\'#/students\'">← শিক্ষার্থী</button>' +
      '<h2 class="h2" style="margin:0">📋 অনুমোদিত রোস্টার (' + C.toBn(list.length) + ')</h2></div>' +
      '<p class="muted">Excel থেকে “রোল[Tab]নাম” পেস্ট করে একবারে যুক্ত করুন।</p>' +
      '<div class="row"><select class="inp" id="ro-cls" style="max-width:140px"><option>একাদশ</option><option>দ্বাদশ</option></select>' +
      '<select class="inp" id="ro-dept" style="max-width:180px"><option>বিজ্ঞান</option><option>মানবিক</option><option>ব্যবসায় শিক্ষা</option></select></div>' +
      '<textarea class="inp" id="ro-txt" rows="5" style="margin-top:8px" placeholder="101\tআরিফ হোসেন\n102\tমিম আক্তার"></textarea>' +
      '<button class="btn pri" id="ro-go" style="margin-top:8px">রোস্টারে যোগ করুন</button></div>';

    el('ro-go').onclick = async function () {
      var rows = el('ro-txt').value.split('\n').map(function (l) {
        var parts = l.split(/\t|,/);
        return { roll: (parts[0] || '').trim(), name: (parts[1] || '').trim() };
      }).filter(function (x) { return x.roll && x.name; });
      if (!rows.length) return C.toast('সঠিক ফরম্যাটে রোল ও নাম লিখুন');
      var res = await API.call('admin_roster_save', { p_cls: el('ro-cls').value, p_dept: el('ro-dept').value, p_rows: rows }, { admin: true });
      C.toast(C.toBn(res.saved) + ' জন রোস্টারে যুক্ত হয়েছে');
      renderRoster();
    };
  }

  /* ============================================================
   * 6. SYLLABUS HSC 2027-2028 (#/syllabus)
   * ============================================================ */
  async function renderSyllabus() {
    A.chapters = await API.call('admin_chapters', {}, { admin: true });
    el('adm-app').innerHTML =
      '<div class="card"><h2 class="h2">📖 এইচএসসি ২০২৭–২০২৮ সিলেবাস ও অধ্যায়</h2>' +
      '<p class="muted">প্রতিটি অধ্যায়ের পরীক্ষার ধাপ (অর্ধবার্ষিক/বার্ষিক/নির্বাচনি), মডেল টেস্ট গুরুত্ব ও চালু/বন্ধ নিয়ন্ত্রণ করুন।</p>' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>পত্র ও অংশ</th><th>পাঠ / অধ্যায়</th><th>পরীক্ষা</th><th>গুরুত্ব</th><th>প্রশ্ন (বোর্ড)</th><th>অবস্থা</th></tr></thead><tbody>' +
      A.chapters.map(function (c) {
        return '<tr data-cid="' + C.esc(c.id) + '">' +
          '<td>' + (c.paper === 1 ? '১ম' : '২য়') + ' • ' + C.esc(c.section) + '</td>' +
          '<td><b>' + C.esc(c.title) + '</b><div class="muted">' + C.esc(c.author || '') + '</div></td>' +
          '<td><select class="inp sy-tier" style="padding:4px 6px">' +
          ['half', 'annual', 'test'].map(function (t) { return '<option value="' + t + '" ' + (c.exam_tier === t ? 'selected' : '') + '>' + C.examLabel(t) + '</option>'; }).join('') +
          '</select></td>' +
          '<td><input type="number" class="inp sy-wt" style="width:65px;padding:4px 6px" value="' + (c.weight || 5) + '" /></td>' +
          '<td>' + C.toBn(c.approved_q || 0) + ' (' + C.toBn(c.board_q || 0) + ')</td>' +
          '<td><input type="checkbox" class="sy-act" ' + (c.active !== false ? 'checked' : '') + ' /></td></tr>';
      }).join('') +
      '</tbody></table></div></div>';

    el('adm-app').querySelectorAll('tr[data-cid]').forEach(function (tr) {
      var saveRow = async function () {
        var cid = tr.getAttribute('data-cid');
        var orig = A.chapters.find(function (x) { return x.id === cid; });
        var row = Object.assign({}, orig, {
          exam_tier: tr.querySelector('.sy-tier').value,
          weight: Number(tr.querySelector('.sy-wt').value) || 5,
          active: tr.querySelector('.sy-act').checked
        });
        await API.call('admin_save_chapter', { p_row: row }, { admin: true });
        C.toast('সিলেবাস আপডেট হয়েছে');
      };
      tr.querySelector('.sy-tier').onchange = saveRow;
      tr.querySelector('.sy-wt').onchange = saveRow;
      tr.querySelector('.sy-act').onchange = saveRow;
    });
  }

  /* ============================================================
   * 7. SETTINGS & SUPABASE SYNC (#/settings)
   * ============================================================ */
  async function renderSettings() {
    var meta = await API.call('app_meta', {}, { fallbackLocal: true });
    var cfg = meta.config || {};
    var savedSupa = JSON.parse(localStorage.getItem('bc_supa_cfg') || '{}');

    el('adm-app').innerHTML =
      '<div class="card">' +
      '<h2 class="h2">🔗 Supabase ক্লাউড সিঙ্ক কনফিগারেশন</h2>' +
      '<p class="muted">গিটহাব পেজে লাইভ সিঙ্কের জন্য <code>js/config.js</code>-এ অথবা এখানে আপনার Supabase Project URL ও Anon/Publishable Key দিন। আগে Supabase SQL Editor-এ <code>supabase/01_schema.sql</code>, <code>02_rls.sql</code>, <code>03_rpcs.sql</code> ও <code>04_seed.sql</code> রান করে নেবেন।</p>' +
      '<div class="field"><label>Supabase URL</label><input class="inp" id="sp-url" value="' + C.esc(savedSupa.SUPABASE_URL || window.APP_CONFIG.SUPABASE_URL || '') + '" placeholder="https://xyzcompany.supabase.co" /></div>' +
      '<div class="field"><label>Supabase Anon / Publishable Key</label><input class="inp" id="sp-key" value="' + C.esc(savedSupa.SUPABASE_ANON_KEY || window.APP_CONFIG.SUPABASE_ANON_KEY || '') + '" placeholder="eyJhbGc..." /></div>' +
      '<div class="row">' +
      '<button class="btn pri" id="sp-save">সংযোগ সেভ ও রিলোড করুন</button>' +
      '<button class="btn soft" id="sp-push">সিলেবাস ও সিড প্রশ্ন ক্লাউডে পুশ করুন</button>' +
      '</div></div>' +

      '<div class="card"><h2 class="h2">⚙️ সাধারণ সেটিংস ও ব্যাকআপ</h2>' +
      '<div class="field"><label>অ্যাপের নাম</label><input class="inp" id="cf-name" value="' + C.esc(cfg.app_name || 'বাংলা চর্চা') + '" /></div>' +
      '<div class="field"><label>প্রতিষ্ঠানের নাম / সাবটাইটেল</label><input class="inp" id="cf-col" value="' + C.esc(cfg.college_name || '') + '" /></div>' +
      '<div class="field"><label>হোমপেজ নোটিশ</label><input class="inp" id="cf-not" value="' + C.esc(cfg.notice || '') + '" /></div>' +
      '<div class="field"><label>ভুলের খাতা থেকে সরাতে ধারাবাহিক সঠিক উত্তর</label><input class="inp" type="number" id="cf-wbm" min="1" max="5" value="' + (cfg.wb_master || 2) + '" /></div>' +
      '<label class="row" style="margin:6px 0"><input type="checkbox" id="cf-reg" ' + (cfg.reg_open !== false ? 'checked' : '') + ' /> নতুন শিক্ষার্থী অ্যাকাউন্ট খোলা চালু</label>' +
      '<label class="row" style="margin:6px 0"><input type="checkbox" id="cf-ros" ' + (cfg.roster_only ? 'checked' : '') + ' /> শুধু রোস্টারভুক্ত রোল নিবন্ধন করতে পারবে</label>' +
      '<div class="row" style="margin-top:12px">' +
      '<button class="btn pri" id="cf-save">সেটিংস সেভ করুন</button>' +
      '<button class="btn" id="cf-bak">⬇ পূর্ণাঙ্গ JSON ব্যাকআপ</button>' +
      '</div></div>';

    el('sp-save').onclick = function () {
      localStorage.setItem('bc_supa_cfg', JSON.stringify({
        SUPABASE_URL: el('sp-url').value.trim(),
        SUPABASE_ANON_KEY: el('sp-key').value.trim()
      }));
      C.toast('Supabase তথ্য সেভ হয়েছে — রিলোড হচ্ছে…');
      setTimeout(function () { location.reload(); }, 600);
    };

    el('sp-push').onclick = async function () {
      if (!API.hasSupabase()) return C.toast('আগে Supabase URL ও Key সেভ করে লগইন করুন');
      try {
        var seed = window.BC_SEED || { chapters: [], questions: [] };
        for (var i = 0; i < seed.chapters.length; i++) {
          await API.call('admin_save_chapter', { p_row: seed.chapters[i] }, { admin: true });
        }
        var res = await API.call('admin_import', { p_items: seed.questions, p_default_status: 'approved' }, { admin: true });
        C.toast('ক্লাউডে ' + C.toBn(seed.chapters.length) + 'টি অধ্যায় ও ' + C.toBn(res.inserted) + 'টি প্রশ্ন আপলোড হয়েছে!');
      } catch (e) { C.toast(e.message || 'পুশ ব্যর্থ'); }
    };

    el('cf-save').onclick = async function () {
      await API.call('admin_save_settings', {
        p_cfg: {
          app_name: el('cf-name').value.trim(),
          college_name: el('cf-col').value.trim(),
          notice: el('cf-not').value.trim(),
          wb_master: Number(el('cf-wbm').value) || 2,
          reg_open: el('cf-reg').checked,
          roster_only: el('cf-ros').checked
        }
      }, { admin: true });
      C.toast('সেটিংস সংরক্ষিত হয়েছে');
    };

    el('cf-bak').onclick = async function () {
      var bak = await API.call('admin_backup', {}, { admin: true });
      var blob = new Blob([JSON.stringify(bak, null, 2)], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'bangla-chorcha-backup-' + new Date().toISOString().slice(0, 10) + '.json';
      a.click();
    };
  }

  /* ============================================================
   * INIT
   * ============================================================ */
  document.querySelectorAll('.tab-btn').forEach(function (b) {
    b.onclick = function () { go(b.getAttribute('data-h')); };
  });
  el('adm-logout').onclick = function () {
    API.adminLogout();
    go('#/live');
    boot();
  };
  window.addEventListener('hashchange', route);
  boot();
})();
