(() => {
'use strict';
const auth=()=>window.roadToSub40Supabase?.client?.auth;
function create(){
 if(document.getElementById('rtyg-account'))return;
 const nav=document.querySelector('.rtyg-nav');if(!nav)return;
 const target=nav.parentElement;
 const wrap=document.createElement('div');wrap.id='rtyg-account';wrap.className='rtyg-account';
 wrap.innerHTML='<button type="button" class="rtyg-account-trigger" aria-label="Mijn account" aria-expanded="false">👤</button><div class="rtyg-account-panel" hidden><div class="rtyg-account-email">Niet ingelogd</div><button type="button" data-account="password">🔑 Wachtwoord wijzigen</button><button type="button" data-account="logout">🚪 Uitloggen</button></div>';
 const header=target.querySelector(':scope > header');const eyebrow=header?.querySelector(':scope > .green');if(eyebrow){eyebrow.classList.add('rtyg-header-eyebrow');eyebrow.append(wrap);}else if(header)header.append(wrap);else target.insertBefore(wrap,nav);
 const trigger=wrap.querySelector('.rtyg-account-trigger'),panel=wrap.querySelector('.rtyg-account-panel');

 const style=document.createElement('style');style.textContent=`
 #rtyg-account .rtyg-account-trigger{width:36px!important;min-width:36px!important;max-width:36px!important;height:34px!important;display:inline-flex!important;justify-content:center!important;align-items:center!important;padding:0!important;font-size:18px!important;white-space:nowrap!important}
 #rtyg-account .rtyg-account-name{display:none!important}
 .rtyg-password-overlay{position:fixed;inset:0;background:rgba(9,25,42,.55);z-index:20000;display:flex;align-items:center;justify-content:center;padding:16px}
 .rtyg-password-dialog{background:#fff;color:#17324b;border-radius:16px;padding:24px;width:min(420px,100%);box-shadow:0 15px 55px #0004}
 .rtyg-password-dialog h2{margin:0 0 15px;font-size:22px}
 .rtyg-password-dialog label{display:block;font-size:14px;font-weight:700;margin:12px 0 5px}
 .rtyg-password-dialog input{width:100%;box-sizing:border-box;padding:11px;border:1px solid #a9bfce;border-radius:9px;color:#17324b;background:white}
 .rtyg-password-actions{display:flex;gap:9px;margin-top:16px;flex-wrap:wrap}
 .rtyg-password-actions button{padding:10px 14px;border:0;border-radius:9px;cursor:pointer;font-weight:700;background:#e8f5ee;color:#075d48}
 .rtyg-password-actions button[type=submit]{background:#08734f;color:white}
 .rtyg-password-status{font-size:13px;min-height:18px;margin-top:10px}
 `;document.head.append(style);
 function openPassword(){
  document.querySelector('.rtyg-password-overlay')?.remove();
  const overlay=document.createElement('div');overlay.className='rtyg-password-overlay';
  overlay.innerHTML=`<form class="rtyg-password-dialog" aria-label="Wachtwoord wijzigen"><h2>Wachtwoord wijzigen</h2><label for="rtyg-new-password">Nieuw wachtwoord</label><input id="rtyg-new-password" type="password" autocomplete="new-password" minlength="8" required><label for="rtyg-confirm-password">Wachtwoord bevestigen</label><input id="rtyg-confirm-password" type="password" autocomplete="new-password" minlength="8" required><div class="rtyg-password-actions"><button type="button" data-close>Terug</button><button type="submit">Opslaan</button></div><p class="rtyg-password-status" role="status" aria-live="polite"></p></form>`;
  document.body.append(overlay);
  const form=overlay.querySelector('form'),status=overlay.querySelector('.rtyg-password-status');
  const dismiss=()=>{overlay.remove();document.removeEventListener('keydown',escape)};
  const escape=e=>{if(e.key==='Escape')dismiss()};document.addEventListener('keydown',escape);
  overlay.querySelector('[data-close]').addEventListener('click',dismiss);
  overlay.addEventListener('click',e=>{if(e.target===overlay)dismiss()});
  form.addEventListener('submit',async e=>{
   e.preventDefault();const password=form.querySelector('#rtyg-new-password').value;
   if(password!==form.querySelector('#rtyg-confirm-password').value){status.textContent='De wachtwoorden komen niet overeen.';return}
   if(password.length<8){status.textContent='Gebruik minimaal 8 tekens.';return}
   const save=form.querySelector('[type=submit]');save.disabled=true;status.textContent='Wachtwoord opslaan...';
   try{const clientAuth=auth();if(!clientAuth?.updateUser)throw new Error('De accountverbinding is niet beschikbaar.');
    const {error}=await clientAuth.updateUser({password});if(error)throw error;
    form.reset();status.textContent='Je wachtwoord is gewijzigd.';status.style.color='#08734f';
   }catch(err){status.textContent=err?.message||'Wachtwoord wijzigen is niet gelukt.';status.style.color='#a32121'}finally{save.disabled=false}
  });
  form.querySelector('input').focus();
 }
 function close(){panel.hidden=true;trigger.setAttribute('aria-expanded','false')}
 trigger.addEventListener('click',()=>{panel.hidden=!panel.hidden;trigger.setAttribute('aria-expanded',String(!panel.hidden))});
 wrap.querySelector('[data-account="password"]').addEventListener('click',()=>{close();openPassword()});
 wrap.querySelector('[data-account="logout"]').addEventListener('click',()=>{close();document.getElementById('sbLogout')?.click()});
 document.addEventListener('click',e=>{if(!wrap.contains(e.target))close()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
 async function refresh(){try{const {data}=await auth()?.getUser()||{};const email=data?.user?.email||'';wrap.querySelector('.rtyg-account-email').textContent=email||'Niet ingelogd';wrap.classList.toggle('rtyg-account-signed-in',Boolean(email));}catch(err){console.warn('Accountweergave:',err)}}
 refresh();auth()?.onAuthStateChange?.(()=>setTimeout(refresh,0));
 // Keep account actions in one location. Preserve the profile step in the plan flow.
 const menu=nav.querySelector('.rtyg-more');if(menu){const logout=menu.querySelector('[data-action="logout"]');logout?.remove();}
 const observer=new MutationObserver(()=>{menu?.querySelector('[data-action="logout"]')?.remove()});if(menu)observer.observe(menu,{childList:true,subtree:true});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(create,100));else setTimeout(create,100);
})();
