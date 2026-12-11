/**
 * বাংলা চর্চা — কনফিগারেশন ফাইল (GitHub Pages + Supabase)
 * আপনার Supabase প্রজেক্ট তৈরি করার পর নিচের SUPABASE_URL এবং SUPABASE_ANON_KEY বসান।
 * অথবা admin.html -> সেটিংস থেকেও সাময়িকভাবে কানেক্ট ও টেস্ট করতে পারবেন।
 */
window.APP_CONFIG = (function () {
  var DEFAULTS = {
    APP_NAME: 'বাংলা চর্চা',
    COLLEGE_NAME: 'এইচএসসি ২০২৭–২০২৮ সিলেবাস (বাংলা ১ম ও ২য় পত্র)',
    TEACHER_NAME: 'শিক্ষক',
    SUPABASE_URL: 'https://mysoftcnolhksrvlpyvd.supabase.co',
    SUPABASE_ANON_KEY: 'sb_publishable_NXmb2N1FpoOWA7Knbez3sg_5d5itgWl'
  };

  try {
    var saved = JSON.parse(localStorage.getItem('bc_supa_cfg') || '{}');
    return {
      APP_NAME: saved.APP_NAME || DEFAULTS.APP_NAME,
      COLLEGE_NAME: saved.COLLEGE_NAME || DEFAULTS.COLLEGE_NAME,
      TEACHER_NAME: saved.TEACHER_NAME || DEFAULTS.TEACHER_NAME,
      SUPABASE_URL: (saved.SUPABASE_URL || DEFAULTS.SUPABASE_URL || '').replace(/\/+$/, ''),
      SUPABASE_ANON_KEY: (saved.SUPABASE_ANON_KEY || DEFAULTS.SUPABASE_ANON_KEY || '').trim()
    };
  } catch (e) {
    return DEFAULTS;
  }
})();
