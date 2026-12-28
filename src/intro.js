(()=>{'use strict';
// Intro runs on every fresh page load. Browser autoplay rules still apply.
let introAudio=null;
function playChime(){
 try{
  const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;
  const ctx=new Audio();introAudio=ctx;const melody=[392,494,587,784,740,659,587,659,784,988,880,784,988,1175,1319,1568];
  melody.forEach((freq,i)=>{const t=ctx.currentTime+i*.31;
   for(const [wave,volume] of [['triangle',.045],['sine',.018]]){
    const osc=ctx.createOscillator(),gain=ctx.createGain();osc.type=wave;osc.frequency.setValueAtTime(freq,t);
    gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(volume,t+.025);gain.gain.exponentialRampToValueAtTime(.0001,t+.27);
    osc.connect(gain).connect(ctx.destination);osc.start(t);osc.stop(t+.29);
   }
   if(i%4===0){const bass=ctx.createOscillator(),g=ctx.createGain();bass.type='sine';bass.frequency.value=freq/2;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.03,t+.03);g.gain.exponentialRampToValueAtTime(.0001,t+.4);bass.connect(g).connect(ctx.destination);bass.start(t);bass.stop(t+.41)}
  });setTimeout(()=>{ctx.close().catch(()=>{});if(introAudio===ctx)introAudio=null},5900);
  // If autoplay was blocked, keep the button available for a user gesture.
  if(ctx.state==='suspended')ctx.resume().catch(()=>{});
 }catch(e){console.warn('Intro audio unavailable',e)}
}
let introStarted=false;
function init(){
 // Only show once the dashboard exists; never block login or app hydration.
 let tries=0;const wait=setInterval(()=>{if(!document.getElementById('rtyg-week-page')){if(++tries>80)clearInterval(wait);return}clearInterval(wait);if(!introStarted&&!document.getElementById('rtyg-intro')){introStarted=true;show()}},100);
}
function show(){const layer=document.createElement('div');layer.id='rtyg-intro';layer.setAttribute('role','dialog');layer.setAttribute('aria-label','RoadToYourGoal opening');layer.innerHTML=`<div class="rtyg-intro-scene"><img src="intro-runner.png" alt="Hardloper op weg naar de top"><h1>ROAD TO YOUR GOAL</h1><p>Elke stap brengt je verder.</p><div class="rtyg-intro-actions"><button type="button" data-sound aria-label="Geluid uit" title="Geluid uit">🔊</button></div></div>`;document.body.append(layer);
 let ended=false;const finish=()=>{if(ended)return;ended=true;clearTimeout(timer);if(introAudio){introAudio.close().catch(()=>{});introAudio=null;}layer.classList.add('rtyg-intro-out');setTimeout(()=>layer.remove(),300);if(!document.getElementById('rtyg-personal-library')&&!document.getElementById('pgModal')&&!document.querySelector('[role=dialog]:not(#rtyg-intro)')&&!document.querySelector('[data-rtyg-page=configuration]')){document.body.dataset.rtygPage='week';document.querySelector('#rtyg-week-page')?.scrollIntoView({block:'start',behavior:'instant'});}};
 let muted=false;const sound=layer.querySelector('[data-sound]');sound.addEventListener('click',()=>{muted=!muted;sound.textContent=muted?'🔇':'🔊';sound.setAttribute('aria-label',muted?'Geluid aan':'Geluid uit');sound.title=sound.getAttribute('aria-label');if(muted&&introAudio){introAudio.close().catch(()=>{});introAudio=null;}else if(!muted)playChime();});
 const timer=setTimeout(finish,6000);try{playChime()}catch{}
}
const css=document.createElement('style');css.textContent=`#rtyg-intro{position:fixed;inset:0;z-index:200000;background:#071b30;color:#fff;display:grid;place-items:center;padding:20px;transition:opacity .3s}#rtyg-intro.rtyg-intro-out{opacity:0;pointer-events:none}.rtyg-intro-scene{text-align:center;width:min(440px,100%)}.rtyg-intro-scene img{width:min(65vw,280px);height:auto;border-radius:24%;animation:rtyg-climb 4.1s ease-out both;filter:drop-shadow(0 14px 28px #0005)}.rtyg-intro-scene h1{font-size:clamp(23px,6vw,34px);letter-spacing:2px;margin:20px 0 8px;animation:rtyg-title .8s 4s both}.rtyg-intro-scene p{color:#b9e7d2;font-size:14px;animation:rtyg-title .8s 4.3s both}.rtyg-intro-actions{display:flex;justify-content:center;gap:12px;margin-top:12px}.rtyg-intro-actions button{border:1px solid #6b9d94;background:#143f4a;color:white;border-radius:10px;padding:7px 10px;cursor:pointer;font-size:18px}@keyframes rtyg-climb{0%{transform:translateY(70px) scale(.82);opacity:.3}55%{transform:translateY(-14px) scale(1.04);opacity:1}100%{transform:translateY(0) scale(1);opacity:1}}@keyframes rtyg-title{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}@media(prefers-reduced-motion:reduce){#rtyg-intro *{animation:none!important}}`;document.head.append(css);
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>{init();
// Keep the setup screen out of sight while configuration is open.
const onboardingPolish=document.createElement('style');
onboardingPolish.textContent=`body:has(#rtyg-personal-library) #rtyg-onboarding,body:has(#rtyg-personal-library) #rtyg-welcome-setup{visibility:hidden!important}#rtyg-week-page .rtyg-clean-row.rtyg-future-rest .rtyg-clean-status{visibility:hidden!important}`;
document.head.append(onboardingPolish);
function refreshSetup(){
 const modal=document.getElementById('rtyg-personal-library');
 if(modal){
  const note=modal.querySelector('p');
  if(note&&!note.dataset.rtygDefaultsHelp){note.dataset.rtygDefaultsHelp='1';note.textContent='Kies alleen de trainingstypes die je in je profiel hebt opgegeven. Wil je de standaardinstellingen van RoadToYourGoal gebruiken? Laat de voorgeselecteerde oefeningen staan en kies Configuratie opslaan.';}
 }
 const today=new Date();today.setHours(0,0,0,0);
 document.querySelectorAll('#rtyg-week-page .rtyg-clean-row').forEach(row=>{
  const rest=/(?:Rust\s*\/\s*herstel)/i.test(row.querySelector('.rtyg-clean-activity strong')?.textContent||'');
  const iso=row.querySelector('[data-daily-hc][data-date]')?.getAttribute('data-date');
  const date=iso&&/^\d{4}-\d{2}-\d{2}$/.test(iso)?new Date(iso+'T00:00:00'):null;
  const future=!!(rest&&date&&!Number.isNaN(+date)&&date>=today);
  if(row.classList.contains('rtyg-future-rest')!==future)row.classList.toggle('rtyg-future-rest',future);
 });
}
let refreshQueued=false;
const setupObserver=new MutationObserver(()=>{if(refreshQueued)return;refreshQueued=true;queueMicrotask(()=>{refreshQueued=false;refreshSetup()})});
setupObserver.observe(document.body,{subtree:true,childList:true});
refreshSetup();
});else {init();
// Keep the setup screen out of sight while configuration is open.
const onboardingPolish=document.createElement('style');
onboardingPolish.textContent=`body:has(#rtyg-personal-library) #rtyg-onboarding,body:has(#rtyg-personal-library) #rtyg-welcome-setup{visibility:hidden!important}#rtyg-week-page .rtyg-clean-row.rtyg-future-rest .rtyg-clean-status{visibility:hidden!important}`;
document.head.append(onboardingPolish);
function refreshSetup(){
 const modal=document.getElementById('rtyg-personal-library');
 if(modal){
  const note=modal.querySelector('p');
  if(note&&!note.dataset.rtygDefaultsHelp){note.dataset.rtygDefaultsHelp='1';note.textContent='Kies alleen de trainingstypes die je in je profiel hebt opgegeven. Wil je de standaardinstellingen van RoadToYourGoal gebruiken? Laat de voorgeselecteerde oefeningen staan en kies Configuratie opslaan.';}
 }
 const today=new Date();today.setHours(0,0,0,0);
 document.querySelectorAll('#rtyg-week-page .rtyg-clean-row').forEach(row=>{
  const rest=/(?:Rust\s*\/\s*herstel)/i.test(row.querySelector('.rtyg-clean-activity strong')?.textContent||'');
  const iso=row.querySelector('[data-daily-hc][data-date]')?.getAttribute('data-date');
  const date=iso&&/^\d{4}-\d{2}-\d{2}$/.test(iso)?new Date(iso+'T00:00:00'):null;
  const future=!!(rest&&date&&!Number.isNaN(+date)&&date>=today);
  if(row.classList.contains('rtyg-future-rest')!==future)row.classList.toggle('rtyg-future-rest',future);
 });
}
let refreshQueued=false;
const setupObserver=new MutationObserver(()=>{if(refreshQueued)return;refreshQueued=true;queueMicrotask(()=>{refreshQueued=false;refreshSetup()})});
setupObserver.observe(document.body,{subtree:true,childList:true});
refreshSetup();
}
})();