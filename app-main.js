/* বাংলা চর্চা — শিক্ষার্থীর অ্যাপ · app-main.js
   শুরু: সব ফাইল লোড হওয়ার পর অ্যাপ চালু হয়
   ক্রম: app-core → app-game → app-home → app-run → app-me → app-test → app-main (index.html-এ এই ক্রমেই লোড হয়) */
'use strict';
// ───── শুরু ─────
initTheme(); applyMeta(); renderHeader();
route();
if(SES){ rpc('st_me',{p_token:tok()}).then(r=>{ if(r&&r.ok){ SES.me=r.me; store.set('bc_ses',SES); renderHeader(); } else if(r&&r.error==='session') setSes(null); }).catch(()=>{}); refreshWB(); rpc('st_ping',{p_token:tok(),p_activity:null}).catch(()=>{}); }
