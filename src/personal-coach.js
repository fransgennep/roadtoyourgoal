/* Deterministic, evidence-based coach; never edits plans or health data. */
(()=>{'use strict';
function insight(){if(window.RTYGPlanHydration!=='ready')return null;
 const p=window.RTS40ProfilePlan?.profile?.()||{};const status=window.RTYGTrainingStatus;if(!p.startDate||!status)return null;
 const weeks=Math.min(104,Math.max(1,Number(p.weeks)||12)),past=[];
 for(let w=1;w<=weeks;w++){const plan=window.RTYGGetDisplayedPlan?.(w)||window.RTS40ProfilePlan?.plan?.(w)||[];
 for(let d=0;d<7;d++){const t=status.date(w,d);if(!t||t>new Date())continue;const a=plan[d]||[];const s=status.resolve(w,d,a);if(s==='rest'||s==='none')continue;past.push({w,d,t,s});}}
 past.sort((a,b)=>b.t-a.t);const recent=past.slice(0,4);if(!recent.length)return {title:'Jouw persoonlijke coach',text:'Je eerste trainingen staan klaar. Na je eerste resultaten krijg je hier persoonlijke inzichten.'};
 const done=recent.filter(x=>x.s==='done').length;
 const upcoming=[];const now=new Date();now.setHours(0,0,0,0);
 for(let w=1;w<=weeks;w++)for(let d=0;d<7;d++){
  const date=status.date(w,d);if(!date||date<now)continue;
  const acts=window.RTYGGetDisplayedPlan?.(w)?.[d]||window.RTS40ProfilePlan?.plan?.(w)?.[d]||[];
  if(acts.some(x=>x&&!/^(rust|geen activiteit)/i.test(String(x)))&&status.resolve(w,d,acts)!=='done')upcoming.push({date,label:String(acts[0]||''),w,d});
 }
 upcoming.sort((a,b)=>a.date-b.date);
 const next=upcoming[0];
 let message=`${done} van je laatste ${recent.length} trainingen afgerond.`;
 const feedback=recent.map(x=>{try{const key=`tempo-feedback-${x.w}-${x.d}`;const raw=window.RTS40State?.get?.()?.results?.[key]??localStorage.getItem(key);return typeof raw==='string'?JSON.parse(raw):raw}catch{return null}}).find(x=>x?.saved&&x.rating);
 if(feedback?.rating==='red')message+=' Je laatste tempotraining werd als zwaar beoordeeld. Geef herstel prioriteit.';
 else if(feedback?.rating==='green')message+=' Je laatste tempotraining werd als goed haalbaar beoordeeld.';
 if(next){const day=new Intl.DateTimeFormat('nl-NL',{weekday:'long',day:'numeric',month:'short'}).format(next.date);message+=` Volgende training: ${next.label} op ${day}.`;
  const prior=recent.find(x=>x.s==='done');if(prior&&Math.abs(next.date-prior.t)<2*86400000&&/interval|tempo|kracht|plyometr/i.test(next.label))message+=' Let op de korte hersteltijd tussen inspanningen.';
 }else message+=' Er staan momenteel geen open trainingen in je schema.';
 return {title:'Jouw persoonlijke coach',text:message+(goal?' '+goal:'')};}
function render(){const host=document.getElementById('rtyg-week-page');if(!host)return;const info=insight();let card=host.querySelector('#rtyg-personal-coach');if(!info){card?.remove();return}
 const anchor=host.querySelector('.rtyg-week-details');if(!anchor)return;
 if(!card){card=document.createElement('section');card.id='rtyg-personal-coach';card.className='rtyg-coach-insight';card.innerHTML='<div class="rtyg-coach-insight-head"><span aria-hidden="true">💡</span><strong></strong></div><p></p>';anchor.after(card)}
 if(card.querySelector('p').textContent!==info.text){card.querySelector('strong').textContent=info.title;card.querySelector('p').textContent=info.text;}}
let queued=false;function queue(){if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;render()})}
function init(){const host=document.getElementById('rtyg-week-page');if(host)new MutationObserver(queue).observe(host,{childList:true});queue()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
window.addEventListener('rtyg:sync-ready',queue);window.addEventListener('rts40:state-changed',queue);window.addEventListener('rtyg:plan-updated',queue);window.addEventListener('rtyg:week-rendered',queue);
})();

(()=>{const s=document.createElement('style');s.textContent=`#rtyg-personal-coach{margin:12px 0;padding:13px 15px;border:1px solid #c9e4d9;border-radius:13px;background:#f2faf6;color:#153b34}#rtyg-personal-coach .rtyg-coach-insight-head{display:flex;align-items:center;gap:8px;font-size:14px}#rtyg-personal-coach p{font-size:13px;line-height:1.55;margin:8px 0 0}`;document.head.append(s)})();
