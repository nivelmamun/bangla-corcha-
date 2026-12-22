/* বাংলা চর্চা — শিক্ষক প্যানেল · admin-students.js
   শিক্ষার্থী, রোল-নাম তালিকা, পুরোনো হিসাব, সিলেবাস, আমার চর্চা
   ক্রম: admin-core.js → admin-today.js → admin-newtest.js → admin-test.js → admin-bank.js → admin-students.js → admin-settings.js (admin.html-এ এই ক্রমেই লোড হয়) */
'use strict';
// ───────── শিক্ষার্থী ─────────
async function viewStudents(){
  loading();
  let bt; try{ bt=await A('admin_batches'); }catch(e){ return fail(e); }
  const map=bt.map||{}; const f=Object.assign({batch:String(map['একাদশ']||''),grp:'',sort:'roll'},store.get('bc_stf',{}));
  const bopts=[...new Set([map['একাদশ'],map['দ্বাদশ'],...bt.batches.map(b=>b.batch)].filter(Boolean))].sort((a,b)=>b-a);
  const blabel=b=>(b==map['একাদশ']?'একাদশ':b==map['দ্বাদশ']?'দ্বাদশ':'পুরোনো')+' (HSC '+toBn(b)+')';
  $v.innerHTML=`<div class="row" style="justify-content:space-between"><h2 class="h2">শিক্ষার্থী</h2><div class="row"><a class="btn" href="#/roster">শিক্ষার্থী তালিকা (রোল-নাম)</a><button class="btn acc" id="sxl">⬇ Excel</button></div></div>
  <div class="card"><div class="row">${chipsHTML('fb',bopts.map(b=>[String(b),blabel(b)]),f.batch)}</div>
  <div class="row" style="margin-top:8px">${chipsHTML('fg',[['','সব বিভাগ'],...GROUPS.map(g=>[g,g])],f.grp)}
  <select class="in" id="fso" style="width:auto"><option value="roll">রোল অনুযায়ী</option><option value="seen">শেষ এসেছে</option><option value="today">আজকের সময়</option><option value="week">সপ্তাহের সময়</option><option value="acc">সঠিকের হার (কম আগে)</option><option value="ans">মোট উত্তর</option></select></div></div>
  <div id="sl"><span class="spin"></span></div>
  <div class="card"><b>শিক্ষাবর্ষ ও ব্যাচ</b><p class="small">এখন: একাদশ = HSC <b>${toBn(map['একাদশ']||'—')}</b> ব্যাচ · দ্বাদশ = HSC <b>${toBn(map['দ্বাদশ']||'—')}</b> ব্যাচ। শিক্ষার্থীর অ্যাকাউন্ট তার HSC সাল ধরে রাখা হয়, তাই শ্রেণি উন্নয়নে কারও কিছু করতে হয় না।</p>
  <button class="btn" id="promote">নতুন শিক্ষাবর্ষ শুরু করুন (একাদশ → দ্বাদশ)</button>
  ${bt.batches.filter(b=>!b.class).map(b=>`<div class="row small" style="margin-top:8px">পুরোনো ব্যাচ HSC ${toBn(b.batch)} — ${toBn(b.students)} জন <button class="btn sm danger" data-delb="${b.batch}">এই ব্যাচ মুছুন</button></div>`).join('')}</div>`;
  $('fso').value=f.sort;
  let list=[];
  async function load(){
    const F={batch:chipV('fb')||'',grp:chipV('fg')||'',sort:$('fso').value}; store.set('bc_stf',F);
    $('sl').innerHTML='<span class="spin"></span>';
    try{ list=await A('admin_students',{p:{batch:F.batch,grp:F.grp}}); }catch(e){ $('sl').innerHTML=esc(errMsg(e)); return; }
    const acc=s=>s.seen?Math.round(s.right*100/s.seen):0;
    const S={roll:(a,b)=>0,seen:(a,b)=>String(b.last_seen||'').localeCompare(String(a.last_seen||'')),today:(a,b)=>b.secs_today-a.secs_today,week:(a,b)=>b.secs_week-a.secs_week,acc:(a,b)=>acc(a)-acc(b),ans:(a,b)=>b.seen-a.seen}[F.sort];
    list.sort(S);
    const online=s=>s.last_seen&&serverNow()-Date.parse(s.last_seen)<180000;
    $('sl').innerHTML=list.length?`<p class="small muted">${toBn(list.length)} জন · আজ সক্রিয় ${toBn(list.filter(s=>s.secs_today>0).length)} জন</p><div class="scroll"><table class="tb"><thead><tr><th>রোল</th><th>নাম</th><th>বিভাগ</th><th>শেষ এসেছে</th><th>আজ</th><th>৭ দিন</th><th>মোট সময়</th><th>উত্তর</th><th>সঠিক</th><th>খাতায়</th></tr></thead><tbody>
      ${list.map(s=>`<tr class="click" data-st="${s.id}"><td>${toBn(s.roll)}</td><td>${online(s)?'<span class="dot"></span>':''}${esc(s.name)}${s.locked?' <span class="badge b-rep">লক</span>':''}${s.disabled?' <span class="badge b-draft">স্থগিত</span>':''}${online(s)&&s.activity?`<div class="small muted">${esc(s.activity)}</div>`:''}</td><td class="small">${esc(s.grp)}</td><td class="small">${ago(s.last_seen)}</td><td>${mins(s.secs_today)} মি.</td><td>${mins(s.secs_week)} মি.</td><td>${mins(s.secs_all)} মি.</td><td>${toBn(s.seen)}</td><td>${s.seen?toBn(acc(s))+'%':'—'}</td><td>${toBn(s.wb)}</td></tr>`).join('')}</tbody></table></div>`
      :'<div class="card muted">এই বাছাইয়ে কোনো অ্যাকাউন্ট নেই। শিক্ষার্থীরা অ্যাপে “অ্যাকাউন্ট খোলো” থেকে নিজেরাই অ্যাকাউন্ট খোলে।</div>';
    $v.querySelectorAll('[data-st]').forEach(r=>r.onclick=()=>location.hash='#/student/'+r.dataset.st);
  }
  chipBind('fb',load); chipBind('fg',load); $('fso').onchange=load;
  $('sxl').onclick=()=>{ const R=[['HSC ব্যাচ','শ্রেণি','বিভাগ','রোল','নাম','অ্যাকাউন্ট খোলা','শেষ এসেছে','আজ (মিনিট)','৭ দিন (মিনিট)','মোট সময় (মিনিট)','সক্রিয় দিন','মোট উত্তর','সঠিক','সঠিকের হার (%)','ভুলের খাতায়']];
    list.forEach(s=>R.push([s.batch,s.class||'',s.grp,isNaN(+s.roll)?s.roll:+s.roll,s.name,bnDigitsToEn(fmtDateTime(s.created_at)),s.last_seen?bnDigitsToEn(fmtDateTime(s.last_seen)):'',Math.round(s.secs_today/60),Math.round(s.secs_week/60),Math.round(s.secs_all/60),s.days,s.seen,s.right,s.seen?Math.round(s.right*100/s.seen):'',s.wb]));
    XLSX.download('শিক্ষার্থীদের চর্চা',[{name:'শিক্ষার্থী',rows:R,widths:[9,9,14,7,24,18,18,9,10,11,9,9,8,12,10]}]); };
  $('promote').onclick=async()=>{
    const a=+map['একাদশ'], b=+map['দ্বাদশ'];
    if(!(await confirmBox('নতুন শিক্ষাবর্ষ শুরু করবেন?',`এখনকার একাদশ (HSC ${toBn(a)}) দ্বাদশ হবে, আর নতুন একাদশ হবে HSC ${toBn(a+1)} ব্যাচ। এখনকার দ্বাদশ (HSC ${toBn(b)}) “পুরোনো ব্যাচ” হয়ে যাবে — তাদের অ্যাকাউন্ট থাকবে, চাইলে পরে মুছতে পারবেন। সাধারণত নতুন একাদশের ক্লাস শুরু হলে এটা করবেন।`,'হ্যাঁ, শুরু করুন','না'))) return;
    try{ await A('admin_set_batches',{p_map:{'একাদশ':a+1,'দ্বাদশ':a}}); toast('নতুন শিক্ষাবর্ষ শুরু হয়েছে','ok'); store.del('bc_stf'); viewStudents(); }catch(e){ toast(errMsg(e),'err'); }
  };
  $v.querySelectorAll('[data-delb]').forEach(btn=>btn.onclick=async()=>{
    if(!(await confirmBox('পুরোনো ব্যাচ মুছবেন?',`HSC ${toBn(btn.dataset.delb)} ব্যাচের সব অ্যাকাউন্ট, ভুলের খাতা ও অগ্রগতির হিসাব চিরতরে মুছে যাবে। আগে Excel নামিয়ে রাখুন।`,'মুছে ফেলুন','না',true))) return;
    try{ const r=await A('admin_delete_batch',{p_batch:+btn.dataset.delb}); toast(toBn(r.deleted)+'টি অ্যাকাউন্ট মুছে ফেলা হয়েছে'); viewStudents(); }catch(e){ toast(errMsg(e),'err'); } });
  load();
}
function progressHTML(r){
  const t=r.totals, acc=t.seen?Math.round(t.right*100/t.seen):0;
  const days={}; (r.days||[]).forEach(d=>days[d.day]=d);
  const list=[]; const now=new Date(serverNow());
  for(let k=29;k>=0;k--){ const d=new Date(now.getTime()-k*864e5); const key=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); list.push(Object.assign({key,d},days[key]||{seconds:0,answered:0})); }
  const maxS=Math.max(60,...list.map(x=>x.seconds));
  const ch=(r.chapters||[]).map(x=>Object.assign({},x,{name:chName(x.chapter),p:x.seen?Math.round(x.right*100/x.seen):0})).sort((a,b)=>a.p-b.p);
  const sty=Object.entries(r.styles||{}).filter(([k,v])=>v.seen).sort((a,b)=>typeSort(a[0],b[0]));
  return `<div class="stats"><div class="stat"><b>${toBn(t.seen)}</b>মোট উত্তর</div><div class="stat"><b>${toBn(acc)}%</b>সঠিকের হার</div><div class="stat"><b>${toBn(r.active_days)}</b>দিন চর্চা</div><div class="stat"><b>${mins(list.slice(-7).reduce((a,x)=>a+x.seconds,0))} মি.</b>গত ৭ দিন</div><div class="stat warn"><b>${toBn(t.wb)}</b>ভুলের খাতায়</div><div class="stat"><b>${toBn(t.mastered)}</b>শিখে ফেলেছে</div></div>
  <div class="card"><b>গত ৩০ দিনের সময় (মিনিট)</b><div class="bars">${list.map(x=>`<div class="${x.seconds?'':'z'}" style="height:${Math.max(2,Math.round(x.seconds*100/maxS))}%" title="${toBn(x.d.getDate())}/${toBn(x.d.getMonth()+1)}: ${mins(x.seconds)} মিনিট, ${toBn(x.answered)} উত্তর"></div>`).join('')}</div><div class="row small muted" style="justify-content:space-between"><span>৩০ দিন আগে</span><span>আজ</span></div></div>
  <div class="grid2"><div class="card"><b>অধ্যায়ভিত্তিক</b> <span class="small muted">(দুর্বল আগে)</span>${ch.map(x=>`<div style="margin:8px 0"><div class="row small" style="justify-content:space-between"><span>${esc(x.name)}</span><span>${toBn(x.p)}% · ${toBn(x.seen)} উত্তর${x.wb?' · খাতায় '+toBn(x.wb):''}</span></div><div class="barline"><i class="${pctCls(x.p)}" style="width:${x.p}%"></i></div></div>`).join('')||'<p class="muted small">এখনো চর্চা নেই।</p>'}</div>
  <div class="card"><b>প্রশ্নের ধরন অনুযায়ী</b>${sty.map(([k,v])=>{ const p=Math.round(v.right*100/v.seen); return `<div style="margin:8px 0"><div class="row small" style="justify-content:space-between"><span>${esc(typeLabel(k))}</span><span>${toBn(p)}% · ${toBn(v.seen)}</span></div><div class="barline"><i class="${pctCls(p)}" style="width:${p}%"></i></div></div>`; }).join('')||'<p class="muted small">—</p>'}</div></div>
  <div class="card"><b>সাম্প্রতিক চর্চা ও টেস্ট</b><table class="tb" style="margin-top:6px"><tr><th>সময়</th><th>কী</th><th>নম্বর</th><th>সময় লেগেছে</th></tr>${(r.sessions||[]).slice().reverse().slice(0,40).map(x=>`<tr><td class="small">${esc(fmtDateTime(x.at))}</td><td>${esc(x.label||'')}</td><td>${toBn(+x.score||0)}/${toBn(+x.total||0)}</td><td>${x.seconds?mins(x.seconds)+' মি.':'—'}</td></tr>`).join('')||'<tr><td colspan="4" class="muted">নেই</td></tr>'}</table></div>`;
}
async function viewStudent(id){
  loading();
  let r; try{ [r]=await Promise.all([A('admin_student_report',{p_id:id}),chapters()]); }catch(e){ return fail(e); }
  const s=r.student; if(!s){ location.hash='#/students'; return; }
  $v.innerHTML=`<a href="#/students">← শিক্ষার্থী</a><h2 class="h2">${esc(s.name)}</h2>
  <p class="muted" style="margin-top:-4px">${esc((s.class||'পুরোনো ব্যাচ')+' · '+s.grp+' · রোল '+toBn(s.roll)+' · HSC '+toBn(s.batch))} · অ্যাকাউন্ট খোলা ${esc(fmtDateTime(s.created_at))} · শেষ এসেছে ${ago(s.last_seen)}</p>
  ${progressHTML(r)}
  <div class="card"><b>অ্যাকাউন্ট</b><p class="small muted">শিক্ষার্থী পিন ও জন্মতারিখ দুটোই ভুলে গেলে এখান থেকে নতুন পিন দিন।</p>
  <div class="row"><input class="in num" id="npin" inputmode="numeric" maxlength="4" placeholder="নতুন পিন"><button class="btn" id="spin">পিন বদলান</button><span style="flex:1"></span><button class="btn danger" id="sdel">অ্যাকাউন্ট মুছুন</button></div>
  <div class="row" style="margin-top:12px">${s.disabled?'<span class="badge b-draft">অ্যাকাউন্ট স্থগিত আছে</span>':''}<button class="btn" id="sdis">${s.disabled?'অ্যাকাউন্ট আবার চালু করুন':'অ্যাকাউন্ট স্থগিত করুন'}</button></div>
  <p class="small muted" style="margin:4px 0 0">স্থগিত থাকলে শিক্ষার্থী লগইন বা অনুশীলন করতে পারবে না; তার হিসাব মুছবে না।</p></div>`;
  $('sdis').onclick=async()=>{ const on=!s.disabled; if(on&&!(await confirmBox('অ্যাকাউন্ট স্থগিত করবেন?','শিক্ষার্থী সঙ্গে সঙ্গে লগআউট হয়ে যাবে।','স্থগিত করুন','না',true))) return;
    try{ await A('admin_student_disable',{p_id:id,p_on:on}); toast(on?'স্থগিত করা হয়েছে':'আবার চালু হয়েছে','ok'); viewStudent(id); }catch(e){ toast(errMsg(e),'err'); } };
  $('spin').onclick=async()=>{ const p=toEn($('npin').value).replace(/\D/g,''); if(p.length!==4) return toast('৪ অঙ্কের পিন দিন','err');
    try{ await A('admin_student_pin',{p_id:id,p_pin:p}); toast('পিন বদলেছে — শিক্ষার্থীকে নতুন পিনটি জানিয়ে দিন','ok'); $('npin').value=''; }catch(e){ toast(errMsg(e),'err'); } };
  $('sdel').onclick=async()=>{ if(!(await confirmBox('অ্যাকাউন্ট মুছবেন?','এই শিক্ষার্থীর ভুলের খাতা ও অগ্রগতির হিসাব চিরতরে মুছে যাবে। টেস্টের ফল থেকে যাবে।','মুছুন','না',true))) return;
    try{ await A('admin_student_delete',{p_id:id}); toast('মুছে ফেলা হয়েছে'); location.hash='#/students'; }catch(e){ toast(errMsg(e),'err'); } };
}

// ───────── শিক্ষার্থী তালিকা (রোল-নাম) ─────────
async function viewRoster(){
  loading();
  let list; try{ list=await A('admin_roster'); }catch(e){ return fail(e); }
  const groups={}; list.forEach(r=>{ const k=r.class+' · '+r.grp; (groups[k]=groups[k]||[]).push(r); });
  $v.innerHTML=`<a href="#/students">← শিক্ষার্থী</a><h2 class="h2">শিক্ষার্থী তালিকা (রোল-নাম)</h2>
  <p class="muted small">তালিকা দিলে অ্যাকাউন্ট খোলার সময় বা টেস্টে রোল লিখলেই তালিকার নাম বসবে, আর নাম না মিললে টেস্টের তালিকায় দেখাবে। তালিকা না দিলেও অ্যাপ চলবে।</p>
  <div class="card"><b>তালিকা যোগ করুন</b>
  <label class="f">শ্রেণি</label>${chipsHTML('rc',LEVELS.map(x=>[x,x]),'একাদশ')}
  <label class="f">বিভাগ</label>${chipsHTML('rg',GROUPS.map(x=>[x,x]),'বিজ্ঞান')}
  <label class="f">রোল ও নাম</label><textarea class="in" id="rt" placeholder="প্রতি লাইনে একজন: রোল তারপর নাম। Excel থেকে দুটি কলাম (রোল, নাম) কপি করে এখানে পেস্ট করতে পারেন।&#10;১	আয়েশা সিদ্দিকা&#10;২	মোঃ তানভীর হাসান"></textarea>
  <div id="rp" class="small muted" style="margin-top:6px"></div>
  <label class="cbx"><input type="checkbox" id="rr">এই শ্রেণি ও বিভাগের আগের তালিকা মুছে নতুনটি বসান</label>
  <button class="btn primary" id="radd" style="margin-top:10px">যোগ করুন</button></div>
  ${Object.keys(groups).length?Object.entries(groups).map(([k,rows])=>`<div class="card"><div class="row" style="justify-content:space-between"><b>${esc(k)} — ${toBn(rows.length)} জন</b><button class="btn sm" data-del="${esc(k)}">এই তালিকা মুছুন</button></div>
    <details><summary style="cursor:pointer">দেখুন</summary><div class="scroll" style="max-height:340px;margin-top:6px"><table class="tb"><tr><th>রোল</th><th>নাম</th></tr>${rows.map(r=>`<tr><td>${toBn(r.roll)}</td><td>${esc(r.name)}</td></tr>`).join('')}</table></div></details></div>`).join(''):'<p class="muted">এখনো কোনো তালিকা নেই।</p>'}`;
  chipBind('rc'); chipBind('rg');
  const parse=()=>$('rt').value.split(/\r?\n/).map(l=>l.trim()).filter(Boolean).map(l=>{ const m=toEn(l).match(/^(\d+)[\s,;।:.\-–]+(.+)$/); return m?{roll:m[1],name:l.replace(/^[\d০-৯]+[\s,;।:.\-–]+/,'').trim()}:null; });
  $('rt').oninput=()=>{ const p=parse(); const ok=p.filter(Boolean).length, bad=p.length-ok; $('rp').textContent=`${toBn(ok)} জন পড়া গেছে${bad?` · ${toBn(bad)}টি লাইন বোঝা যায়নি (রোল আগে, তারপর নাম দিন)`:''}`; };
  $('radd').onclick=async()=>{ const rows=parse().filter(Boolean); if(!rows.length) return toast('কোনো সারি পড়া যায়নি','err');
    try{ const r=await A('admin_roster_upsert',{p_class:chipV('rc'),p_group:chipV('rg'),p_rows:rows,p_replace:$('rr').checked}); toast(toBn(r.count)+' জন যোগ হয়েছে','ok'); viewRoster(); }catch(e){ toast(errMsg(e),'err'); } };
  $v.querySelectorAll('[data-del]').forEach(b=>b.onclick=async()=>{ const [c,g]=b.dataset.del.split(' · ');
    if(!(await confirmBox('তালিকা মুছবেন?',b.dataset.del+' — এর পুরো তালিকা মুছে যাবে।','মুছুন','না',true))) return;
    try{ await A('admin_roster_delete',{p_class:c,p_group:g}); viewRoster(); }catch(e){ toast(errMsg(e),'err'); } });
}

// ───────── অ্যাকাউন্ট ছাড়া চর্চার পুরোনো হিসাব ─────────
async function viewPractice(){
  loading();
  const days=store.get('ss_pdays',30);
  let list; try{ list=await A('admin_practice_log',{p_days:days}); }catch(e){ return fail(e); }
  const who=a=>(a.name||'')+(a.roll?' (রোল '+toBn(a.roll)+')':'');
  $v.innerHTML=`<a href="#/settings">← সেটিংস</a><h2 class="h2">অ্যাকাউন্ট ছাড়া চর্চার হিসাব</h2><p class="small muted">অ্যাকাউন্ট খোলার ব্যবস্থা চালুর আগের, বা লগইন না করে করা চর্চা। অ্যাকাউন্টধারীদের হিসাব “শিক্ষার্থী” পাতায়।</p>
  <div class="row">${chipsHTML('pd',[['7','৭ দিন'],['30','৩০ দিন'],['90','৯০ দিন'],['365','১ বছর']],String(days))}<button class="btn" id="pclr">সব মুছুন</button></div>
  <div class="scroll" style="margin-top:10px"><table class="tb"><tr><th>সময়</th><th>শিক্ষার্থী</th><th>ধরন</th><th>বিষয়</th><th>নম্বর</th><th>সময় লেগেছে</th></tr>
  ${list.slice(0,500).map(a=>`<tr><td>${esc(fmtDateTime(a.created_at))}</td><td>${esc(who(a)||'—')} <span class="small muted">${esc([a.class,a.grp].filter(Boolean).join(' · '))}</span></td><td>${esc(a.mode||'')}</td><td>${esc(a.category||'')}</td><td>${toBn(a.correct??'')}/${toBn(a.total??'')}</td><td>${toBn(Math.round((a.seconds||0)/60*10)/10)} মি.</td></tr>`).join('')||'<tr><td colspan="6" class="muted">নেই</td></tr>'}</table></div>`;
  chipBind('pd',()=>{ store.set('ss_pdays',+chipV('pd')); viewPractice(); });
  $('pclr').onclick=async()=>{ if(!(await confirmBox('সব মুছবেন?','এটি আর ফেরানো যাবে না।','মুছুন','না',true))) return; try{ await A('admin_clear_practice_log'); viewPractice(); }catch(e){ toast(errMsg(e),'err'); } };
}

// ───────── সিলেবাস ─────────
async function viewSyllabus(){
  loading();
  try{ await chapters(true); }catch(e){ return fail(e); }
  $v.innerHTML=`<h2 class="h2">সিলেবাস ও অধ্যায়</h2>
  <div class="info small">কোন অধ্যায় কোন পরীক্ষার — এখান থেকে বদলানো যায়। শিক্ষার্থীরা “বার্ষিক” বাছলে অর্ধবার্ষিক + বার্ষিক, আর “নির্বাচনি” বাছলে তিনটিরই অধ্যায় পায়।<br><b>গুরুত্ব</b>: প্রথম পত্রের বহুনির্বাচনি মডেল টেস্টে কোন অধ্যায় থেকে কত প্রশ্ন আসবে, তার অনুপাত (বোর্ডে উপন্যাস ও নাটক থেকে বেশি প্রশ্ন আসে বলে এদের গুরুত্ব ৩)। <b>চালু</b> টিক তুলে দিলে অধ্যায়টি শিক্ষার্থীদের কাছে লুকানো থাকবে।</div>
  ${[1,2].map(p=>`<h3>বাংলা ${p===1?'প্রথম':'দ্বিতীয়'} পত্র</h3><div class="scroll" style="max-height:none"><table class="tb"><tr><th>অধ্যায়</th><th>ভাগ</th><th>পরীক্ষা</th><th>গুরুত্ব</th><th>চালু</th><th>অনুমোদিত</th><th>খসড়া</th><th>বোর্ড</th><th>ধরন</th></tr>
  ${CH.filter(c=>c.paper===p).map(c=>`<tr data-ch="${c.id}"><td><b>${esc(c.name)}</b>${c.author?`<div class="small muted">${esc(c.author)}</div>`:''}</td><td class="small">${PARTS[c.part]}</td>
   <td><select class="in" data-k="exam" style="width:auto">${EXAMS.map(([v,t])=>`<option value="${v}" ${c.exam===v?'selected':''}>${t}</option>`).join('')}</select></td>
   <td><input class="in num" data-k="weight" type="number" min="0" max="20" step="0.5" value="${c.weight}" style="width:70px"></td><td><input type="checkbox" data-k="active" ${c.active?'checked':''} style="width:18px;height:18px"></td>
   <td>${toBn(c.approved)}</td><td>${c.draft?`<span class="badge b-draft">${toBn(c.draft)}</span>`:'—'}</td><td>${toBn(c.board)}</td><td class="small">${Object.entries(c.by||{}).sort((a,b)=>typeSort(a[0],b[0])).map(([k,v])=>esc(typeLabel(k))+' '+toBn(v)).join(', ')||'—'}</td></tr>`).join('')}</table></div>`).join('')}`;
  $v.querySelectorAll('tr[data-ch]').forEach(tr=>tr.onchange=async()=>{
    const p={id:tr.dataset.ch,exam:tr.querySelector('[data-k=exam]').value,weight:tr.querySelector('[data-k=weight]').value,active:tr.querySelector('[data-k=active]').checked};
    try{ await A('admin_save_chapter',{p}); toast('সংরক্ষিত','ok'); CH=null; }catch(e){ toast(errMsg(e),'err'); } });
}

// ───────── আমার চর্চা ─────────
async function viewMine(){
  loading();
  let r; try{ [r]=await Promise.all([A('admin_teacher_progress'),chapters()]); }catch(e){ return fail(e); }
  $v.innerHTML=`<h2 class="h2">আমার চর্চা</h2>
  <div class="card"><p style="margin-top:0">শিক্ষার্থীর অ্যাপটি আপনি নিজে ব্যবহার করে দেখতে পারেন — প্রশ্ন, ব্যাখ্যা, মডেল টেস্ট, ভুলের খাতা সব। আপনার চর্চার হিসাব আলাদা থাকবে, ক্লাসের হিসাবে বা “শিক্ষার্থী” তালিকায় আসবে না।</p>
  <button class="btn primary" id="go">▶ শিক্ষার্থীর অ্যাপে চর্চা শুরু করুন</button><p class="small muted">নতুন ট্যাবে খুলবে; এই ফোন/কম্পিউটারে আপনি “শিক্ষক” হিসেবে লগইন থাকবেন।</p></div>
  <h3>আমার অগ্রগতি</h3>${r.ok?progressHTML(r):'<p class="muted">এখনো চর্চা শুরু করেননি।</p>'}`;
  $('go').onclick=async()=>{
    const w=window.open('about:blank','_blank');
    try{ const s=await A('admin_teacher_session'); const url=studentUrl()+'#/teacher/'+s.token; if(w) w.location.href=url; else location.href=url; }
    catch(e){ if(w) w.close(); toast(errMsg(e),'err'); }
  };
}
