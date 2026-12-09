(()=>{'use strict';
// Presentation-only enhancement for the running categories in Admin.
// The running library continues to own the active selections and Supabase writes.
const text={
 interval:'De hoofdintervaltraining wordt automatisch voorgeschreven op basis van je doel, niveau en voortgang. Deze bibliotheek is uitsluitend bedoeld voor alternatieve intervaltrainingen. Alleen aangevinkte, actieve trainingen met een vergelijkbare actieve looptijd (75–125%) kunnen als alternatief worden voorgesteld.',
 tempoloop:'De hoofdtempotraining wordt automatisch voorgeschreven op basis van je doel, niveau en voortgang. Deze bibliotheek is uitsluitend bedoeld voor alternatieve tempotrainingen. Alleen aangevinkte, actieve trainingen met een vergelijkbare actieve looptijd (75–125%) kunnen als alternatief worden voorgesteld.',
 duurloop:null
};
function enhance(){
 const modal=document.querySelector('.rtyg-admin-overlay');if(!modal)return;
 for(const [category,description] of Object.entries(text)){
  const fs=modal.querySelector(`fieldset[data-category="${category}"]`);
  if(!fs||fs.dataset.runningExplained==='yes')continue;
  fs.dataset.runningExplained='yes';
  if(description){const intro=document.createElement('p');intro.className='rtyg-running-admin-explanation';intro.textContent=description;const legend=fs.querySelector(':scope > legend');if(legend)legend.after(intro);else fs.prepend(intro);}
  if(category==='duurloop'){
   // Shorten the explanation supplied by the running library without touching its logic.
   const suffix=/\s*Bestaande minutenrecords blijven bewaard maar worden niet gebruikt voor de planning\.?/i;
   const walker=document.createTreeWalker(fs,NodeFilter.SHOW_TEXT);
   let node;while((node=walker.nextNode())){if(suffix.test(node.nodeValue||''))node.nodeValue=node.nodeValue.replace(suffix,'');}
  }
  // Hide only the generic exercise count. Running workouts always have one
  // prescribed main activity; the library below manages alternatives.
  for(const child of [...fs.children]){
   if(child.matches('label.rtyg-admin-field')&&child.textContent.includes('Aantal voorgestelde oefeningen per training')){
    const input=child.querySelector('input[type="number"]');if(input)input.value='1';
    child.hidden=true;child.style.display='none';
   }
   // Generic exercise save/add controls are unrelated to running alternatives.
   // Keep the running library's own Trainingen opslaan/toevoegen buttons.
   if(child.matches('button')&&(/^(Oefeningen opslaan|＋ Oefening toevoegen)$/.test(child.textContent.trim()))){child.hidden=true;child.style.display='none'}
  }
 }
}
let scheduled=false;
const observer=new MutationObserver(records=>{
 if(!records.some(r=>[...r.addedNodes].some(n=>n.nodeType===1&&(n.matches?.('.rtyg-admin-overlay,fieldset[data-category]')||n.querySelector?.('.rtyg-admin-overlay,fieldset[data-category]')))))return;
 if(scheduled)return;scheduled=true;queueMicrotask(()=>{scheduled=false;enhance()});
});
function start(){observer.observe(document.body,{childList:true,subtree:true});enhance()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
