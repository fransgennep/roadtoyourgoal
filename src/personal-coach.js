/* Deterministic, evidence-based coach; never edits plans or health data. */
(()=>{'use strict';
function insight(){if(window.RTYGPlanHydration!=='ready')return null;
 const p=window.RTS40ProfilePlan?.profile?.()||{};const status=window.RTYGTrainingStatus;if(!p.startDate||!status)return null;
 const weeks=Math.min(104,Math.max(1,Number(p.weeks)||12)),past=[];
 for(let w=1;w<=weeks;w++){const plan=window.RTYGGetDisplayedPlan?.(w)||window.RTS40ProfilePlan?.plan?.(w)||[];
 for(let d=0;d<7;d++){const t=status.date(w,d);if(!t||t>new Date())continue;const a=plan[d]||[];const s=status.resolve(w,d,a);if(s==='rest'||s==='none')continue;past.push({w,d,t,s});}}
 past.sort((a,b)=>b.t-a.t);const recent=past.slice(0,4);if(!recent.length)return {title:'Jouw persoonlijke coach',text:'Je eerste trainingen staan klaar. Na je eerste resultaten krijg je hier persoonlijke inzichten.'};
 const done=recent.filter(x=>x.s==='done').length;
 let message=`Je hebt ${done} van je laatste ${recent.length} geplande trainingen afgerond.`;
 const feedback=recent.map(x=>{try{const k=`tempo-feedback-${x.w}-${x.d}`;const raw=window.RTS40State?.get?.()?.results?.[k]??localStorage.getItem(k);return typeof raw==='string'?JSON.parse(raw):raw}catch{return null}}).find(x=>x?.saved&&x.rating);
 if(feedback){const rating=String(feedback.rating).toLowerCase();if(/green|groen|easy|makkelijk|licht/.test(rating))message+=' Je laatste beoordeelde training voelde gemakkelijk aan. Neem dit mee bij je volgende schema-evaluatie.';
 else if(/red|rood|hard|zwaar|moeilijk/.test(rating))message+=' Je laatste beoordeelde training voelde zwaar aan. Houd rekening met herstel.';
 else message+=' Je recente trainingsevaluatie is opgeslagen.';}
 const goal=p.goalType==='time'&&p.targetTime?`Je doel blijft ${Number(p.distanceKm)||10} km in ${p.targetTime}.`:p.goalType==='distance'?`Je werkt aan je doel van ${Number(p.distanceKm)||10} km.`:'';
 return {title:'Jouw persoonlijke coach',text:message+(goal?' '+goal:'')};}
function render(){const host=document.getElementById('rtyg-week-page');if(!host)return;const info=insight();let card=host.querySelector('#rtyg-personal-coach');if(!info){card?.remove();return}
 const anchor=host.querySelector('.rtyg-week-details');if(!anchor)return;
 if(!card){card=document.createElement('section');card.id='rtyg-personal-coach';card.className='rtyg-coach-insight';card.innerHTML='<div class="rtyg-coach-insight-head"><span aria-hidden="true">💡</span><strong></strong></div><p></p>';anchor.after(card)}
 if(card.querySelector('p').textContent!==info.text){card.querySelector('strong').textContent=info.title;card.querySelector('p').textContent=info.text;}}
let queued=false;function queue(){if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;render()})}
function init(){const host=document.getElementById('rtyg-week-page');if(host)new MutationObserver(queue).observe(host,{childList:true});queue()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
window.addEventListener('rtyg:sync-ready',queue);window.addEventListener('rts40:state-changed',queue);window.addEventListener('rtyg:plan-updated',queue);window.addEventListener('rtyg:week-rendered',queue);
})();
