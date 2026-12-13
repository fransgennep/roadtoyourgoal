(()=>{'use strict';
const root=document.getElementById('trainingDays');if(!root)return;
function update(){const card=root.querySelector('.dayDetail');if(!card)return;
const container=card.querySelector('.tf-main-pace-explanation');if(!container)return;
const details=container.querySelector('.tf-pace-why');
// Hide the old explanation box completely unless its content is deliberately opened.
const visible=Boolean(details?.open);
container.style.setProperty('display',visible?'block':'none','important');
container.style.setProperty('margin',visible?'':'0','important');
container.style.setProperty('padding',visible?'':'0','important');
container.style.setProperty('border',visible?'':'0','important');
}
root.addEventListener('toggle',e=>{if(e.target.matches?.('.tf-pace-why'))update()},true);
let queued=false;new MutationObserver(mutations=>{if(mutations.every(m=>m.target.closest?.('.tf-main-pace-explanation')))return;if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;update()})}).observe(root,{childList:true,subtree:true});update();
})();