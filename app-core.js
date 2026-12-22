/* বাংলা চর্চা — শিক্ষার্থীর অ্যাপ · app-core.js
   মূল: ধ্রুবক, সেশন, সিলেবাস, রাউটিং
   ক্রম: app-core → app-game → app-home → app-run → app-me → app-test → app-main (index.html-এ এই ক্রমেই লোড হয়) */
'use strict';
const {CLASSES,GROUPS,LEVELS,store,deviceId,toBn,toEn,esc,sentence,rpc,rpcRetry,serverNow,cfg,toast,confirmBox,fmtClock,fmtDateTime}=SS;
const $view=document.getElementById('view');
const DEV=deviceId();
const PARTS={gadya:'গদ্য',kobita:'কবিতা',upanyas:'উপন্যাস',natok:'নাটক',byakoron:'ব্যাকরণ'};
const EXAMS=[['half','অর্ধবার্ষিক'],['annual','বার্ষিক'],['test','নির্বাচনি']];
const EXN={half:'অর্ধবার্ষিক',annual:'বার্ষিক',test:'নির্বাচনি'};
const EXO={half:0,annual:1,test:2};
const STYLES={general:'সাধারণ বহুনির্বাচনি',multi:'বহুপদী সমাপ্তিসূচক',stim:'উদ্দীপকভিত্তিক',gyan:'জ্ঞানমূলক',onudhabon:'অনুধাবন',apply:'প্রয়োগ'};
const KINDS={mcq:'বহুনির্বাচনি',identify:'নিম্নরেখ শব্দের শ্রেণি',two:'দুই ধাপে নির্ণয়',pick:'অনুচ্ছেদ থেকে চিহ্নিত করা',fix:'অপপ্রয়োগ শুদ্ধকরণ',card:'লিখে অনুশীলন'};
const TYPE_ORDER=['mcq:general','mcq:multi','mcq:stim','mcq:gyan','mcq:onudhabon','mcq:apply','identify:general','two:apply','two:general','pick:apply','pick:general','fix:apply','fix:general','card:general'];
const OPT='কখগঘঙচ';
let META=store.get('bc_meta',null);
let SES=store.get('bc_ses',null);
let WB=null;          // ভুলের খাতার সারাংশ
let R=null;           // চলমান চর্চা
let T=null;           // চলমান স্যারের টেস্ট
let tickTimer=null;

const ERR={
  code:'এই কোডে কোনো চলমান টেস্ট পাওয়া যায়নি। কোডটা আবার দেখে লেখো।',
  over:'এই টেস্টের সময় শেষ হয়ে গেছে।',
  need_both:'নাম ও রোল দুটোই লিখতে হবে।', need_one:'নাম অথবা রোল — অন্তত একটি লেখো।',
  roll_done:'এই রোল দিয়ে এই টেস্ট আগেই জমা হয়েছে। ভুল মনে হলে স্যারকে জানাও।',
  roll_busy:'এই রোল দিয়ে অন্য একটি ফোনে টেস্ট চলছে। ভুল মনে হলে স্যারকে জানাও।',
  no_questions:'টেস্টে প্রশ্ন পাওয়া যায়নি — স্যারকে জানাও।',
  class:'শ্রেণি বাছাই করো।', group:'বিভাগ বাছাই করো।', roll:'রোল লেখো।', name:'নাম লেখো।',
  pin:'পিন হবে ৪ অঙ্কের।', dob:'জন্মতারিখ মেলেনি।', exists:'এই শ্রেণি-বিভাগ-রোলে আগেই অ্যাকাউন্ট খোলা হয়েছে। লগইন করো। অন্য কেউ খুলে থাকলে স্যারকে জানাও।',
  not_found:'এই শ্রেণি-বিভাগ-রোলে কোনো অ্যাকাউন্ট নেই। আগে অ্যাকাউন্ট খোলো।', locked:'অনেকবার ভুল হয়েছে। ১০ মিনিট পর আবার চেষ্টা করো।',
  batch:'শ্রেণির তথ্য পাওয়া যায়নি — স্যারকে জানাও।', old:'পুরোনো পিন ভুল।', session:'আবার লগইন করো।',
  device:'ফোনের তথ্য পড়া যাচ্ছে না। পাতাটি আবার খোলো।',
  in_test:'তোমার একটি টেস্ট চলছে। টেস্ট শেষ না হওয়া পর্যন্ত চর্চা বন্ধ থাকবে।',
  network:'ইন্টারনেট সংযোগ পাওয়া যাচ্ছে না। সংযোগ দেখে আবার চেষ্টা করো।',
  server:'সার্ভার এখন ব্যস্ত। কয়েক সেকেন্ড পর আবার চেষ্টা করো।',
  config:'অ্যাপটি এখনো পুরোপুরি চালু হয়নি। স্যারকে জানাও।',
  reg_closed:'এখন নতুন অ্যাকাউন্ট খোলা বন্ধ আছে। স্যারকে জানাও।',
  not_in_roster:'এই শ্রেণি-বিভাগ-রোল শিক্ষার্থী তালিকায় নেই। রোল ঠিক আছে কি না দেখো, না হলে স্যারকে জানাও।',
  disabled:'তোমার অ্যাকাউন্ট এখন স্থগিত আছে। স্যারের সঙ্গে যোগাযোগ করো।',
  maintenance:'অ্যাপটি এখন সাময়িকভাবে বন্ধ আছে। একটু পরে আবার চেষ্টা করো।', too_many:'অনেকগুলো রিপোর্ট পাঠানো হয়েছে। পরে আবার চেষ্টা করো।'
};
const errMsg=e=>{ if(!e) return 'কিছু একটা সমস্যা হয়েছে।'; if(typeof e==='string') return ERR[e]||e; return ERR[e.code]||ERR[e.error]||('সমস্যা: '+(e.message||'অজানা')); };
const loading=(t)=>{ $view.innerHTML=`<div class="center" style="padding:40px"><span class="spin"></span>${t?`<p>${esc(t)}</p>`:''}</div>`; };
const failBox=(e,back)=>{ $view.innerHTML=`<div class="card"><p>${esc(errMsg(e))}</p><a class="btn" href="${back||'#/'}">ফিরে যাও</a></div>`; };
const para=s=>sentence(s).replace(/\n/g,'<br>');
const $=id=>document.getElementById(id);

// ───── সেশন ─────
function setSes(s){ SES=s; if(s) store.set('bc_ses',s); else { store.del('bc_ses'); WB=null; } renderHeader(); }
const tok=()=>SES&&SES.token||null;
async function call(fn,args,opts){
  const r=await rpcRetry(fn,args,opts);
  if(r&&r.ok===false&&r.error==='session'&&SES){ setSes(null); toast('আবার লগইন করো।','err'); }
  return r;
}
function renderHeader(){
  const a=$('acct'); if(!a) return;
  a.textContent=SES&&SES.me?(SES.me.is_teacher?'👤 শিক্ষক':'👤 '+SES.me.name):'লগইন';
  const b=$('wbn'); const n=WB?WB.total:0;
  if(b){ b.hidden=!n; b.textContent=toBn(n>99?'৯৯+':n); }
}
async function refreshWB(){
  if(!SES){ WB=null; renderHeader(); return null; }
  try{ const r=await call('wb_summary',{p_token:tok()}); if(r&&r.ok){ WB={chapters:r.chapters,mastered:r.mastered,total:r.chapters.reduce((a,c)=>a+c.n,0),by:{}}; r.chapters.forEach(c=>WB.by[c.chapter]=c.n); } }catch(e){}
  renderHeader(); return WB;
}
const activity=()=>R&&!R.done?('চর্চা: '+R.cfg.label):T?'স্যারের টেস্ট':null;
setInterval(()=>{ if(SES&&document.visibilityState==='visible') rpc('st_ping',{p_token:tok(),p_activity:activity()}).catch(()=>{}); },60000);

// ───── অধ্যায় ও সিলেবাস ─────
async function ensureMeta(force){
  if(META&&!force&&META._at&&Date.now()-META._at<10*60*1000) return META;
  try{ const r=await rpcRetry('app_meta',{},{tries:3}); if(r&&r.chapters){ r._at=Date.now(); META=r; store.set('bc_meta',r); applyMeta(); } }
  catch(e){ if(!META) throw e; }
  return META;
}
function applyMeta(){ if(!META) return; if(META.app_name){ $('appname').textContent=META.app_name; document.title=META.app_name; } if(META.college) $('college').textContent=META.college; }
const chap=id=>META&&META.chapters.find(c=>c.id===id);
const qCount=c=>Object.values(c.counts||{}).reduce((a,b)=>a+b,0);
const scope=()=>{ const s=store.get('bc_scope',{exam:'half',cum:true}); const a=(typeof allowedExams==='function'&&META)?allowedExams():null; if(a&&!a.includes(s.exam)) s.exam=a[a.length-1]; return s; };
const inScope=(c,sc)=>sc.cum?EXO[c.exam]<=EXO[sc.exam]:c.exam===sc.exam;
const allowedExams=()=>{ const me=SES&&SES.me, m=META&&META.class_exams; if(!me||me.is_teacher||!m||!Array.isArray(m[me.class])||!m[me.class].length) return EXAMS.map(e=>e[0]); return m[me.class]; };
const visCh=()=>{ const a=allowedExams(); return META.chapters.filter(c=>a.includes(c.exam)); };
const chaptersOf=(paper,sc)=>visCh().filter(c=>c.paper===paper&&(!sc||inScope(c,sc)));
function typeLabel(k){ const [kind,style]=k.split(':'); return kind==='mcq'?(STYLES[style]||style):(KINDS[kind]||kind); }
const typeSort=(a,b)=>{ const x=TYPE_ORDER.indexOf(a), y=TYPE_ORDER.indexOf(b); return (x<0?99:x)-(y<0?99:y); };
function scopeHTML(sc){
  return `<div class="chips" id="scx">${EXAMS.filter(e=>!META||allowedExams().includes(e[0])).map(([v,t])=>`<button class="chip ${sc.exam===v?'on':''}" data-v="${v}">${t}</button>`).join('')}</div>
  <div class="chips" id="scc" style="margin-top:8px"><button class="chip ${sc.cum?'on':''}" data-v="1">আগের অংশসহ পুরো সিলেবাস</button><button class="chip ${!sc.cum?'on':''}" data-v="0">শুধু এই পরীক্ষার নতুন অংশ</button></div>
  <p class="small muted" style="margin:8px 0 0">${sc.cum?(sc.exam==='half'?'অর্ধবার্ষিক পরীক্ষার অধ্যায়গুলো।':sc.exam==='annual'?'বার্ষিক = অর্ধবার্ষিক + বার্ষিকের অধ্যায়।':'নির্বাচনি = তিন পরীক্ষার সব অধ্যায়।'):'আগের পরীক্ষার অধ্যায় বাদ দিয়ে শুধু '+EXN[sc.exam]+' পরীক্ষার নতুন অধ্যায়।'}</p>`;
}
function bindScope(onChange){
  const cur=scope();
  chipGroup('scx',v=>{ cur.exam=v; store.set('bc_scope',cur); onChange(cur); });
  chipGroup('scc',v=>{ cur.cum=v==='1'; store.set('bc_scope',cur); onChange(cur); });
}
function chipGroup(id,onChange){
  const el=$(id); if(!el) return;
  el.addEventListener('click',e=>{ const b=e.target.closest('.chip'); if(!b||b.disabled) return; el.querySelectorAll('.chip').forEach(c=>c.classList.remove('on')); b.classList.add('on'); onChange&&onChange(b.dataset.v); });
}
function chipMulti(id,onChange){
  const el=$(id); if(!el) return;
  el.addEventListener('click',e=>{ const b=e.target.closest('.chip'); if(!b||b.disabled) return; b.classList.toggle('on'); onChange&&onChange(); });
}
const chipVal=id=>{ const b=document.querySelector('#'+id+' .chip.on'); return b?b.dataset.v:null; };
const chipVals=id=>Array.from(document.querySelectorAll('#'+id+' .chip.on')).map(b=>b.dataset.v);

// ───── রাউটিং ─────
function setNav(r){ document.querySelectorAll('#nav a').forEach(a=>a.classList.toggle('on',a.dataset.r===r)); }
function lock(on){ document.body.classList.toggle('locked',!!on); }
function stopTick(){ if(tickTimer){ clearInterval(tickTimer); tickTimer=null; } }
function startTick(fn){ stopTick(); tickTimer=setInterval(fn,250); fn(); }
async function route(){
  const h=(location.hash||'#/').slice(2); const parts=h.split('/');
  if(T&&T.state==='running'&&h!=='test/run'){ location.hash='#/test/run'; toast('টেস্ট চলাকালীন অন্য পাতায় যাওয়া যাবে না।','err'); return; }
  stopTick();
  if(R&&parts[0]!=='run') R=null;
  window.scrollTo(0,0); lock(false);
  $view.classList.remove('enter'); void $view.offsetWidth; $view.classList.add('enter');
  if(!cfg().ok){ $view.innerHTML='<div class="card"><h2>অ্যাপ এখনো চালু হয়নি</h2><p>'+esc(ERR.config)+'</p></div>'; return; }
  if(parts[0]==='teacher') return teacherEntry(parts[1]);
  const needMeta=['','p1','p2','ch','build','model','wb','progress'].includes(parts[0]);
  if(needMeta&&!META){ loading(); try{ await ensureMeta(); }catch(e){ return failBox(e); } }
  else if(needMeta) ensureMeta().catch(()=>{});
  if(META&&META.maintenance&&!(SES&&SES.me&&SES.me.is_teacher)&&!['test','mytests'].includes(parts[0])){
    setNav(''); $view.innerHTML=`<div class="card" style="text-align:center;padding:28px 16px"><div style="font-size:42px">🛠️</div><h2 style="margin:8px 0">অ্যাপটি সাময়িকভাবে বন্ধ</h2><p>${esc(META.maint_msg||'কাজ চলছে। একটু পরে আবার এসো।')}</p><p class="small muted">স্যারের টেস্টে অংশ নেওয়া যাবে।</p><a class="btn" href="#/test">🔑 স্যারের টেস্ট</a></div>`;
    if(!needMeta) ensureMeta(true).catch(()=>{}); return; }
  setNav(['wb','progress','test'].includes(parts[0])?parts[0]:parts[0]==='mytests'?'test':'');
  switch(parts[0]){
    case '': return viewHome();
    case 'p1': return viewPaper(1);
    case 'p2': return viewPaper(2);
    case 'ch': return viewChapter(decodeURIComponent(parts[1]||''));
    case 'build': return viewBuild();
    case 'model': return viewModel();
    case 'run': return viewRun();
    case 'wb': return parts[1]?viewWBChapter(decodeURIComponent(parts[1])):viewWB();
    case 'progress': return viewProgress();
    case 'learn': return parts[1]?viewLesson(decodeURIComponent(parts[1])):viewLearn();
    case 'lrn': return viewLrn(decodeURIComponent(parts[1]||''),parts[2]?decodeURIComponent(parts[2]):null);
    case 'login': return viewLogin();
    case 'register': return viewRegister();
    case 'reset': return viewReset();
    case 'me': return viewMe();
    case 'test': return parts[1]==='run'?viewTestRun():viewTestJoin();
    case 'mytests': return parts[1]?viewMyResult(parts[1]):viewMyTests();
    default: location.hash='#/';
  }
}
window.addEventListener('hashchange',route);

async function teacherEntry(t){
  loading();
  try{
    const r=await rpcRetry('st_me',{p_token:t});
    if(r&&r.ok){ setSes({token:t,me:r.me}); toast('শিক্ষকের নিজের চর্চা — এর হিসাব ক্লাসের হিসাবে যোগ হবে না।','ok'); }
    else toast('লিংকটি আর কাজ করছে না। শিক্ষক প্যানেল থেকে আবার খোলো।','err');
  }catch(e){ toast(errMsg(e),'err'); }
  history.replaceState(null,'',location.pathname+location.search+'#/');
  route();
}
