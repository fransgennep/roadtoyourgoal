(()=>{'use strict';
const DAYS=['Ma','Di','Wo','Do','Vr','Za','Zo'];
const safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let page='week';let selectedDay=(new Date().getDay()+6)%7;
let selectedWeek=0;
function week(){return selectedWeek||Number(document.querySelector('.weekSelect')?.value)||1}
function todayIndex(){return (new Date().getDay()+6)%7}
function weekStart(w){const p=profile();if(!p.startDate)return null;const start=new Date(p.startDate+'T12:00:00');if(Number.isNaN(start.getTime()))return null;start.setDate(start.getDate()-((start.getDay()+6)%7)+7*(w-1));return start}
function dateFor(w,d){const start=weekStart(w);if(!start)return null;start.setDate(start.getDate()+d);return start}
function dayLabel(w,d){const date=dateFor(w,d);return date?new Intl.DateTimeFormat('nl-NL',{day:'numeric',month:'short'}).format(date):''}
function weekForToday(){
 const first=weekStart(1);if(!first)return week();
 const now=new Date();now.setHours(12,0,0,0);
 return Math.max(1,Math.min(Number(profile().weeks)||12,Math.floor((now-first)/(7*86400000))+1));
}
function extraActivityIcon(item){
 const type=String(item?.libraryType||item?.category||item?.name||'').toLowerCase();
 if(/kracht/.test(type))return '🏋️';
 if(/plyometr/.test(type))return '⚡';
 if(/thuisvideo|video/.test(type))return '🎬';
 if(/thuis/.test(type))return '🏠';
 if(/wandel/.test(type))return '🚶';
 if(/fiets|wielren/.test(type))return '🚴';
 if(/interval/.test(type))return '🏃💨';
 if(/tempo/.test(type))return '🏃⏱️';
 if(/duurloop|hardlop|rennen/.test(type))return '🏃';
 return '🏅';
}
function categoryIcon(w,d,acts){
 if(!acts?.length)return '';
 if(/^(rust|geen activiteit)/i.test(acts[0])){
  const added=newActivities(w,d);
  return added.length?extraActivityIcon(added[0]):'💤';
 }
 const cat=window.RTS40ProfilePlan?.schedule?.()?.[d]?.[0]||'';
 return ({wandelen:'🚶',fietsen:'🚴',kracht:'🏋️',plyometrisch:'⚡',interval:'🏃💨',tempoloop:'🏃⏱️',duurloop:'🏃',thuisvideo:'🎬'})[cat]||'🏃';
}
function changeWeek(delta){const max=Math.max(1,Number(profile().weeks)||12);selectedWeek=Math.min(max,Math.max(1,selectedWeek+delta));const selector=document.querySelector('.weekSelect');if(selector){selector.value=String(selectedWeek);selector.dispatchEvent(new Event('change',{bubbles:true}))}renderToday()}
function openDetails(day,targetWeek=week()){const selector=document.querySelector('.weekSelect');if(selector){selector.value=String(targetWeek);selector.dispatchEvent(new Event('change',{bubbles:true}))}switchPage('detail');const days=document.querySelectorAll('#trainingDays .weekDay');days[day]?.click();}
function profile(){return window.RTS40ProfilePlan?.profile?.()||{}}
function plan(w){if(!window.RTS40ProfilePlan?.isActive?.())return Array.from({length:7},()=>[]);return window.RTYGGetDisplayedPlan?.(w)||window.RTS40ProfilePlan.plan(w)||[]}
function newActivities(w,d){const date=dateFor(w,d);if(!date)return [];const key='extra-activity-'+date.getFullYear()+'-'+String(date.getMonth()+1).padStart(2,'0')+'-'+String(date.getDate()).padStart(2,'0');try{const items=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(items)?items:[]}catch{return []}}
function beforeStart(w,d){const date=dateFor(w,d),start=profile().startDate?new Date(profile().startDate+'T12:00:00'):null;return !!(date&&start&&date<start)}
function weekTrainingSummary(w,d,acts,extras){
 const first=String(acts?.[0]||'');
 if(beforeStart(w,d)||!first)return {title:'Geen activiteit',detail:''};if(/^(rust|geen activiteit)/i.test(first)){const added=newActivities(w,d);if(added.length){const chosen=added[0];return {title:String(chosen.name||chosen.libraryItem||'Training'),detail:String(chosen.note||chosen.libraryItem||'')};}return {title:'Rust / herstel',detail:''};}
 const cats=window.RTS40ProfilePlan?.categoriesForDay?.(d)||[];
 const category=String(cats[0]||'').toLowerCase();
 const details=extras.length?extras.join(' · '):first;
 if(/kracht/i.test(first)||category.startsWith('kracht'))return {title:'Kracht',detail:details===first?'':details};
 if(/plyometr/i.test(first)||category==='plyometrisch')return {title:'Plyometrisch',detail:details===first?'':details};
 if(/thuis video/i.test(first)||category==='thuisvideo')return {title:'Thuis Video Training',detail:details===first?'':details};
 if(/thuis/i.test(first)||category==='thuis')return {title:'Thuis training',detail:details===first?'':details};
 if(/wandelen/i.test(first)||category==='wandelen')return {title:'Wandelen',detail:first};
 if(/fiets/i.test(first)||category==='fietsen')return {title:'Fietsen',detail:first};
 if(/interval|\d\s*[×x]\s*\d|herstel tussen de snelle/i.test(first)||category==='interval')return {title:'Intervaltraining',detail:first};
 if(/tempo|stevig/i.test(first)||category==='tempoloop')return {title:'Tempoloop',detail:first};
 if(/\bkm\b|duurloop|rustig|hardlop/i.test(first)||category==='duurloop')return {title:'Duurloop',detail:first};
 return {title:first,detail:extras.join(' · ')};
}
function dayMissed(w,d){const date=dateFor(w,d),acts=plan(w)?.[d]||[];if(!date||!acts.some(a=>a&&!/^(rust|geen activiteit)/i.test(a)))return false;const now=new Date();now.setHours(0,0,0,0);date.setHours(0,0,0,0);if(date>=now)return false;return acts.some((a,i)=>a&&!/^(rust|geen activiteit)/i.test(a)&&!JSON.parse(localStorage.getItem(`act-${w}-${d}-${i}`)||'false')&&!localStorage.getItem('rtyg.general.move.'+w+'-'+d+'-'+i));}
function daySkipped(w,d){const key='rtyg.skip.'+w+'-'+d;const v=window.RTS40State?.get()?.results?.[key];return v==='true'||v===true||localStorage.getItem(key)==='true'}
function dayDone(w,d){try{return JSON.parse(localStorage.getItem(`act-${w}-${d}-0`)||'false')===true}catch{return false}}
function goal(){return ({fitness:'Fitter worden',distance:'Hardloopafstand',finish:'Hardloopafstand',time:'Sneller worden'})[profile().goalType]||'Mijn doel'}
function selectedWeekDay(){const w=week(),d=todayIndex(),schedule=plan(w);return {w,d,schedule}}
function stats(){const {w,schedule}=selectedWeekDay();let total=0,done=0;schedule.forEach((a,d)=>{if(!a?.length||/^(rust|geen activiteit)/i.test(a[0]))return;total++;if(dayDone(w,d))done++});return {total,done}}
function switchPage(next){page=next;document.body.dataset.rtygPage=next;if(next==='progress')setTimeout(()=>window.dispatchEvent(new Event('rtyg:progress-opened')),60);
 document.querySelectorAll('.rtyg-nav button[data-page]').forEach(b=>{const active=b.dataset.page===next;b.classList.toggle('active',active);b.setAttribute('aria-current',active?'page':'false')});
 const tabs=document.querySelector('.tabs');const map={detail:'training',food:'food',tests:'tests',progress:'progress'};
 if(map[next]){const btn=tabs?.querySelector(`[data-tab="${map[next]}"]`);btn?.click()}
 if(next==='today'||next==='week')renderToday();if(next==='rewards'){window.RTYGRewards?.draw?.();const box=document.querySelector('#rtyg-rewards');const road=box?.querySelector('#rtyg-level-roadmap');if(road)road.hidden=false}
 window.scrollTo({top:0,behavior:'instant'});
}
function renderToday(){const host=document.getElementById('rtyg-today');if(!host)return;
 if(window.RTYGPlanHydration!=='ready'){
   const message=window.RTYGPlanHydration==='error'?'Je trainingsschema kon niet worden geladen. Ververs de pagina om het opnieuw te proberen.':'Je trainingsschema wordt geladen...';
   host.innerHTML='<article class="rtyg-focus" role="status" aria-live="polite"><span class="rtyg-eyebrow">GEPLANDE WORKOUT</span><h3>'+message+'</h3></article>';
   const weekHost=document.getElementById('rtyg-week-page');if(weekHost)weekHost.replaceChildren();
   return;
 }

 const w=week(),currentWeek=weekForToday(),d=selectedDay,schedule=plan(w),current=(schedule[d]||[]);
 const activity=current.find(x=>x&&!/^(rust|geen activiteit)/i.test(x))||'';
 let total=0,done=0;schedule.forEach((a,i)=>{if(!a?.length||/^(rust|geen activiteit)/i.test(a[0]))return;total++;if(dayDone(w,i))done++});
 const rewards=window.RTYGRewards?.tally?.()||{xp:0};const cfg=window.RTYGRewards?.config?.();const levels=[...(cfg?.levels||[])].sort((a,b)=>a.xp-b.xp);let level=levels[0],levelNo=1,next=null;
 levels.forEach((l,i)=>{if(rewards.xp>=l.xp){level=l;levelNo=i+1;next=levels[i+1]||null}});
 const progress=next?Math.max(0,Math.min(100,Math.round((rewards.xp-level.xp)/(next.xp-level.xp)*100))):100;
 host.innerHTML=`<div class="rtyg-welcome"><span class="rtyg-eyebrow">JOUW DAGELIJKSE COACH</span><h2>Vandaag draait om jouw doel.</h2><p>🎯 ${safe(goal())}</p></div>
 <article class="rtyg-focus"><span class="rtyg-eyebrow">GEPLANDE WORKOUT · ${safe(DAYS[d])} ${safe(dayLabel(weekForToday(),d))}</span><h3>${activity?safe(activity):'Geen activiteit gepland'}</h3><p>${activity?(dayDone(currentWeek,d)?'✅ Afgerond. Goed gedaan!':'Bekijk je training en registreer je resultaat.'):'Een dag zonder geplande training hoort er ook bij.'}</p>${activity?'<span class="rtyg-focus-open">Tik om training te bekijken ›</span>':''}</article>
 <article class="rtyg-compact-rewards"><div><span class="rtyg-eyebrow">JOUW VOORTGANG</span><h3>${safe(level?.icon||'🌱')} Level ${levelNo}: ${safe(level?.name||'Beginner')}</h3><p>⭐ ${rewards.xp} XP ${next?'· Nog '+(next.xp-rewards.xp)+' XP tot '+safe(next.name):'· Hoogste level!'}</p></div><button id="rtyg-open-rewards">🏆 Mijn prestaties</button><div class="rtyg-mini-progress"><span style="width:${progress}%"></span></div></article>
 <article class="rtyg-week"><div class="rtyg-week-heading"><div><span class="rtyg-eyebrow">MIJN WEEK · WEEK ${w}</span><h3>${done} van ${total} activiteiten afgerond</h3></div><div class="rtyg-week-controls"><button id="rtyg-prev-week" ${w<=1?'disabled':''}>‹ Vorige week</button><button id="rtyg-next-week" ${w>=Math.max(1,Number(profile().weeks)||12)?'disabled':''}>Volgende week ›</button></div></div>
 <div class="rtyg-week-grid">${DAYS.map((name,i)=>{const acts=schedule[i]||[];const empty=!acts.length;const rest=!empty&&/^(rust|geen activiteit)/i.test(acts[0]);return `<button class="${i===d?'current':''}" data-day="${i}" aria-label="${name} ${safe(dayLabel(w,i))}, ${empty?'geen activiteit':rest?(newActivities(w,i).length?safe(newActivities(w,i)[0].name||'Training'):'rust'):safe(acts[0])}"><b>${name}</b><small class="rtyg-day-date">${safe(dayLabel(w,i))}</small><span>${categoryIcon(w,i,acts)}</span><small>${empty?'Geen activiteit':rest?(newActivities(w,i).length?'Gepland':'Rust'):dayDone(w,i)?'Klaar':dayMissed(w,i)?'❌':'Gepland'}</small></button>`}).join('')}</div><button id="rtyg-add-activity" class="rtyg-add-activity">＋ Activiteit toevoegen</button></article> <article class="rtyg-week-details"><div class="rtyg-week-heading"><div><span class="rtyg-eyebrow">DEZE WEEK</span><h3>Mijn weekplanning</h3></div><div class="rtyg-week-controls"><button type="button" data-plan-prev ${w<=1?'disabled':''}>‹ Vorige week</button><button type="button" data-plan-next ${w>=Math.max(1,Number(profile().weeks)||12)?'disabled':''}>Volgende week ›</button></div></div><div class="rtyg-week-detail-list">${DAYS.map((name,i)=>{const acts=schedule[i]||[];const extras=window.RTYGWeekExerciseDetails?.(w,i)||[];const isToday=w===weekForToday()&&i===todayIndex();const rest=!acts.length||/^(rust|geen activiteit)/i.test(acts[0]);const added=newActivities(w,i);const promoted=rest&&added.length>0;const summary=weekTrainingSummary(w,i,acts,extras);const addedText=added.map(x=>[x.name,x.note].filter(Boolean).join(' · ')).join(' | ');return `<button type="button" class="rtyg-week-detail-row ${isToday?'rtyg-detail-today':''}" data-detail-day="${i}"><span class="rtyg-detail-day">${name}<small>${safe(dayLabel(w,i))}</small></span><span class="rtyg-detail-content"><strong>${safe(summary.title)}</strong>${isToday?'<span class="rtyg-today-label">Vandaag</span>':''}${summary.detail?`<small>${safe(summary.detail)}</small>`:''}${addedText&&!promoted?`<small>Nieuwe training: ${safe(addedText)}</small>`:''}</span><span class="rtyg-detail-icon" aria-hidden="true">${categoryIcon(w,i,acts)}</span><span class="rtyg-detail-status" aria-hidden="true">${promoted?'›':rest?'':dayDone(w,i)?'✓':dayMissed(w,i)?'❌':'›'}</span></button>`}).join('')}</div></article>
`;
 host.querySelector('#rtyg-open-nutrition')?.addEventListener('click',()=>{const day=selectedDay;const week=w;foodWeek.value=week;foodDay.value=day;renderFood();switchPage('food');document.getElementById('rtyg-food-back')?.remove();const back=document.createElement('button');back.id='rtyg-food-back';back.type='button';back.textContent='‹ Terug naar Mijn Week';back.onclick=()=>switchPage('week');document.getElementById('food')?.prepend(back)});
 host.querySelector('.rtyg-focus')?.addEventListener('click',()=>openDetails(d,w));
 host.querySelector('#rtyg-open-rewards')?.addEventListener('click',()=>switchPage('rewards'));
 host.querySelector('#rtyg-prev-week')?.addEventListener('click',()=>changeWeek(-1));
 host.querySelector('#rtyg-next-week')?.addEventListener('click',()=>changeWeek(1));
 host.querySelector('[data-plan-prev]')?.addEventListener('click',()=>changeWeek(-1));host.querySelector('[data-plan-next]')?.addEventListener('click',()=>changeWeek(1));
 host.querySelectorAll('[data-detail-day]').forEach(b=>b.addEventListener('click',()=>openDetails(Number(b.dataset.detailDay),w)));
  host.querySelectorAll('[data-day]').forEach(b=>b.addEventListener('click',()=>openDetails(Number(b.dataset.day))));
 host.querySelector('#rtyg-add-activity')?.addEventListener('click',()=>{openDetails(d);const action=[...document.querySelectorAll('#trainingDays button')].find(b=>/Zelf invoeren|Ophalen uit bibliotheek/i.test(b.textContent));action?.click()});
   const weekHost=document.getElementById('rtyg-week-page');const weekCard=host.querySelector('.rtyg-week');if(weekHost&&weekCard){const detailCard=host.querySelector('.rtyg-week-details');weekHost.replaceChildren(weekCard,...(detailCard?[detailCard]:[]));}
   const progressCard=host.querySelector('.rtyg-compact-rewards');const details=host.querySelector('.rtyg-week-details');if(details&&progressCard)details.after(progressCard);
}
function init(){const main=document.querySelector('main.app');const tabs=main?.querySelector('.tabs');const training=main?.querySelector('#training');if(!main||!tabs||!training||document.querySelector('#rtyg-today'))return;
 const nav=document.createElement('nav');nav.className='rtyg-nav';nav.setAttribute('aria-label','Hoofdnavigatie');nav.innerHTML='<button type="button" data-page="more">☰ Menu</button><div class="rtyg-more" hidden><button data-go="rewards">🏆 Prestaties</button><button data-go="food">🥗 Voeding</button><button data-action="profile">Mijn profiel</button><button data-go="tests">Meetmomenten</button><button data-go="progress">RoadToYourGoal Adventures</button><button data-action="config">Configuratie</button><button data-action="logout">Uitloggen</button></div>' ;
 const eyebrow=main.querySelector('header .green');if(eyebrow)eyebrow.append(nav);else tabs.before(nav);
 const back=document.createElement('button');back.type='button';back.className='rtyg-detail-back';back.textContent='‹ Terug naar Mijn Week';back.addEventListener('click',()=>switchPage('week'));training.prepend(back);
 const today=document.createElement('section');today.id='rtyg-today';today.className='rtyg-page';tabs.before(today);
 const weekPage=document.createElement('section');weekPage.id='rtyg-week-page';weekPage.className='rtyg-page';today.after(weekPage);
   const achievements=document.createElement('section');achievements.id='rtyg-achievements';achievements.className='rtyg-page';achievements.innerHTML='<div class="rtyg-section-heading"><span class="rtyg-eyebrow">JOUW REIS</span><h2>🏆 Mijn prestaties</h2><p>Elke afgeronde activiteit brengt je dichter bij Goal Master.</p></div>';weekPage.after(achievements);
 const rewards=document.querySelector('#rtyg-rewards');if(rewards){achievements.append(rewards);rewards.querySelector('#rtyg-level-roadmap')?.removeAttribute('hidden')}
 nav.querySelectorAll('button[data-page]').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.page==='more'){const menu=nav.querySelector('.rtyg-more');updateTestsMenu();menu.hidden=!menu.hidden;return}nav.querySelector('.rtyg-more').hidden=true;switchPage(b.dataset.page)}));
  // Close the popup when clicking outside the menu or pressing Escape.
  const moreMenu=nav.querySelector('.rtyg-more');
  const menuToggle=nav.querySelector('[data-page="more"]');
  document.addEventListener('pointerdown',event=>{
    if(moreMenu.hidden)return;
    if(moreMenu.contains(event.target)||menuToggle.contains(event.target))return;
    moreMenu.hidden=true;
  });
  document.addEventListener('keydown',event=>{
    if(event.key!=='Escape'||moreMenu.hidden)return;
    moreMenu.hidden=true;menuToggle.focus();
  });
 window.RTYGMenuFeedback=function(message){
  let notice=document.getElementById('rtyg-menu-feedback');
  if(!notice){notice=document.createElement('div');notice.id='rtyg-menu-feedback';notice.setAttribute('role','status');notice.style.cssText='position:fixed;z-index:20000;bottom:24px;left:50%;transform:translateX(-50%);background:#17334d;color:white;padding:12px 18px;border-radius:12px;box-shadow:0 8px 25px #0004;max-width:90vw';document.body.append(notice)}
  notice.textContent=message;clearTimeout(notice._timer);notice._timer=setTimeout(()=>notice.remove(),5000);
 };
 const configKey='rtyg.showTestsForAllGoals.v1';
 const testsAllowed=()=>profile().goalType==='time'||localStorage.getItem(configKey)==='true';
 function updateTestsMenu(){const item=nav.querySelector('[data-go="tests"]');if(item)item.hidden=!testsAllowed();}
 nav.querySelectorAll('[data-action]').forEach(b=>b.addEventListener('click',()=>{nav.querySelector('.rtyg-more').hidden=true;
 if(b.dataset.action==='profile')document.getElementById('profileBtn')?.click();
 if(b.dataset.action==='config'){
  const admin=document.getElementById('adminBtn');
  if(admin&&!admin.hidden){admin.click();}
  else {window.RTYGMenuFeedback?.('Configuratie is momenteel alleen beschikbaar voor beheerders.');}
 }
 if(b.dataset.action==='logout'){
  const logout=document.getElementById('sbLogout');
  if(logout&&typeof logout.onclick==='function'&&!logout.disabled)logout.click();
  else window.RTYGMenuFeedback?.('Uitloggen is nog niet beschikbaar. Probeer de pagina opnieuw te laden.');
 }}));
 updateTestsMenu();window.addEventListener('storage',updateTestsMenu);window.addEventListener('rtyg:menu-settings-changed',updateTestsMenu);window.addEventListener('rts40:state-changed',updateTestsMenu);
 nav.querySelectorAll('[data-go]').forEach(b=>b.addEventListener('click',()=>{nav.querySelector('.rtyg-more').hidden=true;if(b.dataset.go==='tests'&&!testsAllowed())return;if(b.dataset.go==='food'){const week=weekForToday();foodWeek.value=week;foodDay.value=todayIndex();renderFood()}switchPage(b.dataset.go)}));
 // Existing app tab handlers remain intact; external tab switches also update the navigation.
 tabs.querySelectorAll('button[data-tab]').forEach(b=>b.addEventListener('click',()=>{const mapped=({training:'detail',food:'food',tests:'tests',progress:'progress'})[b.dataset.tab];if(page!==mapped){page=mapped;document.body.dataset.rtygPage=page}}));
 const observer=new MutationObserver(()=>{if(page==='today'||page==='week')renderToday()});observer.observe(document.querySelector('#trainingDays'),{childList:true});
 selectedWeek=weekForToday();document.body.dataset.rtygPage='week';switchPage('week');
 window.addEventListener('rtyg:plan-updated',()=>{if(page==='week'||page==='today')renderToday()});
  window.addEventListener('rts40:state-changed',()=>{if(page==='today'||page==='week')queueMicrotask(renderToday)});
 window.addEventListener('rtyg:sync-ready',()=>{if(!selectedWeek)selectedWeek=weekForToday();if(page==='today'||page==='week')renderToday()});
 window.addEventListener('rtyg:skip-changed',()=>{if(page==='today'||page==='week')renderToday()});window.addEventListener('rtyg:sync-error',()=>{if(page==='today'||page==='week')renderToday()});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(init,0));else setTimeout(init,0);
})();
// Uniform activity icons on the right of every week-planning row.
(()=>{const style=document.createElement('style');style.id='rtyg-week-icons-right';style.textContent=`
.rtyg-week-detail-row{display:grid!important;grid-template-columns:minmax(48px,auto) minmax(0,1fr) auto auto!important;align-items:center!important;gap:10px!important}
.rtyg-week-detail-row .rtyg-detail-content{min-width:0!important}
.rtyg-week-detail-row .rtyg-detail-icon{grid-column:3!important;justify-self:end!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;font-size:23px!important;line-height:1!important;min-width:28px!important}
.rtyg-week-detail-row .rtyg-detail-status{grid-column:4!important;justify-self:end!important}
@media(max-width:430px){.rtyg-week-detail-row{gap:6px!important;grid-template-columns:48px minmax(0,1fr) 28px 16px!important}}
`;document.head.append(style)})();
