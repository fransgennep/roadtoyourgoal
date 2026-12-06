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
 if(!check?.checked){if(field){field.setCustomValidity('Vink eerst Activiteit afgerond aan.');field.reportValidity()}return}
 if(!field||!distanceValue(field.value)){if(field){field.setCustomValidity('Vul een geldige afstand groter dan 0 km in.');field.reportValidity()}return}
 field.setCustomValidity('');try{saveCompletion(`act-${w}-${d}-${i}`,true);if(localStorage.getItem(`act-${w}-${d}-${i}`)!=='true')throw Error('Voltooiing niet opgeslagen');if(!record(id,field.value,category))throw Error('Afstand niet opgeslagen')}catch(error){console.error(error);field.setCustomValidity('Opslaan is mislukt. Probeer opnieuw.');field.reportValidity();return}const status=document.createElement('div');status.className='rtyg-save-confirmation';status.setAttribute('role','status');status.textContent=`✓ Activiteit afgerond en ${distanceValue(field.value)} km opgeslagen.`;field.closest('.rtyg-distance-field')?.append(status);window.RTYGRewards?.draw?.();window.RTS40Sync?.uploadNow?.().catch(console.error);setTimeout(()=>refreshTraining(),1200);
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
function saveExtra(w,i,category){const field=document.getElementById(`rtyg-extra-km-${w}-${i}`);if(!record(`extra-${w}-${i}`,field?.value,category)){field?.setCustomValidity('Afstand verplicht.');field?.reportValidity();return}field.setCustomValidity('');refreshTraining()}
function totals(){const s=state();return Object.values(s.entries).reduce((a,x)=>a+(Number(x.km)||0),0)}
function lengthKm(){const pts=route.points;let n=0;for(let i=1;i<pts.length;i++){const [a,b]=pts[i-1],[c,d]=pts[i],r=Math.PI/180,dl=(d-b)*r,dp=(c-a)*r,h=Math.sin(dp/2)**2+Math.cos(a*r)*Math.cos(c*r)*Math.sin(dl/2)**2;n+=6371*2*Math.asin(Math.min(1,Math.sqrt(h)))}return n}
// Approximate polyline until a road route is obtained. Never call this a verified road distance.
let activeMap=null;let mapGeneration=0;
function render(){if(activeMap){activeMap.remove();activeMap=null;}const generation=++mapGeneration;const parent=document.querySelector('#progress .card')||document.getElementById('progress');if(!parent)return;let box=document.getElementById('rtyg-adventure');if(!box){box=document.createElement('section');box.id='rtyg-adventure';parent.prepend(box)}const s=state(),km=totals(),target=lengthKm(),fraction=Math.min(1,km/target);
 box.innerHTML=`<div class="rtyg-adventure-head"><div><span class="rtyg-eyebrow">ROADTOYOURGOAL ADVENTURES</span><h2>🗺️ Nijmegen → Parijs</h2><p>Elke afgeronde wandeling, fietstocht of looptraining brengt je verder.</p></div><label class="rtyg-adventure-toggle"><input type="checkbox" id="rtyg-adventure-enable" ${s.enabled?'checked':''}> Ik doe mee</label></div><div class="rtyg-adventure-content" ${s.enabled?'':'hidden'}><div id="rtyg-adventure-map" role="img" aria-label="Kaart van de route Nijmegen naar Parijs"></div><div class="rtyg-adventure-stats"><strong>${km.toFixed(1)} km afgelegd</strong><span>${Math.round(fraction*100)}% van de weergegeven route</span></div><div class="rtyg-adventure-bar"><span style="width:${fraction*100}%"></span></div><p class="rtyg-adventure-note">De kaart gebruikt voorlopig een route via tussenpunten. De afstand is een benadering, geen geverifieerde wegroute.</p>${fraction===1?'<strong>🏁 Parijs bereikt! Gefeliciteerd!</strong>':''}</div>`;
 box.querySelector('#rtyg-adventure-enable').onchange=e=>{setEnabled(e.target.checked);render()};
 if(!s.enabled)return;
 const mapNode=box.querySelector('#rtyg-adventure-map');
 const fallback=document.createElement('div');fallback.className='rtyg-route-fallback';fallback.innerHTML=`<div class="rtyg-route-cities"><strong>📍 Nijmegen</strong><strong>🏁 Parijs</strong></div><div class="rtyg-route-track"><div class="rtyg-route-completed" style="width:${fraction*100}%"></div><span class="rtyg-route-position" style="left:${fraction*100}%">🚶</span></div><p>${km.toFixed(1)} km afgelegd · ${Math.round(fraction*100)}% van de route</p>`;mapNode.append(fallback);
 
 if(!window.L||typeof window.L.map!=='function'){fallback.insertAdjacentHTML('beforeend','<p>Geografische kaart niet beschikbaar. De routevoortgang blijft zichtbaar.</p>');return;}
 let map;try{map=window.L.map(mapNode,{scrollWheelZoom:false,zoomControl:true,preferCanvas:true});activeMap=map}catch(e){console.error('Kaartinitialisatie mislukt',e);return;}
 const points=route.points;
 const bounds=window.L.latLngBounds(points);
 map.fitBounds(bounds,{padding:[32,32],maxZoom:8});
 // Carto basemap with OpenStreetMap attribution; retry via OSM if tile loading fails.
 let tileCount=0,failCount=0,fallbackUsed=false;
 const message=document.createElement('div');message.className='rtyg-map-message';message.hidden=true;mapNode.append(message);
 function addTiles(url,attribution){const layer=window.L.tileLayer(url,{maxZoom:19,attribution,crossOrigin:true});
  layer.on('tileload',()=>{tileCount++;message.hidden=true;fallback.hidden=true});
  layer.on('tileerror',()=>{failCount++;if(failCount>=3&&!fallbackUsed){fallbackUsed=true;map.removeLayer(layer);failCount=0;addTiles('https://tile.openstreetmap.org/{z}/{x}/{y}.png','© OpenStreetMap-bijdragers');}else if(failCount>=3&&fallbackUsed&&tileCount===0){message.hidden=false;message.textContent='Kaarttegels konden niet worden geladen. De route blijft zichtbaar; controleer je verbinding.';}});
  layer.addTo(map);
 }
 addTiles('https://basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png','© OpenStreetMap-bijdragers © CARTO');
 window.L.polyline(points,{color:'#fff',weight:11,opacity:.9}).addTo(map);
 window.L.polyline(points,{color:'#8598aa',weight:6,opacity:.95,dashArray:'9 8'}).addTo(map);
 let remain=fraction*target,covered=[points[0]],position=points[0];
 for(let i=1;i<points.length;i++){
  const [a,b]=points[i-1],[c,d]=points[i],r=Math.PI/180,dp=(c-a)*r,dl=(d-b)*r;
  const h=Math.sin(dp/2)**2+Math.cos(a*r)*Math.cos(c*r)*Math.sin(dl/2)**2;
  const segment=6371*2*Math.asin(Math.min(1,Math.sqrt(h)));
  if(remain>=segment){covered.push(points[i]);position=points[i];remain-=segment}
  else{const t=Math.max(0,remain/segment);position=[a+(c-a)*t,b+(d-b)*t];covered.push(position);break}
 }
 window.L.polyline(covered,{color:'#00a978',weight:8,lineCap:'round'}).addTo(map);
 window.L.circleMarker(position,{radius:9,color:'#fff',weight:3,fillColor:'#00a978',fillOpacity:1}).bindPopup(`${km.toFixed(1)} km afgelegd`).addTo(map);
 window.L.circleMarker(points[0],{radius:7,color:'#fff',weight:2,fillColor:'#156cba',fillOpacity:1}).bindTooltip('Start: Nijmegen').addTo(map);
 window.L.circleMarker(points.at(-1),{radius:9,color:'#fff',weight:2,fillColor:'#e35d55',fillOpacity:1}).bindTooltip('Finish: Parijs').addTo(map);
 const refresh=()=>{if(generation===mapGeneration&&activeMap===map){map.invalidateSize({pan:false});map.fitBounds(bounds,{padding:[32,32],maxZoom:8})}};
 requestAnimationFrame(()=>setTimeout(refresh,120));
 setTimeout(refresh,650);

}
function init(){const btn=document.querySelector('[data-tab="progress"]');btn?.addEventListener('click',()=>setTimeout(render,80));window.addEventListener('rtyg:progress-opened',()=>setTimeout(render,60));window.addEventListener('rtyg:adventures-changed',()=>{if(document.body.dataset.rtygPage==='progress')render()});}
window.RTYGAdventures={state,setEnabled,record,remove,accepts,complete,savePlanned,plannedField,extra,removeExtra,toggleExtra,saveExtra,render};if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
