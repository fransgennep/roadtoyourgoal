(()=>{'use strict';
const root=document.getElementById('trainingDays');if(!root)return;
function decorate(){const card=root.querySelector('.dayDetail');if(!card)return;
 const garmin=card.querySelector('[data-garmin-unified]');if(garmin&&!garmin.closest('details.rtyg-tool-garmin')){const details=document.createElement('details');details.className='rtyg-tool-garmin';const summary=document.createElement('summary');summary.textContent='⌚';summary.title='Garmin Connect';summary.setAttribute('aria-label','Garmin Connect');garmin.before(details);details.append(summary,garmin)}
 const candidates=[...card.querySelectorAll('button,summary')].filter(el=>/hoe is mijn tempo berekend/i.test(el.textContent||''));
 for(const el of candidates){if(el.dataset.rtygInfoCompact)continue;el.dataset.rtygInfoCompact='true';el.dataset.rtygOriginalText=el.textContent;el.textContent='ⓘ';el.title='Hoe is mijn tempo berekend';el.setAttribute('aria-label','Hoe is mijn tempo berekend');}
}
let queued=false;new MutationObserver(()=>{if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;decorate()})}).observe(root,{childList:true,subtree:true});decorate();
})();