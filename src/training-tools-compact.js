(()=>{'use strict';
// Replace only the compact training tools module. No plan, Garmin import, or result logic changes.
const host=document.getElementById('trainingDays');
if(!host)return;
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

(()=>{'use strict';
const host=document.getElementById('trainingDays');if(!host)return;
const descriptions={
 strength:['Krachttraining','Kracht ondersteunt spierkracht, stabiliteit en belastbaarheid voor het hardlopen.','Voer herhalingen gecontroleerd uit met goede techniek. Stop of verlaag de belasting bij pijn.','Gebruik de oefeningen, sets en herhalingen die in deze training zijn voorgeschreven.'],
 plyo:['Plyometrische training','Plyometrie richt zich op snelle krachtontwikkeling, coördinatie en landingscontrole.','Kies kwaliteit boven snelheid en neem voldoende rust tussen sprongen.','Houd de voorgeschreven aantallen aan en voorkom extra sprongvolume bij vermoeidheid.'],
 home:['Thuistraining','Thuistraining ondersteunt kracht, mobiliteit en rompstabiliteit.','Beweeg gecontroleerd en pas de moeilijkheid aan je huidige niveau aan.','Volg de gekozen oefeningen of video, inclusief pauzes.'],
 walk:['Wandelen','Wandelen kan lichte beweging en actief herstel bieden.','Wandel ontspannen op praattempo, tenzij de training anders voorschrijft.','Volg de geplande duur of afstand.'],
 bike:['Fietsen','Fietsen kan de duurconditie ondersteunen met minder loopimpact.','Houd een rustige, gelijkmatige inspanning aan, tenzij anders gepland.','Volg de geplande duur of afstand.']
};
function getContext(card){
 const week=Number(document.querySelector('.weekSelect')?.value);
 const day=[...document.querySelectorAll('.weekDay')].findIndex(x=>x.getAttribute('aria-pressed')==='true'||x.classList.contains('active'));
 let planned=[];
 try{if(Number.isInteger(week)&&day>=0&&typeof window.plan==='function')planned=window.plan(week)?.[day]||[]}catch{}
 const text=(planned.join(' ')+' '+(card.querySelector('.activity')?.textContent||'')).toLowerCase();
 const kind=/plyometr/.test(text)?'plyo':/kracht/.test(text)?'strength':/thuis.?video|thuis.?training|home.?workout/.test(text)?'home':/wandelen|wandeling/.test(text)?'walk':/fietsen|fiets|wielrennen/.test(text)?'bike':null;
 return {kind,planned};
}
function toggleInfo(card,kind,planned){
 let panel=card.querySelector('[data-rtyg-universal-info]');
 if(panel){panel.hidden=!panel.hidden;return}
 const [title,goal,intensity,prescription]=descriptions[kind];
 panel=document.createElement('section');panel.dataset.rtygUniversalInfo='';
 panel.style.cssText='margin:12px 0;padding:14px 16px;border:1px solid #cbdde7;border-radius:12px;background:#f5fafc;color:#17364c;line-height:1.5';
 const heading=document.createElement('h4');heading.textContent='ⓘ '+title;
 const add=(label,value)=>{const p=document.createElement('p');const b=document.createElement('strong');b.textContent=label+': ';p.append(b,document.createTextNode(value));panel.append(p)};
 panel.append(heading);
 if(planned.length)add('Geplande training',planned.join(' · '));
 add('Doel',goal);add('Intensiteit en uitvoering',intensity);add('Duur en oefeningen',prescription);
 add('Let op','Dit is trainingsuitleg, geen automatische beoordeling van je prestatie.');
 card.querySelector('.rtyg-six-toolbar')?.after(panel);
}
function tidy(){
 const card=host.querySelector('.dayDetail');if(!card)return;
 const bar=card.querySelector('.rtyg-six-toolbar');if(!bar)return;
 const buttons=[...bar.children].filter(el=>el.tagName==='BUTTON');
 const info=buttons.find(b=>/tempo|informatie|berekend|info/i.test((b.title||'')+' '+(b.getAttribute('aria-label')||'')))||buttons[3];
 if(info){info.disabled=false;info.removeAttribute('aria-disabled');}
 const garmin=buttons.find(b=>/garmin/i.test((b.title||'')+' '+(b.getAttribute('aria-label')||'')))||buttons[4];
 if(garmin&&buttons.length>=6)garmin.remove();
}
// Capture the info button before the existing running-only handler, but never intercept running sessions.
host.addEventListener('click',e=>{
 const button=e.target.closest?.('.rtyg-six-toolbar > button');if(!button)return;
 const label=((button.title||'')+' '+(button.getAttribute('aria-label')||'')).toLowerCase();
 if(!/tempo|informatie|berekend|info/.test(label)&&!['ⓘ','ℹ','ℹ️'].includes(button.textContent.trim()))return;
 const card=button.closest('.dayDetail');if(!card)return;
 const {kind,planned}=getContext(card);if(!kind)return;
 e.preventDefault();e.stopImmediatePropagation();toggleInfo(card,kind,planned);
},true);
let scheduled=false;new MutationObserver(()=>{if(scheduled)return;scheduled=true;requestAnimationFrame(()=>{scheduled=false;tidy()})}).observe(host,{childList:true,subtree:true});tidy();
})();
