(()=>{
 window.RTYGPlanHydration='loading';
 const ROW='main-v2',ACTIVE='rts40.activeUser',STATE='rts40.appState.v1',BACKUP='rtyg.userState.v32.';let timer,started=false,ready=false,last='';
 const protectedKey=k=>k.startsWith('sb-')||k===ACTIVE||k.startsWith(BACKUP);
 function clearLocal(){for(let i=localStorage.length-1;i>=0;i--){const k=localStorage.key(i);if(k&&!protectedKey(k))localStorage.removeItem(k)}}
 async function session(){const {data,error}=await roadToSub40Supabase.client.auth.getSession();if(error)throw error;return data.session}
 const isResultKey=k=>/^(act-|rtyg\.skip\.|result-|test-|tempo-feedback-)/.test(k);
 const isPrefKey=k=>/^(extra-activity-\d{4}-\d{2}-\d{2}$|run-alt-|replan-|progress-weight-|rtyg\.tempo)/.test(k)||k==='rtyg.showTestsForAllGoals.v1'||k==='rtyg.adventures.v1'||k==='rtyg.frozenPlan.v1'||k==='rtyg.profileConfigured.v1';
 function collectState(){const state=RTS40State.get(),results={...(state.results||{})},preferences={...(state.preferences||{})};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(!k)continue;if(isResultKey(k))results[k]=localStorage.getItem(k);else if(isPrefKey(k))preferences[k]=localStorage.getItem(k)}return {...state,results,preferences}}
 function snapshot(){return JSON.stringify(collectState())}

 function saveUserBackup(uid){if(!uid)return false;localStorage.setItem(BACKUP+uid,JSON.stringify({savedAt:new Date().toISOString(),state:collectState()}));return true}
 function restoreUserBackup(uid){if(!uid)return false;try{const b=JSON.parse(localStorage.getItem(BACKUP+uid)||'null');if(!b?.state)return false;RTS40State.importState(b.state);return true}catch{return false}}
 async function upload(force=false){if(!ready&&!force)return false;const x=await session();if(!x)return false;saveUserBackup(x.user.id);const state=collectState();if(!state?.profile?.startDate)return false;const {error}=await roadToSub40Supabase.client.from('app_state').upsert({user_id:x.user.id,state_key:ROW,state,updated_at:state.updatedAt||new Date().toISOString()},{onConflict:'user_id,state_key'});if(error)throw error;last=snapshot();saveUserBackup(x.user.id);return true}
 async function start(){
  if(started)return;
  const x=await session();if(!x){window.RTYGPlanHydration='ready';window.dispatchEvent(new Event('rtyg:sync-ready'));return;}
  started=true;
  const uid=x.user.id,previous=localStorage.getItem(ACTIVE);
  const switched=!!previous&&previous!==uid;
  // Never let one user's browser state become another user's cloud state.
  if(switched){clearLocal();sessionStorage.removeItem('rtyg.cloudReloaded')}
  localStorage.setItem(ACTIVE,uid);
  let local=RTS40State.get();
  if(!local?.profile?.startDate&&restoreUserBackup(uid))local=RTS40State.get();
  const {data,error}=await roadToSub40Supabase.client.from('app_state').select('state,updated_at').eq('user_id',uid).eq('state_key',ROW).maybeSingle();
  if(error){started=false;throw error}
  let imported=false;
  if(data?.state){
   const cloud=data.state;
   const cloudTime=Date.parse(cloud.updatedAt||data.updated_at||0)||0;
   const localTime=Date.parse(local.updatedAt||0)||0;
   // Cloud wins on account switch or when local data are older. Never upload on login over a newer cloud record.
   if(switched||!local?.profile?.startDate||cloudTime>=localTime){
    const unsyncedExtras={};
    if(!switched){for(let i=0;i<localStorage.length;i++){const key=localStorage.key(i);if(/^extra-activity-\d{4}-\d{2}-\d{2}$/.test(key) && !(key in (cloud.preferences||{})))unsyncedExtras[key]=localStorage.getItem(key)}}
    clearLocal();localStorage.setItem(ACTIVE,uid);
    RTS40State.importState(cloud);
    if(!switched&&Object.keys(unsyncedExtras).length){const preferences={...(RTS40State.get().preferences||{}),...unsyncedExtras};RTS40State.update('preferences',preferences);for(const [key,value] of Object.entries(unsyncedExtras))localStorage.setItem(key,value)}
    saveUserBackup(uid);imported=true;
   }
  }
  ready=true;last=snapshot();window.RTYGPlanHydration='ready';window.dispatchEvent(new Event('rtyg:sync-ready'));
  if(!data?.state&&local?.profile?.startDate)await upload();
  if(imported&&!sessionStorage.getItem('rtyg.cloudReloaded')){
   sessionStorage.setItem('rtyg.cloudReloaded','true');location.reload();return;
  }
  setInterval(()=>{const n=snapshot();if(n!==last){clearTimeout(timer);timer=setTimeout(()=>upload().catch(console.error),500)}},1000);
 }

 async function resetPersonalProgress(){
  const x=await session();if(!x?.user?.id)throw Error('Log eerst in.');
  if(!confirm('RESET ALLE DATA: Alle XP, trainingen, extra activiteiten, kilometers, Adventures, meetmomenten, kracht- en voedingsregistraties worden permanent verwijderd. Je account en profiel blijven behouden. Doorgaan?'))throw Error('Geannuleerd');
  if(prompt('Typ RESET om alle persoonlijke voortgang definitief te verwijderen:')!=='RESET')throw Error('Bevestiging ontbreekt');
  const uid=x.user.id,db=roadToSub40Supabase.client;
  // Stop the periodic uploader while the reset is in progress.
  ready=false;clearTimeout(timer);
  const current=RTS40State.get();
  if(!current?.profile?.startDate){ready=true;throw Error('Profiel kon niet worden vastgesteld.');}
  const clean={schemaVersion:current.schemaVersion,profile:current.profile,results:{},preferences:{},trainingPlan:{},updatedAt:new Date().toISOString()};
  try{
   // Explicitly delete each user-scoped log, failing closed on any database error.
   for(const table of ['nutrition_logs','training_logs','strength_logs','measurements']){
    const {error}=await db.from(table).delete().eq('user_id',uid);
    if(error)throw new Error(table+': '+error.message);
   }
   // Cloud state is written last, preventing a partial reset from appearing complete.
   const {error}=await db.from('app_state').upsert({user_id:uid,state_key:ROW,state:clean,updated_at:clean.updatedAt},{onConflict:'user_id,state_key'});
   if(error)throw new Error('app_state: '+error.message);
   // Remove old user backups and all personal browser caches, but keep authentication.
   clearLocal();localStorage.removeItem(BACKUP+uid);
   for(let i=localStorage.length-1;i>=0;i--){const k=localStorage.key(i);if(k&&k.startsWith(BACKUP))localStorage.removeItem(k)}
   RTS40State.importState(clean);
   last=snapshot();saveUserBackup(uid);ready=true;
   return true;
  }catch(e){
   // Do not automatically upload stale local data after a failed reset.
   ready=false;
   throw new Error('Reset niet volledig afgerond. Er kunnen al gegevens verwijderd zijn. Herlaad niet en neem eerst een back-up: '+e.message);
  }
 }
 window.RTS40Sync={resetPersonalProgress,saveUserBackup,restoreUserBackup,clearLocalAppData:clearLocal,completeOnboarding:async()=>{ready=true;return upload(true)},uploadNow:()=>upload(true),flushBeforeSignOut:async()=>{
  ready=true;
  const x=await session();if(!x)return true;
  const state=collectState();
  // A brand-new account with no training profile has nothing to synchronize yet.
  // Never upload this empty profile over any existing cloud record.
  if(!state?.profile?.startDate){
    const results=state?.results||{};
    const hasActivity=Object.entries(results).some(([key,value])=>/^(act-|rtyg\.skip\.|result-|test-|tempo-feedback-)/.test(key)&&value!==null&&value!==false&&value!=='false'&&value!=='null'&&value!=='');
    if(hasActivity)throw new Error('Er zijn lokale activiteiten zonder volledig profiel. Uitloggen is gestopt om gegevensverlies te voorkomen.');
    saveUserBackup(x.user.id);
    return true;
  }
  saveUserBackup(x.user.id);
  const ok=await upload(true);
  if(!ok)throw new Error('Profiel en schema konden niet worden opgeslagen. Uitloggen is gestopt om gegevensverlies te voorkomen.');
  return true;
 }};
 window.addEventListener('load',()=>setTimeout(()=>start().catch(error=>{console.error(error);window.RTYGPlanHydration='error';window.dispatchEvent(new CustomEvent('rtyg:sync-error',{detail:error?.message||'Onbekende fout'}));}),300));
})();

(()=>{'use strict';
const isExtraKey=k=>/^extra-activity-\d{4}-\d{2}-\d{2}$/.test(k);
const read=k=>{try{const v=JSON.parse(localStorage.getItem(k)||'[]');return Array.isArray(v)?v:[]}catch{return []}};
const safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function store(key,items){
 localStorage.setItem(key,JSON.stringify(items));
 if(window.RTS40State){const state=RTS40State.get();RTS40State.update('preferences',{...(state.preferences||{}),[key]:JSON.stringify(items)})}
 window.dispatchEvent(new Event('rtyg:plan-updated'));
 return window.RTS40Sync?.uploadNow?.()||Promise.resolve(false);
}
const originalAdd=window.addExtraFromLibrary;
if(typeof originalAdd==='function')window.addExtraFromLibrary=async function(w,d){
 const type=document.querySelector('#extraLibraryType')?.value;
 if(type!=='kracht')return originalAdd(w,d);
 const key=extraDayKey(w,d),existing=read(key);
 const pool=extraLibraryItems('kracht').filter(x=>x.kind==='exercise'||x.kind==='video');
 const requested=Number(window.RTYGExerciseSettings?.count?.('kracht',3));
 const count=Number.isInteger(requested)?Math.max(1,Math.min(30,requested)):3;
 if(!pool.length){alert('Geen goedgekeurde krachtoefeningen beschikbaar.');return}
 // Stable deterministic selection, unique by name, saved as one workout with multiple exercises.
 const unique=pool.filter((x,i)=>pool.findIndex(y=>y.name===x.name)===i);
 let seed=((Number(w)*73856093)^(Number(d)*19349663)^(existing.length*83492791))>>>0;
 const shuffled=unique.slice();for(let i=shuffled.length-1;i>0;i--){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const j=seed%(i+1);[shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]]}
 const chosen=shuffled.slice(0,Math.min(count,shuffled.length));
 const exercises=chosen.map(x=>({name:x.name,note:x.note||'',kind:x.kind,videoId:x.id||null,videoUrl:x.youtube_url||''}));
 existing.push({name:'Kracht',note:exercises.map(x=>x.name).join(' · '),libraryType:'kracht',libraryKind:'exercise-group',exercises,completed:false});
 const button=document.querySelector('#weekly-extra-library button');if(button)button.disabled=true;
 try{await store(key,existing)}catch(error){console.error('Extra training synchroniseren mislukt',error);window.RTYGMenuFeedback?.('Training lokaal bewaard; synchronisatie mislukt. Controleer de verbinding.')}finally{if(button)button.disabled=false}
 renderTraining();
};
const originalRender=window.renderExtraTrainingCard;
if(typeof originalRender==='function')window.renderExtraTrainingCard=function(w,d,i,x){
 const base=originalRender(w,d,i,x);
 if(!Array.isArray(x.exercises)||!x.exercises.length)return base;
 const summary=x.exercises.map((ex,n)=>`<li><strong>${n+1}. ${safe(ex.name)}</strong>${ex.note?`<small> ${safe(ex.note)}</small>`:''}</li>`).join('');
 // Avoid duplicating the list in the saved note, while retaining original checkbox/removal behavior.
 return base.replace(/<\/section>\s*$/,`<ol class="rtyg-extra-exercises">${summary}</ol></section>`);
};
// Keep the saved extra workout visible when reopening the day. The add controls stay collapsible.
const host=document.getElementById('trainingDays');
function reveal(){if(!host)return;const detail=host.querySelector('.extraCard.rtyg-new-training');if(!detail)return;const week=Number(document.querySelector('.weekSelect')?.value),day=[...host.querySelectorAll('.weekDay')].findIndex(x=>x.classList.contains('active'));if(day<0||!Number.isFinite(week))return;try{if(read(extraDayKey(week,day)).length)detail.open=true}catch{}}
if(host){let pending=false;new MutationObserver(()=>{if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;reveal()})}).observe(host,{childList:true});reveal()}
const style=document.createElement('style');style.textContent='.rtyg-extra-exercises{margin:10px 0 8px;padding-left:22px;color:#17364c;font-size:13px;line-height:1.6}.rtyg-extra-exercises li{margin:5px 0}.rtyg-extra-exercises small{display:block;color:#5e7788}';document.head.append(style);
})();
