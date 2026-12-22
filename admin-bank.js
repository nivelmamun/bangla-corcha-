/* বাংলা চর্চা — শিক্ষক প্যানেল · admin-bank.js
   প্রশ্নব্যাংক, প্রশ্ন লেখা-সম্পাদনা, আমদানি, রিপোর্ট
   ক্রম: admin-core.js → admin-today.js → admin-newtest.js → admin-test.js → admin-bank.js → admin-students.js → admin-settings.js (admin.html-এ এই ক্রমেই লোড হয়) */
'use strict';
// ───────── প্রশ্নব্যাংক ─────────
async function viewBank(){
  loading();
  let ov; try{ await chapters(true); ov=await A('admin_overview'); }catch(e){ return fail(e); }
  const f=Object.assign({chapter:'',status:'',kind:'',style:'',q:''},store.get('bc_bankf',{}));
  $v.innerHTML=`<div class="row" style="justify-content:space-between"><h2 class="h2">প্রশ্নব্যাংক</h2><div class="row"><a class="btn" href="#/reports">⚑ রিপোর্ট${ov.reports?' ('+toBn(ov.reports)+')':''}</a><a class="btn" href="#/learnset">📖 শিখি পাঠ</a><a class="btn" href="#/import">⬆ আমদানি</a><a class="btn primary" href="#/bank/new">＋ নতুন প্রশ্ন</a></div></div>
  ${ov.drafts?`<div class="info">অনুমোদনের অপেক্ষায় <b>${toBn(ov.drafts)}টি</b> খসড়া প্রশ্ন আছে। খসড়া প্রশ্ন শিক্ষার্থীরা দেখে না। দেখে ঠিক থাকলে টিক দিয়ে “অনুমোদন দিন” চাপুন।</div>`:''}
  <div class="card"><div class="grid3">
   <div><label class="f">অধ্যায়</label>${chapterSelect('fc',f.chapter,true)}</div>
   <div><label class="f">অবস্থা</label><select class="in" id="fs"><option value="">সব</option><option value="approved" ${f.status==='approved'?'selected':''}>অনুমোদিত</option><option value="draft" ${f.status==='draft'?'selected':''}>খসড়া</option></select></div>
   <div><label class="f">ধরন</label><select class="in" id="fk"><option value="">সব</option>${Object.entries(KINDS).map(([k,t])=>`<option value="${k}" ${f.kind===k?'selected':''}>${t}</option>`).join('')}</select></div>
   <div><label class="f">শৈলী</label><select class="in" id="fy"><option value="">সব</option>${Object.entries(STYLES).map(([k,t])=>`<option value="${k}" ${f.style===k?'selected':''}>${t}</option>`).join('')}</select></div>
   <div style="grid-column:span 2"><label class="f">খুঁজুন</label><input class="in" id="fq" value="${esc(f.q)}" placeholder="প্রশ্ন বা উদ্দীপকের কোনো শব্দ"></div>
  </div></div>
  <div class="sticky row"><label class="cbx"><input type="checkbox" id="all">সব</label><span class="small muted" id="selN"></span>
   <button class="btn sm primary" data-bulk="approved">✓ অনুমোদন দিন</button><button class="btn sm" data-bulk="draft">খসড়ায় ফেরান</button><button class="btn sm" data-bulk="inactive">নিষ্ক্রিয়</button><button class="btn sm" data-bulk="active">সক্রিয়</button><button class="btn sm danger" data-bulk="delete">খসড়া মুছুন</button></div>
  <div id="bl"></div>`;
  let items=[], total=0, off=0;
  const sel=new Set();
  const getF=()=>({chapter:$('fc').value,status:$('fs').value,kind:$('fk').value,style:$('fy').value,q:$('fq').value.trim()});
  async function load(more){
    const F=getF(); store.set('bc_bankf',F);
    if(!more){ off=0; items=[]; sel.clear(); $('bl').innerHTML='<span class="spin"></span>'; }
    try{ const r=await A('admin_qlist',{p:Object.assign({limit:100,offset:off},F)}); total=r.total; items=items.concat(r.items); off+=r.items.length; }catch(e){ $('bl').innerHTML=esc(errMsg(e)); return; }
    draw();
  }
  function draw(){
    $('bl').innerHTML=`<p class="muted small">${toBn(total)}টি প্রশ্নের মধ্যে ${toBn(items.length)}টি দেখানো হচ্ছে</p>`+items.map(q=>`<div class="qitem ${q.active?'':'off'} ${q.status==='draft'?'draft':''}"><div class="row" style="align-items:flex-start;flex-wrap:nowrap">
      <input type="checkbox" data-sel="${q.id}" ${sel.has(q.id)?'checked':''} style="width:18px;height:18px;margin-top:4px;flex:none">
      <div style="flex:1;min-width:0"><div class="row small" style="gap:6px;margin-bottom:3px"><span class="muted">#${toBn(q.id)}</span><span class="badge b-g">${esc(chName(q.chapter_id))}</span><span class="badge">${esc(typeLabel(q.kind+':'+q.style))}</span>${q.status==='draft'?'<span class="badge b-draft">খসড়া</span>':''}${(q.board_tags||[]).length?`<span class="badge b-board">${esc(q.board_tags.join(' · '))}</span>`:q.is_board&&q.source?`<span class="badge b-board">${esc(q.source)}</span>`:''}${q.reports?`<span class="badge b-rep">⚑ ${toBn(q.reports)}</span>`:''}${q.marks>1?`<span class="badge">মান ${toBn(q.marks)}</span>`:''}</div>
      ${qPreview(q,true)}
      <div class="row small" style="margin-top:4px"><label class="cbx"><input type="checkbox" data-f="active" data-id="${q.id}" ${q.active?'checked':''}>সক্রিয়</label><label class="cbx"><input type="checkbox" data-f="in_practice" data-id="${q.id}" ${q.in_practice?'checked':''}>চর্চায়</label><label class="cbx"><input type="checkbox" data-f="in_test" data-id="${q.id}" ${q.in_test?'checked':''}>টেস্টে</label><a class="btn sm" href="#/bank/${q.id}">সম্পাদনা</a></div></div></div></div>`).join('')
      +(items.length<total?`<button class="btn" id="more" style="width:100%">আরও দেখুন</button>`:'');
    const m=$('more'); if(m) m.onclick=()=>load(true);
    $('selN').textContent=sel.size?toBn(sel.size)+'টি বাছাই':'';
  }
  let qt=null;
  ['fc','fs','fk','fy'].forEach(i=>$(i).onchange=()=>load());
  $('fq').oninput=()=>{ clearTimeout(qt); qt=setTimeout(()=>load(),450); };
  $('all').onchange=e=>{ items.forEach(q=>e.target.checked?sel.add(q.id):sel.delete(q.id)); draw(); };
  $('bl').onchange=async e=>{
    const s=e.target.closest('[data-sel]'); if(s){ s.checked?sel.add(+s.dataset.sel):sel.delete(+s.dataset.sel); $('selN').textContent=sel.size?toBn(sel.size)+'টি বাছাই':''; return; }
    const c=e.target.closest('[data-f]'); if(!c) return; const q=items.find(x=>x.id===+c.dataset.id); q[c.dataset.f]=c.checked;
    try{ await A('admin_set_question_flags',{p_id:q.id,p_active:q.active,p_in_practice:q.in_practice,p_in_test:q.in_test}); toast('সংরক্ষিত','ok'); c.closest('.qitem').classList.toggle('off',!q.active); }catch(err){ toast(errMsg(err),'err'); }
  };
  $v.querySelectorAll('[data-bulk]').forEach(b=>b.onclick=async()=>{
    if(!sel.size) return toast('আগে প্রশ্ন বাছাই করুন','err');
    const k=b.dataset.bulk;
    if(k==='delete'&&!(await confirmBox('খসড়া মুছবেন?','বাছাই করা প্রশ্নের মধ্যে যেগুলো খসড়া, শুধু সেগুলো চিরতরে মুছে যাবে।','মুছুন','না',true))) return;
    try{ const r=await A('admin_set_status',{p_ids:[...sel],p_status:k}); toast(toBn(r.count)+'টি প্রশ্ন হালনাগাদ হয়েছে','ok'); badges(); load(); }catch(e){ toast(errMsg(e),'err'); }
  });
  load();
}

// ───────── প্রশ্ন লেখা ও সম্পাদনা ─────────
const TWO_DEF={b_somash:['কোন সমাস?','ব্যাসবাক্য কোনটি?'],b_protyoy:['প্রকৃতি-প্রত্যয় কোনটি?','কোন প্রত্যয়?']};
async function viewQEdit(idp){
  loading();
  try{ await chapters(); }catch(e){ return fail(e); }
  const isNew=idp==='new';
  let q;
  if(isNew){ const last=store.get('bc_lastq',{}); q={kind:last.kind||'mcq',style:last.style||'general',chapter_id:last.chapter_id||'',text:'',options:['','','',''],answer:'',payload:{},akey:{},status:'approved',active:true,in_practice:true,in_test:true,board_tags:[],category:'',explain:'',stem:'',grp_key:''}; }
  else { try{ const r=await A('admin_qlist',{p:{id:+idp,limit:1}}); q=r.items[0]; }catch(e){ return fail(e); } }
  if(!q){ toast('প্রশ্নটি পাওয়া যায়নি','err'); location.hash='#/bank'; return; }
  const P=q.payload||{}, K=q.akey||{};
  const st={tokens:(P.tokens||[]).slice(),t:new Set((K.t||[]).map(Number)),e:JSON.parse(JSON.stringify(K.e||{}))};
  $v.innerHTML=`<a href="#/bank">← প্রশ্নব্যাংক</a><h2 class="h2">${isNew?'নতুন প্রশ্ন':'প্রশ্ন সম্পাদনা #'+toBn(q.id)}</h2>
  <div class="card"><div class="grid2"><div><label class="f">অধ্যায়</label>${chapterSelect('ech',q.chapter_id,false)}</div>
    <div><label class="f">অবস্থা</label>${chipsHTML('est',[['approved','অনুমোদিত (শিক্ষার্থীরা দেখবে)'],['draft','খসড়া']],q.status)}</div></div>
  <label class="f">প্রশ্নের ধরন</label>${chipsHTML('ek',Object.entries(KINDS),q.kind)}
  <div id="stylebox"><label class="f">শৈলী</label>${chipsHTML('ey',Object.entries(STYLES),q.style)}</div>
  <div id="stembox"><label class="f">উদ্দীপক <span class="small muted">(উদ্দীপকভিত্তিক প্রশ্নে; একই উদ্দীপকের প্রশ্নগুলোয় একই “দল-চিহ্ন” দিন, তারা একসঙ্গে আসবে)</span></label><textarea class="in" id="estem">${esc(q.stem||'')}</textarea>
    <input class="in" id="egrp" style="margin-top:6px" placeholder="দল-চিহ্ন, যেমন: oporichita-2019-ka" value="${esc(q.grp_key||'')}"></div>
  <label class="f" id="etxl">প্রশ্ন</label><textarea class="in" id="etx" style="min-height:70px">${esc(q.text)}</textarea>
  <div class="small muted" id="ethint"></div>
  <div id="kbox"></div>
  <div class="grid2"><div><label class="f">বিষয়/উপবিভাগ <span class="small muted">(ঐচ্ছিক)</span></label><input class="in" id="ecat" value="${esc(q.category||'')}" placeholder="যেমন: বহুব্রীহি, ণ-ত্ব বিধান"></div>
  <div><label class="f">বোর্ড <span class="small muted">(কমা দিয়ে; যেমন: ঢা. বো. ২০২৫, য. বো. ২০১৬)</span></label><input class="in" id="ebt" value="${esc((q.board_tags||[]).join(', '))}"></div></div>
  <label class="f">ব্যাখ্যা <span class="small muted">(সংক্ষেপে, মূল কথাটুকু)</span></label><textarea class="in" id="eex" style="min-height:60px">${esc(q.explain||'')}</textarea>
  <div class="row" style="margin-top:10px"><label class="cbx"><input type="checkbox" id="eac" ${q.active?'checked':''}>সক্রিয়</label><label class="cbx"><input type="checkbox" id="eip" ${q.in_practice?'checked':''}>চর্চায়</label><label class="cbx"><input type="checkbox" id="eit" ${q.in_test?'checked':''}>টেস্টে</label></div>
  <div class="row" style="margin-top:16px"><button class="btn primary" id="esv" style="flex:1">সংরক্ষণ করুন</button>${isNew?'<button class="btn" id="esv2">সংরক্ষণ করে আরেকটি</button>':''}</div></div>
  <div class="card"><b>শিক্ষার্থী যেমন দেখবে (উত্তরসহ)</b><div id="prev" style="margin-top:6px"></div></div>`;
  chipBind('est'); chipBind('ey',()=>{ ui(); prev(); });
  chipBind('ek',()=>{ kindUI(); prev(); });
  $('ech').onchange=()=>{ kindUI(); prev(); };
  const optRows=(id,opts,ans,n)=>{ opts=(opts||[]).concat(Array(n).fill('')).slice(0,Math.max(n,(opts||[]).length));
    return opts.map((o,i)=>`<div class="row" style="margin:4px 0;flex-wrap:nowrap"><input type="radio" name="${id}" value="${i}" ${o&&o===ans?'checked':''} style="width:20px;height:20px;flex:none"><span style="width:22px">${'কখগঘঙচ'[i]})</span><input class="in" data-${id}="${i}" value="${esc(o)}"></div>`).join(''); };
  const getOpts=id=>{ const all=[...$v.querySelectorAll(`[data-${id}]`)].map(i=>i.value.trim()); const r=$v.querySelector(`input[name=${id}]:checked`); return {opts:all.filter(Boolean),ans:r?all[+r.value]:''}; };
  function ui(){ const k=chipV('ek'), y=chipV('ey'); $('stylebox').style.display=k==='mcq'||k==='two'||k==='pick'||k==='fix'?'':'none'; $('stembox').style.display=k==='mcq'&&y==='stim'||q.stem?'':'none'; }
  function kindUI(){
    const k=chipV('ek'), kb=$('kbox'), ch=$('ech').value;
    ui();
    $('etxl').textContent=k==='identify'?'বাক্য (নিম্নরেখ অংশ [[ ]] দিয়ে)':k==='two'?'শব্দ (প্রয়োজনে অর্থ বা প্রসঙ্গ বন্ধনীতে)':k==='pick'||k==='fix'?'নির্দেশনা':k==='card'?'প্রশ্ন':'প্রশ্ন';
    $('ethint').textContent=k==='identify'?'যেমন: আমাদের যাত্রা সমুদ্র [[অভিমুখে]]।':k==='two'?'যেমন: নীলকণ্ঠ (শিব অর্থে)':k==='pick'?'যেমন: অনুচ্ছেদ থেকে পাঁচটি বিশেষণ শব্দ চিহ্নিত করো।':k==='fix'?'যেমন: নিচের অনুচ্ছেদের অপপ্রয়োগগুলো শুদ্ধ করো।':k==='mcq'?'বহুপদী প্রশ্নে i, ii, iii আলাদা লাইনে লিখুন।':'';
    if(k==='mcq') kb.innerHTML=`<label class="f">বিকল্প (সঠিকটিতে টিক)</label>${optRows('o',q.kind==='mcq'?q.options:[],q.kind==='mcq'?q.answer:'',4)}`;
    else if(k==='identify') kb.innerHTML=`<label class="f">সঠিক শব্দশ্রেণি</label><select class="in" id="eans">${CLASSES.map(c=>`<option ${q.answer===c?'selected':''}>${c}</option>`).join('')}</select><label class="f">উপশ্রেণি (ঐচ্ছিক)</label><input class="in" id="esub" value="${esc(q.sub||'')}">`;
    else if(k==='two'){ const d=TWO_DEF[ch]||['ধাপ ১','ধাপ ২'], s1=P.s1||{}, s2=P.s2||{};
      kb.innerHTML=`<div class="erow"><label class="f" style="margin-top:0">ধাপ ১ — প্রশ্ন</label><input class="in" id="s1p" value="${esc(s1.prompt||d[0])}">${optRows('a',s1.options,K.a1,4)}</div>
      <div class="erow"><label class="f" style="margin-top:0">ধাপ ২ — প্রশ্ন</label><input class="in" id="s2p" value="${esc(s2.prompt||d[1])}">${optRows('b',s2.options,K.a2,4)}</div>`; }
    else if(k==='pick'||k==='fix'){
      kb.innerHTML=`<label class="f">${k==='pick'?'অনুচ্ছেদ':'অশুদ্ধ অনুচ্ছেদ (বোর্ডে যেমন ছিল)'}</label><textarea class="in" id="epara">${esc(st.tokens.join(' '))}</textarea>
      <div class="small muted">লিখে বা পেস্ট করে নিচের “শব্দগুলো ভাগ করুন” চাপুন, তারপর ${k==='pick'?'সঠিক শব্দগুলোতে':'ভুল অংশগুলোতে'} চাপ দিন। ${k==='fix'?'একাধিক শব্দ মিলে একটি ভুল হলে (যেমন “গান শোনায়” → “গান গেয়ে শোনায়”) অনুচ্ছেদে সেগুলো _ দিয়ে জুড়ে লিখুন: গান_শোনায়।':''}</div>
      <button class="btn sm" id="etok" style="margin-top:6px">শব্দগুলো ভাগ করুন</button><div id="etoks" style="margin:8px 0;line-height:2.2"></div><div id="eerr"></div>
      ${k==='fix'?`<label class="f">শুদ্ধ অনুচ্ছেদ (পুরোটা)</label><textarea class="in" id="efull">${esc(K.full||'')}</textarea>`:''}`;
      $('etok').onclick=()=>{ st.tokens=$('epara').value.trim().split(/\s+/).filter(Boolean); st.t.clear(); st.e={}; drawToks(); prev(); };
      drawToks();
    }
    else if(k==='card') kb.innerHTML=`<label class="f">নমুনা উত্তর</label><textarea class="in" id="emodel" style="min-height:160px">${esc(K.model||'')}</textarea>`;
    kb.oninput=prev; kb.onchange=prev;
  }
  function drawToks(){
    const k=chipV('ek'), box=$('etoks'); if(!box) return;
    box.innerHTML=st.tokens.map((w,i)=>`<button class="tok ${k==='pick'&&st.t.has(i)?'t':''} ${k==='fix'&&st.e[i]?'e':''}" data-ti="${i}">${esc(w.replace(/_/g,' '))}</button>`).join(' ')+(st.tokens.length?`<div class="small muted">${k==='pick'?'চিহ্নিত: '+toBn(st.t.size)+'টি (এটাই নম্বর)':'ভুল অংশ: '+toBn(Object.keys(st.e).length)+'টি (এটাই নম্বর)'}</div>`:'');
    box.onclick=e=>{ const b=e.target.closest('[data-ti]'); if(!b) return; const i=+b.dataset.ti;
      if(k==='pick'){ st.t.has(i)?st.t.delete(i):st.t.add(i); }
      else { if(st.e[i]) delete st.e[i]; else st.e[i]={c:'',o:['','',''],t:''}; }
      drawToks(); prev(); };
    if(k==='fix'){
      $('eerr').innerHTML=Object.keys(st.e).sort((a,b)=>a-b).map(i=>{ const e=st.e[i], wrong=(e.o||[]).filter(x=>x!==e.c);
        return `<div class="erow" data-ei="${i}"><b class="bad">${esc(st.tokens[i].replace(/_/g,' '))}</b> →
        <div class="grid2" style="margin-top:4px"><div><span class="small">শুদ্ধ রূপ</span><input class="in" data-ec="${i}" value="${esc(e.c||'')}"></div><div><span class="small">ভুলের ধরন (ঐচ্ছিক)</span><input class="in" data-et="${i}" value="${esc(e.t||'')}" placeholder="বানান / অনুসর্গ / সাধু-চলিত মিশ্রণ…"></div></div>
        <span class="small">আরও ৩টি বিকল্প (একটিতে মূল ভুল রূপটিই রাখা ভালো)</span><div class="grid3">${[0,1,2].map(j=>`<input class="in" data-eo="${i}" value="${esc(wrong[j]!=null?wrong[j]:(j===0?st.tokens[i].replace(/_/g,' ').replace(/[।,;:?!]+$/,''):''))}">`).join('')}</div></div>`; }).join('');
    }
  }
  function collect(){
    const k=chipV('ek');
    const p={id:isNew?null:q.id,kind:k,chapter_id:$('ech').value,style:['mcq','two','pick','fix'].includes(k)?chipV('ey'):'general',status:chipV('est'),
      text:$('etx').value.trim(),stem:$('estem').value.trim(),grp_key:$('egrp').value.trim(),category:$('ecat').value.trim(),
      board_tags:$('ebt').value.split(/[,،;]/).map(s=>s.trim()).filter(Boolean),explain:$('eex').value.trim(),
      active:$('eac').checked,in_practice:$('eip').checked,in_test:$('eit').checked};
    if(k==='mcq'){ const o=getOpts('o'); p.options=o.opts; p.answer=o.ans; }
    else if(k==='identify'){ p.answer=$('eans').value; p.sub=$('esub').value.trim(); }
    else if(k==='two'){ const a=getOpts('a'), b=getOpts('b'); p.s1={prompt:$('s1p').value.trim(),options:a.opts}; p.a1=a.ans; p.s2={prompt:$('s2p').value.trim(),options:b.opts}; p.a2=b.ans; }
    else if(k==='pick'){ p.tokens=st.tokens.map(w=>w.replace(/_/g,' ')); p.t=[...st.t].sort((a,b)=>a-b); if(P.n) p.n=P.n; }
    else if(k==='fix'){ p.tokens=st.tokens.map(w=>w.replace(/_/g,' ')); p.full=($('efull')||{}).value||''; p.e={};
      Object.keys(st.e).forEach(i=>{ const c=($v.querySelector(`[data-ec="${i}"]`)||{}).value||''; const t=($v.querySelector(`[data-et="${i}"]`)||{}).value||'';
        const o=[c.trim(),...[...$v.querySelectorAll(`[data-eo="${i}"]`)].map(x=>x.value.trim())].filter(Boolean);
        st.e[i]={c:c.trim(),o:[...new Set(o)],t:t.trim()}; p.e[i]=st.e[i]; }); }
    else if(k==='card'){ p.model=$('emodel').value.trim(); p.in_test=false; }
    return p;
  }
  function prev(){
    try{ const p=collect(); const fake={kind:p.kind,style:p.style,text:p.text||'…',stem:p.stem,options:p.options,answer:p.answer,sub:p.sub,explain:p.explain,
      payload:{s1:p.s1,s2:p.s2,tokens:p.tokens},akey:{a1:p.a1,a2:p.a2,t:p.t,e:p.e,full:p.full,model:p.model}};
      $('prev').innerHTML=qPreview(fake,false); }catch(e){}
  }
  async function save(again){
    const p=collect();
    if(!p.chapter_id) return toast('অধ্যায় বাছাই করুন','err');
    try{ const r=await A('admin_save_q',{p}); store.set('bc_lastq',{kind:p.kind,style:p.style,chapter_id:p.chapter_id}); CH=null; badges();
      toast('সংরক্ষিত','ok'); if(again){ viewQEdit('new'); } else location.hash='#/bank'; }catch(e){ toast(errMsg(e),'err'); }
  }
  $('esv').onclick=()=>save(false); const s2=$('esv2'); if(s2) s2.onclick=()=>save(true);
  $('etx').oninput=prev; $('estem').oninput=()=>{ prev(); }; $('eex').oninput=prev;
  kindUI(); prev();
}
// ───────── আমদানি ─────────
function viewImport(){
  $v.innerHTML=`<a href="#/bank">← প্রশ্নব্যাংক</a><h2 class="h2">প্রশ্ন আমদানি</h2>
  <div class="card"><p>Claude বা অন্য কোথাও থেকে তৈরি প্রশ্নের ফাইল (<b>.json</b>) এখানে দিন। সব প্রশ্ন <b>খসড়া</b> হিসেবে যোগ হবে — শিক্ষার্থীরা দেখবে না, যতক্ষণ না আপনি প্রশ্নব্যাংকে দেখে অনুমোদন দেন।</p>
  <input type="file" id="ifile" accept=".json,application/json" class="in">
  <label class="f">অথবা লেখাটি এখানে পেস্ট করুন</label><textarea class="in" id="itext" style="min-height:160px;font-family:monospace;font-size:13px" placeholder='[{"kind":"mcq","chapter_id":"g_oporichita","text":"…","options":["…","…","…","…"],"answer":"…"}]'></textarea>
  <div id="iinfo" class="small muted" style="margin-top:6px"></div>
  <button class="btn primary" id="igo" style="width:100%;margin-top:12px">খসড়া হিসেবে যোগ করুন</button><div id="ires" style="margin-top:12px"></div></div>`;
  let rows=null, LES=null;
  const parse=txt=>{ try{ const j=JSON.parse(txt); LES=null;
    if(j&&j.type==='lessons'&&Array.isArray(j.lessons)){ LES=j; rows=null; $('iinfo').innerHTML='এটি <b>শিখি পাঠের</b> ফাইল — <b>'+esc(chName(j.chapter_id))+'</b> অধ্যায়ের '+toBn(j.lessons.length)+'টি পাঠ। আমদানি করলে এই অধ্যায়ের আগের শিখি পাঠ বদলে যাবে এবং সঙ্গে সঙ্গে শিক্ষার্থীরা দেখতে পাবে।'; return; }
    rows=Array.isArray(j)?j:(j.questions||null); if(!Array.isArray(rows)) throw 0;
    const by={}; rows.forEach(r=>{ by[r.chapter_id]=(by[r.chapter_id]||0)+1; });
    $('iinfo').innerHTML='পড়া গেছে <b>'+toBn(rows.length)+'টি</b> প্রশ্ন — '+Object.entries(by).map(([k,v])=>esc(chName(k))+' '+toBn(v)).join(', '); }
    catch(e){ rows=null; $('iinfo').innerHTML='<span class="bad">ফাইলটি পড়া যায়নি — ঠিক ফাইল কি না দেখুন।</span>'; } };
  chapters().catch(()=>{});
  $('ifile').onchange=e=>{ const f=e.target.files[0]; if(!f) return; const rd=new FileReader(); rd.onload=()=>{ $('itext').value=rd.result; parse(rd.result); }; rd.readAsText(f,'utf-8'); };
  $('itext').oninput=()=>parse($('itext').value);
  $('igo').onclick=async()=>{
    if(LES){ const btn=$('igo'); btn.disabled=true;
      try{ const r=await A('admin_import_lessons',{p:LES}); $('ires').innerHTML=`<div class="info">✅ ${esc(chName(r.chapter))} অধ্যায়ে ${toBn(r.count)}টি শিখি পাঠ যোগ হয়েছে। শিক্ষার্থীর অ্যাপে অধ্যায়টি খুললেই “শিখি” দেখা যাবে।</div>`; }
      catch(e){ toast(errMsg(e),'err'); } btn.disabled=false; return; }
    if(!rows||!rows.length) return toast('আগে ফাইল দিন','err');
    const btn=$('igo'); btn.disabled=true; let added=0, bad=[];
    try{ for(let i=0;i<rows.length;i+=500){ const r=await A('admin_import',{p_rows:rows.slice(i,i+500),p_status:'draft'}); added+=r.added; r.bad.forEach(b=>bad.push({row:b.row+i,error:b.error})); $('ires').innerHTML='<span class="spin"></span> '+toBn(Math.min(rows.length,i+500))+'/'+toBn(rows.length); } }
    catch(e){ toast(errMsg(e),'err'); }
    btn.disabled=false; CH=null; badges();
    $('ires').innerHTML=`<div class="info">${toBn(added)}টি প্রশ্ন খসড়া হিসেবে যোগ হয়েছে। <a href="#/bank" id="igob">প্রশ্নব্যাংকে দেখুন</a></div>${bad.length?`<div class="note" style="margin-top:8px">${toBn(bad.length)}টি সারি যোগ হয়নি:<br>${bad.slice(0,30).map(b=>'সারি '+toBn(b.row)+': '+esc(errMsg(b.error))).join('<br>')}</div>`:''}`;
    const gb=$('igob'); if(gb) gb.onclick=()=>store.set('bc_bankf',{status:'draft'});
  };
}

// ───────── রিপোর্ট ─────────
async function viewReports(){
  loading();
  let list; try{ [list]=await Promise.all([A('admin_reports'),chapters()]); }catch(e){ return fail(e); }
  $v.innerHTML=`<a href="#/bank">← প্রশ্নব্যাংক</a><h2 class="h2">শিক্ষার্থীদের রিপোর্ট</h2><p class="small muted">শিক্ষার্থীরা কোনো প্রশ্নে বা উত্তরে ভুল মনে করলে এখানে জানায়।</p>`+
  (list.length?list.map(r=>`<div class="qitem"><div class="small muted">${esc(fmtDateTime(r.at))} · ${esc(r.who||'নাম ছাড়া')} · ${esc(chName(r.chapter))}</div><div>${sentence(r.text)}</div>
    <div class="note small" style="margin:6px 0">“${esc(r.note||'(মন্তব্য নেই)')}”</div><div class="row"><a class="btn sm" href="#/bank/${r.qid}">প্রশ্নটি দেখুন/ঠিক করুন</a><button class="btn sm primary" data-res="${r.id}">✓ সমাধান হয়েছে</button></div></div>`).join(''):'<div class="card muted">কোনো রিপোর্ট নেই।</div>');
  $v.querySelectorAll('[data-res]').forEach(b=>b.onclick=async()=>{ try{ await A('admin_resolve_report',{p_id:+b.dataset.res}); b.closest('.qitem').remove(); badges(); }catch(e){ toast(errMsg(e),'err'); } });
}
