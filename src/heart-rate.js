(()=>{'use strict';
const $=(root,selector)=>root.querySelector(selector);let settings=null,loadedFor=null;
function client(){return window.roadToSub40Supabase?.client}
async function current(){const c=client();if(!c)throw Error('Supabase niet beschikbaar');const {data:{user},error}=await c.auth.getUser();if(error||!user)throw Error('Log in om hartslaginstellingen op te slaan');return {c,user}}
const valid=(n,min,max)=>Number.isInteger(Number(n))&&Number(n)>=min&&Number(n)<=max;
async function load(){const {c}=await current();const {data,error}=await c.from('user_heart_rate_settings').select('max_hr,resting_hr').maybeSingle();if(error)throw Error(error.message);settings=data;return data}
async function save(max,rest){if(!valid(max,100,240))throw Error('Maximale hartslag moet tussen 100 en 240 bpm liggen');if(rest!==''&&!valid(rest,25,120))throw Error('Rusthartslag moet tussen 25 en 120 bpm liggen');if(rest!==''&&Number(rest)>=Number(max))throw Error('Rusthartslag moet lager zijn dan maximale hartslag');const {c,user}=await current();const {error}=await c.from('user_heart_rate_settings').upsert({user_id:user.id,max_hr:Number(max),resting_hr:rest===''?null:Number(rest)},{onConflict:'user_id'});if(error)throw Error(error.message);settings={max_hr:Number(max),resting_hr:rest===''?null:Number(rest)}}
function addProfile(){
 const modal=document.getElementById('pgModal');
 if(!modal||window.RTYGSchemaMenuMode){modal?.querySelector('#hr-profile-settings')?.remove();return}
 if(modal.querySelector('#hr-profile-settings'))return;
 const form=modal.querySelector('#pgForm');if(!form)return;
 const wrap=document.createElement('section');wrap.id='hr-profile-settings';wrap.className='pg-section-card';
 wrap.innerHTML='<h3>❤️ Hartslaginstellingen</h3><p class="hr-help">Gebruik je gemeten maximale hartslag.</p><div class="hr-fields"><label>Maximale hartslag (bpm)<input id="hr-max" type="number" min="100" max="240" placeholder="Bijv. 190"></label><label>Rusthartslag (optioneel)<input id="hr-rest" type="number" min="25" max="120" placeholder="Bijv. 50"></label></div><small id="hr-profile-status" role="status" aria-live="polite"></small>';
 // Keep this section inside the profile form, never as a fixed overlay.
 const actions=form.querySelector('.pg-actions')||form.querySelector('button[type="submit"]');
 if(actions)actions.before(wrap);else form.append(wrap);
 const max=wrap.querySelector('#hr-max'),rest=wrap.querySelector('#hr-rest'),status=wrap.querySelector('#hr-profile-status');
 let loaded=false,saving=false,lastSaved=null;
 const snapshot=()=>JSON.stringify([max.value.trim(),rest.value.trim()]);
 load().then(data=>{if(!wrap.isConnected)return;max.value=data?.max_hr??'';rest.value=data?.resting_hr??'';lastSaved=snapshot();loaded=true}).catch(e=>{loaded=true;status.textContent='Hartslaggegevens niet geladen: '+e.message});
 async function persist(){
  if(!loaded||saving||!wrap.isConnected||!max.value.trim())return;
  const currentValue=snapshot();if(currentValue===lastSaved)return;
  saving=true;status.textContent='Opslaan…';
  try{await save(max.value.trim(),rest.value.trim());lastSaved=currentValue;status.textContent='Opgeslagen';}
  catch(e){status.textContent='Niet opgeslagen: '+e.message}
  finally{saving=false}
 }
 // Save when leaving a field, as with the other profile fields. No extra save button.
 [max,rest].forEach(input=>{input.addEventListener('change',persist);input.addEventListener('blur',persist)});
}
function zone(hr,max){const percent=100*hr/max;return percent<50?0:percent<60?1:percent<70?2:percent<80?3:percent<90?4:5}
function compute(points,max){const good=(Array.isArray(points)?points:[]).filter(p=>Number.isFinite(Number(p.time))&&Number.isFinite(Number(p.hr))&&Number(p.hr)>30&&Number(p.hr)<240).sort((a,b)=>a.time-b.time);if(good.length<2)return null;const millis=Math.abs(Number(good[0].time))>1e11;const scale=millis?1000:1;const seconds=[0,0,0,0,0,0];let measured=0;for(let i=1;i<good.length;i++){const dt=(Number(good[i].time)-Number(good[i-1].time))/scale;if(dt<=0||dt>15)continue;seconds[zone(Number(good[i-1].hr),max)]+=dt;measured+=dt}if(measured<60)return null;const weighted=seconds.reduce((acc,sec,i)=>acc+sec*[0,1,2,3,4,5][i],0);const score=Math.round(weighted/60);return {seconds,measured,score}}
function mins(n){return Math.round(n/60)+' min'}
async function analyze(panel,id){if(!panel||!id)return;const out=$(panel,'[data-hr-analysis]');if(!out)return;out.textContent='Hartslaganalyse laden…';try{const {c}=await current();const cfg=settings??await load();if(!cfg?.max_hr){out.textContent='Stel eerst je maximale hartslag in via Profiel om de inspanning te berekenen.';return}const {data,error}=await c.from('garmin_activity_extras').select('route_points').eq('garmin_activity_id',id).maybeSingle();if(error)throw Error(error.message);const result=compute(data?.route_points,cfg.max_hr);if(!result){out.textContent='Onvoldoende hartslagmetingen met tijdstempels voor een betrouwbare zoneverdeling.';return}const zoneTime=result.seconds.slice(1);const high=result.seconds[4]+result.seconds[5],fraction=high/result.measured;let label=fraction>=.35?'Veel tijd in hoge zones':fraction>=.15?'Afwisselende intensiteit':'Overwegend lagere hartslagzones';out.replaceChildren();const h=document.createElement('h4');h.textContent='Hartslagbelasting';const p=document.createElement('p');p.textContent=label+' · '+mins(result.measured)+' met betrouwbare metingen.';const ol=document.createElement('ol');zoneTime.forEach((time,i)=>{const li=document.createElement('li');li.textContent='Zone '+(i+1)+': '+mins(time)+' ('+Math.round(100*time/result.measured)+'%)';ol.append(li)});const note=document.createElement('p');note.textContent='Indicatieve zones op basis van % maximale hartslag. De belasting is geen Garmin Training Load en zegt niet hoe zwaar de training voelde.';const suggestion=document.createElement('p');suggestion.textContent='Voorstel: '+(fraction>=.35?'controleer of de intensiteit bij het geplande trainingstype past.':fraction>=.15?'beoordeel zelf of de intensieve delen haalbaar voelden.':'controleer of dit overeenkomt met het doel van de training.')+' Behoud je eigen beoordeling: Prima te doen / Hakken over de sloot / Niet gehaald.';out.append(h,p,ol,note,suggestion)}catch(e){out.textContent='⚠ Hartslaganalyse niet beschikbaar: '+e.message}}
function addAnalysis(){const card=document.querySelector('[data-garmin-unified]');if(!card)return;const panel=card.querySelector('[data-panel="overview"]');if(!panel)return;if(!panel.querySelector('[data-hr-analysis]')){const el=document.createElement('section');el.dataset.hrAnalysis='';panel.prepend(el)}const id=card.querySelector('[data-unified-pick]')?.value;if(id&&id!==loadedFor){loadedFor=id;analyze(panel,id)}}
function init(){addProfile();addAnalysis();const host=document.getElementById('trainingDays');if(host){new MutationObserver(()=>{addAnalysis()}).observe(host,{childList:true});host.addEventListener('change',e=>{if(e.target.matches('[data-unified-pick]')){loadedFor=null;setTimeout(addAnalysis,100)}})}const observer=new MutationObserver(()=>{if(window.RTYGSchemaMenuMode){document.getElementById('hr-profile-settings')?.remove();return;}if(!document.getElementById('hr-profile-settings'))addProfile()});observer.observe(document.body,{childList:true});}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();