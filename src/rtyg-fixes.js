/* RoadToYourGoal incremental UI compatibility patch. Load after dashboard.js and tempo-focus.js. */
(()=>{'use strict';
const isRest=s=>/^(rust|geen activiteit)/i.test(String(s||''));
const profile=()=>window.RTS40ProfilePlan?.profile?.()||{};
const dateFor=(w,d)=>{const raw=profile().startDate;if(!raw)return null;const x=new Date(raw+'T12:00:00');x.setDate(x.getDate()-((x.getDay()+6)%7)+(w-1)*7+d);return x};
const extras=(w,d)=>{const dt=dateFor(w,d);if(!dt)return [];const key='extra-activity-'+dt.getFullYear()+'-'+String(dt.getMonth()+1).padStart(2,'0')+'-'+String(dt.getDate()).padStart(2,'0');try{const rows=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(rows)?rows:[]}catch{return []}};
const active=()=>[...document.querySelectorAll('#trainingDays .weekDay')].findIndex(x=>x.classList.contains('active'));
const week=()=>Number(document.querySelector('.weekSelect')?.value)||1;

let busy=false;
function update(){if(busy)return;busy=true;try{
 const w=week(),d=active();
 if(d>=0){const card=document.querySelector('#trainingDays .dayDetail');if(card){
  const base=window.RTYGGetDisplayedPlan?.(w)?.[d]||[];
  const rest=!base.length||base.every(isRest);
  card.querySelectorAll('.activity input[type="checkbox"],.tf-primaryQualityActivity input[type="checkbox"],.tf-movedActivity input[type="checkbox"]').forEach(x=>{x.hidden=true;x.style.display='none';x.setAttribute('aria-hidden','true')});
  card.querySelectorAll('.activity').forEach(el=>{const b=el.querySelector('b');if(b&&/^geen activiteit$/i.test(b.textContent.trim())&&base.length)b.textContent='Rust / herstel'});
  if(rest){card.querySelectorAll('.rtyg-six-toolbar,.rtyg-unified-actions').forEach(el=>el.hidden=true)}
  const old=document.querySelector('#trainingDays .extraCard');
  if(old){old.querySelector('h3')&&(old.querySelector('h3').textContent='＋ Nieuwe training');
   let wrap=old.querySelector('.rtyg-extra-collapse');
   if(!wrap){wrap=document.createElement('div');wrap.className='rtyg-extra-collapse';const children=[...old.children].filter(x=>!x.classList.contains('dayhead'));children.forEach(x=>wrap.append(x));old.append(wrap)}
   let btn=card.querySelector('.rtyg-add-new-training');
   if(!btn){btn=document.createElement('button');btn.type='button';btn.className='secondary rtyg-add-new-training';btn.textContent='＋ Nieuwe training';btn.addEventListener('click',()=>{wrap.hidden=!wrap.hidden;btn.setAttribute('aria-expanded',String(!wrap.hidden));if(!wrap.hidden)old.scrollIntoView({block:'nearest'})});card.append(btn)}
   wrap.hidden=btn.getAttribute('aria-expanded')!=='true';old.querySelector('.dayhead')?.setAttribute('hidden','');old.style.border='0';old.style.padding='0';old.style.background='transparent';
  }
  const chosen=base.find(x=>x&&!isRest(x));const evalLabel=card.querySelector('.rtyg-evaluation-plan p');if(chosen&&evalLabel)evalLabel.textContent=chosen;
 }}
 const rows=document.querySelectorAll('#rtyg-week-page .rtyg-week-detail-row');rows.forEach((row,d)=>{
  const dt=dateFor(w,d),start=profile().startDate?new Date(profile().startDate+'T12:00:00'):null;
  const pre=!!(dt&&start&&dt<start);const base=window.RTYGGetDisplayedPlan?.(w)?.[d]||[];
  const added=extras(w,d);const title=row.querySelector('.rtyg-detail-content strong'),detail=row.querySelector('.rtyg-detail-content small');
  const existing=row.querySelector('.rtyg-added-summary');
  if(pre&&title){if(title.textContent!=='Geen activiteit')title.textContent='Geen activiteit';if(detail&&detail.textContent)detail.textContent=''}
  else if(base.length&&base.every(isRest)&&title&&title.textContent!=='Rust / herstel')title.textContent='Rust / herstel';
  if(added.length){const text='Nieuwe training: '+added.map(x=>[x.name,x.note].filter(Boolean).join(' · ')).join(' | ');if(!existing){const span=document.createElement('small');span.className='rtyg-added-summary';span.style.cssText='display:block;font-weight:400;color:#52738a;margin-top:3px';span.textContent=text;row.querySelector('.rtyg-detail-content')?.append(span)}else if(existing.textContent!==text)existing.textContent=text;}else existing?.remove();
 });
}finally{busy=false}}
let queued=false;const queue=()=>{if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;update()})};
function init(){const target=document.querySelector('#trainingDays');if(target)new MutationObserver(queue).observe(target,{childList:true,subtree:true});const dash=document.querySelector('#rtyg-week-page');if(dash)new MutationObserver(queue).observe(dash,{childList:true,subtree:true});window.addEventListener('rtyg:plan-updated',queue);window.addEventListener('rts40:state-changed',queue);window.addEventListener('storage',queue);document.addEventListener('click',e=>{if(e.target.closest('#trainingDays .extraCard'))setTimeout(queue,150)},true);queue()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
