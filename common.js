/* শব্দশ্রেণি অ্যাপ — শিক্ষার্থী ও অ্যাডমিন দুই পাতার সাধারণ কোড */
(function () {
  'use strict';
  const CLASSES = ['বিশেষ্য', 'সর্বনাম', 'বিশেষণ', 'ক্রিয়া', 'ক্রিয়াবিশেষণ', 'অনুসর্গ', 'যোজক', 'আবেগ'];
  const GROUPS = ['বিজ্ঞান', 'মানবিক', 'ব্যবসায় শিক্ষা'];
  const LEVELS = ['একাদশ', 'দ্বাদশ'];

  // ── নিরাপদ লোকাল স্টোরেজ ──
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } }
  };

  function deviceId() {
    let d = store.get('ss_device', null);
    if (!d || typeof d !== 'string' || d.length < 8) {
      const a = new Uint8Array(12);
      (window.crypto || window.msCrypto).getRandomValues(a);
      d = 'd-' + Array.from(a, b => b.toString(16).padStart(2, '0')).join('');
      store.set('ss_device', d);
    }
    return d;
  }

  // ── বাংলা সংখ্যা ──
  const BN = '০১২৩৪৫৬৭৮৯';
  const toBn = v => String(v == null ? '' : v).replace(/[0-9]/g, d => BN[d]);
  const toEn = v => String(v == null ? '' : v).replace(/[০-৯]/g, d => BN.indexOf(d));

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  // [[শব্দ]] → নিম্নরেখ
  function sentence(s) {
    return esc(s).replace(/\[\[(.+?)\]\]/g, '<u class="ul">$1</u>');
  }
  function plain(s) { return String(s == null ? '' : s).replace(/\[\[(.+?)\]\]/g, '$1'); }

  // ── সার্ভারের ঘড়ির সঙ্গে মিল ──
  let clockOffset = 0, bestRtt = Infinity;
  function syncClock(serverIso, t0, t1) {
    const s = Date.parse(serverIso); if (isNaN(s)) return;
    const rtt = t1 - t0;
    if (rtt <= bestRtt * 1.5 || rtt < 400) {
      clockOffset = s - (t0 + t1) / 2;
      bestRtt = Math.min(bestRtt, rtt);
    }
  }
  const serverNow = () => Date.now() + clockOffset;

  // ── কনফিগ ──
  function cfg() {
    const c = window.APP_CONFIG || {};
    const url = String(c.SUPABASE_URL || '').trim().replace(/\/+$/, '');
    const key = String(c.SUPABASE_KEY || '').trim();
    return { url, key, ok: (/^https:\/\//.test(url) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(url)) && key.length > 20 };
  }

  // ── ডেটাবেস ফাংশন ডাকা ──
  async function rpc(fn, args, opts) {
    opts = opts || {};
    const c = cfg();
    if (!c.ok) { const e = new Error('config'); e.code = 'config'; throw e; }
    const headers = { 'Content-Type': 'application/json', 'apikey': c.key };
    const bearer = opts.token || (c.key.startsWith('sb_') ? null : c.key);
    if (bearer) headers['Authorization'] = 'Bearer ' + bearer;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), opts.timeout || 20000);
    const t0 = Date.now();
    let res, text;
    try {
      res = await fetch(c.url + '/rest/v1/rpc/' + fn, { method: 'POST', headers, body: JSON.stringify(args || {}), signal: ctrl.signal, cache: 'no-store' });
      text = await res.text();
    } catch (e) {
      const err = new Error('network'); err.code = 'network'; throw err;
    } finally { clearTimeout(timer); }
    const t1 = Date.now();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch (e) { data = null; }
    if (!res.ok) {
      const err = new Error((data && (data.message || data.error_description || data.msg)) || ('HTTP ' + res.status));
      err.code = res.status >= 500 || res.status === 429 ? 'server' : 'http';
      err.status = res.status; err.data = data;
      throw err;
    }
    if (data && typeof data === 'object' && data.now) syncClock(data.now, t0, t1);
    return data;
  }

  // নেটওয়ার্ক/সার্ভার ত্রুটিতে আবার চেষ্টা (অপেক্ষা ক্রমশ বাড়ে, এলোমেলো বিরতি)
  async function rpcRetry(fn, args, opts) {
    opts = opts || {};
    const tries = opts.tries || 5;
    let last;
    for (let i = 0; i < tries; i++) {
      try { return await rpc(fn, args, opts); } catch (e) {
        last = e;
        if (e.code !== 'network' && e.code !== 'server') throw e;
        const wait = Math.min(8000, 600 * Math.pow(2, i)) * (0.5 + Math.random());
        await new Promise(r => setTimeout(r, wait));
      }
    }
    throw last;
  }

  // ── অ্যাডমিন লগইন (Supabase Auth) ──
  const auth = {
    session() { return store.get('ss_admin_session', null); },
    async signIn(email, password) {
      const c = cfg();
      const res = await fetch(c.url + '/auth/v1/token?grant_type=password', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'apikey': c.key },
        body: JSON.stringify({ email, password })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { const e = new Error(data.error_description || data.msg || data.message || 'login'); e.status = res.status; throw e; }
      auth._save(data);
      return data;
    },
    _save(d) {
      store.set('ss_admin_session', {
        access_token: d.access_token, refresh_token: d.refresh_token,
        expires_at: Date.now() + (Number(d.expires_in) || 3600) * 1000,
        email: (d.user && d.user.email) || ''
      });
    },
    async token() {
      const s = auth.session();
      if (!s) return null;
      if (s.expires_at - Date.now() > 90 * 1000) return s.access_token;
      const c = cfg();
      try {
        const res = await fetch(c.url + '/auth/v1/token?grant_type=refresh_token', {
          method: 'POST', headers: { 'Content-Type': 'application/json', 'apikey': c.key },
          body: JSON.stringify({ refresh_token: s.refresh_token })
        });
        const data = await res.json();
        if (!res.ok) throw new Error('refresh');
        auth._save(data);
        return data.access_token;
      } catch (e) {
        if (s.expires_at > Date.now()) return s.access_token;
        store.del('ss_admin_session');
        return null;
      }
    },
    async signOut() {
      const s = auth.session(); const c = cfg();
      store.del('ss_admin_session');
      if (s) { try { await fetch(c.url + '/auth/v1/logout', { method: 'POST', headers: { 'apikey': c.key, 'Authorization': 'Bearer ' + s.access_token } }); } catch (e) { /* ignore */ } }
    },
    async rpc(fn, args) {
      const t = await auth.token();
      if (!t) { const e = new Error('signed_out'); e.code = 'signed_out'; throw e; }
      return rpcRetry(fn, args, { token: t, tries: 3 });
    }
  };

  // ── ছোট UI সহায়ক ──
  function toast(msg, kind) {
    let box = document.getElementById('toasts');
    if (!box) { box = document.createElement('div'); box.id = 'toasts'; document.body.appendChild(box); }
    const t = document.createElement('div');
    t.className = 'toast ' + (kind || '');
    t.textContent = msg;
    box.appendChild(t);
    setTimeout(() => t.classList.add('show'), 10);
    setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, kind === 'err' ? 5000 : 3000);
  }

  // নিশ্চিতকরণ বাক্স (ব্রাউজারের confirm-এর বদলে)
  function confirmBox(title, body, okText, cancelText, danger) {
    return new Promise(resolve => {
      const wrap = document.createElement('div');
      wrap.className = 'modal-wrap';
      wrap.innerHTML = '<div class="modal" role="dialog" aria-modal="true"><h3></h3><p></p><div class="modal-actions">' +
        '<button class="btn ghost" data-v="0"></button><button class="btn ' + (danger ? 'danger' : 'primary') + '" data-v="1"></button></div></div>';
      wrap.querySelector('h3').textContent = title;
      wrap.querySelector('p').textContent = body || '';
      wrap.querySelector('[data-v="0"]').textContent = cancelText || 'না';
      wrap.querySelector('[data-v="1"]').textContent = okText || 'হ্যাঁ';
      wrap.addEventListener('click', e => {
        const b = e.target.closest('button[data-v]');
        if (b || e.target === wrap) { wrap.remove(); resolve(!!(b && b.dataset.v === '1')); }
      });
      document.body.appendChild(wrap);
      wrap.querySelector('[data-v="1"]').focus();
    });
  }

  function fmtClock(ms) {
    ms = Math.max(0, ms);
    const s = Math.ceil(ms / 1000), m = Math.floor(s / 60), r = s % 60;
    return toBn(String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0'));
  }
  function fmtDateTime(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d)) return '';
    const p = n => String(n).padStart(2, '0');
    let h = d.getHours(); const ap = h < 12 ? 'AM' : 'PM'; h = h % 12 || 12;
    return toBn(p(d.getDate()) + '/' + p(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + h + ':' + p(d.getMinutes())) + ' ' + ap;
  }

  window.SS = { CLASSES, GROUPS, LEVELS, store, deviceId, toBn, toEn, esc, sentence, plain, rpc, rpcRetry, serverNow, cfg, auth, toast, confirmBox, fmtClock, fmtDateTime };
})();
