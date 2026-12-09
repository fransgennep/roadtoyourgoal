(()=>{'use strict';
const labels={swap:'Andere training',move:'Verplaatsen',result:'Evaluatie'};
const patterns={swap:/Andere intervaltraining|Andere tempotraining|Andere training|Dit is een tempotraining/i,move:/^Verplaats(?:en)?$/i,result:/^Resultaat\s/i};
let active=null;
function panel(){return document.querySelector('#trainingDays .dayDetail')}
function candidates(root){return [...root.children].filter(el=>!el.matches('.rtyg-training-screen,.rtyg-training-actions,.dayhead,.rtyg-training-title'))}
function match(el,key){const heads=[...el.querySelectorAll('h2,h3,h4,b,strong')].map(x=>x.textContent.trim());return heads.some(t=>patterns[key].test(t))||patterns[key].test(el.firstElementChild?.textContent?.trim().slice(0,65)||'')}
function prepare(){const r=panel();if(!r)return;
 // Locate existing native functional blocks. Never recreate their controls or event handlers.
 const found={};for(const el of candidates(r)){for(const key of Object.keys(patterns)){if(!found[key]&&match(el,key)){found[key]=el;break}}}
 let nav=r.querySelector(':scope > .rtyg-training-actions');if(!nav){nav=document.createElement('nav');nav.className='rtyg-training-actions';nav.setAttribute('aria-label','Trainingacties');const first=r.querySelector(':scope > .activity');(first||r.querySelector('.rtyg-training-title')||r.querySelector('.dayhead'))?.after(nav)}
 nav.replaceChildren();for(const [key,icon] of Object.entries({swap:'🔄',move:'📅',result:'✅'})){if(!found[key])continue;found[key].dataset.rtygNativeTool=key;const b=document.createElement('button');b.type='button';b.dataset.rtygOpen=key;b.title=labels[key];b.setAttribute('aria-label',labels[key]);b.textContent=icon;nav.append(b)}
 r._rtygTools=found;
}
function close(){const r=panel();if(!r)return;const screen=r.querySelector(':scope > .rtyg-training-screen');if(screen){for(const tool of [...screen.querySelectorAll('[data-rtyg-native-tool]')]){const key=tool.dataset.rtygNativeTool;const anchor=r.querySelector(':scope > .rtyg-training-actions');anchor?.after(tool)}screen.remove()}r.classList.remove('rtyg-tool-active');active=null;prepare()}
function openTool(key){const r=panel();if(!r)return;close();const el=r._rtygTools?.[key];if(!el)return;const screen=document.createElement('section');screen.className='rtyg-training-screen';const bar=document.createElement('div');bar.className='rtyg-tool-bar';const back=document.createElement('button');back.type='button';back.textContent='‹ Terug naar Mijn Training';back.dataset.rtygBack='';const h=document.createElement('h3');h.textContent=labels[key];bar.append(back,h);screen.append(bar,el);r.append(screen);r.classList.add('rtyg-tool-active');active=key}
document.addEventListener('click',e=>{const btn=e.target.closest('[data-rtyg-open]');if(btn){e.preventDefault();e.stopPropagation();openTool(btn.dataset.rtygOpen)}else if(e.target.closest('[data-rtyg-back]')){e.preventDefault();close()}},true);
function init(){const host=document.getElementById('trainingDays');if(!host)return;prepare();new MutationObserver(mutations=>{if(mutations.some(m=>m.target===host)){active=null;prepare()}}).observe(host,{childList:true});window.addEventListener('rts40:state-changed',()=>setTimeout(prepare,0))}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
