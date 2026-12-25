/* Weekplanning presentation only; no plan or status data is changed. */
(()=>{'use strict';
const root=()=>document.getElementById('rtyg-week-page');
function polish(){
 const page=root();if(!page)return;
 const heading=page.querySelector('.rtyg-week-details .rtyg-week-heading');
 if(heading){const label=heading.querySelector('.rtyg-eyebrow');if(label)label.textContent='MIJN WEEKPLANNING';heading.querySelector('h3')?.remove();}
 page.querySelectorAll('.rtyg-week-detail-row').forEach(row=>{
  const activity=row.querySelector('.rtyg-clean-activity');
  const type=row.querySelector('.rtyg-clean-type');
  const title=activity?.querySelector('strong');
  if(title&&type){
   if(type.parentElement!==title){title.prepend(type);}
   title.classList.add('rtyg-polished-title');
  }
 });
 page.querySelectorAll('*').forEach(el=>{
  if(el.children.length>0)return;
  const t=(el.textContent||'').trim();
  if(!/^healthcheck\s+(klaar|open)$/i.test(t))return;
  el.classList.add('rtyg-polished-healthcheck');
  if(/klaar/i.test(t))el.classList.add('is-complete');
 });
}
let queued=false;
const schedule=()=>{if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;polish()})};
const start=()=>{schedule();const page=root();if(page)new MutationObserver(records=>{if(records.some(r=>[...r.addedNodes].some(n=>n.nodeType===1&&(n.matches?.('.rtyg-week-details')||n.querySelector?.('.rtyg-week-details')))))schedule()}).observe(page,{childList:true,subtree:false});window.addEventListener('rtyg:week-rendered',schedule)};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
