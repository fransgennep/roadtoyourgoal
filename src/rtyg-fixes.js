/* RoadToYourGoal: evidence-based training observations, no race requirement.
   Deliberately never changes training plans or saves health data to local storage. */
(() => {
  'use strict';
  const cutoffDays=56;
  const fmt=seconds=>{const s=Math.round(seconds);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
  let samples=[];
  function ingest(activities){
    const now=Date.now();
    samples=(Array.isArray(activities)?activities:[]).filter(a=>{
      const date=new Date(a.date).getTime(),km=Number(a.distance)/1000,sec=Number(a.seconds),hr=Number(a.hrAvg);
      return a.id&&Number.isFinite(date)&&date<=now&&now-date<=cutoffDays*86400000&&km>=3&&km<=35&&sec/km>=165&&sec/km<=900&&hr>=80&&hr<=205;
    }).map(a=>({id:String(a.id),pace:Number(a.seconds)/(Number(a.distance)/1000),hr:Number(a.hrAvg),date:new Date(a.date).getTime()}));
    samples=[...new Map(samples.map(a=>[a.id,a])).values()];
  }
  function summarize(){
    if(samples.length<4)return {available:false,count:samples.length};
    const ordered=samples.slice().sort((a,b)=>a.hr-b.hr);
    // Lower-heart-rate observations are the safest reference for easy effort.
    // Do not infer interval or threshold pace from whole-activity averages.
    const easy=ordered.slice(0,Math.max(3,Math.ceil(ordered.length*.5)));
    const paces=easy.map(a=>a.pace).sort((a,b)=>a-b);
    const median=paces[Math.floor(paces.length/2)];
    const stable=paces.filter(p=>Math.abs(p/median-1)<=.18);
    if(stable.length<3)return {available:false,count:samples.length};
    const low=stable[Math.max(0,Math.floor(stable.length*.2))],high=stable[Math.min(stable.length-1,Math.ceil(stable.length*.8))];
    return {available:true,count:samples.length,easy:{fast:fmt(low),slow:fmt(high)},confidence:samples.length>=8?'middel':'laag'};
  }
  window.RTYGTrainingEvidence={ingest,summarize};
  const css=document.createElement('style');css.textContent='#pgTrainingAdvice{border:1px solid #b9dfd0;border-radius:10px;padding:10px 12px!important;background:#f2faf6;margin:8px 0!important}#pgTrainingAdvice p{font-size:12px;line-height:1.4;margin:5px 0;color:#234c42}';document.head.append(css);
})();
