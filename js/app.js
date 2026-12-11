/**
 * বাংলা চর্চা — মূল শিক্ষার্থী অ্যাপ (SPA)
 * SHOBDOSRENI-এর অনুকরণে নির্মিত, এইচএসসি ২০২৭–২০২৮ সিলেবাস ও Supabase সিঙ্কসহ।
 */
(function () {
  var C = window.BC_COMMON;
  var API = window.BC_API;

  var S = {
    meta: null,
    examTier: localStorage.getItem('bc_exam_tier') || 'annual',
    examScope: localStorage.getItem('bc_exam_scope') || 'cum', // 'cum' | 'new'
    run: null, // Active quiz / model / test session
    timerInt: null,
    pingInt: null,
    autoSaveInt: null
  };

  function el(id) { return document.getElementById(id); }

  function session() { return API.getStudentSession(); }

  function updateHeader() {
    var cfg = (S.meta && S.meta.config) || window.APP_CONFIG || {};
    el('hdr-title').textContent = cfg.app_name || cfg.APP_NAME || 'বাংলা চর্চা';
    el('hdr-sub').textContent = cfg.college_name || cfg.COLLEGE_NAME || 'এইচএসসি ২০২৭–২০২৮ সিলেবাস';
    var dot = el('sync-dot');
    if (dot) {
      if (API.hasSupabase()) {
        dot.classList.add('cloud');
        dot.title = 'Supabase ক্লাউড সিঙ্ক চালু';
      } else {
        dot.classList.remove('cloud');
        dot.title = 'লোকাল মোড (ব্রাউজারে সংরক্ষিত)';
      }
    }
    var st = session();
    var btn = el('btn-auth');
    if (st) {
      btn.textContent = st.name.split(' ')[0] + ' (' + C.toBn(st.roll) + ')';
      btn.onclick = function () { showProfileModal(); };
    } else {
      btn.textContent = 'লগইন';
      btn.onclick = function () { go('#/login'); };
    }
  }

  function showProfileModal() {
    var st = session();
    if (!st) return go('#/login');
    var html =
      '<p><b>নাম:</b> ' + C.esc(st.name) + '<br>' +
      '<b>শ্রেণি ও বিভাগ:</b> ' + C.esc(st.cls) + ' • ' + C.esc(st.dept) + '<br>' +
      '<b>রোল:</b> ' + C.toBn(st.roll) + '</p>' +
      '<p class="muted">সিঙ্ক মোড: ' + (API.hasSupabase() ? '🟢 Supabase ক্লাউড সিঙ্ক' : '🟡 লোকাল মোড') + '</p>';
    var m = C.showModal('আমার প্রোফাইল', html,
      '<button class="btn bad sm" id="m-logout">লগআউট</button>' +
      '<button class="btn pri sm" id="m-ok">ঠিক আছে</button>'
    );
    m.querySelector('#m-ok').onclick = C.closeModal;
    m.querySelector('#m-logout').onclick = function () {
      API.setStudentSession(null);
      C.closeModal();
      updateHeader();
      route();
      C.toast('লগআউট সম্পন্ন');
    };
  }

  function go(hash) {
    if (location.hash === hash) route();
    else location.hash = hash;
  }

  function setActiveNav(hash) {
    var btns = document.querySelectorAll('#bnav button');
    btns.forEach(function (b) {
      var r = b.getAttribute('data-route');
      var on = (r === '#/' && (hash === '' || hash === '#/' || hash.indexOf('#/p') === 0 || hash.indexOf('#/ch') === 0 || hash.indexOf('#/model') === 0 || hash.indexOf('#/build') === 0)) ||
        (r !== '#/' && hash.indexOf(r) === 0);
      b.classList.toggle('on', on);
    });
  }

  async function boot() {
    try {
      S.meta = await API.call('app_meta', {}, { fallbackLocal: true });
    } catch (e) {
      S.meta = { config: window.APP_CONFIG, chapters: (window.BC_SEED && window.BC_SEED.chapters) || [] };
    }
    updateHeader();
    route();
    // Heartbeat every 60s
    clearInterval(S.pingInt);
    S.pingInt = setInterval(function () {
      var st = session();
      if (st) {
        var act = S.run ? ('চর্চা: ' + S.run.title) : 'ব্রাউজ করছে';
        API.call('st_ping', { p_student_id: st.id, p_activity: act }, { fallbackLocal: true }).catch(function () {});
      }
    }, 60000);
  }

  function setLocked(flag) {
    document.body.classList.toggle('locked', !!flag);
    if (!flag) {
      clearInterval(S.timerInt);
      clearInterval(S.autoSaveInt);
    }
  }

  function route() {
    var hash = location.hash || '#/';
    setActiveNav(hash);

    if (S.meta && S.meta.config && S.meta.config.maintenance && hash !== '#/test') {
      setLocked(false);
      el('app').innerHTML = '<div class="card"><h3>রক্ষণাবেক্ষণ চলছে</h3><p class="muted">অ্যাপটি সাময়িকভাবে আপডেট হচ্ছে। কিছুক্ষণ পর চেষ্টা করো।</p></div>';
      return;
    }

    if (hash === '#/run') {
      if (!S.run) return go('#/');
      setLocked(true);
      renderRun();
      return;
    }
    setLocked(false);

    if (hash === '#/' || hash === '') return renderHome();
    if (hash === '#/p1') return renderPaper(1);
    if (hash === '#/p2') return renderPaper(2);
    if (hash.indexOf('#/ch/') === 0) return renderChapter(hash.slice(5));
    if (hash.indexOf('#/learn/') === 0) return renderLesson(hash.slice(8));
    if (hash === '#/model') return renderModel();
    if (hash === '#/build') return renderBuilder();
    if (hash === '#/test') return renderLiveTestJoin();
    if (hash === '#/wb') return renderWrongBank();
    if (hash === '#/progress') return renderProgress();
    if (hash === '#/login') return renderLogin();
    if (hash === '#/register') return renderRegister();

    renderHome();
  }

  /* ============================================================
   * HOME VIEW
   * ============================================================ */
  function renderHome() {
    var st = session();
    var cfg = (S.meta && S.meta.config) || {};
    var chaps = (S.meta && S.meta.chapters) || [];
    var totalQ = chaps.reduce(function (sum, c) { return sum + (c.total_q || 0); }, 0);

    var html = '';
    if (cfg.notice) {
      html += '<div class="notice-bar">📢 ' + C.esc(cfg.notice) + '</div>';
    }

    if (!st) {
      html +=
        '<div class="card">' +
        '<div class="row" style="justify-content:space-between;margin-bottom:6px">' +
        '<h2 class="h2" style="margin:0">নিজের অ্যাকাউন্ট খোলো</h2>' +
        '<span class="badge ' + (API.hasSupabase() ? 'green' : 'warn') + '">' +
        (API.hasSupabase() ? 'Supabase সিঙ্ক' : 'লোকাল প্রিভিউ') + '</span>' +
        '</div>' +
        '<p class="muted" style="margin:0 0 12px">লগইন করলে তোমার প্রতিটি ভুল উত্তর “ভুলের খাতায়” জমা থাকবে ও অগ্রগতি সেভ হবে। অ্যাকাউন্ট ছাড়াও চর্চা করা যায়।</p>' +
        '<div class="row stretch">' +
        '<button class="btn pri" id="h-reg">অ্যাকাউন্ট খোলো</button>' +
        '<button class="btn" id="h-login">লগইন</button>' +
        '</div>' +
        '</div>';
    } else {
      html +=
        '<div class="card" style="background:var(--pri-soft);border-color:#c6e2cf">' +
        '<div class="row" style="justify-content:space-between">' +
        '<div><b>স্বাগতম, ' + C.esc(st.name) + '</b><div class="muted">' + C.esc(st.cls) + ' • ' + C.esc(st.dept) + ' • রোল ' + C.toBn(st.roll) + '</div></div>' +
        '<span class="badge green">মোট প্রশ্ন: ' + C.toBn(totalQ) + '</span>' +
        '</div></div>';
    }

    html +=
      '<button class="tile" id="t-p1"><div class="ic">📘</div><div><h3>বাংলা প্রথম পত্র</h3><p>এইচএসসি ২০২৭–২০২৮: গদ্য, কবিতা, লালসালু ও সিরাজ-উ-দ্দৌলা — বহুনির্বাচনি, জ্ঞানমূলক, অনুধাবন</p></div></button>' +
      '<button class="tile" id="t-p2"><div class="ic">📗</div><div><h3>বাংলা দ্বিতীয় পত্র</h3><p>ব্যাকরণ — সমাস, প্রত্যয়, শব্দশ্রেণি, বানান, উচ্চারণ, বাক্য ও অপপ্রয়োগ (বোর্ড ও ক্যাডেট প্রশ্ন)</p></div></button>' +
      '<button class="tile accent" id="t-model"><div class="ic">📝</div><div><h3>মডেল টেস্ট</h3><p>এইচএসসি ২০২৭–২০২৮ পরীক্ষার সিলেবাস ধরে বোর্ডের অনুপাতে প্রশ্ন</p></div></button>' +
      '<button class="tile blue" id="t-build"><div class="ic">🧩</div><div><h3>নিজের মতো টেস্ট</h3><p>অধ্যায়, প্রশ্নের ধরন, সংখ্যা আর সময় তুমি নিজে বেছে নাও</p></div></button>' +
      '<button class="tile accent" id="t-live"><div class="ic">🔑</div><div><h3>স্যারের টেস্ট</h3><p>ক্লাসরুমে বোর্ডে লেখা কোড দিয়ে লাইভ পরীক্ষায় ঢোকো</p></div></button>' +
      '<div style="text-align:center;margin-top:8px"><a href="admin.html" class="muted" style="text-decoration:underline">শিক্ষক প্যানেল (Admin) →</a></div>';

    el('app').innerHTML = html;
    if (el('h-reg')) el('h-reg').onclick = function () { go('#/register'); };
    if (el('h-login')) el('h-login').onclick = function () { go('#/login'); };
    el('t-p1').onclick = function () { go('#/p1'); };
    el('t-p2').onclick = function () { go('#/p2'); };
    el('t-model').onclick = function () { go('#/model'); };
    el('t-build').onclick = function () { go('#/build'); };
    el('t-live').onclick = function () { go('#/test'); };
  }

  /* ============================================================
   * EXAM FILTER WIDGET (অর্ধবার্ষিক / বার্ষিক / নির্বাচনি)
   * ============================================================ */
  function renderExamFilterCard(onUpdate) {
    var tiers = [
      { id: 'half', label: 'অর্ধবার্ষিক' },
      { id: 'annual', label: 'বার্ষিক' },
      { id: 'test', label: 'নির্বাচনি (পূর্ণ সিলেবাস)' }
    ];
    var scopes = [
      { id: 'cum', label: 'আগের অংশসহ পুরো সিলেবাস' },
      { id: 'new', label: 'শুধু এই পরীক্ষার নতুন অংশ' }
    ];
    var wrap = document.createElement('div');
    wrap.className = 'card';
    wrap.innerHTML =
      '<div class="h3">কোন পরীক্ষার প্রস্তুতি নিচ্ছ?</div>' +
      '<div class="chips" id="ef-tiers">' +
      tiers.map(function (t) {
        return '<button type="button" class="chip ' + (S.examTier === t.id ? 'on' : '') + '" data-t="' + t.id + '">' + t.label + '</button>';
      }).join('') +
      '</div>' +
      '<div class="chips" id="ef-scopes">' +
      scopes.map(function (s) {
        return '<button type="button" class="chip acc ' + (S.examScope === s.id ? 'on' : '') + '" data-s="' + s.id + '">' + s.label + '</button>';
      }).join('') +
      '</div>' +
      '<button type="button" class="btn soft block" id="ef-mixed" style="margin-top:8px">এই সিলেবাসে মিশ্র টেস্ট দাও →</button>';

    wrap.querySelectorAll('#ef-tiers button').forEach(function (b) {
      b.onclick = function () {
        S.examTier = b.getAttribute('data-t');
        localStorage.setItem('bc_exam_tier', S.examTier);
        onUpdate();
      };
    });
    wrap.querySelectorAll('#ef-scopes button').forEach(function (b) {
      b.onclick = function () {
        S.examScope = b.getAttribute('data-s');
        localStorage.setItem('bc_exam_scope', S.examScope);
        onUpdate();
      };
    });
    return wrap;
  }

  /* ============================================================
   * PAPER 1 & PAPER 2 CHAPTER LIST
   * ============================================================ */
  function renderPaper(paper) {
    var chaps = ((S.meta && S.meta.chapters) || []).filter(function (c) { return c.paper === paper; });
    var allowed = C.allowedTiers(S.examTier, S.examScope);
    var filtered = chaps.filter(function (c) { return allowed.indexOf(c.exam_tier || 'half') > -1; });

    var sections = paper === 1 ? ['গদ্য', 'কবিতা', 'উপন্যাস', 'নাটক'] : ['ব্যাকরণ'];

    el('app').innerHTML = '';
    var topBar = document.createElement('div');
    topBar.className = 'row';
    topBar.style.marginBottom = '10px';
    topBar.innerHTML =
      '<button class="btn sm" id="p-back">← পেছনে</button>' +
      '<h2 class="h2" style="margin:0">' + (paper === 1 ? '📘 বাংলা প্রথম পত্র (২০২৭–২০২৮)' : '📗 বাংলা দ্বিতীয় পত্র (ব্যাকরণ)') + '</h2>';
    el('app').appendChild(topBar);
    topBar.querySelector('#p-back').onclick = function () { go('#/'); };

    var filterCard = renderExamFilterCard(function () { renderPaper(paper); });
    filterCard.querySelector('#ef-mixed').onclick = function () {
      var ids = filtered.filter(function (c) { return c.total_q > 0; }).map(function (c) { return c.id; });
      if (!ids.length) return C.toast('এই সিলেবাসে এখনো প্রশ্ন যোগ করা হয়নি');
      startPracticeSession({
        title: (paper === 1 ? '১ম পত্র' : '২য় পত্র') + ' মিশ্র টেস্ট (' + C.examLabel(S.examTier) + ')',
        chapterIds: ids, paper: paper, limit: 20, timedMin: 20, immediate: true, mode: 'mixed'
      });
    };
    el('app').appendChild(filterCard);

    var listWrap = document.createElement('div');
    sections.forEach(function (sec) {
      var items = filtered.filter(function (c) { return c.section === sec; });
      if (!items.length) return;
      var readyCount = items.filter(function (c) { return c.total_q > 0; }).length;
      listWrap.innerHTML +=
        '<div class="ch-group-title"><span>' + C.esc(sec) + ' (' + C.toBn(items.length) + 'টি পাঠ)</span>' +
        '<span class="muted">' + C.toBn(readyCount) + 'টি প্রশ্নসমৃদ্ধ</span></div>';
      items.forEach(function (c) {
        var isEmpty = !c.total_q;
        var hasLesson = !!(window.BC_LESSONS && window.BC_LESSONS[c.id]);
        listWrap.innerHTML +=
          '<div class="ch-item ' + (isEmpty ? 'empty' : '') + '" data-cid="' + C.esc(c.id) + '">' +
          '<div>' +
          '<div class="ch-title">' + C.esc(c.title) +
          (hasLesson ? ' <span class="badge blue" style="margin-left:4px">📖 পাঠ</span>' : '') + '</div>' +
          '<div class="ch-sub">' + (c.author ? C.esc(c.author) + ' • ' : '') + C.examLabel(c.exam_tier) +
          (c.board_q ? ' • বোর্ড প্রশ্ন ' + C.toBn(c.board_q) + 'টি' : '') + '</div>' +
          '</div>' +
          '<div>' +
          (isEmpty
            ? '<span class="badge warn">প্রশ্ন যোগ হচ্ছে</span>'
            : '<span class="badge green">' + C.toBn(c.total_q) + 'টি প্রশ্ন →</span>') +
          '</div>' +
          '</div>';
      });
    });
    el('app').appendChild(listWrap);

    listWrap.querySelectorAll('.ch-item').forEach(function (row) {
      row.onclick = function () { go('#/ch/' + row.getAttribute('data-cid')); };
    });
  }

  /* ============================================================
   * CHAPTER PRACTICE CONFIG (#/ch/:id) & LESSON VIEW (#/learn/:id)
   * ============================================================ */
  function renderChapter(cid) {
    var ch = ((S.meta && S.meta.chapters) || []).find(function (c) { return c.id === cid; });
    if (!ch) return go('#/');
    var lesson = window.BC_LESSONS && window.BC_LESSONS[cid];

    var count = 10;
    var boardOnly = false;
    var stylePick = 'all';

    function draw() {
      var styles = Object.keys(ch.by_style || {});
      var html =
        '<div class="row" style="margin-bottom:10px">' +
        '<button class="btn sm" id="ch-back">← পেছনে</button>' +
        '<div><h2 class="h2" style="margin:0">' + C.esc(ch.title) + '</h2>' +
        '<div class="muted">' + C.esc(ch.section) + (ch.author ? ' • ' + C.esc(ch.author) : '') + ' • ' + C.toBn(ch.total_q || 0) + 'টি প্রশ্ন</div></div>' +
        '</div>';

      if (lesson) {
        html +=
          '<div class="card" style="background:var(--blue-soft);border-color:#c7d2fe">' +
          '<div class="row" style="justify-content:space-between">' +
          '<div><b>📖 অধ্যায়টি আগে শিখে নাও</b><div class="muted">' + C.esc(lesson.subtitle) + '</div></div>' +
          '<button class="btn pri sm" id="ch-learn">📖 শিখি</button>' +
          '</div></div>';
      }

      if (!ch.total_q) {
        html += '<div class="card"><h3>প্রশ্ন যোগ হচ্ছে</h3><p class="muted">এই অধ্যায়ের প্রশ্ন এখনো আপলোড প্রক্রিয়ায় আছে। শিক্ষক চাইলে <b>Admin Panel → আমদানি</b> থেকে JSON হিসেবে যুক্ত করতে পারবেন।</p></div>';
        el('app').innerHTML = html;
        el('ch-back').onclick = function () { go('#/p' + ch.paper); };
        if (lesson && el('ch-learn')) el('ch-learn').onclick = function () { go('#/learn/' + cid); };
        return;
      }

      html +=
        '<div class="card">' +
        '<div class="h3">প্রশ্নের সংখ্যা</div>' +
        '<div class="chips" id="ch-cnt">' +
        [10, 20, 30, 100].map(function (n) {
          var lbl = n === 100 ? 'সব (' + C.toBn(ch.total_q) + ')' : C.toBn(n) + 'টি';
          return '<button type="button" class="chip ' + (count === n ? 'on' : '') + '" data-n="' + n + '">' + lbl + '</button>';
        }).join('') +
        '</div>';

      if (styles.length > 1) {
        html +=
          '<div class="h3" style="margin-top:12px">প্রশ্নের ধরন</div>' +
          '<div class="chips" id="ch-sty">' +
          '<button type="button" class="chip acc ' + (stylePick === 'all' ? 'on' : '') + '" data-s="all">সব ধরন</button>' +
          styles.map(function (st) {
            return '<button type="button" class="chip acc ' + (stylePick === st ? 'on' : '') + '" data-s="' + C.esc(st) + '">' + C.esc(st) + ' (' + C.toBn(ch.by_style[st]) + ')</button>';
          }).join('') +
          '</div>';
      }

      if (ch.board_q > 0) {
        html +=
          '<label class="row" style="margin-top:12px;cursor:pointer">' +
          '<input type="checkbox" id="ch-brd" ' + (boardOnly ? 'checked' : '') + ' />' +
          '<span>শুধু বোর্ডের প্রশ্ন (' + C.toBn(ch.board_q) + 'টি)</span>' +
          '</label>';
      }

      html +=
        '<button class="btn pri block" id="ch-start" style="margin-top:16px">অনুশীলন শুরু করো →</button>' +
        '</div>';

      el('app').innerHTML = html;
      el('ch-back').onclick = function () { go('#/p' + ch.paper); };
      if (lesson && el('ch-learn')) el('ch-learn').onclick = function () { go('#/learn/' + cid); };
      el('app').querySelectorAll('#ch-cnt button').forEach(function (b) {
        b.onclick = function () { count = Number(b.getAttribute('data-n')); draw(); };
      });
      el('app').querySelectorAll('#ch-sty button').forEach(function (b) {
        b.onclick = function () { stylePick = b.getAttribute('data-s'); draw(); };
      });
      if (el('ch-brd')) el('ch-brd').onchange = function (e) { boardOnly = e.target.checked; };
      el('ch-start').onclick = function () {
        startPracticeSession({
          title: ch.title,
          chapterIds: [cid],
          chapterIdForLog: cid,
          paper: ch.paper,
          styles: stylePick === 'all' ? null : [stylePick],
          boardOnly: boardOnly,
          limit: count,
          immediate: true,
          mode: 'chapter'
        });
      };
    }
    draw();
  }

  function renderLesson(cid) {
    var l = window.BC_LESSONS && window.BC_LESSONS[cid];
    if (!l) return go('#/ch/' + cid);
    var html =
      '<div class="row" style="margin-bottom:10px"><button class="btn sm" id="l-back">← অধ্যায়ে ফিরে যাও</button>' +
      '<div><h2 class="h2" style="margin:0">📖 ' + C.esc(l.title) + '</h2><div class="muted">' + C.esc(l.subtitle) + '</div></div></div>';
    l.sections.forEach(function (sec) {
      html +=
        '<div class="card"><div class="lesson-card">' +
        '<h3 class="h3">' + C.esc(sec.title) + '</h3>' +
        '<p style="white-space:pre-line;margin:6px 0">' + C.esc(sec.body) + '</p>' +
        (sec.tip ? '<div class="tip-box">📝 <b>পরীক্ষায়:</b> ' + C.esc(sec.tip) + '</div>' : '') +
        '</div></div>';
    });
    html += '<button class="btn pri block" id="l-go">অনুশীলন শুরু করো →</button>';
    el('app').innerHTML = html;
    el('l-back').onclick = function () { go('#/ch/' + cid); };
    el('l-go').onclick = function () { go('#/ch/' + cid); };
  }

  /* ============================================================
   * MODEL TEST (#/model)
   * ============================================================ */
  function renderModel() {
    var chaps = (S.meta && S.meta.chapters) || [];
    var allowed = C.allowedTiers(S.examTier, S.examScope);
    var activeChaps = chaps.filter(function (c) { return allowed.indexOf(c.exam_tier || 'half') > -1 && c.total_q > 0; });

    var p1McqCh = activeChaps.filter(function (c) { return c.paper === 1; });
    var p2Ch = activeChaps.filter(function (c) { return c.paper === 2; });

    el('app').innerHTML = '<div class="row" style="margin-bottom:10px"><button class="btn sm" id="m-back">← পেছনে</button><h2 class="h2" style="margin:0">📝 মডেল টেস্ট</h2></div>';
    el('m-back').onclick = function () { go('#/'); };

    var fc = renderExamFilterCard(renderModel);
    fc.querySelector('#ef-mixed').style.display = 'none';
    el('app').appendChild(fc);

    var presets = [
      { id: 'm1', title: 'প্রথম পত্র বহুনির্বাচনি (বোর্ড মডেল)', desc: 'সৃজনশীল MCQ (সাধারণ, বহুপদী ও অভিন্ন তথ্যভিত্তিক) — বোর্ডের গুরুত্ব অনুযায়ী অধ্যায় বণ্টন', chs: p1McqCh.map(function (c) { return c.id; }), paper: 1, styles: ['সাধারণ বহুনির্বাচনি', 'বহুপদী সমাপ্তিসূচক', 'উদ্দীপকভিত্তিক', 'প্রয়োগ', 'উচ্চতর দক্ষতা'], defQ: 30, defMin: 30 },
      { id: 'm2', title: 'প্রথম পত্র জ্ঞানমূলক (সৃজনশীল ‘ক’)', desc: 'পাঠ্যবইয়ের পৃষ্ঠা সূত্রসহ জ্ঞানমূলক চর্চা', chs: p1McqCh.map(function (c) { return c.id; }), paper: 1, styles: ['জ্ঞানমূলক'], defQ: 15, defMin: 15 },
      { id: 'm3', title: 'প্রথম পত্র অনুধাবন (সৃজনশীল ‘খ’)', desc: 'ফ্ল্যাশকার্ড ও লিখিত নমুনা উত্তর ভিত্তিক প্রস্তুতি', chs: p1McqCh.map(function (c) { return c.id; }), paper: 1, styles: ['অনুধাবন'], defQ: 10, defMin: 15 },
      { id: 'm4', title: 'দ্বিতীয় পত্র ব্যাকরণ (বোর্ড ও ক্যাডেট)', desc: 'উচ্চারণ, বানান, শব্দশ্রেণি, সমাস, উপসর্গ, বাক্যতত্ত্ব ও অপপ্রয়োগ', chs: p2Ch.map(function (c) { return c.id; }), paper: 2, styles: null, defQ: 25, defMin: 25 }
    ];

    presets.forEach(function (pr) {
      var card = document.createElement('div');
      card.className = 'card';
      card.innerHTML =
        '<h3 class="h3">' + pr.title + '</h3>' +
        '<p class="muted" style="margin:0 0 10px">' + pr.desc + '</p>' +
        '<div class="row" style="margin-bottom:10px">' +
        '<div style="flex:1"><label class="muted">প্রশ্ন সংখ্যা</label><input type="number" class="inp" id="' + pr.id + '-q" value="' + pr.defQ + '" min="5" max="60" /></div>' +
        '<div style="flex:1"><label class="muted">সময় (মিনিট)</label><input type="number" class="inp" id="' + pr.id + '-t" value="' + pr.defMin + '" min="5" max="60" /></div>' +
        '</div>' +
        '<button class="btn pri block" id="' + pr.id + '-go">মডেল টেস্ট শুরু করো →</button>';
      el('app').appendChild(card);

      card.querySelector('#' + pr.id + '-go').onclick = function () {
        if (!pr.chs.length) return C.toast('এই অংশে এখনো প্রশ্ন যোগ হয়নি');
        startPracticeSession({
          title: pr.title,
          chapterIds: pr.chs,
          paper: pr.paper,
          styles: pr.styles,
          limit: Number(card.querySelector('#' + pr.id + '-q').value) || pr.defQ,
          timedMin: Number(card.querySelector('#' + pr.id + '-t').value) || pr.defMin,
          weighted: true,
          immediate: false,
          mode: 'model'
        });
      };
    });
  }

  /* ============================================================
   * CUSTOM TEST BUILDER (#/build)
   * ============================================================ */
  function renderBuilder() {
    var chaps = ((S.meta && S.meta.chapters) || []).filter(function (c) { return c.total_q > 0; });
    var sel = {};
    chaps.forEach(function (c) { if (c.paper === 1) sel[c.id] = true; });
    var qCount = 20, timeMin = 20, immediate = true, weighted = true, boardOnly = false;

    function draw() {
      var html =
        '<div class="row" style="margin-bottom:10px"><button class="btn sm" id="b-back">← পেছনে</button><h2 class="h2" style="margin:0">🧩 নিজের মতো টেস্ট</h2></div>' +
        '<div class="card">' +
        '<div class="h3">ধাপ ১: অধ্যায় বাছাই করো</div>' +
        '<div class="chips">' +
        '<button type="button" class="chip on" id="b-all1">১ম পত্রের অধ্যায়</button>' +
        '<button type="button" class="chip" id="b-all2">২য় পত্রের অধ্যায়</button>' +
        '<button type="button" class="chip" id="b-none">সব খালি</button>' +
        '</div>' +
        '<div style="max-height:220px;overflow-y:auto;border:1px solid var(--line);border-radius:10px;padding:8px;margin-top:8px">' +
        chaps.map(function (c) {
          return '<label class="row" style="padding:4px 0;justify-content:space-between;cursor:pointer">' +
            '<span><input type="checkbox" class="b-chk" value="' + C.esc(c.id) + '" ' + (sel[c.id] ? 'checked' : '') + ' /> ' + C.esc(c.title) + '</span>' +
            '<span class="muted">' + C.toBn(c.total_q) + '</span></label>';
        }).join('') +
        '</div>' +
        '<div class="h3" style="margin-top:14px">ধাপ ২: প্রশ্ন সংখ্যা ও সময়</div>' +
        '<div class="chips" id="b-cnt">' + [10, 20, 30, 50].map(function (n) { return '<button type="button" class="chip ' + (qCount === n ? 'on' : '') + '" data-n="' + n + '">' + C.toBn(n) + 'টি</button>'; }).join('') + '</div>' +
        '<div class="chips" id="b-tm">' + [0, 10, 20, 30].map(function (t) { return '<button type="button" class="chip acc ' + (timeMin === t ? 'on' : '') + '" data-t="' + t + '">' + (t === 0 ? 'সময় ছাড়া' : C.toBn(t) + ' মিনিট') + '</button>'; }).join('') + '</div>' +
        '<div class="h3" style="margin-top:12px">ধাপ ৩: মূল্যায়ন পদ্ধতি</div>' +
        '<div class="chips" id="b-fb">' +
        '<button type="button" class="chip ' + (immediate ? 'on' : '') + '" data-f="1">প্রতি প্রশ্নের পরেই উত্তর</button>' +
        '<button type="button" class="chip ' + (!immediate ? 'on' : '') + '" data-f="0">পরীক্ষার মতো — শেষে একসঙ্গে</button>' +
        '</div>' +
        '<label class="row" style="margin-top:10px"><input type="checkbox" id="b-wt" ' + (weighted ? 'checked' : '') + ' /> বোর্ডের গুরুত্ব অনুযায়ী বণ্টন</label>' +
        '<label class="row" style="margin-top:6px"><input type="checkbox" id="b-bo" ' + (boardOnly ? 'checked' : '') + ' /> শুধু বোর্ডের প্রশ্ন</label>' +
        '<button class="btn pri block" id="b-go" style="margin-top:14px">কাস্টম টেস্ট শুরু করো →</button>' +
        '</div>';
      el('app').innerHTML = html;

      el('b-back').onclick = function () { go('#/'); };
      el('b-all1').onclick = function () { chaps.forEach(function (c) { sel[c.id] = c.paper === 1; }); draw(); };
      el('b-all2').onclick = function () { chaps.forEach(function (c) { sel[c.id] = c.paper === 2; }); draw(); };
      el('b-none').onclick = function () { sel = {}; draw(); };
      el('app').querySelectorAll('.b-chk').forEach(function (chk) {
        chk.onchange = function () { sel[chk.value] = chk.checked; };
      });
      el('app').querySelectorAll('#b-cnt button').forEach(function (b) { b.onclick = function () { qCount = Number(b.getAttribute('data-n')); draw(); }; });
      el('app').querySelectorAll('#b-tm button').forEach(function (b) { b.onclick = function () { timeMin = Number(b.getAttribute('data-t')); draw(); }; });
      el('app').querySelectorAll('#b-fb button').forEach(function (b) { b.onclick = function () { immediate = b.getAttribute('data-f') === '1'; draw(); }; });
      el('b-wt').onchange = function (e) { weighted = e.target.checked; };
      el('b-bo').onchange = function (e) { boardOnly = e.target.checked; };
      el('b-go').onclick = function () {
        var cids = Object.keys(sel).filter(function (k) { return sel[k]; });
        if (!cids.length) return C.toast('কমপক্ষে একটি অধ্যায় নির্বাচন করো');
        startPracticeSession({
          title: 'নিজের মতো টেস্ট',
          chapterIds: cids,
          limit: qCount,
          timedMin: timeMin,
          weighted: weighted,
          boardOnly: boardOnly,
          immediate: immediate,
          mode: 'custom'
        });
      };
    }
    draw();
  }

  /* ============================================================
   * START PRACTICE / MODEL SESSION
   * ============================================================ */
  async function startPracticeSession(opts) {
    try {
      el('app').innerHTML = '<div class="card">প্রশ্ন লোড হচ্ছে…</div>';
      var st = session();
      var qs = await API.call('pr_start', {
        p_chapter_ids: opts.chapterIds || null,
        p_paper: opts.paper || null,
        p_kinds: opts.kinds || null,
        p_styles: opts.styles || null,
        p_board_only: !!opts.boardOnly,
        p_limit: opts.limit || 20,
        p_weighted: !!opts.weighted,
        p_student_id: st ? st.id : null,
        p_wb_only: !!opts.wbOnly,
        p_wb_chapter: opts.wbChapter || null
      }, { fallbackLocal: true });

      if (!qs || !qs.length) {
        C.toast('নির্বাচিত ফিল্টারে কোনো প্রশ্ন পাওয়া যায়নি');
        return go(opts.paper ? '#/p' + opts.paper : '#/');
      }

      S.run = {
        type: 'practice',
        title: opts.title,
        mode: opts.mode || 'chapter',
        chapterIdForLog: opts.chapterIdForLog || null,
        immediate: opts.immediate !== false,
        questions: qs,
        idx: 0,
        answers: {},
        feedback: {}, // qid -> { ok, ans, exp, book_ref }
        startedAt: Date.now(),
        durationSec: (opts.timedMin || 0) * 60,
        remSec: (opts.timedMin || 0) * 60,
        finished: false,
        result: null,
        optsSnapshot: opts
      };
      go('#/run');
    } catch (err) {
      C.toast(err.message || 'প্রশ্ন লোড করতে সমস্যা হয়েছে');
      go('#/');
    }
  }

  /* ============================================================
   * ACTIVE QUIZ / EXAM RUNNER (#/run) — ALL 6 QUESTION TYPES
   * ============================================================ */
  function renderRun() {
    var r = S.run;
    if (!r) return go('#/');
    if (r.finished && r.result) return renderRunResult();

    // Start countdown timer if timed
    if (r.durationSec > 0 && !S.timerInt) {
      S.timerInt = setInterval(function () {
        if (!S.run || S.run.finished) return clearInterval(S.timerInt);
        S.run.remSec--;
        var tEl = document.getElementById('run-timer');
        if (tEl) tEl.textContent = '⏱ ' + C.formatSec(S.run.remSec);
        if (S.run.remSec <= 0) {
          clearInterval(S.timerInt);
          finishRunSession(true);
        }
      }, 1000);
    }

    var q = r.questions[r.idx];
    var total = r.questions.length;
    var ansCount = Object.keys(r.answers).filter(function (k) { return r.answers[k] !== undefined && r.answers[k] !== ''; }).length;
    var fb = r.feedback[q.id];
    var userAns = r.answers[q.id];

    var html =
      '<div class="exam-bar">' +
      '<div style="font-weight:700;font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + C.esc(r.title) + '</div>' +
      '<div class="row" style="gap:8px;flex-shrink:0">' +
      (r.durationSec > 0 ? '<span id="run-timer" style="font-weight:700">⏱ ' + C.formatSec(r.remSec) + '</span>' :
        '<span style="font-size:14px">' + C.toBn(ansCount) + '/' + C.toBn(total) + ' উত্তর</span>') +
      '<button class="btn sm" id="run-close" style="background:rgba(255,255,255,.2);color:#fff;border:0">✕</button>' +
      '</div></div>';

    // Dots
    html += '<div class="qdots">';
    r.questions.forEach(function (qq, i) {
      var f = r.feedback[qq.id];
      var cls = 'qdot' + (i === r.idx ? ' cur' : '');
      if (f) cls += f.ok ? ' ok' : ' bad';
      else if (r.answers[qq.id] !== undefined && r.answers[qq.id] !== '') cls += ' ans';
      html += '<button class="' + cls + '" data-qi="' + i + '">' + C.toBn(i + 1) + '</button>';
    });
    html += '</div>';

    // Question Card
    html += '<div class="card">';
    html += '<div class="row" style="justify-content:space-between;margin-bottom:8px">' +
      '<span class="badge green">' + C.esc(q.chapter_title || '') + ' • ' + C.esc(q.style || C.kindLabel(q.kind)) + '</span>' +
      (q.board ? '<span class="badge blue">' + C.esc(q.board) + '</span>' : '') +
      '</div>';

    if (q.stem) {
      html += '<div class="stem-box"><b>উদ্দীপক:</b>\n' + C.esc(q.stem) + '</div>';
    }

    html += '<div class="q-text">' + C.toBn(r.idx + 1) + '. ' + C.formatQText(q.q) + '</div>';
    html += '<div id="q-interactive"></div>';

    if (fb) {
      html +=
        '<div class="exp-box ' + (fb.ok ? '' : 'wrong') + '">' +
        '<div><b>' + (fb.ok ? '✅ ঠিক হয়েছে!' : '❌ হয়নি। সঠিক উত্তর: ' + C.esc(C.answerToText(q, fb.ans))) + '</b></div>' +
        (fb.exp ? '<div style="margin-top:6px">' + C.esc(fb.exp) + '</div>' : '') +
        (fb.book_ref ? '<div class="muted" style="margin-top:4px">📖 সূত্র: ' + C.esc(fb.book_ref) + '</div>' : '') +
        '<div style="margin-top:8px"><button class="btn sm" id="btn-report">⚑ প্রশ্নে ভুল মনে হলে জানাও</button></div>' +
        '</div>';
    }

    html +=
      '<div class="row stretch" style="margin-top:16px">' +
      '<button class="btn" id="q-prev" ' + (r.idx === 0 ? 'disabled' : '') + '>← আগের</button>' +
      (r.idx < total - 1
        ? '<button class="btn pri" id="q-next">পরের →</button>'
        : '<button class="btn acc" id="q-finish">জমা দাও ও ফল দেখো</button>') +
      '</div>';

    if (r.idx < total - 1) {
      html += '<button class="btn soft block sm" id="q-finish-early" style="margin-top:10px">শেষ করো ও ফল দেখো</button>';
    }
    html += '</div>';

    el('app').innerHTML = html;

    // Bind navigation
    el('run-close').onclick = function () {
      if (r.type === 'live') {
        var m = C.showModal('পরীক্ষা ছাড়বে?', '<p>স্যারের টেস্ট চলাকালীন বের হলে উত্তর জমা হবে না।</p>',
          '<button class="btn sm" id="mc">থাকো</button><button class="btn bad sm" id="ml">বের হও</button>');
        m.querySelector('#mc').onclick = C.closeModal;
        m.querySelector('#ml').onclick = function () { C.closeModal(); S.run = null; go('#/'); };
      } else {
        S.run = null;
        go('#/');
      }
    };

    el('app').querySelectorAll('.qdot').forEach(function (d) {
      d.onclick = function () { r.idx = Number(d.getAttribute('data-qi')); renderRun(); };
    });
    el('q-prev').onclick = function () { if (r.idx > 0) { r.idx--; renderRun(); } };
    if (el('q-next')) el('q-next').onclick = function () { r.idx++; renderRun(); };
    if (el('q-finish')) el('q-finish').onclick = function () { confirmFinish(); };
    if (el('q-finish-early')) el('q-finish-early').onclick = function () { confirmFinish(); };
    if (el('btn-report')) el('btn-report').onclick = function () { openReportModal(q); };

    renderQuestionWidget(el('q-interactive'), q, userAns, fb, function (chosenVal) {
      submitAnswer(q, chosenVal);
    });
  }

  /* Renders interactive UI for all 6 question kinds */
  function renderQuestionWidget(container, q, userAns, fb, onSelect) {
    var locked = !!fb;

    // 1. Standard MCQ (mcq)
    if (q.kind === 'mcq') {
      (q.opts || []).forEach(function (opt, oi) {
        var cls = 'opt';
        if (locked) {
          if (Number(fb.ans) === oi) cls += ' ok';
          else if (Number(userAns) === oi) cls += ' bad';
        } else if (Number(userAns) === oi) {
          cls += ' sel';
        }
        var b = document.createElement('button');
        b.type = 'button';
        b.className = cls;
        b.disabled = locked;
        b.innerHTML = '<span class="opt-k">' + (C.OPT_LETTERS[oi] || oi + 1) + '</span><span>' + C.esc(opt) + '</span>';
        b.onclick = function () { onSelect(oi); };
        container.appendChild(b);
      });
      return;
    }

    // 2. Identify underlined word class (identify)
    if (q.kind === 'identify') {
      var grid = document.createElement('div');
      grid.className = 'grid-2';
      C.WORD_CLASSES.forEach(function (wc) {
        var cls = 'btn';
        if (locked) {
          if (fb.ans === wc) cls += ' pri';
          else if (userAns === wc) cls += ' bad';
        } else if (userAns === wc) cls += ' pri';
        var b = document.createElement('button');
        b.type = 'button';
        b.className = cls;
        b.disabled = locked;
        b.textContent = wc;
        b.onclick = function () { onSelect(wc); };
        grid.appendChild(b);
      });
      container.appendChild(grid);
      return;
    }

    // 3. Two-step grammar resolver (two)
    if (q.kind === 'two') {
      var ex = q.extra || {};
      var step1Opts = ex.step1_opts || ['দ্বন্দ্ব', 'কর্মধারয়', 'তৎপুরুষ', 'বহুব্রীহি', 'অব্যয়ীভাব', 'দ্বিগু'];
      var step2Opts = ex.step2_opts || q.opts || [];
      var cur = (typeof userAns === 'object' && userAns) ? userAns : { step1: '', step2: '' };

      container.innerHTML =
        '<div class="h3" style="font-size:15px">ধাপ ১: কোন সমাস/শ্রেণি?</div>' +
        '<div class="grid-2" id="t-s1" style="margin-bottom:12px"></div>' +
        (cur.step1 ? '<div class="h3" style="font-size:15px">ধাপ ২: সঠিক ব্যাসবাক্য কোনটি?</div><div id="t-s2"></div>' : '');

      var s1El = container.querySelector('#t-s1');
      step1Opts.forEach(function (opt) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'btn sm ' + (cur.step1 === opt ? 'pri' : '');
        b.disabled = locked;
        b.textContent = opt;
        b.onclick = function () {
          S.run.answers[q.id] = { step1: opt, step2: '' };
          renderRun();
        };
        s1El.appendChild(b);
      });

      if (cur.step1) {
        var s2El = container.querySelector('#t-s2');
        step2Opts.forEach(function (opt, idx) {
          var b = document.createElement('button');
          b.type = 'button';
          var cls = 'opt';
          if (locked && fb.ans && fb.ans.step2 === opt) cls += ' ok';
          else if (locked && cur.step2 === opt && fb.ans && fb.ans.step2 !== opt) cls += ' bad';
          else if (cur.step2 === opt) cls += ' sel';
          b.className = cls;
          b.disabled = locked;
          b.innerHTML = '<span class="opt-k">' + C.OPT_LETTERS[idx] + '</span><span>' + C.esc(opt) + '</span>';
          b.onclick = function () {
            onSelect({ step1: cur.step1, step2: opt });
          };
          s2El.appendChild(b);
        });
      }
      return;
    }

    // 4. Paragraph word picker (pick)
    if (q.kind === 'pick') {
      var words = (q.extra && q.extra.tokens) || (q.stem || '').split(/\s+/).filter(Boolean);
      var picked = Array.isArray(userAns) ? userAns.slice() : [];
      var targetCount = (q.extra && q.extra.need_count) || 3;

      var wrap = document.createElement('div');
      wrap.className = 'tok-wrap';
      words.forEach(function (w) {
        var sp = document.createElement('button');
        sp.type = 'button';
        var clean = w.replace(/[।,?!;:]/g, '');
        var isSel = picked.indexOf(clean) > -1;
        var cls = 'tok' + (isSel ? ' sel' : '');
        if (locked && Array.isArray(fb.ans)) {
          if (fb.ans.indexOf(clean) > -1) cls = 'tok ok';
          else if (isSel) cls = 'tok bad';
        }
        sp.className = cls;
        sp.disabled = locked;
        sp.textContent = w;
        sp.onclick = function () {
          var ix = picked.indexOf(clean);
          if (ix > -1) picked.splice(ix, 1);
          else if (picked.length < targetCount) picked.push(clean);
          else C.toast('সর্বোচ্চ ' + C.toBn(targetCount) + 'টি শব্দ বাছাই করো');
          S.run.answers[q.id] = picked;
          renderRun();
        };
        wrap.appendChild(sp);
      });
      container.appendChild(wrap);
      if (!locked) {
        var checkBtn = document.createElement('button');
        checkBtn.type = 'button';
        checkBtn.className = 'btn pri sm';
        checkBtn.textContent = 'যাচাই করো (' + C.toBn(picked.length) + '/' + C.toBn(targetCount) + ')';
        checkBtn.onclick = function () { onSelect(picked); };
        container.appendChild(checkBtn);
      }
      return;
    }

    // 5. Error correction in paragraph (fix)
    if (q.kind === 'fix') {
      var errMap = (q.extra && q.extra.choices) || {}; // { 'ভূলশব্দ': ['শুদ্ধ', 'ভুল১'] }
      var curMap = (typeof userAns === 'object' && userAns) ? Object.assign({}, userAns) : {};
      var keys = Object.keys(errMap);

      keys.forEach(function (wrongWord) {
        var row = document.createElement('div');
        row.className = 'card';
        row.style.padding = '10px';
        row.style.marginBottom = '8px';
        row.innerHTML = '<div style="margin-bottom:6px">অশুদ্ধ: <u class="ul">' + C.esc(wrongWord) + '</u> → শুদ্ধ রূপ বাছাই করো:</div><div class="chips"></div>';
        var chips = row.querySelector('.chips');
        (errMap[wrongWord] || []).forEach(function (cand) {
          var ch = document.createElement('button');
          ch.type = 'button';
          ch.className = 'chip ' + (curMap[wrongWord] === cand ? 'on' : '');
          ch.disabled = locked;
          ch.textContent = cand;
          ch.onclick = function () {
            curMap[wrongWord] = cand;
            S.run.answers[q.id] = curMap;
            renderRun();
          };
          chips.appendChild(ch);
        });
        container.appendChild(row);
      });
      if (!locked && keys.length) {
        var cBtn = document.createElement('button');
        cBtn.type = 'button';
        cBtn.className = 'btn pri sm';
        cBtn.textContent = 'যাচাই করো';
        cBtn.onclick = function () { onSelect(curMap); };
        container.appendChild(cBtn);
      }
      return;
    }

    // 6. Self-check Flashcard for জ্ঞান ও অনুধাবন (card)
    if (q.kind === 'card') {
      var revealed = !!(q._revealed || locked);
      if (!revealed) {
        var revBtn = document.createElement('button');
        revBtn.type = 'button';
        revBtn.className = 'btn soft block';
        revBtn.textContent = 'নমুনা উত্তর দেখো 👁';
        revBtn.onclick = function () {
          q._revealed = true;
          renderRun();
        };
        container.appendChild(revBtn);
      } else {
        var ansText = (q.extra && q.extra.model_ans) || (q.opts && q.opts[0]) || 'নমুনা উত্তর';
        var box = document.createElement('div');
        box.className = 'flash-ans';
        box.innerHTML = '<b>নমুনা উত্তর:</b><div style="margin-top:4px">' + C.esc(ansText) + '</div>' +
          (q.book_ref ? '<div class="muted" style="margin-top:6px">📖 ' + C.esc(q.book_ref) + '</div>' : '');
        container.appendChild(box);
        if (!locked) {
          var row = document.createElement('div');
          row.className = 'row stretch';
          row.style.marginTop = '10px';
          row.innerHTML = '<button class="btn pri" id="fc-ok">পারি / ঠিক হয়েছে ✓</button><button class="btn bad" id="fc-bad">ভুল / আবার পড়ব ✗</button>';
          row.querySelector('#fc-ok').onclick = function () { onSelect('self_ok'); };
          row.querySelector('#fc-bad').onclick = function () { onSelect('self_bad'); };
          container.appendChild(row);
        }
      }
    }
  }

  async function submitAnswer(q, val) {
    var r = S.run;
    r.answers[q.id] = val;

    if (r.type === 'practice' && r.immediate) {
      try {
        var st = session();
        var res = await API.call('pr_check', {
          p_question_id: q.id,
          p_user_ans: val,
          p_student_id: st ? st.id : null
        }, { fallbackLocal: true });
        r.feedback[q.id] = res;
      } catch (e) {
        C.toast(e.message || 'যাচাই ব্যর্থ');
      }
    }
    renderRun();
  }

  function confirmFinish() {
    var r = S.run;
    var unans = r.questions.filter(function (q) {
      return r.answers[q.id] === undefined || r.answers[q.id] === '';
    }).length;

    if (unans > 0) {
      var m = C.showModal('জমা দেবে?',
        '<p>এখনো <b>' + C.toBn(unans) + 'টি</b> প্রশ্নের উত্তর বাকি আছে। জমা দিলে এগুলো ভুল হিসেবে গণ্য হবে।</p>',
        '<button class="btn sm" id="cf-no">ফিরে যাই</button><button class="btn acc sm" id="cf-yes">জমা দাও</button>');
      m.querySelector('#cf-no').onclick = C.closeModal;
      m.querySelector('#cf-yes').onclick = function () { C.closeModal(); finishRunSession(false); };
    } else {
      finishRunSession(false);
    }
  }

  async function finishRunSession(timedOut) {
    var r = S.run;
    if (!r || r.finished) return;
    r.finished = true;
    clearInterval(S.timerInt);
    clearInterval(S.autoSaveInt);

    var elapsed = Math.round((Date.now() - r.startedAt) / 1000);
    var st = session();

    try {
      if (r.type === 'live') {
        var sub = await API.call('submit_attempt', {
          p_attempt_id: r.attemptId,
          p_answers: r.answers,
          p_tab_leaves: r.tabLeaves || 0
        }, { fallbackLocal: true });
        var fullRes = await API.call('get_result', { p_attempt_id: r.attemptId }, { fallbackLocal: true });
        r.result = Object.assign({}, sub, fullRes);
      } else {
        var res = await API.call('pr_finish', {
          p_student_id: st ? st.id : null,
          p_chapter_id: r.chapterIdForLog,
          p_mode: r.mode,
          p_duration_sec: elapsed,
          p_answers: r.answers,
          p_q_ids: r.questions.map(function (q) { return q.id; })
        }, { fallbackLocal: true });
        r.result = res;
      }
      if (timedOut) C.toast('সময় শেষ! উত্তর স্বয়ংক্রিয়ভাবে জমা হয়েছে');
      renderRunResult();
    } catch (e) {
      r.finished = false;
      C.toast(e.message || 'জমা দিতে সমস্যা হয়েছে');
    }
  }

  function renderRunResult() {
    var r = S.run;
    var res = r.result;
    if (res.locked) {
      el('app').innerHTML =
        '<div class="card"><h2>জমা সম্পন্ন হয়েছে ✅</h2>' +
        '<p class="muted">' + C.esc(res.message) + '</p>' +
        '<button class="btn pri block" id="res-home">প্রথম পাতায় ফিরে যাও</button></div>';
      el('res-home').onclick = function () { S.run = null; go('#/'); };
      return;
    }

    var total = res.total || r.questions.length;
    var ok = res.correct !== undefined ? res.correct : (res.score || 0);
    var reviews = res.reviews || res.items || [];
    var wrongIds = [];
    var blank = 0, bad = 0;

    reviews.forEach(function (rv) {
      if (!rv.ok) {
        wrongIds.push(rv.id);
        if (rv.user_ans === undefined || rv.user_ans === '') blank++;
        else bad++;
      }
    });

    var pct = total ? Math.round((ok / total) * 100) : 0;
    var praise = pct >= 80 ? 'চমৎকার প্রস্তুতি! চালিয়ে যাও 🌟' : (pct >= 50 ? 'ভালো চেষ্টা! ভুলগুলো একবার দেখে নাও 👍' : 'ভালো করে মূলপাঠ পড়ে আবার চেষ্টা করো 💪');

    var html =
      '<div class="card" style="text-align:center">' +
      '<div class="muted">' + C.esc(r.title) + '</div>' +
      '<div style="font-size:38px;font-weight:800;color:var(--pri);margin:6px 0">' + C.toBn(ok) + ' / ' + C.toBn(total) + '</div>' +
      '<div style="margin-bottom:12px;font-weight:600">' + praise + ' (' + C.toBn(pct) + '%)</div>' +
      '<div class="stat-grid">' +
      '<div class="stat-box"><div class="stat-num" style="color:var(--ok)">' + C.toBn(ok) + '</div><div class="stat-lbl">সঠিক</div></div>' +
      '<div class="stat-box"><div class="stat-num" style="color:var(--bad)">' + C.toBn(bad) + '</div><div class="stat-lbl">ভুল</div></div>' +
      '<div class="stat-box"><div class="stat-num" style="color:var(--warn)">' + C.toBn(blank) + '</div><div class="stat-lbl">ফাঁকা</div></div>' +
      '</div>' +
      '<div class="row stretch">' +
      (wrongIds.length && r.type !== 'live' ? '<button class="btn acc" id="r-retry-w">শুধু ভুলগুলো আবার (' + C.toBn(wrongIds.length) + ')</button>' : '') +
      (r.optsSnapshot ? '<button class="btn pri" id="r-again">নতুন প্রশ্নে আবার</button>' : '') +
      '</div>' +
      '<button class="btn block" id="r-done" style="margin-top:8px">ফিরে যাও</button>' +
      '</div>';

    html += '<div class="h3" style="margin:12px 2px">প্রশ্ন ও ব্যাখ্যা</div>';
    r.questions.forEach(function (q, idx) {
      var rv = reviews.find(function (x) { return x.id === q.id; }) || {};
      html +=
        '<div class="card">' +
        '<div class="row" style="justify-content:space-between;margin-bottom:6px">' +
        '<span class="badge ' + (rv.ok ? 'green' : 'bad') + '">' + (rv.ok ? '✓ সঠিক' : '✗ ভুল') + '</span>' +
        (q.board ? '<span class="badge blue">' + C.esc(q.board) + '</span>' : '') +
        '</div>' +
        '<div style="font-weight:600;margin-bottom:6px">' + C.toBn(idx + 1) + '. ' + C.formatQText(q.q) + '</div>' +
        '<div class="muted">তোমার উত্তর: <b>' + C.esc(C.answerToText(q, rv.user_ans)) + '</b></div>' +
        (!rv.ok ? '<div style="color:var(--ok);margin-top:2px">সঠিক উত্তর: <b>' + C.esc(C.answerToText(q, rv.ans)) + '</b></div>' : '') +
        (rv.exp ? '<div class="exp-box" style="margin-top:8px">' + C.esc(rv.exp) + '</div>' : '') +
        (rv.book_ref ? '<div class="muted" style="margin-top:4px">📖 ' + C.esc(rv.book_ref) + '</div>' : '') +
        '</div>';
    });

    el('app').innerHTML = html;
    el('r-done').onclick = function () { S.run = null; go('#/'); };
    if (el('r-again')) el('r-again').onclick = function () { startPracticeSession(r.optsSnapshot); };
    if (el('r-retry-w')) {
      el('r-retry-w').onclick = function () {
        var wrongQs = r.questions.filter(function (q) { return wrongIds.indexOf(q.id) > -1; });
        wrongQs.forEach(function (q) { delete q._revealed; });
        S.run = {
          type: 'practice', title: r.title + ' (ভুল চর্চা)', mode: 'wrong_retry',
          chapterIdForLog: r.chapterIdForLog, immediate: true,
          questions: wrongQs, idx: 0, answers: {}, feedback: {},
          startedAt: Date.now(), durationSec: 0, remSec: 0, finished: false, result: null
        };
        go('#/run');
      };
    }
  }

  function openReportModal(q) {
    var html =
      '<div class="field"><label>সমস্যার ধরন</label>' +
      '<select class="inp" id="rep-r">' +
      '<option>ভুল উত্তর দেওয়া আছে</option><option>প্রশ্নে বানান বা তথ্যগত ভুল</option><option>ব্যাখ্যা অস্পষ্ট</option><option>অন্যান্য</option>' +
      '</select></div>' +
      '<div class="field"><label>বিস্তারিত (ঐচ্ছিক)</label><textarea class="inp" id="rep-n" rows="3" placeholder="সঠিক তথ্যটি লিখতে পারো…"></textarea></div>';
    var m = C.showModal('ভুল রিপোর্ট করুন', html,
      '<button class="btn sm" id="rep-c">বাতিল</button><button class="btn pri sm" id="rep-s">পাঠান</button>');
    m.querySelector('#rep-c').onclick = C.closeModal;
    m.querySelector('#rep-s').onclick = async function () {
      var st = session();
      await API.call('report_question', {
        p_question_id: q.id,
        p_student_id: st ? st.id : null,
        p_reason: m.querySelector('#rep-r').value,
        p_note: m.querySelector('#rep-n').value
      }, { fallbackLocal: true });
      C.closeModal();
      C.toast('ধন্যবাদ! শিক্ষকের কাছে রিপোর্ট পাঠানো হয়েছে।');
    };
  }

  /* ============================================================
   * LIVE CLASSROOM TEST JOIN (#/test)
   * ============================================================ */
  function renderLiveTestJoin() {
    var st = session();
    el('app').innerHTML =
      '<div class="card">' +
      '<h2 class="h2">🔑 স্যারের টেস্টে অংশ নাও</h2>' +
      '<p class="muted">শিক্ষক ক্লাসরুমে বোর্ডে যে টেস্ট কোড দিয়েছেন সেটি নিচে লিখো।</p>' +
      '<div class="field"><label>টেস্ট কোড</label><input class="inp" id="lt-code" placeholder="যেমন: AB12CD" style="text-transform:uppercase;font-weight:700;letter-spacing:2px" /></div>' +
      (!st ? '<div class="row"><div class="field" style="flex:1"><label>তোমার নাম</label><input class="inp" id="lt-name" placeholder="নাম লিখো" /></div>' +
        '<div class="field" style="width:110px"><label>রোল</label><input class="inp" id="lt-roll" placeholder="রোল" /></div></div>' :
        '<p class="muted">লগইন করা অ্যাকাউন্ট: <b>' + C.esc(st.name) + '</b> (রোল ' + C.toBn(st.roll) + ')</p>') +
      '<button class="btn acc block" id="lt-go">টেস্টে ঢোকো →</button>' +
      '</div>';

    el('lt-go').onclick = async function () {
      var code = el('lt-code').value.trim();
      if (!code) return C.toast('টেস্ট কোড লিখো');
      try {
        var joined = await API.call('join_test', {
          p_code: code,
          p_student_id: st ? st.id : null,
          p_guest_name: el('lt-name') ? el('lt-name').value : '',
          p_guest_roll: el('lt-roll') ? el('lt-roll').value : '',
          p_device_key: API.getDeviceId()
        }, { fallbackLocal: true });

        if (!joined.questions || !joined.questions.length) return C.toast('এই টেস্টে কোনো প্রশ্ন নেই');

        S.run = {
          type: 'live',
          attemptId: joined.attempt_id,
          title: joined.test.title,
          mode: 'live_test',
          immediate: false,
          questions: joined.questions,
          idx: 0,
          answers: joined.answers || {},
          feedback: {},
          tabLeaves: joined.tab_leaves || 0,
          startedAt: Date.now(),
          durationSec: (joined.test.duration_min || 20) * 60,
          remSec: (joined.test.duration_min || 20) * 60,
          finished: false,
          result: null
        };

        // Anti-cheat tab switch tracking
        var onVis = function () {
          if (document.hidden && S.run && S.run.type === 'live' && !S.run.finished) {
            S.run.tabLeaves = (S.run.tabLeaves || 0) + 1;
            C.toast('⚠️ পরীক্ষা চলাকালীন অ্যাপ বদলানো শিক্ষক দেখতে পাবেন!');
          }
        };
        document.addEventListener('visibilitychange', onVis);

        // Auto-save every 20s
        S.autoSaveInt = setInterval(function () {
          if (S.run && S.run.type === 'live' && !S.run.finished) {
            API.call('save_answers', {
              p_attempt_id: S.run.attemptId,
              p_answers: S.run.answers,
              p_tab_leaves: S.run.tabLeaves
            }, { fallbackLocal: true }).catch(function () {});
          }
        }, 20000);

        go('#/run');
      } catch (err) {
        C.toast(err.message || 'টেস্টে ঢোকা যায়নি');
      }
    };
  }

  /* ============================================================
   * MISTAKE NOTEBOOK (#/wb) & PROGRESS (#/progress)
   * ============================================================ */
  async function renderWrongBank() {
    var st = session();
    if (!st) {
      el('app').innerHTML =
        '<div class="card"><h3>📕 ভুলের খাতা</h3><p class="muted">ভুল প্রশ্নের তালিকা সংরক্ষণ করতে আগে লগইন বা অ্যাকাউন্ট খুলতে হবে।</p>' +
        '<div class="row stretch"><button class="btn pri" onclick="location.hash=\'#/login\'">লগইন</button><button class="btn" onclick="location.hash=\'#/register\'">অ্যাকাউন্ট খোলো</button></div></div>';
      return;
    }
    el('app').innerHTML = '<div class="card">লোড হচ্ছে…</div>';
    var sum = await API.call('wb_summary', { p_student_id: st.id }, { fallbackLocal: true });
    var total = sum.reduce(function (a, b) { return a + (b.cnt || 0); }, 0);
    if (!total) {
      el('app').innerHTML = '<div class="card"><h3>📕 ভুলের খাতা খালি! 🎉</h3><p class="muted">এখনো কোনো ভুল প্রশ্ন জমা নেই অথবা তুমি সবগুলো ঠিক করে ফেলেছ।</p></div>';
      return;
    }
    var html =
      '<div class="card"><div class="row" style="justify-content:space-between">' +
      '<div><h2 class="h2" style="margin:0">📕 ভুলের খাতা</h2><div class="muted">মোট ' + C.toBn(total) + 'টি প্রশ্ন ঝালাইয়ের অপেক্ষায়</div></div>' +
      '<button class="btn acc sm" id="wb-all">সবগুলো অনুশীলন →</button></div></div>';

    sum.forEach(function (c) {
      html +=
        '<div class="ch-item" data-cid="' + C.esc(c.chapter_id) + '">' +
        '<div><div class="ch-title">' + C.esc(c.title) + '</div><div class="ch-sub">' + (c.paper === 1 ? '১ম পত্র' : '২য় পত্র') + '</div></div>' +
        '<span class="badge bad">' + C.toBn(c.cnt) + 'টি ভুল →</span></div>';
    });
    el('app').innerHTML = html;
    el('wb-all').onclick = function () {
      startPracticeSession({ title: 'ভুলের খাতা (সকল)', wbOnly: true, limit: 30, immediate: true, mode: 'wb' });
    };
    el('app').querySelectorAll('.ch-item').forEach(function (row) {
      row.onclick = function () {
        var cid = row.getAttribute('data-cid');
        startPracticeSession({ title: 'ভুলের খাতা', wbOnly: true, wbChapter: cid, limit: 30, immediate: true, mode: 'wb' });
      };
    });
  }

  async function renderProgress() {
    var st = session();
    if (!st) {
      el('app').innerHTML =
        '<div class="card"><h3>📈 আমার অগ্রগতি</h3><p class="muted">অগ্রগতির গ্রাফ ও পরিসংখ্যান দেখতে আগে লগইন করো।</p>' +
        '<button class="btn pri block" onclick="location.hash=\'#/login\'">লগইন করো</button></div>';
      return;
    }
    el('app').innerHTML = '<div class="card">লোড হচ্ছে…</div>';
    var pr = await API.call('st_progress', { p_student_id: st.id }, { fallbackLocal: true });
    var stt = pr.stats || {};
    var acc = stt.total_q ? Math.round((stt.correct_q / stt.total_q) * 100) : 0;

    var html =
      '<div class="card"><h2 class="h2">📈 তোমার অগ্রগতি</h2>' +
      '<div class="stat-grid">' +
      '<div class="stat-box"><div class="stat-num">' + C.toBn(stt.sessions || 0) + '</div><div class="stat-lbl">মোট সেশন</div></div>' +
      '<div class="stat-box"><div class="stat-num">' + C.toBn(acc) + '%</div><div class="stat-lbl">সঠিকতার হার</div></div>' +
      '<div class="stat-box"><div class="stat-num">' + C.toBn(Math.round((stt.total_sec || 0) / 60)) + ' মি.</div><div class="stat-lbl">অনুশীলন সময়</div></div>' +
      '</div></div>';

    if (pr.chapters && pr.chapters.length) {
      html += '<div class="card"><h3 class="h3">অধ্যায়ভিত্তিক সাফল্য</h3>';
      pr.chapters.forEach(function (c) {
        var p = c.total_q ? Math.round((c.correct_q / c.total_q) * 100) : 0;
        html +=
          '<div style="margin:10px 0"><div class="row" style="justify-content:space-between;font-size:14.5px">' +
          '<b>' + C.esc(c.title) + '</b><span>' + C.toBn(c.correct_q) + '/' + C.toBn(c.total_q) + ' (' + C.toBn(p) + '%)</span></div>' +
          '<div style="height:8px;background:#ece9e0;border-radius:99px;overflow:hidden;margin-top:4px">' +
          '<div style="height:100%;width:' + p + '%;background:var(--pri)"></div></div></div>';
      });
      html += '</div>';
    }
    el('app').innerHTML = html;
  }

  /* ============================================================
   * STUDENT LOGIN & REGISTRATION
   * ============================================================ */
  function renderLogin() {
    el('app').innerHTML =
      '<div class="card"><h2 class="h2">শিক্ষার্থী লগইন</h2>' +
      '<div class="row"><div class="field" style="flex:1"><label>শ্রেণি</label><select class="inp" id="lg-cls"><option>একাদশ</option><option>দ্বাদশ</option></select></div>' +
      '<div class="field" style="flex:1"><label>বিভাগ</label><select class="inp" id="lg-dept"><option>বিজ্ঞান</option><option>মানবিক</option><option>ব্যবসায় শিক্ষা</option></select></div></div>' +
      '<div class="field"><label>রোল নম্বর</label><input class="inp" id="lg-roll" placeholder="যেমন: ১০১" /></div>' +
      '<div class="field"><label>৪ সংখ্যার পিন</label><input class="inp" type="password" id="lg-pin" placeholder="••••" /></div>' +
      '<button class="btn pri block" id="lg-go">লগইন</button>' +
      '<div style="text-align:center;margin-top:12px"><a href="#/register">নতুন অ্যাকাউন্ট খুলতে চাও?</a></div></div>';

    el('lg-go').onclick = async function () {
      try {
        var user = await API.call('st_login', {
          p_cls: el('lg-cls').value, p_dept: el('lg-dept').value,
          p_roll: el('lg-roll').value, p_pin: el('lg-pin').value
        }, { fallbackLocal: true });
        API.setStudentSession(user);
        updateHeader();
        C.toast('স্বাগতম, ' + user.name);
        go('#/');
      } catch (e) { C.toast(e.message); }
    };
  }

  function renderRegister() {
    el('app').innerHTML =
      '<div class="card"><h2 class="h2">নতুন অ্যাকাউন্ট খোলো</h2>' +
      '<div class="row"><div class="field" style="flex:1"><label>শ্রেণি</label><select class="inp" id="rg-cls"><option>একাদশ</option><option>দ্বাদশ</option></select></div>' +
      '<div class="field" style="flex:1"><label>বিভাগ</label><select class="inp" id="rg-dept"><option>বিজ্ঞান</option><option>মানবিক</option><option>ব্যবসায় শিক্ষা</option></select></div></div>' +
      '<div class="field"><label>তোমার নাম</label><input class="inp" id="rg-name" placeholder="পূর্ণ নাম লিখো" /></div>' +
      '<div class="row"><div class="field" style="flex:1"><label>রোল নম্বর</label><input class="inp" id="rg-roll" placeholder="যেমন: ১০১" /></div>' +
      '<div class="field" style="flex:1"><label>৪+ সংখ্যার পিন</label><input class="inp" type="password" id="rg-pin" placeholder="মনে রাখার মতো পিন" /></div></div>' +
      '<div class="field"><label>জন্মতারিখ (ঐচ্ছিক)</label><input class="inp" type="date" id="rg-dob" /></div>' +
      '<label class="row" style="margin-bottom:12px;cursor:pointer"><input type="checkbox" id="rg-ok" /> <span class="muted">আমার অনুশীলন ও ভুলের তথ্য এই অ্যাপে সংরক্ষিত থাকবে — বুঝেছি</span></label>' +
      '<button class="btn pri block" id="rg-go">অ্যাকাউন্ট তৈরি করো</button>' +
      '<div style="text-align:center;margin-top:12px"><a href="#/login">আগেই অ্যাকাউন্ট আছে? লগইন করো</a></div></div>';

    el('rg-go').onclick = async function () {
      if (!el('rg-ok').checked) return C.toast('অনুগ্রহ করে সম্মতি বক্সে টিক দাও');
      if (!el('rg-name').value.trim() || !el('rg-roll').value.trim()) return C.toast('নাম ও রোল অবশ্যই দাও');
      try {
        var user = await API.call('st_register', {
          p_cls: el('rg-cls').value, p_dept: el('rg-dept').value,
          p_roll: el('rg-roll').value, p_name: el('rg-name').value,
          p_dob: el('rg-dob').value, p_pin: el('rg-pin').value
        }, { fallbackLocal: true });
        API.setStudentSession(user);
        updateHeader();
        C.toast('অ্যাকাউন্ট তৈরি হয়েছে!');
        go('#/');
      } catch (e) { C.toast(e.message); }
    };
  }

  /* ============================================================
   * INIT
   * ============================================================ */
  el('btn-home').onclick = function () { S.run = null; go('#/'); };
  document.querySelectorAll('#bnav button').forEach(function (b) {
    b.onclick = function () { S.run = null; go(b.getAttribute('data-route')); };
  });
  window.addEventListener('hashchange', route);
  boot();
})();
