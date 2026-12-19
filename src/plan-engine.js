(()=>{'use strict';
const GOALS={first5k:{name:'Eerste 5 km',dist:5,quality:0,long:5},fiveK:{name:'Snellere 5 km',dist:5,quality:2,long:11},tenKFinish:{name:'10 km uitlopen',dist:10,quality:1,long:12},tenK:{name:'Snellere 10 km',dist:10,quality:2,long:16},half:{name:'Halve marathon',dist:21.1,quality:2,long:23},marathon:{name:'Marathon',dist:42.2,quality:2,long:34},trail50:{name:'50 km trail',dist:50,quality:1,long:38},ultra:{name:'50 mijl / 100 km',dist:80,quality:1,long:48},fitness:{name:'Algemene fitheid',dist:0,quality:1,long:14}};
const lib={
 fiveK:[['10 × 1 min','I'],['8 × 400 m','R'],['5 × 3 min','I'],['3 × 6 min','T'],['6 × 600 m','I'],['5 × 1 km','I'],['3 × 8 min','T'],['12 × 400 m','R'],['6 × 800 m','I'],['5 × 1 km','I'],['3 × 1 km','I'],['6 × 400 m','R']],
 tenK:[['6 × 3 min','I'],['5 × 1 km','I'],['4 × 5 min','T'],['6 × 600 m','I'],['3 × 8 min','T'],['6 × 1 km','I'],['4 × 6 min','T'],['12 × 400 m','R'],['3 × 2 km','T'],['5 × 1200 m','I'],['6 × 1 km','I'],['5 × 800 m','I']],
 half:[['4 × 5 min','T'],['5 × 1 km','I'],['3 × 8 min','T'],['6 × 600 m','I'],['4 × 8 min','T'],['3 × 2 km','T'],['5 × 6 min','T'],['10 × 400 m','R'],['3 × 10 min','T'],['2 × 15 min','T'],['4 × 1 km','I'],['3 × 5 min','T']],
 marathon:[['3 × 8 min','T'],['5 × 1 km','I'],['2 × 15 min','T'],['6 × 600 m','I'],['3 × 12 min','T'],['4 × 2 km','T'],['2 × 20 min','T'],['8 × 400 m','R'],['3 × 3 km','M'],['2 × 5 km','M'],['3 × 8 min','T'],['4 × 5 min','T']],
 trail:[['8 × 2 min heuvelop','I'],['6 × 4 min heuvelop','T'],['5 × 5 min heuvelop','T'],['6 × 2 min heuvelop','I'],['4 × 8 min heuvelop','T'],['3 × 12 min heuvelop','T'],['6 × 5 min heuvelop','T'],['8 × 90 sec heuvelop','I'],['4 × 10 min heuvelop','T'],['3 × 15 min heuvelop','T'],['4 × 6 min heuvelop','T'],['6 × 2 min heuvelop','I']],
 fitness:[['8 × 1 min','I'],['6 × 2 min','I'],['4 × 4 min','T'],['6 × 1 min','I'],['5 × 4 min','T'],['4 × 5 min','T'],['3 × 8 min','T'],['8 × 1 min','I'],['5 × 5 min','T'],['4 × 6 min','T'],['3 × 8 min','T'],['6 × 2 min','I']]
};
function profile(){return window.RTS40State?.get?.().profile||{}}
function goal(p=profile()){if(p.goalKey&&GOALS[p.goalKey])return p.goalKey;if(p.goalType==='fitness')return'fitness';if(p.terrain==='trail'&&p.distanceKm>=70)return'ultra';if(p.terrain==='trail'&&p.distanceKm>=42)return'trail50';if(p.distanceKm>=40)return'marathon';if(p.distanceKm>=18)return'half';if(p.distanceKm>=8)return p.goalType==='time'?'tenK':'tenKFinish';if(p.distanceKm>0)return p.goalType==='time'?'fiveK':'first5k';return'fitness'}
function secs(v){const a=String(v||'').split(':').map(Number);return a.length===3?a[0]*3600+a[1]*60+a[2]:a.length===2?a[0]*60+a[1]:0}
function pace(s){s=Math.round(s);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}
// Accepted profile performances only. Segment bests are treated as provisional, not race PBs.
const PERFORMANCE_DISTANCES={pr1k:1,prMile:1.609344,pr3k:3,pr5k:5,pr10k:10,prHalf:21.0975,prMarathon:42.195};
function performance(p=profile()){
 const observations=[];
 for(const [key,km] of Object.entries(PERFORMANCE_DISTANCES)){
  const t=secs(p[key]);if(t>0&&t/km>=125&&t/km<=1200){
   const projected10=t*Math.pow(10/km,1.06);
   observations.push({key,km,time:t,projected10,weight:km<2?.35:km<5?.7:km>21? .65:1});
  }
 }
 if(!observations.length)return {available:false,confidence:'none',observations:[],pace10:null};
 // Robust weighted median limits a single unusually fast or slow Garmin segment.
 const sorted=observations.slice().sort((a,b)=>a.projected10-b.projected10);
 const total=sorted.reduce((v,x)=>v+x.weight,0);let sum=0,median=sorted.at(-1).projected10;
 for(const x of sorted){sum+=x.weight;if(sum>=total/2){median=x.projected10;break}}
 const accepted=sorted.filter(x=>Math.abs(x.projected10/median-1)<=.18);
 const weight=accepted.reduce((v,x)=>v+x.weight,0);
 const estimate=accepted.reduce((v,x)=>v+x.projected10*x.weight,0)/weight;
 const range=sorted.at(-1).projected10/sorted[0].projected10-1;
 return {available:true,confidence:accepted.length>=2&&range<.12?'medium':'low',observations,pace10:estimate/10,projected10:estimate,excluded:sorted.length-accepted.length};
}
function loadCapacity(p=profile(),week=1){
 const base=Number(p.currentKm),longest=Number(p.longestKm),frequency=Number(p.runsPerWeek);
 if(!(base>0))return {available:false,weeklyKm:null,longKm:null,reason:'Geen betrouwbare weekomvang ingevuld'};
 const w=Math.max(1,Math.min(30,Math.floor(Number(week)||1)));
 const recovery=w%4===0?.85:1;
 const weekly=base*Math.pow(1.035,w-1)*recovery;
 // Long run stays proportional to weekly volume, and cannot leap beyond recent experience.
 const longBase=longest>0?Math.min(longest,base*.45):base*.3;
 const longKm=Math.min(weekly*.4,longBase*Math.pow(1.04,w-1)*recovery);
 return {available:true,weeklyKm:+weekly.toFixed(1),longKm:+Math.max(2,longKm).toFixed(1),frequency:frequency||null,reason:'Voorzichtige opbouw op basis van opgegeven weekomvang'};
}
function currentPace(p=profile()){if(p.recentRaceTime&&p.recentRaceDistance)return secs(p.recentRaceTime)/p.recentRaceDistance;const estimate=performance(p);if(estimate.available)return estimate.pace10;if(p.pr10k)return secs(p.pr10k)/10;if(p.targetTime&&p.distanceKm)return secs(p.targetTime)/p.distanceKm;return 360}
function goalPace(p=profile()){return p.targetTime&&p.distanceKm?secs(p.targetTime)/p.distanceKm:currentPace(p)}
function vdot(distanceKm,timeSec){const t=timeSec/60,v=distanceKm*1000/t,vo2=-4.60+.182258*v+.000104*v*v,f=.8+.1894393*Math.exp(-.012778*t)+.2989558*Math.exp(-.1932605*t);return vo2/f}
function velocity(vo2){return(-.182258+Math.sqrt(.182258**2-4*.000104*(-4.60-vo2)))/(2*.000104)}
function zonePace(zone,p=profile()){const cp=currentPace(p),vd=vdot(p.recentRaceDistance||10,secs(p.recentRaceTime||p.pr10k)||cp*10),fraction={E:.68,M:.82,T:.88,I:1,R:1.08}[zone]||.88;const calc=vd>15?60000/velocity(vd*fraction):cp+({E:75,M:35,T:15,I:-10,R:-25}[zone]||0);const target=goalPace(p)+({E:75,M:35,T:10,I:-5,R:-20}[zone]||0);return performance(p).available||secs(p.pr10k)>0||secs(p.recentRaceTime)>0?calc:calc*.7+target*.3}
function feedback(){const out=[];for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(!k?.startsWith('tempo-feedback-'))continue;try{const x=JSON.parse(localStorage.getItem(k));if(x?.saved&&x?.rating)out.push(x)}catch{}}return out.sort((a,b)=>String(a.savedAt||'').localeCompare(String(b.savedAt||'')))}
function adaptive(zone,runType){
 const type=runType||(zone==='I'||zone==='R'?'interval':'tempo');
 const xs=feedback().filter(x=>(x.runType||(x.zone==='I'||x.zone==='R'?'interval':'tempo'))===type).slice(-5);
 if(!xs.length)return{seconds:0,source:'basisschema en actuele wedstrijdprestatie'};
 const recent=xs.slice(-3),greens=recent.filter(x=>x.rating==='green').length,reds=recent.filter(x=>x.rating==='red').length;
 // Only repeated positive results accelerate pace; repeated difficulties ease it.
 const correction=reds>=2?10:reds===1?5:greens>=3?-6:greens>=2?-3:0;
 return{seconds:correction,source:`basisschema plus ${xs.length} geregistreerde ${type}training${xs.length===1?'':'en'}`};
}
function inferZone(label){label=String(label||'');if(/400 m|1 min|90 sec/i.test(label))return'R';if(/600 m|800 m|1 km|1200 m|2 min|3 min|4 min/i.test(label))return'I';if(/marathon/i.test(label))return'M';return'T'}
function advice(label,week,explicitType){const zone=explicitType==='interval'?(inferZone(label)==='R'?'R':'I'):explicitType==='tempo'?'T':inferZone(label),base=zonePace(zone),a=adaptive(zone),center=base+a.seconds,p=profile(),runType=explicitType||(zone==='T'||zone==='M'?'tempo':'interval');let schemaPace=null;try{if(p.goalType==='time'&&window.SchemaPaceEngine)schemaPace=SchemaPaceEngine.createSchemaPace(Number(p.distanceKm),p.targetTime,week,runType,label)}catch(e){}return{zone,runType,base,correction:a.seconds,low:center-5,high:center+5,explanation:{goalPace:pace(goalPace(p))+'/km',performance:p.recentRaceTime&&p.recentRaceDistance?'Prestatiebasis: '+p.recentRaceDistance+' km in '+p.recentRaceTime+'.':p.pr10k?'Prestatiebasis: recente 10 km in '+p.pr10k+'.':'Er is geen recente wedstrijdprestatie ingevuld; de berekening gebruikt je doel als uitgangspunt.',feedback:a.source},text:`${pace(center-5)}–${pace(center+5)}/km`,source:a.source,schemaPace,schemaText:schemaPace?.label||''}}
function phase(w,total){const r=w/total;if(r<=.25)return'Basis';if(r<=.67)return'Opbouw';if(r<=.9)return'Piek';return'Taper'}
function legacyWorkout(w,p=profile()){const g=goal(p),a=g==='fiveK'||g==='first5k'?'fiveK':g==='tenK'||g==='tenKFinish'?'tenK':g==='half'?'half':g==='marathon'?'marathon':g==='trail50'||g==='ultra'?'trail':'fitness',arr=lib[a],idx=Math.min(arr.length-1,Math.floor((w-1)*arr.length/(p.weeks||12))),item=arr[idx],ad=advice(item[0],w);return{label:`${item[0]} @ ${ad.text}`,raw:item[0],zone:item[1],advice:ad,phase:phase(w,p.weeks||12)}}
function workout(w,runType,p=profile()){
 if((runType==='interval'||runType==='tempo')&&window.SchemaPaceEngine&&p.goalType==='time'){
  try{const item=SchemaPaceEngine.generateQualityWorkouts(Number(p.distanceKm),p.targetTime)[w-1]?.[runType];if(item){const ad=advice(item.title,w,runType);return{label:`${item.title} @ ${ad.text}`,raw:item.title,runType,zone:runType==='interval'?'I':'T',schemaPace:item.schemaPace,advice:ad,phase:phase(w,p.weeks||12)}}}catch(e){}
 }
 return legacyWorkout(w,p)
}
// The adaptive engine is the final public plan provider. Earlier fixes changed the
// profile generator, but frozen week data could still reach consumers unchanged.
function variedDayPlan(week,plan,schedule,p){
 if(!Array.isArray(plan)||plan.length!==7)return plan;
 const categories=['wandelen','fietsen'];
 let changed=false;
 const result=plan.map(day=>Array.isArray(day)?day.slice():day);
 for(const category of categories){
  const pool=window.RTYGActivityVariants?.enabled?.(category)?.map(x=>x.name).filter(Boolean)||[];
  if(pool.length<2)continue;
  const days=[];
  for(let d=0;d<7;d++){
   if(schedule[d]?.[0]===category&&Array.isArray(result[d])&&result[d].length===1)days.push(d);
  }
  if(days.length<2)continue;
  // Only fix the old bug where every occurrence in a week has the same label.
  // Explicitly varied or manually edited weeks are left untouched.
  if(new Set(days.map(d=>result[d][0])).size!==1)continue;
  const signature=`${p.startDate||''}|${p.goalType||''}|${category}|${week}|${p.weeks||''}`;
  let seed=2166136261;
  for(const ch of signature)seed=Math.imul(seed^ch.charCodeAt(0),16777619)>>>0;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
  const shuffled=()=>{const arr=pool.slice();for(let i=arr.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[arr[i],arr[j]]=[arr[j],arr[i]]}return arr};
  let bag=[];let previous=null;
  for(const d of days){
   if(!bag.length){bag=shuffled();if(bag.length>1&&bag[0]===previous){const k=bag.findIndex(x=>x!==previous);[bag[0],bag[k]]=[bag[k],bag[0]]}}
   const selected=bag.shift();
   previous=selected;
   // Completed activities must never be rewritten.
   if(localStorage.getItem(`act-${week}-${d}-0`)==='true')continue;
   if(result[d][0]!==selected){result[d]=[selected];changed=true}
  }
 }
 return changed?result:plan;
}
function install(){
 const model=window.RTS40ProfilePlan;
 if(!model||typeof model.plan!=='function'){
  setTimeout(install,50);
  return;
 }
 if(model.__dailyVariationInstalled)return;
 const previousPlan=model.plan.bind(model);
 const alreadyAdaptive=model.__adaptive===true;
 model.plan=function(w){
  const p=profile();
  const schedule=model.schedule?.()||[];
  const result=variedDayPlan(w,previousPlan(w),schedule,p);
  if(alreadyAdaptive)return result;
  return result.map((day,d)=>day.map((x,i)=>{
   const type=schedule[d]?.[i];
   if(type!=='interval'&&type!=='tempoloop')return x;
   return workout(w,type==='interval'?'interval':'tempo',p).label;
  }));
 };
 model.__adaptive=true;
 model.__dailyVariationInstalled=true;
 model.engine={goal,workout,advice,goals:GOALS};
}

function recommendation(p=profile()){
 const km=Number(p.currentKm),longest=Number(p.longestKm),recent=Number(p.runsPerWeek);
 const days=Array.isArray(p.schedule)?p.schedule.filter(d=>Array.isArray(d)&&d.some(t=>/^(hardlopen|lopen|running|run|duurloop|interval|tempoloop|tempo|herstel|trail)$/i.test(String(t||'')))).length:0;
 const capacity=Number.isFinite(km)&&km>0;
 const basedOn=Number.isFinite(recent)&&recent>0?recent:capacity?(km<12?2:km<30?3:km<55?4:5):2;
 const suggested=Math.max(2,Math.min(6,Math.round(basedOn)));
 const available=Array.isArray(p.schedule)?days:7;
 const recommended=available>0?Math.min(suggested,available):0;
 const perf=performance(p);
 const paces={};
 if(perf.available||secs(p.pr10k)>0||secs(p.recentRaceTime)>0){
  for(const [name,z] of [['herstel','E'],['duurloop','E'],['tempo','T'],['interval','I']]){
   const center=zonePace(z,p);
   if(Number.isFinite(center)&&center>=150&&center<=900){
    const low=name==='herstel'?center+15:name==='duurloop'?center: center-8;
    const high=name==='herstel'?center+55:name==='duurloop'?center+35:center+8;
    paces[name]={fast:Math.round(low),slow:Math.round(high)};
   }
  }
 }
 return {sessions:recommended,availableDays:available,confidence:capacity&&recent>0?'medium':'low',
  reason:available===0?'Er zijn nog geen hardloopdagen geselecteerd. Kies zelf je trainingsdagen.':recent>0?'Gebaseerd op je huidige trainingsfrequentie en gekozen hardloopdagen.':capacity?'Voorzichtig voorstel op basis van je weekomvang.':'Startvoorstel: er is nog onvoldoende trainingshistorie.',
  paces,paceBasis:perf.available?'Recente loopprestaties':secs(p.pr10k)>0||secs(p.recentRaceTime)>0?'Opgegeven loopprestatie':'Nog geen betrouwbare prestatie beschikbaar',
  editable:true};
}
function activityPaces(samples){
 if(!Array.isArray(samples))return {available:false,confidence:'unavailable',pace10:null};
 const now=Date.now();
 const efforts=samples.filter(a=>{
   const km=Number(a.km),sec=Number(a.seconds),date=Date.parse(a.date);
   return Number.isFinite(date)&&date<=now&&now-date<=56*86400000&&km>=3&&km<=42.3&&
     sec/km>=145&&sec/km<=900&&a.effort==='hard'&&a.isRace===true;
 }).map(a=>({id:String(a.id),projected10:Number(a.seconds)*Math.pow(10/Number(a.km),1.06)}));
 const unique=[...new Map(efforts.map(a=>[a.id,a])).values()];
 if(unique.length<2)return {available:false,confidence:'unavailable',pace10:null};
 const values=unique.map(a=>a.projected10).sort((a,b)=>a-b);
 const median=values[Math.floor(values.length/2)];
 const accepted=values.filter(v=>Math.abs(v/median-1)<=.12);
 if(accepted.length<2)return {available:false,confidence:'unavailable',pace10:null};
 return {available:true,confidence:accepted.length>=3?'medium':'low',pace10:accepted.reduce((a,b)=>a+b,0)/accepted.length/10};
}
function threePaces(p=profile(),runType='tempo',week=1){
 const target=Number(p.distanceKm),targetSeconds=secs(p.targetTime);
 const goal=target>0&&targetSeconds>0?targetSeconds/target:null;
 const estimate=performance(p);
 const activity=activityPaces(p.garminPaceSamples||window.RTYGRecentRunSamples||[]);
 // One standalone 10 km result is not sufficient evidence for a personal pace.
 const multi=estimate.available&&estimate.observations.length>=2&&estimate.confidence!=='low';
 const personal=activity.available?activity.pace10:multi?estimate.pace10:null;
 const confidence=activity.available?activity.confidence:multi?estimate.confidence:'unavailable';
 const basis=activity.available?'Meerdere recente Garmin-inspanningen':multi?'Meerdere loopprestaties':'Onvoldoende onafhankelijke gegevens';
 let schema=null;
 const engine=window.SchemaPaceEngine;
 if(engine&&[5,10,21.1,42.2].includes(target)&&targetSeconds>0){
   try{
     const formatted=Math.floor(targetSeconds/3600)>0?
       [Math.floor(targetSeconds/3600),Math.floor(targetSeconds%3600/60),targetSeconds%60].map((v,i)=>i?String(v).padStart(2,'0'):String(v)).join(':'):
       Math.floor(targetSeconds/60)+':'+String(targetSeconds%60).padStart(2,'0');
     const item=engine.generateQualityWorkouts(target,formatted)[Math.max(0,Math.floor(week)-1)]?.[runType];
     if(item?.schemaPace?.fastSecondsPerKm>0&&item.schemaPace.slowSecondsPerKm>0)
       schema={fast:item.schemaPace.fastSecondsPerKm,slow:item.schemaPace.slowSecondsPerKm,workout:item.title};
   }catch{}
 }
 return {goalPace:goal,schemaPace:schema,personalPace:personal,confidence,basis,
   vo2max:Number(p.vo2max)>0?Number(p.vo2max):null,
   hrContext:Number(p.restingHr||p.restingHeartRate)>0?'available':'not-available',
   explanation:'Doeltempo is je ambitie; schematempo hoort bij de geplande training; persoonlijk tempo volgt uit je huidige prestaties. VO₂max en hartslag zijn aanvullende context, geen automatische versneller.'};
}
window.RTYGPlanEngine={GOALS,goal,workout,advice,inferZone,phase,adaptive,install,performance,loadCapacity,currentPace,zonePace,recommendation,threePaces,activityPaces};install();
})();
