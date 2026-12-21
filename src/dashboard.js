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
function extraIcon(x){const t=String(x?.libraryType||x?.category||x?.name||'').toLowerCase();return /kracht/.test(t)?'🏋️':/plyometr/.test(t)?'⚡':/thuisvideo|video/.test(t)?'🎬':/thuis/.test(t)?'🏠':/wandel/.test(t)?'🚶':/fiets/.test(t)?'🚴':/interval/.test(t)?'🏃':/tempo|duurloop|hardlop/.test(t)?'🏃':'🏅'}
function selectedCategory(w,d){try{const saved=JSON.parse(localStorage.getItem('rtyg.swap.category.'+w+'.'+d)||'null');return saved?.type||null}catch{return null}}
function categoryIcon(w,d,acts){const chosen=selectedCategory(w,d);if(chosen){return ({kracht:'🏋️',interval:'🏃',tempoloop:'🏃',duurloop:'🏃',wandelen:'🚶',fietsen:'🚴',plyometrisch:'⚡',thuisvideo:'🎬',thuis:'🏠',rust:'💤'})[chosen]||'🏅'}if(!acts?.length)return '';if(/^(rust|geen activiteit)/i.test(acts[0])){const x=newActivities(w,d);return x.length?extraIcon(x[0]):'💤'}const cat=window.RTS40ProfilePlan?.schedule?.()?.[d]?.[0]||'';return ({wandelen:'🚶',fietsen:'🚴',kracht:'🏋️',plyometrisch:'⚡',interval:'🏃',tempoloop:'🏃',duurloop:'🏃',thuisvideo:'🎬',thuis:'🏠'})[cat]||'🏅'}
function shortDetail(text){return String(text||'').replace(/\s*[·|]\s*/g,' · ').slice(0,105)}
function missed(w,d,acts){const active=acts?.some(x=>x&&!/^(rust|geen activiteit)/i.test(x));if(!active)return false;if(dayDone(w,d))return false;const date=dateFor(w,d);if(!date)return false;date.setHours(0,0,0,0);const now=new Date();now.setHours(0,0,0,0);return date<now}

function changeWeek(delta){const max=Math.max(1,Number(profile().weeks)||12);selectedWeek=Math.min(max,Math.max(1,selectedWeek+delta));const selector=document.querySelector('.weekSelect');if(selector){selector.value=String(selectedWeek);selector.dispatchEvent(new Event('change',{bubbles:true}))}renderToday()}
function openDetails(day,targetWeek=week()){const selector=document.querySelector('.weekSelect');if(selector){selector.value=String(targetWeek);selector.dispatchEvent(new Event('change',{bubbles:true}))}switchPage('detail');const days=document.querySelectorAll('#trainingDays .weekDay');days[day]?.click();}
function profile(){return window.RTS40ProfilePlan?.profile?.()||{}}
function plan(w){if(!window.RTS40ProfilePlan?.isActive?.())return Array.from({length:7},()=>[]);return window.RTYGGetDisplayedPlan?.(w)||window.RTS40ProfilePlan.plan(w)||[]}
function newActivities(w,d){const date=dateFor(w,d);if(!date)return [];const key='extra-activity-'+date.getFullYear()+'-'+String(date.getMonth()+1).padStart(2,'0')+'-'+String(date.getDate()).padStart(2,'0');try{const items=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(items)?items:[]}catch{return []}}
function beforeStart(w,d){const date=dateFor(w,d),start=profile().startDate?new Date(profile().startDate+'T12:00:00'):null;return !!(date&&start&&date<start)}
function videoWeekDescription(w,d){
 const library=window.RTYGVideoLibrary;
 const selected=library?.selected?.('thuisvideo');
 if(!Array.isArray(selected)||!selected.length)return '';
 // Match the same rotation as renderExercises(category, week, day, count).
 const first=selected[((w-1)*3+d)%selected.length];
 const description=String(first?.description||'').trim();
 const title=String(first?.title||'').trim();
 const label=description||title;
 if(!label)return '';
 return label;
}
function weekTrainingSummary(w,d,acts,extras){
 const first=String(acts?.[0]||'');
 if(beforeStart(w,d)||!first)return {title:'Geen activiteit',detail:''};if(/^(rust|geen activiteit)/i.test(first)){const added=newActivities(w,d);return added.length?{title:String(added[0].name||'Training'),detail:[added[0].note||added[0].libraryItem||'',Number(added[0].distanceKm)>0?Number(added[0].distanceKm).toFixed(2)+' km':''].filter(Boolean).join(' · ')}: {title:'Rust / herstel',detail:''};}
 const cats=window.RTS40ProfilePlan?.categoriesForDay?.(d)||[];
 const category=String(selectedCategory(w,d)||cats[0]||'').toLowerCase();
 const details=extras.length?extras.join(' · '):first;
 if(/kracht/i.test(first)||category.startsWith('kracht'))return {title:'Kracht',detail:details===first?'':details};
 if(/plyometr/i.test(first)||category==='plyometrisch')return {title:'Plyometrisch',detail:details===first?'':details};
 if(/(?:thuis\s*)?video\s*training/i.test(first)||category==='thuisvideo')return {title:'Video Training',detail:videoWeekDescription(w,d)|| (details===first?'':details)};
 if(/thuis/i.test(first)||category==='thuis')return {title:'Thuis training',detail:details===first?'':details};
 if(/wandelen/i.test(first)||category==='wandelen')return {title:'Wandelen',detail:first};
 if(/fiets/i.test(first)||category==='fietsen')return {title:'Fietsen',detail:first};
 if(/interval|\d\s*[×x]\s*\d|herstel tussen de snelle/i.test(first)||category==='interval')return {title:'Intervaltraining',detail:first};
 if(/tempo|stevig/i.test(first)||category==='tempoloop')return {title:'Tempoloop',detail:first};
 if(/\bkm\b|duurloop|rustig|hardlop/i.test(first)||category==='duurloop')return {title:'Duurloop',detail:first};
 return {title:first,detail:extras.join(' · ')};
}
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
 <div class="rtyg-week-grid">${DAYS.map((name,i)=>{const acts=schedule[i]||[];const empty=!acts.length;const rest=!empty&&/^(rust|geen activiteit)/i.test(acts[0]);return `<button class="${i===d?'current':''}" data-day="${i}" aria-label="${name} ${safe(dayLabel(w,i))}, ${empty?'geen activiteit':rest?'rust':safe(acts[0])}"><b>${name}</b><small class="rtyg-day-date">${safe(dayLabel(w,i))}</small><span>${categoryIcon(w,i,acts)}</span><small>${empty?'Geen activiteit':rest?'Rust':dayDone(w,i)?'Klaar':daySkipped(w,i)?'SKIP':'Gepland'}</small></button>`}).join('')}</div><button id="rtyg-add-activity" class="rtyg-add-activity">＋ Activiteit toevoegen</button></article> <article class="rtyg-week-details"><div class="rtyg-week-heading"><div><span class="rtyg-eyebrow">DEZE WEEK</span><h3>Mijn weekplanning</h3></div><div class="rtyg-week-controls"><button type="button" data-plan-prev ${w<=1?'disabled':''}>‹ Vorige week</button><button type="button" data-plan-next ${w>=Math.max(1,Number(profile().weeks)||12)?'disabled':''}>Volgende week ›</button></div></div><div class="rtyg-week-detail-list rtyg-week-table" role="list">${DAYS.map((name,i)=>{const acts=schedule[i]||[];const extras=window.RTYGWeekExerciseDetails?.(w,i)||[];const added=newActivities(w,i);const rest=!acts.length||/^(rust|geen activiteit)/i.test(acts[0]);const promoted=rest&&added.length>0;const summary=weekTrainingSummary(w,i,acts,extras);const isToday=w===weekForToday()&&i===todayIndex();const restOnly=rest&&!promoted;const restDate=dateFor(w,i);const nowDate=new Date();nowDate.setHours(0,0,0,0);if(restDate)restDate.setHours(0,0,0,0);const legacySkip=false;const done=!legacySkip&&!restOnly&&(dayDone(w,i)||added.some(x=>x.completed===true));const hcMonday=i===0?dateFor(w,0):null;const hcKey=hcMonday?hcMonday.getFullYear()+'-'+String(hcMonday.getMonth()+1).padStart(2,'0')+'-'+String(hcMonday.getDate()).padStart(2,'0'):'';const hcDone=hcKey&&window.RTYGWeeklyHealthcheck?.completed(hcKey);const status=i===0?(hcDone?'✓':''):done?'✓':legacySkip||missed(w,i,acts)?'✕':'';const description=shortDetail(summary.detail||'');return `<button type="button" role="listitem" class="rtyg-week-detail-row rtyg-clean-row ${isToday?'rtyg-detail-today':''}" data-detail-day="${i}" ${i===0?`data-health-monday="${hcKey}"`:""} aria-label="${name} ${safe(dayLabel(w,i))}: ${safe(summary.title)}${status?' '+(done?'afgerond':'gemist'):''}"><span class="rtyg-clean-date"><b>${name}</b><small>${safe(dayLabel(w,i))}</small></span><span class="rtyg-clean-activity"><strong>${safe(summary.title)}</strong>${i===0?`<span class="rtyg-hc-status ${hcDone?'done':'open'}">${hcDone?'✓ Healthcheck klaar':'● Healthcheck open'}</span>`:''}${description?`<small title="${safe(summary.detail)}">${safe(description)}</small>`:''}</span><span class="rtyg-clean-type" aria-hidden="true">${categoryIcon(w,i,acts)}</span><span class="rtyg-clean-status ${done?'is-done':status?'is-missed':''}" aria-label="${done?'Afgerond':status?'Gemist':'Geen status'}">${status}</span></button>`}).join('')}</div></article>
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
 const nav=document.createElement('nav');nav.className='rtyg-nav';nav.setAttribute('aria-label','Hoofdnavigatie');nav.innerHTML='<button type="button" data-page="more">☰ Menu</button><div class="rtyg-more" hidden><button data-go="rewards">🏆 Prestaties</button><button data-go="food">🥗 Voeding</button><button data-action="profile">Mijn profiel</button><button data-go="tests">Meetmomenten</button><button data-go="progress">RoadToYourGoal Adventures</button><button data-action="config">Trainingsbibliotheek</button><button data-action="logout">Uitloggen</button></div>' ;
 const eyebrow=main.querySelector('header .green');if(eyebrow)eyebrow.append(nav);else tabs.before(nav);
 const back=document.createElement('button');back.type='button';back.className='rtyg-detail-back';back.textContent='‹ Terug naar Mijn Week';back.addEventListener('click',()=>switchPage('week'));training.prepend(back);
 const today=document.createElement('section');today.id='rtyg-today';today.className='rtyg-page';tabs.before(today);
 const weekPage=document.createElement('section');weekPage.id='rtyg-week-page';weekPage.className='rtyg-page';today.after(weekPage);
   const achievements=document.createElement('section');achievements.id='rtyg-achievements';achievements.className='rtyg-page';achievements.innerHTML='<div class="rtyg-section-heading"><span class="rtyg-eyebrow">JOUW REIS</span><h2>🏆 Mijn prestaties</h2><p>Elke afgeronde activiteit brengt je dichter bij Goal Master.</p></div>';weekPage.after(achievements);
 const rewards=document.querySelector('#rtyg-rewards');if(rewards){achievements.append(rewards);rewards.querySelector('#rtyg-level-roadmap')?.removeAttribute('hidden')}
 nav.querySelectorAll('button[data-page]').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.page==='more'){const menu=nav.querySelector('.rtyg-more');updateTestsMenu();menu.hidden=!menu.hidden;return}nav.querySelector('.rtyg-more').hidden=true;switchPage(b.dataset.page)}));
 document.addEventListener('pointerdown',e=>{const menu=nav.querySelector('.rtyg-more');if(!menu.hidden&&!menu.contains(e.target)&&!nav.querySelector('[data-page="more"]').contains(e.target))menu.hidden=true});document.addEventListener('keydown',e=>{if(e.key==='Escape')nav.querySelector('.rtyg-more').hidden=true});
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
  if(window.RTYGOpenPersonalLibrary){window.RTYGOpenPersonalLibrary();}
  else {window.RTYGMenuFeedback?.('Trainingsbibliotheek is nog niet geladen. Ververs de pagina.');}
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
(()=>{const style=document.createElement('style');style.textContent=`
.rtyg-week-table{display:flex!important;flex-direction:column!important;gap:0!important;border:1px solid #dbe7ed;border-radius:16px;overflow:hidden;background:#fff}
.rtyg-week-table .rtyg-clean-row{display:grid!important;grid-template-columns:64px minmax(0,1fr) 28px 22px!important;gap:10px!important;align-items:center!important;width:100%!important;min-height:65px!important;padding:10px 12px!important;border:0!important;border-bottom:1px solid #e4edf1!important;border-radius:0!important;background:#fff!important;text-align:left!important;box-sizing:border-box!important}
.rtyg-week-table .rtyg-clean-row:last-child{border-bottom:0!important}
.rtyg-week-table .rtyg-clean-row.rtyg-detail-today{background:#eaf7f1!important}
.rtyg-week-table .rtyg-clean-date{display:flex!important;flex-direction:column!important;gap:3px!important;min-width:0}
.rtyg-week-table .rtyg-clean-date b{font-size:13px!important}
.rtyg-week-table .rtyg-clean-date small{font-size:11px!important;color:#607b8e!important}
.rtyg-week-table .rtyg-clean-activity{display:flex!important;flex-direction:column!important;min-width:0!important;gap:4px!important}
.rtyg-week-table .rtyg-clean-activity strong{font-size:14px!important;color:#16364b!important;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rtyg-week-table .rtyg-clean-activity small{font-size:11px!important;color:#668092!important;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;display:block!important}
.rtyg-week-table .rtyg-clean-type{font-size:19px!important;line-height:1!important;text-align:center!important}
.rtyg-week-table .rtyg-clean-status{font-size:20px!important;font-weight:750!important;text-align:center!important;color:transparent!important}
.rtyg-week-table .rtyg-clean-status.is-done{color:#07845b!important}
.rtyg-week-table .rtyg-clean-status.is-missed{color:#c73939!important}
@media(max-width:380px){.rtyg-week-table .rtyg-clean-row{grid-template-columns:53px minmax(0,1fr) 23px 19px!important;gap:6px!important;padding:9px 8px!important}}
`;document.head.append(style)})();

(()=>{const st=document.createElement("style");st.textContent="#trainingDays .rtyg-missed-badge{display:none!important}";document.head.append(st)})();

window.addEventListener('rtyg:videos-loaded',()=>{try{window.renderTraining?.()}catch(e){console.warn('Video overview refresh skipped',e)}});

/* Monday healthcheck, independent of training type. */
(()=>{'use strict';const key='rtyg.healthcheck.';
 const weekKey=d=>{const x=new Date(d);x.setDate(x.getDate()-(x.getDay()+6)%7);return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0')};
 const read=k=>window.RTS40State?.get?.()?.preferences?.[key+k]||null;
 const complete=k=>{const x=read(k);return !!(x&&Number(x.weightKg)>=20&&Number(x.weightKg)<=350&&x.completedAt)};
 window.RTYGWeeklyHealthcheck={completed:complete,read};
 const css=document.createElement('style');css.textContent='.rtyg-week-table .rtyg-hc-status{margin-left:7px;font-size:10px;font-weight:650;white-space:nowrap}.rtyg-hc-status.open{color:#ad6615}.rtyg-hc-status.done{color:#16875b}.rtyg-hc-card{padding:12px;margin:10px 0;border:1px solid #c9dce4;border-radius:10px}.rtyg-hc-card label{display:block;margin:7px 0;font-size:12px}.rtyg-hc-card input{display:block;width:100%;padding:7px;box-sizing:border-box}.rtyg-hc-card button{padding:8px;border:0;border-radius:7px;background:#087d62;color:white}';document.head.append(css);
 function decorate(){const card=document.querySelector('#trainingDays .dayDetail');if(!card||card.querySelector('.rtyg-hc-card'))return;
 const text=card.textContent||'';if(!/Maandag/.test(text))return;
 const state=window.RTS40State?.get?.()||{},profile=state.profile||{};
 const start=profile.startDate?new Date(profile.startDate+'T12:00:00'):new Date();
 const week=Number(localStorage.getItem('uiWeek')||1);start.setDate(start.getDate()+7*(week-1));const monday=weekKey(start);
 const existing=read(monday),box=document.createElement('details');box.className='rtyg-hc-card';
 const summary=document.createElement('summary');summary.textContent=complete(monday)?'✓ Healthcheck bekijken / aanpassen':'● Healthcheck invullen';
 const form=document.createElement('form');form.innerHTML='<label>Gewicht (kg) *<input name="weight" type="number" min="20" max="350" step="0.1" required></label><label>VO₂max (optioneel)<input name="vo2" type="number" min="10" max="100" step="0.1"></label><button type="submit">Healthcheck opslaan</button>';
 form.elements.weight.value=existing?.weightKg??'';form.elements.vo2.value=existing?.vo2max??'';
 form.addEventListener('submit',e=>{e.preventDefault();if(!form.reportValidity())return;const w=Number(form.elements.weight.value),v=form.elements.vo2.value?Number(form.elements.vo2.value):null;
 const prefs=window.RTS40State?.get?.()?.preferences||{};window.RTS40State?.update?.('preferences',{...prefs,[key+monday]:{weightKg:w,vo2max:v,completedAt:new Date().toISOString(),weekOf:monday}});
 window.RTS40Sync?.uploadNow?.().catch(console.warn);summary.textContent='✓ Healthcheck bekijken / aanpassen';box.open=false;
 document.querySelectorAll('.rtyg-hc-status').forEach(x=>{x.className='rtyg-hc-status done';x.textContent='✓ Healthcheck klaar'});
 });box.append(summary,form);card.append(box)}
 const observer=new MutationObserver(()=>{if(!document.querySelector('#trainingDays .dayDetail'))return;queueMicrotask(decorate)});
 const boot=()=>observer.observe(document.body,{childList:true,subtree:true});if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();