/* RoadToYourGoal menu guidance: no changes to training data or generation. */
(() => {
  'use strict';
  const menuSelector = '.rtyg-nav .rtyg-more';
  function complete() {
    const p = window.RTS40ProfilePlan?.profile?.() || {};
    const schedule = Array.isArray(p.schedule) && p.schedule.some(day => Array.isArray(day) && day.some(Boolean));
    return Boolean(p.goalType && p.startDate && Number(p.weeks) > 0 && schedule && localStorage.getItem('rtyg.profileConfigured.v1') === 'true');
  }
  function existingPlan() {
    const state = window.RTS40State?.get?.();
    if (state?.trainingPlan?.generatedAt) return true;
    try { return Boolean(JSON.parse(localStorage.getItem('rtyg.frozenPlan.v1') || 'null')?.generatedAt); } catch { return false; }
  }
  function makeGroup(title, id) {
    const section = document.createElement('section');
    section.className = 'rtyg-menu-group'; section.dataset.menuGroup = id;
    const label = document.createElement('div'); label.className = 'rtyg-menu-heading'; label.textContent = title; if (!title) label.hidden = true;
    section.append(label); return section;
  }
  function decorate(button, title, subtitle) {
    button.textContent = '';
    const line = document.createElement('span'); line.className = 'rtyg-menu-label'; line.textContent = title;
    const hint = document.createElement('small'); hint.className = 'rtyg-menu-hint'; hint.textContent = subtitle;
    button.append(line, hint);
  }
  function refresh(menu) {
    const profile = menu.querySelector('[data-action="profile"]')||document.querySelector('#rtyg-legacy-plan-actions [data-action="profile"]');
    const generate = menu.querySelector('#rtyg-schema-menu')||document.querySelector('#rtyg-legacy-plan-actions #rtyg-schema-menu');
    if (!profile || !generate) return;
    const ready = complete(); const hasPlan = existingPlan();
    decorate(profile, '① 👤 Mijn profiel instellen', ready ? '✓ Profiel compleet · Je kunt je gegevens aanpassen.' : 'Bepaal je doel, trainingsdagen en voorkeuren.');
    decorate(generate, hasPlan ? '② 📅 Trainingsschema vernieuwen' : '② 📅 Trainingsschema maken', ready ? (hasPlan ? 'Er bestaat al een schema. Vernieuwen vraagt bevestiging.' : '✓ Klaar om je schema te maken.') : '🔒 Stel eerst je profiel in.');
    generate.setAttribute('aria-disabled', String(!ready));
    generate.classList.toggle('rtyg-menu-locked', !ready);
  }
  function arrange() {
    const menu = document.querySelector(menuSelector);
    if (!menu) return;
    const profile = menu.querySelector('[data-action="profile"]')||document.querySelector('#rtyg-legacy-plan-actions [data-action="profile"]');
    let generate = menu.querySelector('#rtyg-schema-menu')||document.querySelector('#rtyg-legacy-plan-actions #rtyg-schema-menu');
    if (!generate) { generate = document.createElement('button'); generate.id = 'rtyg-schema-menu'; generate.type = 'button'; menu.append(generate); }
    const rewards = menu.querySelector('[data-go="rewards"]');
    const tests = menu.querySelector('[data-go="tests"]');
    const adventures = menu.querySelector('[data-go="progress"]');
    const config = menu.querySelector('[data-action="config"]');
    const food=menu.querySelector('[data-go="food"]');
    const logout = menu.querySelector('[data-action="logout"]');
    if (![profile, generate, rewards, tests, adventures, config, logout].every(Boolean)) return;
    if (!menu.querySelector('[data-menu-group="plan"]')) {
      const plan = makeGroup('MIJN TRAININGSPLAN', 'plan');
      const progress = makeGroup('MIJN VOORTGANG', 'progress');
      const other = makeGroup('', 'other');
      menu.append(progress, other);
      // Legacy actions are detached after first setup.
      const manage=document.createElement('button');manage.type='button';manage.id='rtyg-manage-plan';/* Plan is accessed through the week overview instead. */
      progress.append(rewards, tests, adventures);
      other.append(logout);
        const guide=document.createElement('button');guide.type='button';guide.id='rtyg-coach-guide-button';
        decorate(guide,'📖 Zo werkt jouw coach','Uitleg over je schema, trainingskeuzes en voortgang.');
        other.prepend(guide);
      decorate(rewards, '🏆 Mijn prestaties', '');
      decorate(tests, '⏱️ Mijn meetmomenten', '');
      decorate(adventures, '🗺️ Mijn avonturen', '');
      decorate(logout, '🚪 Uitloggen', '');
    }
    const manage=menu.querySelector('#rtyg-manage-plan');if(manage)decorate(manage,'📅 Mijn trainingsplan',existingPlan()?'Bekijk of wijzig je trainingsplan.':'Maak je trainingsplan in drie stappen.');
    const planGroup=menu.querySelector('[data-menu-group="plan"]');
    const otherGroup=menu.querySelector('[data-menu-group="other"]');
    const planManageButton=menu.querySelector('#rtyg-manage-plan');
    if(planGroup)planGroup.remove();if(planManageButton)planManageButton.remove();
    // Detach legacy entries from the visible menu: CSS in the app overrides [hidden].
    // Keep their handlers available for the three-step plan flow.
    let legacy=document.getElementById('rtyg-legacy-plan-actions');
    if(!legacy){legacy=document.createElement('div');legacy.id='rtyg-legacy-plan-actions';legacy.style.setProperty('display','none','important');document.body.append(legacy)}
    if(profile&&profile.parentElement!==legacy)legacy.append(profile);
    if(generate&&generate.parentElement!==legacy)legacy.append(generate);
    if(config&&config.parentElement!==legacy)legacy.append(config);
    if(logout&&otherGroup)otherGroup.append(logout);
    if(food)food.remove();
    refresh(menu);
  }
  // Capture before the existing schema handler, without interfering with profile editing.
  document.addEventListener('click', event => {
    const button = event.target.closest?.('#rtyg-schema-menu');
    if (!button) return;
    if (!complete()) {
      event.preventDefault(); event.stopImmediatePropagation();
      window.RTYGSchemaMenuMode = false;
      document.querySelector('.rtyg-nav .rtyg-more')?.setAttribute('hidden', '');
      window.RTS40OpenProfile?.();
      return;
    }

    event.preventDefault(); event.stopImmediatePropagation();
    window.RTYGSchemaMenuMode = true;
    document.querySelector('.rtyg-nav .rtyg-more')?.setAttribute('hidden', '');
    window.RTS40OpenProfile?.();
  }, true);
  let pending = false;
  function queue() {
    if (pending) return; pending = true;
    requestAnimationFrame(() => { pending = false; arrange(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', queue);
  else queue();
  const observer = new MutationObserver(records => {
    if (records.some(record => [...record.addedNodes].some(node => node.nodeType === 1 && (node.matches?.('.rtyg-more,#rtyg-schema-menu') || node.querySelector?.('.rtyg-more,#rtyg-schema-menu'))))) queue();
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
  window.addEventListener('rts40:state-changed', queue);
  window.addEventListener('storage', queue);
  document.addEventListener('click', event => { if (event.target.closest?.('.rtyg-nav [data-page="more"]')) queue(); });
})();

/* Three-step onboarding and permanent training plan management. */
(()=>{'use strict';
const KEY='rtyg.libraryReviewed.v1';
const style=document.createElement('style');style.textContent=`
#rtyg-plan-guide{position:fixed;inset:0;background:#0a2435a8;z-index:99999;display:grid;place-items:center;padding:14px;overflow:auto}
#rtyg-plan-guide[hidden]{display:none}#rtyg-plan-guide .guide-card{width:min(540px,100%);max-height:90vh;overflow:auto;background:#f5fbf8;color:#17364b;border-radius:18px;padding:22px;box-shadow:0 15px 55px #0004}
#rtyg-plan-guide h2{margin:0 0 8px;font-size:23px}#rtyg-plan-guide .guide-close{float:right;background:transparent;color:#17364b;border:0;font-size:25px;cursor:pointer}
#rtyg-plan-guide .guide-track{height:9px;background:#d9e7e7;border-radius:20px;overflow:hidden;margin:12px 0}#rtyg-plan-guide .guide-fill{height:100%;background:#0b9976}
#rtyg-plan-guide .guide-step{background:#fff;border:1px solid #d7e5e9;border-radius:12px;padding:14px;margin:10px 0;display:flex;align-items:center;gap:10px;flex-wrap:wrap}
#rtyg-plan-guide .guide-step strong{display:block}#rtyg-plan-guide .guide-step small{display:block;color:#506b7a}#rtyg-plan-guide .guide-text{flex:1;min-width:150px}
#rtyg-plan-guide .guide-step button{background:#087d62;color:white;border:0;border-radius:8px;padding:10px;cursor:pointer}#rtyg-plan-guide .guide-step{position:relative!important;display:grid!important;grid-template-columns:minmax(0,1fr) 24px!important;align-items:center!important;gap:9px!important;cursor:pointer!important}#rtyg-plan-guide .guide-step .guide-text{grid-column:1;min-width:0!important}#rtyg-plan-guide .guide-step .guide-status{grid-column:2;margin:0!important;justify-self:center;pointer-events:none}#rtyg-plan-guide .guide-step>button{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;padding:0!important;margin:0!important;opacity:0!important;z-index:2!important}#rtyg-plan-guide .guide-step:focus-within{outline:2px solid #087d62;outline-offset:2px}#rtyg-plan-guide .guide-step:has(button:disabled){cursor:not-allowed}#rtyg-plan-guide button:disabled{opacity:.5;cursor:not-allowed}#rtyg-plan-guide .guide-status{font-size:21px;font-weight:800;align-self:center;margin-left:7px}#rtyg-plan-guide .guide-note{font-size:13px;color:#466577}#rtyg-plan-guide .guide-confirm{display:none!important}
`;document.head.append(style);
function profileReady(){const p=window.RTS40ProfilePlan?.profile?.()||{};return !!(p.goalType&&p.startDate&&Number(p.weeks)>0&&localStorage.getItem('rtyg.profileConfigured.v1')==='true')}
function hasPlan(){const s=window.RTS40State?.get?.();return !!(s?.trainingPlan?.generatedAt||localStorage.getItem('rtyg.frozenPlan.v1'))}
function reviewed(){return !!(window.RTS40State?.get?.()?.preferences?.[KEY]==='true'||localStorage.getItem(KEY)==='true'||hasPlan())}
function configNeedsPlan(){if(!hasPlan())return false;const state=window.RTS40State?.get?.()||{};const changed=Date.parse(state.preferences?.['rtyg.configChangedAt.v1']||localStorage.getItem('rtyg.configChangedAt.v1')||'')||0;const generated=Date.parse(state.trainingPlan?.generatedAt||'')||0;return changed>generated;}
function open(){document.querySelector('#rtyg-plan-guide')?.remove();const modal=document.createElement('section');modal.id='rtyg-plan-guide';modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');modal.setAttribute('aria-label','Mijn trainingsplan beheren');
const card=document.createElement('div');card.className='guide-card';const close=document.createElement('button');close.type='button';close.className='guide-close';close.textContent='×';close.setAttribute('aria-label','Sluiten');close.onclick=()=>modal.remove();card.append(close);
const title=document.createElement('h2');title.textContent='📅 Mijn trainingsplan';card.append(title);
const desc=document.createElement('p');desc.textContent=hasPlan()?'Je kunt je doel, beschikbare tijd en trainingen aanpassen. Je huidige schema blijft bestaan totdat je bewust een nieuw schema maakt.':'Drie eenvoudige stappen om jouw persoonlijke schema te maken.';card.append(desc);
const progress=document.createElement('p');progress.setAttribute('aria-live','polite');const track=document.createElement('div');track.className='guide-track';const fill=document.createElement('div');fill.className='guide-fill';track.append(fill);card.append(progress,track);
function step(label,help,action){const row=document.createElement('div');row.className='guide-step';const text=document.createElement('div');text.className='guide-text';const heading=document.createElement('strong');heading.textContent=label;const sub=document.createElement('small');sub.textContent=help;text.append(heading,sub);const button=document.createElement('button');button.type='button';button.textContent=action;row.append(text,button);card.append(row);return {row,button,heading}}
const one=step('1. Mijn profiel','Je doel, huidige niveau en beschikbare trainingsdagen.','Profiel aanpassen');const two=step('2. Mijn configuratie','Kies per trainingstype welke oefeningen je wilt doen.','Configuratie bekijken');card.querySelectorAll('.guide-confirm').forEach(el=>el.remove());const three=step('3. Mijn trainingsschema','Maak je schema of vernieuw je toekomstige planning.','Schema maken');const note=document.createElement('p');note.className='guide-note';note.setAttribute('role','status');card.append(note);
function update(){const statuses=[profileReady(),reviewed(),hasPlan()&&!configNeedsPlan()];const n=statuses.filter(Boolean).length;progress.textContent=n+' van 3 onderdelen gereed';fill.style.width=(n/3*100)+'%';[one,two,three].forEach((step,i)=>{let indicator=step.row.querySelector('.guide-status');if(!indicator){indicator=document.createElement('span');indicator.className='guide-status';indicator.setAttribute('aria-label','Status');step.row.append(indicator)}indicator.textContent=statuses[i]?'✓':'✕';indicator.style.color=statuses[i]?'#078665':'#bc4141';indicator.title=statuses[i]?'Gereed':'Nog niet gereed'});three.button.disabled=!profileReady()||(!reviewed()&&!hasPlan());three.button.textContent=hasPlan()?'Schema vernieuwen':'Schema maken';note.textContent=configNeedsPlan()?'Je configuratie is gewijzigd. Vernieuw je trainingsschema om de wijzigingen toe te passen. Je bestaande schema blijft tot die tijd behouden.':''}
one.button.onclick=()=>{modal.remove();window.RTS40OpenProfile?.()};two.button.onclick=()=>{const b=document.querySelector('#rtyg-legacy-plan-actions [data-action="config"]');modal.remove();if(b)b.click();else window.RTYGMenuFeedback?.('Trainingsbibliotheek niet beschikbaar.')};
three.button.onclick=()=>{modal.remove();const b=document.querySelector('#rtyg-schema-menu');if(b)b.click();else window.RTS40OpenProfile?.()};modal.append(card);document.body.append(modal);modal.addEventListener('click',e=>{if(e.target===modal)modal.remove()});close.focus();update()}
document.addEventListener('click',e=>{if(e.target.closest?.('#rtyg-manage-plan')){e.preventDefault();open()}});
window.RTYGOpenPlanGuide=open;
})();

/* Mandatory onboarding gate: installed after the existing plan guide. */
(() => {
 'use strict';
 const css=document.createElement('style');
 css.textContent='#rtyg-first-plan{position:fixed;inset:0;z-index:99990;background:#edf5f8;display:grid;place-items:center;padding:20px;overflow:auto}#rtyg-first-plan[hidden]{display:none!important}#rtyg-first-plan .welcome-card{background:white;border:1px solid #d5e5ed;border-radius:20px;padding:clamp(22px,5vw,38px);width:min(520px,100%);box-sizing:border-box;color:#17364b;box-shadow:0 15px 40px #1234}#rtyg-first-plan h1{font-size:clamp(25px,5vw,34px);margin:12px 0}#rtyg-first-plan p{line-height:1.6;color:#4d6879}#rtyg-first-plan ol{line-height:2;padding-left:22px}#rtyg-first-plan button{border:0;background:#087d62;color:white;border-radius:10px;padding:14px 18px;width:100%;font-weight:700;font-size:16px;cursor:pointer}#rtyg-first-plan button:focus-visible{outline:3px solid #2461b8;outline-offset:3px}#rtyg-first-plan .welcome-logout{background:transparent;color:#17435c;border:1px solid #a8c3ce;margin-top:12px}#rtyg-first-plan .welcome-error{color:#9b3030;font-size:13px}';
 document.head.append(css);
 let sessionUser=null,sessionChecked=false;
 function hasPlan(){
   const state=window.RTS40State?.get?.();
   if(state?.trainingPlan?.generatedAt)return true;
   try{return !!JSON.parse(localStorage.getItem('rtyg.frozenPlan.v1')||'null')?.generatedAt}catch{return false}
 }
 function overlay(){
   let el=document.getElementById('rtyg-first-plan');if(el)return el;
   el=document.createElement('section');el.id='rtyg-first-plan';el.setAttribute('aria-label','Begin met je trainingsplan');
   el.innerHTML='<div class="welcome-card"><strong style="color:#008d70">WELKOM BIJ ROADTOYOURGOAL</strong><h1>Maak eerst jouw trainingsplan</h1><p>Stel je doel, trainingsdagen en favoriete oefeningen in. Daarna kun je de app gebruiken.</p><ol><li>Stel je profiel in</li><li>Kies je trainingen</li><li>Genereer je schema</li></ol><button type="button" class="welcome-start">Maak mijn trainingsplan</button><button type="button" class="welcome-logout">Uitloggen / ander account</button><p>Je kunt tussendoor stoppen en later verdergaan.</p><p class="welcome-error" role="alert" hidden></p></div>';
   el.querySelector('.welcome-start').addEventListener('click',()=>window.RTYGOpenPlanGuide?.());
   el.querySelector('.welcome-logout').addEventListener('click',async()=>{const b=el.querySelector('.welcome-logout'),msg=el.querySelector('.welcome-error');b.disabled=true;msg.hidden=true;try{const logout=document.getElementById('sbLogout');if(!logout)throw new Error('Uitlogknop niet beschikbaar.');logout.click();await new Promise(r=>setTimeout(r,1400));if(window.roadToSub40Supabase?.client){const {data}=await window.roadToSub40Supabase.client.auth.getSession();if(data?.session){msg.textContent='Uitloggen is niet voltooid. Controleer de melding in de app.';msg.hidden=false;}}}catch(e){msg.textContent=e.message;msg.hidden=false}finally{b.disabled=false}});
   document.body.append(el);return el;
 }
 function update(){
   if(!sessionChecked||window.RTYGPlanHydration!=='ready')return;
   const old=document.getElementById('rtyg-first-plan');
   if(!sessionUser||hasPlan()){old?.remove();return}
   const el=overlay();
   el.hidden=!!document.querySelector('#rtyg-plan-guide,#pgModal,#rtyg-personal-library,#rtygGenerating');
   el.querySelector('button').textContent=window.RTS40ProfilePlan?.profile?.()?.startDate?'Verder met mijn trainingsplan':'Maak mijn trainingsplan';
 }
 async function check(){
   try{const {data,error}=await window.roadToSub40Supabase.client.auth.getSession();if(error)throw error;sessionUser=data?.session?.user?.id||null;sessionChecked=true;update()}
   catch(e){console.warn('Onboarding sessiecontrole mislukt',e)}
 }
 window.addEventListener('rtyg:sync-ready',check);
 window.addEventListener('rts40:state-changed',update);
 window.addEventListener('rtyg:menu-settings-changed',update);
 setInterval(update,500);
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',check);else check();
})();

/* Return from configuration to the three-step plan, not the welcome gate. */
(()=>{'use strict';
 document.addEventListener('click',event=>{
   const button=event.target.closest?.('#rtyg-personal-library button');
   if(!button||button.textContent.trim()!=='Sluiten')return;
   // The configuration's own handler closes its overlay first.
   setTimeout(()=>{
     if(document.getElementById('rtyg-personal-library'))return;
     if(typeof window.RTYGOpenPlanGuide==='function')window.RTYGOpenPlanGuide();
   },0);
 });
})();
