(()=>{'use strict';
const SETTINGS='rtyg.rewards.settings.v1';
const rtygMenuStyle=document.createElement('style');rtygMenuStyle.textContent='\nmain.app>header{display:flex!important;flex-direction:column!important;align-items:stretch!important;padding-right:0!important;gap:4px!important}\n#rtyg-user-menu{position:static!important;inset:auto!important;align-self:flex-end!important;order:-1!important;z-index:70!important;width:175px!important;max-width:100%!important}\n#rtyg-user-menu>button{width:100%!important}\n#rtyg-user-menu .rtyg-menu-list{position:static!important;inset:auto!important;min-width:0!important;width:100%!important;margin-top:6px!important;box-sizing:border-box!important;box-shadow:none!important}\n#rtyg-user-menu .rtyg-menu-list[hidden]{display:none!important}\n#rtyg-user-menu #adminBtn[hidden]{display:none!important}\n#rtyg-user-menu .rtyg-menu-list button:not([hidden]){position:static!important;display:block!important;width:100%!important;pointer-events:auto!important;cursor:pointer!important;margin:5px 0!important}\n';document.head.append(rtygMenuStyle);
const adminStyle=document.createElement('style');adminStyle.textContent='\n/* RoadToYourGoal 3.4 Admin navigation and rewards */\n#rtyg-admin-home{padding:22px 4px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}\n#rtyg-admin-home[hidden]{display:none}\n.rtyg-admin-nav[hidden]{display:none!important}\n#rtyg-admin-home h3,#rtyg-admin-home p{grid-column:1/-1;margin:0 0 6px}\n.rtyg-admin-home-card{min-height:85px;border:1px solid #39516b;border-radius:14px;background:#203956;color:#fff;font-weight:750;cursor:pointer;padding:15px}\n.rtyg-admin-home-card:hover{background:#146b61}\n.rtyg-admin-back{background:#243d5a;color:white;border:0;border-radius:10px;padding:10px 15px;margin:10px 0;cursor:pointer}\n.rtyg-admin-back[hidden]{display:none}\n.rtyg-reward-nav{background:#243d5a;color:#fff;border:0;border-radius:10px;padding:10px 12px;font-weight:750;cursor:pointer}\n#rtyg-reward-admin{color:#f4f7fc;padding:8px 0 20px}\n#rtyg-reward-admin[hidden]{display:none!important}\n.rtyg-reward-card{border:1px solid #41536b;border-radius:16px;padding:20px;margin:18px 0;background:#142035;display:block}\n.rtyg-reward-card h4{font-size:1.15rem;margin:0 0 8px}.rtyg-reward-card p{color:#cbd5e1;margin:0 0 18px}\n.rtyg-reward-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px 20px}\n.rtyg-reward-grid label{display:flex;justify-content:space-between;align-items:center;gap:10px;min-width:0}\n.rtyg-reward-grid input{width:90px;max-width:45%;padding:10px;border-radius:10px}\n.rtyg-level-headings,.rtyg-level-row{display:grid;grid-template-columns:70px minmax(0,1fr) 125px;gap:12px;align-items:center;margin:9px 0}\n.rtyg-level-row input{width:100%;min-width:0;box-sizing:border-box;padding:10px;border-radius:9px}\n.rtyg-reward-card button[type=submit]{background:#13b981;color:#062c28;border:0;border-radius:10px;padding:12px 16px;font-weight:800;margin-top:18px;cursor:pointer}\n@media(max-width:600px){#rtyg-admin-home,.rtyg-reward-grid{grid-template-columns:1fr}.rtyg-level-headings,.rtyg-level-row{grid-template-columns:45px minmax(0,1fr) 90px;gap:6px}}\n';document.head.append(adminStyle);

const defaults={points:{wandelen:20,fietsen:25,kracht:30,plyometrisch:30,duurloop:30,interval:35,tempoloop:35,extra:15},weekBonus:50,nutrition:{snacksNo:2,snacksYes:-3,alcoholNo:2,alcoholYes:-3},levels:[{name:'Beginner',xp:0,icon:'🌱'},{name:'Starter',xp:100,icon:'👟'},{name:'Doorzetter',xp:250,icon:'🔥'},{name:'Volhouder',xp:500,icon:'💪'},{name:'Energiebundel',xp:850,icon:'⚡'},{name:'Uitblinker',xp:1300,icon:'🏅'},{name:'Grenzenverlegger',xp:1900,icon:'🚀'},{name:'Elite',xp:2700,icon:'💎'},{name:'Kampioen',xp:3700,icon:'🦁'},{name:'Goal Master',xp:5000,icon:'👑'}]};
const copy=x=>JSON.parse(JSON.stringify(x));
function config(){try{const saved=JSON.parse(localStorage.getItem(SETTINGS)||'null');if(saved&&saved.points&&Array.isArray(saved.levels)&&saved.levels.length)return saved}catch{}return copy(defaults)}
function saveConfig(value){localStorage.setItem(SETTINGS,JSON.stringify(value));draw()}
const get=k=>{try{return JSON.parse(localStorage.getItem(k)||'null')}catch{return null}};
const safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function schedule(){return window.RTS40ProfilePlan?.schedule?.()||[]}
function categoryFor(w,d){
 const planned=window.RTS40ProfilePlan?.plan?.(w)?.[d]||[];
 const text=planned.map(String).join(' ').toLowerCase();
 const scheduled=schedule()[d]?.[0];
 if(!planned.length||!text.trim()||/^(rust|geen activiteit)/i.test(text))return null;
 if(scheduled&&scheduled!=='rust'&&scheduled!=='anders')return scheduled;
 if(/interval|\d+\s*[×x]\s*\d+\s*(m|km|min)/i.test(text))return 'interval';
 if(/tempo/i.test(text))return 'tempoloop';
 if(/duurloop|\d+\s*km/i.test(text))return 'duurloop';
 if(/kracht/i.test(text))return 'kracht';
 if(/plyometr/i.test(text))return 'plyometrisch';
 if(/fiets/i.test(text))return 'fietsen';
 if(/wandel/i.test(text))return 'wandelen';
 return scheduled||null;
}
function isCompleted(w,d){
 if(get(`act-${w}-${d}-0`)===true)return true;
 // Interval and tempo may be finalized through the result form rather than a checkbox.
 const result=get(`tempo-feedback-${w}-${d}`);
 return result?.saved===true&&!!result.rating;
}
  // User-scoped cloud nutrition cache. Never use another user's localStorage food-* values.
  let nutritionUser=null,nutritionRows=new Map(),nutritionLoaded=false,nutritionPromise=null;
  const dateKey=date=>`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
  function nutritionDate(w,d){
   const p=window.RTS40ProfilePlan?.profile?.()||{};
   const raw=p.startDate||localStorage.getItem('startDate')?.replace(/^"|"$/g,'');
   if(!raw)throw new Error('Stel eerst een startdatum in je profiel in.');
   const date=new Date(raw+'T12:00:00');if(Number.isNaN(+date))throw new Error('Ongeldige startdatum.');
   date.setDate(date.getDate()-((date.getDay()+6)%7)+(w-1)*7+d);return dateKey(date);
  }
  async function nutritionSession(){
   const client=window.roadToSub40Supabase?.client;
   if(!client)throw new Error('Supabase is niet beschikbaar.');
   const {data,error}=await client.auth.getUser();
   if(error||!data?.user)throw new Error('Log in om voedingsregistraties te laden.');
   if(nutritionUser!==data.user.id){nutritionUser=data.user.id;nutritionRows.clear();nutritionLoaded=false;nutritionPromise=null;}
   return {client,userId:data.user.id};
  }
  async function loadNutrition(){
   const {client,userId}=await nutritionSession();
   if(nutritionLoaded)return;
   if(nutritionPromise)return nutritionPromise;
   nutritionPromise=(async()=>{
    const {data,error}=await client.from('nutrition_logs').select('log_date,snacks_choice,alcohol_choice,notes').eq('user_id',userId).order('log_date');
    if(error)throw error;
    // A page refresh always reconstructs XP from persisted rows, not prior XP totals.
    nutritionRows=new Map((data||[]).map(row=>[row.log_date,{snacks:row.snacks_choice,alcoholChoice:row.alcohol_choice,note:row.notes||''}]));
    nutritionLoaded=true;draw();
   })().finally(()=>{nutritionPromise=null});
   return nutritionPromise;
  }
  function nutritionEntry(w,d){if(!nutritionLoaded)return null;try{return nutritionRows.get(nutritionDate(w,d))||null}catch{return null}}
  window.roadToSub40Supabase?.client?.auth?.onAuthStateChange?.((event,session)=>{
   const uid=session?.user?.id||null;
   if(uid!==nutritionUser){nutritionUser=uid;nutritionRows.clear();nutritionLoaded=false;nutritionPromise=null;draw();}
   if(uid&&event==='SIGNED_IN')setTimeout(()=>loadNutrition().catch(console.error),0);
  });
  function nutritionReady(){return nutritionLoaded}
  async function saveNutrition(w,d,entry){
   await loadNutrition();const {client,userId}=await nutritionSession();
   const date=nutritionDate(w,d);
   const {error}=await client.from('nutrition_logs').upsert({user_id:userId,log_date:date,snacks_choice:entry.snacks,alcohol_choice:entry.alcoholChoice,notes:entry.note},{onConflict:'user_id,log_date'});
   if(error)throw error;
   nutritionRows.set(date,{...entry});
  }
function tally(){const cfg=config(),p=window.RTS40ProfilePlan?.profile?.()||{},weeks=Math.max(1,Math.min(104,Number(p.weeks)||12));let xp=0,done=0,total=0,completedWeeks=0;
 for(let w=1;w<=weeks;w++){let weekTotal=0,weekDone=0;
  for(let d=0;d<7;d++){
   const cat=categoryFor(w,d);if(!cat)continue;
   weekTotal++;total++;
   if(isCompleted(w,d)){
    weekDone++;done++;
    xp+=Math.max(0,Number(cfg.points[cat])||0);
   }
  }
  if(weekTotal&&weekDone===weekTotal){completedWeeks++;xp+=Math.max(0,Number(cfg.weekBonus)||0)}
 }
 // Extra activities are independent of planned-workout completion and week bonuses.
 // Use the adventure completion record for distance activities, or the explicit
 // completion flag for activities without a distance field. No cumulative XP writes.
 const adventureEntries=window.RTYGAdventures?.state?.()?.entries||{};
 for(let w=1;w<=weeks;w++){
  const extras=get(`weekly-extra-${w}`);
  if(!Array.isArray(extras))continue;
  extras.forEach((item,i)=>{
   if(!item||typeof item!=='object')return;
   const category=String(item.libraryType||item.category||item.name||'').trim().toLowerCase();
   const normalized=category==='intervaltraining'?'interval':category;
   const isDistance=window.RTYGAdventures?.state?.()?.enabled!==false && window.RTYGAdventures?.accepts?.(normalized)===true;
   const finished=isDistance?!!adventureEntries[`extra-${w}-${i}`]:item.completed===true;
   if(!finished)return;
   const value=Number(cfg.points[normalized]??cfg.points.extra??0);
   if(Number.isFinite(value))xp+=Math.max(0,value);
  });
 }
 // Nutrition is optional. Only explicitly answered questions affect XP.
 for(let w=1;w<=weeks;w++)for(let d=0;d<7;d++){
  const v=nutritionEntry(w,d);if(!v)continue;
  for(const [answer,pos,neg] of [[v.snacks,'snacksNo','snacksYes'],[v.alcoholChoice,'alcoholNo','alcoholYes']]){if(answer==='no')xp+=Number(cfg.nutrition?.[pos]??defaults.nutrition[pos]);else if(answer==='yes')xp+=Number(cfg.nutrition?.[neg]??defaults.nutrition[neg]);}
 }
 return {xp:Math.max(0,xp),done,total,completedWeeks};}
function currentLevel(xp){const levels=[...config().levels].sort((a,b)=>a.xp-b.xp);let i=0;levels.forEach((l,j)=>{if(xp>=l.xp)i=j});return {levels,i,level:levels[i],next:levels[i+1]};}
let previous=null;
function celebration(points,levelUp){if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;const box=document.createElement('div');box.className='rtyg-celebrate';box.setAttribute('role','status');box.innerHTML=`<div class="rtyg-celebrate-card"><div class="rtyg-sparkles">🎉 ✨ 🎊</div><h2>${levelUp?'🏆 LEVEL UP!':'Geweldig gedaan!'}</h2><p>Activiteit afgerond</p><strong>+${points} XP</strong>${levelUp?`<p>Nieuw level: ${safe(levelUp.icon)} ${safe(levelUp.name)}</p>`:''}<button type="button">Verder</button></div>`;box.querySelector('button').onclick=()=>box.remove();document.body.append(box);setTimeout(()=>box.remove(),4300)}
function draw(){const host=document.getElementById('rtyg-rewards');if(!host)return;if(!nutritionLoaded){host.textContent='XP en dagregistraties laden…';return;}const t=tally(),lev=currentLevel(t.xp),max=lev.next?.xp??t.xp,percent=lev.next?Math.max(0,Math.min(100,Math.round((t.xp-lev.level.xp)/(max-lev.level.xp)*100))):100;
 host.innerHTML=`<div class="rtyg-rewards-summary"><div><small>MIJN VOORTGANG</small><h2>${safe(lev.level.icon)} Level ${lev.i+1}: ${safe(lev.level.name)}</h2><p>${t.done} van ${t.total} activiteiten afgerond</p></div><div class="rtyg-xp"><strong>⭐ ${t.xp} XP</strong><small>${lev.next?'Nog '+(lev.next.xp-t.xp)+' XP tot '+safe(lev.next.name):'Hoogste level bereikt!'}</small></div></div><div class="rtyg-xpbar"><span style="width:${percent}%"></span></div><button id="rtyg-levels-toggle" type="button">🏆 Bekijk alle levels</button><div id="rtyg-level-roadmap" hidden>${lev.levels.map((l,i)=>`<div class="rtyg-level ${i===lev.i?'current':''}"><span>${safe(l.icon)} Level ${i+1}: ${safe(l.name)}</span><span>${i<lev.i?'✓ Behaald':i===lev.i?'⭐ Huidig':'🔒 '+l.xp+' XP'}</span></div>`).join('')}</div>`;
 host.querySelector('#rtyg-levels-toggle').onclick=()=>{const el=host.querySelector('#rtyg-level-roadmap');el.hidden=!el.hidden};
 if(previous!==null&&t.done>previous.done){const old=currentLevel(previous.xp);celebration(t.xp-previous.xp,lev.i>old.i?lev.level:null)}previous=t;
}
function addAdmin(){
 const admin=document.getElementById('adminBtn');
 if(!admin||admin.hidden)return;
 const body=document.querySelector('.rtyg-admin-body');
 const nav=body?.querySelector('.rtyg-admin-nav');
 if(!body||!nav)return;const heading=body.closest('.rtyg-admin-panel')?.querySelector('header h2');if(heading)heading.textContent='⚙️ Configuratie';
 // Rebuild only the rewards UI. All existing Admin modules and their handlers remain intact.
 body.querySelector('#rtyg-reward-admin')?.remove();
 const panel=document.createElement('section');panel.id='rtyg-reward-admin';
 panel.dataset.adminModule='rewards';panel.hidden=true;
 panel.innerHTML='<h3>⭐ Beloningen</h3><p>Beheer de XP per activiteit en de levels afzonderlijk.</p>';
 const cfg=config();
 const points=document.createElement('form');points.className='rtyg-reward-card';
 points.innerHTML='<h4>⭐ XP per activiteit</h4><p>Hoeveel punten verdient een gebruiker bij afronden?</p>';
 const pointGrid=document.createElement('div');pointGrid.className='rtyg-reward-grid';
 Object.entries(cfg.points).forEach(([key,value])=>{
   const label=document.createElement('label');label.textContent=window.RTYGCategories?.label(key)||key;
   const input=document.createElement('input');input.type='number';input.min='0';input.max='1000';input.value=value;input.dataset.point=key;
   label.append(input);pointGrid.append(label);
 });
 const bonus=document.createElement('label');bonus.textContent='Bonus volledige week';
 const bonusInput=document.createElement('input');bonusInput.type='number';bonusInput.min='0';bonusInput.value=cfg.weekBonus;bonus.append(bonusInput);pointGrid.append(bonus);
 points.append(pointGrid);
 const pointsSave=document.createElement('button');pointsSave.type='submit';pointsSave.textContent='XP-instellingen opslaan';points.append(pointsSave);
 points.onsubmit=e=>{e.preventDefault();const next=config();points.querySelectorAll('[data-point]').forEach(input=>next.points[input.dataset.point]=Math.max(0,Number(input.value)||0));next.weekBonus=Math.max(0,Number(bonusInput.value)||0);saveConfig(next);alert('XP-instellingen opgeslagen in deze browser.')};
 const levels=document.createElement('form');levels.className='rtyg-reward-card';
 levels.innerHTML='<h4>🏆 Levels beheren</h4><p>Stel namen en benodigde totale XP in. De grenzen moeten oplopen.</p>';
 const headings=document.createElement('div');headings.className='rtyg-level-headings';headings.innerHTML='<b>Level</b><b>Naam</b><b>XP vanaf</b>';levels.append(headings);
 cfg.levels.forEach((level,i)=>{
   const row=document.createElement('div');row.className='rtyg-level-row';
   const number=document.createElement('span');number.textContent=String(i+1);
   const name=document.createElement('input');name.value=level.name;name.maxLength=60;name.dataset.levelName=i;name.setAttribute('aria-label','Naam level '+(i+1));
   const xp=document.createElement('input');xp.type='number';xp.min='0';xp.value=level.xp;xp.dataset.levelXp=i;xp.setAttribute('aria-label','XP vanaf level '+(i+1));
   if(i===0){xp.readOnly=true;xp.title='Level 1 begint altijd bij 0 XP'}
   row.append(number,name,xp);levels.append(row);
 });
 const levelsSave=document.createElement('button');levelsSave.type='submit';levelsSave.textContent='Levels opslaan';levels.append(levelsSave);
 levels.onsubmit=e=>{e.preventDefault();const next=config();levels.querySelectorAll('[data-level-name]').forEach(input=>next.levels[+input.dataset.levelName].name=input.value.trim()||'Level');levels.querySelectorAll('[data-level-xp]').forEach(input=>next.levels[+input.dataset.levelXp].xp=Math.max(0,Number(input.value)||0));if(next.levels[0].xp!==0||next.levels.some((level,i)=>i>0&&level.xp<=next.levels[i-1].xp)){alert('XP-grenzen moeten bij 0 beginnen en strikt oplopen.');return}saveConfig(next);alert('Levels opgeslagen in deze browser.')};
 panel.append(points,levels);body.append(panel);
 // One landing page; opening Admin does not select a module.
 const landing=document.createElement('section');landing.id='rtyg-admin-home';
 landing.innerHTML='<p>Kies welk onderdeel je wilt beheren.</p>';
 const rewardButton=document.createElement('button');rewardButton.type='button';rewardButton.textContent='⭐ Beloningen';rewardButton.dataset.module='rewards';rewardButton.className='rtyg-reward-nav';nav.append(rewardButton);
 const modules=[...body.querySelectorAll('[data-admin-module]')].filter(el=>el!==nav);
 function show(id){landing.hidden=!!id;nav.hidden=true;nav.style.display='none';modules.forEach(el=>el.hidden=el.dataset.adminModule!==id);nav.querySelectorAll('button').forEach(btn=>btn.classList.toggle('active',!!id&&btn.dataset.module===id));}
 // Preserve the original handlers: let the existing buttons render their modules, then update visibility.
 nav.querySelectorAll('button').forEach(button=>button.addEventListener('click',()=>show(button.dataset.module),{capture:false}));
 const back=document.createElement('button');back.type='button';back.className='rtyg-admin-back';back.textContent='‹ Terug naar Configuratie';back.onclick=()=>show(null);body.prepend(back);
 landing.append(...[...nav.querySelectorAll('button')].map(button=>{
   const card=document.createElement('button');card.type='button';card.className='rtyg-admin-home-card';card.textContent=button.textContent;card.onclick=()=>button.click();return card;
 }));
 // User-specific menu preference lives on the landing page, not in a hidden admin module.
 const settings=document.createElement('section');settings.id='rtyg-tests-config';
 settings.innerHTML='<h3>Menu-instellingen</h3><p>Meetmomenten zijn standaard zichtbaar bij Sneller worden. Voor andere doelen kun je ze hier inschakelen.</p><label><input type="checkbox" id="rtyg-show-tests"><span>Meetmomenten ook tonen bij andere trainingsdoelen</span></label><small id="rtyg-tests-status" role="status"></small>';
 const check=settings.querySelector('input');const key='rtyg.showTestsForAllGoals.v1';
 check.checked=localStorage.getItem(key)==='true';
 check.addEventListener('change',async()=>{
   localStorage.setItem(key,String(check.checked));
   window.dispatchEvent(new Event('rtyg:menu-settings-changed'));
   const status=settings.querySelector('#rtyg-tests-status');status.textContent='Instelling lokaal opgeslagen. Synchroniseren...';
   try{const saved=await window.RTS40Sync?.uploadNow?.();status.textContent=saved?'Opgeslagen en gesynchroniseerd.':'Lokaal opgeslagen; cloudopslag nog niet bevestigd.';}
   catch(e){status.textContent='Lokaal opgeslagen. Cloudopslag mislukt.';console.error(e)}
 });
 const adventure=document.createElement('section');adventure.id='rtyg-adventure-config';adventure.innerHTML='<h3>🗺️ RoadToYourGoal Adventures</h3><p>Deelname aan virtuele routes. Standaard ingeschakeld.</p><label><input type="checkbox" id="rtyg-adventure-setting"> Ik wil deelnemen aan virtuele routes</label>';
 const adventureCheck=adventure.querySelector('input');adventureCheck.checked=window.RTYGAdventures?.state()?.enabled!==false;
 adventureCheck.onchange=()=>window.RTYGAdventures?.setEnabled(adventureCheck.checked);
 const other=document.createElement('section');other.id='rtyg-other-settings';other.dataset.adminModule='other';other.append(settings,adventure);
 const nutrition=document.createElement('section');nutrition.id='rtyg-nutrition-config';nutrition.innerHTML='<h3>Nutrition XP</h3><p>Vul positieve en negatieve punten in. Bijvoorbeeld +2 voor niet gesnoept en -3 voor wel gesnoept.</p>';
 const fields=[['snacksNo','Niet gesnoept'],['snacksYes','Wel gesnoept'],['alcoholNo','Geen alcohol'],['alcoholYes','Wel alcohol']];
 fields.forEach(([key,label])=>{const row=document.createElement('label');row.className='rtyg-nutrition-points';row.textContent=label;const input=document.createElement('input');input.type='number';input.step='1';input.dataset.nutrition=key;input.value=config().nutrition?.[key]??defaults.nutrition[key];row.append(input);nutrition.append(row)});
 const saveNutrition=document.createElement('button');saveNutrition.type='button';saveNutrition.textContent='XP-instellingen opslaan';saveNutrition.onclick=()=>{const next=config();next.nutrition={...(next.nutrition||defaults.nutrition)};nutrition.querySelectorAll('[data-nutrition]').forEach(el=>next.nutrition[el.dataset.nutrition]=Number(el.value));saveConfig(next);window.RTS40Sync?.uploadNow?.().catch(console.error);alert('Nutrition XP opgeslagen')};nutrition.append(saveNutrition);other.append(nutrition);
 body.append(other);const otherBtn=document.createElement('button');otherBtn.className='rtyg-admin-home-card';otherBtn.type='button';otherBtn.textContent='⚙️ Overige instellingen';otherBtn.onclick=()=>show('other');landing.append(otherBtn);body.prepend(landing);
 modules.push(other);
 show(null);
 // Keep the back button visible only inside a module.
 const originalShow=show;show=id=>{originalShow(id);back.hidden=!id};show(null);
}
function menu(){
 const admin=document.getElementById('adminBtn'),profile=document.getElementById('profileBtn'),logout=document.getElementById('sbLogout');
 const header=document.querySelector('main.app header');
 if(!header||!profile||document.getElementById('rtyg-user-menu'))return;
 const wrapper=document.createElement('div');wrapper.id='rtyg-user-menu';
 const toggle=document.createElement('button');toggle.type='button';toggle.textContent='👤 Menu ▾';toggle.setAttribute('aria-expanded','false');
 const dropdown=document.createElement('div');dropdown.className='rtyg-menu-list';dropdown.hidden=true;
 [profile,admin,logout].forEach(b=>{if(!b)return;b.style.setProperty('position','static','important');b.style.setProperty('inset','auto','important');b.style.setProperty('z-index','auto','important');dropdown.append(b)});
 const close=()=>{dropdown.hidden=true;toggle.setAttribute('aria-expanded','false')};
 toggle.addEventListener('click',()=>{dropdown.hidden=!dropdown.hidden;toggle.setAttribute('aria-expanded',String(!dropdown.hidden))});
 dropdown.addEventListener('click',e=>{if(e.target.closest('button'))close()});
 wrapper.append(toggle,dropdown);header.append(wrapper);
 document.addEventListener('click',e=>{if(!wrapper.contains(e.target))close()});
}
function init(){const header=document.querySelector('#goalStats');if(header&&!document.getElementById('rtyg-rewards')){const div=document.createElement('section');div.id='rtyg-rewards';header.insertAdjacentElement('afterend',div)}menu();draw();loadNutrition().catch(err=>{console.error('Nutrition laden mislukt',err);const host=document.getElementById('rtyg-rewards');if(host)host.textContent='⚠ XP niet beschikbaar: voedingsregistraties konden niet worden geladen.'});const training=document.getElementById('trainingDays');if(training){new MutationObserver(()=>{const now=tally();if(previous&&now.done!==previous.done)draw()}).observe(training,{childList:true})}const admin=document.getElementById('adminBtn');admin?.addEventListener('click',()=>setTimeout(addAdmin,100));}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
function celebrateNutrition(delta,total){const el=document.createElement('div');el.className='rtyg-nutrition-xp-toast';el.setAttribute('role','status');el.textContent=`${delta>0?'⭐ +':''}${delta} XP · Je hebt nu ${total} XP`;document.body.append(el);setTimeout(()=>el.remove(),3800)}
window.RTYGRewards={tally,config,saveConfig,draw,celebrateNutrition,loadNutrition,saveNutrition,nutritionEntry,nutritionReady};

// 3.5.3: Return to the day overview after a newly generated plan.
// Does not touch the plan engine or stored workout data.
(function installPlanNavigationFix(){
  let generationRequested=false;
  let checkTimer=0;
  function todayButton(){return document.querySelector('.rtyg-nav [data-page="today"]')}
  function isProfileOpen(){
    return [...document.querySelectorAll('[role="dialog"],.pg-modal,.pg-overlay')]
      .some(el=>el.getClientRects().length>0 && !el.hidden);
  }
  function restoreDayOverview(){
    const button=todayButton();
    if(!button)return false;
    button.click();
    document.querySelector('.rtyg-detail-back')?.setAttribute('hidden','');
    return true;
  }
  document.addEventListener('click',event=>{
    const button=event.target.closest('button,input[type="submit"]');
    if(!button)return;
    const label=(button.textContent||button.value||'').trim();
    if(!/^(maak|genereer|nieuw|opslaan).*(schema|planning)|(schema|planning).*(maken|genereren|opslaan)/i.test(label))return;
    if(!button.closest('[role="dialog"],.pg-modal,.pg-overlay,#pgForm'))return;
    generationRequested=true;
    clearTimeout(checkTimer);
    let attempts=0;
    function check(){
      if(!generationRequested)return;
      if(!isProfileOpen() && document.querySelector('#trainingDays')?.children.length){
        generationRequested=false;
        restoreDayOverview();
        return;
      }
      if(++attempts<35)checkTimer=setTimeout(check,150);
      else generationRequested=false;
    }
    checkTimer=setTimeout(check,150);
  },true);
  // Recover from the exact inconsistent state in the screenshots without
  // forcing a redirect when a user intentionally opens training details.
  document.addEventListener('DOMContentLoaded',()=>{
    setTimeout(()=>{
      const nav=todayButton();
      const details=document.body.dataset.rtygPage==='detail';
      if(nav?.classList.contains('active')&&details)restoreDayOverview();
    },350);
  });
})();

})();