(()=>{'use strict';
let active='';
const names={swap:'Andere training',move:'Verplaatsen',result:'Evaluatie'};
function refresh(){const root=document.querySelector('#trainingDays .dayDetail');if(!root)return;
 const tools=[...root.querySelectorAll('[data-training-tool]')];
 const actions=root.querySelector('.rtyg-training-actions');
 if(!actions)return;
 actions.querySelectorAll('[data-training-open]').forEach(btn=>{const tool=root.querySelector(`[data-training-tool="${btn.dataset.trainingOpen}"]`);btn.hidden=!tool||!tool.textContent.trim();});
 let screen=root.querySelector('.rtyg-training-screen');if(!screen){screen=document.createElement('section');screen.className='rtyg-training-screen';screen.hidden=true;root.append(screen)}
 if(active){const target=root.querySelector(`[data-training-tool="${active}"]`);if(!target||!target.textContent.trim()){active='';screen.hidden=true;root.classList.remove('rtyg-tool-active');return}
 screen.hidden=false;root.classList.add('rtyg-tool-active');screen.replaceChildren();const bar=document.createElement('div');bar.className='rtyg-tool-bar';const back=document.createElement('button');back.type='button';back.textContent='‹ Terug naar Mijn Training';back.dataset.trainingBack='';const heading=document.createElement('h3');heading.textContent=names[active];bar.append(back,heading);screen.append(bar,target);
 }else{root.classList.remove('rtyg-tool-active');screen.hidden=true;tools.forEach(tool=>{if(tool.parentElement===screen)root.insertBefore(tool,screen)})}
}
function close(){active='';refresh()}
document.addEventListener('click',e=>{const open=e.target.closest('[data-training-open]');if(open){active=open.dataset.trainingOpen;refresh();return}if(e.target.closest('[data-training-back]')){close()} });
const observer=new MutationObserver(records=>{if(records.some(r=>r.target.id==='trainingDays')){active='';queueMicrotask(refresh)}});
function init(){const host=document.getElementById('trainingDays');if(host){observer.observe(host,{childList:true});refresh()}window.addEventListener('rts40:state-changed',()=>setTimeout(refresh,0));}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();