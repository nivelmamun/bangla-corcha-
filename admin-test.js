/* বাংলা চর্চা — শিক্ষক প্যানেল · admin-test.js
   একটি টেস্ট পরিচালনা, প্রশ্নের ছোট রূপ
   ক্রম: admin-core.js → admin-today.js → admin-newtest.js → admin-test.js → admin-bank.js → admin-students.js → admin-settings.js (admin.html-এ এই ক্রমেই লোড হয়) */
'use strict';
// ───────── একটি টেস্ট ─────────
async function viewTest(id){
  loading();
  let d;
  const load=async()=>{ d=await A('admin_test_detail',{p_id:id}); };
  try{ await load(); await chapters(); }catch(e){ return fail(e); }
  render();
  refreshT=setInterval(async()=>{ if(document.hidden) return; try{ await load(); render(true); }catch(e){} },8000);
  tickT=setInterval(tick,1000);
  function tick(){
    const el=$('clk'); if(!el||!d) return; const t=d.test, now=serverNow();
    if(t.status!=='running') return;
    const st=Date.parse(t.starts_at), en=t.ends_at?Date.parse(t.ends_at):null;
    if(now<st) el.innerHTML='প্রশ্ন খুলবে আর <b>'+fmtClock(st-now)+'</b> পরে';
    else if(en&&now<en) el.innerHTML='শেষ হতে বাকি <b>'+fmtClock(en-now)+'</b>';
    else if(en) el.innerHTML='<b>সময় শেষ।</b> সবার উত্তর জমা হয়েছে কি না দেখে “টেস্ট বন্ধ করুন” চাপুন।';
    else el.innerHTML='চলছে — প্রত্যেকে প্রশ্ন খোলার সময় থেকে '+toBn(t.duration_min)+' মিনিট পাবে।';
  }
  function render(soft){
    const t=d.test, at=d.attempts, sub=at.filter(a=>a.submitted_at).length, y=window.scrollY;
    const spec=t.spec;
    let h=`<div class="row" style="justify-content:space-between"><a href="#/tests">← সব টেস্ট</a><span class="badge b-${t.status}">${STAT[t.status]}</span></div>
    <h2 class="h2">${esc(t.title)}</h2>
    <div class="card" style="text-align:center"><div class="muted small">শিক্ষার্থীরা এই কোড দিয়ে ঢুকবে</div><div class="code">${esc(t.code)}</div><div class="codebn">${toBn(t.code)}</div>
    <div class="small muted" style="margin-top:6px">${t.class_filter==='সব'?'সব শ্রেণি':esc(t.class_filter)} · ${t.group_filter==='সব'?'সব বিভাগ':esc(t.group_filter)} · ${esc(IDM[t.identity_mode])} · ${toBn(t.num_questions)}টি প্রশ্ন/নম্বর · ${toBn(t.duration_min)} মিনিট · ${t.timer_mode==='common'?'সবার ঘড়ি একসঙ্গে':'প্রত্যেকের আলাদা ঘড়ি'}</div>
    <div class="small muted">${spec?'অধ্যায়: '+esc((spec.chapters||[]).map(chName).join(', '))+((spec.types||[]).length?' · ধরন: '+esc(spec.types.map(typeLabel).join(', ')):''):'বাছাই করা প্রশ্ন: '+toBn(t.pool_size)+'টি'}</div>
    <div id="clk" style="margin-top:8px;font-size:18px"></div></div>`;
    if(t.status==='ready') h+=`<div class="card"><b>টেস্ট চালু করুন</b><p class="small muted">চালু করলে কোডটি কাজ শুরু করবে। শিক্ষার্থীদের ঢোকার সময় দিতে চাইলে কয়েক মিনিট পরে প্রশ্ন খোলার ব্যবস্থা রাখুন — তারা অপেক্ষার পাতায় উল্টো গণনা দেখবে।</p>
      ${chipsHTML('dl',[['0','এখনই প্রশ্ন খুলুক'],['1','১ মিনিট পর'],['2','২ মিনিট পর'],['3','৩ মিনিট পর'],['5','৫ মিনিট পর']],'2')}
      <button class="btn primary" id="start" style="margin-top:12px;width:100%">▶ চালু করুন</button></div>`;
    h+=`<div class="stats"><div class="stat"><b>${toBn(at.length)}</b>ঢুকেছে</div><div class="stat"><b>${toBn(sub)}</b>জমা দিয়েছে</div><div class="stat"><b>${toBn(at.length-sub)}</b>চলছে</div>
    ${sub?`<div class="stat"><b>${toBn(avg(at.filter(a=>a.submitted_at).map(a=>a.score)))}</b>গড় নম্বর</div>`:''}</div>
    <div class="row" style="margin:12px 0">${t.status==='running'?'<button class="btn danger" id="close">■ টেস্ট বন্ধ করুন</button>':''}${at.length?'<button class="btn acc" id="xl">⬇ Excel ফাইল নামান</button>':''}${t.status!=='running'?'<button class="btn" id="del">টেস্ট মুছুন</button>':''}</div>
    ${t.status==='closed'?'<div class="note">টেস্ট বন্ধ। শিক্ষার্থীরা এখন “আমার টেস্টের ফল”-এ সঠিক উত্তর ও ব্যাখ্যা দেখতে পাচ্ছে; অ্যাকাউন্টধারীদের ভুল তাদের ভুলের খাতায় যোগ হয়েছে।</div>':''}
    <div id="ana"></div>
    <h3>শিক্ষার্থী (${toBn(at.length)})</h3>
    <div class="scroll"><table class="tb"><thead><tr><th>#</th><th>শ্রেণি</th><th>বিভাগ</th><th>রোল</th><th>নাম</th><th>উত্তর</th><th>অবস্থা</th><th>নম্বর</th><th title="টেস্ট চলাকালীন অন্য অ্যাপে যাওয়া বা পাতা বন্ধ করা">অ্যাপ ছেড়েছে</th><th>মন্তব্য</th><th></th></tr></thead><tbody>
    ${at.map((a,i)=>`<tr><td>${toBn(i+1)}</td><td>${esc(a.class||'')}</td><td>${esc(a.grp||'')}</td><td>${a.roll?toBn(a.roll):'—'}</td><td>${esc(a.name||'—')}</td><td>${toBn(a.answered)}/${toBn(a.items)}</td>
      <td>${a.submitted_at?(a.auto?'<span class="muted">স্বয়ংক্রিয় জমা</span>':'<span class="ok">জমা ✓</span>'):(a.started_at&&Date.parse(a.started_at)<=serverNow()?'চলছে':'অপেক্ষায়')}</td>
      <td>${a.score!=null?`<b>${toBn(a.score)}</b>/${toBn(a.total)}`:''}</td><td>${a.tab_leaves?`<span class="bad">${toBn(a.tab_leaves)} বার</span>`:'—'}</td><td class="small">${esc(a.flags||'')}</td>
      <td><button class="btn sm" data-reset="${a.id}" title="এই শিক্ষার্থীর প্রচেষ্টা মুছে আবার দিতে দিন">আবার দিতে দিন</button></td></tr>`).join('')||'<tr><td colspan="11" class="muted">এখনো কেউ ঢোকেনি</td></tr>'}
    </tbody></table></div>`;
    $v.innerHTML=h; if(soft) window.scrollTo(0,y); tick();
    if(t.status==='ready'){ chipBind('dl'); $('start').onclick=async()=>{ try{ await A('admin_start_test',{p_id:id,p_delay_min:+chipV('dl')}); toast('টেস্ট চালু হয়েছে','ok'); await load(); render(); }catch(e){ toast(errMsg(e),'err'); } }; }
    const cl=$('close'); if(cl) cl.onclick=async()=>{
      if(!(await confirmBox('টেস্ট বন্ধ করবেন?','যারা এখনো জমা দেয়নি, তাদের যতটুকু উত্তর দেওয়া আছে তা স্বয়ংক্রিয়ভাবে জমা হবে। এরপর শিক্ষার্থীরা সঠিক উত্তর ও ব্যাখ্যা দেখতে পাবে।','বন্ধ করুন','না',true))) return;
      try{ await A('admin_close_test',{p_id:id}); toast('টেস্ট বন্ধ হয়েছে','ok'); await load(); render(); }catch(e){ toast(errMsg(e),'err'); } };
    const xl=$('xl'); if(xl) xl.onclick=()=>exportTest(id);
    const del=$('del'); if(del) del.onclick=async()=>{
      if(!(await confirmBox('টেস্ট মুছবেন?','এই টেস্ট ও সব শিক্ষার্থীর উত্তর চিরতরে মুছে যাবে। আগে Excel নামিয়ে রাখা ভালো।','মুছে ফেলুন','না',true))) return;
      try{ await A('admin_delete_test',{p_id:id}); toast('মুছে ফেলা হয়েছে'); location.hash='#/tests'; }catch(e){ toast(errMsg(e),'err'); } };
    $v.querySelectorAll('[data-reset]').forEach(b=>b.onclick=async()=>{
      if(!(await confirmBox('আবার দিতে দেবেন?','এই শিক্ষার্থীর বর্তমান উত্তর ও নম্বর মুছে যাবে; সে আবার কোড দিয়ে ঢুকতে পারবে।','হ্যাঁ, মুছুন','না',true))) return;
      try{ await A('admin_reset_attempt',{p_attempt:b.dataset.reset}); toast('মুছে দেওয়া হয়েছে'); await load(); render(); }catch(e){ toast(errMsg(e),'err'); } });
    if(!soft&&sub) loadAnalysis();
  }
  async function loadAnalysis(){
    try{ const ex=await A('admin_test_export',{p_id:id}); const an=analyse(ex); const el=$('ana'); if(!el) return;
      el.innerHTML=`<div class="card"><h3 style="margin-top:0">অধ্যায়ভিত্তিক ফল</h3>${an.chs.map(c=>`<div class="row" style="margin:6px 0"><span style="width:200px">${esc(c.name)}</span><div class="barline" style="flex:1"><i class="${pctCls(c.pct)}" style="width:${c.pct}%"></i></div><span style="width:60px;text-align:right">${toBn(c.pct)}%</span></div>`).join('')}
      <h3>সবচেয়ে বেশি ভুল হয়েছে</h3>${an.qs.filter(q=>q.n).sort((a,b)=>a.pct-b.pct).slice(0,8).map(q=>`<div class="qitem small">${q.stem?`<div class="stem">${sentence(q.stem)}</div>`:''}${sentence(q.text)}<div class="muted">সঠিক: ${esc(q.answer||'')} · পূর্ণ নম্বর পেয়েছে ${toBn(q.pct)}% (${toBn(q.n)} জনের মধ্যে)${q.topWrong?` · বেশি দেওয়া ভুল উত্তর: ${esc(q.topWrong)}`:''}</div></div>`).join('')}</div>`;
    }catch(e){}
  }
}
function analyse(ex){
  const Q={}; ex.questions.forEach(q=>Q[q.id]=Object.assign({n:0,right:0,wrong:0,blank:0,s:0,m:0,wrongs:{}},q));
  ex.attempts.forEach(a=>(a.items||[]).forEach(it=>{ const q=Q[it.q]; if(!q) return; q.n++; q.s+=it.s||0; q.m+=it.m||0;
    if(it.blank) q.blank++; else if(it.ok) q.right++; else { q.wrong++; if(it.a) q.wrongs[it.a]=(q.wrongs[it.a]||0)+1; } }));
  const qs=Object.values(Q).map(q=>{ const tw=Object.entries(q.wrongs).sort((a,b)=>b[1]-a[1])[0]; return Object.assign(q,{pct:q.n?Math.round(q.right/q.n*100):0,topWrong:tw?tw[0]:''}); });
  const cm={}; qs.forEach(q=>{ const k=q.chapter||'—'; const c=cm[k]||(cm[k]={name:q.chapter_name||k,s:0,m:0}); c.s+=q.s; c.m+=q.m; });
  const chs=Object.values(cm).filter(c=>c.m).map(c=>Object.assign(c,{pct:Math.round(c.s/c.m*100)})).sort((a,b)=>a.pct-b.pct);
  return {qs,chs};
}
async function exportTest(id){
  try{
    toast('Excel তৈরি হচ্ছে…');
    const ex=await A('admin_test_export',{p_id:id}); const t=ex.test; const an=analyse(ex);
    const dm=(a,b)=>a&&b?Math.round((Date.parse(b)-Date.parse(a))/6000)/10:'';
    const R=[['ক্রম','শ্রেণি','বিভাগ','রোল','নাম','অ্যাকাউন্ট','প্রাপ্ত নম্বর','মোট','পুরো ঠিক','ভুল/আংশিক','ফাঁকা','শতকরা','সময় লেগেছে (মিনিট)','জমার ধরন','জমার সময়','অ্যাপ ছেড়েছে (বার)','মন্তব্য']];
    ex.attempts.forEach((a,i)=>R.push([i+1,a.class||'',a.grp||'',a.roll?(isNaN(+a.roll)?a.roll:+a.roll):'',a.name||'',a.account?'হ্যাঁ':'না',a.score??'',a.total??'',a.correct??'',a.wrong??'',a.blank??'',a.total?Math.round((a.score||0)/a.total*100):'',dm(a.started_at,a.submitted_at),a.submitted_at?(a.auto?'স্বয়ংক্রিয়':'নিজে'):'জমা হয়নি',a.submitted_at?bnDigitsToEn(fmtDateTime(a.submitted_at)):'',a.tab_leaves||0,a.flags||'']));
    const Qs=[['অধ্যায়','ধরন','উদ্দীপক','প্রশ্ন','সঠিক উত্তর','উৎস','কতজন পেয়েছে','পুরো ঠিক','ভুল','ফাঁকা','পুরো ঠিকের হার (%)','সবচেয়ে বেশি দেওয়া ভুল উত্তর']];
    an.qs.sort((a,b)=>a.pct-b.pct).forEach(q=>Qs.push([q.chapter_name||'',typeLabel(q.kind+':'+(q.style||'general')),plain(q.stem||''),plain(q.text),q.answer||'',q.source||'',q.n,q.right,q.wrong,q.blank,q.pct,q.topWrong]));
    const C=[['অধ্যায়','প্রাপ্ত নম্বর','পূর্ণমান','হার (%)']]; an.chs.forEach(c=>C.push([c.name,c.s,c.m,c.pct]));
    const QM={}; ex.questions.forEach(q=>QM[q.id]=q);
    const D=[['শ্রেণি','বিভাগ','রোল','নাম','প্রশ্ন নং','অধ্যায়','প্রশ্ন','শিক্ষার্থীর উত্তর','সঠিক উত্তর','প্রাপ্ত','পূর্ণমান','ফল']];
    ex.attempts.forEach(a=>(a.items||[]).forEach((it,k)=>{ const q=QM[it.q]||{}; D.push([a.class||'',a.grp||'',a.roll||'',a.name||'',k+1,q.chapter_name||'',plain(q.text||''),it.a||'',q.answer||'',it.s,it.m,it.blank?'ফাঁকা':it.ok?'সঠিক':it.s?'আংশিক':'ভুল']); }));
    const info=[['বিষয়','তথ্য'],['টেস্ট',t.title],['কোড',t.code],['শ্রেণি',t.class_filter],['বিভাগ',t.group_filter],['প্রশ্ন/নম্বর (প্রত্যেকে)',t.num_questions],['সময় (মিনিট)',t.duration_min],['শুরু',fmtDateTime(t.starts_at)],['অবস্থা',STAT[t.status]],['অংশগ্রহণকারী',ex.attempts.length],['গড় নম্বর',avg(ex.attempts.filter(a=>a.score!=null).map(a=>a.score))]];
    XLSX.download(`${t.title} - ফলাফল`,[
      {name:'ফলাফল',rows:R,widths:[6,9,14,8,24,9,11,7,9,10,7,8,12,12,18,12,26]},
      {name:'প্রশ্নভিত্তিক বিশ্লেষণ',rows:Qs,widths:[20,16,40,50,22,20,12,9,8,8,14,24],wrap:[2,3]},
      {name:'অধ্যায়ভিত্তিক',rows:C,widths:[28,12,10,10]},
      {name:'বিস্তারিত উত্তর',rows:D,widths:[9,14,8,22,8,18,50,24,24,7,8,8],wrap:[6]},
      {name:'টেস্টের তথ্য',rows:info,widths:[22,40]}
    ]);
  }catch(e){ toast(errMsg(e),'err'); }
}

// ───────── প্রশ্নের ছোট রূপ ─────────
function qPreview(q,compact){
  const P=q.payload||{}, K=q.akey||{};
  let h='';
  if(q.stem) h+=`<div class="stem">${compact&&q.stem.length>160?esc(q.stem.slice(0,160))+'…':sentence(q.stem).replace(/\n/g,'<br>')}</div>`;
  h+=`<div>${sentence(q.text).replace(/\n/g,'<br>')}</div>`;
  if(q.kind==='mcq') h+=`<div class="opts small">${(q.options||[]).map((o,i)=>`<span class="${o===q.answer?'c':''}">${'কখগঘঙচ'[i]}) ${esc(o)}</span>`).join('')}</div>`;
  if(q.kind==='identify') h+=`<div class="small">উত্তর: <b class="ok">${esc(q.answer)}</b>${q.sub?' · '+esc(q.sub):''}</div>`;
  if(q.kind==='two'){ const s1=P.s1||{}, s2=P.s2||{};
    h+=`<div class="opts small">১. ${esc(s1.prompt||'')}: ${(s1.options||[]).map(o=>`<span class="${o===K.a1?'c':''}">${esc(o)}</span>`).join('')}</div><div class="opts small">২. ${esc(s2.prompt||'')}: ${(s2.options||[]).map(o=>`<span class="${o===K.a2?'c':''}">${esc(o)}</span>`).join('')}</div>`; }
  if(q.kind==='pick'){ const t=new Set((K.t||[]).map(Number)); h+=`<div>${(P.tokens||[]).map((w,i)=>`<span class="tok ${t.has(i)?'t':''}">${esc(w)}</span>`).join(' ')}</div>`; }
  if(q.kind==='fix'){ const E=K.e||{}; h+=`<div>${(P.tokens||[]).map((w,i)=>`<span class="tok ${E[i]?'e':''}">${esc(w)}</span>`).join(' ')}</div><div class="small">${Object.keys(E).map(i=>`${esc(P.tokens[i])} → <b class="ok">${esc(E[i].c)}</b>${E[i].t?' ('+esc(E[i].t)+')':''}`).join(' · ')}</div>${!compact&&K.full?`<div class="model small">${esc(K.full)}</div>`:''}`; }
  if(q.kind==='card'&&!compact) h+=`<div class="model small">${esc(K.model||'')}</div>`;
  if(q.explain&&!compact) h+=`<div class="small muted">ব্যাখ্যা: ${esc(q.explain)}</div>`;
  return h;
}
