(()=>{'use strict';
const root=document.getElementById('trainingDays');if(!root)return;
const icons=['🔄','🗓️','✅'];
function arrange(){
 const card=root.querySelector('.dayDetail');if(!card)return;
 const garmin=card.querySelector('details.rtyg-tool-garmin');
 const skip=card.querySelector('.rtyg-skip-control');
 const actions=[...card.querySelectorAll('button')].filter(b=>!b.closest('.rtyg-skip-control')&&!b.closest('details.rtyg-tool-garmin')&&!b.closest('.rtyg-six-tools'));
 // Find the existing lower, outlined action buttons; keep their original handlers.
 const candidates=actions.filter(b=>{const t=(b.textContent||'').trim();return ['🔄','🔁','📅','🗓️','✅','☑️'].includes(t)&&!b.closest('.rtyg-duplicate-tools')});
 const lower=candidates.slice(-3);
 if(lower.length!==3||!garmin||!skip)return;
 let toolbar=card.querySelector('.rtyg-six-tools');if(!toolbar){toolbar=document.createElement('nav');toolbar.className='rtyg-six-tools';toolbar.setAttribute('aria-label','Trainingsacties');lower[0].parentElement.before(toolbar)}
 lower.forEach(b=>toolbar.append(b));
 const info=[...card.querySelectorAll('button,summary')].find(el=>el.dataset.rtygInfoCompact==='true'||/hoe is mijn tempo berekend/i.test(el.title||el.getAttribute('aria-label')||''));
 if(info){info.textContent='ⓘ';info.title='Hoe is mijn tempo berekend';info.setAttribute('aria-label','Hoe is mijn tempo berekend');toolbar.append(info)}
 toolbar.append(garmin,skip);
 // Only remove the redundant dark action group when it is clearly the duplicate trio.
 const duplicates=[...card.querySelectorAll('button')].filter(b=>!b.closest('.rtyg-six-tools')&&['🔄','🔁','📅','🗓️','✅','☑️'].includes((b.textContent||'').trim()));
 if(duplicates.length===3){const parent=duplicates[0].parentElement;if(duplicates.every(b=>b.parentElement===parent)&&parent&&parent!==card)parent.hidden=true}
}
let scheduled=false;const observer=new MutationObserver(()=>{if(scheduled)return;scheduled=true;requestAnimationFrame(()=>{scheduled=false;arrange()})});observer.observe(root,{childList:true,subtree:true});arrange();
})();