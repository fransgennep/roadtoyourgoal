(()=>{
 const ROW='main-v2',ACTIVE='rts40.activeUser',STATE='rts40.appState.v1',BACKUP='rtyg.userState.v32.';let timer,started=false,ready=false,last='';
 const protectedKey=k=>k.startsWith('sb-')||k===ACTIVE||k.startsWith(BACKUP);
 function clearLocal(){for(let i=localStorage.length-1;i>=0;i--){const k=localStorage.key(i);if(k&&!protectedKey(k))localStorage.removeItem(k)}}
 async function session(){const {data,error}=await roadToSub40Supabase.client.auth.getSession();if(error)throw error;return data.session}
 const isResultKey=k=>/^(act-|result-|test-|tempo-feedback-)/.test(k);
 const isPrefKey=k=>/^(run-alt-|replan-|progress-weight-|rtyg\.tempo)/.test(k)||k==='rtyg.showTestsForAllGoals.v1'||k==='rtyg.adventures.v1'||k==='rtyg.frozenPlan.v1'||k==='rtyg.profileConfigured.v1';
 function collectState(){const state=RTS40State.get(),results={...(state.results||{})},preferences={...(state.preferences||{})};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(!k)continue;if(isResultKey(k))results[k]=localStorage.getItem(k);else if(isPrefKey(k))preferences[k]=localStorage.getItem(k)}return {...state,results,preferences}}
 function snapshot(){return JSON.stringify(collectState())}

 function saveUserBackup(uid){if(!uid)return false;localStorage.setItem(BACKUP+uid,JSON.stringify({savedAt:new Date().toISOString(),state:collectState()}));return true}
 function restoreUserBackup(uid){if(!uid)return false;try{const b=JSON.parse(localStorage.getItem(BACKUP+uid)||'null');if(!b?.state)return false;RTS40State.importState(b.state);return true}catch{return false}}
 async function upload(force=false){if(!ready&&!force)return false;const x=await session();if(!x)return false;saveUserBackup(x.user.id);const state=collectState();if(!state?.profile?.startDate)return false;const {error}=await roadToSub40Supabase.client.from('app_state').upsert({user_id:x.user.id,state_key:ROW,state,updated_at:state.updatedAt||new Date().toISOString()},{onConflict:'user_id,state_key'});if(error)throw error;last=snapshot();saveUserBackup(x.user.id);return true}
 async function start(){
  if(started)return;
  const x=await session();if(!x)return;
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
    clearLocal();localStorage.setItem(ACTIVE,uid);
    RTS40State.importState(cloud);saveUserBackup(uid);imported=true;
   }
  }
  ready=true;last=snapshot();
  if(!data?.state&&local?.profile?.startDate)await upload();
  if(imported&&!sessionStorage.getItem('rtyg.cloudReloaded')){
   sessionStorage.setItem('rtyg.cloudReloaded','true');location.reload();return;
  }
  setInterval(()=>{const n=snapshot();if(n!==last){clearTimeout(timer);timer=setTimeout(()=>upload().catch(console.error),500)}},1000);
 }

 async function resetPersonalProgress(){
  if(!confirm('RESET ALLE DATA: XP, activiteiten, kilometers, meetmomenten en voedingsregistraties worden permanent verwijderd. Doorgaan?'))throw Error('Geannuleerd');
  if(prompt('Typ RESET om definitief te bevestigen:')!=='RESET')throw Error('Niet bevestigd');
  const x=await session();if(!x?.user?.id)throw Error('Niet ingelogd');
  const uid=x.user.id,db=roadToSub40Supabase.client;
  // Stop the background upload before touching persisted records.
  ready=false;clearTimeout(timer);
  const old=RTS40State.get();
  const clean={...old,results:{},preferences:{},trainingPlan:{},updatedAt:new Date().toISOString()};
  try{
   // Supabase row must be overwritten before local data are cleared.
   const {error:stateError}=await db.from('app_state').upsert({user_id:uid,state_key:ROW,state:clean,updated_at:clean.updatedAt},{onConflict:'user_id,state_key'});
   if(stateError)throw stateError;
   for(const table of ['nutrition_logs','training_logs','strength_logs','measurements']){
    const {error}=await db.from(table).delete().eq('user_id',uid);
    if(error)throw new Error(table+': '+error.message);
   }
   // Remove per-user backups and all personal caches, preserving authentication.
   clearLocal();localStorage.removeItem(BACKUP+uid);
   for(let i=localStorage.length-1;i>=0;i--){const key=localStorage.key(i);if(key&&key.startsWith('rtyg.userState.v32.'))localStorage.removeItem(key)}
   RTS40State.importState(clean);
   last=snapshot();ready=true;
   return true;
  }catch(e){ready=false;throw new Error('Reset niet volledig afgerond. Stop en controleer de gegevens voordat je verdergaat: '+e.message)}
 }
 window.RTS40Sync={resetPersonalProgress,saveUserBackup,restoreUserBackup,clearLocalAppData:clearLocal,completeOnboarding:async()=>{ready=true;return upload(true)},uploadNow:()=>upload(true),flushBeforeSignOut:async()=>{
  ready=true;
  const x=await session();if(!x)return true;
  const state=collectState();
  // A brand-new account with no training profile has nothing to synchronize yet.
  // Never upload this empty profile over any existing cloud record.
  if(!state?.profile?.startDate){
    const results=state?.results||{};
    const hasActivity=Object.entries(results).some(([key,value])=>/^(act-|result-|test-|tempo-feedback-)/.test(key)&&value!==null&&value!==false&&value!=='false'&&value!=='null'&&value!=='');
    if(hasActivity)throw new Error('Er zijn lokale activiteiten zonder volledig profiel. Uitloggen is gestopt om gegevensverlies te voorkomen.');
    saveUserBackup(x.user.id);
    return true;
  }
  saveUserBackup(x.user.id);
  const ok=await upload(true);
  if(!ok)throw new Error('Profiel en schema konden niet worden opgeslagen. Uitloggen is gestopt om gegevensverlies te voorkomen.');
  return true;
 }};
 window.addEventListener('load',()=>setTimeout(()=>start().catch(console.error),300));
})();
