/* বাংলা চর্চা — শিক্ষক প্যানেল · admin-newtest.js
   নতুন টেস্ট তৈরি
   ক্রম: admin-core.js → admin-today.js → admin-newtest.js → admin-test.js → admin-bank.js → admin-students.js → admin-settings.js (admin.html-এ এই ক্রমেই লোড হয়) */
'use strict';
// ───────── নতুন টেস্ট ─────────
const PRESETS=[
  {id:'p1',t:'১ম পত্র বহুনির্বাচনি',paper:1,types:['mcq:general','mcq:multi','mcq:stim'],n:30,min:30,alloc:'weight'},
  {id:'p2',t:'১ম পত্র জ্ঞানমূলক',paper:1,types:['mcq:gyan'],n:20,min:10,alloc:'weight'},
  {id:'p3',t:'১ম পত্র অনুধাবন',paper:1,types:['mcq:onudhabon'],n:15,min:15,alloc:'weight'},
  {id:'p4',t:'২য় পত্র ব্যাকরণ',paper:2,types:[],n:0,min:0,alloc:'equal'}
];
async function viewNewTest(){
  loading();
  try{ await chapters(true); }catch(e){ return fail(e); }
  const d=new Date(); const today=toBn(String(d.getDate()).padStart(2,'0')+'/'+String(d.getMonth()+1).padStart(2,'0'));
  let picked=new Set(), qcache={};
  $v.innerHTML=`<a href="#/tests">← সব টেস্ট</a><h2 class="h2">নতুন টেস্ট</h2>
  <div class="card"><div class="grid2">
    <div><label class="f">শিরোনাম</label><input class="in" id="tt" value="ক্লাস টেস্ট — ${today}" maxlength="120"></div>
    <div><label class="f">প্রত্যেকে কয়টি প্রশ্ন / কত নম্বর</label><input class="in" id="tn" type="number" min="1" max="200" value="20"><div class="small muted">অপপ্রয়োগ, শব্দশ্রেণি বাছাই ইত্যাদিতে একটি প্রশ্নে একাধিক নম্বর থাকে।</div></div>
  </div>
  <label class="f">শ্রেণি</label>${chipsHTML('tc',[['সব','সব শ্রেণি'],...LEVELS.map(x=>[x,x])],'সব')}
  <label class="f">বিভাগ</label>${chipsHTML('tg',[['সব','সব বিভাগ'],...GROUPS.map(x=>[x,x])],'সব')}
  <label class="f">অ্যাকাউন্ট ছাড়া যারা ঢুকবে, তারা কীভাবে পরিচয় দেবে</label>${chipsHTML('ti',Object.entries(IDM),'either')}
  <div class="small muted">অ্যাকাউন্টে লগইন করা শিক্ষার্থীদের নাম-রোল নিজে থেকে যায়, আর টেস্ট বন্ধের পর তাদের ভুল ভুলের খাতায় যোগ হয়।</div>
  <label class="f">সময় (মিনিট)</label><div class="row">${chipsHTML('td',[['10','১০'],['20','২০'],['30','৩০'],['40','৪০'],['c','অন্য']],'20')}<input class="in num" id="tdc" type="number" min="1" max="180" placeholder="মিনিট" style="display:none"></div>
  <label class="f">ঘড়ি</label>${chipsHTML('tm',[['common','সবার একসঙ্গে (ক্লাসে)'],['individual','প্রত্যেকের আলাদা (বাড়ির কাজ)']],'common')}
  <label class="f">জমা দেওয়ার পরপরই শিক্ষার্থী নম্বর দেখবে?</label>${chipsHTML('ts',[['1','হ্যাঁ'],['0','না, টেস্ট বন্ধের পর']],'1')}
  </div>
  <div class="card"><h3 style="margin-top:0">প্রশ্ন</h3>${chipsHTML('qm',[['spec','অধ্যায় ধরে — প্রত্যেকে আলাদা প্রশ্ন পাবে'],['pick','নির্দিষ্ট প্রশ্ন নিজে বেছে']],'spec')}
  <div id="specbox"><div class="row" style="margin-top:12px"><span class="small muted">দ্রুত বাছাই:</span>${PRESETS.map(p=>`<button class="btn sm" data-pre="${p.id}">${esc(p.t)}</button>`).join('')}</div>
    <label class="f">কোন পরীক্ষার সিলেবাস</label><div class="row">${chipsHTML('sx',EXAMS,'half')}${chipsHTML('sc',[['1','আগের অংশসহ'],['0','শুধু নতুন অংশ']],'1')}</div>
    <div class="row" style="margin-top:8px"><button class="btn sm" data-fill="1">১ম পত্রের অধ্যায় বাছাই</button><button class="btn sm" data-fill="2">২য় পত্রের অধ্যায় বাছাই</button><button class="btn sm ghost" data-fill="0">সব খালি</button></div>
    <div class="cols2" id="chs" style="margin-top:8px">${[1,2].map(p=>`<div class="small" style="font-weight:700;color:var(--pri);margin-top:6px">বাংলা ${p===1?'প্রথম':'দ্বিতীয়'} পত্র</div>`+CH.filter(c=>c.paper===p).map(c=>`<label class="chk"><input type="checkbox" value="${c.id}" ${c.approved?'':'disabled'}>${esc(c.name)}<span class="n">${EXN[c.exam]} · ${toBn(c.approved)}</span></label>`).join('')).join('')}</div>
    <label class="f">প্রশ্নের ধরন <span class="small muted">(কিছু না বাছলে সব ধরন; লিখে অনুশীলনের কার্ড টেস্টে আসে না)</span></label><div class="chips" id="qt" data-multi="1"></div>
    <label class="f">অধ্যায়ের মধ্যে ভাগ</label>${chipsHTML('qa',[['weight','বোর্ডের গুরুত্ব অনুযায়ী (সিলেবাস পাতার “গুরুত্ব”)'],['equal','সব অধ্যায়ে সমান']],'weight')}
    <label class="cbx" style="margin-top:10px"><input type="checkbox" id="qb">শুধু বোর্ড প্রশ্ন</label>
    <p class="note" id="avail" style="margin-top:10px"></p></div>
  <div id="pickbox" style="display:none"><div class="row" style="margin-top:12px"><div style="flex:1;min-width:240px">${chapterSelect('pc','',false)}</div><span class="small" id="pn"></span></div>
    <div class="row" style="margin:8px 0"><button class="btn sm" id="pa1">এই অধ্যায়ের সব</button><button class="btn sm" id="pa0">এই অধ্যায়ের সব বাদ</button></div>
    <div id="plist" class="scroll" style="padding:6px;max-height:55vh"></div>
    <label class="cbx" style="margin-top:10px"><input type="checkbox" id="same">সবাই একই প্রশ্ন পাবে (ক্রম আলাদা)। না দিলে প্রত্যেকে বাছাই থেকে এলোমেলো আলাদা প্রশ্ন পাবে।</label></div>
  </div>
  <button class="btn primary" id="create" style="width:100%">টেস্ট তৈরি করুন</button>`;
  ['tc','tg','ti','tm','ts','qa'].forEach(i=>chipBind(i));
  chipBind('td',()=>{ $('tdc').style.display=chipV('td')==='c'?'':'none'; });
  chipBind('qm',v=>{ $('specbox').style.display=v==='spec'?'':'none'; $('pickbox').style.display=v==='pick'?'':'none'; if(v==='pick') loadPick(); });
  chipBind('sx'); chipBind('sc');
  const boxes=()=>[...$v.querySelectorAll('#chs input')];
  const selCh=()=>boxes().filter(b=>b.checked).map(b=>b.value);
  function drawTypes(keep){
    const keys=new Set(); selCh().forEach(id=>{ const c=CH.find(x=>x.id===id); Object.keys(c.by||{}).forEach(k=>{ if(!k.startsWith('card')) keys.add(k); }); });
    const cur=new Set(keep||chipV('qt'));
    $('qt').innerHTML=[...keys].sort(typeSort).map(k=>`<button class="chip ${cur.has(k)?'on':''}" data-v="${k}">${esc(typeLabel(k))}</button>`).join('')||'<span class="small muted">আগে অধ্যায় বাছাই করুন</span>';
    avail();
  }
  function avail(){
    const types=chipV('qt'); let n=0;
    selCh().forEach(id=>{ const c=CH.find(x=>x.id===id); Object.entries(c.by||{}).forEach(([k,v])=>{ if(!k.startsWith('card')&&(!types.length||types.includes(k))) n+=v; }); });
    $('avail').innerHTML=selCh().length?`বাছাই করা ${toBn(selCh().length)}টি অধ্যায়ে এই ধরনের অনুমোদিত প্রশ্ন আছে প্রায় <b>${toBn(n)}টি</b>। প্রত্যেক শিক্ষার্থী এখান থেকে অধ্যায়ের অনুপাতে আলাদা প্রশ্ন পাবে।`:'অধ্যায় বাছাই করুন।';
  }
  $('chs').onchange=()=>drawTypes(); chipBind('qt',avail);
  const fill=p=>{ const ex=chipV('sx'), cum=chipV('sc')==='1'; boxes().forEach(b=>{ const c=CH.find(x=>x.id===b.value); if(p===0) b.checked=false; else if(c.paper===p&&!b.disabled) b.checked=cum?EXO[c.exam]<=EXO[ex]:c.exam===ex; }); drawTypes(); };
  $v.querySelectorAll('[data-fill]').forEach(b=>b.onclick=()=>fill(+b.dataset.fill));
  $v.querySelectorAll('[data-pre]').forEach(b=>b.onclick=()=>{
    const p=PRESETS.find(x=>x.id===b.dataset.pre);
    boxes().forEach(x=>x.checked=false); fill(p.paper); drawTypes(p.types);
    document.querySelectorAll('#qa .chip').forEach(c=>c.classList.toggle('on',c.dataset.v===p.alloc));
    let n=p.n, mn=p.min; if(!n){ n=Math.max(5,selCh().length*5); mn=Math.round(n*1.5); }
    $('tn').value=n; document.querySelectorAll('#td .chip').forEach(c=>c.classList.toggle('on',c.dataset.v==='c')); $('tdc').style.display=''; $('tdc').value=mn;
    $('tt').value=p.t+' মডেল টেস্ট — '+today;
  });
  drawTypes();
  async function loadPick(){
    const ch=$('pc').value; const pl=$('plist');
    if(!qcache[ch]){ pl.innerHTML='<span class="spin"></span>'; try{ const r=await A('admin_qlist',{p:{chapter:ch,status:'approved',limit:1000}}); qcache[ch]=r.items.filter(q=>q.active&&q.in_test&&q.kind!=='card'); }catch(e){ pl.innerHTML=esc(errMsg(e)); return; } }
    pl.innerHTML=qcache[ch].map(q=>`<label class="cbx qitem" style="align-items:flex-start"><input type="checkbox" data-id="${q.id}" ${picked.has(q.id)?'checked':''}><div style="flex:1">${qPreview(q,true)}</div></label>`).join('')||'<p class="muted">এই অধ্যায়ে টেস্টের উপযোগী অনুমোদিত প্রশ্ন নেই।</p>';
    $('pn').textContent='বাছাই হয়েছে মোট '+toBn(picked.size)+'টি';
  }
  $('pc').onchange=loadPick;
  $('plist').onchange=e=>{ const c=e.target.closest('[data-id]'); if(!c) return; c.checked?picked.add(+c.dataset.id):picked.delete(+c.dataset.id); $('pn').textContent='বাছাই হয়েছে মোট '+toBn(picked.size)+'টি'; };
  $('pa1').onclick=()=>{ (qcache[$('pc').value]||[]).forEach(q=>picked.add(q.id)); loadPick(); };
  $('pa0').onclick=()=>{ (qcache[$('pc').value]||[]).forEach(q=>picked.delete(q.id)); loadPick(); };
  $('create').onclick=async()=>{
    const dur=chipV('td')==='c'?+$('tdc').value:+chipV('td'), n=+$('tn').value, mode=chipV('qm');
    if(!(n>=1&&n<=200)) return toast('প্রশ্ন/নম্বর ১ থেকে ২০০ দিন','err');
    if(!(dur>=1&&dur<=180)) return toast('সময় ১ থেকে ১৮০ মিনিট দিন','err');
    const p={title:$('tt').value,num_questions:n,duration_min:dur,class_filter:chipV('tc'),group_filter:chipV('tg'),identity_mode:chipV('ti'),timer_mode:chipV('tm'),show_score:chipV('ts')==='1'};
    if(mode==='spec'){ if(!selCh().length) return toast('অধ্যায় বাছাই করুন','err'); p.spec={chapters:selCh(),types:chipV('qt'),alloc:chipV('qa'),board_only:$('qb').checked}; }
    else { if(!picked.size) return toast('কোনো প্রশ্ন বাছাই হয়নি','err'); p.question_ids=[...picked]; p.same_questions=$('same').checked; }
    const btn=$('create'); btn.disabled=true;
    try{ const r=await A('admin_create_test',{p}); toast('টেস্ট তৈরি হয়েছে','ok'); location.hash='#/test/'+r.id; }catch(e){ btn.disabled=false; toast(errMsg(e),'err'); }
  };
}
