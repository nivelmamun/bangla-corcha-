/* বাংলা চর্চা — শিক্ষক প্যানেল · admin-settings.js
   সেটিংস ও প্যানেল চালু (boot)
   ক্রম: admin-core.js → admin-today.js → admin-newtest.js → admin-test.js → admin-bank.js → admin-students.js → admin-settings.js (admin.html-এ এই ক্রমেই লোড হয়) */
'use strict';
// ───────── সেটিংস ─────────
async function viewSettings(){
  loading();
  let ov,sg; try{ [ov,sg]=await Promise.all([A('admin_overview'),A('admin_storage')]); }catch(e){ return fail(e); }
  const s=ov.settings||{}, url=studentUrl();
  const pct=Math.round(sg.db_bytes*100/sg.limit_bytes), mb=b=>toBn((b/1048576).toFixed(1));
  $v.innerHTML=`<h2 class="h2">সেটিংস</h2>
  <div class="card"><b>শিক্ষার্থীদের লিংক</b><p style="word-break:break-all"><a href="${esc(url)}" target="_blank" rel="noopener">${esc(url)}</a></p>
  <div class="row"><button class="btn" id="cp">লিংক কপি করুন</button><a class="btn" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent((s.app_name||'বাংলা চর্চা')+' — বাংলা ১ম ও ২য় পত্রের চর্চা, মডেল টেস্ট আর স্যারের টেস্ট: '+url)}">WhatsApp-এ পাঠান</a></div></div>
  <div class="card"><b>অ্যাপে যা দেখাবে</b>
  <label class="f">অ্যাপের নাম</label><input class="in" id="sa" value="${esc(s.app_name||'বাংলা চর্চা')}">
  <label class="f">কলেজের নাম</label><input class="in" id="sc" value="${esc(s.college||'')}">
  <label class="f">শিক্ষকের নাম</label><input class="in" id="st" value="${esc(s.teacher||'')}">
  <label class="f">ভুলের খাতা থেকে সরবে পরপর কতবার ঠিক হলে</label><select class="in" id="sw" style="width:auto">${[1,2,3].map(n=>`<option value="${n}" ${+s.wb_master===n||(!s.wb_master&&n===2)?'selected':''}>${toBn(n)} বার</option>`).join('')}</select>
  <label class="cbx" style="margin-top:12px"><input type="checkbox" id="sl" ${s.log_practice!==false?'checked':''}>অ্যাকাউন্ট ছাড়া চর্চার হিসাবও রাখা হবে</label>
  <button class="btn primary" id="ss" style="margin-top:12px">সংরক্ষণ করুন</button></div>
  <div class="card"><b>শিক্ষার্থীদের নোটিশ</b><p class="small muted">এখানে যা লিখবেন, শিক্ষার্থীদের অ্যাপের প্রথম পাতায় উপরে দেখাবে। খালি রাখলে কিছু দেখাবে না।</p>
  <textarea class="in" id="snot" rows="3" placeholder="যেমন: আগামীকাল সমাস অধ্যায়ের টেস্ট হবে।">${esc(s.notice||'')}</textarea>
  <button class="btn primary" id="snots" style="margin-top:8px">নোটিশ সংরক্ষণ করুন</button></div>
  <div class="card"><b>অ্যাকাউন্ট খোলা ও প্রবেশ</b>
  <label class="cbx" style="margin-top:8px"><input type="checkbox" id="sro" ${s.reg_open!==false?'checked':''}>নতুন অ্যাকাউন্ট খোলা যাবে</label>
  <label class="cbx" style="margin-top:8px"><input type="checkbox" id="srr" ${s.roster_only===true?'checked':''}>শুধু শিক্ষার্থী তালিকায় (রোল-নাম) থাকা রোলেই অ্যাকাউন্ট খোলা যাবে</label>
  <p class="small muted" style="margin:4px 0 0">দ্বিতীয়টি চালুর আগে <a href="#/roster">শিক্ষার্থী তালিকা</a> পূরণ করে নিন — নইলে কেউ অ্যাকাউন্ট খুলতে পারবে না।</p>
  <button class="btn primary" id="sreg" style="margin-top:10px">সংরক্ষণ করুন</button>
  <hr style="margin:14px 0;border:0;border-top:1px solid var(--line)">
  <b>সব শিক্ষার্থীকে লগআউট</b><p class="small muted">কোনো ফোন হারালে বা সন্দেহজনক কিছু ঘটলে ব্যবহার করুন। শিক্ষার্থীদের আবার রোল ও পিন দিয়ে ঢুকতে হবে; তাদের হিসাব মুছবে না।</p>
  <button class="btn danger" id="slo">সবাইকে লগআউট করুন</button></div>
  <div class="card"><b>ক্লাসভিত্তিক অধ্যায় দেখানো</b><p class="small muted">কোন শ্রেণির শিক্ষার্থী অনুশীলনে কোন পরীক্ষার অধ্যায় দেখবে। (অ্যাকাউন্ট ছাড়া চর্চায় ও শিক্ষকের নিজের চর্চায় সব দেখাবে।)</p>
  ${['একাদশ','দ্বাদশ'].map(c=>{ const cur=(s.class_exams&&s.class_exams[c])||['half','annual','test']; return `<div class="row" style="margin-top:6px"><b style="min-width:60px">${c}</b>${[['half','অর্ধবার্ষিক'],['annual','বার্ষিক'],['test','নির্বাচনি']].map(([v,t])=>`<label class="cbx"><input type="checkbox" data-ce="${c}" value="${v}" ${cur.includes(v)?'checked':''}>${t}</label>`).join('')}</div>`; }).join('')}
  <button class="btn primary" id="sce" style="margin-top:10px">সংরক্ষণ করুন</button></div>
  <div class="card"><b>রক্ষণাবেক্ষণ (অ্যাপ সাময়িক বন্ধ)</b><p class="small muted">চালু করলে শিক্ষার্থীরা অনুশীলন, লগইন বা নতুন অ্যাকাউন্ট খুলতে পারবে না — শুধু নিচের বার্তাটি দেখবে। স্যারের টেস্ট ও শিক্ষকের নিজের চর্চা চলবে।</p>
  <label class="cbx"><input type="checkbox" id="smn" ${s.maintenance===true?'checked':''}>অ্যাপ সাময়িক বন্ধ রাখুন</label>
  <input class="in" id="smm" style="margin-top:8px" value="${esc(s.maint_msg||'')}" placeholder="যেমন: নতুন প্রশ্ন যোগ হচ্ছে, সন্ধ্যা ৭টায় আবার চালু হবে।">
  <button class="btn primary" id="smns" style="margin-top:8px">সংরক্ষণ করুন</button></div>
  <div class="card"><b>ব্যাকআপ</b><p class="small muted">সব প্রশ্ন, অধ্যায়, সেটিংস, শিক্ষার্থী তালিকা ও অ্যাকাউন্টের তালিকা একটি ফাইলে নেমে আসবে। মাসে অন্তত একবার নামিয়ে কম্পিউটার বা গুগল ড্রাইভে রেখে দিন। প্রশ্নগুলো দরকার হলে এই ফাইল থেকেই “আমদানি” করা যাবে। (শিক্ষার্থীদের পিন ব্যাকআপে থাকে না।)</p>
  <button class="btn acc" id="sbk">⬇ ব্যাকআপ নামান</button></div>
  <div class="card"><b>জায়গা (বিনামূল্যের সীমা ${mb(sg.limit_bytes)} MB)</b>
  <div class="barline" style="margin:8px 0"><i class="${pct>80?'lo':pct>60?'md':''}" style="width:${Math.max(1,pct)}%"></i></div>
  <div class="small">ব্যবহার হয়েছে ${mb(sg.db_bytes)} MB (${toBn(pct)}%) · প্রশ্ন ${toBn(sg.rows.questions)} · অ্যাকাউন্ট ${toBn(sg.rows.students)} · উত্তরের হিসাব ${toBn(sg.rows.qstat)} · টেস্টের প্রচেষ্টা ${toBn(sg.rows.attempts)}</div>
  <details style="margin-top:8px"><summary style="cursor:pointer">পুরোনো তথ্য মুছে জায়গা খালি করুন</summary>
   <p class="small muted">মোছার আগে দরকারি টেস্টের Excel নামিয়ে রাখুন।</p>
   <div class="row"><select class="in" id="ck" style="width:auto"><option value="tests">বন্ধ হওয়া টেস্ট ও তার উত্তর</option><option value="sess_log">চর্চার সারাংশ</option><option value="daily_act">দৈনিক সময়ের হিসাব</option><option value="practice_log">অ্যাকাউন্ট ছাড়া চর্চার হিসাব</option><option value="sessions">পুরোনো লগইন</option></select>
   <select class="in" id="cd" style="width:auto"><option value="365">১ বছরের বেশি পুরোনো</option><option value="180">৬ মাসের বেশি পুরোনো</option><option value="90">৩ মাসের বেশি পুরোনো</option></select><button class="btn danger" id="cgo">মুছুন</button></div></details></div>
  <div class="card small"><a href="#/practice">অ্যাকাউন্ট ছাড়া চর্চার হিসাব দেখুন</a> · <a href="#/roster">শিক্ষার্থী তালিকা (রোল-নাম)</a></div>`;
  $('cp').onclick=()=>copy(url);
  $('ss').onclick=async()=>{ try{
    for(const [k,v] of [['app_name',$('sa').value.trim()||'বাংলা চর্চা'],['college',$('sc').value.trim()],['teacher',$('st').value.trim()],['wb_master',+$('sw').value],['log_practice',$('sl').checked]]) await A('admin_set_setting',{p_key:k,p_value:v});
    toast('সংরক্ষিত','ok'); }catch(e){ toast(errMsg(e),'err'); } };
  const SV=async(pairs)=>{ try{ for(const [k,v] of pairs) await A('admin_set_setting',{p_key:k,p_value:v}); toast('সংরক্ষিত','ok'); }catch(e){ toast(errMsg(e),'err'); } };
  $('snots').onclick=()=>SV([['notice',$('snot').value.trim()]]);
  $('sreg').onclick=async()=>{ if($('srr').checked&&!(ov.roster>0)){ if(!(await confirmBox('শিক্ষার্থী তালিকা খালি','তালিকা খালি থাকলে কেউ নতুন অ্যাকাউন্ট খুলতে পারবে না। তবুও চালু করবেন?','চালু করুন','না'))) return; }
    SV([['reg_open',$('sro').checked],['roster_only',$('srr').checked]]); };
  $('slo').onclick=async()=>{ if(!(await confirmBox('সবাইকে লগআউট করবেন?','সব শিক্ষার্থীকে আবার রোল ও পিন দিয়ে ঢুকতে হবে।','লগআউট করুন','না',true))) return;
    try{ const r=await A('admin_logout_all'); toast(toBn(r.count)+'টি সেশন বন্ধ হয়েছে','ok'); }catch(e){ toast(errMsg(e),'err'); } };
  $('sce').onclick=()=>{ const m={}; ['একাদশ','দ্বাদশ'].forEach(c=>{ m[c]=[...$v.querySelectorAll(`[data-ce="${c}"]:checked`)].map(x=>x.value); });
    if(!m['একাদশ'].length||!m['দ্বাদশ'].length) return toast('প্রতিটি শ্রেণির জন্য অন্তত একটি পরীক্ষা বাছুন','err'); SV([['class_exams',m]]); };
  $('smns').onclick=async()=>{ if($('smn').checked&&!(await confirmBox('অ্যাপ বন্ধ রাখবেন?','শিক্ষার্থীরা অনুশীলন করতে পারবে না, যতক্ষণ না আপনি আবার টিক তুলে দেন।','বন্ধ রাখুন','না',true))) return;
    SV([['maintenance',$('smn').checked],['maint_msg',$('smm').value.trim()]]); };
  $('sbk').onclick=async()=>{ try{ const b=await A('admin_backup'); const d=new Date(serverNow()); const ymd=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
    const blob=new Blob([JSON.stringify(b,null,1)],{type:'application/json'}); const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='bangla-chorcha-backup-'+ymd+'.json'; document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); },1000);
    toast('ব্যাকআপ নেমেছে — প্রশ্ন '+toBn(b.questions.length)+'টি','ok'); }catch(e){ toast(errMsg(e),'err'); } };
  $('cgo').onclick=async()=>{ const k=$('ck'), d=$('cd');
    if(!(await confirmBox('মুছবেন?',k.options[k.selectedIndex].text+' — '+d.options[d.selectedIndex].text+'। এটি আর ফেরানো যাবে না।','মুছুন','না',true))) return;
    try{ const r=await A('admin_cleanup',{p_kind:k.value,p_days:+d.value}); toast(toBn(r.deleted)+'টি সারি মুছে ফেলা হয়েছে','ok'); viewSettings(); }catch(e){ toast(errMsg(e),'err'); } };
}

boot();
