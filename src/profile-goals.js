'use strict';
(function () {
  var KEY = 'rtyg-profile-goal-v1';
  var BACKUP = 'rtyg-profile-backup-v1';
  var DAYS = ['Maandag','Dinsdag','Woensdag','Donderdag','Vrijdag','Zaterdag','Zondag'];
  var oldKeys = ['rts40-profile-goal-v17','rts40-profile-goal-v15','rts40-profile-goal-v14','rts40-profile-goal-v7'];

  function parse(key, fallback) { try { var v=localStorage.getItem(key); return v===null?fallback:JSON.parse(v); } catch(e){ return fallback; } }
  function defaults(){return {raceTitle:'',pr10k:'',startDate:'',goalType:'',distanceKm:'',targetTime:'',terrain:'',weeks:'',currentKm:0,longestKm:0,schedule:DAYS.map(function(){return ['rust']})};}
  function load(){ var central=window.RTS40State&&RTS40State.get().profile; var p=central||parse(KEY,null)||parse(BACKUP,null); if(!p){ for(var i=0;i<oldKeys.length;i++){p=parse(oldKeys[i],null);if(p)break;} } var merged=Object.assign(defaults(),p||{});merged.schedule=merged.schedule.map(function(day){var x=(day||[])[0]||'rust';if(x==='kracht_leg_core'||x==='kracht_chest_arm'||x==='thuis')x='kracht';return[x]});return merged; }
  function save(p){const form=document.getElementById('pgForm');if(form){for(const k of ['pr1k','prMile','pr3k','pr5k','prHalf','prMarathon','vo2max','runsPerWeek','minTrainingHr']){const input=form.elements[k];if(input)p[k]=input.value||''}} var j=JSON.stringify(p); if(window.RTS40State)RTS40State.update('profile',p); localStorage.setItem(KEY,j); localStorage.setItem(BACKUP,j); sessionStorage.setItem(BACKUP,j); }
  var FROZEN='rtyg.frozenPlan.v1';
  function frozen(){var central=window.RTS40State&&RTS40State.get().trainingPlan;return (central&&central.frozenWeeks)||parse(FROZEN,{})||{}}
  function setFrozen(value,metadata){localStorage.setItem(FROZEN,JSON.stringify(value));if(window.RTS40State){var current=RTS40State.get().trainingPlan||{};RTS40State.update('trainingPlan',Object.assign({},current,{frozenWeeks:value},metadata||{}))}}
  function currentWeek(p){
    if(p.startDate){var start=new Date(p.startDate+'T12:00:00'),now=new Date();if(!isNaN(start)){var n=Math.floor((now-start)/(7*86400000))+1;return Math.max(1,Math.min(p.weeks||12,n));}}
    return Math.max(1,Math.min(p.weeks||12,Number(localStorage.getItem('uiWeek'))||1));
  }
  function seconds(v){var a=String(v||'').split(':').map(Number);if(a.some(function(n){return !Number.isFinite(n)}))return 0;return a.length===3?a[0]*3600+a[1]*60+a[2]:a.length===2?a[0]*60+a[1]:0;}
  function pace(s){s=Math.round(s);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');}
  // Beginner run-walk progression based on current ability, not target race distance.
  // Time based: walking is included in session duration, not counted as running km.
  function beginnerMode(p){
    return p.goalType!=='time' && Number(p.currentKm)<=5 && Number(p.longestKm)<=2 &&
      Number(p.distanceKm)>=3 && (p.schedule||[]).some(day=>(day||[]).includes('duurloop'));
  }
  function beginnerWorkout(p,w){
    // Conservative two-session adaptation of NHS Couch to 5K. No pace target.
    const stages=[
      [6,1,2],[7,1,2],[6,1.5,2],[6,1.5,2],
      [5,2,2],[5,3,2],[4,4,2],[4,4,2],
      [3,6,2],[3,8,2],[2,12,3],[1,25,0],
      [1,28,0],[1,30,0]
    ];
    const i=Math.min(stages.length-1,Math.max(0,Math.floor(w)-1));
    const [n,run,walk]=stages[i];
    const fmt=x=>Number.isInteger(x)?String(x):String(x).replace('.',',');
    if(walk===0)return 'Run-walk opbouw: 5 min wandelen + '+fmt(run)+' min rustig hardlopen + 5 min wandelen';
    return 'Run-walk opbouw: 5 min wandelen + '+n+' × ('+fmt(run)+' min rustig hardlopen / '+fmt(walk)+' min wandelen) + 5 min wandelen';
  }
  function label(t,p,w,last){var recovery=w%4===0,scale=recovery?.82:1;if(t==='kracht'||t==='kracht_leg_core'||t==='kracht_chest_arm')return'Kracht';if(t==='thuis')return'Thuis training';if(t==='thuisvideo')return'Video Training';if(t==='plyometrisch')return'Plyometrisch';if(t==='rust')return'Rust / herstel';if(t==='wandelen')return Math.round((35+Math.min(70,w*5))*scale)+' min wandelen';if(t==='fietsen')return Math.round((45+Math.min(75,w*5))*scale)+' min rustig fietsen';if(t==='anders')return Math.round(45*scale)+' min andere sport';if(t==='interval'){var ips=p.goalType==='time'?seconds(p.targetTime)/(p.distanceKm||10):0;return ips?(recovery?6:8+Math.min(4,Math.floor(w/3)))+' × 2 min @ '+pace(ips-5)+'/km':(recovery?6:8+Math.min(4,Math.floor(w/3)))+' × 2 min stevig / 1 min rustig';}if(t==='tempoloop'){var ps=p.goalType==='time'?seconds(p.targetTime)/(p.distanceKm||10):0;return ps?(recovery?3:4+Math.min(2,Math.floor(w/4)))+' × 5 min @ '+pace(ps+(w<4?20:10))+'/km':(recovery?3:4+Math.min(2,Math.floor(w/4)))+' × 5 min stevig / 2 min rustig';}if(t==='duurloop'){if(beginnerMode(p))return beginnerWorkout(p,w);var km=!last?Math.max(3,(Number(p.currentKm)>0?Number(p.currentKm):0)*(.16+w*.004)):p.goalType==='fitness'?Math.max(5,(p.longestKm||5)+w*.4):Math.max(p.longestKm||5,(p.distanceKm||10)*Math.min(.68,.28+w*.035));if(p.goalType!=='fitness'&&w>p.weeks-2)km*=w===p.weeks?.58:.75;
const capacity=window.RTYGPlanEngine?.loadCapacity?.(p,w);
if(capacity?.available){
  const runDays=p.schedule.filter(day=>day.some(t=>t==='duurloop'||t==='interval'||t==='tempoloop')).length||1;
  const perDay=capacity.weeklyKm/runDays;
  km=last?Math.min(km,capacity.longKm):Math.min(km,Math.max(2,perDay));
}
return Math.round(km*scale*2)/2+' km '+(p.terrain==='trail'?'trail ':'')+'rustig';}return'Rust / herstel';}
  function variedActivity(category,w,d,p){
  const source=window.RTYGActivityVariants?.enabled?.(category);
  const fallback=category==='wandelen'
   ?['20 min wandelen','30 min wandelen','40 min wandelen','60 min wandelen']
   :['30 min fietsen','45 min fietsen','60 min fietsen','75 min fietsen'];
  const options=Array.isArray(source)&&source.length?source:fallback.map(name=>({name}));
  const names=[...new Set(options.map(x=>String(x?.name||'').trim()).filter(Boolean))];
  if(!names.length)return label(category,p,w,false);
  if(names.length===1)return names[0];
  // Independent pseudo-random daily selection, stable after refresh.
  // A week uses a seeded shuffled pool, then reshuffles when exhausted.
  const generated=window.RTYGGeneratingSeed||window.RTS40State?.get?.().trainingPlan?.generatedAt||p.startDate||'';
  let seed=2166136261;
  for(const ch of `${generated}|${category}|${w}`){seed=Math.imul(seed^ch.charCodeAt(0),16777619)>>>0}
  function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  function shuffled(){const a=names.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
  const first=shuffled(),second=shuffled();
  if(second[0]===first[first.length-1]){
    const swap=second.findIndex(x=>x!==first[first.length-1]);
    [second[0],second[swap]]=[second[swap],second[0]];
  }
  return d<first.length?first[d]:second[(d-first.length)%second.length];
}
function startDayIndex(p){if(!p.startDate)return 0;var date=new Date(p.startDate+'T12:00:00');if(isNaN(date))return 0;return (date.getDay()+6)%7;}function generatedPlan(w,p){var last=-1;p.schedule.forEach(function(a,d){if(a.indexOf('duurloop')>=0)last=d});return p.schedule.map(function(a,d){if(w===1&&d<startDayIndex(p))return[];return a.filter(Boolean).slice(0,1).map(function(t){return (t==='wandelen'||t==='fietsen')?variedActivity(t,w,d,p):label(t,p,w,d===last)})});}function repairRepeatedDays(w,days,p){
 if(!Array.isArray(days)||days.length!==7)return days;
 const copy=days.map(day=>Array.isArray(day)?day.slice():[]);
 let changed=false;
 for(const category of ['wandelen','fietsen']){
  const indices=[];
  for(let d=0;d<7;d++){
   if(p.schedule?.[d]?.[0]===category&&copy[d]?.length===1)indices.push(d);
  }
  if(indices.length<2)continue;
  const existing=indices.map(d=>copy[d][0]);
  if(new Set(existing).size!==1)continue;
  const available=window.RTYGActivityVariants?.enabled?.(category)||[];
  if(available.length<2)continue;
  // Only repair an entire repeated category run from an older generated plan.
  // Do not alter finished or explicitly modified days.
  for(const d of indices){
   const completed=localStorage.getItem(`act-${w}-${d}`);
   if(completed==='true'||completed==='1')continue;
   const replacement=variedActivity(category,w,d,p);
   if(replacement!==copy[d][0]){copy[d]=[replacement];changed=true}
  }
 }
 return changed?copy:days;
}
function repairVideoDays(w,days,p){
   if(!Array.isArray(days)||days.length!==7)return days;
   let changed=false;
   const repaired=days.map((day,d)=>{
     if(p.schedule?.[d]?.[0]!=='thuisvideo'||!Array.isArray(day)||day.length!==1)return day;
     if(!/^(rust|geen activiteit)(?:\s*\/.*)?$/i.test(String(day[0]).trim()))return day;
     // Respect a completed activity, even when the profile has since changed.
     if(localStorage.getItem(`act-${w}-${d}-0`)==='true')return day;
     changed=true;
     return ['Video Training'];
   });
   return changed?repaired:days;
  }
  function plan(w){
 const p=load();if(!p.startDate||!p.goalType)return DAYS.map(function(){return []});
 const f=frozen();
 if(f[w]){
    const repeated=repairRepeatedDays(w,f[w],p);
    const repaired=repairVideoDays(w,repeated,p);
  if(repaired!==f[w]){setFrozen({...f,[w]:repaired});return repaired}
  return f[w];
 }
 return generatedPlan(w,p);
}
  window.RTYGBeginnerPreview={enabled:beginnerMode,workout:beginnerWorkout};
  window.RTS40ProfilePlan={isActive:function(){return !!load().startDate&&!!load().goalType},weeks:function(){return load().weeks||12},plan:plan,categoriesForDay:function(day){var p=load();return (p.schedule[day]||[]).filter(Boolean).slice(0,1)},schedule:function(){return load().schedule.map(function(day){return day.filter(Boolean).slice(0,1)})},profile:function(){return load()}};

  var first=window.RTYGCategories.options().map(function(c){return '<option value="'+c.id+'">'+c.label+'</option>'}).join('');
  function validTime(v,hours){return hours?/^(\d{1,2}:)?[0-5]?\d:[0-5]\d$/.test(v):/^\d{1,2}:[0-5]\d$/.test(v);}
  function syncWeeks(){var s=document.querySelector('.weekSelect'),n=load().weeks||12;if(!s)return;var cur=Math.min(Number(s.value)||1,n);s.innerHTML='';for(var i=1;i<=n;i++)s.add(new Option('Week '+i,i));s.value=cur;}
  function close(){window.RTYGSchemaMenuMode=false;var m=document.getElementById('pgModal');if(m)m.remove();var b=document.getElementById('profileBtn');if(b)b.style.display='block';}

  function showGenerationProgress(){var old=document.getElementById('rtygGenerating');if(old)old.remove();var x=document.createElement('div');x.id='rtygGenerating';x.className='rtyg-generating';x.innerHTML='<div class="rtyg-generating-card"><h3>Trainingsschema maken</h3><div class="rtyg-progress"><span></span></div><p id="rtygGeneratingText">Profiel controleren...</p></div>';document.body.appendChild(x);return x}function generationStep(text,pct){var x=document.getElementById('rtygGeneratingText'),bar=document.querySelector('#rtygGenerating .rtyg-progress span');if(x)x.textContent=text;if(bar)bar.style.width=pct+'%'}
  window.RTS40OpenProfile=function(){
    var fromSchemaMenu=!!window.RTYGSchemaMenuMode;close();window.RTYGSchemaMenuMode=fromSchemaMenu; var pb=document.getElementById('profileBtn');if(pb)pb.style.display='none'; var p=load(),m=document.createElement('div');m.id='pgModal';m.className='pg-modal';
    var rows=DAYS.map(function(d,i){return '<div class="pg-day"><b>'+d+'</b><select name="a'+i+'">'+first+'</select></div>';}).join('');
    m.innerHTML=`<div class="pg-card">
      <button id="pgX" type="button" class="pg-close">×</button>
      <h2>Profiel en trainingsdoel</h2>
      <form id="pgForm" novalidate>
        <section class="pg-section-card pg-basics">
          <h3>Doelgegevens</h3>
          <div class="pg-grid">
            <label class="field">Naam van doel<input name="raceTitle" type="text"></label>
            <label class="field">Startdatum<input name="startDate" type="date"></label>
            <label class="field">Trainingsdoel<select name="goalType"><option value="">Maak een keuze</option><option value="fitness">Fitter worden</option><option value="finish">Hardloopafstand</option><option value="time">Sneller worden</option></select></label>
            <label class="field">Aantal weken<input name="weeks" type="number" min="6" max="30"></label>
            <label class="field pg-distance">Doelafstand<select name="distanceKm"><option value="5">5 km</option><option value="10">10 km</option><option value="21.1">21,1 km</option><option value="42.2">42,2 km</option></select></label>
            <label class="field pg-time">Tijdsdoel<select name="targetTime"></select><small class="fieldHelp">De doeltijden zijn afgestemd op de gekozen doelafstand.</small></label>
          </div>
        </section>

        <section class="pg-section-card pg-weekplanning">
          <div class="pg-section-heading"><div><h3>Weekplanning</h3><p>Geef aan op welke dagen je beschikbaar bent en welke trainingen je wilt doen. RoadToYourGoal gebruikt deze voorkeuren om jouw persoonlijke trainingsschema samen te stellen. Komt een training later niet goed uit? Je kunt deze achteraf naar een andere beschikbare dag verplaatsen.</p></div></div>
          ${rows}
        </section>

        <section class="pg-running pg-section-card">
          <div class="pg-section-heading"><div><h3>💚 Mijn huidige conditie</h3><p>Jouw loopprestaties, trainingsbelasting en hartslag helpen bij het maken van een passend schema.</p></div></div>
          <div class="pg-garmin-profile"><div><strong>⌚ Garmin-analyse</strong><small>Haal voorstellen op uit je laatste 8 weken.</small></div><button type="button" id="pgAnalyzeGarmin">Analyseer Garmin · 8 weken</button></div>
          <div id="pgGarminSuggestions" hidden role="status" aria-live="polite"></div>
          <h4 style="margin:10px 0 8px">🏃 Loopprestaties</h4>
          <div class="pg-grid pg-running-grid">
            <label class="field">1 km-tijd (optioneel)<input name="pr1k" placeholder="03:45" inputmode="text"></label>
            <label class="field">1 mijl-tijd (optioneel)<input name="prMile" placeholder="06:30" inputmode="text"></label><label class="field">3 km-tijd (optioneel)<input name="pr3k" placeholder="12:00" inputmode="text"></label>
            <label class="field">5 km-tijd (optioneel)<input name="pr5k" placeholder="21:30" inputmode="text"></label>
            <label class="field pg-pr">Recente of geschatte 10km tijd<input name="pr10k" type="text" inputmode="text" placeholder="45:00"><small class="fieldHelp">Voor een passende indicatie van tempo’s bij interval- en tempotrainingen.</small></label>
            <label class="field">Halve marathon (optioneel)<input name="prHalf" placeholder="1:45:00" inputmode="text"></label>
            <label class="field">Marathon (optioneel)<input name="prMarathon" placeholder="3:45:00" inputmode="text"></label>
            <label class="field pg-run-field">Huidige loopomvang (km/week)<input name="currentKm" type="number" inputmode="decimal" min="0" required><small class="fieldHelp">Helpt voorkomen dat de weekomvang te snel wordt verhoogd. Als je voor het eerst rent, vul 0 in.</small></label>
            <label class="field">Trainingen per week (optioneel)<input name="runsPerWeek" type="number" min="0" max="14" step="0.1"></label>
            <label class="field">VO₂max (optioneel)<input name="vo2max" type="number" min="10" max="100" step="0.1"></label>
            <label class="field pg-run-field">Langste recente duurloop (km)<input name="longestKm" type="number" inputmode="decimal" min="0"><small class="fieldHelp">Wordt gebruikt als veilig vertrekpunt voor de opbouw van langere duurlopen. Als je voor het eerst rent, vul 0 in.</small></label>
          </div>
        </section>

        <fieldset class="pg-regenerate"><legend>Schema aanpassen</legend><label><input type="radio" name="regenerateMode" value="future" checked> Alleen toekomstige weken aanpassen <small>(aanbevolen)</small></label><label><input type="radio" name="regenerateMode" value="all"> Hele schema opnieuw genereren</label><p>Bij Alleen toekomstige weken blijven afgeronde resultaten en eerdere weekschema’s bewaard. Bij Hele schema opnieuw genereren worden alle activiteitvinkjes, temporesultaten, alternatieven en verplaatsingen gewist.</p></fieldset>
        <div class="pg-actions"><button class="primary" type="submit">${fromSchemaMenu?"Schema genereren en toepassen":"Profiel opslaan"}</button><button id="pgCancel" type="button">Annuleren</button></div>
        <div id="pgStatus" class="pg-status"></div>
      </form>
    </div>`;
    document.body.appendChild(m); var f=document.getElementById('pgForm');if(fromSchemaMenu){
      const existing=!!window.RTS40State?.get?.()?.trainingPlan?.generatedAt;
      m.querySelector('h2').textContent=existing?'Schema beheren':'Schema maken';
      [...f.children].forEach(el=>{if(!el.classList.contains('pg-actions')&&!el.classList.contains('pg-regenerate')&&el.id!=='pgStatus')el.style.display='none'});
      const options=m.querySelector('.pg-regenerate');options.style.display='block';
      options.querySelector('legend').textContent=existing?'Kies een actie':'Nieuw trainingsschema';
      options.querySelectorAll('label,p').forEach(x=>x.remove());
      const choices=existing?[
        ['future','Maak nieuw schema vanaf vandaag'],
        ['all','Maak nieuw schema en reset alle data'],
        ['reset','Reset alle data']
      ]:[['create','Creëer schema']];
      for(const [value,text] of choices){
        const label=document.createElement('label'),input=document.createElement('input');input.type='radio';input.name='regenerateMode';input.value=value;input.checked=value===choices[0][0];
        label.append(input,document.createTextNode(' '+text));options.append(label);
      }
      f.querySelector('.pg-actions .primary').textContent=existing?'Toepassen':'Schema maken';
    }else{m.querySelector('.pg-regenerate').style.display='none'}

    ['raceTitle','pr10k','startDate','goalType','distanceKm','targetTime','weeks','currentKm','longestKm'].forEach(function(k){f.elements[k].value=p[k]??''});
    ['pr1k','prMile','pr3k','pr5k','prHalf','prMarathon','runsPerWeek','vo2max','minTrainingHr'].forEach(k=>{if(f.elements[k])f.elements[k].value=p[k]??''});
    p.schedule.forEach(function(a,i){f.elements['a'+i].value=a[0]||'rust';});
    function hasRunning(){if(f.goalType.value!=='fitness')return true;for(var i=0;i<7;i++){var a=f.elements['a'+i].value;if(['duurloop','interval','tempoloop'].includes(a))return true}return false}function syncGoalTimes(){if(!window.SchemaPaceUI||!f.elements.targetTime)return;var previous=f.elements.targetTime.value;SchemaPaceUI.fillGoalTimeDropdown(f.elements.targetTime,Number(f.elements.distanceKm.value));if(Array.from(f.elements.targetTime.options).some(function(x){return x.value===previous}))f.elements.targetTime.value=previous;}function toggle(){var fit=f.goalType.value==='fitness',tim=f.goalType.value==='time',running=hasRunning();m.querySelector('.pg-running').style.display=fromSchemaMenu?'none':(running?'block':'none');m.querySelectorAll('.pg-run-field').forEach(function(x){x.style.display=fromSchemaMenu?'none':(running?'flex':'none')});m.querySelector('.pg-pr').style.display=running?'flex':'none';f.elements.pr10k.required=running;f.elements.currentKm.required=running;m.querySelector('.pg-distance').style.display=fit?'none':'flex';m.querySelector('.pg-time').style.display=tim?'flex':'none';}
    f.elements.distanceKm.addEventListener('change',syncGoalTimes);syncGoalTimes();if(p.targetTime&&Array.from(f.elements.targetTime.options).some(function(x){return x.value===p.targetTime}))f.elements.targetTime.value=p.targetTime;toggle();f.goalType.onchange=toggle;for(var si=0;si<7;si++){f.elements['a'+si].addEventListener('change',toggle);}document.getElementById('pgX').onclick=close;document.getElementById('pgCancel').onclick=close;
    f.onsubmit=async function(e){e.preventDefault();
      if (!fromSchemaMenu) {
        const o=Object.fromEntries(new FormData(f));
        const st=document.getElementById('pgStatus');
        if (!o.goalType || !o.startDate || !Number(o.weeks)) {st.textContent='Vul je trainingsdoel, startdatum en aantal weken in.';return;}
        if (o.goalType!=='fitness' && !(Number(o.distanceKm)>0)) {st.textContent='Kies een geldige doelafstand.';return;}
        if (hasRunning() && String(o.currentKm??'').trim()==='') {st.textContent='Vul je huidige loopomvang in (km/week). Als je voor het eerst rent, vul 0 in.';f.elements.currentKm.focus();return;}
        if (hasRunning() && !String(o.pr10k||'').trim()) {st.textContent='Vul een recente of geschatte 10km tijd in (mm:ss).';f.elements.pr10k.focus();return;}
        if (o.pr10k && !validTime(o.pr10k,false)) {st.textContent='Gebruik voor je recente 10 km-tijd mm:ss.';return;}
        if (o.goalType==='time') {
          const result=window.SchemaPaceEngine?.validateGoal?.(Number(o.distanceKm),o.targetTime);
          if (!result?.ok) {st.textContent=result?.message||'Controleer je tijdsdoel.';return;}
          o.weeks=String(result.weeks);
        }
        const selected=DAYS.map((_,i)=>o['a'+i]).filter(Boolean);
        const error=window.RTYGRequirements?.validate?.(o.goalType,selected);
        if(error){st.textContent=error;return;}
        const previous=load();
        const updated={...previous,raceTitle:o.raceTitle||'RoadToYourGoal',pr10k:hasRunning()?o.pr10k:'',
          startDate:o.startDate,goalType:o.goalType,distanceKm:Number(o.distanceKm)||10,
          targetTime:o.goalType==='time'?o.targetTime:'',terrain:previous.terrain||'road',
          weeks:Math.max(6,Math.min(30,Number(o.weeks)||12)),currentKm:Number(o.currentKm)||0,
          longestKm:Number(o.longestKm)||0,
          schedule:DAYS.map((_,i)=>[o['a'+i]].filter(Boolean).slice(0,1))};
        save(updated);
        localStorage.setItem('rtyg.profileConfigured.v1','true');
        localStorage.setItem('raceTitle',JSON.stringify(updated.raceTitle));
        localStorage.setItem('pr10k',JSON.stringify(updated.pr10k));
        localStorage.setItem('startDate',JSON.stringify(updated.startDate));
        syncWeeks();updateGoalSummary();
        window.RTS40Sync?.uploadNow?.().catch(console.error);
        window.dispatchEvent(new Event('rtyg:menu-settings-changed'));
        close();return;
      }
var overlay=showGenerationProgress();try{const previous=load();generationStep('Profiel controleren…',15);await new Promise(function(r){setTimeout(r,140)});var o=Object.fromEntries(new FormData(f)),st=document.getElementById('pgStatus');if(!o.goalType||!o.startDate||!o.weeks){st.textContent='Vul eerst je trainingsdoel, startdatum en aantal weken in.';overlay.remove();return}if(o.goalType!=='fitness'&&Number(o.distanceKm)<=0){st.textContent='Vul een geldige afstand in.';return}var selected=DAYS.map(function(_,i){return[o['a'+i]].filter(Boolean)}).flat();var ruleError=window.RTYGRequirements?.validate(o.goalType,selected);if(ruleError){st.textContent=ruleError;return}if(o.goalType==='time'){var gv=window.SchemaPaceEngine?SchemaPaceEngine.validateGoal(Number(o.distanceKm),o.targetTime):{ok:false,message:'Schema-engine niet geladen.'};if(!gv.ok){st.textContent=gv.message;return}o.weeks=String(gv.weeks);}if(o.pr10k&&!validTime(o.pr10k,false)){st.textContent='Gebruik voor PR mm:ss.';return}var oldProfile=load(),existingPlan=window.RTS40State?.get?.().trainingPlan||{},firstGeneration=!existingPlan.generatedAt,mode=firstGeneration?'create':(fromSchemaMenu?(o.regenerateMode||'future'):'future'),keep={};
if(mode==='reset'){
 st.textContent='Reset zonder nieuw schema is nog niet veilig beschikbaar. Er zijn geen gegevens verwijderd.';
 return;
}
if(mode==='all'&&!firstGeneration&&!window.confirm('Alle persoonlijke voortgang verwijderen en een nieuw schema maken? Dit kan niet ongedaan worden gemaakt.'))return;
if(mode==='future'){var through=currentWeek(oldProfile);for(var fw=1;fw<through;fw++)keep[fw]=plan(fw)}if(firstGeneration){keep={};localStorage.removeItem(FROZEN)}if(mode==='all'&&!firstGeneration){try{await window.RTS40Sync.resetPersonalProgress()}catch(err){st.textContent='Reset niet uitgevoerd: '+err.message;overlay.remove();return}}if(mode==='all'){const remove=[];for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&(k.startsWith('act-')||k.startsWith('result-')||k.startsWith('tempo-feedback-')||k.startsWith('rtyg.tempoMove.')||k.startsWith('rtyg.tempoAlt.')||k.startsWith('run-alt-')||k.startsWith('replan-')))remove.push(k)}remove.forEach(k=>localStorage.removeItem(k));if(window.RTS40State){const state=RTS40State.get(),results={...(state.results||{})},preferences={...(state.preferences||{})};Object.keys(results).forEach(k=>{if(k.startsWith('act-')||k.startsWith('result-')||k.startsWith('tempo-feedback-'))delete results[k]});Object.keys(preferences).forEach(k=>{if(k.startsWith('rtyg.tempoMove.')||k.startsWith('rtyg.tempoAlt.')||k.startsWith('run-alt-')||k.startsWith('replan-'))delete preferences[k]});RTS40State.update('results',results);RTS40State.update('preferences',preferences)}}p={raceTitle:o.raceTitle||'RoadToYourGoal',pr10k:hasRunning()?o.pr10k:'',startDate:o.startDate,goalType:o.goalType,distanceKm:Number(o.distanceKm)||10,targetTime:o.goalType==='time'?o.targetTime:'',terrain:previous.terrain||'road',weeks:Math.max(6,Math.min(30,Number(o.weeks)||12)),currentKm:Number(o.currentKm)||0,longestKm:Number(o.longestKm)||0,schedule:DAYS.map(function(_,i){return[o['a'+i]].filter(Boolean).slice(0,1)})};generationStep('Trainingen selecteren…',55);
try{
 if(!window.RTYGActivityPreferences?.ensureReady)throw new Error('De oefeningenbibliotheek is nog niet beschikbaar.');
 await window.RTYGActivityPreferences.ensureReady();
}catch(error){
 document.getElementById('rtygGenerating')?.remove();
 alert('Schema niet vernieuwd: je persoonlijke oefeningen konden niet worden geladen. '+error.message);
 return;
}
await new Promise(function(r){setTimeout(r,180)});// Persist each day of every newly generated week. Never regenerate choices on F5.
var generatedAt=new Date().toISOString();
window.RTYGGeneratingSeed=generatedAt;
for(var newWeek=1;newWeek<=p.weeks;newWeek++){
 if(!Object.prototype.hasOwnProperty.call(keep,newWeek)){
  keep[newWeek]=generatedPlan(newWeek,p);
 }
}
setFrozen(keep,{generatedAt:generatedAt,generationMode:mode,profileFingerprint:JSON.stringify({startDate:p.startDate,goalType:p.goalType,weeks:p.weeks,schedule:p.schedule})});
window.RTYGGeneratingSeed=null;generationStep('Persoonlijke tempo’s berekenen…',78);await new Promise(function(r){setTimeout(r,180)});save(p);localStorage.setItem('rtyg.profileConfigured.v1','true');setTimeout(()=>window.RTS40Sync?.uploadNow?.().catch(console.error),0);localStorage.setItem('raceTitle',JSON.stringify(p.raceTitle));localStorage.setItem('pr10k',JSON.stringify(p.pr10k));localStorage.setItem('startDate',JSON.stringify(p.startDate));syncWeeks();if(typeof refreshGoal==='function')refreshGoal();if(typeof selectedDay!=='undefined')selectedDay=0;if(typeof renderTraining==='function')renderTraining();generationStep('Schema opslaan…',100);await new Promise(function(r){setTimeout(r,220)});document.getElementById('rtygGenerating')?.remove();updateGoalSummary();close();
// Return to the unified dashboard after successfully regenerating the schedule.
// Reuse the existing back navigation so the dashboard's internal page state is updated.
setTimeout(function(){
  var back=document.querySelector('.rtyg-detail-back');
  if(back)back.click();
  else {
    var week=document.querySelector('.rtyg-nav [data-page="week"]');
    if(week)week.click();
  }
  window.scrollTo({top:0,behavior:'smooth'});
},0);}catch(error){console.error('Schema genereren mislukt',error);const status=document.getElementById('pgStatus');if(status)status.textContent='Schema genereren mislukt: '+(error?.message||'onbekende fout');}finally{overlay?.remove();window.RTYGGeneratingSeed=null;} };
  };


  function updateGoalSummary(){
    var configured=!!localStorage.getItem(KEY), p=load(), hero=document.getElementById('goalStats');
    if(!hero)return;
    if(!configured){hero.style.display='none';return;}
    hero.style.display='block';
    var pr=document.getElementById('prTimeDisplay'),goal=document.getElementById('goalTimeDisplay'),paceEl=document.getElementById('goalPaceDisplay');
    var labels=hero.querySelectorAll('small');
          var names={fitness:'Fitter worden',finish:'Hardloopafstand',distance:'Hardloopafstand',time:'Sneller worden'};
      var goalName=names[p.goalType]||'Fitter worden';
      var total=0,done=0;
      for(var w=1;w<=Number(p.weeks||12);w++){
        var days=plan(w);
        days.forEach(function(acts,d){acts.forEach(function(a,i){if(!a||/^(rust|geen activiteit)/i.test(a))return;total++;try{if(JSON.parse(localStorage.getItem('act-'+w+'-'+d+'-'+i)||'false'))done++}catch(e){}})});
      }
      if(pr)pr.textContent=String(done)+' / '+String(total);
      if(goal)goal.textContent=String(p.weeks||12);
      if(paceEl)paceEl.textContent=goalName;
      if(labels[0])labels[0].textContent='ACTIVITEITEN AFGEROND';
      if(labels[1])labels[1].textContent='AANTAL WEKEN';
      if(labels[2])labels[2].textContent='MIJN DOEL';
  }

  function boot(){var backup=sessionStorage.getItem(BACKUP)||localStorage.getItem(BACKUP);if(!localStorage.getItem(KEY)&&backup)localStorage.setItem(KEY,backup);syncWeeks();updateGoalSummary();if(typeof renderTraining==='function')setTimeout(renderTraining,0);}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();


(() => {
'use strict';
const style=document.createElement('style');style.textContent=`#pgModal .pg-condition-group{margin:8px 0 0}#pgModal .pg-condition-group h4{font-size:13px;color:#087d62;margin:8px 0 5px}#pgModal .pg-condition-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px 10px}#pgModal .pg-condition-fields .field{margin:0!important;padding:7px!important;min-width:0}#pgModal .pg-condition-fields .field input{margin-top:4px!important}#pgModal .pg-condition-fields .fieldHelp{font-size:10px;line-height:1.25}#pgModal .pg-garmin-choices{display:grid;gap:0}#pgModal .pg-garmin-choices h4{font-size:13px;margin:8px 0 3px;color:#087d62}#pgModal .pg-garmin-choice{display:grid;grid-template-columns:minmax(0,1fr) auto 22px;align-items:center;gap:10px;padding:4px 4px;border-bottom:1px solid #dbe8ed;font-size:13px;line-height:1.35;min-height:27px}#pgModal .pg-garmin-choice strong{white-space:nowrap}#pgModal .pg-garmin-choice input[type=checkbox]{width:17px;height:17px;margin:0;justify-self:end;accent-color:#087d62}#pgModal .pg-garmin-choice small{font-size:10px;color:#687b87}#pgModal #pgGarminSuggestions{background:#f8fcfd;padding:12px 14px!important}#pgModal #pgGarminSuggestions>button{background:#087d62;color:white;border:0;border-radius:8px;padding:10px 13px;font-weight:700;cursor:pointer}#pgModal .pg-garmin-profile{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;padding:11px;margin:10px 0;background:#eaf7f2;border:1px solid #b4ddce;border-radius:10px}#pgModal .pg-garmin-profile small{display:block;font-size:12px;color:#53706b}#pgModal #pgAnalyzeGarmin{border:0;background:#087d62;color:white;border-radius:8px;padding:9px 12px;font-weight:700;cursor:pointer}#pgModal #pgGarminSuggestions{margin:8px 0;padding:10px;border:1px solid #c9dfe8;border-radius:8px}#pgModal .pg-heart-details{margin-top:12px;border-top:1px solid #c9dfe8;padding:10px 0}#pgModal .pg-heart-details summary{font-weight:700;cursor:pointer}`;document.head.append(style);
function enhance(){
const modal=document.getElementById('pgModal');if(!modal)return;
const running=modal.querySelector('.pg-running');if(!running)return;
 if(!running.dataset.conditionGrouped){
   running.dataset.conditionGrouped='1';
   const grid=running.querySelector('.pg-running-grid');
   if(grid){
     const fields=[...grid.querySelectorAll(':scope > label.field')];
     const group=(title,keys)=>{const section=document.createElement('section');section.className='pg-condition-group';const h=document.createElement('h4');h.textContent=title;section.append(h);const rows=document.createElement('div');rows.className='pg-condition-fields';for(const k of keys){const field=fields.find(x=>x.querySelector('[name="'+k+'"]'));if(field)rows.append(field)}section.append(rows);grid.parentNode.insertBefore(section,grid);return section};
     group('Trainingsbasis',['currentKm','longestKm','runsPerWeek']);
      // A short frequency suggestion belongs next to the weekly schedule, not pace inputs.
      const adviceBox=document.createElement('aside');adviceBox.id='pgTrainingAdvice';
      const title=document.createElement('strong');title.textContent='Advies aantal looptrainingen';
      const line=document.createElement('p');adviceBox.append(title,line);
      modal.querySelector('.pg-weekplanning')?.append(adviceBox);
      function renderAdvice(){
        const form=modal.querySelector('#pgForm');
        const value=k=>form?.elements.namedItem(k)?.value||'';
        const current=Number(value('runsPerWeek')),km=Number(value('currentKm'));
        const selected=Array.from({length:7},(_,i)=>value('a'+i)).filter(x=>['duurloop','interval','tempoloop'].includes(x)).length;
        const estimate=current>0?Math.round(current):km>=45?4:km>=20?3:2;
        const recommended=Math.max(2,Math.min(5,estimate));
        line.textContent='Voorstel: '+recommended+' keer per week. Je hebt '+selected+' hardloopdagen gekozen. Dit is een advies op basis van je opgegeven frequentie en weekomvang; je houdt zelf de regie.';
      }
      modal.querySelector('#pgForm')?.addEventListener('input',e=>{if(['runsPerWeek','currentKm'].includes(e.target.name))renderAdvice()});
      modal.querySelector('#pgForm')?.addEventListener('change',e=>{if(/^a[0-6]$/.test(e.target.name))renderAdvice()});
      renderAdvice();

     group('Loopprestaties',['pr1k','prMile','pr3k','pr5k','pr10k','prHalf','prMarathon']);
     const heart=group('Hartslag en conditie',['vo2max']);
     const minLabel=document.createElement('label');minLabel.className='field';minLabel.textContent='Laagste trainingshartslag (optioneel)';const minInput=document.createElement('input');minInput.name='minTrainingHr';minInput.type='number';minInput.min='30';minInput.max='230';minInput.value=window.RTS40ProfilePlan?.profile?.()?.minTrainingHr||'';minLabel.append(minInput);heart.querySelector('.pg-condition-fields').append(minLabel);
     grid.remove();running.querySelector('h4')?.remove();
   }
 }

// Normalize legacy field markup: labels, inputs and hints are stacked consistently.
 for(const group of running.querySelectorAll('.pg-condition-fields')){
   for(const field of group.querySelectorAll(':scope > label.field')){
     field.classList.add('pg-condition-field');
     const input=field.querySelector('input,select');if(!input)continue;
     // Move the original inline label text into a separate element without changing the input.
     let title=field.querySelector(':scope > .pg-field-title');
     if(!title){title=document.createElement('span');title.className='pg-field-title';
       for(const node of [...field.childNodes])if(node.nodeType===Node.TEXT_NODE&&node.textContent.trim()){title.textContent+=node.textContent.trim()+' ';node.remove()}
       field.insertBefore(title,field.firstChild);
     }
     const hints=[...field.querySelectorAll('small,.fieldHelp')];
     for(const hint of hints){hint.classList.add('pg-field-hint');hint.hidden=true;hint.title=hint.textContent.trim()}
   }
 }
 const oldHeading=running.querySelector('h4.pg-subtitle');oldHeading?.remove();
const hr=modal.querySelector('#hr-profile-settings');
if(hr&&!hr.closest('.pg-heart-details')){
 let details=running.querySelector('.pg-heart-details');if(!details){details=document.createElement('details');details.className='pg-heart-details';const summary=document.createElement('summary');summary.textContent='❤️ Hartslaggegevens';details.append(summary);running.append(details)}
 details.append(hr);hr.style.margin='6px 0 0';
 const duplicateTitle=hr.querySelector('h3,h4');if(duplicateTitle)duplicateTitle.hidden=true;
 const duplicateHelp=hr.querySelector('p');if(duplicateHelp)duplicateHelp.hidden=true;
}
const btn=running.querySelector('#pgAnalyzeGarmin');if(btn&&!btn.dataset.bound){btn.dataset.bound='1';btn.addEventListener('click',async()=>{
 const box=running.querySelector('#pgGarminSuggestions');box.hidden=false;box.textContent='Garmin-activiteiten ophalen…';btn.disabled=true;
 try{
 const c=window.roadToSub40Supabase?.client;if(!c)throw Error('Supabase ontbreekt');
 const {data:{session},error:sessionError}=await c.auth.getSession();if(sessionError||!session)throw Error('Log eerst in');
 const response=await fetch(c.supabaseUrl+'/functions/v1/garmin-personal',{method:'POST',headers:{Authorization:'Bearer '+session.access_token,apikey:c.supabaseKey,'Content-Type':'application/json'},body:JSON.stringify({action:'list'})});
 let result;try{result=await response.json()}catch{throw Error('Garmin gaf geen geldig antwoord (HTTP '+response.status+')')}
 if(!response.ok)throw Error((result.error||result.message||'Garmin niet beschikbaar')+' (HTTP '+response.status+')');
 const raw=Array.isArray(result)?result:Array.isArray(result.activities)?result.activities:Array.isArray(result.results)?result.results:[];
 const since=Date.now()-56*86400000;
 const runs=raw.map(a=>{const d=a.summaryDTO||a;return {id:String(a.activityId||a.id||d.activityId||''),date:new Date(d.startTimeLocal||d.startTimeGMT||a.startTimeLocal||a.startTimeGMT||''),distance:Number(d.distance??a.distance),seconds:Number(d.movingDuration??d.duration??a.movingDuration??a.duration),type:String(a.activityType?.typeKey||a.activityType||''),name:String(a.activityName||a.name||d.activityName||''),hrAvg:Number(d.averageHR??d.averageHeartRate??a.averageHR??a.averageHeartRate),hrMax:Number(d.maxHR??d.maxHeartRate??a.maxHR??a.maxHeartRate),hrMin:Number(d.minHR??d.minHeartRate??a.minHR??a.minHeartRate),vo2:Number(d.vo2MaxValue??a.vo2MaxValue??a.vo2Max)}}).filter(a=>a.id&&a.date.getTime()>=since&&a.date.getTime()<=Date.now()&&a.distance>0&&a.seconds>0&&/run|trail|treadmill/i.test(a.type));
 if(!runs.length){box.textContent='Geen hardloopactiviteiten gevonden in de laatste 8 weken. Vul je waarden voorlopig handmatig in.';return}
 const unique=[...new Map(runs.map(a=>[a.id,a])).values()];
  window.RTYGTrainingEvidence?.ingest?.(unique);
  // Read-only lap inspection. At most six likely interval activities, sequentially,
  // using the already authenticated Garmin Personal detail action.
  const named=unique.filter(a=>/interval|repeat|repetition|track|baan/i.test(a.type+' '+(a.name||'')));
  const likely=[...named,...unique.filter(a=>!named.includes(a))].slice(0,8);
  const details=[];
  for(const a of likely){
    try{
      const detailResponse=await fetch(c.supabaseUrl+'/functions/v1/garmin-personal',{
        method:'POST',headers:{Authorization:'Bearer '+session.access_token,apikey:c.supabaseKey,'Content-Type':'application/json'},
        body:JSON.stringify({action:'detail',activityId:a.id}),signal:AbortSignal.timeout(20000)});
      if(detailResponse.ok)details.push({id:a.id,date:a.date.toISOString(),detail:await detailResponse.json()});
    }catch(error){console.warn('Garmin lap detail not available',error?.name||'unknown')}
  }
  window.RTYGTrainingEvidence?.ingestIntervals?.(details);



 const distance=unique.reduce((n,a)=>n+a.distance,0)/1000;
 const longest=Math.max(...unique.map(a=>a.distance))/1000;
 const proposals=[['currentKm',+(distance/8).toFixed(1),'Gemiddelde km/week','Trainingsbasis'],['longestKm',+longest.toFixed(1),'Langste activiteit (km)','Trainingsbasis'],['runsPerWeek',+(unique.length/8).toFixed(1),'Trainingen/week','Trainingsbasis']];
 const fmt=seconds=>{const n=Math.round(seconds);return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')};
 // Calculate rolling best segments from actual timestamp + cumulative-distance samples.
 const best=new Map();const targets=[[1000,'pr1k','1 km'],[1609.344,'prMile','1 mijl'],[3000,'pr3k','3 km'],[5000,'pr5k','5 km'],[10000,'pr10k','10 km'],[21097.5,'prHalf','halve marathon'],[42195,'prMarathon','marathon']];
 let inspected=0,detailsFailed=0,minObserved=Infinity,maxObserved=0;
 const apiDetail=async id=>{
   const r=await fetch(c.supabaseUrl+'/functions/v1/garmin-extended',{method:'POST',headers:{Authorization:'Bearer '+session.access_token,apikey:c.supabaseKey,'Content-Type':'application/json'},body:JSON.stringify({activityId:id})});
   if(!r.ok)throw Error('HTTP '+r.status);return r.json();
 };
 const inspect=async a=>{
   const data=await apiDetail(a.id);const metrics=data?.charts?.metricDescriptors||[];const points=data?.charts?.activityDetailMetrics||[];
   const index=parts=>metrics.findIndex(m=>parts.some(p=>String(m.key??m.name??'').toLowerCase().includes(p)));
   const di=index(['distance']),ti=index(['elapsedtime','timestamp']),hi=index(['heartrate','heart_rate']);
   const value=(row,i)=>i<0?NaN:Number(row.metrics?.[i]??row[i]);
   const series=points.map(row=>({d:value(row,di),t:value(row,ti),hr:value(row,hi)})).filter(x=>Number.isFinite(x.d)&&Number.isFinite(x.t)).sort((x,y)=>x.t-y.t);
   for(const row of points){const h=value(row,hi);if(h>=35&&h<=230){minObserved=Math.min(minObserved,h);maxObserved=Math.max(maxObserved,h)}}
   if(series.length<3)return;
   // Determine whether timestamps are in milliseconds or seconds.
   const span=series.at(-1).t-series[0].t;
   const scale=span>Math.max(a.seconds*100,100000)?1000:1;
   for(const [distance,key,label] of targets){
     let left=0;
     for(let right=1;right<series.length;right++){
       const end=series[right];if(end.d<distance)continue;
       const startDistance=end.d-distance;
       while(left+1<right&&series[left+1].d<=startDistance)left++;
       const before=series[left],next=series[left+1];
       if(!next||next.d<=before.d||startDistance<before.d||startDistance>next.d)continue;
       const fraction=(startDistance-before.d)/(next.d-before.d);
       const startTime=before.t+fraction*(next.t-before.t);
       const seconds=(end.t-startTime)/scale;
       // Reject impossible speeds and long pauses; use real elapsed time.
       if(seconds>=distance/12&&seconds<=distance/1.2&&(!best.has(key)||seconds<best.get(key).seconds)){
         best.set(key,{seconds,label,date:a.date.toISOString().slice(0,10)});
       }
     }
   }
 };
 const inspectable=unique.filter(a=>a.distance>=1000).slice(0,25);
 for(let i=0;i<inspectable.length;i+=3){
   box.textContent='Segmenten analyseren: '+Math.min(i+3,inspectable.length)+' / '+inspectable.length+' activiteiten…';
   await Promise.all(inspectable.slice(i,i+3).map(async a=>{try{await inspect(a);inspected++}catch{detailsFailed++}}));
 }
 for(const [distance,key,label] of targets){const found=best.get(key);if(found){const n=Math.round(found.seconds);proposals.push([key,Math.floor(n/60)+':'+String(n%60).padStart(2,'0'),'Snelste '+label+' · '+found.date,'Loopprestaties'])}}
 const hrs=unique.map(a=>a.hrMax).filter(v=>v>=35&&v<=230);if(hrs.length)maxObserved=Math.max(maxObserved,...hrs);
 const lows=unique.map(a=>a.hrMin).filter(v=>v>=35&&v<=230);if(lows.length)minObserved=Math.min(minObserved,...lows);
 if(maxObserved)proposals.push(['',Math.round(maxObserved),'Hoogste gemeten hartslag (bpm)','Hartslag']);
 if(Number.isFinite(minObserved))proposals.push(['minTrainingHr',Math.round(minObserved),'Laagste trainingshartslag (bpm)','Hartslag']);
 const vo2=unique.map(a=>a.vo2).filter(v=>v>=15&&v<=90);
 if(vo2.length)proposals.push(['vo2max',vo2[0].toFixed(1),'VO₂max (indien beschikbaar)','Hartslag']);
 const form=modal.querySelector('#pgForm');box.replaceChildren();const heading=document.createElement('strong');heading.textContent='Garmin · '+unique.length+' hardloopactiviteiten · 8 weken';box.append(heading);
 const choices=document.createElement('div');choices.className='pg-garmin-choices';let group='';
 proposals.forEach(([key,value,label,category])=>{
   if(category!==group){group=category;const heading=document.createElement('h4');heading.textContent=category;choices.append(heading)}
   const row=document.createElement('label');row.className='pg-garmin-choice';
   const text=document.createElement('span');text.textContent=label;
   const val=document.createElement('strong');val.textContent=String(value);
   row.append(text,val);
   if(key){const check=document.createElement('input');check.type='checkbox';check.checked=true;check.dataset.key=key;check.dataset.value=String(value);row.append(check)}
   else{const info=document.createElement('small');info.textContent='Informatie';row.append(info)}
   choices.append(row)
 });box.append(choices);
 const note=document.createElement('p');note.textContent='Snelste segmenten berekend uit '+inspected+' gedetailleerde activiteiten ('+detailsFailed+' niet beschikbaar). Laagste trainingshartslag is niet hetzelfde als rusthartslag. Controleer de voorstellen voor je ze overneemt.';box.append(note);
 const apply=document.createElement('button');apply.type='button';apply.textContent='Geselecteerde waarden overnemen';
 apply.addEventListener('click',()=>{
   const selected=[...choices.querySelectorAll('input[type="checkbox"]:checked')];
   if(!selected.length){note.textContent='Selecteer eerst een waarde.';return;}
   const form=modal.querySelector('#pgForm');let changed=0;
   for(const x of selected){const field=form?.elements.namedItem(x.dataset.key);
     if(field&&'value' in field){field.value=x.dataset.value;field.dispatchEvent(new Event('input',{bubbles:true}));changed++;}
   }
   if(!changed){note.textContent='Geen passende profielvelden beschikbaar.';return;}
   // Values remain in the form; normal Profiel opslaan validates and persists them.
   choices.remove();apply.remove();
   note.textContent=changed+' waarde(n) ingevuld. Kies Profiel opslaan om ze te bewaren. Garmin-voorstellen zijn verborgen om ruimte vrij te maken.';
 });box.append(apply);
 }catch(e){box.textContent='Garmin-analyse niet beschikbaar: '+e.message}finally{btn.disabled=false}
 })}
}
const compact=document.createElement('style');compact.textContent=`
#pgModal .pg-condition-group{margin:6px 0 0!important;padding:0!important}
#pgModal .pg-condition-group h4{font-size:13px!important;line-height:1.25!important;margin:9px 0 5px!important}
#pgModal .pg-condition-fields{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:8px 12px!important;align-items:start!important}
#pgModal .pg-condition-fields>.pg-condition-field{display:flex!important;flex-direction:column!important;align-items:stretch!important;justify-content:flex-start!important;gap:3px!important;margin:0!important;padding:0!important;border:0!important;background:transparent!important;min-width:0!important;width:100%!important;line-height:1.2!important}
#pgModal .pg-condition-fields .pg-field-title{display:block!important;min-height:16px!important;font-size:12px!important;font-weight:500!important;line-height:16px!important;margin:0!important}
#pgModal .pg-condition-fields .pg-condition-field>input{box-sizing:border-box!important;display:block!important;flex:none!important;width:100%!important;max-width:100%!important;min-width:0!important;height:34px!important;min-height:34px!important;margin:0!important;padding:6px 10px!important;border-radius:9px!important}
#pgModal .pg-condition-fields .pg-field-hint{display:none!important}
#pgModal .pg-heart-details{margin:10px 0 0!important;padding:7px 0 0!important}
#pgModal .pg-heart-details summary{font-size:13px!important;line-height:22px!important}
#pgModal .pg-heart-details #hr-profile-settings{padding:8px!important;margin:5px 0 0!important}
#pgModal .pg-heart-details #hr-profile-settings input{height:34px!important;min-height:34px!important}
@media(max-width:540px){#pgModal .pg-condition-fields{grid-template-columns:1fr!important;gap:7px!important}}
`;document.head.append(compact);
const obs=new MutationObserver(enhance);obs.observe(document.body,{childList:true,subtree:true});enhance();
})();
