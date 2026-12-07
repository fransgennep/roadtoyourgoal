(()=>{'use strict';
 const client=()=>window.roadToSub40Supabase?.client;
 async function resetAll(){
  throw new Error('Volledige reset is nog niet veilig beschikbaar: synchronisatie moet eerst worden gepauzeerd. Er zijn geen gegevens verwijderd.');
  if(!window.confirm('RESET ALLE DATA: alle persoonlijke voortgang verwijderen? Dit kan niet ongedaan worden gemaakt.'))throw Error('Geannuleerd');
  if(window.prompt('Typ RESET om alle persoonlijke voortgang definitief te verwijderen:')!=='RESET')throw Error('Bevestiging ontbreekt');
  const db=client();if(!db)throw Error('Supabase is niet beschikbaar');
  const {data,error}=await db.auth.getUser();if(error||!data?.user)throw Error('Niet ingelogd');
  const uid=data.user.id;
  // Fail closed: every deletion must succeed before replacing the cloud snapshot.
  for(const table of ['nutrition_logs','training_logs','strength_logs','measurements']){
   const {error:del}=await db.from(table).delete().eq('user_id',uid);
   if(del)throw Error(`Verwijderen uit ${table} mislukt: ${del.message}`);
  }
  const current=window.RTS40State?.get();if(!current?.profile)throw Error('Profiel ontbreekt');
  const clean={...current,results:{},preferences:{},trainingPlan:null,updatedAt:new Date().toISOString()};
  const {error:save}=await db.from('app_state').upsert({user_id:uid,state_key:'main-v2',state:clean,updated_at:clean.updatedAt},{onConflict:'user_id,state_key'});
  if(save)throw Error('Cloudreset niet volledig: '+save.message);
  // Remove old backups and locally cached progress only after cloud succeeds.
  const preserve=['rtyg-profile-goal-v1','rtyg-profile-backup-v1','rtyg.profileConfigured.v1','raceTitle','pr10k','startDate'];
  for(let i=localStorage.length-1;i>=0;i--){const k=localStorage.key(i);if(k&&!(k.startsWith('sb-')||k==='rts40.activeUser'||preserve.includes(k)))localStorage.removeItem(k)}
  sessionStorage.removeItem('rtyg-profile-backup-v1');
  window.RTS40State.importState(clean);
  return true;
 }
 window.RTYGSchemaReset=resetAll;
 function add(){
  if(document.getElementById('rtyg-schema-menu'))return;
  const items=[...document.querySelectorAll('button,a,[role="menuitem"]')];
  const logout=items.find(e=>/^(uitloggen|log out)$/i.test(e.textContent.trim()));
  if(!logout)return;
  const item=document.createElement('button');item.id='rtyg-schema-menu';item.type='button';item.textContent='🔄 Schema genereren';item.className=logout.className;
  item.addEventListener('click',()=>{window.RTYGSchemaMenuMode=true;window.RTS40OpenProfile?.()});
  logout.before(item);
 }
 new MutationObserver(add).observe(document.documentElement,{childList:true,subtree:true});
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',add);else add();
})();
