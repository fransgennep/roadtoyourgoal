(()=>{'use strict';
const ADMINS=new Set(['fjwhteunissen@gmail.com','test@hotmail.com','test@gmail.com']), TABLE='exercise_videos';
let exerciseConfig={};let customExercises=[];let videoChoices={};const categories=Object.fromEntries(window.RTYGCategories.all().map(x=>[x.id,x.label]));
window.RTYGExerciseSettings={videoCount:(category)=>category==='thuisvideo'?Math.max(0,Number(exerciseConfig[category]?.video_count)||0):0,count:(category,fallback)=>{if(['interval','tempoloop','duurloop','wandelen','thuisvideo','fietsen'].includes(category))return 1;if(['kracht','plyometrisch'].includes(category)){const n=Number(exerciseConfig[category]?.suggestion_count);return Number.isInteger(n)&&n>=1&&n<=12?n:3;}const raw=exerciseConfig[category]?.suggestion_count;const n=Number(raw);return raw!==null&&raw!==undefined&&Number.isInteger(n)&&n>=0?n:fallback},allowed:(category,items)=>{const enabled=exerciseConfig[category]?.enabled;if(!Array.isArray(enabled))return items;return items.filter(x=>enabled.includes(x.name))},mode:()=>exerciseConfig.media_mode||'both'};
let rows=[], ready=false, isAdmin=false, dialog=null;
const goalTypes=['fitness','distance','time'], exerciseTypes=window.RTYGCategories.all().map(x=>x.id);let requirements={fitness:[],distance:[],time:[]};
window.RTYGRequirements={get:(type)=>requirements[type]||[],validate:(type,selected)=>{const missing=(requirements[type]||[]).filter(t=>t!=='rust'&&!(t==='kracht'&&selected.some(s=>s==='kracht'||s==='kracht_leg_core'||s==='kracht_chest_arm'))&&!selected.includes(t));return missing.length?'Verplichte trainingen ontbreken: '+missing.join(', '):''}};
const client=()=>window.roadToSub40Supabase?.client;
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function videoId(url){try{const u=new URL(url);const host=u.hostname.toLowerCase().replace(/^www\./,'');let id='';if(host==='youtu.be')id=u.pathname.slice(1).split('/')[0];else if(host==='youtube.com'||host==='m.youtube.com'||host==='youtube-nocookie.com'){id=u.pathname.startsWith('/shorts/')||u.pathname.startsWith('/embed/')?u.pathname.split('/')[2]:u.pathname==='/watch'?u.searchParams.get('v'):'';}return /^[\w-]{11}$/.test(id||'')?id:null}catch{return null}}
function button(text,action,cls=''){const b=document.createElement('button');b.type='button';b.textContent=text;b.className=cls;b.addEventListener('click',action);return b}
function adminChanged(){localStorage.setItem('rtyg.adminChangedAt',new Date().toISOString());alert('Opgeslagen. Deze wijziging wordt toegepast wanneer je een nieuw trainingsschema genereert. Je huidige schema blijft ongewijzigd.')}function close(){dialog?.remove();dialog=null}
function player(row){const id=videoId(row.youtube_url);if(!id)return;const shade=document.createElement('div');shade.className='rtyg-video-shade';const box=document.createElement('div');box.className='rtyg-video-player';const title=document.createElement('h3');title.textContent=row.title;box.append(title,button('✕ Sluiten',()=>shade.remove()));const frame=document.createElement('iframe');frame.src='https://www.youtube-nocookie.com/embed/'+id+'?autoplay=1';frame.title=row.title;frame.allow='accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; web-share';frame.allowFullscreen=true;frame.referrerPolicy='strict-origin-when-cross-origin';box.append(frame);shade.append(box);shade.addEventListener('click',e=>{if(e.target===shade)shade.remove()});document.body.append(shade)}
function videoEnabled(row){return row.active&&!!videoId(row.youtube_url)}
const PERSONAL_VIDEOS='rtyg.personalVideos.v1';const HIDDEN_VIDEOS='rtyg.hiddenVideos.v1';
function personalVideos(){const v=window.RTS40State?.get?.()?.preferences?.[PERSONAL_VIDEOS];return Array.isArray(v)?v.filter(x=>x&&videoId(x.youtube_url)):[]}
function videosFor(category){
 if(category!=='thuisvideo')return [];
 const enabled=exerciseConfig[category]?.enabled;
 // Fail closed: no personal selection loaded means no videos are eligible.
 // This prevents another account's/default library from entering a plan.
 if(!Array.isArray(enabled))return [];
 const allowed=new Set(enabled);
 const unique=new Map();
 for(const r of [...rows.filter(videoEnabled),...personalVideos()]){
   const id=videoId(r.youtube_url);
   if(id&&allowed.has('video:'+r.id)&&!unique.has(id))unique.set(id,r);
 }
 return [...unique.values()];
}

function renderExercises(category,w,d,count){const pool=videosFor(category);const n=Math.min(count,pool.length);if(!n)return '';return Array.from({length:n},(_,i)=>{const r=pool[((w-1)*3+d+i)%pool.length];return '<article class="exerciseGuide rtyg-video-exercise"><button type="button" class="rtyg-video-play" data-rtyg-video="'+escape(r.id)+'"><img class="rtyg-video-thumb" src="https://img.youtube.com/vi/'+videoId(r.youtube_url)+'/hqdefault.jpg" alt="Thumbnail '+escape(r.title)+'"><span>▶</span></button><div class="exerciseGuideBody"><h4>'+escape(r.title)+'</h4></div></article>'}).join('')}
function renderSection(){return ''}
async function loadCustomExercises(){const {data,error}=await client().from('custom_exercises').select('category,name,description,active').eq('user_id',await currentUserId());if(error){console.warn('Eigen oefeningen:',error.message);throw new Error('Eigen oefeningen ophalen mislukt: '+error.message)}customExercises=data||[];window.RTYGCustomExercises=customExercises.filter(x=>x.active).map(x=>({category:x.category,name:x.name,desc:x.description,how:x.description,focus:x.description,dose:'Eigen oefening',sets:'Zelf bepalen',type:'Eigen oefening',tips:[]}))}
let exerciseSettingsLoadError=null;
// Preferences are per authenticated account, not shared global exercise_settings.
async function currentUserId(){
 const {data,error}=await client().auth.getUser();
 if(error||!data?.user?.id)throw new Error('Log opnieuw in om je oefeningen te beheren.');
 return data.user.id;
}
async function loadExerciseConfig(){
 try{
  const uid=await currentUserId();
  const {data,error}=await client().from('user_exercise_preferences')
    .select('category,enabled,suggestion_count,video_count').eq('user_id',uid);
  if(error)throw error;
  const next={};
  for(const row of data||[]){next[row.category]={enabled:row.enabled,suggestion_count:row.suggestion_count,video_count:row.video_count}}
  exerciseConfig=next;exerciseSettingsLoadError=null;return true;
 }catch(error){
  exerciseSettingsLoadError=error.message;
  console.error('Persoonlijke oefeninginstellingen laden mislukt:',error);
  return false;
 }
}
let variantHydrationPromise=null;let hydratedUserId=null;
async function ensureActivityVariantsReady(){
 const activeId=await currentUserId();if(hydratedUserId!==activeId){variantHydrationPromise=null;hydratedUserId=activeId;exerciseConfig={};customExercises=[];}if(variantHydrationPromise)return variantHydrationPromise;
 variantHydrationPromise=(async()=>{
  const loaded=await loadExerciseConfig();
  if(!loaded)throw new Error(exerciseSettingsLoadError||'Persoonlijke instellingen konden niet worden geladen.');
  await loadCustomExercises();
  for(const category of ['wandelen','fietsen']){
   window.RTYGActivityVariants?.configure(category,customExercises,exerciseConfig[category]?.enabled);
  }
  return true;
 })();
 try{return await variantHydrationPromise}
 catch(error){variantHydrationPromise=null;throw error}
}
async function saveExerciseSelection(category,chosen,n){
 const uid=await currentUserId();
 const {error}=await client().from('user_exercise_preferences').upsert({
  user_id:uid,category,enabled:chosen,suggestion_count:n,video_count:0,updated_at:new Date().toISOString()
 },{onConflict:'user_id,category'});
 if(error)throw new Error('Opslaan mislukt: '+error.message);
 const {data, error:readError}=await client().from('user_exercise_preferences')
  .select('enabled,suggestion_count,video_count').eq('user_id',uid).eq('category',category).maybeSingle();
 if(readError)throw new Error('Controleren mislukt: '+readError.message);
 if(!data||!Array.isArray(data.enabled)||data.suggestion_count!==n||
    data.enabled.length!==chosen.length||!chosen.every(x=>data.enabled.includes(x))){
  throw new Error('De opgeslagen selectie wijkt af van je keuzes.');
 }
 return data;
}
function refreshViews(){if(typeof window.renderTraining==='function')window.renderTraining()}
async function load(){if(!client())return;const {data,error}=await client().from(TABLE).select('id,title,description,category,exercise_name,youtube_url,active').order('created_at',{ascending:true});if(error){console.warn('Videobibliotheek niet beschikbaar:',error.message);return}rows=data||[];ready=true;refreshViews();window.dispatchEvent(new Event('rtyg:videos-loaded'))}
function field(label,value='',type='text'){const wrap=document.createElement('label');wrap.className='rtyg-admin-field';wrap.textContent=label;const input=document.createElement('input');input.type=type;input.value=value??'';wrap.append(input);return [wrap,input]}
function edit(row){const editing=!!row;const form=document.createElement('form');form.className='rtyg-admin-form';const [titleL,title]=field('Titel',row?.title);title.required=true;const [urlL,url]=field('YouTube-link',row?.youtube_url,'url');url.required=true;const cat={value:'thuisvideo'};const activeL=document.createElement('label');activeL.className='rtyg-admin-checkbox';const active=document.createElement('input');active.type='checkbox';active.checked=row?.active!==false;activeL.append(active,document.createTextNode('Actief'));const status=document.createElement('p');status.setAttribute('role','status');form.append(titleL,urlL,activeL,status,button('Annuleren',()=>renderAdmin('variations','thuisvideo')));const submit=document.createElement('button');submit.type='submit';submit.textContent='Opslaan';form.append(submit);form.addEventListener('submit',async e=>{e.preventDefault();if(!videoId(url.value)){status.textContent='Gebruik een geldige YouTube-video-URL.';return}const payload={title:title.value.trim(),youtube_url:url.value.trim(),category:'thuisvideo',active:active.checked};if(!payload.title)return;submit.disabled=true;const query=editing?client().from(TABLE).update(payload).eq('id',row.id):client().from(TABLE).insert(payload);const {error}=await query;if(error){status.textContent='Opslaan mislukt: '+error.message+(error.code==='42501'||/row-level security/i.test(error.message)?' Controleer de admin INSERT-policy voor exercise_videos in Supabase.':'');submit.disabled=false;return}await load();adminChanged();renderAdmin('variations','thuisvideo')});dialog.querySelector('.rtyg-admin-body').replaceChildren(form)}
async function remove(row){if(!confirm('Video "'+row.title+'" verwijderen?'))return;const {error}=await client().from(TABLE).delete().eq('id',row.id);if(error){alert('Verwijderen mislukt: '+error.message);return}await load();adminChanged();renderAdmin()}
function renderAdmin(activeModule='variations',activeCategory='wandelen'){if(!isAdmin)return;if(!dialog){dialog=document.createElement('div');dialog.className='rtyg-admin-overlay';dialog.innerHTML='<section class="rtyg-admin-panel" role="dialog" aria-modal="true" aria-label="Trainingsbibliotheek beheren"><header><h2>⚙️ Trainingsbibliotheek beheren</h2></header><div class="rtyg-admin-body"></div></section>';dialog.querySelector('header').append(button('✕ Sluiten',close));document.body.append(dialog)}const body=dialog.querySelector('.rtyg-admin-body');body.replaceChildren();const nav=document.createElement('nav');nav.className='rtyg-admin-nav';[['variations','Oefeningen & variatie']].forEach(([id,title],i)=>{const b=button(title,()=>showAdminModule(id));b.dataset.module=id;if(i===0)b.classList.add('active');nav.append(b)});body.append(nav);const intro=document.createElement('p');intro.textContent='Alle video’s horen bij Video Training. Bestaande trainingsschema’s blijven ongewijzigd.';body.append(intro,button('＋ Video toevoegen',()=>edit(null)));const rules=document.createElement('section');const rulesTitle=document.createElement('h3');rulesTitle.textContent='Verplichte trainingen per doel';rules.append(rulesTitle);
const explanation=document.createElement('p');explanation.className='rtyg-requirements-intro';
explanation.textContent='Bepaal welke trainingstypen verplicht onderdeel zijn van een trainingsschema. Selecteer per trainingsdoel welke trainingen altijd moeten worden opgenomen. Niet-aangevinkte trainingen kunnen als variatie worden gebruikt. Je mag ook alles uitgevinkt laten: dan zijn er voor dat doel geen verplichte trainingstypen.';
rules.append(explanation);
const cards=document.createElement('div');cards.className='rtyg-requirements-grid';rules.append(cards);
for(const goal of goalTypes){const group=document.createElement('fieldset');const legend=document.createElement('legend');legend.textContent=({fitness:'Algemene fitheid',distance:'Afstandsdoel',time:'Afstand + tempodoel'})[goal];group.append(legend);for(const type of exerciseTypes){const label=document.createElement('label');label.className='rtyg-admin-checkbox';const check=document.createElement('input');check.type='checkbox';check.value=type;check.checked=(requirements[goal]||[]).includes(type);label.append(check,document.createTextNode(type));group.append(label)}const save=button('Regels opslaan',async()=>{const types=[...group.querySelectorAll('input:checked')].map(x=>x.value);save.disabled=true;const {error}=await client().from('goal_training_requirements').upsert({goal_type:goal,required_types:types,updated_at:new Date().toISOString()},{onConflict:'goal_type'});if(error){alert('Opslaan mislukt: '+error.message);save.disabled=false;return}requirements[goal]=types;save.disabled=false;status.textContent='✓ Opgeslagen';adminChanged()});const status=document.createElement('span');status.className='rtyg-requirements-status';status.setAttribute('role','status');
const originalSave=save.onclick;
group.append(save,status);cards.append(group)}const heading=document.createElement('h3');heading.textContent='Videobibliotheek';body.append(heading);for(const row of rows){const item=document.createElement('div');item.className='rtyg-admin-row';const label=document.createElement('span');label.textContent=row.title+' · Video Training'+(row.exercise_name?' · '+row.exercise_name:'')+(row.active?'':' · inactief');const thumb=document.createElement('img');thumb.className='rtyg-admin-video-thumb';thumb.src='https://img.youtube.com/vi/'+videoId(row.youtube_url)+'/mqdefault.jpg';thumb.alt='Thumbnail '+row.title;thumb.addEventListener('click',()=>player(row));item.append(thumb,label,button('Bewerken',()=>edit(row)),button('Verwijderen',()=>remove(row)));body.append(item)}if(!rows.length){const empty=document.createElement('p');empty.textContent=ready?'Nog geen video’s toegevoegd.':'Videogegevens niet geladen. Controleer of de Supabase-SQL is uitgevoerd.';body.append(empty)}body.append(rules);const exerciseSection=document.createElement('section');
 if(exerciseSettingsLoadError){const warning=document.createElement('p');warning.setAttribute('role','alert');warning.textContent='Oefeninginstellingen konden niet worden geladen: '+exerciseSettingsLoadError+'. Ververs de pagina voordat je wijzigingen maakt.';exerciseSection.append(warning)}
 const exHeading=document.createElement('h3');exHeading.textContent='Oefeningen in de variatie';exerciseSection.append(exHeading);const catalog=window.RTYGExerciseCatalog||{};for(const [category,label] of Object.entries(categories)){const items=category==='kracht'?[...(catalog['leg-core']||[]),...(catalog['chest-arm']||[]),...(catalog.core||[])]:catalog[category]||[];const fieldset=document.createElement('fieldset');fieldset.dataset.category=category;const legend=document.createElement('legend');legend.textContent=label+' ('+items.length+')';fieldset.append(legend);const enabled=exerciseConfig[category]?.enabled;if(category==='wandelen'||category==='fietsen')window.RTYGActivityVariants?.configure(category,customExercises,enabled);const youtubeCategory=category;const availableVideos=youtubeCategory==='thuisvideo'?rows.filter(r=>r.active&&videoId(r.youtube_url)):[];const activityVariants=window.RTYGActivityVariants?.variants(category)||[];const choices=[...items,...activityVariants,...(activityVariants.length?[]:customExercises.filter(x=>x.category===category&&x.active)),...availableVideos.map(r=>({name:r.title,kind:'video',key:'video:'+r.id}))];for(const item of choices){const {label:labelEl,checkbox}=window.RTYGExerciseRow({name:(item.kind==='video'?'▶ Video · ':'')+item.name,value:item.key||item.name,checked:!Array.isArray(enabled)?item.kind!=='video':enabled.includes(item.key||item.name)});
 const custom=customExercises.find(x=>x.active&&x.category===category&&x.name===item.name);
 if(custom){const del=button('🗑 Verwijderen',async()=>{
  if(!confirm('Eigen oefening "'+custom.name+'" definitief verwijderen?'))return;
  del.disabled=true;
  try{
   const {data,error}=await client().from('custom_exercises').delete().eq('user_id',await currentUserId()).eq('category',category).eq('name',custom.name).select('name');
   if(error)throw error;
   if(!data?.length)throw new Error('Geen oefening verwijderd. Controleer de rechten in Supabase.');
   await loadCustomExercises();
   const previous=exerciseConfig[category]?.enabled;
   if(Array.isArray(previous)){
    const enabled=previous.filter(name=>name!==custom.name);
    const {error:settingsError}=await client().from('user_exercise_preferences').update({enabled}).eq('user_id',await currentUserId()).eq('category',category);
    if(settingsError)throw settingsError;
    exerciseConfig[category]={...exerciseConfig[category],enabled};
   }
   window.RTYGActivityVariants?.configure(category,customExercises,exerciseConfig[category]?.enabled);
   renderAdmin('variations',category);
  }catch(e){console.error(e);alert('Verwijderen of bijwerken mislukt: '+e.message);del.disabled=false}
 });del.type='button';del.classList.add('rtyg-exercise-delete');del.addEventListener('click',e=>e.stopPropagation());const row=document.createElement('div');row.className='rtyg-exercise-row';labelEl.classList.add('rtyg-exercise-row-label');row.append(labelEl,del);fieldset.append(row)}
 if(!custom)fieldset.append(labelEl)}const countLabel=document.createElement('label');countLabel.className='rtyg-admin-field';countLabel.textContent='Aantal voorgestelde oefeningen per training';const count=document.createElement('input');count.type='number';count.min='0';count.max=String(choices.length);count.value=String(exerciseConfig[category]?.suggestion_count??1);
 count.max=String(Math.max(choices.length,Number(count.value)||1));
 countLabel.append(count);if(!['interval','tempoloop','duurloop','wandelen','thuisvideo','fietsen','kracht','plyometrisch'].includes(category))fieldset.append(countLabel);const fixedCounts={interval:1,tempoloop:1,duurloop:1,wandelen:1,thuisvideo:1,fietsen:1,kracht:3,plyometrisch:3};if(category in fixedCounts)count.value=String(fixedCounts[category]);const save=button('Configuratie opslaan',async()=>{const chosen=[...fieldset.querySelectorAll('input:checked')].map(x=>x.value);const n=Number(count.value);if(!Number.isInteger(n)||n<0){alert('Kies een aantal van 0 tot het aantal geselecteerde oefeningen. Bij geen selectie moet het aantal 0 zijn.');return}if(exerciseSettingsLoadError){alert('Instellingen zijn niet geladen. Ververs de pagina en probeer opnieuw.');return}save.disabled=true;
 try{
  const stored=await saveExerciseSelection(category,chosen,n);variantHydrationPromise=null;
    exerciseConfig[category]={enabled:[...stored.enabled],suggestion_count:stored.suggestion_count,video_count:stored.video_count};
  if(category==='wandelen'||category==='fietsen')window.RTYGActivityVariants?.configure(category,customExercises,stored.enabled);
  adminChanged();
 }catch(e){console.error('Oefeningselectie:',e);alert('De selectie is niet bevestigd: '+e.message)}finally{save.disabled=false}});const countLegend=fieldset.querySelector('legend');const base=legend?.textContent?.replace(/\s*\(\d+\)$/,'')||'';const updateLocalCount=()=>{if(countLegend)countLegend.textContent=base+' ('+[...fieldset.querySelectorAll('.rtyg-admin-checkbox input[type="checkbox"]')].filter(cb=>cb.checked).length+')'};fieldset.addEventListener('change',updateLocalCount);updateLocalCount();fieldset.append(save);if(category!=='thuisvideo'){
fieldset.append(button('＋ Oefening toevoegen',()=>{const form=document.createElement('form');form.className='rtyg-admin-form';const name=document.createElement('input');name.placeholder='Naam oefening';name.required=true;name.maxLength=160;const submit=document.createElement('button');submit.type='submit';submit.textContent='Toevoegen';form.append(name,submit);form.onsubmit=async e=>{e.preventDefault();const title=name.value.trim(),description='';if(!title)return;const {error}=await client().from('custom_exercises').insert({user_id:await currentUserId(),category,name:title,description});if(error){alert('Oefening niet opgeslagen: '+error.message);return}await loadCustomExercises();const enabled=[...new Set([...(exerciseConfig[category]?.enabled||items.map(x=>x.name)),title])];const {error:settingsError}=await client().from('user_exercise_preferences').upsert({user_id:await currentUserId(),category,enabled,suggestion_count:exerciseConfig[category]?.suggestion_count??1,video_count:0},{onConflict:'user_id,category'});if(settingsError){alert(settingsError.message);return}exerciseConfig[category]={...exerciseConfig[category],enabled};window.RTYGActivityVariants?.configure(category,customExercises,enabled);renderAdmin('variations',category)};fieldset.append(form)}));}
if(['interval','tempoloop','duurloop'].includes(category)){const host=document.createElement('div');host.className='rtyg-running-category';fieldset.append(host);window.RTYGRunningLibrary?.render(host,category==='tempoloop'?'tempo':category);mergeRunningVariation(fieldset,host)}exerciseSection.append(fieldset)}body.append(exerciseSection);const running=null;rules.dataset.adminModule='requirements';exerciseSection.dataset.adminModule='variations';if(running)running.dataset.adminModule='variations';const videoSection=document.createElement('section');videoSection.className='rtyg-admin-videos-section';videoSection.dataset.adminModule='videos';const addVideo=[...body.querySelectorAll('button')].find(x=>x.textContent.includes('Video toevoegen'));if(addVideo)videoSection.append(addVideo);if(intro)videoSection.append(intro);if(heading)videoSection.append(heading);[...body.querySelectorAll('.rtyg-admin-row')].forEach(x=>videoSection.append(x));// Video beheer staat uitsluitend in de Video Training categorie.
const homeVideos=exerciseSection.querySelector('fieldset[data-category="thuisvideo"]');
if(homeVideos){
 const videoAdd=[...videoSection.querySelectorAll('button')].find(b=>b.textContent.includes('Video toevoegen'));
 const videoHeading=videoSection.querySelector('h3');
 if(videoHeading)homeVideos.append(videoHeading);
 [...videoSection.querySelectorAll('.rtyg-admin-row')].forEach(row=>homeVideos.append(row));
 if(videoAdd)homeVideos.append(videoAdd);
}
// The old requirement and separate video modules are intentionally not attached.
buildVariationDashboard(exerciseSection,running);showAdminModule('variations');if(activeModule==='variations')selectVariation(activeCategory)}function mergeRunningVariation(fieldset,host){
 // Running workouts remain owned by RTYGRunningLibrary. Only their DOM is
 // presented inside the same category card as custom exercises.
 const group=host.querySelector('.rtyg-running-group');
 if(!group)return;
 fieldset.classList.add('rtyg-unified-running');
 const customSave=[...fieldset.children].find(el=>el.tagName==='BUTTON'&&el.textContent.includes('Oefeningen opslaan'));
 const customAdd=[...fieldset.children].find(el=>el.tagName==='BUTTON'&&el.textContent.includes('Oefening toevoegen'));
 const runningSave=[...group.children].find(el=>el.tagName==='BUTTON'&&el.textContent.includes('Settings opslaan'));
 const runningAdd=[...group.children].find(el=>el.tagName==='BUTTON'&&el.textContent.includes('Training toevoegen'));
 // Keep the original listeners, forms and Supabase storage paths intact.
 if(customSave&&runningSave){customSave.addEventListener('click',()=>{
   if(!runningSave.disabled)runningSave.click();
 });}
 if(customAdd&&runningAdd){customAdd.hidden=true;}
 host.classList.add('rtyg-unified-running-host');
 const legend=fieldset.querySelector('legend');
 const original=legend?.textContent?.replace(/\s*\(\d+\)$/, '')||'';
 const updateCount=()=>{if(!legend)return;const boxes=[...fieldset.querySelectorAll('.rtyg-running-entry input[type="checkbox"], .rtyg-admin-checkbox input[type="checkbox"]')];legend.textContent=original+' ('+boxes.filter(cb=>cb.checked).length+')'};
 fieldset.addEventListener('change',e=>{if(e.target.matches('input[type="checkbox"]'))updateCount()});
 queueMicrotask(updateCount);

 // Only use a direct child as insertion anchor. The running rows are
 // already descendants of host, and cannot be used as siblings of host.
 const first=[...fieldset.children].find(el=>el!==host && (el.matches('.rtyg-exercise-row, .rtyg-admin-checkbox')));
 if(first)fieldset.insertBefore(host,first);
 else {const anchor=[...fieldset.children].find(el=>el!==host && el.tagName!=='LEGEND');if(anchor)fieldset.insertBefore(host,anchor);}
}
function buildVariationDashboard(exerciseSection,running){const chooser=document.createElement('div');chooser.className='rtyg-variation-chooser';const targets=[...exerciseSection.children].filter(el=>el.tagName==='FIELDSET');targets.forEach(fs=>{fs.dataset.variation=fs.dataset.category||''});window.RTYGCategories.all().forEach(({id,label})=>{const b=button(label,()=>showVariation(id,chooser,targets));b.dataset.variationButton=id;chooser.append(b)});exerciseSection.prepend(chooser);showVariation(window.RTYGCategories.all()[0]?.id,chooser,targets)}function showVariation(id,chooser,targets){targets.forEach(x=>x.hidden=x.dataset.variation!==id);chooser.querySelectorAll('button').forEach(x=>x.classList.toggle('active',x.dataset.variationButton===id))}function selectVariation(id){const section=dialog?.querySelector('[data-admin-module="variations"]');if(!section)return;const chooser=section.querySelector('.rtyg-variation-chooser');const targets=[...section.querySelectorAll('fieldset[data-variation]')];if(chooser)showVariation(id,chooser,targets)}function showAdminModule(id){if(!dialog)return;dialog.querySelectorAll('.rtyg-admin-body > [data-admin-module]').forEach(x=>x.hidden=x.dataset.adminModule!==id);dialog.querySelectorAll('.rtyg-admin-nav button').forEach(x=>x.classList.toggle('active',x.dataset.module===id))}
async function openPersonalLibrary(){
 try{if(!client())throw Error('Niet ingelogd');await loadExerciseConfig();await loadCustomExercises();await load()}catch(e){alert('Bibliotheek laden mislukt: '+e.message);return}
 document.getElementById('rtyg-personal-library')?.remove();const overlay=document.createElement('div');overlay.id='rtyg-personal-library';overlay.style.cssText='position:fixed;inset:0;z-index:99998;background:#0a2435aa;display:grid;place-items:center;padding:12px';const panel=document.createElement('section');panel.style.cssText='background:#f6fbf8;color:#17364b;width:min(700px,100%);max-height:90vh;overflow:auto;border-radius:16px;padding:20px';const close=button('Sluiten',()=>overlay.remove());const title=document.createElement('h2');title.textContent='Mijn configuratie';const note=document.createElement('p');note.textContent='Kies per trainingstype jouw oefeningen. Voor kracht en plyometrisch bepaal je ook hoeveel oefeningen je per training ziet. Je keuzes worden opgeslagen voor jouw account.';const select=document.createElement('select');select.id='rtyg-training-type';select.setAttribute('aria-label','Kies een trainingstype');for(const c of window.RTYGCategories.all()){const opt=document.createElement('option');opt.value=c.id;opt.textContent=c.label;select.append(opt)}const picker=document.createElement('div');picker.className='rtyg-type-picker';const pickerLabel=document.createElement('label');pickerLabel.htmlFor='rtyg-training-type';pickerLabel.textContent='Kies je trainingstype';const pickerHelp=document.createElement('small');pickerHelp.textContent='Wissel hier tussen wandelen, hardlopen, kracht, plyometrisch en andere trainingen.';picker.append(pickerLabel,pickerHelp,select);const host=document.createElement('div');panel.append(close,title,note,picker,host);overlay.append(panel);document.body.append(overlay);overlay.addEventListener('click',e=>{if(e.target===overlay)overlay.remove()});
 async function draw(){host.replaceChildren();const category=select.value;if(['interval','tempoloop','duurloop'].includes(category)){window.RTYGRunningLibrary?.render(host,category==='tempoloop'?'tempo':category);return}
 const catalog=window.RTYGExerciseCatalog||{};const base=category==='kracht'?[...(catalog['leg-core']||[]),...(catalog['chest-arm']||[]),...(catalog.core||[])]:catalog[category]||[];const variants=window.RTYGActivityVariants?.variants(category)||[];const hidden=new Set(window.RTS40State?.get?.()?.preferences?.[HIDDEN_VIDEOS]||[]);const videos=category==='thuisvideo'?[...new Map([...personalVideos(),...rows.filter(r=>r.active&&videoId(r.youtube_url))].filter(r=>!hidden.has(videoId(r.youtube_url))).map(r=>[videoId(r.youtube_url),r])).values()].map(r=>({name:r.title,key:'video:'+r.id,description:r.description||'',videoId:videoId(r.youtube_url),personal:r.id?.startsWith('personal-')})):[];const all=[...new Map([...base,...variants,...customExercises.filter(x=>x.active&&x.category===category),...videos].map(x=>[x.key||x.name,x])).values()];const current=exerciseConfig[category]?.enabled;const boxes=[];
 for(const item of all){const row=document.createElement('label');row.className='rtyg-personal-exercise-row';const cb=document.createElement('input');cb.type='checkbox';cb.value=item.key||item.name;cb.checked=Array.isArray(current)?current.includes(cb.value):true;boxes.push(cb);const text=document.createElement('span');text.className='rtyg-exercise-text';const name=document.createElement('span');name.textContent=item.name;text.append(name);
 const plyo=category==='plyometrisch'?window.RTS40ActivityLibrary?.plyometric?.find(x=>x.name===item.name):null;const description=String(item.how||item.description||plyo?.how||item.focus||plyo?.focus||'').trim();
 if(description){const help=document.createElement('small');help.className='rtyg-exercise-help';help.textContent=description.length>125?description.slice(0,122)+'…':description;help.title=description;text.append(help)}
 row.append(cb,text);
  const personalCustom=customExercises.find(x=>x.active&&x.category===category&&x.name===item.name);
  const canRemove=!!personalCustom||!!item.personal||category==='thuisvideo'&&!!item.videoId;
  if(canRemove){const del=button('×',async event=>{event.preventDefault();event.stopPropagation();if(!confirm('Deze oefening alleen uit jouw configuratie verwijderen?'))return;del.disabled=true;try{
    if(personalCustom){const uid=await currentUserId();const {error}=await client().from('custom_exercises').delete().eq('user_id',uid).eq('category',category).eq('name',personalCustom.name);if(error)throw error;await loadCustomExercises();}
    if(item.videoId){const state=window.RTS40State?.get?.();if(!state)throw Error('Gebruikersgegevens niet beschikbaar');const preferences=state.preferences||{};window.RTS40State.update('preferences',{...preferences,[PERSONAL_VIDEOS]:personalVideos().filter(v=>videoId(v.youtube_url)!==item.videoId),[HIDDEN_VIDEOS]:[...new Set([...(preferences[HIDDEN_VIDEOS]||[]),item.videoId])]});await window.RTS40Sync?.uploadNow?.();}
    const selected=boxes.filter(x=>x.checked&&x!==cb).map(x=>x.value).filter(x=>x!==cb.value);const enabled=(exerciseConfig[category]?.enabled||selected).filter(x=>x!==cb.value);await saveExerciseSelection(category,enabled,category==='kracht'||category==='plyometrisch'?Number(exerciseConfig[category]?.suggestion_count)||3:1);exerciseConfig[category]={...exerciseConfig[category],enabled};await draw();
  }catch(error){alert('Verwijderen mislukt: '+error.message);del.disabled=false}},'rtyg-personal-delete');del.setAttribute('aria-label','Verwijder '+item.name+' voor mijn account');del.title='Alleen bij jou verwijderen';row.append(del);}
  host.append(row)}const configurable=['kracht','plyometrisch'].includes(category);
 const storedCount=Number(exerciseConfig[category]?.suggestion_count);
 const count=configurable&&Number.isInteger(storedCount)&&storedCount>=1&&storedCount<=12?storedCount:configurable?3:1;
 const info=document.createElement('div');info.className='rtyg-personal-count';
 const countLabel=document.createElement('label');countLabel.textContent='Aantal oefeningen per training';
 const countInput=document.createElement('input');countInput.type='number';countInput.min='1';countInput.max='12';countInput.step='1';countInput.value=String(count);countInput.style.cssText='display:block;width:92px;padding:8px;margin:8px 0 12px;border:1px solid #a8c3ce;border-radius:8px';
 if(configurable){countLabel.append(countInput);info.append(countLabel)}
 const chosenCount=()=>{if(!configurable)return 1;const n=Number(countInput.value);if(!Number.isInteger(n)||n<1||n>12)throw new Error('Kies een heel aantal van 1 tot en met 12 oefeningen.');return n};const status=document.createElement('p');status.setAttribute('role','status');const save=button('Configuratie opslaan',async()=>{save.disabled=true;try{const saved=await saveExerciseSelection(category,boxes.filter(x=>x.checked).map(x=>x.value),chosenCount());exerciseConfig[category]={...exerciseConfig[category],...saved};const changedAt=new Date().toISOString();localStorage.setItem('rtyg.configChangedAt.v1',changedAt);const currentState=window.RTS40State?.get?.();if(currentState)window.RTS40State.update('preferences',{...(currentState.preferences||{}),'rtyg.configChangedAt.v1':changedAt});status.textContent='✓ Opgeslagen · vernieuw je trainingsschema om de wijziging toe te passen';const state=window.RTS40State?.get?.();if(state){window.RTS40State.update('preferences',{...(state.preferences||{}),'rtyg.libraryReviewed.v1':'true'});window.RTS40Sync?.uploadNow?.().catch(console.error)}localStorage.setItem('rtyg.libraryReviewed.v1','true');refreshViews()}catch(e){status.textContent='Opslaan mislukt: '+e.message}finally{save.disabled=false}});host.append(info,status);
 if(category!=='thuisvideo'){const add=button('＋ Oefening toevoegen',()=>{host.querySelector('form')?.remove();const form=document.createElement('form');const name=document.createElement('input');name.placeholder='Naam';name.required=true;name.maxLength=160;const desc=document.createElement('input');desc.placeholder='Omschrijving';const submit=document.createElement('button');submit.type='submit';submit.textContent='Toevoegen';form.append(name,desc,submit);form.onsubmit=async e=>{e.preventDefault();submit.disabled=true;try{const uid=await currentUserId();const title=name.value.trim();if(!title)throw Error('Naam ontbreekt');const {error}=await client().from('custom_exercises').insert({user_id:uid,category,name:title,description:desc.value.trim()});if(error)throw error;await loadCustomExercises();const selected=[...new Set([...boxes.filter(x=>x.checked).map(x=>x.value),title])];const selectedCount=chosenCount();await saveExerciseSelection(category,selected,selectedCount);exerciseConfig[category]={enabled:selected,suggestion_count:selectedCount};await draw()}catch(err){status.textContent=err.message;submit.disabled=false}};host.append(form)});host.append(add)}
 host.append(save);
 if(category==='thuisvideo'){
   const add=button('＋ YouTube-video toevoegen',()=>{
     host.querySelector('.rtyg-video-add-form')?.remove();
     const form=document.createElement('form');form.className='rtyg-video-add-form';
     const name=document.createElement('input');name.required=true;name.maxLength=160;name.placeholder='Naam van de training';
     const desc=document.createElement('input');desc.maxLength=300;desc.placeholder='Korte uitleg (optioneel)';
     const url=document.createElement('input');url.type='url';url.required=true;url.placeholder='YouTube-URL';
     const submit=document.createElement('button');submit.type='submit';submit.textContent='Video opslaan';
     form.append(name,desc,url,submit);host.append(form);
     form.addEventListener('submit',async e=>{e.preventDefault();const id=videoId(url.value.trim());if(!id){status.textContent='Vul een geldige YouTube-link in.';return}
       submit.disabled=true;try{await currentUserId();const state=window.RTS40State?.get?.();if(!state)throw Error('Gebruikersopslag niet beschikbaar');
       const video={id:'personal-'+id,title:name.value.trim(),description:desc.value.trim(),youtube_url:url.value.trim(),active:true};
       const previous=personalVideos();const next=[...previous.filter(v=>v.id!==video.id),video];
       window.RTS40State.update('preferences',{...(state.preferences||{}),[PERSONAL_VIDEOS]:next,[HIDDEN_VIDEOS]:(state.preferences?.[HIDDEN_VIDEOS]||[]).filter(x=>x!==id)});
       const enabled=[...new Set([...(exerciseConfig.thuisvideo?.enabled||[...rows.filter(videoEnabled),...previous].map(v=>'video:'+v.id)),'video:'+video.id])];
       await saveExerciseSelection('thuisvideo',enabled,1);exerciseConfig.thuisvideo={...exerciseConfig.thuisvideo,enabled};
       await window.RTS40Sync?.uploadNow?.();await draw();
     }catch(err){status.textContent='Video niet opgeslagen: '+err.message;submit.disabled=false}});
   });host.append(add);
 }
 }
 select.onchange=draw;await draw();close.focus();
}
const personalLibraryStyle=document.createElement('style');personalLibraryStyle.textContent=`
#rtyg-personal-library .rtyg-type-picker{border:1px solid #b4d7ce;border-radius:12px;background:#eaf7f2;padding:12px;margin:10px 0 14px}
#rtyg-personal-library .rtyg-type-picker label{display:block;font-weight:800;font-size:15px;margin-bottom:3px}
#rtyg-personal-library .rtyg-type-picker small{display:block;color:#426b65;font-size:12px;margin-bottom:8px}
#rtyg-personal-library .rtyg-type-picker select{display:block;width:100%;max-width:100%;border:2px solid #16846e;border-radius:9px;padding:10px;background:white;font-size:15px;font-weight:650;cursor:pointer}
#rtyg-personal-library .rtyg-personal-exercise-row{display:flex!important;align-items:center!important;gap:9px!important;min-height:32px!important;padding:5px 4px!important;border-bottom:1px solid #dce8e8!important;box-sizing:border-box!important;cursor:pointer!important;margin:0!important;line-height:1.25!important}
#rtyg-personal-library .rtyg-personal-exercise-row input[type=checkbox]{flex:0 0 auto!important;margin:0!important;width:17px!important;height:17px!important}
#rtyg-personal-library .rtyg-exercise-text{display:flex;flex-wrap:wrap;gap:3px 9px;align-items:baseline;min-width:0;font-size:13px}
#rtyg-personal-library .rtyg-exercise-help{color:#637a85;font-size:11px;line-height:1.3}
#rtyg-personal-library .rtyg-running-row-inline{min-height:32px!important;padding:5px 4px!important;margin:0!important;line-height:1.3!important}
#rtyg-personal-library .rtyg-running-group{border:0!important;padding:0!important;margin:0!important;min-width:0!important;display:flex!important;flex-direction:column!important}
#rtyg-personal-library .rtyg-running-group>legend{font-weight:700!important;margin:8px 0!important}
#rtyg-personal-library .rtyg-running-group>button{margin-top:9px!important}
#rtyg-personal-library .rtyg-running-group>button:first-of-type{order:10!important}
#rtyg-personal-library .rtyg-running-group>div{order:1}
#rtyg-personal-library .rtyg-running-group>p{order:2}
#rtyg-personal-library .rtyg-running-group>button{order:3}
#rtyg-personal-library .rtyg-running-group>form{order:4}
#rtyg-personal-library .rtyg-running-row-inline label{margin:0!important;padding:0!important}
#rtyg-personal-library select{max-width:100%!important}
`;document.head.append(personalLibraryStyle);
window.RTYGOpenPersonalLibrary=openPersonalLibrary;

async function init(){const b=document.getElementById('adminBtn');if(!b)return;try{const {data}=await client().auth.getUser();isAdmin=ADMINS.has(data?.user?.email?.trim().toLowerCase());b.hidden=!isAdmin;if(isAdmin){b.style.setProperty('display','block','important');b.addEventListener('click',async()=>{try{const loaded=await loadExerciseConfig();if(!loaded)throw Error(exerciseSettingsLoadError||'Instellingen niet geladen');await loadCustomExercises();for(const category of ['wandelen','fietsen'])window.RTYGActivityVariants?.configure(category,customExercises,exerciseConfig[category]?.enabled);renderAdmin()}catch(e){console.error(e);alert('Oefeningen konden niet volledig worden geladen: '+e.message)}})}}catch(e){console.warn(e)}await Promise.all([load(),loadRequirements(),ensureActivityVariantsReady()]);window.dispatchEvent(new Event('rtyg:videos-loaded'))}
document.addEventListener('click',e=>{const b=e.target.closest('[data-rtyg-video]');if(!b)return;const row=[...rows,...personalVideos()].find(r=>String(r.id)===b.dataset.rtygVideo&&r.active);if(row)player(row)});
window.addEventListener('rtyg:sync-ready',async()=>{try{await ensureActivityVariantsReady();await load()}catch(e){console.warn('Video selectie na sync:',e)}});
window.RTYGActivityPreferences={ensureReady:ensureActivityVariantsReady};
window.RTYGVideoLibrary={renderSection,renderExercises,selected:category=>videosFor(category),hasVideos:category=>videosFor(category).length>0,videoCount:category=>videosFor(category).length,load};window.addEventListener('load',init);
})();
