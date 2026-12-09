/* RoadToYourGoal Adventures v1. Account-scoped state is synchronized through RTS40Sync. */
(function(){'use strict';
const KEY='rtyg.adventures.v1';
const route={id:'nijmegen-parijs',name:'Nijmegen → Parijs',points:[[51.8426,5.8528],[51.59,5.38],[51.05,4.48],[50.85,4.35],[50.47,3.96],[49.90,2.30],[49.43,2.08],[48.8566,2.3522]]};
const eligible=/^(wandelen|fietsen|duurloop|tempoloop|interval|intervaltraining)$/i;
const state=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'null')||{enabled:true,startedAt:new Date().toISOString(),entries:{}}}catch{return {enabled:true,startedAt:new Date().toISOString(),entries:{}}}};
function save(s){localStorage.setItem(KEY,JSON.stringify(s));window.dispatchEvent(new Event('rtyg:adventures-changed'));window.RTS40Sync?.uploadNow?.().catch(console.error)}
function ensure(){if(!localStorage.getItem(KEY))save(state())}
function accepts(category){return eligible.test(String(category||'').trim())}
function distanceValue(value){const n=Number(String(value).replace(',','.'));return Number.isFinite(n)&&n>0&&n<=1000?n:0}
function record(id,km,category){const s=state();if(!s.enabled||!accepts(category))return true;const n=distanceValue(km);if(!n)return false;s.entries[id]={km:n,category,recordedAt:new Date().toISOString()};save(s);return true}
function setEnabled(enabled){const s=state();s.enabled=!!enabled;save(s)}
function remove(id){const s=state();if(s.entries[id]){delete s.entries[id];save(s)}}
function saveCompletion(key,value){localStorage.setItem(key,JSON.stringify(value));window.dispatchEvent(new Event('rtyg:state-changed'))}
function refreshTraining(){if(typeof window.renderTraining==='function')window.renderTraining();else document.querySelector('.weekSelect')?.dispatchEvent(new Event('change'))}
function complete(input,w,d,i,category){const id=`planned-${w}-${d}-${i}`,key=`act-${w}-${d}-${i}`;
 if(!input.checked){remove(id);saveCompletion(key,false);refreshTraining();return}
 if(state().enabled&&accepts(category)){
   const field=document.getElementById(`rtyg-km-${w}-${d}-${i}`);
   if(!field){input.checked=false;return}
   field.disabled=false;field.required=true;
   const row=field.closest('.rtyg-distance-field');row?.classList.add('rtyg-needs-distance');
   const btn=row?.querySelector('button');if(btn)btn.disabled=false;
   // Keep the completion checkbox available; completion only commits with a valid distance.
   input.checked=true;field.focus();return;
 }
 saveCompletion(key,true);refreshTraining();window.RTYGRewards?.draw?.();
}
function savePlanned(w,d,i,category){const id=`planned-${w}-${d}-${i}`,field=document.getElementById(`rtyg-km-${w}-${d}-${i}`),check=document.querySelector(`input[data-adventure-key="${id}"]`);

 if(!field||!distanceValue(field.value)){if(field){field.setCustomValidity('Vul een geldige afstand groter dan 0 km in.');field.reportValidity()}return}
 field.setCustomValidity('');try{saveCompletion(`act-${w}-${d}-${i}`,true);if(localStorage.getItem(`act-${w}-${d}-${i}`)!=='true')throw Error('Voltooiing niet opgeslagen');if(!record(id,field.value,category))throw Error('Afstand niet opgeslagen')}catch(error){console.error(error);field.setCustomValidity('Opslaan is mislukt. Probeer opnieuw.');field.reportValidity();return}const status=document.createElement('div');status.className='rtyg-save-confirmation';status.setAttribute('role','status');status.textContent=`✓ Activiteit afgerond en ${distanceValue(field.value)} km opgeslagen.`;field.closest('.rtyg-distance-field')?.append(status);window.RTYGRewards?.draw?.();window.RTS40Sync?.uploadNow?.().catch(console.error);setTimeout(()=>refreshTraining(),1200);
}
function plannedField(w,d,i,category,done){if(!accepts(category)||!state().enabled)return '';
 const km=state().entries[`planned-${w}-${d}-${i}`]?.km||'';
 return `<div class="rtyg-distance-field"><label for="rtyg-km-${w}-${d}-${i}">Afgelegde afstand (km)</label><input id="rtyg-km-${w}-${d}-${i}" type="number" min="0.01" max="1000" step="0.01" inputmode="decimal" value="${km}" placeholder="Bijv. 8,5"><small class="rtyg-save-hint" role="status">Vul de werkelijk afgelegde afstand in en klik op Opslaan. Daarmee rond je de activiteit af.</small><button type="button" onclick="RTYGAdventures.savePlanned(${w},${d},${i},'${category}')" >Afstand opslaan</button></div>`;
}
function dateKey(w,d){
 const raw=localStorage.getItem('startDate');
 if(!raw)throw new Error('Geen startdatum voor het schema');
 const date=new Date(raw.replace(/^"|"$/g,'')+'T12:00:00');
 if(Number.isNaN(date.getTime()))throw new Error('Ongeldige startdatum');
 date.setDate(date.getDate()-((date.getDay()+6)%7)+(Number(w)-1)*7+Number(d));
 return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
}
function extra(w,d,i,category){
 const id=`extra-${dateKey(w,d)}-${i}`,s=state(),entry=s.entries[id];
 if(!accepts(category)||!s.enabled)return '';
 return `<div class="rtyg-distance-field rtyg-extra-distance-field"><label for="rtyg-extra-km-${w}-${d}-${i}">Afgelegde afstand (km)</label><input id="rtyg-extra-km-${w}-${d}-${i}" type="number" min="0.01" max="1000" step="0.01" inputmode="decimal" value="${entry?.km||''}" placeholder="Bijv. 8,5"><small class="rtyg-save-hint" role="status">Vul de werkelijk afgelegde afstand in en klik op Opslaan. Daarmee rond je de activiteit af.</small><button type="button" onclick="RTYGAdventures.saveExtra(${w},${d},${i},'${category}')">Afstand opslaan</button></div>`;
}
function removeExtra(w,d,i){
 const s=state(),next={};
 for(const [key,value] of Object.entries(s.entries)){
  const m=/^extra-(\d{4}-\d{2}-\d{2})-(\d+)$/.exec(key);
  if(!m||m[1]!==dateKey(w,d)){next[key]=value;continue}
  const index=Number(m[2]);
  if(index<i)next[key]=value;
  else if(index>i)next[`extra-${dateKey(w,d)}-${index-1}`]=value;
 }
 s.entries=next;save(s);window.RTYGRewards?.draw?.();
}
function toggleExtra(w,d,i,category,box){const field=document.getElementById(`rtyg-extra-km-${dateKey(w,d)}-${i}`),btn=field?.closest('.rtyg-extra-distance')?.querySelector('button');if(!box.checked){remove(`extra-${dateKey(w,d)}-${i}`);field.disabled=true;btn.disabled=true;window.RTYGRewards?.draw?.();return}field.disabled=false;btn.disabled=false;box.checked=false;field.focus()}
function saveExtra(w,d,i,category){
 const field=document.getElementById(`rtyg-extra-km-${dateKey(w,d)}-${i}`);
 if(!field||!distanceValue(field.value)){if(field){field.setCustomValidity('Vul een geldige afstand groter dan 0 km in.');field.reportValidity()}return}
 field.setCustomValidity('');
 if(!record(`extra-${dateKey(w,d)}-${i}`,field.value,category)){field.setCustomValidity('Afstand opslaan is mislukt.');field.reportValidity();return}
 const key=`extra-activity-${dateKey(w,d)}`;
 try{const items=JSON.parse(localStorage.getItem(key)||'[]');if(items[i]){items[i].completed=true;localStorage.setItem(key,JSON.stringify(items));window.RTS40Sync?.uploadNow?.().catch(console.error)}}catch(error){console.error(error)}
 window.RTYGRewards?.draw?.();refreshTraining();
}
function totals(){const s=state();return Object.values(s.entries).reduce((a,x)=>a+(Number(x.km)||0),0)}
function lengthKm(){const pts=route.points;let n=0;for(let i=1;i<pts.length;i++){const [a,b]=pts[i-1],[c,d]=pts[i],r=Math.PI/180,dl=(d-b)*r,dp=(c-a)*r,h=Math.sin(dp/2)**2+Math.cos(a*r)*Math.cos(c*r)*Math.sin(dl/2)**2;n+=6371*2*Math.asin(Math.min(1,Math.sqrt(h)))}return n}
// Approximate polyline until a road route is obtained. Never call this a verified road distance.
let activeMap=null;let mapGeneration=0;
function render(){if(activeMap){activeMap.remove();activeMap=null;}const generation=++mapGeneration;const parent=document.getElementById('progress');if(!parent)return;let box=document.getElementById('rtyg-adventure');if(!box){box=document.createElement('section');box.id='rtyg-adventure';parent.prepend(box)}const s=state(),km=totals(),target=lengthKm(),fraction=Math.min(1,km/target);
 box.innerHTML=`<div class="rtyg-adventure-head"><div><span class="rtyg-eyebrow">ROADTOYOURGOAL ADVENTURES</span><h2>🗺️ Nijmegen → Parijs</h2><p>Elke afgeronde wandeling, fietstocht of looptraining brengt je verder.</p></div><label class="rtyg-adventure-toggle"><input type="checkbox" id="rtyg-adventure-enable" ${s.enabled?'checked':''}> Ik doe mee</label></div><div class="rtyg-adventure-content" ${s.enabled?'':'hidden'}><div id="rtyg-adventure-map" role="img" aria-label="Kaart van de route Nijmegen naar Parijs"></div><div class="rtyg-adventure-stats"><strong>${km.toFixed(1)} km afgelegd</strong><span>${Math.round(fraction*100)}% van de weergegeven route</span></div><div class="rtyg-adventure-bar"><span style="width:${fraction*100}%"></span></div><p class="rtyg-adventure-note">De kaart gebruikt voorlopig een route via tussenpunten. De afstand is een benadering, geen geverifieerde wegroute.</p>${fraction===1?'<strong>🏁 Parijs bereikt! Gefeliciteerd!</strong>':''}</div>`;
 box.querySelector('#rtyg-adventure-enable').onchange=e=>{setEnabled(e.target.checked);render()};
 if(!s.enabled)return;
 const mapNode=box.querySelector('#rtyg-adventure-map');
 mapNode.classList.add('rtyg-illustrated-map');
 mapNode.innerHTML=`<div class="rtyg-illustrated-shade"></div><div class="rtyg-demo-route" aria-label="Geanimeerde routevoortgang van Nijmegen naar Parijs"><div class="rtyg-demo-endpoint rtyg-demo-start"><span>📍</span><b>Nijmegen</b></div><div class="rtyg-demo-track"><span class="rtyg-demo-covered" style="--route-progress:${fraction*100}%"></span><span class="rtyg-demo-traveler" style="--route-progress:${fraction*100}%">🚴</span></div><div class="rtyg-demo-endpoint rtyg-demo-finish"><span>🏁</span><b>Parijs</b></div></div><div class="rtyg-demo-caption">${km.toFixed(1)} km onderweg · ${Math.round(fraction*100)}% voltooid</div>`;

}
function init(){const btn=document.querySelector('[data-tab="progress"]');btn?.addEventListener('click',()=>setTimeout(render,80));window.addEventListener('rtyg:progress-opened',()=>setTimeout(render,60));window.addEventListener('rtyg:adventures-changed',()=>{if(document.body.dataset.rtygPage==='progress')render()});}
window.RTYGAdventures={state,setEnabled,record,remove,accepts,complete,savePlanned,plannedField,extra,removeExtra,toggleExtra,saveExtra,render};if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
