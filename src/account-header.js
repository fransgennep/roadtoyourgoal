(() => {
'use strict';
const auth=()=>window.roadToSub40Supabase?.client?.auth;
function create(){
 if(document.getElementById('rtyg-account'))return;
 const nav=document.querySelector('.rtyg-nav');if(!nav)return;
 const target=nav.parentElement;
 const wrap=document.createElement('div');wrap.id='rtyg-account';wrap.className='rtyg-account';
 wrap.innerHTML='<button type="button" class="rtyg-account-trigger" aria-label="Mijn account" aria-expanded="false">👤 <span class="rtyg-account-name"></span></button><div class="rtyg-account-panel" hidden><div class="rtyg-account-email">Niet ingelogd</div><button type="button" data-account="profile">👤 Mijn profiel</button><button type="button" data-account="logout">🚪 Uitloggen</button></div>';
 const header=target.querySelector(':scope > header');const eyebrow=header?.querySelector(':scope > .green');if(eyebrow){eyebrow.classList.add('rtyg-header-eyebrow');eyebrow.append(wrap);}else if(header)header.append(wrap);else target.insertBefore(wrap,nav);
 const trigger=wrap.querySelector('.rtyg-account-trigger'),panel=wrap.querySelector('.rtyg-account-panel');
 function close(){panel.hidden=true;trigger.setAttribute('aria-expanded','false')}
 trigger.addEventListener('click',()=>{panel.hidden=!panel.hidden;trigger.setAttribute('aria-expanded',String(!panel.hidden))});
 wrap.querySelector('[data-account="profile"]').addEventListener('click',()=>{close();document.getElementById('profileBtn')?.click()});
 wrap.querySelector('[data-account="logout"]').addEventListener('click',()=>{close();document.getElementById('sbLogout')?.click()});
 document.addEventListener('click',e=>{if(!wrap.contains(e.target))close()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
 async function refresh(){try{const {data}=await auth()?.getUser()||{};const email=data?.user?.email||'';wrap.querySelector('.rtyg-account-email').textContent=email||'Niet ingelogd';const name=email.split('@')[0];wrap.querySelector('.rtyg-account-name').textContent=name||'';wrap.classList.toggle('rtyg-account-signed-in',Boolean(email));}catch(err){console.warn('Accountweergave:',err)}}
 refresh();auth()?.onAuthStateChange?.(()=>setTimeout(refresh,0));
 // Keep account actions in one location. Preserve the profile step in the plan flow.
 const menu=nav.querySelector('.rtyg-more');if(menu){const logout=menu.querySelector('[data-action="logout"]');logout?.remove();}
 const observer=new MutationObserver(()=>{menu?.querySelector('[data-action="logout"]')?.remove()});if(menu)observer.observe(menu,{childList:true,subtree:true});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(create,100));else setTimeout(create,100);
})();
