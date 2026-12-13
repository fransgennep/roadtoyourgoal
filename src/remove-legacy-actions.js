(()=>{'use strict';
const root=document.getElementById('trainingDays');if(!root)return;
function cleanup(){
 const card=root.querySelector('.dayDetail');if(!card)return;
 const toolbar=card.querySelector('.rtyg-six-toolbar');if(!toolbar)return;
 const icons=new Set(['🔄','🔁','🔃','🗓️','📅','✅','☑️']);
 const candidates=[...card.querySelectorAll('button')].filter(b=>!toolbar.contains(b)&&icons.has((b.textContent||'').trim()));
 // Only remove a three-button group with the same immediate parent, never a training card.
 for(const b of candidates){const group=b.parentElement;if(!group||group===card||toolbar.contains(group))continue;
  const buttons=[...group.children].filter(x=>x.tagName==='BUTTON');
  if(buttons.length!==3||buttons.some(x=>!icons.has((x.textContent||'').trim())))continue;
  if([...group.children].some(x=>x.tagName!=='BUTTON'))continue;
  group.remove();
 }
}
let queued=false;const observer=new MutationObserver(()=>{if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;cleanup()})});
observer.observe(root,{childList:true,subtree:true});cleanup();
})();