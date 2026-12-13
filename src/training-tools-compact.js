(()=>{'use strict';const root=document.getElementById('trainingDays');if(!root)return;let busy=false;
function attach(){const card=root.querySelector('.dayDetail');if(!card)return;
const panel=card.querySelector('[data-garmin-unified]');if(panel&&!panel.closest('.rtyg-tool-garmin')){const holder=document.createElement('details');holder.className='rtyg-tool-garmin';const summary=document.createElement('summary');summary.textContent='Garmin Connect';panel.before(holder);holder.append(summary,panel);}
}
new MutationObserver(()=>{if(busy)return;busy=true;requestAnimationFrame(()=>{busy=false;attach()})}).observe(root,{childList:true,subtree:true});attach();})();