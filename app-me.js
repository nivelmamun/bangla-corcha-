/* বাংলা চর্চা — শিক্ষার্থীর অ্যাপ · app-me.js
   ভুলের খাতা, অগ্রগতি, অ্যাকাউন্ট, শিখি
   ক্রম: app-core → app-game → app-home → app-run → app-me → app-test → app-main (index.html-এ এই ক্রমেই লোড হয়) */
'use strict';
// ───── ভুলের খাতা ─────
function needLogin(what){
  $view.innerHTML=`<h2 class="h2">${what}</h2><div class="card"><p>${what} দেখতে অ্যাকাউন্টে লগইন করতে হবে। অ্যাকাউন্টে তোমার ভুল আর অগ্রগতি জমা থাকে — ফোন বদলালেও হারায় না।</p>
  <div class="row"><a class="btn primary" href="#/login">লগইন</a><a class="btn" href="#/register">অ্যাকাউন্ট খোলো</a></div></div>`;
}
async function viewWB(){
  if(!SES) return needLogin('ভুলের খাতা');
  loading();
  const w=await refreshWB();
  if(!w){ return failBox('network'); }
  if(!w.total){ $view.innerHTML=`<h2 class="h2">ভুলের খাতা</h2><div class="card center"><div style="font-size:40px">🎉</div><p>খাতা এখন খালি। চর্চা বা টেস্টে ভুল হলে বা উত্তর না দিলে প্রশ্নটি নিজে থেকে এখানে জমা হবে।</p>${w.mastered?`<p class="small muted">এ পর্যন্ত শিখে ফেলেছ: ${toBn(w.mastered)}টি</p>`:''}</div>`; return; }
  const byPaper={1:[],2:[]};
  w.chapters.forEach(x=>{ const c=chap(x.chapter); if(c) byPaper[c.paper].push(x); });
  let h=`<h2 class="h2">ভুলের খাতা</h2><p class="small muted" style="margin-top:0">মোট ${toBn(w.total)}টি · শিখে ফেলেছ ${toBn(w.mastered)}টি। কোনো প্রশ্ন পরপর ${toBn(2)} বার ঠিক হলে “শিখে ফেলেছি” হয়ে খাতা থেকে সরে যায়।</p>
  <div class="card">`;
  [1,2].forEach(p=>{ if(!byPaper[p].length) return;
    h+=`<div class="h3" style="margin-top:4px">বাংলা ${p===1?'প্রথম':'দ্বিতীয়'} পত্র</div>`+byPaper[p].map(x=>`<label class="chk"><input type="checkbox" value="${esc(x.chapter)}" checked><a href="#/wb/${encodeURIComponent(x.chapter)}">${esc(x.name)}</a><span class="n">${toBn(x.n)}টি ›</span></label>`).join(''); });
  h+=`<button class="btn acc block" id="wr" style="margin-top:12px">বাছাই করা অধ্যায়ের ভুলগুলো আবার দাও</button></div>
  <p class="small muted">অধ্যায়ের নামে চাপ দিলে প্রশ্নগুলো দেখবে; উত্তর লুকানো থাকবে, চাপ দিলে দেখা যাবে।</p>`;
  $view.innerHTML=h;
  $('wr').onclick=()=>{
    const ids=Array.from($view.querySelectorAll('.chk input:checked')).map(b=>b.value);
    if(!ids.length){ toast('অন্তত একটি অধ্যায় বাছাই করো।','err'); return; }
    const n=w.chapters.filter(x=>ids.includes(x.chapter)).reduce((a,x)=>a+x.n,0);
    startRun({label:'ভুলের খাতা',spec:{chapters:ids,n:Math.min(100,n),alloc:'equal'},mode:'wrong',instant:true,kind:'wrong',back:'#/wb'});
  };
}
async function viewWBChapter(id){
  if(!SES) return needLogin('ভুলের খাতা');
  const c=chap(id); loading();
  let r; try{ r=await call('wb_list',{p_token:tok(),p_chapter:id}); if(!r.ok) throw r.error; }catch(e){ return failBox(e,'#/wb'); }
  const items=r.items;
  let h=`<a href="#/wb" class="small">← ভুলের খাতা</a><h2 class="h2" style="margin-top:6px">${esc(c?c.name:id)}</h2>`;
  if(!items.length){ $view.innerHTML=h+'<div class="card">এই অধ্যায়ে এখন কোনো ভুল নেই। 🎉</div>'; return; }
  h+=`<button class="btn acc block" id="wr">এই ${toBn(items.length)}টি আবার দাও</button>`;
  items.forEach((q,i)=>{
    h+=`<div class="res w" data-i="${i}"><div class="small muted">${toBn(i+1)} · ভুল হয়েছে ${toBn(q.wrong_n)} বার${q.board?' · '+esc(q.board):''}</div>
    ${q.stem?`<div class="stem"><div class="lab">উদ্দীপক</div>${para(q.stem)}</div>`:''}<div style="margin:6px 0">${para(q.text)}</div>
    ${q.kind==='mcq'?`<div class="small">${(q.options||[]).map((o,j)=>OPT[j]+') '+esc(o)).join(' &nbsp; ')}</div>`:''}
    ${q.kind==='pick'||q.kind==='fix'?`<div class="small">${esc((q.tokens||[]).join(' '))}</div>`:''}
    <div class="row" style="margin-top:8px"><button class="btn sm" data-show="${i}">উত্তর দেখো</button><button class="btn sm ghost" data-rm="${i}">খাতা থেকে সরাও</button></div><div class="ansbox" hidden></div></div>`;
  });
  $view.innerHTML=h;
  $('wr').onclick=()=>startRun({label:'ভুলের খাতা · '+(c?c.name:''),spec:{chapters:[id],n:Math.min(100,items.length)},mode:'wrong',instant:true,kind:'wrong',back:'#/wb/'+encodeURIComponent(id)});
  $view.querySelectorAll('[data-show]').forEach(b=>b.onclick=()=>{
    const q=items[+b.dataset.show], box=b.closest('.res').querySelector('.ansbox'), k=q.key||{};
    if(!box.hidden){ box.hidden=true; b.textContent='উত্তর দেখো'; return; }
    let a='';
    if(q.kind==='mcq'||q.kind==='identify') a=`সঠিক উত্তর: <b>${esc(k.answer==='আবেগ'?'আবেগ শব্দ':k.answer)}</b>${k.sub?` · ${esc(k.sub)}`:''}`;
    else if(q.kind==='two') a=`ধাপ ১: <b>${esc(k.a1)}</b> · ধাপ ২: <b>${esc(k.a2)}</b>`;
    else if(q.kind==='pick') a=`সঠিক শব্দ: <b>${(k.t||[]).map(i=>esc(q.tokens[i])).join(', ')}</b>`;
    else if(q.kind==='fix') a=Object.keys(k.e||{}).map(i=>`<div><s>${esc(q.tokens[i])}</s> → <b>${esc(k.e[i].c)}</b>${k.e[i].t?` <span class="small muted">(${esc(k.e[i].t)})</span>`:''}</div>`).join('')+(k.full?`<div class="model" style="background:var(--card)">${esc(k.full)}</div>`:'');
    else if(q.kind==='card') a=`<div class="model">${esc(k.model||'')}</div>`;
    box.innerHTML=`<div class="reveal">${a}${k.explain?`<div class="small" style="margin-top:4px">${esc(k.explain)}</div>`:''}</div>`;
    box.hidden=false; b.textContent='উত্তর লুকাও';
  });
  $view.querySelectorAll('[data-rm]').forEach(b=>b.onclick=async()=>{
    const q=items[+b.dataset.rm];
    if(!(await confirmBox('খাতা থেকে সরাবে?','প্রশ্নটি “শিখে ফেলেছি” তালিকায় যাবে। পরে আবার ভুল হলে খাতায় ফিরবে।','সরাও','না'))) return;
    try{ await call('wb_remove',{p_token:tok(),p_q:q.id}); b.closest('.res').remove(); refreshWB(); }catch(e){ toast(errMsg(e),'err'); }
  });
}

// ───── অগ্রগতি ─────
function gameCardHTML(s,fresh){
  return `<div class="card"><div class="row" style="justify-content:space-between;align-items:flex-start"><div><b style="font-size:18px">⭐ লেভেল ${toBn(s.level)} · ${esc(s.levelName)}</b>
    <div class="small muted">${toBn(s.xp)} পয়েন্ট${s.toNext?' · পরের লেভেলে আর '+toBn(s.toNext):''}</div></div>
    <div class="center"><div style="font-size:24px;line-height:1">🔥</div><div class="small"><b>${toBn(s.streak)}</b> দিন টানা</div></div></div>
    <div class="meter" style="height:11px;margin-top:10px"><i style="width:${s.lvPct}%;background:linear-gradient(90deg,#f59e0b,#fde047)"></i></div>
    <div class="small muted" style="margin-top:6px">প্রতিটি সঠিক উত্তরে ${toBn(XP_OK)}, চেষ্টায় ${toBn(XP_TRY)} পয়েন্ট। সবচেয়ে বেশি টানা চর্চা: ${toBn(s.best)} দিন।</div>
    <div style="margin-top:12px"><b>ব্যাজ</b> <span class="small muted">(${toBn(badgeList(s).filter(b=>b.on).length)}/${toBn(BADGES.length)})</span>${badgesHTML(s,fresh)}</div></div>`;
}
async function viewProgress(){
  if(!SES){ const s=gameState(); $view.innerHTML=`<h2 class="h2">আমার অগ্রগতি</h2>${gameCardHTML(s,checkBadges(s,true))}
    <div class="card"><p style="margin-top:0">এই হিসাব শুধু এই ফোনে আছে। অ্যাকাউন্টে লগইন করলে অধ্যায়ভিত্তিক অগ্রগতি দেখবে, আর ফোন বদলালেও হিসাব হারাবে না।</p>
    <div class="row"><a class="btn primary" href="#/login">লগইন</a><a class="btn" href="#/register">অ্যাকাউন্ট খোলো</a></div></div>`; return; }
  loading();
  let r; try{ r=await call('st_progress',{p_token:tok()}); if(!r.ok) throw r.error; }catch(e){ return failBox(e); }
  PROG={at:Date.now(),uid:SES.me&&(SES.me.id||SES.me.roll||SES.me.name),data:r,day:dayKey(),lt:(localDays()[dayKey()]||{}).n||0}; store.set('bc_prog',PROG);
  const gs=gameState(), fresh=checkBadges(gs,store.get('bc_badges_seen',null)===null);
  const t=r.totals, acc=t.seen?Math.round(t.right*100/t.seen):0;
  const days={}; r.days.forEach(d=>days[d.day]=d);
  const today=new Date(); const list=[];
  for(let k=29;k>=0;k--){ const d=new Date(today.getTime()-k*864e5); const key=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); list.push({key,secs:days[key]?days[key].seconds:0,ans:days[key]?days[key].answered:0}); }
  const maxS=Math.max(60,...list.map(x=>x.secs));
  const week=list.slice(-7).reduce((a,x)=>a+x.secs,0);
  let h=`<h2 class="h2">আমার অগ্রগতি</h2>${gameCardHTML(gs,fresh)}
  <div class="grid2"><div class="kpi"><b>${toBn(t.seen)}</b><span>মোট উত্তর দিয়েছ</span></div><div class="kpi"><b>${toBn(acc)}%</b><span>সঠিক উত্তরের হার</span></div>
  <div class="kpi"><b>${toBn(Math.round(week/60))} মি.</b><span>গত ৭ দিনে চর্চা</span></div><div class="kpi"><b>${toBn(r.active_days)}</b><span>দিন চর্চা করেছ</span></div>
  <div class="kpi"><b>${toBn(t.wb)}</b><span>ভুলের খাতায়</span></div><div class="kpi"><b>${toBn(t.mastered)}</b><span>শিখে ফেলেছ</span></div></div>
  <div class="card"><b>গত ৩০ দিনের চর্চার সময়</b><div class="bars">${list.map(x=>`<div class="${x.secs?'':'z'}" style="height:${Math.max(2,Math.round(x.secs*100/maxS))}%" title="${esc(x.key)}"></div>`).join('')}</div><div class="row small muted" style="justify-content:space-between"><span>৩০ দিন আগে</span><span>আজ</span></div></div>`;
  const ch=r.chapters.map(x=>Object.assign({},x,{c:chap(x.chapter),p:x.seen?x.right/x.seen:0})).filter(x=>x.c).sort((a,b)=>a.p-b.p);
  if(ch.length){
    h+=`<div class="card"><b>অধ্যায়ভিত্তিক সঠিকের হার</b> <span class="small muted">(দুর্বল অধ্যায় আগে)</span>`+ch.map(x=>{ const pc=Math.round(x.p*100);
      return `<div style="margin:10px 0"><div class="row small" style="justify-content:space-between"><a href="#/ch/${encodeURIComponent(x.chapter)}">${esc(x.c.name)}</a><span>${toBn(pc)}% · ${toBn(x.seen)}টি উত্তর${x.wb?` · <span style="color:var(--bad)">খাতায় ${toBn(x.wb)}</span>`:''}</span></div><div class="meter"><i class="${pc<50?'lo':pc<75?'md':''}" style="width:${pc}%"></i></div></div>`; }).join('')+'</div>';
  }
  const sty=Object.entries(r.styles||{}).filter(([k,v])=>v.seen).sort((a,b)=>typeSort(a[0],b[0]));
  if(sty.length) h+=`<div class="card"><b>প্রশ্নের ধরন অনুযায়ী</b>`+sty.map(([k,v])=>{ const pc=Math.round(v.right*100/v.seen); return `<div style="margin:8px 0"><div class="row small" style="justify-content:space-between"><span>${esc(typeLabel(k))}</span><span>${toBn(pc)}%</span></div><div class="meter"><i class="${pc<50?'lo':pc<75?'md':''}" style="width:${pc}%"></i></div></div>`; }).join('')+'</div>';
  const ss=(r.sessions||[]).slice().reverse().slice(0,20);
  if(ss.length) h+=`<div class="card"><b>সাম্প্রতিক চর্চা ও টেস্ট</b>`+ss.map(x=>`<div class="chk"><span>${esc(x.label||'')}<div class="small muted">${esc(fmtDateTime(x.at))}${x.seconds?' · '+toBn(Math.round(x.seconds/60))+' মিনিট':''}</div></span><span class="n" style="font-size:15px;color:var(--ink)"><b>${toBn(+x.score||0)}/${toBn(+x.total||0)}</b></span></div>`).join('')+'</div>';
  if(!t.seen) h+='<div class="note">এখনো কোনো চর্চা হয়নি। প্রথম পাতা থেকে একটি অধ্যায় বেছে শুরু করো।</div>';
  $view.innerHTML=h;
}

// ───── অ্যাকাউন্ট ─────
function idFields(p){
  p=p||{};
  return `<label class="f">শ্রেণি</label><div class="chips" id="ac">${LEVELS.map(c=>`<button class="chip ${p.class===c?'on':''}" data-v="${c}">${c}</button>`).join('')}</div>
  <label class="f">বিভাগ</label><div class="chips" id="ag">${GROUPS.map(c=>`<button class="chip ${p.grp===c?'on':''}" data-v="${c}">${c}</button>`).join('')}</div>
  <label class="f" for="ar">রোল</label><input class="in" id="ar" inputmode="numeric" maxlength="12" value="${esc(p.roll?toBn(p.roll):'')}">`;
}
function idVals(){ return {class:chipVal('ac'),grp:chipVal('ag'),roll:toEn($('ar').value).replace(/\D/g,'')}; }
function idCheck(v,box){ const e=!v.class?'class':!v.grp?'group':!v.roll?'roll':null; if(e){ box.innerHTML=`<div class="badbox">${esc(ERR[e])}</div>`; return false; } return true; }
const lastId=()=>store.get('bc_lastid',{});
function viewLogin(){
  if(SES){ location.hash='#/me'; return; }
  $view.innerHTML=`<h2 class="h2">লগইন</h2><div class="card">${idFields(lastId())}
  <label class="f" for="ap">৪ অঙ্কের পিন</label><input class="in pin-in" id="ap" type="password" inputmode="numeric" maxlength="4" autocomplete="current-password">
  <button class="btn primary block" id="go" style="margin-top:16px">লগইন</button><div id="er" style="margin-top:10px"></div></div>
  <div class="row"><a class="btn ghost" href="#/reset">পিন ভুলে গেছ?</a><a class="btn ghost" href="#/register">নতুন অ্যাকাউন্ট</a></div>`;
  chipGroup('ac'); chipGroup('ag');
  $('ap').addEventListener('keydown',e=>{ if(e.key==='Enter') $('go').click(); });
  $('go').onclick=async()=>{
    const v=idVals(), er=$('er'); if(!idCheck(v,er)) return;
    v.pin=toEn($('ap').value).replace(/\D/g,''); if(v.pin.length!==4){ er.innerHTML=`<div class="badbox">${ERR.pin}</div>`; return; }
    $('go').disabled=true; er.innerHTML='<span class="spin"></span>';
    try{ const r=await rpcRetry('st_login',{p:v}); if(!r.ok) throw r.error;
      store.set('bc_lastid',{class:v.class,grp:v.grp,roll:v.roll}); setSes({token:r.token,me:r.me}); toast('স্বাগতম, '+r.me.name,'ok'); location.hash='#/'; }
    catch(e){ $('go').disabled=false; er.innerHTML=`<div class="badbox">${esc(errMsg(e))}</div>`; }
  };
}
function viewRegister(){
  if(SES){ location.hash='#/me'; return; }
  $view.innerHTML=`<h2 class="h2">অ্যাকাউন্ট খোলো</h2><div class="card">${idFields(lastId())}
  <label class="f" for="an">নাম</label><input class="in" id="an" maxlength="60" autocomplete="name">
  <label class="f" for="ad">জন্মতারিখ <span class="small muted">(পিন ভুলে গেলে লাগবে)</span></label><input class="in" id="ad" type="date" min="1990-01-01" max="2015-12-31">
  <label class="f" for="ap">৪ অঙ্কের একটি পিন বানাও</label><input class="in pin-in" id="ap" type="password" inputmode="numeric" maxlength="4" autocomplete="new-password">
  <label class="f" for="ap2">পিনটি আবার লেখো</label><input class="in pin-in" id="ap2" type="password" inputmode="numeric" maxlength="4" autocomplete="new-password">
  <div class="info" style="margin-top:14px"><b>জেনে রাখো:</b> তোমার চর্চার হিসাব — কত প্রশ্নের উত্তর দিয়েছ, কোন অধ্যায়ে কী ভুল হচ্ছে, কতক্ষণ চর্চা করেছ, কখন অ্যাপ খোলা ছিল — স্যার দেখতে পাবেন, যাতে দুর্বল জায়গায় সাহায্য করতে পারেন। অন্য শিক্ষার্থীরা তা দেখবে না।
  <label class="row" style="margin-top:8px;gap:8px"><input type="checkbox" id="aok" style="width:20px;height:20px"> বুঝেছি</label></div>
  <p class="small muted">পিন কাউকে বলবে না। একই রোলে অন্য কেউ যেন অ্যাকাউন্ট খুলতে না পারে, তাই নিজের সঠিক রোল দাও।</p>
  <button class="btn primary block" id="go">অ্যাকাউন্ট খোলো</button><div id="er" style="margin-top:10px"></div></div>`;
  chipGroup('ac'); chipGroup('ag');
  $('go').onclick=async()=>{
    const v=idVals(), er=$('er'); if(!idCheck(v,er)) return;
    v.name=$('an').value.trim(); v.dob=$('ad').value; v.pin=toEn($('ap').value).replace(/\D/g,'');
    const bad=!v.name?ERR.name:!/^\d{4}-\d{2}-\d{2}$/.test(v.dob)?'জন্মতারিখ দাও।':v.pin.length!==4?ERR.pin:v.pin!==toEn($('ap2').value).replace(/\D/g,'')?'দুইবারের পিন মেলেনি।':!$('aok').checked?'“বুঝেছি” ঘরে টিক দাও।':null;
    if(bad){ er.innerHTML=`<div class="badbox">${esc(bad)}</div>`; return; }
    $('go').disabled=true; er.innerHTML='<span class="spin"></span>';
    try{ const r=await rpcRetry('st_register',{p:v}); if(!r.ok) throw r.error;
      store.set('bc_lastid',{class:v.class,grp:v.grp,roll:v.roll}); setSes({token:r.token,me:r.me}); toast('অ্যাকাউন্ট খোলা হয়েছে','ok'); location.hash='#/'; }
    catch(e){ $('go').disabled=false; er.innerHTML=`<div class="badbox">${esc(errMsg(e))}</div>`; }
  };
}
function viewReset(){
  $view.innerHTML=`<h2 class="h2">পিন ভুলে গেছ?</h2><div class="card">${idFields(lastId())}
  <label class="f" for="ad">জন্মতারিখ (অ্যাকাউন্ট খোলার সময় যা দিয়েছিলে)</label><input class="in" id="ad" type="date">
  <label class="f" for="ap">নতুন ৪ অঙ্কের পিন</label><input class="in pin-in" id="ap" type="password" inputmode="numeric" maxlength="4" autocomplete="new-password">
  <button class="btn primary block" id="go" style="margin-top:16px">পিন বদলাও</button><div id="er" style="margin-top:10px"></div></div>
  <p class="small muted">জন্মতারিখও মনে না থাকলে স্যারকে বলো — তিনি নতুন পিন দিয়ে দেবেন।</p>`;
  chipGroup('ac'); chipGroup('ag');
  $('go').onclick=async()=>{
    const v=idVals(), er=$('er'); if(!idCheck(v,er)) return;
    v.dob=$('ad').value; v.pin=toEn($('ap').value).replace(/\D/g,'');
    if(!v.dob||v.pin.length!==4){ er.innerHTML=`<div class="badbox">জন্মতারিখ আর ৪ অঙ্কের নতুন পিন দাও।</div>`; return; }
    $('go').disabled=true; er.innerHTML='<span class="spin"></span>';
    try{ const r=await rpcRetry('st_reset_pin',{p:v}); if(!r.ok) throw r.error; toast('পিন বদলেছে। নতুন পিন দিয়ে লগইন করো।','ok'); location.hash='#/login'; }
    catch(e){ $('go').disabled=false; er.innerHTML=`<div class="badbox">${esc(errMsg(e))}</div>`; }
  };
}
function viewMe(){
  if(!SES){ location.hash='#/login'; return; }
  const me=SES.me;
  $view.innerHTML=`<h2 class="h2">আমার অ্যাকাউন্ট</h2><div class="card"><b style="font-size:19px">${esc(me.name)}</b>
  <div class="muted">${me.is_teacher?'শিক্ষকের নিজের চর্চা (ক্লাসের হিসাবে আসে না)':esc(me.class+' · '+me.grp+' · রোল '+toBn(me.roll))}</div></div>
  ${me.is_teacher?'':`<div class="card"><b>পিন বদলাও</b>
  <label class="f" for="po">এখনকার পিন</label><input class="in pin-in" id="po" type="password" inputmode="numeric" maxlength="4">
  <label class="f" for="pn">নতুন পিন</label><input class="in pin-in" id="pn" type="password" inputmode="numeric" maxlength="4">
  <button class="btn block" id="pc" style="margin-top:12px">বদলাও</button></div>
  <div class="info small">তোমার চর্চার হিসাব স্যার দেখতে পান, অন্য শিক্ষার্থীরা দেখে না।</div>`}
  <div class="card"><b>অ্যাপের পছন্দ</b>
    <label class="chk" style="border:0"><input type="checkbox" id="ssnd" ${SND.on?'checked':''}> উত্তর দিলে শব্দ ও কম্পন</label>
    <label class="chk" style="border:0"><input type="checkbox" id="sdark" ${themeNow()==='dark'?'checked':''}> রাতের রং (ডার্ক মোড)</label></div>
  <button class="btn danger block" id="lo" style="margin-top:14px">লগআউট</button>`;
  $('ssnd').onchange=e=>{ if(SND.on!==e.target.checked) sndToggle(); };
  $('sdark').onchange=e=>setTheme(e.target.checked?'dark':'light');
  const pc=$('pc'); if(pc) pc.onclick=async()=>{
    try{ const r=await call('st_change_pin',{p_token:tok(),p_old:toEn($('po').value),p_new:toEn($('pn').value)}); if(!r.ok) throw r.error; toast('পিন বদলেছে','ok'); $('po').value=''; $('pn').value=''; }
    catch(e){ toast(errMsg(e),'err'); }
  };
  $('lo').onclick=async()=>{ if(!(await confirmBox('লগআউট করবে?','আবার ঢুকতে রোল ও পিন লাগবে।','লগআউট','না'))) return; const t=tok(); setSes(null); rpc('st_logout',{p_token:t}).catch(()=>{}); location.hash='#/'; };
}

// ───── শিখি (শব্দশ্রেণি) ─────
function viewLearn(){
  $view.innerHTML=`<a href="#/ch/b_shobdo" class="small">← ব্যাকরণিক শব্দশ্রেণি</a><h2 class="h2">শিখি</h2><p class="muted small">প্রতিটি অধ্যায়ের শেষে ছোট অনুশীলনী আছে।</p>`+
  LESSONS.map(l=>`<a class="tile" href="#/learn/${encodeURIComponent(l.id)}"><div class="lnum">${l.no}</div><div><h3>${esc(l.title)}</h3><p><span class="ask">${esc(l.ask)}</span></p></div></a>`).join('');
}
function viewLesson(id){
  const i=LESSONS.findIndex(l=>l.id===id); if(i<0){ location.hash='#/learn'; return; }
  const L=LESSONS[i], prev=LESSONS[i-1], next=LESSONS[i+1];
  const isClass=CLASSES.includes(L.id);
  let h=`<div class="lesson"><div class="row" style="justify-content:space-between"><a href="#/learn" class="small">← সব অধ্যায়</a><span class="ask">${esc(L.ask)}</span></div>
  <h2 class="h2">${L.no}. ${esc(L.title)}</h2>
  <div class="card"><div class="def">${isClass?'<b>সংজ্ঞা: </b>':''}${esc(L.def)}</div>
  ${L.examples.length?`<div style="margin-top:8px"><b>উদাহরণ:</b>${L.examples.map(e=>`<div class="ex">${sentence(e)}</div>`).join('')}</div>`:''}
  ${L.exNote?`<p class="small muted">${esc(L.exNote)}</p>`:''}</div>`;
  if(L.points&&L.points.length) h+=`<div class="card"><b>${isClass?'চেনার উপায় ও বৈশিষ্ট্য':'মনে রাখো'}</b><ul>${L.points.map(p=>`<li>${p}</li>`).join('')}</ul></div>`;
  (L.groups||[]).forEach(g=>{ h+=`<div class="basis">${esc(g.basis)}</div>`; g.items.forEach(it=>{ h+=`<div class="sub"><h4>${esc(it.name)}</h4>${it.def?`<div class="d">${esc(it.def)}</div>`:''}${(it.ex||[]).map(e=>`<div class="e">• ${sentence(e)}</div>`).join('')}</div>`; }); });
  if(L.traps&&L.traps.length) h+=`<div class="basis">যেখানে ভুল হয়</div>`+L.traps.map(t=>`<div class="trap"><div>${esc(t[0])}</div><div>${esc(t[1])}</div><div class="why">💡 ${esc(t[2])}</div></div>`).join('');
  if(L.exam) h+=`<div class="examtip">📝 <b>পরীক্ষায়: </b>${esc(L.exam)}</div>`;
  h+=`<div class="card"><b>${isClass?'এই অধ্যায়ের ৫টি প্রশ্ন':'মিশ্র ১০টি প্রশ্ন'}</b><p class="small muted">প্রতিটি উত্তরের সঙ্গে সঙ্গে ঠিক-ভুল আর ব্যাখ্যা দেখবে।</p>
  <button class="btn primary block" id="lq">অনুশীলন শুরু করো</button></div>
  <div class="navq">${prev?`<a class="btn" href="#/learn/${encodeURIComponent(prev.id)}">← ${esc(prev.title)}</a>`:'<span></span>'}${next?`<a class="btn" href="#/learn/${encodeURIComponent(next.id)}">${esc(next.title)} →</a>`:''}</div></div>`;
  $view.innerHTML=h;
  $('lq').onclick=()=>startRun({label:isClass?L.title:'শব্দশ্রেণি',spec:{chapters:['b_shobdo'],cats:isClass?[L.id]:[],n:isClass?5:10},instant:true,kind:'practice',back:'#/learn/'+encodeURIComponent(id)});
}

// ───── শিখি (অধ্যায়ভিত্তিক, প্যানেল থেকে আমদানি করা পাঠ) ─────
const LCACHE={};
const rich=t=>esc(t==null?'':String(t)).replace(/&lt;(\/?)(b|i|u|br)&gt;/g,'<$1$2>');
async function viewLrn(ch,lid){
  if(!ch){ location.hash='#/'; return; }
  let list=LCACHE[ch];
  if(!list){ loading(); try{ if(!META) await ensureMeta(); list=await call('lessons_get',{p_chapter:ch}); if(!Array.isArray(list)) list=[]; LCACHE[ch]=list; }catch(e){ return failBox(e,'#/ch/'+encodeURIComponent(ch)); } }
  const c=chap(ch)||{name:''};
  if(!list.length){ $view.innerHTML=`<div class="card"><p>এই অধ্যায়ের শিখি অংশ এখনো যোগ হয়নি।</p><a class="btn" href="#/ch/${encodeURIComponent(ch)}">ফিরে যাও</a></div>`; return; }
  if(!lid){
    $view.innerHTML=`<a href="#/ch/${encodeURIComponent(ch)}" class="small">← ${esc(c.name)}</a><h2 class="h2">শিখি — ${esc(c.name)}</h2><p class="muted small">ক্রম অনুযায়ী পড়ো; প্রতিটি পাঠের শেষে ছোট অনুশীলনী আছে।</p>`+
      list.map(l=>`<a class="tile" href="#/lrn/${encodeURIComponent(ch)}/${encodeURIComponent(l.id)}"><div class="lnum">${esc(l.no||'')}</div><div><h3>${esc(l.title)}</h3><p><span class="ask">${esc(l.ask||'')}</span></p></div></a>`).join('');
    return;
  }
  const i=list.findIndex(l=>l.id===lid); if(i<0){ location.hash='#/lrn/'+encodeURIComponent(ch); return; }
  const L=list[i], prev=list[i-1], next=list[i+1], base='#/lrn/'+encodeURIComponent(ch)+'/';
  let h=`<div class="lesson"><div class="row" style="justify-content:space-between"><a href="#/lrn/${encodeURIComponent(ch)}" class="small">← সব পাঠ</a><span class="ask">${esc(L.ask||'')}</span></div>
  <h2 class="h2">${esc(L.no||'')}. ${esc(L.title)}</h2>
  <div class="card"><div class="def">${rich(L.def)}</div>
  ${(L.examples||[]).length?`<div style="margin-top:8px"><b>উদাহরণ:</b>${L.examples.map(e=>`<div class="ex">${sentence(e)}</div>`).join('')}</div>`:''}
  ${L.exNote?`<p class="small muted">${rich(L.exNote)}</p>`:''}</div>`;
  if(L.points&&L.points.length) h+=`<div class="card"><b>মনে রাখো</b><ul>${L.points.map(p=>`<li>${rich(p)}</li>`).join('')}</ul></div>`;
  (L.groups||[]).forEach(g=>{ h+=`<div class="basis">${esc(g.basis)}</div>`; (g.items||[]).forEach(it=>{ h+=`<div class="sub"><h4>${esc(it.name)}</h4>${it.def?`<div class="d">${rich(it.def)}</div>`:''}${(it.ex||[]).map(e=>`<div class="e">• ${sentence(e)}</div>`).join('')}</div>`; }); });
  if(L.traps&&L.traps.length) h+=`<div class="basis">যেখানে ভুল হয়</div>`+L.traps.map(t=>`<div class="trap"><div>${esc(t[0])}</div><div>${esc(t[1])}</div><div class="why">💡 ${esc(t[2])}</div></div>`).join('');
  if(L.exam) h+=`<div class="examtip">📝 <b>পরীক্ষায়: </b>${rich(L.exam)}</div>`;
  const pr=L.practice||{}, n=Math.min(Math.max(parseInt(pr.n)||10,1),50);
  const mixOn=pr.mix&&Array.isArray(pr.mix.ans)&&pr.mix.ans.length&&(+pr.mix.share>0);
  const mk=mixOn?Math.min(n-1,Math.max(1,Math.round(n*(+pr.mix.share)))):0;
  h+=`<div class="card"><b>এই পাঠের ${toBn(n)}টি প্রশ্ন</b><p class="small muted">${mk?`এর মধ্যে প্রায় ${toBn(mk)}টি এমন অন্য শ্রেণির প্রশ্ন, যেগুলো এই পাঠের সঙ্গে গুলিয়ে যায় — সাবধানে উত্তর দাও। `:''}প্রতিটি উত্তরের সঙ্গে সঙ্গে ঠিক-ভুল আর ব্যাখ্যা দেখবে।</p>
  <button class="btn primary block" id="lq">অনুশীলন শুরু করো</button></div>
  <div class="navq">${prev?`<a class="btn" href="${base+encodeURIComponent(prev.id)}">← ${esc(prev.title)}</a>`:'<span></span>'}${next?`<a class="btn" href="${base+encodeURIComponent(next.id)}">${esc(next.title)} →</a>`:''}</div></div>`;
  $view.innerHTML=h; window.scrollTo(0,0);
  $('lq').onclick=()=>startRun({label:L.title,spec:{chapters:[ch],ans:Array.isArray(pr.ans)?pr.ans:[],cats:Array.isArray(pr.cats)?pr.cats:[],types:Array.isArray(pr.types)?pr.types:[],kw:Array.isArray(pr.kw)?pr.kw:[],n},mix:mk?{ans:pr.mix.ans,n:mk}:null,instant:true,kind:'practice',back:base+encodeURIComponent(lid)});
}
