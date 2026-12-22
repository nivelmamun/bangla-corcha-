/* বাংলা চর্চা — শিক্ষার্থীর অ্যাপ · app-home.js
   প্রথম পাতা, পত্র, অধ্যায়, নিজের মতো টেস্ট, মডেল টেস্ট
   ক্রম: app-core → app-game → app-home → app-run → app-me → app-test → app-main (index.html-এ এই ক্রমেই লোড হয়) */
'use strict';
// ───── প্রথম পাতা ─────
function viewHome(){
  const act=store.get('ss_active',null);
  const me=SES&&SES.me;
  const gs=gameState();
  $view.innerHTML=`
  ${META&&META.notice?`<div class="card" style="border-color:var(--acc);background:var(--acc-soft)"><b>📢 নোটিশ</b><div style="margin-top:4px;white-space:pre-line">${esc(META.notice)}</div></div>`:''}
  ${act?`<a class="tile" href="#/test/run" style="border-color:var(--acc);background:var(--acc-soft)"><div class="ic" style="background:var(--card)">⏳</div><div><h3>তোমার টেস্ট চলছে</h3><p>${esc(act.title||'')} — ফিরে যেতে চাপো</p></div></a>`:''}
  ${heroHTML(gs)}
  ${me?'':`<div class="card"><b>নিজের অ্যাকাউন্ট খোলো</b><p class="small muted" style="margin:4px 0 10px">অ্যাকাউন্ট থাকলে তোমার ভুলগুলো অধ্যায় ধরে “ভুলের খাতা”য় জমা থাকবে, পয়েন্ট-ব্যাজ হারাবে না, আর কোন অধ্যায়ে কতটা এগোলে তা দেখতে পাবে। অ্যাকাউন্ট ছাড়াও চর্চা করা যায়।</p>
    <div class="row"><a class="btn primary" href="#/register">অ্যাকাউন্ট খোলো</a><a class="btn" href="#/login">লগইন</a></div></div>`}
  <a class="tile" href="#/p1"><div class="ic" style="background:var(--pri-soft)">📘</div><div><h3>বাংলা প্রথম পত্র</h3><p>গদ্য, কবিতা, উপন্যাস ও নাটক — শিখি, বহুনির্বাচনি, জ্ঞানমূলক, অনুধাবন</p></div><div class="rt">›</div></a>
  <a class="tile" href="#/p2"><div class="ic" style="background:var(--acc-soft)">📗</div><div><h3>বাংলা দ্বিতীয় পত্র</h3><p>ব্যাকরণ — সমাস, প্রত্যয়, শব্দশ্রেণি, বানান, অপপ্রয়োগ…</p></div><div class="rt">›</div></a>
  <div class="tiles2">
    <a class="tile" href="#/model"><div class="ic" style="background:var(--blue-soft)">📝</div><div><h3>মডেল টেস্ট</h3><p>বোর্ডের অনুপাতে প্রশ্ন</p></div></a>
    <a class="tile" href="#/build"><div class="ic" style="background:var(--plum-soft)">🧩</div><div><h3>নিজের মতো টেস্ট</h3><p>অধ্যায়, ধরন, সময় বেছে নাও</p></div></a>
    <a class="tile" href="#/wb" id="hwb"><div class="ic" style="background:var(--bad-soft)">📕</div><div><h3>ভুলের খাতা</h3><p id="hwbn">${me?'ভুলগুলো আবার দাও':'লগইন করলে জমা থাকবে'}</p></div></a>
    <a class="tile" href="#/test"><div class="ic" style="background:var(--gold-soft)">🔑</div><div><h3>স্যারের টেস্ট</h3><p>বোর্ডে লেখা কোড দিয়ে ঢোকো</p></div></a>
  </div>
  <a class="tile" href="#/progress"><div class="ic" style="background:var(--pri-soft)">🏅</div><div><h3>আমার ব্যাজ ও অগ্রগতি</h3><p>${toBn(badgeList(gs).filter(b=>b.on).length)}/${toBn(BADGES.length)}টি ব্যাজ পেয়েছ${me?' — অধ্যায়ভিত্তিক হিসাবও দেখো':''}</p></div><div class="rt">›</div></a>`;
  bindHero();
  const firstTime=store.get('bc_badges_seen',null)===null;
  if(me){
    refreshWB().then(w=>{ const b=$('hwbn'); if(b&&w&&w.total) b.textContent=toBn(w.total)+'টি ভুল জমা আছে'; });
    loadProg().then(p=>{ if(!p||location.hash.replace(/^#\/?/,'')!=='') return; const h=$('hero'); if(h){ h.outerHTML=heroHTML(gameState()); bindHero(); } checkBadges(null,firstTime); });
  } else checkBadges(gs,firstTime);
}

// ───── পত্র ও অধ্যায় ─────
function viewPaper(paper){
  const sc=scope();
  $view.innerHTML=`<h2 class="h2">বাংলা ${paper===1?'প্রথম':'দ্বিতীয়'} পত্র</h2>
  <div class="card"><div class="lab" style="margin-bottom:6px">কোন পরীক্ষার প্রস্তুতি নিচ্ছ?</div>${scopeHTML(sc)}
  <button class="btn primary block" id="mix" style="margin-top:12px">এই সিলেবাসে মিশ্র টেস্ট দাও</button></div>
  <div id="chl"></div>`;
  const draw=s=>{
    const list=chaptersOf(paper,s);
    const parts=paper===1?['gadya','kobita','upanyas','natok']:['byakoron'];
    let h='';
    parts.forEach(p=>{ const cs=list.filter(c=>c.part===p); if(!cs.length) return;
      if(paper===1) h+=`<div class="h3">${PARTS[p]}</div>`;
      h+=cs.map(c=>{ const n=qCount(c), w=WB&&WB.by[c.id];
        return `<a class="tile ${n?'':'dim'}" href="#/ch/${encodeURIComponent(c.id)}"><div><h3>${esc(c.name)}</h3><p>${c.author?esc(c.author)+' · ':''}${n?toBn(n)+'টি প্রশ্ন':'প্রশ্ন যোগ হচ্ছে'}</p></div>
        <div class="rt">${s.cum&&c.exam!==s.exam?`<span class="tag">${EXN[c.exam]}</span>`:''}${w?`<div><span class="tag r">ভুল ${toBn(w)}</span></div>`:''}</div></a>`; }).join('');
    });
    $('chl').innerHTML=h||'<p class="muted">এই বাছাইয়ে কোনো অধ্যায় নেই।</p>';
  };
  draw(sc);
  bindScope(()=>viewPaper(paper));
  $('mix').onclick=()=>{
    const s=scope(); const ids=chaptersOf(paper,s).filter(c=>qCount(c)).map(c=>c.id);
    if(!ids.length){ toast('এই সিলেবাসে এখনো প্রশ্ন যোগ হয়নি।','err'); return; }
    store.set('bc_build',Object.assign(buildDefaults(),{chapters:ids,types:paper===1?['mcq:general','mcq:multi','mcq:stim']:[],alloc:paper===1?'weight':'equal'}));
    location.hash='#/build';
  };
  if(SES&&!WB) refreshWB().then(()=>{ if(location.hash==='#/p'+paper) draw(scope()); });
}

function viewChapter(id){
  const c=chap(id); if(!c){ location.hash='#/'; return; }
  const keys=Object.keys(c.counts||{}).sort(typeSort);
  const total=qCount(c);
  const w=WB&&WB.by[id];
  $view.innerHTML=`<a href="#/p${c.paper}" class="small">← বাংলা ${c.paper===1?'প্রথম':'দ্বিতীয়'} পত্র</a>
  <h2 class="h2" style="margin-top:6px">${esc(c.name)}</h2>
  <p class="muted small" style="margin:-4px 0 6px">${c.author?esc(c.author)+' · ':''}${PARTS[c.part]} · <span class="tag">${EXN[c.exam]} পরীক্ষা</span></p>
  ${id!=='b_shobdo'&&(META.learn||[]).includes(id)?`<a class="tile" href="#/lrn/${encodeURIComponent(id)}"><div class="ic" style="background:var(--pri-soft)">📖</div><div><h3>শিখি</h3><p>নিয়ম, উদাহরণ আর বোর্ডের ফাঁদ — ধাপে ধাপে, প্রতিটির শেষে অনুশীলন</p></div><div class="rt">›</div></a>`:''}
  ${id==='b_shobdo'?`<a class="tile" href="#/learn"><div class="ic" style="background:var(--pri-soft)">📖</div><div><h3>শিখি</h3><p>আটটি শব্দশ্রেণির সংজ্ঞা, উপশ্রেণি, উদাহরণ আর বোর্ডের ফাঁদ</p></div></a>`:''}
  <div id="wbc">${w?`<a class="tile" href="#/wb/${encodeURIComponent(id)}" style="border-color:var(--bad-line)"><div class="ic" style="background:var(--bad-soft)">📕</div><div><h3>এই অধ্যায়ে তোমার ভুল ${toBn(w)}টি</h3><p>উত্তর দেখো বা শুধু ভুলগুলো আবার দাও</p></div></a>`:''}</div>
  ${total?`<div class="card"><b>অনুশীলন</b><p class="small muted" style="margin:2px 0 8px">প্রতিটি উত্তরের সঙ্গে সঙ্গে ঠিক-ভুল আর ব্যাখ্যা দেখবে। একবারে ১০টি করে প্রশ্ন আসবে; আগে না-দেখা প্রশ্ন আগে।</p>
    ${keys.map(k=>`<button class="tile" data-k="${esc(k)}" style="margin:8px 0;padding:11px 14px"><div><h3 style="font-size:17px">${esc(typeLabel(k))}</h3><p>${toBn(c.counts[k])}টি ${k.startsWith('card')?'কার্ড':'প্রশ্ন'}</p></div><div class="rt">▶</div></button>`).join('')}
    ${keys.length>1?`<button class="btn primary block" data-k="" style="margin-top:6px">সব ধরন মিলিয়ে ১০টি</button>`:''}
    <label class="row small" style="margin-top:10px;gap:8px"><input type="checkbox" id="bo" style="width:20px;height:20px"> শুধু বোর্ড প্রশ্ন</label></div>
  <a class="btn block" href="#/build" id="cb">🧩 এই অধ্যায় দিয়ে নিজের মতো টেস্ট</a>`
  :`<div class="note">এই অধ্যায়ের প্রশ্ন শিগগিরই যোগ হবে।</div>`}`;
  $view.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{
    const k=b.dataset.k;
    const spec={chapters:[id],n:10,board_only:$('bo').checked};
    if(k) spec.types=[k]; else spec.types=keys.filter(x=>!x.startsWith('card'));
    startRun({label:c.name+(k?' · '+typeLabel(k):''),spec,instant:true,kind:'practice',back:'#/ch/'+encodeURIComponent(id)});
  });
  const cb=$('cb'); if(cb) cb.onclick=()=>store.set('bc_build',Object.assign(buildDefaults(),{chapters:[id]}));
  if(SES&&!WB) refreshWB().then(()=>{ const n=WB&&WB.by[id]; if(n&&$('wbc')) viewChapter(id); });
}

// ───── নিজের মতো টেস্ট ─────
const buildDefaults=()=>({chapters:[],types:[],n:20,timeMin:0,instant:false,board:false,alloc:'weight'});
function viewBuild(){
  const B=Object.assign(buildDefaults(),store.get('bc_build',{}));
  const sc=scope();
  let h=`<h2 class="h2">নিজের মতো টেস্ট</h2>
  <div class="card"><b>১. অধ্যায় বাছাই</b> <span class="small muted" id="chn"></span>
    <div style="margin-top:8px">${scopeHTML(sc)}</div>
    <div class="row" style="margin-top:10px"><button class="btn sm" id="s1">১ম পত্রের অধ্যায়</button><button class="btn sm" id="s2">২য় পত্রের অধ্যায়</button><button class="btn sm ghost" id="s0">সব খালি</button></div>
    <div id="chs" style="margin-top:8px">`;
  [1,2].forEach(p=>{
    h+=`<div class="h3">বাংলা ${p===1?'প্রথম':'দ্বিতীয়'} পত্র</div>`;
    visCh().filter(c=>c.paper===p).forEach(c=>{ const n=qCount(c);
      h+=`<label class="chk"><input type="checkbox" value="${esc(c.id)}" ${B.chapters.includes(c.id)?'checked':''} ${n?'':'disabled'}><span>${esc(c.name)}</span><span class="n">${EXN[c.exam]} · ${n?toBn(n):'—'}</span></label>`; });
  });
  h+=`</div></div>
  <div class="card" id="bsubc" style="display:none"><b>উপবিভাগ বাছাই</b> <span class="small muted">(ঐচ্ছিক — কিছু না বাছলে পুরো অধ্যায়)</span><p class="small muted" style="margin:4px 0 0">যেটুকু পড়েছ শুধু সেটুকু থেকে প্রশ্ন নিতে চাইলে বাছাই করো।</p><div class="chips" id="bsub" style="margin-top:8px"></div></div>
  <div class="card"><b>২. প্রশ্নের ধরন</b> <span class="small muted">(কিছু না বাছলে সব ধরন)</span><div class="chips" id="bt" style="margin-top:8px"></div></div>
  <div class="card"><b>৩. প্রশ্নসংখ্যা ও সময়</b>
    <label class="f">কয়টি প্রশ্ন</label><div class="row"><div class="chips" id="bn">${[10,20,30,50].map(n=>`<button class="chip ${B.n===n?'on':''}" data-v="${n}">${toBn(n)}</button>`).join('')}</div><input class="in num" id="bnn" inputmode="numeric" value="${toBn(B.n)}" aria-label="প্রশ্নসংখ্যা"></div>
    <label class="f">সময় (মিনিট)</label><div class="row"><div class="chips" id="bm">${[[0,'সময় ছাড়া'],[10,'১০'],[20,'২০'],[30,'৩০']].map(([v,t])=>`<button class="chip ${B.timeMin===v?'on':''}" data-v="${v}">${t}</button>`).join('')}</div><input class="in num" id="bmm" inputmode="numeric" value="${B.timeMin?toBn(B.timeMin):''}" placeholder="অন্য" aria-label="সময়"></div>
    <label class="f">ফল কখন দেখবে</label><div class="chips" id="bi"><button class="chip ${!B.instant?'on':''}" data-v="0">পরীক্ষার মতো — শেষে একসঙ্গে</button><button class="chip ${B.instant?'on':''}" data-v="1">প্রতি প্রশ্নের পরেই</button></div>
    <label class="f">অধ্যায়ের মধ্যে প্রশ্ন ভাগ</label><div class="chips" id="ba"><button class="chip ${B.alloc!=='equal'?'on':''}" data-v="weight">বোর্ডের গুরুত্ব অনুযায়ী</button><button class="chip ${B.alloc==='equal'?'on':''}" data-v="equal">সব অধ্যায়ে সমান</button></div>
    <label class="row small" style="margin-top:12px;gap:8px"><input type="checkbox" id="bb" ${B.board?'checked':''} style="width:20px;height:20px"> শুধু বোর্ড প্রশ্ন</label>
    <button class="btn primary block" id="go" style="margin-top:16px">শুরু করো</button>
  </div>`;
  $view.innerHTML=h;
  const boxes=()=>Array.from($view.querySelectorAll('#chs input[type=checkbox]'));
  const sel=()=>boxes().filter(b=>b.checked).map(b=>b.value);
  const drawTypes=()=>{
    const ids=sel(); $('chn').textContent=ids.length?'('+toBn(ids.length)+'টি বাছাই)':'';
    const keys=new Set(); ids.forEach(id=>{ const c=chap(id); Object.keys(c.counts||{}).forEach(k=>{ if(!k.startsWith('card')) keys.add(k); }); });
    const cur=new Set(chipVals('bt').length?chipVals('bt'):B.types);
    $('bt').innerHTML=Array.from(keys).sort(typeSort).map(k=>`<button class="chip ${cur.has(k)?'on':''}" data-v="${esc(k)}">${esc(typeLabel(k))}</button>`).join('')||'<span class="small muted">আগে অধ্যায় বাছাই করো</span>';
  };
  const drawSub=async()=>{ const ids=sel(), box=$('bsubc');
    if(ids.length!==1||!(META.learn||[]).includes(ids[0])){ box.style.display='none'; $('bsub').innerHTML=''; return; }
    const ch=ids[0]; let list=LCACHE[ch]; if(!list){ try{ list=await call('lessons_get',{p_chapter:ch}); LCACHE[ch]=Array.isArray(list)?list:[]; list=LCACHE[ch]; }catch(e){ list=[]; } }
    if(sel().length!==1||sel()[0]!==ch) return;
    const hasF=l=>l.practice&&['ans','kw','cats'].some(k=>Array.isArray(l.practice[k])&&l.practice[k].length); const subs=list.filter(hasF);
    if(!subs.length){ box.style.display='none'; return; }
    const cur=new Set((B.subs&&B.subs[ch])||[]);
    $('bsub').innerHTML=subs.map(l=>`<button class="chip ${cur.has(l.id)?'on':''}" data-v="${esc(l.id)}">${esc(l.title)}</button>`).join(''); box.style.display=''; };
  const subAns=()=>{ const ids=sel(); if(ids.length!==1||$('bsubc').style.display==='none') return null; const ch=ids[0], v=chipVals('bsub'); if(!v.length) return null;
    const U={ans:new Set(),kw:new Set(),cats:new Set()}; (LCACHE[ch]||[]).filter(l=>v.includes(l.id)).forEach(l=>['ans','kw','cats'].forEach(k=>(l.practice[k]||[]).forEach(a=>U[k].add(a)))); return {ch,ids:v,ans:[...U.ans],kw:[...U.kw],cats:[...U.cats]}; };
  chipMulti('bsub');
  $('chs').addEventListener('change',drawSub); drawSub();
  $('chs').addEventListener('change',drawTypes);
  chipMulti('bt');
  const fill=p=>{ const s=scope(); boxes().forEach(b=>{ const c=chap(b.value); if(c.paper===p&&!b.disabled) b.checked=inScope(c,s); }); drawTypes(); };
  $('s1').onclick=()=>fill(1); $('s2').onclick=()=>fill(2);
  $('s0').onclick=()=>{ boxes().forEach(b=>b.checked=false); drawTypes(); };
  bindScope(()=>{});
  chipGroup('bn',v=>{ $('bnn').value=toBn(v); }); chipGroup('bm',v=>{ $('bmm').value=+v?toBn(v):''; }); chipGroup('bi'); chipGroup('ba');
  $('bnn').oninput=()=>$view.querySelectorAll('#bn .chip').forEach(c=>c.classList.remove('on'));
  $('bmm').oninput=()=>$view.querySelectorAll('#bm .chip').forEach(c=>c.classList.remove('on'));
  drawTypes();
  $('go').onclick=()=>{
    const ids=sel();
    if(!ids.length){ toast('অন্তত একটি অধ্যায় বাছাই করো।','err'); return; }
    const n=Math.min(100,Math.max(1,parseInt(toEn($('bnn').value),10)||20));
    const tm=Math.min(300,Math.max(0,parseInt(toEn($('bmm').value),10)||0));
    const sa=subAns(); const subs=Object.assign({},B.subs||{}); if(ids.length===1&&$('bsubc').style.display!=='none') subs[ids[0]]=sa?sa.ids:[];
    const S={chapters:ids,types:chipVals('bt'),n,timeMin:tm,instant:chipVal('bi')==='1',board:$('bb').checked,alloc:chipVal('ba')||'weight',subs};
    store.set('bc_build',S);
    let label=ids.length===1?chap(ids[0]).name:'নিজের মতো টেস্ট';
    if(sa){ const t=(LCACHE[sa.ch]||[]).filter(l=>sa.ids.includes(l.id)).map(l=>l.title.replace(/\s*সমাস$/,'').replace(/^.*?:\s*/,'')); label+=' — '+t.join(', '); }
    startRun({label,spec:{chapters:ids,types:S.types,n,board_only:S.board,alloc:S.alloc,ans:sa?sa.ans:[],kw:sa?sa.kw:[],cats:sa?sa.cats:[]},timeSec:tm*60,instant:S.instant,kind:'practice',back:'#/build'});
  };
}

// ───── মডেল টেস্ট ─────
const MODELS=[
  {id:'m1',icon:'📘',title:'প্রথম পত্র বহুনির্বাচনি',desc:'বোর্ড পরীক্ষার মতো ৩০টি প্রশ্ন, ৩০ মিনিট। গদ্য-কবিতা-উপন্যাস-নাটক বোর্ডের অনুপাতে।',paper:1,types:['mcq:general','mcq:multi','mcq:stim'],n:30,min:30,alloc:'weight'},
  {id:'m2',icon:'💡',title:'প্রথম পত্র জ্ঞানমূলক',desc:'সৃজনশীলের ‘ক’ অংশ — বহুনির্বাচনি আকারে।',paper:1,types:['mcq:gyan'],n:20,min:10,alloc:'weight'},
  {id:'m3',icon:'🧠',title:'প্রথম পত্র অনুধাবন',desc:'সৃজনশীলের ‘খ’ অংশ — উক্তির সঠিক ব্যাখ্যা বাছাই।',paper:1,types:['mcq:onudhabon'],n:15,min:15,alloc:'weight'},
  {id:'m4',icon:'📗',title:'দ্বিতীয় পত্র ব্যাকরণ',desc:'সিলেবাসের প্রতিটি ব্যাকরণ অধ্যায় থেকে প্রয়োগমূলক প্রশ্ন, পারিভাষিক শব্দসহ।',paper:2,types:[],n:0,min:0,alloc:'equal'}
];
function viewModel(){
  const sc=scope();
  $view.innerHTML=`<h2 class="h2">মডেল টেস্ট</h2>
  <div class="card"><div class="lab" style="margin-bottom:6px">কোন পরীক্ষার সিলেবাসে?</div>${scopeHTML(sc)}</div><div id="ml"></div>`;
  const draw=s=>{
    $('ml').innerHTML=MODELS.map(m=>{
      const chs=chaptersOf(m.paper,s);
      const avail=chs.reduce((a,c)=>a+Object.entries(c.counts||{}).filter(([k])=>m.types.length?m.types.includes(k):!k.startsWith('card')).reduce((x,[,v])=>x+v,0),0);
      let n=m.n, min=m.min;
      if(m.id==='m4'){ n=Math.max(5,chs.filter(c=>qCount(c)).length*5); min=Math.round(n*1.5); }
      const saved=store.get('bc_model_'+m.id,null); if(saved){ n=saved.n; min=saved.min; }
      return `<div class="card"><div class="row" style="gap:12px;flex-wrap:nowrap;align-items:flex-start"><div class="ic" style="font-size:26px">${m.icon}</div><div style="flex:1"><b>${esc(m.title)}</b><p class="small muted" style="margin:2px 0 6px">${esc(m.desc)}</p>
      <div class="small">${avail?`প্রশ্নব্যাংকে আছে: ${toBn(avail)}টি`:'<span style="color:var(--bad)">এই সিলেবাসে এখনো প্রশ্ন যোগ হয়নি</span>'}</div></div></div>
      <div class="row small" style="margin-top:10px;gap:6px">প্রশ্ন/নম্বর <input class="in num" data-n="${m.id}" inputmode="numeric" value="${toBn(n)}"> সময় <input class="in num" data-m="${m.id}" inputmode="numeric" value="${toBn(min)}"> মিনিট</div>
      <button class="btn primary block" data-go="${m.id}" style="margin-top:10px" ${avail?'':'disabled'}>শুরু করো</button></div>`;
    }).join('');
    $('ml').querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>{
      const m=MODELS.find(x=>x.id===b.dataset.go), s=scope();
      const n=Math.min(100,Math.max(1,parseInt(toEn($view.querySelector(`[data-n="${m.id}"]`).value),10)||m.n||20));
      const min=Math.min(300,Math.max(1,parseInt(toEn($view.querySelector(`[data-m="${m.id}"]`).value),10)||m.min||30));
      store.set('bc_model_'+m.id,{n,min});
      const ids=chaptersOf(m.paper,s).filter(c=>qCount(c)).map(c=>c.id);
      startRun({label:'মডেল টেস্ট · '+m.title+' ('+EXN[s.exam]+(s.cum?'':', নতুন অংশ')+')',spec:{chapters:ids,types:m.types,n,alloc:m.alloc},timeSec:min*60,instant:false,kind:'model',back:'#/model'});
    });
  };
  draw(sc); bindScope(draw);
}
