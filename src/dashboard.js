(()=>{'use strict';
const DAYS=['Ma','Di','Wo','Do','Vr','Za','Zo'];
const safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let page='week';let selectedDay=(new Date().getDay()+6)%7;
let selectedWeek=0;
function week(){return selectedWeek||Number(document.querySelector('.weekSelect')?.value)||1}
function todayIndex(){return (new Date().getDay()+6)%7}
function weekStart(w){const p=profile();if(!p.startDate)return null;const start=new Date(p.startDate+'T12:00:00');if(Number.isNaN(start.getTime()))return null;start.setDate(start.getDate()-((start.getDay()+6)%7)+7*(w-1));return start}
function dateFor(w,d){const start=weekStart(w);if(!start)return null;start.setDate(start.getDate()+d);return start}
function hcDate(w,d){const p=window.RTS40ProfilePlan?.profile?.();if(!p?.startDate)return '';const dt=new Date(p.startDate+'T12:00:00');if(!Number.isFinite(+dt))return '';dt.setDate(dt.getDate()-(dt.getDay()+6)%7+(w-1)*7+d);return `${dt.getFullYear()}-${String(dt.getMonth()+1).padStart(2,'0')}-${String(dt.getDate()).padStart(2,'0')}`}
function hcLabel(w,d){const date=hcDate(w,d),done=!!(date&&window.RTS40State?.get?.()?.preferences?.['rtyg.dailyHealthcheck.v1']?.[date]?.saved===true);return `<span class="rtyg-hc-separator" aria-hidden="true">•</span><button type="button" class="rtyg-hc-inline ${done?'done':'open'}" data-daily-hc="${d}" data-date="${date}" ${date?'':'disabled'} aria-label="Healthcheck ${done?'klaar':'open'} voor ${safe(dayLabel(w,d))}">${done?'✓ Healthcheck':'● Healthcheck'}</button>`}
function dayLabel(w,d){const date=dateFor(w,d);return date?new Intl.DateTimeFormat('nl-NL',{day:'numeric',month:'short'}).format(date):''}
function weekForToday(){
 const first=weekStart(1);if(!first)return week();
 const now=new Date();now.setHours(12,0,0,0);
 return Math.max(1,Math.min(Number(profile().weeks)||12,Math.floor((now-first)/(7*86400000))+1));
}
function extraIcon(x){const t=String(x?.libraryType||x?.category||x?.name||'').toLowerCase();return /kracht/.test(t)?'🏋️':/plyometr/.test(t)?'⚡':/thuisvideo|video/.test(t)?'🎬':/thuis/.test(t)?'🏠':/wandel/.test(t)?'🚶':/fiets/.test(t)?'🚴':/interval/.test(t)?'🏃':/tempo|duurloop|hardlop/.test(t)?'🏃':'🏅'}
function selectedCategory(w,d){try{const saved=JSON.parse(localStorage.getItem('rtyg.swap.category.'+w+'.'+d)||'null');return saved?.type||null}catch{return null}}
function categoryIcon(w,d,acts){const chosen=selectedCategory(w,d);if(chosen){return ({kracht:'🏋️',interval:'🏃',tempoloop:'🏃',duurloop:'🏃',wandelen:'🚶',fietsen:'🚴',plyometrisch:'⚡',thuisvideo:'🎬',thuis:'🏠',rust:'💤'})[chosen]||'🏅'}if(!acts?.length)return '';if(/^(rust|geen activiteit)/i.test(acts[0])){const x=newActivities(w,d);return x.length?extraIcon(x[0]):'💤'}const text=String(acts?.join(' ')||'').toLowerCase();if(/\bkm\b|duurloop|rustig/.test(text))return '🏃';if(/kracht/.test(text))return '🏋️';if(/plyometr/.test(text))return '⚡';if(/interval/.test(text))return '🏃';const cat=window.RTS40ProfilePlan?.schedule?.()?.[d]?.[0]||'';return ({wandelen:'🚶',fietsen:'🚴',kracht:'🏋️',plyometrisch:'⚡',interval:'🏃',tempoloop:'🏃',duurloop:'🏃',thuisvideo:'🎬',thuis:'🏠'})[cat]||'🏅'}
function exerciseGrid(detail){
 const parts=String(detail||'').split(/\s+·\s+/).map(x=>x.trim()).filter(Boolean),items=[];
 const dose=/^(?:\d+\s*[×xX]\s*\d|\d+\s*(?:sets?|herhalingen|reps?)\b)/i;
 for(const p of parts){if(dose.test(p)&&items.length)items[items.length-1]+=' · '+p;else items.push(p)}
 const visible=items.slice(0,items.length>4?3:4);
 const chips=visible.map(item=>`<span class="rtyg-exercise-chip" title="${safe(item)}">${safe(item.split(/\s+·\s+/)[0])}</span>`);
 if(items.length>4)chips.push(`<span class="rtyg-exercise-more">+${items.length-3} oefeningen</span>`);
 return `<span class="rtyg-exercise-grid">${chips.join('')}</span>`;
}
function shortDetail(text){return String(text||'').replace(/\s*[·|]\s*/g,' · ').slice(0,105)}
function missed(w,d,acts){const active=acts?.some(x=>x&&!/^(rust|geen activiteit)/i.test(x));if(!active)return false;if(dayDone(w,d))return false;const date=dateFor(w,d);if(!date)return false;date.setHours(0,0,0,0);const now=new Date();now.setHours(0,0,0,0);return date<now}

function changeWeek(delta){const max=Math.max(1,Number(profile().weeks)||12);selectedWeek=Math.min(max,Math.max(1,selectedWeek+delta));const selector=document.querySelector('.weekSelect');if(selector){selector.value=String(selectedWeek);selector.dispatchEvent(new Event('change',{bubbles:true}))}renderToday()}
function openDetails(day,targetWeek=week()){const selector=document.querySelector('.weekSelect');if(selector){selector.value=String(targetWeek);selector.dispatchEvent(new Event('change',{bubbles:true}))}switchPage('detail');const days=document.querySelectorAll('#trainingDays .weekDay');days[day]?.click();}
function profile(){return window.RTS40ProfilePlan?.profile?.()||{}}
function plan(w){
 if(!window.RTS40ProfilePlan?.isActive?.())return Array.from({length:7},()=>[]);
 const source=window.RTYGGetDisplayedPlan?.(w)||window.RTS40ProfilePlan.plan(w)||[];
 const result=Array.from({length:7},(_,d)=>[...(source[d]||[])]);
 // The training detail view stores a move against the ORIGINAL day and activity index.
 // Apply these records only to the overview; do not modify the saved plan.
 const saved=window.RTS40State?.get?.()?.results||{};
 const read=key=>{
  let value=Object.prototype.hasOwnProperty.call(saved,key)?saved[key]:null;
  if(value==null){try{value=localStorage.getItem(key)}catch{}}
  if(typeof value==='string'){try{return JSON.parse(value)}catch{return null}}
  return value;
 };
 const moved=[];
 for(let origin=0;origin<7;origin++)for(let i=0;i<(source[origin]||[]).length;i++){
  const key=`rtyg.general.move.${w}-${origin}-${i}`;
  const entry=read(key),target=Number(entry?.target);
  if(!entry||!Number.isInteger(target)||target<0||target>6||target===origin)continue;
  const activity=source[origin][i];
  if(!activity||/^(rust|geen activiteit)/i.test(String(activity)))continue;
  moved.push({origin,index:i,target,activity});
 }
 for(const item of moved){
  // Remove by original index, descending so multiple moves do not shift indices.
  const arr=result[item.origin];
  const at=arr.indexOf(item.activity);
  if(at>=0)arr.splice(at,1);
 }
 for(const item of moved){
  const dest=result[item.target];
  if(dest.length===1&&/^(rust|geen activiteit)/i.test(String(dest[0])))dest.length=0;
  dest.push(item.activity);
 }
 for(let d=0;d<7;d++)if(!result[d].length)result[d]=['Rust / herstel'];
 return result;
}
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
function daySkipped(w,d){const acts=plan(w)?.[d]||[];return window.RTYGTrainingStatus?.resolve(w,d,acts)==='skipped'}
function dayDone(w,d){const acts=plan(w)?.[d]||[];return window.RTYGTrainingStatus?.resolve(w,d,acts)==='done'}
function goal(){return ({fitness:'Fitter worden',distance:'Hardloopafstand',finish:'Hardloopafstand',time:'Sneller worden'})[profile().goalType]||'Mijn doel'}
function selectedWeekDay(){const w=week(),d=todayIndex(),schedule=plan(w);return {w,d,schedule}}
function stats(){const {w,schedule}=selectedWeekDay();let total=0,done=0;schedule.forEach((a,d)=>{if(!a?.length||/^(rust|geen activiteit)/i.test(a[0]))return;total++;if(dayDone(w,d))done++});return {total,done}}
function switchPage(next){page=next;document.body.dataset.rtygPage=next;if(next==='progress')setTimeout(()=>window.dispatchEvent(new Event('rtyg:progress-opened')),60);
 document.querySelectorAll('.rtyg-nav button[data-page]').forEach(b=>{const active=b.dataset.page===next;b.classList.toggle('active',active);b.setAttribute('aria-current',active?'page':'false')});
 const tabs=document.querySelector('.tabs');const map={detail:'training',food:'food',tests:'tests',progress:'progress'};
 if(map[next]){const btn=tabs?.querySelector(`[data-tab="${map[next]}"]`);btn?.click()}
 if(next==='today'||next==='week')renderToday();if(next==='rewards'){window.RTYGRewards?.draw?.()}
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
 <div class="rtyg-week-grid">${DAYS.map((name,i)=>{const acts=schedule[i]||[];const empty=!acts.length;const rest=!empty&&/^(rust|geen activiteit)/i.test(acts[0]);return `<button class="${i===d?'current':''}" data-day="${i}" aria-label="${name} ${safe(dayLabel(w,i))}, ${empty?'geen activiteit':rest?'rust':safe(acts[0])}"><b>${name}</b><small class="rtyg-day-date">${safe(dayLabel(w,i))}</small><span>${categoryIcon(w,i,acts)}</span><small>${empty?'Geen activiteit':rest?'Rust':dayDone(w,i)?'Klaar':daySkipped(w,i)?'SKIP':window.RTYGTrainingStatus?.resolve(w,i,acts)==='missed'?'Gemist':'Gepland'}</small></button>`}).join('')}</div><button id="rtyg-add-activity" class="rtyg-add-activity">＋ Activiteit toevoegen</button></article> <article class="rtyg-week-details"><div class="rtyg-week-heading"><div><span class="rtyg-eyebrow">MIJN WEEKPLANNING</span></div><div class="rtyg-week-controls"><button type="button" data-plan-prev ${w<=1?'disabled':''}>‹ Vorige week</button><button type="button" data-plan-next ${w>=Math.max(1,Number(profile().weeks)||12)?'disabled':''}>Volgende week ›</button></div></div><div class="rtyg-week-detail-list rtyg-week-table" role="list">${DAYS.map((name,i)=>{const acts=schedule[i]||[];const extras=window.RTYGWeekExerciseDetails?.(w,i)||[];const added=newActivities(w,i);const rest=!acts.length||/^(rust|geen activiteit)/i.test(acts[0]);const promoted=rest&&added.length>0;const summary=weekTrainingSummary(w,i,acts,extras);const isToday=w===weekForToday()&&i===todayIndex();const restOnly=rest&&!promoted;const restDate=dateFor(w,i);const nowDate=new Date();nowDate.setHours(0,0,0,0);if(restDate)restDate.setHours(0,0,0,0);const legacySkip=false;const done=!legacySkip&&!restOnly&&(dayDone(w,i)||added.some(x=>x.completed===true));const resolved=window.RTYGTrainingStatus?.resolve(w,i,acts)||'planned';const status=restOnly?'✓':resolved==='done'?'✓':resolved==='missed'?'✕':resolved==='skipped'?'SKIP':'';const exercise=/^(Kracht|Plyometrisch)$/.test(summary.title)&&!!summary.detail;const description=shortDetail(summary.detail||'');return `<div role="listitem" tabindex="0" class="rtyg-week-detail-row rtyg-clean-row ${exercise?'rtyg-exercise-row':''} ${isToday?'rtyg-detail-today':''}" data-detail-day="${i}" aria-label="${name} ${safe(dayLabel(w,i))}: ${safe(summary.title)}${status?' '+(resolved==='done'?'afgerond':resolved==='skipped'?'overgeslagen':'gemist'):''}"><span class="rtyg-clean-date"><b>${name}</b><small>${safe(dayLabel(w,i))}</small></span><span class="rtyg-clean-activity"><strong><span class="rtyg-polish-inline-icon" aria-hidden="true">${categoryIcon(w,i,acts)}</span>${safe(summary.title)}${hcLabel(w,i)}</strong>${exercise?exerciseGrid(summary.detail):description?`<small title="${safe(summary.detail)}">${safe(description)}</small>`:''}</span><span class="rtyg-clean-status ${restOnly?'is-done':resolved==='done'?'is-done':resolved==='missed'?'is-missed':resolved==='skipped'?'is-skipped':''}" aria-label="${restOnly?'Rustdag':resolved==='done'?'Afgerond':resolved==='missed'?'Gemist':resolved==='skipped'?'Overgeslagen':'Geen status'}">${status}</span></div>`}).join('')}</div></article>
`;
 host.querySelector('#rtyg-open-nutrition')?.addEventListener('click',()=>{const day=selectedDay;const week=w;foodWeek.value=week;foodDay.value=day;renderFood();switchPage('food');document.getElementById('rtyg-food-back')?.remove();const back=document.createElement('button');back.id='rtyg-food-back';back.type='button';back.textContent='‹ Terug naar Mijn Week';back.onclick=()=>switchPage('week');document.getElementById('food')?.prepend(back)});
 host.querySelector('.rtyg-focus')?.addEventListener('click',()=>openDetails(d,w));
 host.querySelector('#rtyg-open-rewards')?.addEventListener('click',()=>switchPage('rewards'));
 host.querySelector('#rtyg-prev-week')?.addEventListener('click',()=>changeWeek(-1));
 host.querySelector('#rtyg-next-week')?.addEventListener('click',()=>changeWeek(1));
 host.querySelector('[data-plan-prev]')?.addEventListener('click',()=>changeWeek(-1));host.querySelector('[data-plan-next]')?.addEventListener('click',()=>changeWeek(1));
 host.querySelectorAll('[data-detail-day]').forEach(b=>b.addEventListener('click',()=>openDetails(Number(b.dataset.detailDay),w)));host.querySelectorAll('[data-detail-day]').forEach(b=>b.addEventListener('keydown',e=>{if(e.target!==b)return;if(e.key==='Enter'||e.key===' '){e.preventDefault();openDetails(Number(b.dataset.detailDay),w)}}));
  host.querySelectorAll('[data-day]').forEach(b=>b.addEventListener('click',()=>openDetails(Number(b.dataset.day))));
 host.querySelector('#rtyg-add-activity')?.addEventListener('click',()=>{openDetails(d);const action=[...document.querySelectorAll('#trainingDays button')].find(b=>/Zelf invoeren|Ophalen uit bibliotheek/i.test(b.textContent));action?.click()});
   const weekHost=document.getElementById('rtyg-week-page');const weekCard=host.querySelector('.rtyg-week');if(weekHost&&weekCard){const detailCard=host.querySelector('.rtyg-week-details');weekHost.replaceChildren(weekCard,...(detailCard?[detailCard]:[]));queueMicrotask(()=>window.dispatchEvent(new Event('rtyg:week-rendered')));}
   const progressCard=host.querySelector('.rtyg-compact-rewards');const details=host.querySelector('.rtyg-week-details');if(details&&progressCard)details.after(progressCard);
}
function init(){const main=document.querySelector('main.app');const tabs=main?.querySelector('.tabs');const training=main?.querySelector('#training');if(!main||!tabs||!training||document.querySelector('#rtyg-today'))return;
 const nav=document.createElement('nav');nav.className='rtyg-nav';nav.setAttribute('aria-label','Hoofdnavigatie');nav.innerHTML='<button type="button" data-page="more">☰ Menu</button><div class="rtyg-more" hidden><button data-go="rewards">🏆 Prestaties</button><button data-go="food">🥗 Voeding</button><button data-action="profile">Mijn profiel</button><button data-go="tests">Meetmomenten</button><button data-go="progress">RoadToYourGoal Adventures</button><button data-action="config">Trainingsbibliotheek</button><button data-action="logout">Uitloggen</button></div>' ;
 const eyebrow=main.querySelector('header .green');if(eyebrow)eyebrow.append(nav);else tabs.before(nav);
 const back=document.createElement('button');back.type='button';back.className='rtyg-detail-back';back.textContent='‹ Terug naar Mijn Week';back.addEventListener('click',()=>switchPage('week'));training.prepend(back);
 const today=document.createElement('section');today.id='rtyg-today';today.className='rtyg-page';tabs.before(today);
 const weekPage=document.createElement('section');weekPage.id='rtyg-week-page';weekPage.className='rtyg-page';today.after(weekPage);
   const achievements=document.createElement('section');achievements.id='rtyg-achievements';achievements.className='rtyg-page';achievements.innerHTML='<button type="button" class="rtyg-secondary-back" id="rtyg-rewards-back">‹ Terug naar weekoverzicht</button><div class="rtyg-section-heading"><span class="rtyg-eyebrow">JOUW REIS</span><h2>🏆 Mijn prestaties</h2><p>Elke afgeronde activiteit brengt je dichter bij Goal Master.</p></div>';weekPage.after(achievements);achievements.querySelector('#rtyg-rewards-back')?.addEventListener('click',()=>switchPage('week'));
 const rewards=document.querySelector('#rtyg-rewards');if(rewards){achievements.append(rewards);/* roadmap remains collapsed by default */}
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
 let redrawQueued=false;const observer=new MutationObserver(()=>{if(redrawQueued||!(page==='today'||page==='week'))return;redrawQueued=true;requestAnimationFrame(()=>{redrawQueued=false;if(page==='today'||page==='week')renderToday()})});observer.observe(document.querySelector('#trainingDays'),{childList:true});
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
.rtyg-week-table .rtyg-exercise-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-rows:15px;gap:3px 8px;max-height:33px;overflow:hidden}.rtyg-week-table .rtyg-exercise-chip{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;border-radius:5px;padding:0 5px;background:#f6f9fb;color:#526f81;font-size:10px;line-height:15px}.rtyg-week-table .rtyg-exercise-more{font-size:10px;color:#526f81;white-space:nowrap}.rtyg-week-table .rtyg-exercise-row{height:65px!important;min-height:65px!important}@media(max-width:380px){.rtyg-week-table .rtyg-clean-row{grid-template-columns:53px minmax(0,1fr) 23px 19px!important;gap:6px!important;padding:9px 8px!important}}
`;document.head.append(style)})();

(()=>{const st=document.createElement("style");st.textContent="#trainingDays .rtyg-missed-badge{display:none!important}";document.head.append(st)})();

window.addEventListener('rtyg:videos-loaded',()=>{try{window.renderTraining?.()}catch(e){console.warn('Video overview refresh skipped',e)}});


/* Small week-planning refinements. Keep status and click handlers untouched. */
(()=>{
 const css=`
 #rtyg-week-page .rtyg-week-table{display:flex!important;flex-direction:column!important;gap:8px!important;border:0!important;border-radius:0!important;overflow:visible!important;background:transparent!important}
 #rtyg-week-page .rtyg-week-table .rtyg-clean-row{grid-template-columns:64px minmax(0,1fr) 22px!important;gap:8px!important;border:1px solid #dbe7ed!important;border-radius:9px!important;overflow:visible!important;height:auto!important;min-height:65px!important}
 #rtyg-week-page .rtyg-week-table .rtyg-clean-row:last-child{border-bottom:1px solid #dbe7ed!important}
 #rtyg-week-page .rtyg-clean-activity strong{display:flex!important;align-items:center!important;gap:6px!important}
 #rtyg-week-page .rtyg-polish-inline-icon{display:inline-block;flex:none;font-size:16px;line-height:1}
 #rtyg-week-page .rtyg-exercise-row{height:auto!important;min-height:65px!important}
 #rtyg-week-page .rtyg-exercise-grid{grid-auto-rows:minmax(15px,auto)!important;max-height:none!important;overflow:visible!important;gap:3px 7px!important}
 #rtyg-week-page .rtyg-exercise-chip{font-size:10px!important;line-height:15px!important;padding:0 4px!important}
 #rtyg-week-page [class*="healthcheck"],#rtyg-week-page [class*="healthCheck"]{font-size:9px!important;line-height:1.25!important}
 #rtyg-week-page [class*="healthcheck"][class*="done"],#rtyg-week-page [class*="healthcheck"][class*="complete"],#rtyg-week-page [class*="healthcheck"][class*="klaar"]{text-decoration:none!important}
 @media(max-width:380px){#rtyg-week-page .rtyg-week-table .rtyg-clean-row{grid-template-columns:53px minmax(0,1fr) 19px!important;gap:6px!important}}
 `;
 const style=document.createElement('style');style.id='rtyg-week-polish-final';style.textContent=css;document.head.append(style);
 // Healthcheck labels are injected by another module after dashboard render.
 // Only remove strike-through for completed labels, never alter their state.
 const update=()=>document.querySelectorAll('#rtyg-week-page *').forEach(el=>{
  if(el.children.length)return;
  const t=(el.textContent||'').trim();
  if(!/^✓?\s*healthcheck\s+(klaar|open)$/i.test(t))return;
  el.style.setProperty('font-size','9px','important');
  if(/klaar$/i.test(t))el.style.setProperty('text-decoration','none','important');
 });
 let pending=false;
 const queue=()=>{if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;update()})};
 window.addEventListener('rtyg:week-rendered',queue);
 const init=()=>{const host=document.getElementById('rtyg-week-page');if(!host)return;new MutationObserver(records=>{
  if(records.some(r=>r.addedNodes.length))queue();
 }).observe(host,{childList:true,subtree:true});queue()};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();

(()=>{const style=document.createElement('style');style.id='rtyg-hc-inline-style';style.textContent=`
#rtyg-week-page .rtyg-week-table .rtyg-clean-activity strong{display:flex!important;align-items:center!important;flex-wrap:wrap;gap:5px!important;white-space:normal!important;overflow:visible!important}
#rtyg-week-page .rtyg-hc-separator{font-size:10px;color:#111;line-height:1;margin:0 2px}
#rtyg-week-page .rtyg-hc-inline{display:inline-flex;align-items:center;border:0;background:transparent;padding:2px 3px;margin:0;border-radius:4px;font-size:10px;font-weight:600;line-height:1.3;cursor:pointer;white-space:nowrap;text-decoration:none!important}
#rtyg-week-page .rtyg-hc-inline.done{color:#07845b!important}
#rtyg-week-page .rtyg-hc-inline.open{color:#b86c00!important}
#rtyg-week-page .rtyg-hc-inline:focus-visible{outline:2px solid #087f65;outline-offset:2px}
#rtyg-week-page .rtyg-hc-inline:disabled{opacity:.5;cursor:default}
`;document.head.append(style)})();
