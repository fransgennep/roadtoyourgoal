/* Targeted week overview corrections. No automatic plan generation. */
(()=>{'use strict';
const week=()=>document.getElementById('rtyg-week-page');
function planGeneratedAt(){return Date.parse(window.RTS40State?.get?.()?.trainingPlan?.generatedAt||'')||0}
function needsRegeneration(){const generated=planGeneratedAt();if(!generated)return false;
 const profile=window.RTS40ProfilePlan?.profile?.()||{};
 const plan=window.RTS40State?.get?.()?.trainingPlan||{};
 const fingerprint=plan.profileFingerprint;
 if(fingerprint){try{const old=JSON.parse(fingerprint);if(['startDate','goalType','weeks','schedule'].some(k=>JSON.stringify(old[k])!==JSON.stringify(profile[k])))return true}catch{}}
 if(Date.parse(localStorage.getItem('rtyg.adminChangedAt')||'')>generated)return true;if(Date.parse(window.RTS40State?.get?.()?.preferences?.['rtyg.configChangedAt.v1']||localStorage.getItem('rtyg.configChangedAt.v1')||'')>generated)return true;
 for(let i=0;i<localStorage.length;i++){const key=localStorage.key(i);if(!key?.startsWith('tempo-feedback-'))continue;try{const value=JSON.parse(localStorage.getItem(key));if(value?.saved&&!!value.rating&&Date.parse(value.savedAt||'')>generated)return true}catch{}}
 return false;
}
function update(){const host=week();if(!host)return;
 const card=host.querySelector('.rtyg-week-details');if(!card)return;
 let notice=host.querySelector('#rtyg-regenerate-notice');if(!needsRegeneration()){notice?.remove();return}
 if(notice)return;
 notice=document.createElement('div');notice.id='rtyg-regenerate-notice';notice.innerHTML='<span>Je instellingen of evaluatie zijn gewijzigd.</span>';
 const button=document.createElement('button');button.type='button';button.textContent='↻ Opnieuw genereren';button.onclick=()=>{if(window.RTYGOpenPlanGuide)window.RTYGOpenPlanGuide();else window.RTS40OpenProfile?.()};notice.append(button);card.prepend(notice);
}
function clean(){document.querySelector('.rtyg-more [data-go="food"]')?.remove();document.querySelector('.rtyg-more [data-menu-group="plan"]')?.remove();document.querySelector('#rtyg-today .rtyg-nutrition')?.remove();update()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',clean);else clean();
let queued=false;const schedule=()=>{if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;clean()})};
const start=()=>{const host=week();if(host)new MutationObserver(schedule).observe(host,{childList:true});};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
window.addEventListener('rts40:state-changed',schedule);window.addEventListener('rtyg:sync-ready',schedule);document.addEventListener('click',e=>{if(e.target.closest('.rtyg-nav [data-page="more"]'))schedule()});
})();
