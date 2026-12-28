/* One read-only status resolver for week, rewards and coach. */
(()=>{'use strict';
const parse=v=>{if(typeof v!=='string')return v;try{return JSON.parse(v)}catch{return v}};
const get=k=>{const results=window.RTS40State?.get?.()?.results||{};return parse(Object.prototype.hasOwnProperty.call(results,k)?results[k]:localStorage.getItem(k))};
const rest=a=>!Array.isArray(a)||!a.some(x=>x&&!/^(rust|geen activiteit)/i.test(String(x)));
const date=(w,d)=>{const p=window.RTS40ProfilePlan?.profile?.()||{};if(!p.startDate)return null;const t=new Date(p.startDate+'T12:00:00');if(!Number.isFinite(+t))return null;t.setDate(t.getDate()-((t.getDay()+6)%7)+7*(w-1)+d);return t};
const extra=(w,d)=>{const t=date(w,d);if(!t)return [];const key='extra-activity-'+[t.getFullYear(),String(t.getMonth()+1).padStart(2,'0'),String(t.getDate()).padStart(2,'0')].join('-');const data=get(key)||window.RTS40State?.get?.()?.preferences?.[key];const a=parse(data);return Array.isArray(a)?a:[]};
function resolve(w,d,acts){if(!Number.isInteger(w)||w<1||!Number.isInteger(d)||d<0||d>6)return 'none';
 const additions=extra(w,d),active=!rest(acts)||additions.length>0;
 if(!active)return 'rest';
 if(get(`act-${w}-${d}-0`)===true)return 'done';
  // An extra completed workout must not mark an unfinished planned workout as done.
  if(rest(acts)&&additions.some(x=>x?.completed===true))return 'done';
 const feedback=get(`tempo-feedback-${w}-${d}`);if(feedback?.saved===true&&!!feedback.rating)return 'done';
 if(get(`rtyg.skip.${w}-${d}`)===true||get(`rtyg.skip.${w}-${d}-0`)===true)return 'skipped';
 const t=date(w,d);if(!t)return 'planned';t.setHours(0,0,0,0);const now=new Date();now.setHours(0,0,0,0);
 return t<now?'missed':'planned';}
window.RTYGTrainingStatus={resolve,date,extra};
})();
