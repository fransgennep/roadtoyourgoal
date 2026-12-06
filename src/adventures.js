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
function complete(input,w,d,i,category){const id=`planned-${w}-${d}-${i}`,key=`act-${w}-${d}-${i}`;
 if(!input.checked){remove(id);window.RTYGActivityStore.set(key,false);window.RTYGActivityStore.render();return}
 if(state().enabled&&accepts(category)){
   const field=document.getElementById(`rtyg-km-${w}-${d}-${i}`);
   if(!field){input.checked=false;return}
   field.disabled=false;field.required=true;
   const row=field.closest('.rtyg-distance-field');row?.classList.add('rtyg-needs-distance');
   const btn=row?.querySelector('button');if(btn)btn.disabled=false;
   // Keep the completion checkbox available; completion only commits with a valid distance.
   input.checked=true;field.focus();return;
 }
 window.RTYGActivityStore.set(key,true);window.RTYGActivityStore.render();window.RTYGRewards?.draw?.();
}
function savePlanned(w,d,i,category){const id=`planned-${w}-${d}-${i}`,field=document.getElementById(`rtyg-km-${w}-${d}-${i}`),check=document.querySelector(`#trainingDays input[data-adventure-key="${id}"]`);
 if(!check?.checked){field?.setCustomValidity('Vink eerst Activiteit afgerond aan.');field?.reportValidity();return}
 if(!field||!record(id,field.value,category)){field?.setCustomValidity('Vul een afstand groter dan 0 km in.');field?.reportValidity();return}
 field.setCustomValidity('');window.RTYGActivityStore.set(`act-${w}-${d}-${i}`,true);const status=document.createElement('div');status.className='rtyg-save-confirmation';status.setAttribute('role','status');status.textContent=`✓ Activiteit afgerond en ${distanceValue(field.value)} km opgeslagen.`;field.closest('.rtyg-distance-field')?.append(status);window.RTYGRewards?.draw?.();window.RTS40Sync?.uploadNow?.().catch(console.error);setTimeout(()=>window.RTYGActivityStore.render(),1200);
}
function plannedField(w,d,i,category,done){if(!accepts(category)||!state().enabled)return '';
 const km=state().entries[`planned-${w}-${d}-${i}`]?.km||'';
 return `<div class="rtyg-distance-field"><label for="rtyg-km-${w}-${d}-${i}">Afgelegde afstand (km)</label><input id="rtyg-km-${w}-${d}-${i}" type="number" min="0.01" max="1000" step="0.01" inputmode="decimal" value="${km}" ${done?'':'disabled'} placeholder="Bijv. 8,5"><small class="rtyg-save-hint" role="status">Vink de activiteit aan en sla daarna de afstand op. Pas dan is de activiteit afgerond.</small><button type="button" onclick="RTYGAdventures.savePlanned(${w},${d},${i},'${category}')" ${done?'':'disabled'}>Afstand opslaan</button></div>`;
}
function extra(w,i,category){const id=`extra-${w}-${i}`,s=state(),entry=s.entries[id];if(!accepts(category)||!s.enabled)return '';
 return `<div class="rtyg-extra-distance"><label><input type="checkbox" ${entry?'checked':''} onchange="RTYGAdventures.toggleExtra(${w},${i},'${category}',this)"> Activiteit afgerond</label><label>Afstand (km) <input type="number" min="0.01" step="0.01" id="rtyg-extra-km-${w}-${i}" value="${entry?.km||''}" ${entry?'':'disabled'}></label><button type="button" onclick="RTYGAdventures.saveExtra(${w},${i},'${category}')" ${entry?'':'disabled'}>Opslaan</button></div>`;
}
function removeExtra(w,i){const s=state();for(const k of Object.keys(s.entries)){const m=/^extra-(\d+)-(\d+)$/.exec(k);if(m&&Number(m[1])===w&&Number(m[2])>=i)delete s.entries[k]}save(s)}
function toggleExtra(w,i,category,box){const field=document.getElementById(`rtyg-extra-km-${w}-${i}`),btn=field?.closest('.rtyg-extra-distance')?.querySelector('button');if(!box.checked){remove(`extra-${w}-${i}`);field.disabled=true;btn.disabled=true;return}field.disabled=false;btn.disabled=false;box.checked=false;field.focus()}
function saveExtra(w,i,category){const field=document.getElementById(`rtyg-extra-km-${w}-${i}`);if(!record(`extra-${w}-${i}`,field?.value,category)){field?.setCustomValidity('Afstand verplicht.');field?.reportValidity();return}field.setCustomValidity('');window.RTYGActivityStore.render()}
function totals(){const s=state();return Object.values(s.entries).reduce((a,x)=>a+(Number(x.km)||0),0)}
function lengthKm(){const pts=route.points;let n=0;for(let i=1;i<pts.length;i++){const [a,b]=pts[i-1],[c,d]=pts[i],r=Math.PI/180,dl=(d-b)*r,dp=(c-a)*r,h=Math.sin(dp/2)**2+Math.cos(a*r)*Math.cos(c*r)*Math.sin(dl/2)**2;n+=6371*2*Math.asin(Math.min(1,Math.sqrt(h)))}return n}
// Approximate polyline until a road route is obtained. Never call this a verified road distance.
function render(){const parent=document.querySelector('#progress .card')||document.getElementById('progress');if(!parent)return;let box=document.getElementById('rtyg-adventure');if(!box){box=document.createElement('section');box.id='rtyg-adventure';parent.prepend(box)}const s=state(),km=totals(),target=lengthKm(),fraction=Math.min(1,km/target);
 box.innerHTML=`<div class="rtyg-adventure-head"><div><span class="rtyg-eyebrow">ROADTOYOURGOAL ADVENTURES</span><h2>🗺️ Nijmegen → Parijs</h2><p>Elke afgeronde wandeling, fietstocht of looptraining brengt je verder.</p></div><label class="rtyg-adventure-toggle"><input type="checkbox" id="rtyg-adventure-enable" ${s.enabled?'checked':''}> Ik doe mee</label></div><div class="rtyg-adventure-content" ${s.enabled?'':'hidden'}><div id="rtyg-adventure-map" role="img" aria-label="Kaart van de route Nijmegen naar Parijs"></div><div class="rtyg-adventure-stats"><strong>${km.toFixed(1)} km afgelegd</strong><span>${Math.round(fraction*100)}% van de weergegeven route</span></div><div class="rtyg-adventure-bar"><span style="width:${fraction*100}%"></span></div><p class="rtyg-adventure-note">De kaart gebruikt voorlopig een route via tussenpunten. De afstand is een benadering, geen geverifieerde wegroute.</p>${fraction===1?'<strong>🏁 Parijs bereikt! Gefeliciteerd!</strong>':''}</div>`;
 box.querySelector('#rtyg-adventure-enable').onchange=e=>{setEnabled(e.target.checked);render()};
 if(!s.enabled)return;
 if(window.L){const map=L.map('rtyg-adventure-map',{scrollWheelZoom:false});L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:18,attribution:'© OpenStreetMap-bijdragers'}).addTo(map);const points=route.points;L.polyline(points,{color:'#c5d4dd',weight:6}).addTo(map);let remain=fraction*lengthKm(),covered=[points[0]],position=points[0];for(let i=1;i<points.length;i++){const [a,b]=points[i-1],[c,d]=points[i];const segment=6371*2*Math.asin(Math.min(1,Math.sqrt(Math.sin((c-a)*Math.PI/360)**2+Math.cos(a*Math.PI/180)*Math.cos(c*Math.PI/180)*Math.sin((d-b)*Math.PI/360)**2)));if(remain>=segment){covered.push(points[i]);position=points[i];remain-=segment}else{const t=Math.max(0,remain/segment);position=[a+(c-a)*t,b+(d-b)*t];covered.push(position);break}}L.polyline(covered,{color:'#0ba77c',weight:7}).addTo(map);L.circleMarker(position,{radius:8,color:'#fff',weight:3,fillColor:'#0ba77c',fillOpacity:1}).addTo(map);L.marker(points[0]).bindPopup('Nijmegen').addTo(map);L.marker(points.at(-1)).bindPopup('Parijs').addTo(map);map.fitBounds(L.latLngBounds(points),{padding:[24,24]});setTimeout(()=>map.invalidateSize(),150)}else box.querySelector('#rtyg-adventure-map').textContent='Kaart kon niet worden geladen.';
}
function init(){const btn=document.querySelector('[data-tab="progress"]');btn?.addEventListener('click',()=>setTimeout(render,80));window.addEventListener('rtyg:adventures-changed',()=>{if(document.body.dataset.rtygPage==='progress')render()});}
window.RTYGAdventures={state,setEnabled,record,remove,accepts,complete,savePlanned,plannedField,extra,removeExtra,toggleExtra,saveExtra,render};if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
