/* বাংলা চর্চা — শিক্ষার্থীর অ্যাপ · app-game.js
   খেলার অংশ: দিন/রাতের রং, শব্দ, অ্যানিমেশন, পয়েন্ট-লেভেল, টানা চর্চা (স্ট্রিক), দৈনিক লক্ষ্য, ব্যাজ
   ক্রম: app-core → app-game → app-home → app-run → app-me → app-test → app-main (index.html-এ এই ক্রমেই লোড হয়) */
'use strict';

// ───── দিন/রাতের রং ─────
function themeNow(){ return document.documentElement.getAttribute('data-theme')==='dark'?'dark':'light'; }
function setTheme(t){
  document.documentElement.setAttribute('data-theme',t); store.set('bc_theme',t);
  const m=document.querySelector('meta[name="theme-color"]'); if(m) m.setAttribute('content',t==='dark'?'#0f5a2c':'#15803d');
  const b=$('themeBtn'); if(b) b.textContent=t==='dark'?'☀️':'🌙';
}
function initTheme(){
  setTheme(themeNow());
  const b=$('themeBtn'); if(b) b.onclick=()=>setTheme(themeNow()==='dark'?'light':'dark');
}

// ───── শব্দ (ফাইল ছাড়া, ব্রাউজারেই তৈরি) ─────
const SND={ on:store.get('bc_sound',true), ctx:null };
function sndToggle(){ SND.on=!SND.on; store.set('bc_sound',SND.on); return SND.on; }
function tone(freq,start,dur,type,vol){
  try{
    if(!SND.ctx){ const AC=window.AudioContext||window.webkitAudioContext; if(!AC) return; SND.ctx=new AC(); }
    const c=SND.ctx; if(c.state==='suspended') c.resume();
    const o=c.createOscillator(), g=c.createGain(), t=c.currentTime+start;
    o.type=type||'sine'; o.frequency.setValueAtTime(freq,t);
    g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(vol||0.12,t+0.02); g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
    o.connect(g); g.connect(c.destination); o.start(t); o.stop(t+dur+0.05);
  }catch(e){}
}
function sfx(kind){
  if(!SND.on) return;
  if(kind==='ok'){ tone(659,0,.14); tone(880,.1,.2); }
  else if(kind==='bad'){ tone(196,0,.22,'triangle',.1); try{ navigator.vibrate&&navigator.vibrate(60); }catch(e){} }
  else if(kind==='win'){ tone(523,0,.16); tone(659,.13,.16); tone(784,.26,.16); tone(1047,.4,.32); }
  else if(kind==='badge'){ tone(784,0,.12); tone(988,.1,.12); tone(1319,.2,.3); }
}

// ───── অ্যানিমেশন ─────
const motionOK=()=>!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
function confetti(n){
  if(!motionOK()) return;
  const box=document.createElement('div'); box.className='confetti'; document.body.appendChild(box);
  const cols=['#22c55e','#fde047','#f97316','#3b82f6','#ec4899','#a855f7','#14b8a6'];
  const W=innerWidth, H=innerHeight; n=n||70;
  for(let k=0;k<n;k++){
    const p=document.createElement('i'); p.style.background=cols[k%cols.length];
    const x0=W*(0.3+Math.random()*0.4), y0=H*0.35, dx=(Math.random()-.5)*W*0.9, dy=H*(0.35+Math.random()*0.6), rot=(Math.random()-.5)*900;
    box.appendChild(p);
    try{ p.animate([{transform:`translate(${x0}px,${y0}px) rotate(0deg)`,opacity:1},{transform:`translate(${x0+dx*0.6}px,${y0-H*0.25}px) rotate(${rot/2}deg)`,opacity:1,offset:.35},{transform:`translate(${x0+dx}px,${y0+dy}px) rotate(${rot}deg)`,opacity:0}],{duration:1300+Math.random()*900,easing:'cubic-bezier(.2,.7,.4,1)',fill:'forwards'}); }catch(e){}
  }
  setTimeout(()=>box.remove(),2400);
}
function floatPts(el,text){
  if(!el||!motionOK()) return;
  const r=el.getBoundingClientRect(); const f=document.createElement('div'); f.className='floatpt'; f.textContent=text;
  f.style.left=(r.left+r.width/2)+'px'; f.style.top=(r.top+Math.min(40,r.height/3))+'px';
  document.body.appendChild(f); setTimeout(()=>f.remove(),1100);
}
function flash(el,ok){
  if(!el) return; el.classList.remove('ok-pop','bad-shake'); void el.offsetWidth; el.classList.add(ok?'ok-pop':'bad-shake');
}

// ───── দিনের হিসাব (এই ফোনে) ─────
const dayKey=d=>{ d=d||new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); };
function localDays(){ return store.get('bc_days',{}); }
function tally(ok){
  const days=localDays(), k=dayKey(); const d=days[k]||{n:0,ok:0}; d.n++; if(ok) d.ok++; days[k]=d;
  const keys=Object.keys(days).sort(); while(keys.length>45) delete days[keys.shift()];
  store.set('bc_days',days);
  const t=store.get('bc_tot',{seen:0,right:0}); t.seen++; if(ok) t.right++; store.set('bc_tot',t);
}
const GOALS=[10,20,30,50];
const goal=()=>{ const g=+store.get('bc_goal',20); return GOALS.includes(g)?g:20; };

// ───── সার্ভারের অগ্রগতি (লগইন থাকলে) ─────
let PROG=store.get('bc_prog',null);   // {at, uid, data}
async function loadProg(force){
  if(!SES||!SES.me) return null;
  const uid=SES.me.id||SES.me.roll||SES.me.name;
  if(!force&&PROG&&PROG.uid===uid&&Date.now()-PROG.at<60000) return PROG.data;
  try{ const r=await call('st_progress',{p_token:tok()}); if(r&&r.ok){ PROG={at:Date.now(),uid,data:r,day:dayKey(),lt:(localDays()[dayKey()]||{}).n||0}; store.set('bc_prog',PROG); return r; } }catch(e){}
  return PROG&&PROG.uid===uid?PROG.data:null;
}
function progData(){ if(!SES||!SES.me||!PROG) return null; const uid=SES.me.id||SES.me.roll||SES.me.name; return PROG.uid===uid?PROG.data:null; }

// ───── পয়েন্ট, লেভেল, স্ট্রিক ─────
const LEVELS_G=[[0,'নবীন পাঠক'],[200,'শিক্ষানবিশ'],[600,'অনুসন্ধানী'],[1500,'পরিশ্রমী'],[3000,'দক্ষ'],[6000,'পারদর্শী'],[10000,'বিশারদ'],[16000,'পণ্ডিত'],[25000,'মহাপণ্ডিত']];
const XP_OK=10, XP_TRY=2;
function gameState(){
  const P=progData(), L=localDays(), lt=store.get('bc_tot',{seen:0,right:0});
  const tot=P?{seen:+P.totals.seen||0,right:+P.totals.right||0}:{seen:lt.seen,right:lt.right};
  // সার্ভারে না পৌঁছানো আজকের উত্তরও ধরা হয়
  const tk=dayKey(); const sToday=P?((P.days||[]).find(d=>d.day===tk)||{}).answered||0:0;
  const lToday=(L[tk]||{}).n||0;
  // সার্ভারের হিসাব আনার পরে এই ফোনে যত উত্তর হয়েছে, তা-ও যোগ হয়
  const today=Math.max(lToday,(+sToday)+(P&&PROG&&PROG.day===tk?Math.max(0,lToday-(+PROG.lt||0)):0));
  const active=new Set(Object.keys(L).filter(k=>L[k].n>0));
  if(P) (P.days||[]).forEach(d=>{ if((+d.answered||0)>0||(+d.seconds||0)>0) active.add(d.day); });
  let streak=0; const d=new Date(); if(!active.has(dayKey(d))) d.setDate(d.getDate()-1);
  while(active.has(dayKey(d))&&streak<400){ streak++; d.setDate(d.getDate()-1); }
  const best=Math.max(streak,+store.get('bc_best_streak',0)); if(best>+store.get('bc_best_streak',0)) store.set('bc_best_streak',best);
  const xp=tot.right*XP_OK+Math.max(0,tot.seen-tot.right)*XP_TRY;
  let li=0; LEVELS_G.forEach((l,i)=>{ if(xp>=l[0]) li=i; });
  const cur=LEVELS_G[li][0], nxt=LEVELS_G[li+1]?LEVELS_G[li+1][0]:null;
  return { P, tot, today, goal:goal(), streak, best, todayActive:active.has(tk), xp, level:li+1, levelName:LEVELS_G[li][1],
    lvPct:nxt?Math.round((xp-cur)*100/(nxt-cur)):100, toNext:nxt?nxt-xp:0, acc:tot.seen?Math.round(tot.right*100/tot.seen):0,
    activeDays:P?(+P.active_days||0):active.size };
}

// ───── ব্যাজ ─────
const BADGES=[
  ['first','🌱','প্রথম পা','প্রথম উত্তর',s=>s.tot.seen>=1],
  ['c100','📚','শতক','১০০টি উত্তর',s=>s.tot.seen>=100],
  ['c500','🏅','পাঁচশো','৫০০টি উত্তর',s=>s.tot.seen>=500],
  ['c1000','🏆','হাজারি','১,০০০টি উত্তর',s=>s.tot.seen>=1000],
  ['s3','🔥','টানা ৩ দিন','৩ দিন একটানা চর্চা',s=>s.best>=3],
  ['s7','⚡','সপ্তাহজুড়ে','৭ দিন একটানা চর্চা',s=>s.best>=7],
  ['s14','🌟','দুই সপ্তাহ','১৪ দিন একটানা চর্চা',s=>s.best>=14],
  ['goal','🎯','লক্ষ্য পূরণ','দৈনিক লক্ষ্য পূরণ',s=>s.today>=s.goal||!!store.get('bc_goal_hit',false)],
  ['perfect','💯','নিখুঁত','১০+ প্রশ্নের চর্চায় সব সঠিক',()=>!!store.get('bc_perfect',false)],
  ['sharp','🧠','তীক্ষ্ণ','১০০+ উত্তরে ৮০% সঠিক',s=>s.tot.seen>=100&&s.acc>=80],
  ['chap','📖','অধ্যায়-বিজয়ী','কোনো অধ্যায়ে ২০+ উত্তরে ৯০% সঠিক',s=>!!(s.P&&(s.P.chapters||[]).some(c=>(+c.seen||0)>=20&&(+c.right||0)/(+c.seen)>=.9))],
  ['master','🧹','ভুল জয়','ভুলের খাতার ২০টি শিখে ফেলা',s=>!!(s.P&&(+s.P.totals.mastered||0)>=20)],
  ['days20','🗓️','নিয়মিত','২০ দিন চর্চা',s=>s.activeDays>=20],
  ['both','🧭','দুই পত্রেই','প্রথম ও দ্বিতীয় পত্র দুটোতেই চর্চা',s=>{ if(!s.P||!META) return false; const ps=new Set((s.P.chapters||[]).map(c=>{ const x=chap(c.chapter); return x&&x.paper; })); return ps.has(1)&&ps.has(2); }]
];
function badgeList(s){ return BADGES.map(([id,e,name,desc,test])=>({id,e,name,desc,on:!!test(s)})); }
// নতুন অর্জিত ব্যাজ খুঁজে জানানো
function checkBadges(s,silent){
  s=s||gameState(); const seen=new Set(store.get('bc_badges_seen',[])); const fresh=badgeList(s).filter(b=>b.on&&!seen.has(b.id));
  if(!fresh.length) return [];
  fresh.forEach(b=>seen.add(b.id)); store.set('bc_badges_seen',[...seen]);
  if(!silent){ setTimeout(()=>{ sfx('badge'); confetti(50); fresh.forEach((b,i)=>setTimeout(()=>toast('নতুন ব্যাজ পেয়েছ: '+b.e+' '+b.name,'ok'),i*600)); },350); }
  return fresh.map(b=>b.id);
}
function badgesHTML(s,fresh){
  fresh=fresh||[];
  return '<div class="badges">'+badgeList(s).map(b=>`<div class="badge ${b.on?'on':''} ${fresh.includes(b.id)?'new':''}" title="${esc(b.desc)}"><span class="e">${b.e}</span><b>${esc(b.name)}</b><span>${esc(b.desc)}</span></div>`).join('')+'</div>';
}

// ───── প্রথম পাতার খেলার কার্ড ─────
function ringSVG(pct){
  const R=31, C=2*Math.PI*R, off=C*(1-Math.min(1,pct));
  return `<svg viewBox="0 0 74 74"><circle class="bg" cx="37" cy="37" r="${R}" fill="none" stroke-width="7"/><circle class="fg" cx="37" cy="37" r="${R}" fill="none" stroke-width="7" stroke-linecap="round" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}"/></svg>`;
}
function heroHTML(s){
  const me=SES&&SES.me; const hr=new Date().getHours();
  const hi=hr<5?'শুভ রাত্রি':hr<12?'শুভ সকাল':hr<17?'শুভ দুপুর':hr<20?'শুভ সন্ধ্যা':'শুভ রাত্রি';
  const pct=s.goal?s.today/s.goal:0;
  return `<div class="hero" id="hero">
    <div class="top"><div style="min-width:0"><div class="hi">${hi}${me?',':''}</div><div class="nm">${me?esc(me.is_teacher?'শিক্ষক':me.name):'চলো, আজ একটু চর্চা করি'}</div>
      <div class="lvl">⭐ লেভেল ${toBn(s.level)} · ${esc(s.levelName)}</div></div>
      <div class="ring" title="আজকের লক্ষ্য">${ringSVG(pct)}<div class="c">${toBn(Math.min(s.today,999))}<small>/${toBn(s.goal)} আজ</small></div></div></div>
    <div class="xpbar"><i style="width:${s.lvPct}%"></i></div>
    <div class="xpt"><span>${toBn(s.xp)} পয়েন্ট</span><span>${s.toNext?'পরের লেভেলে আর '+toBn(s.toNext):'সর্বোচ্চ লেভেল!'}</span></div>
    <div class="stats"><div><b><span class="flame ${s.todayActive?'':'off'}">🔥</span> ${toBn(s.streak)}</b><span>দিন টানা</span></div>
      <div><b>${toBn(s.tot.seen)}</b><span>মোট উত্তর</span></div><div><b>${toBn(s.acc)}%</b><span>সঠিকের হার</span></div></div>
    ${s.today>=s.goal?`<div class="small" style="margin-top:10px;position:relative;z-index:1">🎉 আজকের লক্ষ্য পূরণ হয়েছে! চাইলে আরও চালিয়ে যাও।</div>`:s.streak&&!s.todayActive?`<div class="small" style="margin-top:10px;position:relative;z-index:1">আজ চর্চা করলে টানা দিনের হিসাব ${toBn(s.streak+1)}-এ উঠবে।</div>`:''}
    <div class="goal"><span class="lab small">দৈনিক লক্ষ্য:</span><div class="chips" id="goalc">${GOALS.map(g=>`<button class="chip ${g===s.goal?'on':''}" data-g="${g}">${toBn(g)}টি</button>`).join('')}</div></div>
    <button class="btn block go" id="quick">⚡ দ্রুত ১০টি প্রশ্নের চর্চা</button>
    ${me?'':`<div class="small" style="margin-top:8px;opacity:.92;position:relative;z-index:1">অ্যাকাউন্ট খুললে পয়েন্ট আর ব্যাজ সব ফোনেই থাকবে।</div>`}
  </div>`;
}
function bindHero(){
  const gc=$('goalc'); if(gc) gc.onclick=e=>{ const b=e.target.closest('[data-g]'); if(!b) return; store.set('bc_goal',+b.dataset.g); const h=$('hero'); if(h) h.outerHTML=heroHTML(gameState()); bindHero(); };
  const q=$('quick'); if(q) q.onclick=quickRun;
}
function quickRun(){
  if(!META){ toast('একটু অপেক্ষা করো, অধ্যায়ের তালিকা আসছে।'); return; }
  const sc=scope(); let ids=visCh().filter(c=>qCount(c)&&inScope(c,sc)).map(c=>c.id);
  if(!ids.length) ids=visCh().filter(c=>qCount(c)).map(c=>c.id);
  if(!ids.length){ toast('এখনো প্রশ্ন যোগ হয়নি।','err'); return; }
  startRun({label:'দ্রুত চর্চা',spec:{chapters:ids,n:10,types:['mcq:general','mcq:multi','mcq:stim','mcq:apply']},instant:true,kind:'practice',back:'#/'});
}

// ───── চর্চার সময় উত্তরের প্রতিক্রিয়া ─────
function onAnswer(ok,el){
  tally(ok);
  if(ok){ sfx('ok'); flash(el,true); floatPts(el,'+'+toBn(XP_OK)); }
  else { sfx('bad'); flash(el,false); }
  const s=gameState();
  if(s.today===s.goal){ store.set('bc_goal_hit',true); setTimeout(()=>{ sfx('win'); confetti(80); toast('🎯 আজকের লক্ষ্য পূরণ! দারুণ!','ok'); },500); }
}
// চর্চা শেষে: পয়েন্ট দেখানো, উদ্‌যাপন, ব্যাজ
function onFinish(S,n){
  const pts=S.ok*XP_OK+Math.max(0,(S.ok+S.bad)-S.ok)*XP_TRY;
  const ratio=S.m?S.s/S.m:0;
  if(n>=10&&S.ok===n) store.set('bc_perfect',true);
  if(ratio>=.8&&S.m>=5){ setTimeout(()=>{ sfx('win'); confetti(90); },250); }
  if(PROG) PROG.at=0;   // পরের বার সার্ভার থেকে নতুন হিসাব আসবে
  setTimeout(async()=>{ await loadProg(true); checkBadges(); },400);
  return pts;
}
