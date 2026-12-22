/* বাংলা চর্চা — শিক্ষার্থীর অ্যাপ · app-run.js
   প্রশ্ন দেখানো ও চর্চা চালানো
   ক্রম: app-core → app-game → app-home → app-run → app-me → app-test → app-main (index.html-এ এই ক্রমেই লোড হয়) */
'use strict';
// ───── প্রশ্ন দেখানো ─────
function isAns(q,a){
  if(a==null) return false;
  switch(q.kind){
    case 'two': return !!(a[1]&&a[2]);
    case 'pick': return Array.isArray(a)&&a.length>0;
    case 'fix': return !!(a.p&&a.p.length);
    case 'card': return !!a.mark;
    default: return typeof a==='string'&&a!=='';
  }
}
const resState=(q,res)=>!res||!res.g?null:res.g.blank?'b':res.g.ok?'r':(res.g.s>0?'p':'w');
function optBtns(opts,sel,ans,attr,off,list){
  return (opts||[]).map((o,i)=>{ let cls='opt'+(list?' optl':''); if(ans!=null){ if(o===ans) cls+=' right'; else if(o===sel) cls+=' wrong'; } else if(o===sel) cls+=' sel';
    const lab=o==='আবেগ'&&!list?'আবেগ শব্দ':o;
    return `<button class="${cls}" ${attr} data-a="${esc(o)}" ${off?'disabled':''}>${list?OPT[i]+') ':''}${esc(lab)}</button>`; }).join('');
}
// q: প্রশ্ন, a: উত্তর, res: {g,key} (যাচাই হলে), x: {off, fix: বিকল্প, card: {model,explain}}
function qView(q,a,res,x){
  x=x||{};
  const off=!!res||!!x.off, key=res&&res.key||{};
  let h='';
  if(q.stem) h+=`<div class="stem"><div class="lab">উদ্দীপক</div>${para(q.stem)}</div>`;
  switch(q.kind){
    case 'identify':
      h+=`<div class="qtext">${para(q.text)}</div><div class="muted small" style="margin:-6px 0 10px">নিম্নরেখ শব্দটির ব্যাকরণিক শব্দশ্রেণি কোনটি?</div><div class="opts8">${optBtns(CLASSES,a,res?key.answer:null,'',off,false)}</div>`;
      break;
    case 'mcq':
      h+=`<div class="qtext mcq">${para(q.text)}</div>${optBtns(q.options,a,res?key.answer:null,'',off,true)}`;
      break;
    case 'two': {
      const a1=a&&a[1], a2=a&&a[2];
      h+=`<div class="qtext">${para(q.text)}</div>
      <div class="step"><div class="sh">ধাপ ১: ${esc(q.s1&&q.s1.prompt||'')}</div><div class="opts8" style="margin:6px 0">${optBtns(q.s1&&q.s1.options,a1,res?key.a1:null,'data-s="1"',off,false)}</div></div>
      <div class="step ${a1||off?'':'wait'}"><div class="sh">ধাপ ২: ${esc(q.s2&&q.s2.prompt||'')}</div>${a1||off?`<div style="margin:2px 0 6px">${optBtns(q.s2&&q.s2.options,a2,res?key.a2:null,'data-s="2"',off,true)}</div>`:'<div class="small muted" style="margin:2px 0 6px">আগে ধাপ ১-এর উত্তর দাও</div>'}</div>`;
      break; }
    case 'pick': {
      const s=Array.isArray(a)?a:[], t=new Set((key.t||[]).map(Number));
      h+=`<div class="qtext mcq">${para(q.text)}</div>${off?'':`<div class="small muted">শব্দে চাপ দিয়ে চিহ্নিত করো — যেকোনো ${toBn(q.n)}টি (${toBn(s.length)}/${toBn(q.n)})</div>`}
      <div class="para">${(q.tokens||[]).map((w,i)=>{ let c='tok'; if(res){ if(s.includes(i)) c+=t.has(i)?' right':' wrong'; else if(t.has(i)) c+=' miss'; } else if(s.includes(i)) c+=' sel';
        return `<button class="${c}" data-t="${i}" ${off?'disabled':''}>${esc(w)}</button>`; }).join(' ')}</div>`;
      if(!off&&x.instant) h+=`<button class="btn primary block" data-act="check" ${s.length?'':'disabled'}>যাচাই করো</button>`;
      break; }
    case 'fix': {
      const p=a&&a.p||[], ch=a&&a.c||{}, locked=!!(a&&a.L), E=key.e||{};
      h+=`<div class="qtext mcq">${para(q.text)}</div>`;
      h+=`<div class="para">${(q.tokens||[]).map((w,i)=>{ let c='tok'; const pk=p.includes(i);
        if(res){ if(pk) c+=E[i]?(ch[i]===E[i].c?' right':' wrong'):' wrong'; else if(E[i]) c+=' miss'; } else if(pk) c+=' sel';
        return `<button class="${c}" data-t="${i}" ${off||locked?'disabled':''}>${esc(w)}</button>`; }).join(' ')}</div>`;
      if(!locked&&!off){
        h+=`<div class="small muted">যে অংশে ভুল আছে, সেখানে চাপ দাও — সর্বোচ্চ ${toBn(q.n)}টি (${toBn(p.length)}/${toBn(q.n)})। তারপর বাছাই চূড়ান্ত করো; এরপর আর বদলানো যাবে না।</div>
        <button class="btn primary block" data-act="lock" style="margin-top:8px" ${p.length?'':'disabled'}>বাছাই চূড়ান্ত করো → শুদ্ধ রূপ বাছাই</button>`;
      } else if(!res){
        const opts=x.fix;
        if(!opts) h+='<div class="center"><span class="spin"></span></div>';
        else h+=`<div class="small muted">প্রতিটি চিহ্নিত অংশের শুদ্ধ রূপ বাছাই করো:</div>`+opts.map(o=>`<div class="fixrow"><span class="w">${esc(o.w)}</span> →<div class="opts">${o.o.map(v=>`<button class="opt ${ch[o.i]===v?'sel':''}" data-f="${o.i}" data-a="${esc(v)}" ${off?'disabled':''}>${esc(v)}</button>`).join('')}</div></div>`).join('');
        if(opts&&!off&&x.instant) h+=`<button class="btn primary block" data-act="check" style="margin-top:6px">যাচাই করো</button>`;
      }
      break; }
    case 'card': {
      const cd=x.card||{};
      h+=`<div class="qtext mcq">${para(q.text)}</div><div class="small muted">খাতায় বা মনে মনে উত্তরটি গুছিয়ে নাও, তারপর নমুনা উত্তরের সঙ্গে মিলিয়ে দেখো।</div>`;
      if(!cd.model) h+=`<button class="btn primary block" data-act="show" style="margin-top:10px">নমুনা উত্তর দেখো</button>`;
      else{
        h+=`<div class="lab" style="margin-top:10px">নমুনা উত্তর</div><div class="model">${esc(cd.model)}</div>${cd.explain?`<div class="small muted">${esc(cd.explain)}</div>`:''}
        <div class="lab" style="margin-top:8px">তুমি কতটা পেরেছিলে?</div><div class="row" style="margin-top:4px">${[['ok','✅ পেরেছি'],['part','🟡 আংশিক'],['no','❌ পারিনি']].map(([m,t])=>`<button class="btn sm ${a&&a.mark===m?'primary':''}" data-m="${m}" ${a&&a.mark?'disabled':''}>${t}</button>`).join('')}</div>
        ${a&&a.mark&&a.mark!=='ok'?'<p class="small muted">এটি ভুলের খাতায় রাখা হলো — পরে আবার চেষ্টা করো।</p>':''}`;
      }
      break; }
  }
  if(res&&res.g) h+=fbHTML(q,a,res);
  return h;
}
function fbHTML(q,a,res){
  const g=res.g, k=res.key||{}, st=resState(q,res);
  const multi=g.m>1;
  let h=`<div class="fb ${st==='r'?'okbox':st==='p'?'partbox':'badbox'}"><b>${st==='r'?'✅ ঠিক হয়েছে!':st==='b'?'উত্তর দাওনি।':st==='p'?'🟡 আংশিক ঠিক।':'❌ হয়নি।'}</b>${multi?` প্রাপ্ত: <b>${toBn(g.s)}/${toBn(g.m)}</b>`:''}`;
  if(q.kind==='mcq'||q.kind==='identify') h+=` সঠিক উত্তর: <b>${esc(k.answer==='আবেগ'?'আবেগ শব্দ':k.answer||'')}</b>${k.sub?` <span class="small">· ${esc(k.sub)}</span>`:''}`;
  if(q.kind==='two'){ const d=g.d||{}; h+=`<div style="margin-top:4px">ধাপ ১: <b>${esc(k.a1||'')}</b> ${d.s1?'✓':'✗'} · ধাপ ২: <b>${esc(k.a2||'')}</b> ${d.s2?'✓':'✗'}</div>`; }
  if(q.kind==='pick'&&k.t) h+=`<div style="margin-top:4px">সঠিক শব্দ: <b>${k.t.map(i=>esc(q.tokens[i])).join(', ')}</b></div>`;
  if(q.kind==='fix'&&k.e){
    const ch=a&&a.c||{}, p=a&&a.p||[];
    h+=`<div style="margin-top:6px">${Object.keys(k.e).map(i=>{ const e=k.e[i], got=p.includes(+i)&&ch[i]===e.c;
      return `<div>${got?'✓':'✗'} <s>${esc(q.tokens[i])}</s> → <b>${esc(e.c)}</b>${e.t?` <span class="small muted">(${esc(e.t)})</span>`:''}</div>`; }).join('')}</div>`;
    const extra=p.filter(i=>!k.e[i]); if(extra.length) h+=`<div class="small" style="margin-top:4px">যেখানে ভুল ছিল না কিন্তু চিহ্নিত করেছ: ${extra.map(i=>esc(q.tokens[i])).join(', ')}</div>`;
    if(k.full) h+=`<div class="lab" style="margin-top:8px">শুদ্ধ অনুচ্ছেদ</div><div class="model" style="background:var(--card)">${esc(k.full)}</div>`;
  }
  if(k.explain) h+=`<div class="ex">${esc(k.explain)}</div>`;
  return h+`</div><button class="rep" data-act="report">⚑ প্রশ্নে বা উত্তরে ভুল মনে হলে জানাও</button>`;
}
function reportQ(qid){
  const wrap=document.createElement('div'); wrap.className='modal-wrap';
  wrap.innerHTML='<div class="modal"><h3>প্রশ্নে সমস্যা জানাও</h3><p class="small muted">কী ভুল মনে হচ্ছে লেখো। স্যার দেখে ঠিক করবেন।</p><textarea class="in" rows="3" maxlength="300" id="rpn"></textarea><div class="modal-actions"><button class="btn ghost" data-v="0">বাদ দাও</button><button class="btn primary" data-v="1">পাঠাও</button></div></div>';
  document.body.appendChild(wrap);
  wrap.addEventListener('click',async e=>{ const b=e.target.closest('[data-v]'); if(!b&&e.target!==wrap) return;
    const note=wrap.querySelector('#rpn').value.trim(); wrap.remove();
    if(b&&b.dataset.v==='1'){ try{ const r=await call('q_report',{p:{s:tok(),q:qid,note}}); if(r.ok) toast('ধন্যবাদ, স্যারের কাছে পৌঁছেছে।','ok'); else toast(errMsg(r.error),'err'); }catch(err){ toast(errMsg(err),'err'); } }
  });
  wrap.querySelector('#rpn').focus();
}

// ───── চর্চা চালানো ─────
async function startRun(c){
  loading('প্রশ্ন আনা হচ্ছে…');
  try{
    const p=Object.assign({s:tok(),d:DEV,label:c.label},c.spec||{});
    if(c.mode) p.mode=c.mode;
    if(c.ids) p.ids=c.ids;
    const mx=c.mix&&Array.isArray(c.mix.ans)&&c.mix.ans.length&&c.mix.n>0&&!c.ids?c.mix:null;
    if(mx) p.n=Math.max(1,(parseInt(p.n)||10)-mx.n);
    const r=await call('pr_start',{p});
    if(!r.ok) throw r.error;
    if(mx){ try{ const r2=await call('pr_start',{p:Object.assign({},p,{ans:mx.ans,cats:[],kw:[],n:mx.n})});
      if(r2&&r2.ok&&r2.items.length){ const seen=new Set(r.items.map(x=>x.id)); const extra=r2.items.filter(x=>!seen.has(x.id));
        const all=r.items.concat(extra); for(let i=all.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [all[i],all[j]]=[all[j],all[i]]; } r.items=all; } }catch(e){} }
    if(!r.items.length){ const sp=c.spec||{}; const why=sp.board_only?'বাছাই করা অধ্যায়ে এখনো কোনো <b>বোর্ড প্রশ্ন</b> নেই (নতুন পাঠে বোর্ড প্রশ্ন থাকে না)। “শুধু বোর্ড প্রশ্ন” টিক তুলে দিয়ে আবার চেষ্টা করো।':(sp.types&&sp.types.length?'বাছাই করা অধ্যায়ে এই ধরনের প্রশ্ন নেই। প্রশ্নের ধরন বদলে বা খালি রেখে আবার চেষ্টা করো।':'এই বাছাইয়ে এখনো কোনো প্রশ্ন নেই। অন্যভাবে বাছাই করে দেখো।');
      $view.innerHTML=`<div class="card"><p>${why}</p><a class="btn" href="${c.back||'#/'}">ফিরে যাও</a></div>`; return; }
    R={cfg:c,items:r.items,ans:{},res:{},fix:{},card:{},cur:0,start:Date.now(),done:false,multi:new Set(r.items.map(x=>x.chapter)).size>1};
    if(location.hash==='#/run') viewRun(); else location.hash='#/run';
  }catch(e){ failBox(e,c.back); }
}
function viewRun(){
  if(!R){ location.hash='#/'; return; }
  if(R.done) return renderRunResult();
  lock(true);
  if(R.cfg.timeSec>0) startTick(()=>{
    const left=R.start+R.cfg.timeSec*1000-Date.now();
    const el=$('ptime'); if(el){ el.textContent=fmtClock(left); el.classList.toggle('low',left<30000); }
    if(left<=0&&!R.done&&!R.finishing){ stopTick(); toast('সময় শেষ!'); finishRun(); }
  });
  renderRunQ();
}
function dotsHTML(items,get,cur){
  return '<div class="dots">'+items.map((q,i)=>{ const st=get(i); return `<button class="dot ${st||''} ${i===cur?'cur':''}" data-go="${i}">${toBn(i+1)}</button>`; }).join('')+'</div>';
}
function renderRunQ(){
  const n=R.items.length, i=R.cur, q=R.items[i], res=R.res[i], inst=R.cfg.instant;
  const done=R.items.filter((x,j)=>isAns(x,R.ans[j])).length;
  const c=chap(q.chapter);
  $view.innerHTML=`<div class="bar"><div><div class="s">${esc(R.cfg.label)}</div><div class="s">${toBn(done)}/${toBn(n)} উত্তর</div><div class="prog"><i style="width:${Math.round(done*100/n)}%"></i></div></div>
    <div class="row" style="gap:8px;flex-wrap:nowrap">${R.cfg.timeSec>0?`<div class="t" id="ptime">${fmtClock(R.start+R.cfg.timeSec*1000-Date.now())}</div>`:''}<button class="sndb" id="snd" title="শব্দ চালু/বন্ধ">${SND.on?'🔊':'🔇'}</button><button class="x" id="quit">✕</button></div></div>
  ${dotsHTML(R.items,j=>inst?(R.res[j]?(resState(R.items[j],R.res[j])==='r'?'r':'w'):(R.items[j].kind==='card'&&R.ans[j]&&R.ans[j].mark?(R.ans[j].mark==='ok'?'r':'w'):'')):(isAns(R.items[j],R.ans[j])?'done':''),i)}
  <div class="card"><div class="qhead"><span>প্রশ্ন ${toBn(i+1)} / ${toBn(n)}${q.marks>1?` · মান ${toBn(q.marks)}`:''}</span><span>${c&&R.multi?`<span class="tag g">${esc(c.name)}</span> `:''}${q.board?`<span class="tag">${esc(q.board)}</span>`:q.source?`<span class="tag">${esc(q.source)}</span>`:''}</span></div>
  <div id="qbox">${qView(q,R.ans[i],res,{instant:inst,fix:R.fix[i],card:R.card[i]})}</div></div>
  <div class="navq"><button class="btn" id="pv" ${i===0?'disabled':''}>← আগের</button>${i<n-1?`<button class="btn ${inst&&res?'primary':''}" id="nx">পরের →</button>`:''}</div>
  <button class="btn ${inst?'primary':'acc'} block" id="fin" style="margin-top:12px">${inst?'শেষ করো ও ফল দেখো':'জমা দাও'}</button>`;
  $('qbox').onclick=e=>runClick(e);
  $('snd').onclick=()=>{ const on=sndToggle(); $('snd').textContent=on?'🔊':'🔇'; toast(on?'শব্দ চালু':'শব্দ বন্ধ'); };
  $view.querySelector('.dots').onclick=e=>{ const b=e.target.closest('[data-go]'); if(b){ R.cur=+b.dataset.go; renderRunQ(); } };
  $('pv').onclick=()=>{ R.cur--; renderRunQ(); window.scrollTo(0,0); };
  const nx=$('nx'); if(nx) nx.onclick=()=>{ R.cur++; renderRunQ(); window.scrollTo(0,0); };
  $('fin').onclick=async()=>{
    const left=R.items.filter((x,j)=>!isAns(x,R.ans[j])).length;
    if(left>0&&!(await confirmBox(inst?'শেষ করবে?':'জমা দেবে?',`${toBn(left)}টি প্রশ্নের উত্তর দাওনি। এগুলো ভুলের খাতায় যাবে।`,inst?'শেষ করো':'জমা দাও','ফিরে যাও'))) return;
    finishRun();
  };
  $('quit').onclick=async()=>{ if(await confirmBox('বাদ দেবে?','এই চর্চার উত্তরগুলো জমা হবে না।','বাদ দাও','ফিরে যাও',true)){ const b=R.cfg.back||'#/'; R=null; location.hash=b; } };
  if(q.kind==='fix'&&R.ans[i]&&R.ans[i].L&&!R.fix[i]&&!res) loadFixOpts(i);
}
async function loadFixOpts(i){
  const q=R.items[i];
  try{ const r=await call('q_fix_opts',{p_q:q.id,p_picks:R.ans[i].p,p_s:tok()}); if(!r.ok) throw 'server'; R.fix[i]=r.opts; }
  catch(e){ toast(errMsg(e),'err'); R.ans[i].L=false; }
  if(R&&R.cur===i&&!R.done) renderRunQ();
}
async function runClick(e){
  const i=R.cur, q=R.items[i];
  if(R.res[i]&&!e.target.closest('[data-act="report"]')) return;
  const b=e.target.closest('button'); if(!b||b.disabled) return;
  const act=b.dataset.act;
  if(act==='report') return reportQ(q.id);
  if(act==='lock'){ R.ans[i].L=true; R.fix[i]=null; renderRunQ(); return; }
  if(act==='check') return checkOne(i);
  if(act==='show'){
    b.disabled=true;
    try{ const r=await call('q_card',{p_q:q.id,p_s:tok()}); if(!r.ok) throw 'server'; R.card[i]={model:r.model,explain:r.explain}; }catch(err){ toast(errMsg(err),'err'); }
    return renderRunQ();
  }
  if(b.dataset.m){
    R.ans[i]={mark:b.dataset.m}; renderRunQ();
    call('card_mark',{p:{s:tok(),q:q.id,mark:b.dataset.m}}).catch(()=>{});
    return;
  }
  if(b.dataset.t!=null){
    const t=+b.dataset.t;
    if(q.kind==='pick'){ const s=Array.isArray(R.ans[i])?R.ans[i].slice():[]; const k=s.indexOf(t);
      if(k>=0) s.splice(k,1); else { if(s.length>=q.n){ toast('সর্বোচ্চ '+toBn(q.n)+'টি বাছাই করা যাবে। আগে একটি বাদ দাও।','err'); return; } s.push(t); }
      R.ans[i]=s; }
    else if(q.kind==='fix'){ const a=R.ans[i]||{p:[],c:{}}; if(a.L) return; const s=a.p.slice(), k=s.indexOf(t);
      if(k>=0) s.splice(k,1); else { if(s.length>=q.n){ toast('সর্বোচ্চ '+toBn(q.n)+'টি অংশ চিহ্নিত করা যাবে।','err'); return; } s.push(t); }
      R.ans[i]={p:s,c:{}}; }
    return renderRunQ();
  }
  if(b.dataset.f!=null){ const a=R.ans[i]; a.c=Object.assign({},a.c,{[b.dataset.f]:b.dataset.a}); return renderRunQ(); }
  if(b.dataset.a!=null){
    if(q.kind==='two'){ const a=Object.assign({},R.ans[i]||{}); a[b.dataset.s]=b.dataset.a; R.ans[i]=a;
      if(R.cfg.instant&&a[1]&&a[2]) return checkOne(i);
      return renderRunQ(); }
    R.ans[i]=b.dataset.a;
    if(R.cfg.instant) return checkOne(i);
    renderRunQ();
    const n=R.items.length;
    if(i<n-1) setTimeout(()=>{ if(R&&!R.done&&R.cur===i){ R.cur++; renderRunQ(); window.scrollTo(0,0); } },280);
  }
}
async function checkOne(i){
  const q=R.items[i];
  $view.querySelectorAll('#qbox button').forEach(x=>x.disabled=true);
  try{ const r=await call('pr_check',{p:{s:tok(),d:DEV,items:[{q:q.id,a:R.ans[i]??null}]}}); if(!r.ok) throw r.error; R.res[i]=r.results[0]; }
  catch(e){ toast(errMsg(e),'err'); }
  if(R&&!R.done){ renderRunQ();
    const res=R.res[i]; if(res&&res.g&&!res.g.blank&&!(R.tal||(R.tal=new Set())).has(i)){ R.tal.add(i); onAnswer(resState(q,res)==='r',$view.querySelector('.card')); } }
}
async function finishRun(){
  if(!R||R.done||R.finishing) return; R.finishing=true; stopTick();
  loading('ফল তৈরি হচ্ছে…');
  const pend=[]; R.items.forEach((q,i)=>{ if(q.kind!=='card'&&!R.res[i]) pend.push(i); });
  try{
    for(let k=0;k<pend.length;k+=100){
      const part=pend.slice(k,k+100);
      const r=await call('pr_check',{p:{s:tok(),d:DEV,items:part.map(i=>({q:R.items[i].id,a:R.ans[i]??null}))}});
      if(!r.ok) throw r.error;
      const by={}; r.results.forEach(x=>by[x.q]=x); part.forEach(i=>{ R.res[i]=by[R.items[i].id]; });
    }
  }catch(e){ R.finishing=false; $view.innerHTML=`<div class="card"><p>${esc(errMsg(e))}</p><p class="small muted">তোমার উত্তরগুলো এখনো আছে। সংযোগ পেলে আবার চাপো।</p><button class="btn primary block" id="rt">আবার চেষ্টা করো</button></div>`; $('rt').onclick=finishRun; return; }
  let s=0,m=0,ok=0,bad=0,bl=0;
  R.items.forEach((q,i)=>{ const x=R.res[i]; if(!x||!x.g) return; s+=x.g.s; m+=x.g.m; if(x.g.blank) bl++; else if(x.g.ok) ok++; else bad++; });
  R.sum={s,m,ok,bad,bl}; R.done=true; R.finishing=false;
  R.tal=R.tal||new Set(); R.items.forEach((q,i)=>{ const x=R.res[i]; if(!R.tal.has(i)&&x&&x.g&&!x.g.blank){ R.tal.add(i); tally(resState(q,x)==='r'); } });
  R.pts=onFinish(R.sum,R.items.filter(q=>q.kind!=='card').length);
  call('pr_log',{p:{s:tok(),d:DEV,kind:R.cfg.kind,label:R.cfg.label,scope:(R.cfg.spec&&R.cfg.spec.chapters||[]).slice(0,3).join(','),total:m,score:s,items:R.items.length,seconds:Math.round((Date.now()-R.start)/1000)}}).catch(()=>{});
  if(SES) refreshWB();
  renderRunResult();
}
function remark(c,n){ const p=n?c/n:0; return p>=.9?'🌟 চমৎকার! প্রায় সব পারো।':p>=.7?'👍 ভালো হয়েছে। ভুলগুলোর ব্যাখ্যা একবার পড়ে নাও।':p>=.4?'চলবে — ভুলগুলো ভুলের খাতা থেকে আবার দাও।':'চিন্তা কোরো না। ব্যাখ্যাগুলো পড়ে আবার চেষ্টা করো।'; }
function renderRunResult(){
  lock(false);
  const S=R.sum, wrongIds=R.items.filter((q,i)=>q.kind!=='card'&&R.res[i]&&R.res[i].g&&!R.res[i].g.ok).map(q=>q.id);
  let h=`<div class="card score"><div class="muted">${esc(R.cfg.label)}</div><div class="big">${toBn(S.s)}/${toBn(S.m)}</div>
  <div class="stat"><span class="ok">সঠিক ${toBn(S.ok)}</span><span class="bad">ভুল ${toBn(S.bad)}</span><span class="bl">ফাঁকা ${toBn(S.bl)}</span></div>
  <p style="margin:12px 0 0">${remark(S.s,S.m)}</p>${R.pts?(()=>{ const g=gameState(); return `<div><span class="gain">⭐ +${toBn(R.pts)} পয়েন্ট</span><span class="gain">🎯 আজ ${toBn(g.today)}/${toBn(g.goal)}</span>${g.streak?`<span class="gain">🔥 ${toBn(g.streak)} দিন টানা</span>`:''}</div>`; })():''}${!SES&&S.m?'<p class="small muted">অ্যাকাউন্ট খুললে ভুলগুলো ভুলের খাতায় জমা থাকবে।</p>':''}</div>
  <div class="row">${wrongIds.length?`<button class="btn acc" id="rw">শুধু ভুলগুলো আবার (${toBn(wrongIds.length)})</button>`:''}<button class="btn primary" id="again">${R.cfg.mode?'আবার দাও':'নতুন প্রশ্নে আবার'}</button></div>
  <a class="btn block" href="${R.cfg.back||'#/'}" style="margin-top:10px">ফিরে যাও</a>
  <h3 class="h2">প্রশ্ন ও ব্যাখ্যা</h3>`;
  R.items.forEach((q,i)=>{ const st=q.kind==='card'?(R.ans[i]&&R.ans[i].mark==='ok'?'r':'b'):resState(q,R.res[i])||'b';
    h+=`<div class="res ${st}" data-i="${i}"><div class="small muted">প্রশ্ন ${toBn(i+1)}${q.board?' · '+esc(q.board):''}</div>${q.kind==='card'?`<div>${para(q.text)}</div>`:qView(q,R.ans[i],R.res[i],{off:true})}</div>`; });
  $view.innerHTML=h;
  const c=R.cfg;
  $('again').onclick=()=>startRun(c);
  const rw=$('rw'); if(rw) rw.onclick=()=>startRun(Object.assign({},c,{label:'ভুলগুলো আবার',mode:'ids',ids:wrongIds,spec:{n:wrongIds.length},instant:true,timeSec:0}));
  $view.querySelectorAll('[data-act="report"]').forEach(b=>b.onclick=()=>{ const i=+b.closest('[data-i]').dataset.i; reportQ(R.items[i].id); });
}
