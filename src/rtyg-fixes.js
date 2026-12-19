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
  function summarize(options={}){
    const maxHr=Number(options.maxHr);
    if(samples.length<5)return {available:false,count:samples.length,reason:'Minimaal 5 recente trainingen nodig.'};
    const hasMax=maxHr>=130&&maxHr<=225;
    const ordered=samples.slice().sort((a,b)=>a.hr-b.hr);
    const easy=hasMax?samples.filter(a=>a.hr/maxHr>=.55&&a.hr/maxHr<=.78):ordered.slice(0,Math.ceil(ordered.length*.5));
    if(easy.length<4)return {available:false,count:samples.length,reason:'Te weinig vergelijkbare rustige trainingen in de persoonlijke hartslagzone.'};
    const paces=easy.map(a=>a.pace).sort((a,b)=>a-b);
    const median=paces[Math.floor(paces.length/2)];
    const stable=paces.filter(p=>Math.abs(p/median-1)<=.15);
    if(stable.length<4)return {available:false,count:samples.length,reason:'De gemeten tempo’s lopen te sterk uiteen.'};
    const low=stable[Math.floor((stable.length-1)*.2)],high=stable[Math.ceil((stable.length-1)*.8)];
    return {available:true,count:stable.length,easy:{fast:fmt(low),slow:fmt(high),fastSeconds:low,slowSeconds:high},confidence:hasMax&&stable.length>=8?'middel':'laag',
      reason:hasMax?'Afstand, duur en gemiddelde hartslag; 55–78% van opgegeven HFmax, met uitschieters uitgesloten.':'Afstand, duur en de lagere helft van je gemeten gemiddelde hartslagen; zonder HFmax slechts een voorlopige indicatie.'};
  }
  window.RTYGTrainingEvidence={ingest,summarize};
  const css=document.createElement('style');css.textContent='#pgTrainingAdvice{border:1px solid #b9dfd0;border-radius:9px;padding:9px 11px;background:#f2faf6;margin:9px 0 0}#pgTrainingAdvice p{font-size:12px;line-height:1.4;margin:4px 0 0;color:#234c42}';document.head.append(css);
})();
