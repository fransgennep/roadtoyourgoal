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
  let intervalSessions=[];
  function ingestIntervals(details){
    const now=Date.now(),seen=new Set(),sessions=[];
    for(const item of Array.isArray(details)?details:[]){
      const id=String(item.id||''),date=Date.parse(item.date);
      if(!id||seen.has(id)||!Number.isFinite(date)||date>now||now-date>56*86400000)continue;
      seen.add(id);
      const d=item.detail||{};
      const raw=Array.isArray(d.lapDTOs)?d.lapDTOs:Array.isArray(d.laps)?d.laps:
        Array.isArray(d.splitSummaries)?d.splitSummaries.flatMap(g=>g.splitData||g.splits||[]):[];
      const laps=raw.map(x=>{
        const distance=Number(x.distance??x.totalDistance),seconds=Number(x.movingDuration??x.duration??x.elapsedDuration);
        return {distance,seconds,pace:seconds/(distance/1000),hr:Number(x.averageHR??x.averageHeartRate)};
      }).filter(x=>x.distance>=600&&x.distance<=2500&&x.seconds>0&&x.pace>=150&&x.pace<=500);
      if(laps.length<3)continue;
      const speeds=laps.map(x=>x.pace).sort((a,b)=>a-b),middle=speeds[Math.floor(speeds.length/2)];
      const work=laps.filter(x=>x.pace<=middle*1.10&&x.pace>=middle*.90);
      if(work.length<3)continue;
      const distances=work.map(x=>x.distance).sort((a,b)=>a-b),rep=distances[Math.floor(distances.length/2)];
      if(work.some(x=>Math.abs(x.distance/rep-1)>.30))continue;
      const pace=work.reduce((n,x)=>n+x.pace,0)/work.length;
      sessions.push({id,date,pace,repMeters:rep,totalMeters:work.reduce((n,x)=>n+x.distance,0),reps:work.length});
    }
    intervalSessions=sessions.sort((a,b)=>b.date-a.date);
    return intervalSessions.length;
  }
  function intervalAdvice(repetitionMeters,totalMeters){
    const rep=Number(repetitionMeters),total=Number(totalMeters);
    if(!(rep>=600&&rep<=2500&&total>=1800))return {available:false,reason:'Trainingsafstand onbekend.'};
    const candidates=intervalSessions.filter(x=>x.repMeters/rep>=.65&&x.repMeters/rep<=1.5&&x.totalMeters/total>=.65&&x.totalMeters/total<=1.6);
    if(!candidates.length)return {available:false,reason:'Geen vergelijkbare Garmin-intervalsessies met bruikbare laps.'};
    // Compare like-for-like sessions. One unusually slow session must not
    // displace an established pace supported by multiple prior sessions.
    const ordered=candidates.slice().sort((a,b)=>a.pace-b.pace);
    const median=ordered[Math.floor((ordered.length-1)/2)].pace;
    const consistent=ordered.filter(x=>Math.abs(x.pace/median-1)<=.12);
    if(candidates.length>=3&&consistent.length<2)return {available:false,reason:'Intervalmetingen spreken elkaar tegen.'};
    if(candidates.length===2&&Math.abs(candidates[0].pace/candidates[1].pace-1)>.12){
      return {available:false,reason:'Twee sterk afwijkende intervalsessies: eerst meer gegevens nodig.'};
    }
    const reference=consistent.length?consistent:ordered;
    const centerBase=reference.reduce((sum,x)=>sum+x.pace,0)/reference.length;
    const best=reference.slice().sort((a,b)=>b.date-a.date)[0];
    const longer=Math.max(0,Math.log(rep/best.repMeters));
    const adjustment=Math.min(18,longer*28);
    const center=centerBase+adjustment;
    return {available:true,fast:fmt(center-5),slow:fmt(center+10),count:reference.length,
      source:`${reference.length} vergelijkbare intervalsessie(s); recent voorbeeld ${best.reps} × ${Math.round(best.repMeters)} m. Een afwijkende dag telt niet zelfstandig door.`,
      confidence:reference.length>=3?'middel':'laag'};
  }
  window.RTYGTrainingEvidence={ingest,summarize,ingestIntervals,intervalAdvice};
  const css=document.createElement('style');css.textContent='#pgTrainingAdvice{border:1px solid #b9dfd0;border-radius:9px;padding:9px 11px;background:#f2faf6;margin:9px 0 0}#pgTrainingAdvice p{font-size:12px;line-height:1.4;margin:4px 0 0;color:#234c42}';document.head.append(css);
})();
