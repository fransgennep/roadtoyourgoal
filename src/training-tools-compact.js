(()=>{'use strict';
// Replace only the compact training tools module. No plan, Garmin import, or result logic changes.
const host=document.getElementById('trainingDays');
if(!host)return;
const originalToggle=typeof window.rtygToggleTool==='function'?window.rtygToggleTool:null;
function context(){
 const card=host.querySelector('.dayDetail');if(!card)return null;
 const week=Number(document.querySelector('.weekSelect')?.value);
 const active=[...document.querySelectorAll('.weekDay')].findIndex(el=>el.getAttribute('aria-pressed')==='true'||el.classList.contains('active'));
 const day=active>=0?active:null;
 const activities=Number.isInteger(week)&&Number.isInteger(day)&&typeof window.plan==='function'?window.plan(week)?.[day]||[]:[];
 const text=activities.join(' ').toLowerCase();
 const kind=/wandelen|wandeling/.test(text)?'walk':/fietsen|fiets|wielrennen/.test(text)?'bike':null;
 return {card,kind,activities};
}
function infoHtml(kind,activities){
 const title=kind==='walk'?'Waarom wandelen in je schema?':'Waarom fietsen in je schema?';
 const purpose=kind==='walk'?'Wandelen biedt lichte beweging en kan als actieve hersteldag dienen.':'Fietsen kan extra duurbelasting geven met minder loopimpact dan hardlopen.';
 const intensity=kind==='walk'?'Wandel bij een rustige sessie op praattempo, tenzij de geplande training iets anders voorschrijft.':'Fiets bij een rustige sessie met gelijkmatige inspanning waarbij je nog gemakkelijk kunt praten.';
 const original=activities.join(' · ');
 const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 return '<h4>'+title+'</h4><p><strong>Gepland:</strong> '+escape(original)+'</p><p><strong>Doel:</strong> '+purpose+'</p><p><strong>Intensiteit:</strong> '+intensity+'</p><p><strong>Duur en afstand:</strong> volg de waarde uit je eigen trainingsschema. Een afstand is geen verplicht tempo.</p><p><strong>Herstel:</strong> pas de belasting aan bij vermoeidheid of klachten. Deze uitleg is geen automatische beoordeling van je training.</p>';
}
function toggleInfo(){
 const c=context();if(!c?.kind)return false;
 let panel=c.card.querySelector('[data-rtyg-endurance-info]');
 if(!panel){panel=document.createElement('section');panel.dataset.rtygEnduranceInfo='';panel.className='rtyg-endurance-info';panel.style.cssText='padding:14px 16px;margin:10px 0;border:1px solid #cbdde7;border-radius:12px;background:#f5fafc;color:#17364c;line-height:1.5';panel.innerHTML=infoHtml(c.kind,c.activities);panel.hidden=true;c.card.querySelector('.rtyg-six-toolbar')?.after(panel);}
 panel.hidden=!panel.hidden;return true;
}
// The existing six-icon toolbar calls this function. Delegate non-walking/cycling cases.
window.rtygToggleTool=function(kind){
 if(kind==='info'&&toggleInfo())return;
 if(originalToggle)return originalToggle.apply(this,arguments);
};
// Preserve the Garmin wrapper used by the existing compact UI.
function decorate(){const card=host.querySelector('.dayDetail');if(!card)return;
 const garmin=card.querySelector('[data-garmin-unified]');
 if(garmin&&!garmin.closest('details.rtyg-tool-garmin')){
  const details=document.createElement('details');details.className='rtyg-tool-garmin';
  const summary=document.createElement('summary');summary.textContent='⌚';summary.title='Garmin Connect';summary.setAttribute('aria-label','Garmin Connect');
  garmin.before(details);details.append(summary,garmin);
 }
}
let pending=false;new MutationObserver(()=>{if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;decorate()})}).observe(host,{childList:true,subtree:true});decorate();
})();