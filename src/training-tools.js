(()=>{'use strict';
const labels={swap:'Andere training',move:'Verplaatsen',result:'Evaluatie'};
let active=null,originalParent=null,originalNext=null,opened=null;
function root(){return document.querySelector('#trainingDays .dayDetail')}
function tools(r){return [...r.querySelectorAll('[data-training-tool]')]}
function reset(){if(opened&&originalParent){originalParent.insertBefore(opened,originalNext?.parentNode===originalParent?originalNext:null)}opened=null;originalParent=null;originalNext=null;active=null;const r=root();r?.classList.remove('rtyg-tool-active');r?.querySelector('.rtyg-training-screen')?.remove()}
function decorate(){const r=root();if(!r)return;
 let toolbar=r.querySelector('.rtyg-training-actions');if(!toolbar){toolbar=document.createElement('nav');toolbar.className='rtyg-training-actions';toolbar.setAttribute('aria-label','Training beheren');r.querySelector('.activity')?.after(toolbar)}
 toolbar.replaceChildren();for(const [id,icon] of Object.entries({swap:'🔄',move:'📅',result:'✅'})){const tool=r.querySelector(`[data-training-tool="${id}"]`);if(!tool||!tool.textContent.trim())continue;const btn=document.createElement('button');btn.type='button';btn.dataset.trainingOpen=id;btn.title=labels[id];btn.setAttribute('aria-label',labels[id]);btn.textContent=icon;toolbar.append(btn)}
}
function open(id){const r=root(),tool=r?.querySelector(`[data-training-tool="${id}"]`);if(!tool)return;reset();active=id;originalParent=tool.parentNode;originalNext=tool.nextSibling;opened=tool;
 const screen=document.createElement('section');screen.className='rtyg-training-screen';const back=document.createElement('button');back.type='button';back.dataset.trainingBack='';back.textContent='‹ Terug naar Mijn Training';const title=document.createElement('h3');title.textContent=labels[id];const bar=document.createElement('div');bar.className='rtyg-tool-bar';bar.append(back,title);screen.append(bar,tool);r.append(screen);r.classList.add('rtyg-tool-active');screen.scrollIntoView({block:'nearest'});
}
function menu(){const nav=document.querySelector('.rtyg-nav'),account=document.getElementById('rtyg-account');if(!nav||!account)return;const row=account.parentElement;if(nav.parentElement!==row||nav.nextElementSibling!==account)row.insertBefore(nav,account);row.classList.add('rtyg-header-actions');const btn=nav.querySelector('[data-page="more"]');if(btn){btn.textContent='☰';btn.title='Menu';btn.setAttribute('aria-label','Menu')} }
document.addEventListener('click',e=>{const button=e.target.closest('[data-training-open]');if(button){e.preventDefault();open(button.dataset.trainingOpen)}else if(e.target.closest('[data-training-back]')){e.preventDefault();reset();decorate()} });
function init(){const host=document.getElementById('trainingDays');if(host){new MutationObserver(records=>{if(records.some(x=>x.target===host)){reset();decorate()}}).observe(host,{childList:true});decorate()}menu();let n=0;const interval=setInterval(()=>{menu();if(++n>20)clearInterval(interval)},500);window.addEventListener('rts40:state-changed',()=>setTimeout(decorate,0))}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
