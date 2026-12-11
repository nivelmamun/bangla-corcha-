/**
 * বাংলা চর্চা — শেয়ার্ড হেল্পার ফাংশন (Student App ও Admin Panel উভয়ের জন্য)
 */
window.BC_COMMON = (function () {
  var BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  var OPT_LETTERS = ['ক', 'খ', 'গ', 'ঘ', 'ঙ', 'চ'];
  var WORD_CLASSES = [
    'বিশেষ্য', 'সর্বনাম', 'বিশেষণ', 'ক্রিয়া',
    'ক্রিয়াবিশেষণ', 'যোজক', 'অনুসর্গ', 'আবেগ শব্দ'
  ];

  function toBn(val) {
    return String(val === undefined || val === null ? '' : val)
      .replace(/\d/g, function (d) { return BN_DIGITS[Number(d)]; });
  }

  function esc(str) {
    return String(str === undefined || str === null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // Converts [[word]] markers into <u class="ul">word</u>
  function formatQText(str) {
    return esc(str).replace(/\[\[(.+?)\]\]/g, '<u class="ul">$1</u>');
  }

  function formatSec(sec) {
    sec = Math.max(0, Math.floor(sec || 0));
    var m = Math.floor(sec / 60);
    var s = sec % 60;
    return toBn(String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0'));
  }

  function formatMinutes(sec) {
    var m = Math.round((sec || 0) / 60);
    return toBn(m) + ' মিনিট';
  }

  function toast(msg) {
    var old = document.getElementById('bc-toast');
    if (old) old.remove();
    var el = document.createElement('div');
    el.id = 'bc-toast';
    el.className = 'toast';
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.remove(); }, 2800);
  }

  function showModal(title, bodyHtml, actionsHtml) {
    closeModal();
    var bg = document.createElement('div');
    bg.id = 'bc-modal';
    bg.className = 'modal-bg';
    bg.innerHTML =
      '<div class="modal-card">' +
      '<div class="row" style="justify-content:space-between;margin-bottom:10px">' +
      '<h3 class="h3" style="margin:0">' + esc(title) + '</h3>' +
      '<button class="btn sm" id="bc-modal-x" type="button">✕</button>' +
      '</div>' +
      '<div>' + bodyHtml + '</div>' +
      (actionsHtml ? '<div class="row" style="justify-content:flex-end;margin-top:14px">' + actionsHtml + '</div>' : '') +
      '</div>';
    document.body.appendChild(bg);
    bg.querySelector('#bc-modal-x').onclick = closeModal;
    bg.addEventListener('click', function (e) { if (e.target === bg) closeModal(); });
    return bg;
  }

  function closeModal() {
    var old = document.getElementById('bc-modal');
    if (old) old.remove();
  }

  function examLabel(tier) {
    if (tier === 'half') return 'অর্ধবার্ষিক';
    if (tier === 'annual') return 'বার্ষিক';
    if (tier === 'test') return 'নির্বাচনি';
    return tier || '';
  }

  function kindLabel(kind) {
    var m = {
      mcq: 'বহুনির্বাচনি (MCQ)',
      identify: 'নিম্নরেখ শব্দের শ্রেণি',
      two: 'দুই ধাপে নির্ণয়',
      pick: 'অনুচ্ছেদ থেকে বাছাই',
      fix: 'অপপ্রয়োগ শুদ্ধকরণ',
      card: 'লিখে অনুশীলন (জ্ঞান/অনুধাবন)'
    };
    return m[kind] || kind;
  }

  function answerToText(q, a) {
    if (a === undefined || a === null || a === '') return 'উত্তর দেওয়া হয়নি';
    if (q.kind === 'mcq') {
      var idx = Number(a);
      var txt = (q.opts && q.opts[idx]) ? q.opts[idx] : '';
      return (OPT_LETTERS[idx] || '') + ') ' + txt;
    }
    if (q.kind === 'two' && typeof a === 'object') {
      return (a.step1 || '') + ' → ' + (a.step2 || '');
    }
    if (q.kind === 'pick' && Array.isArray(a)) {
      return a.join(', ');
    }
    if (q.kind === 'fix' && typeof a === 'object') {
      return Object.keys(a).map(function (k) { return k + ' → ' + a[k]; }).join('; ');
    }
    if (q.kind === 'card') {
      return q.extra && q.extra.model_ans ? q.extra.model_ans : String(a);
    }
    return String(a);
  }

  function allowedTiers(targetTier, scope) {
    if (scope === 'new') return [targetTier];
    if (targetTier === 'half') return ['half'];
    if (targetTier === 'annual') return ['half', 'annual'];
    return ['half', 'annual', 'test'];
  }

  return {
    BN_DIGITS: BN_DIGITS,
    OPT_LETTERS: OPT_LETTERS,
    WORD_CLASSES: WORD_CLASSES,
    toBn: toBn,
    esc: esc,
    formatQText: formatQText,
    formatSec: formatSec,
    formatMinutes: formatMinutes,
    toast: toast,
    showModal: showModal,
    closeModal: closeModal,
    examLabel: examLabel,
    kindLabel: kindLabel,
    answerToText: answerToText,
    allowedTiers: allowedTiers
  };
})();
