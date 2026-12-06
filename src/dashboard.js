(()=>{'use strict';
const DAYS=['Ma','Di','Wo','Do','Vr','Za','Zo'];
const safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let page='today';
function week(){return Number(document.querySelector('.weekSelect')?.value)||1}
function todayIndex(){return (new Date().getDay()+6)%7}
function profile(){return window.RTS40ProfilePlan?.profile?.()||{}}
function plan(w){return window.RTS40ProfilePlan?.plan?.(w)||[]}
function dayDone(w,d){try{return JSON.parse(localStorage.getItem(`act-${w}-${d}-0`)||'false')===true}catch{return false}}
function goal(){return ({fitness:'Fitter worden',distance:'Hardloopafstand',finish:'Hardloopafstand',time:'Sneller worden'})[profile().goalType]||'Mijn doel'}
function selectedWeekDay(){const w=week(),d=todayIndex(),schedule=plan(w);return {w,d,schedule}}
function stats(){const {w,schedule}=selectedWeekDay();let total=0,done=0;schedule.forEach((a,d)=>{if(!a?.length||/^(rust|geen activiteit)/i.test(a[0]))return;total++;if(dayDone(w,d))done++});return {total,done}}
function switchPage(next){page=next;document.body.dataset.rtygPage=next;
 document.querySelectorAll('.rtyg-nav button[data-page]').forEach(b=>{const active=b.dataset.page===next;b.classList.toggle('active',active);b.setAttribute('aria-current',active?'page':'false')});
 const tabs=document.querySelector('.tabs');const map={schema:'training',food:'food',tests:'tests',progress:'progress'};
 if(map[next]){const btn=tabs?.querySelector(`[data-tab="${map[next]}"]`);btn?.click()}
 if(next==='today')renderToday();if(next==='rewards'){window.RTYGRewards?.draw?.();const box=document.querySelector('#rtyg-rewards');const road=box?.querySelector('#rtyg-level-roadmap');if(road)road.hidden=false}
 window.scrollTo({top:0,behavior:'instant'});
}
function renderToday(){const host=document.getElementById('rtyg-today');if(!host)return;
 const {w,d,schedule}=selectedWeekDay();const current=schedule[d]||[];const activity=current.find(x=>x&&!/^(rust|geen activiteit)/i.test(x))||'';
 const s=stats();const rewards=window.RTYGRewards?.tally?.()||{xp:0,done:0};const cfg=window.RTYGRewards?.config?.();const levels=[...(cfg?.levels||[])].sort((a,b)=>a.xp-b.xp);let level=levels[0],levelNo=1,next=null;
 levels.forEach((l,i)=>{if(rewards.xp>=l.xp){level=l;levelNo=i+1;next=levels[i+1]||null}});
 const progress=next?Math.max(0,Math.min(100,Math.round(100*(rewards.xp-level.xp)/(next.xp-level.xp)))):100;
 host.innerHTML=`<div class="rtyg-welcome"><span class="rtyg-eyebrow">JOUW DAGELIJKSE COACH</span><h2>Vandaag draait om jouw doel.</h2><p>🎯 ${safe(goal())}</p></div>
 <article class="rtyg-focus"><span class="rtyg-eyebrow">VANDAAG · ${safe(DAYS[d])}</span><h3>${activity?safe(activity):'Geen activiteit gepland'}</h3><p>${activity?(dayDone(w,d)?'✅ Afgerond. Goed gedaan!':'Bekijk je training en registreer je resultaat.'):'Een dag zonder geplande training hoort er ook bij.'}</p>${activity?'<button class="rtyg-primary" id="rtyg-open-training">▶ Bekijk mijn training</button>':'<button class="rtyg-primary" id="rtyg-open-training">📅 Bekijk mijn schema</button>'}</article>
 <article class="rtyg-compact-rewards"><div><span class="rtyg-eyebrow">JOUW VOORTGANG</span><h3>${safe(level?.icon||'🌱')} Level ${levelNo}: ${safe(level?.name||'Beginner')}</h3><p>⭐ ${rewards.xp} XP ${next?'· Nog '+(next.xp-rewards.xp)+' XP tot '+safe(next.name):'· Hoogste level!'}</p></div><button id="rtyg-open-rewards">🏆 Mijn prestaties</button><div class="rtyg-mini-progress"><span style="width:${progress}%"></span></div></article>
 <article class="rtyg-week"><div class="rtyg-week-heading"><div><span class="rtyg-eyebrow">MIJN WEEK</span><h3>${s.done} van ${s.total} activiteiten afgerond</h3></div><button id="rtyg-open-schema">Volledig schema →</button></div><div class="rtyg-week-grid">${DAYS.map((name,i)=>{const acts=schedule[i]||[];const isRest=!acts.length||/^(rust|geen activiteit)/i.test(acts[0]);return `<button class="${i===d?'current':''}" data-day="${i}"><b>${name}</b><span>${isRest?'💤':dayDone(w,i)?'✅':'○'}</span><small>${isRest?'Rust':dayDone(w,i)?'Klaar':'Gepland'}</small></button>`}).join('')}</div></article>`;
 host.querySelector('#rtyg-open-training')?.addEventListener('click',()=>{switchPage('schema');const day=document.querySelectorAll('#trainingDays .weekDay')[d];day?.click()});
 host.querySelector('#rtyg-open-schema')?.addEventListener('click',()=>switchPage('schema'));
 host.querySelector('#rtyg-open-rewards')?.addEventListener('click',()=>switchPage('rewards'));
 host.querySelectorAll('[data-day]').forEach(b=>b.addEventListener('click',()=>{switchPage('schema');document.querySelectorAll('#trainingDays .weekDay')[Number(b.dataset.day)]?.click()}));
}
function init(){const main=document.querySelector('main.app');const tabs=main?.querySelector('.tabs');const training=main?.querySelector('#training');if(!main||!tabs||!training||document.querySelector('#rtyg-today'))return;
 const nav=document.createElement('nav');nav.className='rtyg-nav';nav.setAttribute('aria-label','Hoofdnavigatie');nav.innerHTML=[['today','🏠 Vandaag'],['schema','📅 Schema'],['rewards','🏆 Prestaties'],['more','☰ Menu']].map(([id,text])=>`<button type="button" data-page="${id}">${text}</button>`).join('')+'<div class="rtyg-more" hidden><button data-action="profile">Mijn profiel</button><button data-go="tests">Meetmomenten</button><button data-go="progress">Voortgang</button><button data-action="config">Configuratie</button><button data-action="logout">Uitloggen</button></div>';
 tabs.before(nav);
 const today=document.createElement('section');today.id='rtyg-today';today.className='rtyg-page';nav.after(today);
 const achievements=document.createElement('section');achievements.id='rtyg-achievements';achievements.className='rtyg-page';achievements.innerHTML='<div class="rtyg-section-heading"><span class="rtyg-eyebrow">JOUW REIS</span><h2>🏆 Mijn prestaties</h2><p>Elke afgeronde activiteit brengt je dichter bij Goal Master.</p></div>';today.after(achievements);
 const rewards=document.querySelector('#rtyg-rewards');if(rewards){achievements.append(rewards);rewards.querySelector('#rtyg-level-roadmap')?.removeAttribute('hidden')}
 nav.querySelectorAll('button[data-page]').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.page==='more'){const menu=nav.querySelector('.rtyg-more');updateTestsMenu();menu.hidden=!menu.hidden;return}nav.querySelector('.rtyg-more').hidden=true;switchPage(b.dataset.page)}));
 const configKey='rtyg.showTestsForAllGoals.v1';
 const testsAllowed=()=>profile().goalType==='time'||localStorage.getItem(configKey)==='true';
 function updateTestsMenu(){const item=nav.querySelector('[data-go="tests"]');if(item)item.hidden=!testsAllowed();}
 function openConfiguration(){
  document.getElementById('rtyg-menu-config')?.remove();
  const panel=document.createElement('div');panel.id='rtyg-menu-config';panel.setAttribute('role','dialog');panel.setAttribute('aria-label','Configuratie');
  panel.style.cssText='position:fixed;z-index:10010;top:95px;right:20px;max-width:360px;padding:20px;background:white;color:#123;border:1px solid #ccdbe5;border-radius:14px;box-shadow:0 8px 32px #0003';
  panel.innerHTML='<h3>Configuratie</h3><label style="display:flex;gap:10px;align-items:center"><input type="checkbox" id="rtyg-show-tests"> Meetmomenten tonen bij alle trainingsdoelen</label><p><button type="button" id="rtyg-config-close">Sluiten</button></p>';
  document.body.append(panel);panel.querySelector('#rtyg-show-tests').checked=localStorage.getItem(configKey)==='true';
  panel.querySelector('#rtyg-show-tests').addEventListener('change',e=>{localStorage.setItem(configKey,String(e.target.checked));updateTestsMenu()});
  panel.querySelector('#rtyg-config-close').onclick=()=>panel.remove();
  const admin=document.getElementById('adminBtn');if(admin){const btn=document.createElement('button');btn.type='button';btn.textContent='Overige instellingen';btn.onclick=()=>admin.click();panel.append(btn);}
 }
 nav.querySelectorAll('[data-action]').forEach(b=>b.addEventListener('click',()=>{
  nav.querySelector('.rtyg-more').hidden=true;
  if(b.dataset.action==='profile')window.RTS40OpenProfile?.();
  if(b.dataset.action==='config')openConfiguration();
  if(b.dataset.action==='logout')document.getElementById('sbLogout')?.click();
 }));
 updateTestsMenu();window.addEventListener('storage',updateTestsMenu);
 nav.querySelectorAll('[data-go]').forEach(b=>b.addEventListener('click',()=>{nav.querySelector('.rtyg-more').hidden=true;if(b.dataset.go==='tests'&&!testsAllowed())return;switchPage(b.dataset.go)}));
 // Existing app tab handlers remain intact; external tab switches also update the navigation.
 tabs.querySelectorAll('button[data-tab]').forEach(b=>b.addEventListener('click',()=>{const mapped=({training:'schema',food:'food',tests:'tests',progress:'progress'})[b.dataset.tab];if(page!==mapped){page=mapped;document.body.dataset.rtygPage=page}}));
 const observer=new MutationObserver(()=>{if(page==='today')renderToday()});observer.observe(document.querySelector('#trainingDays'),{childList:true});
 document.body.dataset.rtygPage='today';switchPage('today');
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(init,0));else setTimeout(init,0);
})();