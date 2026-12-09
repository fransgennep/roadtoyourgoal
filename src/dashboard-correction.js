(()=>{'use strict';
let chosen=(new Date().getDay()+6)%7,allowDetail=false;
const weekHost=()=>document.getElementById('rtyg-week-page');
const label=()=>{const card=weekHost()?.querySelectorAll('[data-day]')[chosen];return card?.querySelector('.rtyg-day-date')?.textContent?.trim()||''};
function trainingName(){const card=weekHost()?.querySelectorAll('[data-day]')[chosen];const heading=weekHost()?.querySelector('.rtyg-week-heading .rtyg-eyebrow')?.textContent||'';const week=Number(heading.match(/week\s*(\d+)/i)?.[1])||Number(document.querySelector('.weekSelect')?.value)||1;const acts=window.RTYGGetDisplayedPlan?.(week)?.[chosen]||window.RTS40ProfilePlan?.plan?.(week)?.[chosen]||[];return acts.find(x=>x&&!/^(rust|geen activiteit)/i.test(x))|| (card?.textContent?.includes('Rust')?'Rust':'Geen activiteit gepland')}
function decorate(){const host=weekHost(),week=host?.querySelector('.rtyg-week');if(!week)return;
 week.querySelector('#rtyg-add-activity')?.remove();
 const cards=[...week.querySelectorAll('[data-day]')];if(chosen>=cards.length)chosen=0;
 cards.forEach((c,i)=>{c.classList.toggle('current',i===chosen);c.setAttribute('aria-pressed',String(i===chosen))});
 let day=host.querySelector('#rtyg-merged-day');if(!day){day=document.createElement('article');day.id='rtyg-merged-day';day.className='rtyg-day-summary';week.after(day)}
 const kind=trainingName();day.innerHTML=`<span class="rtyg-eyebrow">MIJN DAG · ${['MA','DI','WO','DO','VR','ZA','ZO'][chosen]} ${label()}</span><div class="rtyg-day-summary-grid"><section class="rtyg-day-tile rtyg-day-training"><h3>Mijn Training</h3><p></p><button type="button" data-open="training">Bekijk mijn training</button></section><section class="rtyg-day-tile rtyg-day-food"><h3>Mijn Voeding</h3><p>Maaltijdsuggestie en registratie</p><button type="button" data-open="food">Bekijk</button></section></div>`;
 day.querySelector('.rtyg-day-training p').textContent=kind;
}
function placeMenu(){const nav=document.querySelector('.rtyg-nav'),eyebrow=document.querySelector('main.app > header .rtyg-header-eyebrow')||document.querySelector('main.app > header .green');if(!nav||!eyebrow)return;
 nav.querySelectorAll('button[data-page]:not([data-page="more"])').forEach(b=>b.hidden=true);
 const button=nav.querySelector('[data-page="more"]');if(button){button.textContent='☰';button.setAttribute('aria-label','Menu');button.setAttribute('title','Menu')}
 if(nav.parentElement!==eyebrow)eyebrow.insertBefore(nav,eyebrow.querySelector('.rtyg-account')||null);
}
document.addEventListener('click',e=>{const card=e.target.closest('#rtyg-week-page [data-day]');if(card&&!allowDetail){e.preventDefault();e.stopImmediatePropagation();chosen=[...card.parentElement.querySelectorAll('[data-day]')].indexOf(card);decorate();return}
 const button=e.target.closest('#rtyg-merged-day [data-open]');if(!button)return;
 if(button.dataset.open==='training'){const selected=weekHost()?.querySelectorAll('[data-day]')[chosen];if(selected){const heading=weekHost()?.querySelector('.rtyg-week-heading .rtyg-eyebrow')?.textContent||'';const w=Number(heading.match(/week\s*(\d+)/i)?.[1]);const selector=document.querySelector('.weekSelect');if(w&&selector&&Number(selector.value)!==w){selector.value=String(w);selector.dispatchEvent(new Event('change',{bubbles:true}))}allowDetail=true;try{(weekHost()?.querySelectorAll('[data-day]')[chosen]||selected).click()}finally{allowDetail=false}}}
 else {const foodButton=document.querySelector('#rtyg-today #rtyg-open-nutrition');foodButton?.click();setTimeout(()=>{const w=document.querySelector('.weekSelect')?.value;const weekSelect=document.getElementById('foodWeek'),daySelect=document.getElementById('foodDay');if(weekSelect&&w){weekSelect.value=w;weekSelect.dispatchEvent(new Event('change',{bubbles:true}))}if(daySelect){daySelect.value=String(chosen);daySelect.dispatchEvent(new Event('change',{bubbles:true}))}},0)}
},true);
let pending=false;function update(){if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;placeMenu();decorate()})}
function init(){update();const host=weekHost();if(host)new MutationObserver(update).observe(host,{childList:true,subtree:false});window.addEventListener('rts40:state-changed',update);window.addEventListener('rtyg:sync-ready',update)}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(init,150));else setTimeout(init,150);
})();
