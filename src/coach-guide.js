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
}
function toggleTrainingInfo(card){
 const day=[...document.querySelectorAll('#trainingDays .weekDay')].findIndex(b=>b.classList.contains('active'));
 const category=window.RTS40ProfilePlan?.categoriesForDay?.(day)?.[0];
 if(category!=='duurloop')return false;
 let panel=card.querySelector('.rtyg-inline-training-info');
 if(panel){panel.remove();return true;}
 const week=Number(document.querySelector('.weekSelect')?.value)||1;
 panel=document.createElement('section');panel.className='rtyg-inline-training-info';
 panel.style.cssText='margin:12px 0;padding:13px 15px;border:1px solid #cbdde7;border-radius:12px;background:#f5fafc;color:#17364c;line-height:1.5';
 const heading=document.createElement('strong');heading.textContent='Waarom deze training?';panel.append(heading);
 why(category,week).forEach(text=>{const p=document.createElement('p');p.textContent=text;panel.append(p)});
 card.querySelector('.rtyg-six-toolbar')?.after(panel);
 return true;
}
const sections=[
 ["Begin met je profiel","Open Profiel en vul je doel in: wat wil je bereiken, hoeveel train je nu, wat kun je al en op welke dagen wil je welke soorten trainingen doen? Je kiest zelf je trainingsdagen en categorieën."],
 ["Laat een schema maken","Ga daarna naar Schema genereren en laat RoadToYourGoal op basis van jouw profiel een persoonlijke planning maken. Bekijk je weekoverzicht en open een dag om de training te zien."],
 ["Je schema later aanpassen","Veranderen je doel, beschikbare dagen of mogelijkheden? Pas je profiel aan en kies opnieuw Schema genereren of Schema vernieuwen. Controleer het nieuwe voorstel; eerder afgeronde trainingen en registraties horen behouden te blijven."],
 ["Extra training toevoegen","Wil je naast je geplande training iets extra doen? Open de betreffende dag, kies Extra training en haal een activiteit uit de bibliotheek of voer er zelf een in. Een extra training staat los van de hoofdtraining."],
 ["Hoe wordt het hardlooptempo bepaald?","Bij interval- en tempotrainingen gebruikt de app je doelafstand en doeltijd, je bekende prestaties en de soort training om een richttempo te berekenen. Intervalblokken zijn doorgaans sneller dan tempoblokken. De trainingsfase en je feedback kunnen het advies beïnvloeden. Een richttempo is een trainingsadvies, geen garantie of gemeten prestatie."],
 ["Video’s kiezen in Instellingen","Ga naar Instellingen en open de videobibliotheek. Selecteer de video’s die je wilt gebruiken voor bijvoorbeeld Thuis Video Training. De app kan bij het plannen kiezen uit de beschikbare, door jou geselecteerde video’s. Via de thumbnail open je de video."],
 ["Je eigen kracht- en plyometrische oefeningen","In Instellingen kun je de bestaande oefenbibliotheek aanvullen met losse kracht- en plyometrische oefeningen. Je kunt aangeven hoeveel oefeningen je in een training wilt opnemen; de planning gebruikt de beschikbare oefeningen en deze instellingen."],
 ["XP-punten verdienen","Door activiteiten uit te voeren en te registreren kun je XP-punten verzamelen. Daarmee zie je je voortgang en beloningen in de app. XP is een motivatie-element en geen medische of sportwetenschappelijke maat voor fitheid."],
 ["Mijn avonturen","Bij Mijn avonturen kun je je activiteiten en afgelegde afstanden laten meetellen voor virtuele uitdagingen. Zo zie je hoeveel voortgang je hebt geboekt op een avontuur."],
 ["Meetmomenten","Gebruik Meetmomenten om je ontwikkeling op vaste momenten vast te leggen en te vergelijken. Zo kun je naast je trainingen ook veranderingen in je resultaten volgen."],
 ["Waarom deze training?","Bij ondersteunde trainingen kun je Waarom deze training? openen. Daar lees je welke profielgegevens en trainingsprincipes bij het voorstel zijn gebruikt."]
];
function openGuide(){
 document.querySelector('.rtyg-nav .rtyg-more')?.setAttribute('hidden','');
 document.getElementById('rtyg-coach-guide')?.remove();
 const overlay=document.createElement('div');overlay.id='rtyg-coach-guide';overlay.className='rtyg-coach-guide-overlay';
 overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-label','Zo werkt jouw coach');
 overlay.innerHTML=`<article class="rtyg-coach-guide-card"><header><div><small>ROADTOYOURGOAL</small><h2>📖 Zo werkt jouw coach</h2><p>Van je eerste profiel tot je eigen trainingen, voortgang en avonturen.</p></div><button type="button" class="rtyg-coach-close" aria-label="Sluiten">✕</button></header>${sections.map(([h,t])=>`<section><h3>${safe(h)}</h3><p>${safe(t)}</p></section>`).join('')}<button type="button" class="rtyg-coach-done">Terug naar mijn schema</button></article>`;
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
 if(category!=='duurloop')return;
 const label=host.querySelector('.rtyg-focus');if(!label||!host.textContent.includes('km')&&!['interval','tempoloop'].includes(category))return;
 const week=Number(document.querySelector('.weekSelect')?.value)||1,el=document.createElement('details');el.className='rtyg-why-training';
 el.innerHTML='<summary>Waarom deze training?</summary>'+why(category,week).map(t=>`<p>${safe(t)}</p>`).join('');label.append(el);
}
const observer=new MutationObserver(records=>{if(pending)return;if(!records.some(r=>r.target.id==='rtyg-today'||r.target.closest?.('#rtyg-today')))return;pending=true;requestAnimationFrame(()=>{pending=false;decorateDashboard()})});
function boot(){const host=document.getElementById('rtyg-today');if(host)observer.observe(host,{childList:true,subtree:true});decorateTraining()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
window.RTYGCoachGuide={decorateTraining,toggleTrainingInfo,open:openGuide};
})();
