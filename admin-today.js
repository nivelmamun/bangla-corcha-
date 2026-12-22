/* বাংলা চর্চা — শিক্ষক প্যানেল · admin-today.js
   শিখি পাঠের প্রশ্নসংখ্যা, আজকের চিত্র, টেস্টের তালিকা
   ক্রম: admin-core.js → admin-today.js → admin-newtest.js → admin-test.js → admin-bank.js → admin-students.js → admin-settings.js (admin.html-এ এই ক্রমেই লোড হয়) */
'use strict';
// ───────── শিখি পাঠ: প্রশ্নসংখ্যা ─────────
async function viewLearnSet(){
  loading();
  let L; try{ L=await A('admin_lessons'); await chapters(); }catch(e){ return fail(e); }
  const by={}; L.forEach(l=>{ (by[l.chapter_id]=by[l.chapter_id]||[]).push(l); });
  let h=`<a href="#/bank" class="small">← প্রশ্নব্যাংক</a><h2 class="h2">শিখি পাঠ — অনুশীলনের প্রশ্নসংখ্যা</h2>
  <p class="small muted">প্রতিটি পাঠের শেষে “অনুশীলন শুরু করো” চাপলে কয়টি প্রশ্ন আসবে, এখানে ঠিক করুন। “গুলিয়ে যায় এমন” ঘরে লিখুন মোট প্রশ্নের কত ভাগ অন্য (বিভ্রান্তিকর) শ্রেণি থেকে আসবে — ০ দিলে শুধু ওই পাঠের প্রশ্ন আসবে। নতুন পাঠ যোগ করতে <a href="#/import">আমদানি</a> থেকে শিখি ফাইল দিন।</p>`;
  if(!L.length) h+=`<div class="card"><p>এখনো কোনো শিখি পাঠ আমদানি করা হয়নি।</p></div>`;
  Object.keys(by).forEach(ch=>{
    h+=`<div class="card"><b>${esc(chName(ch))}</b><table class="tb" style="margin-top:8px"><tr><th>পাঠ</th><th style="width:90px">প্রশ্নসংখ্যা</th><th style="width:120px">গুলিয়ে যায় এমন (%)</th></tr>`+
      by[ch].map(l=>`<tr data-ch="${esc(ch)}" data-id="${esc(l.id)}"><td>${esc(l.no||'')}. ${esc(l.title)}</td><td><input class="in num" data-k="n" value="${toBn(l.n)}" style="width:70px"></td><td>${l.has_mix?`<input class="in num" data-k="s" value="${toBn(Math.round(l.share*100))}" style="width:70px">`:'<span class="small muted">—</span>'}</td></tr>`).join('')+
      `</table><button class="btn primary" data-save="${esc(ch)}" style="margin-top:10px">সংরক্ষণ করুন</button></div>`;
  });
  $v.innerHTML=h;
  $v.querySelectorAll('[data-save]').forEach(b=>b.onclick=async()=>{ b.disabled=true;
    try{ for(const tr of $v.querySelectorAll(`tr[data-ch="${b.dataset.save}"]`)){
        const n=parseInt(toEn(tr.querySelector('[data-k=n]').value),10); if(!(n>=1&&n<=50)){ toast('প্রশ্নসংখ্যা ১ থেকে ৫০-এর মধ্যে দিন','err'); b.disabled=false; return; }
        const si=tr.querySelector('[data-k=s]'); let sh=null; if(si){ const v=parseInt(toEn(si.value),10); sh=Math.min(60,Math.max(0,isNaN(v)?0:v))/100; }
        await A('admin_lesson_set',{p_chapter:tr.dataset.ch,p_id:tr.dataset.id,p_n:n,p_share:sh}); }
      toast('সংরক্ষিত — শিক্ষার্থীরা অ্যাপ নতুন করে খুললে পরিবর্তন দেখবে','ok'); }
    catch(e){ toast(errMsg(e),'err'); } b.disabled=false; });
}

// ───────── আজকের চিত্র ─────────
async function viewLive(soft){
  if(!soft) loading();
  let lv,ov,hard,cc;
  try{ [lv,ov,hard,cc]=await Promise.all([A('admin_live'),A('admin_overview'),A('admin_hard_questions',{p_batch:null}),A('admin_class_chapters',{p_batch:null}),chapters()]); }
  catch(e){ if(!soft) fail(e); return; }
  if(location.hash&&!location.hash.startsWith('#/live')&&location.hash!=='#/') return;
  const y=window.scrollY, t=lv.today;
  const days={}; lv.days.forEach(d=>days[d.day]=d);
  const list=[]; const now=new Date(serverNow());
  for(let k=13;k>=0;k--){ const d=new Date(now.getTime()-k*864e5); const key=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); list.push(Object.assign({key,d},days[key]||{active:0,seconds:0,answered:0})); }
  const maxA=Math.max(1,...list.map(x=>x.active));
  const ch=cc.map(x=>Object.assign(x,{p:x.seen?Math.round(x.right*100/x.seen):0,name:chName(x.chapter)})).sort((a,b)=>a.p-b.p);
  let h=`<h2 class="h2">আজকের চিত্র</h2>
  <div class="stats"><div class="stat"><b>${toBn(lv.online.length)}</b>এখন অ্যাপে</div><div class="stat"><b>${toBn(lv.in_test)}</b>এখন টেস্টে</div>
  <div class="stat"><b>${toBn(t.active)}</b>আজ চর্চা করেছে</div><div class="stat"><b>${mins(t.seconds)} মি.</b>আজ মোট সময়</div><div class="stat"><b>${toBn(t.answered)}</b>আজ উত্তর</div><div class="stat"><b>${toBn(lv.accounts)}</b>অ্যাকাউন্ট</div></div>
  ${ov.drafts||ov.reports?`<div class="row" style="margin-top:10px">${ov.drafts?`<a class="btn" href="#/bank" id="gdraft">📝 অনুমোদনের অপেক্ষায় ${toBn(ov.drafts)}টি প্রশ্ন</a>`:''}${ov.reports?`<a class="btn" href="#/reports">⚑ শিক্ষার্থীদের রিপোর্ট ${toBn(ov.reports)}টি</a>`:''}</div>`:''}
  <div class="grid2"><div class="card"><b><span class="dot"></span>এখন অ্যাপে আছে (${toBn(lv.online.length)})</b>
  ${lv.online.length?`<table class="tb" style="margin-top:6px"><tr><th>শিক্ষার্থী</th><th>কী করছে</th></tr>${lv.online.map(s=>`<tr class="click" data-st="${s.id}"><td>${esc(s.name)}<div class="small muted">${esc((s.class||'')+' · '+s.grp+' · রোল '+toBn(s.roll))}</div></td><td class="small">${esc(s.activity||'অ্যাপ খোলা')}<div class="muted">${ago(s.last_seen)}</div></td></tr>`).join('')}</table>`:'<p class="muted small">এখন কেউ অ্যাপে নেই।</p>'}
  <p class="small muted" style="margin-bottom:0">প্রতি ৩০ সেকেন্ডে নিজে থেকে হালনাগাদ হয়।</p></div>
  <div class="card"><b>গত ১৪ দিন — প্রতিদিন কতজন চর্চা করেছে</b><div class="bars">${list.map(x=>`<div class="${x.active?'':'z'}" style="height:${Math.max(2,Math.round(x.active*100/maxA))}%" title="${toBn(x.d.getDate())}: ${toBn(x.active)} জন, ${mins(x.seconds)} মিনিট"></div>`).join('')}</div>
  <div class="row small muted" style="justify-content:space-between"><span>১৪ দিন আগে</span><span>আজ</span></div>
  <p class="small">আজ নামবিহীন (অ্যাকাউন্ট ছাড়া) চর্চা: ${toBn(t.anon)} বার</p></div></div>
  <div class="grid2"><div class="card"><b>অধ্যায়ভিত্তিক ক্লাসের সঠিকের হার</b> <span class="small muted">(দুর্বল আগে)</span>
  ${ch.length?ch.map(x=>`<div style="margin:8px 0"><div class="row small" style="justify-content:space-between"><span>${esc(x.name)}</span><span>${toBn(x.p)}% · ${toBn(x.students)} জন · ${toBn(x.seen)} উত্তর</span></div><div class="barline"><i class="${pctCls(x.p)}" style="width:${x.p}%"></i></div></div>`).join(''):'<p class="muted small">এখনো তথ্য জমেনি।</p>'}</div>
  <div class="card"><b>যে প্রশ্নে সবচেয়ে বেশি ভুল</b> <span class="small muted">(কমপক্ষে ৩ বার দেওয়া)</span>
  ${hard.length?hard.slice(0,12).map(q=>`<div class="qitem small"><div>${sentence(q.text)}</div><div class="muted">${esc(chName(q.chapter))} · ভুলের হার ${toBn(Math.round(q.rate*100))}% · ${toBn(q.students)} জন <a href="#/bank/${q.qid}">দেখুন</a></div></div>`).join(''):'<p class="muted small">এখনো তথ্য জমেনি।</p>'}</div></div>
  <div class="card"><b>৭ দিনের বেশি অ্যাপ খোলেনি (${toBn(lv.idle.length)} জন)</b>
  ${lv.idle.length?`<details><summary style="cursor:pointer">তালিকা দেখুন</summary><table class="tb" style="margin-top:6px"><tr><th>শ্রেণি</th><th>বিভাগ</th><th>রোল</th><th>নাম</th><th>শেষ এসেছিল</th></tr>${lv.idle.map(s=>`<tr><td>${esc(s.class)}</td><td>${esc(s.grp)}</td><td>${toBn(s.roll)}</td><td>${esc(s.name)}</td><td>${s.last_seen?esc(fmtDateTime(s.last_seen)):'কখনো না'}</td></tr>`).join('')}</table></details>`:'<p class="muted small">সবাই নিয়মিত।</p>'}</div>`;
  $v.innerHTML=h;
  if(soft) window.scrollTo(0,y);
  $v.querySelectorAll('[data-st]').forEach(r=>r.onclick=()=>location.hash='#/student/'+r.dataset.st);
  const gd=$('gdraft'); if(gd) gd.onclick=()=>store.set('bc_bankf',Object.assign(store.get('bc_bankf',{}),{status:'draft'}));
  if(!soft){ clearInterval(refreshT); refreshT=setInterval(()=>{ if(!document.hidden) viewLive(true); },30000); }
}

// ───────── টেস্টের তালিকা ─────────
async function viewTests(){
  loading();
  try{
    const [list,ov]=await Promise.all([A('admin_list_tests'),A('admin_overview')]);
    let h=`<div class="row" style="justify-content:space-between"><h2 class="h2">টেস্ট</h2><a class="btn primary" href="#/new">＋ নতুন টেস্ট</a></div>
    <div class="stats"><div class="stat"><b>${toBn(ov.questions)}</b>অনুমোদিত প্রশ্ন (বোর্ড ${toBn(ov.board)})</div><div class="stat"><b>${toBn(ov.tests)}</b>মোট টেস্ট</div><div class="stat"><b>${toBn(ov.attempts)}</b>অংশগ্রহণ</div><div class="stat"><b>${toBn(ov.students)}</b>অ্যাকাউন্ট</div></div>
    <div class="note" style="margin-top:12px">শিক্ষার্থীদের লিংক: <b>${esc(studentUrl())}</b> <button class="btn sm" id="cp">কপি</button></div><div class="tlist">`;
    if(!list.length) h+='<div class="card muted">এখনো কোনো টেস্ট বানানো হয়নি। “নতুন টেস্ট” চাপুন।</div>';
    list.forEach(t=>{ h+=`<div class="card t" data-id="${t.id}"><div><b>${esc(t.title)}</b> <span class="badge b-${t.status}">${STAT[t.status]}</span>
      <div class="small muted">কোড ${toBn(t.code)} · ${t.class_filter==='সব'?'সব শ্রেণি':esc(t.class_filter)} · ${t.group_filter==='সব'?'সব বিভাগ':esc(t.group_filter)} · ${toBn(t.num_questions)}টি প্রশ্ন/নম্বর · ${toBn(t.duration_min)} মিনিট · ${esc(fmtDateTime(t.created_at))}</div></div>
      <div style="text-align:right;white-space:nowrap"><b>${toBn(t.submitted)}</b>/${toBn(t.joined)}<div class="small muted">জমা/ঢুকেছে</div></div></div>`; });
    $v.innerHTML=h+'</div>';
    $v.querySelectorAll('.t[data-id]').forEach(el=>el.onclick=()=>location.hash='#/test/'+el.dataset.id);
    $('cp').onclick=()=>copy(studentUrl());
  }catch(e){ fail(e); }
}
