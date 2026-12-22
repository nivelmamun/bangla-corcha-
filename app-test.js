/* বাংলা চর্চা — শিক্ষার্থীর অ্যাপ · app-test.js
   স্যারের টেস্ট ও টেস্ট চলাকালীন সুরক্ষা
   ক্রম: app-core → app-game → app-home → app-run → app-me → app-test → app-main (index.html-এ এই ক্রমেই লোড হয়) */
'use strict';
// ───── স্যারের টেস্ট ─────
function viewTestJoin(){
  if(store.get('ss_active',null)){ location.hash='#/test/run'; return; }
  $view.innerHTML=`<h2 class="h2">স্যারের টেস্ট</h2>
  <div class="card"><label class="f" for="code">বোর্ডে লেখা কোড</label>
  <input class="in code-in" id="code" inputmode="numeric" maxlength="6" autocomplete="off" placeholder="••••••">
  <button class="btn primary block" id="chk" style="margin-top:14px">এগিয়ে যাও</button><div id="cerr" style="margin-top:10px"></div></div>
  <a class="btn block" href="#/mytests">📋 আমার টেস্টের ফল</a>`;
  const ci=$('code'); ci.focus();
  ci.addEventListener('keydown',e=>{ if(e.key==='Enter') $('chk').click(); });
  $('chk').onclick=async()=>{
    const code=toEn(ci.value).replace(/\D/g,''), ce=$('cerr');
    if(code.length!==6){ ce.innerHTML=`<div class="badbox">৬ অঙ্কের কোড লেখো।</div>`; return; }
    ce.innerHTML='<span class="spin"></span>';
    try{ const r=await rpcRetry('test_info',{p_code:code}); if(!r.ok) throw r.error; viewTestIdentity(code,r.test); }
    catch(e){ ce.innerHTML=`<div class="badbox">${esc(errMsg(e))}</div>`; }
  };
}
function viewTestIdentity(code,t){
  const me=SES&&SES.me, lk=lastId();
  const lockC=t.class_filter!=='সব', lockG=t.group_filter!=='সব', im=t.identity_mode;
  const cls=lockC?t.class_filter:lk.class, grp=lockG?t.group_filter:lk.grp;
  $view.innerHTML=`<h2 class="h2">${esc(t.title)}</h2>
  <div class="card small">📝 প্রশ্ন: <b>${toBn(t.num_questions)}টি</b> · ⏱️ সময়: <b>${toBn(t.duration_min)} মিনিট</b><br>
  ${t.timer_mode==='common'?'সবার সময় একসঙ্গে শেষ হবে। দেরিতে ঢুকলে সময় কম পাবে।':'তুমি প্রশ্ন দেখা শুরু করার মুহূর্ত থেকে তোমার সময় গোনা হবে।'}</div>
  <div class="card">${me?`<div>তুমি ঢুকছ: <b>${esc(me.name)}</b> <span class="muted">(${me.is_teacher?'শিক্ষক':esc(me.class+' · '+me.grp+' · রোল '+toBn(me.roll))})</span></div>
    <p class="small muted">টেস্ট বন্ধ হলে তোমার ভুলগুলো ভুলের খাতায় যোগ হবে।</p>`:`
    <label class="f">শ্রেণি</label><div class="chips" id="jc">${LEVELS.map(c=>`<button class="chip ${cls===c?'on':''}" data-v="${c}" ${lockC&&c!==t.class_filter?'disabled':''}>${c}</button>`).join('')}</div>
    <label class="f">বিভাগ</label><div class="chips" id="jg">${GROUPS.map(c=>`<button class="chip ${grp===c?'on':''}" data-v="${c}" ${lockG&&c!==t.group_filter?'disabled':''}>${c}</button>`).join('')}</div>
    ${im==='anonymous'?`<div class="note" style="margin-top:14px">এই টেস্টে নাম বা রোল লাগবে না।</div>`:`
    <label class="f" for="jr">রোল</label><input class="in" id="jr" inputmode="numeric" maxlength="12" value="${esc(lk.roll?toBn(lk.roll):'')}">
    <label class="f" for="jn">নাম</label><input class="in" id="jn" maxlength="60">
    <div id="rhint" class="small" style="margin-top:6px"></div>
    <p class="small muted" style="margin:10px 0 0">${im==='both'?'নাম ও রোল দুটোই লিখতে হবে।':'নাম অথবা রোল — অন্তত একটি লেখো।'} অ্যাকাউন্টে <a href="#/login">লগইন</a> করে ঢুকলে এসব লিখতে হয় না।</p>`}`}
    <button class="btn primary block" id="join" style="margin-top:16px">টেস্টে ঢোকো</button><div id="jerr" style="margin-top:10px"></div>
  </div><p class="small muted">টেস্ট শুরু হলে এই পাতা ছেড়ে অন্য অ্যাপে গেলে তা স্যারের তালিকায় উঠে যাবে।</p>`;
  const jr=$('jr'); let lt=null;
  function lookup(){
    if(!jr) return; clearTimeout(lt);
    lt=setTimeout(async()=>{ const hint=$('rhint'); if(!hint) return;
      const roll=toEn(jr.value).replace(/\D/g,''), c=chipVal('jc'), g=chipVal('jg');
      if(!roll||!c||!g){ hint.textContent=''; return; }
      try{ const r=await rpc('roster_name',{p_code:code,p_class:c,p_group:g,p_roll:roll}); if(!$('rhint')) return;
        if(r&&r.ok&&r.name){ const jn=$('jn'); if(!jn.value.trim()) jn.value=r.name; hint.innerHTML='✅ তালিকায় নাম পাওয়া গেছে: <b>'+esc(r.name)+'</b>'; } else hint.textContent=''; }catch(e){}
    },500);
  }
  if(!me){ chipGroup('jc',lookup); chipGroup('jg',lookup); if(jr){ jr.addEventListener('input',lookup); lookup(); } }
  $('join').onclick=async()=>{
    const je=$('jerr'), btn=$('join'); let p={code,d:DEV};
    if(me) p.s=tok();
    else{
      const c=chipVal('jc'), g=chipVal('jg');
      if(!c){ je.innerHTML=`<div class="badbox">${ERR.class}</div>`; return; }
      if(!g){ je.innerHTML=`<div class="badbox">${ERR.group}</div>`; return; }
      const name=im==='anonymous'?'':$('jn').value.trim(), roll=im==='anonymous'?'':toEn(jr.value).replace(/\D/g,'');
      if(im==='both'&&(!name||!roll)){ je.innerHTML=`<div class="badbox">${ERR.need_both}</div>`; return; }
      if(im==='either'&&!name&&!roll){ je.innerHTML=`<div class="badbox">${ERR.need_one}</div>`; return; }
      Object.assign(p,{class:c,grp:g,name:name||null,roll:roll||null});
      if(roll) store.set('bc_lastid',{class:c,grp:g,roll});
    }
    btn.disabled=true; je.innerHTML='<span class="spin"></span>';
    try{
      const r=await rpcRetry('join_test2',{p},{tries:6});
      if(!r.ok){ if(r.error==='class_mismatch') throw 'এই টেস্ট শুধু '+r.expected+' শ্রেণির জন্য।'; if(r.error==='group_mismatch') throw 'এই টেস্ট শুধু '+r.expected+' বিভাগের জন্য।'; throw r.error; }
      store.set('ss_active',{token:r.token,title:t.title});
      const my=store.get('ss_tests',[]); if(!my.find(x=>x.token===r.token)){ my.unshift({token:r.token,title:t.title,at:new Date().toISOString()}); store.set('ss_tests',my.slice(0,50)); }
      location.hash='#/test/run';
    }catch(e){ btn.disabled=false; je.innerHTML=`<div class="badbox">${esc(errMsg(e))}</div>`; }
  };
}
async function viewTestRun(){
  const act=store.get('ss_active',null);
  if(!act){ location.hash='#/test'; return; }
  if(!T||T.token!==act.token) T={token:act.token,title:act.title,state:'loading',answers:{},fix:{},cur:0,leaves:0,dirty:false};
  loading('টেস্ট খোলা হচ্ছে…');
  await loadAttempt();
}
async function loadAttempt(){
  let r;
  try{ r=await rpcRetry('get_attempt',{p_token:T.token},{tries:8}); }
  catch(e){ $view.innerHTML=`<div class="card"><p>${esc(errMsg(e))}</p><button class="btn primary" id="rt">আবার চেষ্টা করো</button></div>`; $('rt').onclick=loadAttempt; return; }
  if(!r.ok){ store.del('ss_active'); T=null; $view.innerHTML=`<div class="card"><p>এই টেস্টটি আর পাওয়া যাচ্ছে না (স্যার হয়তো মুছে দিয়েছেন বা নতুন করে দিতে বলেছেন)।</p><a class="btn" href="#/test">আবার কোড দাও</a></div>`; return; }
  T.title=r.title||T.title;
  if(r.state==='submitted') return showSubmitted();
  if(r.state==='waiting') return showWaiting(r);
  T.state='running'; T.items=r.items; T.deadline=Date.parse(r.deadline);
  T.info={name:r.name,roll:r.roll};
  const local=store.get('ss_ans_'+T.token,null);
  T.answers=Object.assign({},r.answers||{},local&&local.answers||{});
  // অপপ্রয়োগে সার্ভারে লক হওয়া বাছাই সবসময় অগ্রাধিকার পাবে
  Object.keys(r.answers||{}).forEach(k=>{ const v=r.answers[k]; if(v&&v.L) T.answers[k]=Object.assign({},T.answers[k],{L:true,p:v.p}); });
  T.leaves=Math.max(r.tab_leaves||0,local&&local.leaves||0);
  if(local&&JSON.stringify(local.answers||{})!==JSON.stringify(r.answers||{})){ T.dirty=true; saveSoon(200); }
  lock(true); renderTestQ(); startTick(testTick);
}
function showWaiting(r){
  lock(false); T.state='waiting';
  const startAt=Date.parse(r.starts_at);
  $view.innerHTML=`<div class="card center"><h2 style="margin-top:0">${esc(r.title)}</h2>
  <p>তুমি টেস্টে ঢুকেছ${r.name||r.roll?` — <b>${esc(r.name||'')}</b>${r.roll?' (রোল '+toBn(r.roll)+')':''}`:''}।</p>
  <p class="muted">প্রশ্ন খুলবে আর</p><div class="countdown" id="cd">--:--</div>
  <p class="small muted">${toBn(r.num_questions)}টি প্রশ্ন · ${toBn(r.duration_min)} মিনিট। এই পাতা খোলা রাখো।</p></div>`;
  const jitter=Math.random()*2500; let fired=false;
  startTick(()=>{ const left=startAt-serverNow(); const el=$('cd'); if(el) el.textContent=fmtClock(left); if(left<=-jitter&&!fired){ fired=true; stopTick(); loadAttempt(); } });
  clearTimeout(T.poll); T.poll=setTimeout(()=>{ if(T&&T.state==='waiting'){ stopTick(); loadAttempt(); } },30000);
}
function testTick(){
  if(!T||T.state!=='running') return;
  const left=T.deadline-serverNow(); const el=$('ttime');
  if(el){ el.textContent=fmtClock(left); el.classList.toggle('low',left<60000); }
  if(left<=0){ stopTick(); T.state='timeup'; renderTestQ(); toast('সময় শেষ! উত্তর জমা হচ্ছে…'); setTimeout(()=>submitTest(true),Math.random()*6000); }
}
function persistLocal(){ store.set('ss_ans_'+T.token,{answers:T.answers,leaves:T.leaves,at:Date.now()}); }
function saveSoon(ms){ clearTimeout(T.saveT); T.saveT=setTimeout(saveNow,ms==null?1200:ms); }
async function saveNow(){
  if(!T||T.state!=='running'||!T.dirty||T.saving) return;
  T.saving=true; setSave('saving'); const snap=JSON.stringify(T.answers);
  try{ const r=await rpc('save_answers',{p_token:T.token,p_answers:T.answers,p_tab_leaves:T.leaves});
    if(r&&r.ok){ if(JSON.stringify(T.answers)===snap) T.dirty=false; if(r.deadline) T.deadline=Date.parse(r.deadline); setSave('ok'); }
    else if(r&&(r.error==='submitted'||r.error==='time')) T.dirty=false; else setSave('err'); }
  catch(e){ setSave('err'); }
  T.saving=false;
  if(T&&T.dirty&&T.state==='running') saveSoon(4000+Math.random()*3000);
}
function setSave(s){ const el=$('sv'); if(el) el.textContent=s==='saving'?'সংরক্ষণ হচ্ছে…':s==='ok'?'✓ সংরক্ষিত':'⚠ ইন্টারনেট নেই — উত্তর ফোনে রাখা আছে'; }
function renderTestQ(){
  const n=T.items.length, q=T.items[T.cur], off=T.state!=='running';
  const done=T.items.filter((x,j)=>isAns(x,T.answers[j])).length;
  $view.innerHTML=`<div class="bar"><div><div class="s">${esc(T.title)}</div><div class="savebadge" id="sv">${T.dirty?'':'✓ সংরক্ষিত'}</div></div>
    <div style="text-align:right"><div class="t" id="ttime">${fmtClock(T.deadline-serverNow())}</div><div class="s">${toBn(done)}/${toBn(n)} উত্তর</div></div></div>
  ${dotsHTML(T.items,j=>isAns(T.items[j],T.answers[j])?'done':'',T.cur)}
  <div class="card"><div class="qhead"><span>প্রশ্ন ${toBn(T.cur+1)} / ${toBn(n)}${q.marks>1?` · মান ${toBn(q.marks)}`:''}</span>${T.info&&(T.info.name||T.info.roll)?`<span>${esc(T.info.name||'')}${T.info.roll?' · রোল '+toBn(T.info.roll):''}</span>`:''}</div>
  <div id="qbox">${qView(q,T.answers[T.cur],null,{off,fix:T.fix[T.cur]})}</div></div>
  <div class="navq"><button class="btn" id="pv" ${T.cur===0?'disabled':''}>← আগের</button>${T.cur<n-1?`<button class="btn" id="nx">পরের →</button>`:''}</div>
  <button class="btn acc block" id="sub" style="margin-top:12px" ${off?'disabled':''}>${off?'জমা হচ্ছে…':'জমা দাও'}</button>
  ${T.leaves?`<p class="small center" style="color:var(--bad)">তুমি ${toBn(T.leaves)} বার টেস্ট ছেড়ে অন্য অ্যাপে গিয়েছ — স্যার এটা দেখতে পাবেন।</p>`:''}`;
  $('qbox').onclick=testClick;
  $view.querySelector('.dots').onclick=e=>{ const b=e.target.closest('[data-go]'); if(b){ T.cur=+b.dataset.go; renderTestQ(); } };
  $('pv').onclick=()=>{ T.cur--; renderTestQ(); };
  const nx=$('nx'); if(nx) nx.onclick=()=>{ T.cur++; renderTestQ(); };
  $('sub').onclick=async()=>{ const left=n-done;
    if(await confirmBox('জমা দেবে?',left>0?`${toBn(left)}টি প্রশ্নের উত্তর দাওনি। জমা দিলে আর বদলানো যাবে না।`:'জমা দিলে আর বদলানো যাবে না।','জমা দাও','ফিরে যাও')) submitTest(false); };
  const a=T.answers[T.cur];
  if(q.kind==='fix'&&a&&a.L&&!T.fix[T.cur]&&!off) lockFix(T.cur,a.p);
}
async function lockFix(i,picks){
  try{ const r=await rpcRetry('attempt_fix_opts',{p_token:T.token,p_i:i,p_picks:picks}); if(!r.ok) throw r.error||'server';
    T.fix[i]=r.opts; T.answers[i]=Object.assign({c:{}},T.answers[i],{L:true,p:r.p}); persistLocal(); }
  catch(e){ toast(errMsg(e),'err'); if(T.answers[i]&&!T.fix[i]) T.answers[i].L=false; }
  if(T&&T.state==='running'&&T.cur===i) renderTestQ();
}
function testClick(e){
  if(!T||T.state!=='running') return;
  const b=e.target.closest('button'); if(!b||b.disabled) return;
  const i=T.cur, q=T.items[i], n=T.items.length;
  const changed=()=>{ T.dirty=true; persistLocal(); saveSoon(); };
  if(b.dataset.act==='lock'){ const a=T.answers[i]; a.L=true; renderTestQ(); return; }
  if(b.dataset.t!=null){
    const t=+b.dataset.t;
    if(q.kind==='pick'){ const s=Array.isArray(T.answers[i])?T.answers[i].slice():[]; const k=s.indexOf(t);
      if(k>=0) s.splice(k,1); else { if(s.length>=q.n){ toast('সর্বোচ্চ '+toBn(q.n)+'টি বাছাই করা যাবে।','err'); return; } s.push(t); }
      T.answers[i]=s; }
    else if(q.kind==='fix'){ const a=T.answers[i]||{p:[],c:{}}; if(a.L) return; const s=(a.p||[]).slice(), k=s.indexOf(t);
      if(k>=0) s.splice(k,1); else { if(s.length>=q.n){ toast('সর্বোচ্চ '+toBn(q.n)+'টি অংশ চিহ্নিত করা যাবে।','err'); return; } s.push(t); }
      T.answers[i]={p:s,c:{}}; }
    changed(); return renderTestQ();
  }
  if(b.dataset.f!=null){ const a=T.answers[i]; a.c=Object.assign({},a.c,{[b.dataset.f]:b.dataset.a}); changed(); return renderTestQ(); }
  if(b.dataset.a!=null){
    if(q.kind==='two'){ const a=Object.assign({},T.answers[i]||{}); a[b.dataset.s]=b.dataset.a; T.answers[i]=a; changed(); return renderTestQ(); }
    T.answers[i]=b.dataset.a; changed(); renderTestQ();
    if(i<n-1) setTimeout(()=>{ if(T&&T.state==='running'&&T.cur===i){ T.cur++; renderTestQ(); } },300);
  }
}
async function submitTest(auto){
  if(!T||T.submitting) return;
  T.submitting=true; T.state='submitting'; stopTick();
  loading('উত্তর জমা হচ্ছে… পাতা বন্ধ কোরো না।');
  try{
    const r=await rpcRetry('submit_attempt',{p_token:T.token,p_answers:T.answers,p_tab_leaves:T.leaves},{tries:8});
    if(!r||!r.ok) throw (r&&r.error)||'server';
    store.del('ss_ans_'+T.token); store.del('ss_active');
    const tk=T.token; T=null; lock(false); renderResult(r,tk);
  }catch(e){
    T.submitting=false; T.state='running';
    $view.innerHTML=`<div class="card"><p>${esc(errMsg(e))}</p><p class="small muted">তোমার উত্তর ফোনে রাখা আছে। সংযোগ পেলে আবার চাপো।</p><button class="btn primary block" id="rt">আবার জমা দাও</button></div>`;
    $('rt').onclick=()=>submitTest(auto);
  }
}
async function showSubmitted(){
  const tk=T.token; store.del('ss_ans_'+tk); store.del('ss_active'); T=null; lock(false);
  try{ const r=await rpcRetry('get_result',{p_token:tk}); renderResult(r,tk); }
  catch(e){ $view.innerHTML=`<div class="card"><p>টেস্ট জমা হয়েছে। ফল দেখতে পরে “আমার টেস্টের ফল” খোলো।</p></div>`; }
}
function renderResult(r,tk){
  let h=`<div class="card score"><div class="muted">${esc(r.title||'')}</div>`;
  if(r.show_score&&r.score!=null) h+=`<div class="big">${toBn(r.score)}/${toBn(r.total)}</div><div class="stat"><span class="ok">সঠিক ${toBn(r.correct)}</span><span class="bad">ভুল ${toBn(r.wrong)}</span><span class="bl">ফাঁকা ${toBn(r.blank)}</span></div>`;
  else h+=`<div style="font-size:22px;font-weight:700;color:var(--pri)">✅ জমা হয়েছে</div><p class="muted">নম্বর দেখা যাবে স্যার টেস্ট বন্ধ করার পর।</p>`;
  if(r.auto) h+=`<p class="small muted">সময় শেষ হওয়ায় বা স্যার টেস্ট বন্ধ করায় তোমার দেওয়া উত্তরগুলো স্বয়ংক্রিয়ভাবে জমা হয়েছে।</p>`;
  h+='</div>';
  if(r.closed&&r.details){
    h+='<h3 class="h2">প্রশ্ন ও ব্যাখ্যা</h3>'+r.details.map((d,i)=>{ const res={g:d.g,key:Object.assign({answer:d.answer,sub:d.sub,explain:d.explain},d.key)};
      return `<div class="res ${resState(d,res)||'b'}" data-q="${d.id}"><div class="small muted">প্রশ্ন ${toBn(i+1)}${d.board?' · '+esc(d.board):''}</div>${qView(d,d.yours,res,{off:true})}</div>`; }).join('');
  } else h+=`<div class="note">সঠিক উত্তর ও ব্যাখ্যা দেখা যাবে স্যার টেস্ট বন্ধ করার পর। তখন “আমার টেস্টের ফল” থেকে দেখে নিয়ো।</div><button class="btn block" id="rf" style="margin-top:12px">🔄 আবার দেখো</button>`;
  h+=`<a class="btn primary block" href="#/" style="margin-top:12px">প্রথম পাতায় যাও</a>`;
  $view.innerHTML=h;
  const rf=$('rf'); if(rf) rf.onclick=()=>viewMyResult(tk);
  $view.querySelectorAll('[data-act="report"]').forEach(b=>b.onclick=()=>reportQ(+b.closest('[data-q]').dataset.q));
}
async function viewMyTests(){
  let my=store.get('ss_tests',[]).slice();
  $view.innerHTML=`<h2 class="h2">আমার টেস্টের ফল</h2><div id="mt"><span class="spin"></span></div>`;
  if(SES){ try{ const r=await call('my_tests',{p_token:tok()}); if(r&&r.ok) r.items.forEach(x=>{ if(!my.find(y=>y.token===x.token)) my.push({token:x.token,title:x.title,at:x.at}); }); }catch(e){} }
  my.sort((a,b)=>String(b.at).localeCompare(String(a.at)));
  $('mt').innerHTML=my.length?my.map(x=>`<a class="tile" href="#/mytests/${esc(x.token)}"><div class="ic" style="background:var(--blue-soft)">📋</div><div><h3>${esc(x.title)}</h3><p>${esc(fmtDateTime(x.at))}</p></div></a>`).join(''):'<p class="muted">এখনো কোনো টেস্ট দাওনি।</p>';
}
async function viewMyResult(tk){
  loading();
  try{ const r=await rpcRetry('get_result',{p_token:tk});
    if(!r.ok){ if(r.error==='not_submitted'){ store.set('ss_active',{token:tk,title:''}); location.hash='#/test/run'; return; } $view.innerHTML='<div class="card"><p>এই টেস্টটি আর পাওয়া যাচ্ছে না।</p></div>'; return; }
    renderResult(r,tk);
  }catch(e){ failBox(e,'#/mytests'); }
}

// ───── টেস্ট চলাকালীন সুরক্ষা ─────
document.addEventListener('visibilitychange',()=>{
  if(!T||T.state!=='running') return;
  if(document.visibilityState==='hidden'){ T.leaves++; T.dirty=true; persistLocal(); saveNow(); }
  else { toast('টেস্ট চলাকালীন অন্য অ্যাপে গিয়েছিলে — স্যার এটা দেখতে পাবেন।','err'); renderTestQ(); saveSoon(300); }
});
window.addEventListener('beforeunload',e=>{ if(T&&T.state==='running'){ persistLocal(); e.preventDefault(); e.returnValue=''; } else if(R&&!R.done){ e.preventDefault(); e.returnValue=''; } });
setInterval(()=>{ if(T&&T.state==='running'&&T.dirty) saveNow(); },20000);
