/* বাংলা চর্চা — শিক্ষক প্যানেল · admin-core.js
   মূল: ধ্রুবক, সাধারণ সহায়ক, লগইন
   ক্রম: admin-core.js → admin-today.js → admin-newtest.js → admin-test.js → admin-bank.js → admin-students.js → admin-settings.js (admin.html-এ এই ক্রমেই লোড হয়) */
'use strict';
const {CLASSES,GROUPS,LEVELS,store,toBn,toEn,esc,sentence,plain,cfg,auth,toast,confirmBox,fmtDateTime,serverNow,fmtClock}=SS;
const $v=document.getElementById('view');
const $=id=>document.getElementById(id);
let refreshT=null, tickT=null, CH=null;
const IDM={anonymous:'বেনামি (শুধু কোড)',either:'নাম বা রোল — যেকোনো একটি',both:'নাম ও রোল — দুটোই'};
const STAT={ready:'প্রস্তুত (চালু হয়নি)',running:'চলছে',closed:'বন্ধ'};
const PARTS={gadya:'গদ্য',kobita:'কবিতা',upanyas:'উপন্যাস',natok:'নাটক',byakoron:'ব্যাকরণ'};
const EXAMS=[['half','অর্ধবার্ষিক'],['annual','বার্ষিক'],['test','নির্বাচনি']];
const EXN={half:'অর্ধবার্ষিক',annual:'বার্ষিক',test:'নির্বাচনি'};
const EXO={half:0,annual:1,test:2};
const STYLES={general:'সাধারণ',multi:'বহুপদী সমাপ্তিসূচক',stim:'উদ্দীপকভিত্তিক',gyan:'জ্ঞানমূলক',onudhabon:'অনুধাবন',apply:'প্রয়োগ'};
const KINDS={mcq:'বহুনির্বাচনি',identify:'নিম্নরেখ শব্দের শ্রেণি',two:'দুই ধাপে নির্ণয়',pick:'অনুচ্ছেদ থেকে চিহ্নিত করা',fix:'অপপ্রয়োগ শুদ্ধকরণ',card:'লিখে অনুশীলন'};
const TYPE_ORDER=['mcq:general','mcq:multi','mcq:stim','mcq:gyan','mcq:onudhabon','mcq:apply','identify:general','two:apply','two:general','pick:apply','pick:general','fix:apply','fix:general','card:general'];
const typeLabel=k=>{ const [kind,style]=k.split(':'); return kind==='mcq'?(style==='general'?'সাধারণ বহুনির্বাচনি':STYLES[style]||style):(KINDS[kind]||kind); };
const typeSort=(a,b)=>{ const x=TYPE_ORDER.indexOf(a), y=TYPE_ORDER.indexOf(b); return (x<0?99:x)-(y<0?99:y); };
const A=(fn,args)=>auth.rpc(fn,args||{});
const errMsg=e=>{ if(!e) return 'সমস্যা হয়েছে'; if(e.code==='signed_out') return 'আবার লগইন করুন।'; if(e.code==='network') return 'ইন্টারনেট সংযোগ নেই।';
  const m=String(e.message||e);
  const map={not_admin:'আপনি অ্যাডমিন নন।',no_questions:'এই বাছাইয়ে প্রশ্ন পাওয়া যায়নি।',answer_not_in_options:'সঠিক উত্তরটি বিকল্পগুলোর মধ্যে নেই।',need_options:'বিকল্পগুলো দিন।',need_marker:'বাক্যে [[ ]] দিয়ে নিম্নরেখ অংশ দেখান।',need_tokens:'অনুচ্ছেদ লিখুন।',need_targets:'অন্তত একটি সঠিক শব্দ চিহ্নিত করুন।',need_errors:'অন্তত একটি ভুল অংশ চিহ্নিত করুন।',bad_error_options:'প্রতিটি ভুল অংশের শুদ্ধ রূপ ও বিকল্প দিন।',need_model:'নমুনা উত্তর লিখুন।',missing_text:'প্রশ্ন লিখুন।',bad_chapter:'অধ্যায় বাছাই করুন।',batch_in_use:'এই ব্যাচ এখনো একাদশ বা দ্বাদশে আছে — মোছা যাবে না।',bad_map:'ব্যাচের সাল ঠিক নয়।',bad_pin:'পিন হবে ৪ অঙ্কের।'};
  for(const k in map) if(m.includes(k)) return map[k];
  return 'সমস্যা: '+m; };
function clearTimers(){ clearInterval(refreshT); clearInterval(tickT); refreshT=tickT=null; }
const chipsHTML=(id,list,val,multi)=>`<div class="chips" id="${id}" data-multi="${multi?1:''}">${list.map(([v,t])=>`<button class="chip ${(multi?val.includes(v):val===v)?'on':''}" data-v="${esc(v)}">${esc(t)}</button>`).join('')}</div>`;
function chipBind(id,cb){ const el=$(id); if(!el) return; el.onclick=e=>{ const b=e.target.closest('.chip'); if(!b) return; if(el.dataset.multi){ b.classList.toggle('on'); } else { el.querySelectorAll('.chip').forEach(c=>c.classList.remove('on')); b.classList.add('on'); } cb&&cb(b.dataset.v); }; }
const chipV=id=>{ const el=$(id); const on=[...el.querySelectorAll('.chip.on')].map(b=>b.dataset.v); return el.dataset.multi?on:(on[0]||null); };
const studentUrl=()=>location.href.replace(/admin\.html.*$/,'').replace(/#.*$/,'').replace(/\/?$/,'/');
const loading=()=>{ $v.innerHTML='<div style="text-align:center;padding:40px"><span class="spin"></span></div>'; };
function fail(e){ if(e&&e.code==='signed_out'){ viewLogin(); return; } $v.innerHTML=`<div class="card"><p>${esc(errMsg(e))}</p><button class="btn" id="rt">আবার চেষ্টা</button></div>`; $('rt').onclick=route; }
function copy(t){ (navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(()=>toast('কপি হয়েছে','ok')).catch(()=>{ const ta=document.createElement('textarea'); ta.value=t; document.body.appendChild(ta); ta.select(); try{document.execCommand('copy'); toast('কপি হয়েছে','ok');}catch(e){} ta.remove(); }); }
const avg=a=>a.length?Math.round(a.reduce((s,x)=>s+(+x||0),0)/a.length*10)/10:0;
const mins=s=>toBn(Math.round((s||0)/60));
const pctCls=p=>p<50?'lo':p<75?'md':'';
function ago(iso){ if(!iso) return '—'; const s=Math.max(0,(serverNow()-Date.parse(iso))/1000);
  return s<60?'এইমাত্র':s<3600?toBn(Math.floor(s/60))+' মিনিট আগে':s<86400?toBn(Math.floor(s/3600))+' ঘণ্টা আগে':toBn(Math.floor(s/86400))+' দিন আগে'; }
const bnDigitsToEn=s=>String(s).replace(/[০-৯]/g,d=>'০১২৩৪৫৬৭৮৯'.indexOf(d));
async function chapters(force){ if(!CH||force) CH=await A('admin_chapters'); return CH; }
const chName=id=>{ const c=CH&&CH.find(x=>x.id===id); return c?c.name:id; };
function chapterSelect(id,val,withAll){
  let h=`<select class="in" id="${id}">${withAll?'<option value="">সব অধ্যায়</option>':''}`;
  [1,2].forEach(p=>{ h+=`<optgroup label="বাংলা ${p===1?'প্রথম':'দ্বিতীয়'} পত্র">`+CH.filter(c=>c.paper===p).map(c=>`<option value="${c.id}" ${val===c.id?'selected':''}>${esc(c.name)} (${toBn(c.approved)}${c.draft?' + খসড়া '+toBn(c.draft):''})</option>`).join('')+'</optgroup>'; });
  return h+'</select>';
}

// ───────── লগইন ─────────
async function boot(){
  if(!cfg().ok){ $v.innerHTML='<div class="card"><h2>সংযোগ-তথ্য নেই</h2><p>config.js ফাইলে Supabase-এর ঠিকানা ও কী বসানো হয়নি।</p></div>'; return; }
  if(!auth.session()) return viewLogin();
  try{
    let w=await A('admin_whoami');
    if(!w.is_admin&&w.claimable){ w=await A('admin_claim'); toast('আপনি এই অ্যাপের অ্যাডমিন হলেন।','ok'); }
    if(!w.is_admin){ $v.innerHTML='<div class="card login"><h2>অনুমতি নেই</h2><p>এই অ্যাকাউন্টটি অ্যাডমিন নয়।</p><button class="btn" id="lo2">অন্য অ্যাকাউন্টে ঢুকুন</button></div>'; $('lo2').onclick=async()=>{ await auth.signOut(); boot(); }; return; }
    $('who').textContent=(auth.session()||{}).email||'';
    $('tabs').style.display=''; $('logout').style.display='';
    window.addEventListener('hashchange',route); route(); badges();
  }catch(e){ if(e.code==='signed_out') return viewLogin(); $v.innerHTML=`<div class="card"><p>${esc(errMsg(e))}</p><button class="btn" onclick="location.reload()">আবার চেষ্টা</button></div>`; }
}
async function badges(){ try{ const ov=await A('admin_overview'); const b=$('tb-bank'); const n=(ov.drafts||0)+(ov.reports||0); b.hidden=!n; b.textContent=toBn(n); }catch(e){} }
function viewLogin(){
  $('tabs').style.display='none'; $('logout').style.display='none';
  $v.innerHTML=`<div class="card login"><h2 style="margin-top:0">লগইন</h2>
  <label class="f" for="em">ইমেইল</label><input class="in" id="em" type="email" autocomplete="username">
  <label class="f" for="pw">পাসওয়ার্ড</label><input class="in" id="pw" type="password" autocomplete="current-password">
  <button class="btn primary" id="lg" style="width:100%;margin-top:16px">ঢুকুন</button><div id="le" style="margin-top:10px"></div></div>`;
  const go=async()=>{ const le=$('le'); le.innerHTML='<span class="spin"></span>';
    try{ await auth.signIn($('em').value.trim(),$('pw').value); boot(); }
    catch(e){ le.innerHTML=`<div class="note">${e.status===400?'ইমেইল বা পাসওয়ার্ড ভুল।':esc(errMsg(e))}</div>`; } };
  $('lg').onclick=go; $('pw').addEventListener('keydown',e=>{ if(e.key==='Enter') go(); });
}
$('logout').onclick=async()=>{ await auth.signOut(); location.hash=''; location.reload(); };

function route(){
  clearTimers();
  const p=(location.hash||'#/live').slice(2).split('/');
  const tab={new:'tests',test:'tests',import:'bank',learnset:'bank',reports:'bank',student:'students',roster:'students',practice:'settings'}[p[0]]||p[0]||'live';
  document.querySelectorAll('#tabs a').forEach(a=>a.classList.toggle('on',a.dataset.t===tab));
  window.scrollTo(0,0);
  switch(p[0]){
    case 'tests': return viewTests();
    case 'new': return viewNewTest();
    case 'test': return viewTest(+p[1]);
    case 'bank': return p[1]?viewQEdit(p[1]):viewBank();
    case 'import': return viewImport();
    case 'learnset': return viewLearnSet();
    case 'reports': return viewReports();
    case 'students': return viewStudents();
    case 'student': return viewStudent(+p[1]);
    case 'roster': return viewRoster();
    case 'practice': return viewPractice();
    case 'syllabus': return viewSyllabus();
    case 'mine': return viewMine();
    case 'settings': return viewSettings();
    default: return viewLive();
  }
}
