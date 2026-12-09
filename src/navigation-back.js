/* Back navigation for secondary top-level views. No training data is changed. */
(()=>{
 'use strict';
 const names={tests:'Meetmomenten',food:'Mijn voeding',progress:'Mijn voortgang'};
 function install(){
  for(const [id,name] of Object.entries(names)){
   const view=document.getElementById(id);
   if(!view||view.querySelector('[data-rtyg-back-home]'))continue;
   const button=document.createElement('button');
   button.type='button';button.dataset.rtygBackHome='';
   button.className='rtyg-secondary-back';
   button.textContent='‹ Terug naar Mijn Week';
   button.setAttribute('aria-label',`Terug vanuit ${name} naar Mijn Week`);
   button.addEventListener('click',()=>{
    const tab=document.querySelector('.tabs button[data-tab="training"]');
    if(tab){tab.click();return;}
    document.querySelectorAll('.view').forEach(v=>v.classList.toggle('active',v.id==='training'));
   });
   view.prepend(button);
  }
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install);
 else install();
})();
