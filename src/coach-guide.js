(()=>{'use strict';
const profile=()=>window.RTS40ProfilePlan?.profile?.()||{};
const safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const goal=p=>p.goalType==='fitness'?'algemene fitheid':`${Number(p.distanceKm)||10} km${p.goalType==='time'&&p.targetTime?' in '+p.targetTime:''}`;
function why(category,week){
 const p=profile(),current=Number(p.currentKm),long=Number(p.longestKm);
 const intro=`Je traint voor ${goal(p)}.`;
 if(category==='duurloop')return [intro,current>0?`Je huidige loopomvang is ${current} km per week.`:'Je huidige loopomvang is nog niet ingevuld; daarom wordt voorzichtig begonnen.',long>0?`Je langste recente duurloop is ${long} km.`:'Je langste recente duurloop is nog niet ingevuld.',`De afstand is berekend voor trainingsweek ${week}, met aandacht voor opbouw en herstel. Een rustige duurloop ondersteunt je aerobe basis.`];
 if(category==='interval'||category==='tempoloop')return [intro,'De hoofdactiviteit wordt voor je gepland. Het richttempo houdt rekening met je doel en je bekende prestaties.','Feedback van eerdere interval- of tempotrainingen kan het richttempo van toekomstige trainingen voorzichtig bijstellen.','Je kunt een passende alternatieve training uit de actieve trainingsbibliotheek kiezen.'];
 return [intro,'Jij kiest de dag en trainingscategorie. RoadToYourGoal vult de hoofdactiviteit in.'];
}
function decorateTraining(){
 const card=document.querySelector('#trainingDays .dayDetail');if(!card)return;
 card.querySelectorAll('.rtyg-why-training').forEach(n=>n.remove());
 const day=[...document.querySelectorAll('#trainingDays .weekDay')].findIndex(b=>b.classList.contains('active'));
 if(day<0)return;
 const category=window.RTS40ProfilePlan?.categoriesForDay?.(day)?.[0];
 if(!['duurloop','interval','tempoloop'].includes(category))return;
 const week=Number(document.querySelector('.weekSelect')?.value)||1;
 const el=document.createElement('details');el.className='rtyg-why-training';
 el.innerHTML='<summary>Waarom deze training?</summary>'+why(category,week).map(t=>`<p>${safe(t)}</p>`).join('');
 const first=card.querySelector('.activity');if(first)first.after(el);else card.append(el);
}
const sections=[
 ['Jouw keuzes','Jij bepaalt op welke dagen je traint en welke trainingscategorie je op die dagen wilt doen. RoadToYourGoal bepaalt de inhoud van de hoofdactiviteit. De app verandert je gekozen dagen en categorieën niet automatisch.'],
 ['Doel en huidige niveau','Voor een snelheidsdoel en een afstandsdoel is de opbouw anders. De app gebruikt je doelafstand, doeltijd (indien van toepassing), huidige loopomvang, langste recente duurloop en bekende prestaties. Ontbrekende gegevens worden niet voorgesteld als gemeten prestaties.'],
 ['Rustige en lange duurlopen','Duurlopen worden in kilometers voorgeschreven, bijvoorbeeld 6 km rustig. De berekening kijkt naar je doel, je huidige kilometers per week, je langste recente duurloop, de trainingsweek en herstelweken. Er zijn geen handmatig te kiezen minuten-duurlopen nodig.'],
 ['Interval en tempoloop','De hoofdtraining en het persoonlijke richttempo worden automatisch voorgeschreven. De bibliotheek is bedoeld voor alternatieve interval- en tempotrainingen. Je kiest zelf of je een alternatief wilt gebruiken; de app toont beschikbare actieve varianten.'],
 ['Hoe leert de coach?','Na een interval- of tempotraining geef je groen, oranje of rood door. Meerdere groene resultaten kunnen toekomstige kwaliteitstrainingen iets versnellen. Rode resultaten kunnen aanleiding geven om voorzichtig te verlichten. Feedback voor interval en tempo wordt afzonderlijk beoordeeld.'],
 ['Wat blijft behouden?','Eerder vastgelegde weken en resultaten blijven bewaard. Je dag- en weekoverzicht gebruiken dezelfde geplande hoofdtraining. XP, Adventures en overige registraties blijven onderdeel van je app.'],
 ['Waarom deze training?','Bij een voorgeschreven hardlooptraining vind je de knop “Waarom deze training?”. Daar lees je welke profielgegevens en trainingsprincipes bij de keuze zijn gebruikt.']
];
function openGuide(){
 document.querySelector('.rtyg-nav .rtyg-more')?.setAttribute('hidden','');
 document.getElementById('rtyg-coach-guide')?.remove();
 const overlay=document.createElement('div');overlay.id='rtyg-coach-guide';overlay.className='rtyg-coach-guide-overlay';
 overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-label','Zo werkt jouw coach');
 overlay.innerHTML=`<article class="rtyg-coach-guide-card"><header><div><small>ROADTOYOURGOAL</small><h2>📖 Zo werkt jouw coach</h2><p>Jouw weekindeling. Een persoonlijk voorgeschreven training.</p></div><button type="button" class="rtyg-coach-close" aria-label="Sluiten">✕</button></header>${sections.map(([h,t])=>`<section><h3>${safe(h)}</h3><p>${safe(t)}</p></section>`).join('')}<button type="button" class="rtyg-coach-done">Terug naar mijn schema</button></article>`;
 document.body.append(overlay);overlay.querySelector('.rtyg-coach-close').focus();
 const close=()=>overlay.remove();overlay.querySelector('.rtyg-coach-close').onclick=close;overlay.querySelector('.rtyg-coach-done').onclick=close;
 overlay.addEventListener('click',e=>{if(e.target===overlay)close()});
}
document.addEventListener('click',e=>{if(e.target.closest('#rtyg-coach-guide-button'))openGuide();});
document.addEventListener('keydown',e=>{if(e.key==='Escape')document.getElementById('rtyg-coach-guide')?.remove()});
// Dashboard is redrawn independently of the week detail. Add explanation to the displayed workout.
let pending=false;
function decorateDashboard(){const host=document.getElementById('rtyg-today');if(!host||host.querySelector('.rtyg-why-training'))return;
 const p=profile(),date=new Date(),day=(date.getDay()+6)%7,category=p.schedule?.[day]?.[0];
 if(!['duurloop','interval','tempoloop'].includes(category))return;
 const label=host.querySelector('.rtyg-focus');if(!label||!host.textContent.includes('km')&&!['interval','tempoloop'].includes(category))return;
 const week=Number(document.querySelector('.weekSelect')?.value)||1,el=document.createElement('details');el.className='rtyg-why-training';
 el.innerHTML='<summary>Waarom deze training?</summary>'+why(category,week).map(t=>`<p>${safe(t)}</p>`).join('');label.append(el);
}
const observer=new MutationObserver(records=>{if(pending)return;if(!records.some(r=>r.target.id==='rtyg-today'||r.target.closest?.('#rtyg-today')))return;pending=true;requestAnimationFrame(()=>{pending=false;decorateDashboard()})});
function boot(){const host=document.getElementById('rtyg-today');if(host)observer.observe(host,{childList:true,subtree:true});decorateTraining();decorateDashboard()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
window.RTYGCoachGuide={decorateTraining,open:openGuide};
})();
