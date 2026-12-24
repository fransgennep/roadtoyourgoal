
const D=['Maandag','Dinsdag','Woensdag','Donderdag','Vrijdag','Zaterdag','Zondag'],I=['🏋️','🏃','🔥','🏋️','🌿','🏃','🛌'];
  function trainingIcon(label,type){
    const text=String(label||'').toLowerCase();
    const category=String(type||'').toLowerCase();
    if(/^kracht$/.test(text)||text.includes('krachttraining'))return '🏋️';
    if(text.includes('thuis video training')||category==='thuisvideo')return '🎬';if(text.includes('thuis training'))return '🏠';
    if(text.includes('plyometrisch'))return '🤸';
    if(text.includes('wandelen')||text.includes('hiking'))return '🚶';
    if(text.includes('fietsen'))return '🚴';
    if(text.includes('andere sport'))return '🏅';
    if(text.includes('rust')||text.includes('herstel'))return '🛏️';
    if(text.includes('tempo')||text.includes('interval')||text.includes('×')||text.includes('@'))return '🏃💨';
    if(text.includes(' km')||text.includes('duurloop')||text.includes('trail')||text.includes('rustig'))return '🏃';
    const fallback={kracht:'🏋️',kracht_leg_core:'🏋️',kracht_chest_arm:'🏋️',thuis:'🏠',thuisvideo:'🎬',plyometrisch:'🤸',wandelen:'🚶',fietsen:'🚴',anders:'🏅',rust:'🛏️',tempoloop:'🏃💨',duurloop:'🏃'};
    return fallback[category]||'📅';
  }
  function profileTypesForDay(d){let p=get('dayPreferences',[]),p2=get('dayPreferences2',[]),r=[];if(Array.isArray(p)&&p[d])r.push(p[d]);if(Array.isArray(p2)&&p2[d]&&p2[d]!==p[d])r.push(p2[d]);return r}
  const FOOD_IMG=['dinner-monday.jpg','dinner-tuesday.jpg','dinner-wednesday.jpg','dinner-thursday.jpg','dinner-friday.jpg','dinner-saturday.jpg','dinner-sunday.jpg'];
const Q=['3 × 8 min @ 4:20–4:25/km','5 × 1 km @ 4:15–4:20/km','3 × 2 km @ 4:15–4:20/km','6 × 1 km @ 4:10–4:15/km','2 × 3 km @ 4:10–4:15/km','5 × 1 km @ 4:05–4:10/km','3 × 2 km @ 4:05–4:10/km','6 × 1 km @ 4:00–4:05/km','2 × 3 km @ 4:03–4:08/km','5 × 1 km @ 3:58–4:03/km','3 × 2 km @ 4:00–4:05/km','3 × 1 km @ 3:55–4:00/km'];const L=['12 km rustig','13 km rustig','14 km rustig','12 km rustig','14–15 km rustig','13 km, laatste 3 km stevig','15 km rustig','13 km rustig','15–16 km rustig','12 km, laatste 4 km stevig','10–12 km rustig','10 KM RACE · SUB 40'];
const FOOD2=[
[
 ['Rijstbowl met zalm',['rijst 200 g','zalm 300 g','broccoli 400 g','komkommer 1','avocado 1'],['Kook de rijst volgens de verpakking.','Bak of grill de zalm 8–10 minuten.','Stoom broccoli beetgaar en snijd komkommer en avocado.','Verdeel over twee kommen en serveer samen.']],
 ['Volkoren pasta met kip en spinazie',['volkoren pasta 200 g','kipfilet 300 g','spinazie 300 g','cherrytomaten 250 g','Parmezaan 30 g'],['Kook de pasta.','Bak kipblokjes gaar en voeg tomaten toe.','Laat spinazie slinken en meng met de pasta.','Verdeel over twee borden en strooi Parmezaan erover.']]
],
[
 ['Volkoren pasta met mager gehakt',['volkoren pasta 200 g','mager gehakt 300 g','passata 500 ml','courgette 1','Parmezaan 30 g'],['Kook de pasta.','Bak het gehakt rul en voeg courgette toe.','Voeg passata toe en laat 10 minuten zacht koken.','Meng met pasta en verdeel over twee borden.']],
 ['Aardappel-kip traybake',['aardappelen 600 g','kipfilet 320 g','paprika 2','courgette 1','olijfolie 1 el'],['Verwarm de oven op 200 °C.','Snijd alles in stukken en meng met olie en kruiden.','Rooster 30–35 minuten en keer halverwege.','Verdeel over twee borden.']]
],
[
 ['Gegrilde kip met rijst en groenten',['basmatirijst 220 g','kipfilet 340 g','paprika 2','broccoli 400 g','courgette 1'],['Kook de rijst.','Grill of bak de kip gaar.','Roerbak de groenten 6–8 minuten.','Serveer alles verdeeld over twee borden.']],
 ['Wraps met kalkoen en bonen',['volkoren wraps 4','kalkoengehakt 300 g','kidneybonen 240 g uitgelekt','paprika 1','sla 100 g'],['Bak kalkoengehakt met paprika.','Voeg bonen toe en verwarm door.','Warm de wraps kort op.','Vul vier wraps en verdeel over twee personen.']]
],
[
 ['Linzen-curry met rijst',['linzen 360 g gekookt','basmatirijst 200 g','spinazie 300 g','bloemkool 400 g','tomatenblokjes 400 g'],['Kook de rijst.','Bak bloemkool kort en voeg tomaat en linzen toe.','Laat 12 minuten pruttelen en roer spinazie erdoor.','Serveer met rijst voor twee personen.']],
 ['Kikkererwten couscous bowl',['couscous 200 g','kikkererwten 480 g uitgelekt','komkommer 1','tomaten 4','feta 100 g'],['Bereid couscous volgens de verpakking.','Spoel kikkererwten en snijd groente.','Meng alles en verkruimel feta erover.','Verdeel over twee kommen.']]
],
[
 ['Ovenforel met krieltjes en boontjes',['forelfilet 340 g','krieltjes 700 g','sperziebonen 500 g','citroen 1','dille'],['Rooster krieltjes 25–30 minuten op 200 °C.','Leg forel de laatste 12–15 minuten in de oven.','Kook boontjes beetgaar.','Serveer met citroen en dille voor twee personen.']],
 ['Zalm met zoete aardappel',['zalm 300 g','zoete aardappel 600 g','broccoli 400 g','citroen 1','olijfolie 1 el'],['Rooster blokjes zoete aardappel 25 minuten op 200 °C.','Bak of grill zalm 8–10 minuten.','Stoom broccoli.','Serveer met citroen verdeeld over twee borden.']]
],
[
 ['Milde kipcurry met witte rijst',['witte rijst 220 g','kipfilet 340 g','wortel 3','doperwten 200 g','paprika 1','lichte kokosmelk 250 ml'],['Kook de rijst.','Bak kip en groenten enkele minuten.','Voeg kokosmelk en milde currykruiden toe.','Laat 10 minuten sudderen en serveer met rijst.']],
 ['Teriyaki kip met noedels',['volkoren noedels 200 g','kipfilet 320 g','broccoli 350 g','wortel 2','teriyakisaus 60 ml'],['Kook de noedels.','Bak kip gaar en voeg groenten toe.','Roer teriyakisaus erdoor.','Meng met noedels en verdeel over twee kommen.']]
],
[
 ['Kalkoengehaktballetjes met couscous',['kalkoengehakt 340 g','couscous 200 g','tomatensaus 400 ml','courgette 1','paprika 1'],['Vorm gehaktballetjes en bak rondom bruin.','Voeg tomatensaus toe en laat 12 minuten zacht koken.','Bereid couscous en roer gebakken courgette en paprika erdoor.','Serveer voor twee personen.']],
 ['Chili con carne met rijst',['mager rundergehakt 300 g','rijst 200 g','kidneybonen 240 g uitgelekt','tomatenblokjes 400 g','paprika 1'],['Kook de rijst.','Bak gehakt en paprika.','Voeg bonen en tomaat toe en laat 15 minuten pruttelen.','Verdeel chili en rijst over twee borden.']]
]
];
function foodMeal(w,d){let cycle=(w-1)%2;return FOOD2[d][cycle]}
const get=(k,f)=>{try{let v=localStorage.getItem(k);return v===null?f:JSON.parse(v)}catch{return f}},set=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
function parseClock(v){let m=String(v||'').trim().match(/^(\d{1,2}):(\d{2})$/);if(!m)return 0;let sec=+m[1]*60+ +m[2];return +m[2]<60?sec:0}
function clock(sec){sec=Math.max(1,Math.round(sec));return Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')}
function goalSeconds(){return parseClock(get('goal10k','39:59'))||2399}
function goalPaceSeconds(){return goalSeconds()/10}
function adaptiveQuality(w){let original=Q[w-1],delta=goalPaceSeconds()-239.9;return original.replace(/(\d):(\d{2})/g,(x,m,ss)=>clock((+m*60+ +ss)+delta))}
function refreshGoal(){let t=get('goal10k','39:59');goalTimeDisplay.textContent=t;goalPaceDisplay.textContent=clock(goalPaceSeconds());let pr=get('pr10k','');let prEl=document.getElementById('prTimeDisplay');if(prEl)prEl.textContent=pr||'--:--';let title=get('raceTitle','RoadToYourGoal');let titleEl=document.getElementById('raceTitleDisplay');if(titleEl)window.RTYGRefreshPersonalGoal?.();document.title='RoadToYourGoal'}
const esc=s=>String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function scheduleStart(){let raw=get('startDate','');if(!raw)return null;let d=new Date(raw+'T12:00:00');if(isNaN(d))return null;d.setDate(d.getDate()-((d.getDay()+6)%7));return d}
function trainingDate(w,d){let start=scheduleStart();if(!start)return null;let x=new Date(start);x.setDate(x.getDate()+((w-1)*7)+d);return x}
function dateLabel(w,d){let x=trainingDate(w,d);return x?x.toLocaleDateString('nl-NL',{day:'2-digit',month:'2-digit'}):''}function fullDateLabel(w,d){let x=trainingDate(w,d);return x?x.toLocaleDateString('nl-NL',{weekday:'short',day:'2-digit',month:'short'}):''}
function isPastTrainingDay(w,d){let x=trainingDate(w,d);if(!x)return false;let today=new Date();today.setHours(0,0,0,0);x.setHours(0,0,0,0);return x<today}
function activityForPref(type,w,isLong){if(type==='kracht')return 'Kracht';if(type==='tempoloop')return adaptiveQuality(w);if(type==='duurloop')return isLong?L[w-1]:'8 km rustig';if(type==='thuis')return 'Thuis training';if(type==='thuisvideo')return 'Video Training';if(type==='plyometrisch')return 'Plyometrisch';return 'Rust / herstel'}
window.RTYGGetDisplayedPlan=function(w){
 const original=plan(w);
 return original.map((activities,d)=>activities.map((label,i)=>i===0?selectedRun(w,d,label):label));
};
window.RTYGWeekExerciseDetails=function(w,d){
 const acts=plan(w)[d]||[];
 if(acts.some(x=>/kracht/i.test(x)))return strengthSuggestions('kracht',w,d).map(x=>[x.name,x.sets||x.dose].filter(Boolean).join(' · '));
 if(acts.some(x=>/plyometrisch/i.test(x)))return plyoSuggestions(w,d).map(x=>[x.name,x.dose].filter(Boolean).join(' · '));
 if(acts.some(x=>/thuis training/i.test(x)))return homeSuggestions(w,d).map(x=>[x.name,x.dose].filter(Boolean).join(' · '));
 return [];
};
function plan(w){if(window.RTS40ProfilePlan){if(!window.RTS40ProfilePlan.isActive())return Array.from({length:7},()=>[]);return window.RTS40ProfilePlan.plan(w);}let pref=get('dayPreferences',null),pref2=get('dayPreferences2',['','','','','','','']);if(!Array.isArray(pref)||pref.length!==7)return [['Kracht'],['8 km rustig'],[adaptiveQuality(w)],['Kracht'],['Rust of optioneel 5–7 km rustig'],[L[w-1]],['Rust / herstel']];if(!Array.isArray(pref2)||pref2.length!==7)pref2=['','','','','','',''];let endurance=[];for(let i=0;i<7;i++){if(pref[i]==='duurloop'||pref2[i]==='duurloop')endurance.push(i)}let lastEndurance=endurance.length?endurance[endurance.length-1]:-1;return pref.map((type,i)=>[activityForPref(type,w,i===lastEndurance)])}
function fillWeeks(sel){for(let i=1;i<=12;i++)sel.add(new Option('Week '+i,i))}document.querySelectorAll('.weekSelect').forEach(fillWeeks);fillWeeks(foodWeek);D.forEach((x,i)=>{foodDay.add(new Option(x,i));});document.querySelector('.weekSelect').value=get('uiWeek',1);
function stepWeek(n){let el=document.querySelector('.weekSelect');el.value=Math.max(1,Math.min((window.RTS40ProfilePlan?.weeks()||12),+el.value+n));set('uiWeek',+el.value);selectedDay=0;rtygTrainingSubview=null;renderTraining()}function stepFoodWeek(n){foodWeek.value=Math.max(1,Math.min(12,+foodWeek.value+n));renderFood()}
let selectedDay=0;
// Native training subview. Kept in the same renderer so saving/rerendering retains the selected tool.
let rtygTrainingSubview=null;
function rtygShowTrainingSubview(view){const w=+document.querySelector('.weekSelect').value;if(rtygCompletedDay(w,selectedDay)&&['move','swap'].includes(view))return;if(isPastTrainingDay(w,selectedDay)&&!['move','garmin',null].includes(view))return;rtygTrainingSubview=view;renderTraining()}
function rtygTrainingToolButton(view,icon,title){return `<button type="button" class="rtyg-native-action" title="${title}" aria-label="${title}" onclick="rtygShowTrainingSubview('${view}')">${icon}</button>`}
function rtygTrainingToolPanel(view,content){return `<section class="rtyg-native-panel"><div class="rtyg-native-panel-head"><button type="button" class="rtyg-native-back" onclick="rtygShowTrainingSubview(null)">‹ Terug naar Mijn Training</button><h3>${({swap:'Andere training',move:'Verplaatsen',result:'Evaluatie'})[view]}</h3></div>${content}</section>`}

const LEG_CORE_EXERCISES=[
{name:'Squat',sets:'3 × 6–8',type:'Kracht leg-core',focus:'Benen, bilspieren en rompstabiliteit',img:'exercise-squat.jpg',how:'Zak gecontroleerd met de heupen naar achteren en kom beheerst omhoog.',tips:['Houd je rug neutraal','Knieën volgen je tenen','Stop voordat je techniek afneemt']},
{name:'Bulgarian split squat',sets:'3 × 8 per been',type:'Kracht leg-core',focus:'Eenzijdige beenkracht',img:'exercise-reverse-lunge.jpg',how:'Plaats één voet achter je op een lage bank en zak recht omlaag.',tips:['Begin zonder extra gewicht','Houd de voorste knie stabiel','Kies een comfortabele paslengte']},
{name:'Hip thrust',sets:'3 × 8–10',type:'Kracht leg-core',focus:'Bilspieren en heupstrekking',img:'exercise-glute-bridge.jpg',how:'Duw je heupen omhoog tot romp en bovenbenen één lijn vormen.',tips:['Span bovenaan aan','Overstrek je rug niet','Houd je kin licht ingetrokken']},
{name:'Standing calf raise',sets:'3 × 12–15',type:'Kracht leg-core',focus:'Kuitkracht en belastbaarheid',img:'exercise-calf-raise.png',how:'Kom langzaam op je voorvoeten en laat gecontroleerd zakken.',tips:['Niet veren','Volledige beweging','Gebruik steun indien nodig']},
{name:'Reverse lunge',sets:'3 × 8 per been',type:'Kracht leg-core',focus:'Benen, heupen en balans',img:'exercise-reverse-lunge.jpg',how:'Stap achteruit en zak tot beide knieën comfortabel gebogen zijn.',tips:['Houd je romp rechtop','Duw via de voorste voet','Beweeg gecontroleerd']},
{name:'Single-leg RDL',sets:'3 × 8 per been',type:'Kracht leg-core',focus:'Hamstrings, bilspieren en core',img:'exercise-single-leg-rdl.jpg',how:'Kantel vanuit de heup terwijl het vrije been naar achteren beweegt.',tips:['Houd je heupen recht','Rug blijft neutraal','Beweeg langzaam']}
];
const CHEST_ARM_EXERCISES=[
{name:'Push-up',sets:'3 × 8–15',type:'Kracht chest-arm',focus:'Borst, triceps en core',img:'strength-push-up.png',how:'Zak als één rechte plank tot je borst bijna de vloer raakt en duw terug.',tips:['Span je romp aan','Ellebogen licht schuin','Houd nek neutraal']},
{name:'Dumbbell chest press',sets:'3 × 8–12',type:'Kracht chest-arm',focus:'Borst en triceps',img:'strength-chest-press.png',how:'Druk de dumbbells vanaf borsthoogte recht omhoog en laat gecontroleerd zakken.',tips:['Voeten stevig op de vloer','Polsen recht','Schouders laag houden']},
{name:'Seated shoulder press',sets:'3 × 8–12',type:'Kracht chest-arm',focus:'Schouders en triceps',img:'strength-shoulder-press.png',how:'Druk de dumbbells vanuit schouderhoogte omhoog zonder je rug te overstrekken.',tips:['Romp aangespannen','Niet tegen elkaar slaan','Controleer de daling']},
{name:'Dumbbell biceps curl',sets:'3 × 10–12',type:'Kracht chest-arm',focus:'Biceps en onderarmen',img:'strength-biceps-curl.png',how:'Buig de ellebogen en breng de dumbbells omhoog zonder met je romp te zwaaien.',tips:['Ellebogen langs je lichaam','Polsen neutraal','Langzaam laten zakken']},
{name:'Bench triceps dip',sets:'3 × 8–12',type:'Kracht chest-arm',focus:'Triceps',img:'strength-triceps-dip.png',how:'Zak langs de bank door je ellebogen te buigen en duw gecontroleerd omhoog.',tips:['Schouders laag','Blijf dicht bij de bank','Kies een comfortabele diepte']},
{name:'One-arm dumbbell row',sets:'3 × 8–12 per arm',type:'Kracht chest-arm',focus:'Bovenrug, schouders en armen',img:'strength-one-arm-row.png',how:'Trek de dumbbell richting je heup terwijl je rug neutraal blijft.',tips:['Elleboog langs je romp','Draai je romp niet','Laat gecontroleerd zakken']}
];
const CORE_EXERCISES=[
{name:'Forearm plank',sets:'3 × 30–45 sec',type:'Core',focus:'Rompstabiliteit en houding',img:'core-forearm-plank.png',how:'Steun op onderarmen en tenen en houd je lichaam in één rechte lijn.',tips:['Ellebogen onder schouders','Span buik en billen aan','Laat je onderrug niet doorzakken']},
{name:'Dead bug',sets:'3 × 8 per zijde',type:'Core',focus:'Diepe buikspieren en rompcontrole',img:'core-dead-bug.png',how:'Strek afwisselend een arm en het tegenovergestelde been terwijl je onderrug contact houdt met de vloer.',tips:['Beweeg langzaam','Adem uit bij het strekken','Stop voordat je rug loskomt']},
{name:'Side plank',sets:'3 × 25–40 sec per zijde',type:'Core',focus:'Schuine buikspieren en heupstabiliteit',img:'core-side-plank.png',how:'Steun op één onderarm en houd je lichaam van hoofd tot voeten in een rechte lijn.',tips:['Elleboog onder schouder','Houd heupen hoog','Maak het makkelijker vanaf de knieën']},
{name:'Bird dog',sets:'3 × 8 per zijde',type:'Core',focus:'Rug, core en coördinatie',img:'core-bird-dog.png',how:'Strek vanuit handen en knieën één arm en het tegenovergestelde been zonder je romp te draaien.',tips:['Heupen blijven recht','Kijk naar de vloer','Houd bovenaan kort vast']},
{name:'Glute bridge march',sets:'3 × 10 totaal',type:'Core',focus:'Core, bilspieren en bekkenstabiliteit',img:'core-bridge-march.png',how:'Houd je heupen in brugpositie en til afwisselend één knie op.',tips:['Bekken blijft horizontaal','Span je billen aan','Maak kleine gecontroleerde passen']}
];
function enabledExercises(category,items){items=[...items,...(window.RTYGCustomExercises||[]).filter(x=>x.category===category)];const enabled=window.RTYGExerciseSettings?.allowed(category,items);return Array.isArray(enabled)?enabled:items}
function chooseExercises(category,items,w,d,defaultCount){const count=window.RTYGExerciseSettings?.count(category,defaultCount)??defaultCount;const unique=items.filter((x,i,a)=>a.findIndex(y=>y.name===x.name)===i);let seed=((w*73856093)^(d*19349663)^(category.length*83492791))>>>0;for(let i=unique.length-1;i>0;i--){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const j=Math.floor(seed/4294967296*(i+1));[unique[i],unique[j]]=[unique[j],unique[i]]}return unique.slice(0,Math.min(count,unique.length))}
function mixedExercises(category,images,w,d,count){const videos=(window.RTYGVideoLibrary?.selected(category)||[]).map(v=>({...v,name:v.title,kind:'video'}));return chooseExercises(category,[...images,...videos],w,d,count)}
function videoExerciseCard(x){const url=String(x.youtube_url||'');let id='';try{const u=new URL(url);id=u.hostname.includes('youtu.be')?u.pathname.slice(1):u.pathname.includes('/shorts/')?u.pathname.split('/')[2]:u.searchParams.get('v')||''}catch{}return `<article class="exerciseGuide rtyg-video-exercise"><button type="button" class="rtyg-video-play" data-rtyg-video="${esc(x.id)}"><img class="rtyg-video-thumb" src="https://img.youtube.com/vi/${esc(id)}/hqdefault.jpg" alt="${esc(x.name)}"><span>▶</span></button><div class="exerciseGuideBody"><h4>${esc(x.name)}</h4><p>▶ Video</p></div></article>`}
function selectedWorkoutMode(){return 'images'}
function exerciseVideos(){return ''}
function strengthSuggestions(kind,w,d){const source=enabledExercises('kracht',[...LEG_CORE_EXERCISES,...CHEST_ARM_EXERCISES,...CORE_EXERCISES]);return mixedExercises('kracht',source,w+rtygExerciseVariant('kracht',w,d)*997,d,4)}
        const RUN_ALTERNATIVES={
    1:[
      {name:'Rustige duurloop op tijd',detail:'50 minuten ontspannen in plaats van 8 km. Houd hetzelfde rustige praattempo.',effort:'Zelfde rustige aerobe belasting'},
      {name:'Progressieve rustige duurloop',detail:'8 km totaal: 5 km rustig, 2 km iets steviger, 1 km rustig uitlopen.',effort:'Zelfde afstand, iets meer variatie'},
      {name:'Herstel-fartlek',detail:'8 km rustig met 6 × 30 seconden vlot, telkens 2 minuten zeer rustig.',effort:'Vergelijkbare totale inspanning'}
    ],
    2:[
      {name:'6 × 4 minuten',detail:'6 × 4 minuten stevig met 90 seconden rustig dribbelen. Inclusief 10–15 minuten in- en uitlopen.',effort:'Zelfde totale kwaliteitstijd'},
      {name:'12 × 400 meter',detail:'12 × 400 meter circa 5–10 sec/km sneller dan het geplande kilometertempo. Herstel: 200 meter dribbel.',effort:'Korte herhalingen, vergelijkbare kwaliteitsbelasting'},
      {name:'10 × 2 minuten fartlek',detail:'10 minuten rustig, daarna 10 × 2 minuten stevig / 1 minuut rustig, gevolgd door 10 minuten uitlopen.',effort:'Vergelijkbare cardiovasculaire prikkel'},
      {name:'5 × 1 kilometer',detail:'5 × 1 km rond 10 km-tempo. Herstel: 2 minuten rustig dribbelen.',effort:'Klassieke 10 km-specifieke interval'},
      {name:'3 × 2 kilometer',detail:'3 × 2 km gecontroleerd stevig, iets langzamer dan 10 km-tempo. Herstel: 3 minuten dribbel.',effort:'Langere blokken voor tempovastheid'},
      {name:'4 × 6 minuten',detail:'4 × 6 minuten op drempelinspanning. Herstel: 2 minuten rustig.',effort:'Drempeltraining met beheersbare blokken'},
      {name:'Piramide 1-2-3-4-3-2-1',detail:'Loop 1-2-3-4-3-2-1 minuten vlot met telkens 1 minuut rustig herstel.',effort:'Variatie met oplopende en aflopende belasting'},
      {name:'8 × 600 meter',detail:'8 × 600 meter iets sneller dan 10 km-tempo. Herstel: 90 seconden dribbel.',effort:'Snelheid en loopeconomie'},
      {name:'20 minuten tempoloop',detail:'10–15 minuten inlopen, 20 minuten aaneengesloten comfortabel zwaar, daarna uitlopen.',effort:'Continue drempelprikkel'},
      {name:'3 × 8 minuten',detail:'3 × 8 minuten stevig met 2 minuten rustig dribbelen. Houd alle drie blokken gelijkmatig.',effort:'Duurzame drempelbelasting'}
    ],
    5:[
      {name:'Lange duurloop op tijd',detail:'Loop dezelfde verwachte tijd als de geplande afstand, volledig in rustig praattempo.',effort:'Zelfde duurbelasting'},
      {name:'Opgebroken lange duurloop',detail:'Verdeel de geplande afstand in 3 gelijke blokken met telkens 2 minuten wandelen of zeer rustig dribbelen.',effort:'Zelfde afstand, lagere piekbelasting'},
      {name:'Lange duurloop met rustige finish',detail:'Loop 80% van de geplande afstand rustig, daarna 10% iets steviger en de laatste 10% weer rustig.',effort:'Zelfde afstand en vergelijkbare totale inspanning'}
    ]
  };
  function altKey(w,d){return `run-alt-${w}-${d}`}
  function originalRun(w,d){return plan(w)[d].find(a=>/tempo|interval|×|@/i.test(String(a||'')))||plan(w)[d][0]}
  function requestAlternative(w,d){let options=tempoAlternatives();if(!isTempoDay(w,d)||!options.length)return;let old=get(altKey(w,d),null),idx=old?((old.idx+1)%options.length):0;set(altKey(w,d),{idx,accepted:false});renderTraining()}
  function acceptAlternative(w,d){let v=get(altKey(w,d),null);if(v){v.accepted=true;set(altKey(w,d),v);window.dispatchEvent(new Event('rtyg:plan-updated'));window.RTS40Sync?.uploadNow?.().catch(console.error);renderTraining()}}
  function clearAlternative(w,d){localStorage.removeItem(altKey(w,d));window.dispatchEvent(new Event('rtyg:plan-updated'));window.RTS40Sync?.uploadNow?.().catch(console.error);renderTraining()}
  function selectedRun(w,d,original){let v=get(altKey(w,d),null),options=tempoAlternatives();if(isTempoDay(w,d)&&v&&v.accepted&&options[v.idx]){let a=options[v.idx];return a.name+' · '+a.detail}return isTempoDay(w,d)?adjustedTempoLabel(original,w):original}
function dayCategories(d){return (window.RTS40ProfilePlan&&RTS40ProfilePlan.categoriesForDay)?RTS40ProfilePlan.categoriesForDay(d):profileTypesForDay(d)}
function isTempoDay(w,d){const cats=dayCategories(d);if(cats.includes('tempoloop'))return true;return plan(w)[d].some(a=>/tempo|interval|×|@/i.test(String(a||'')))}
function tempoFeedbackKey(w,d){return `tempo-feedback-${w}-${d}`}
function tempoLevelBefore(w){let level=0;for(let week=1;week<w;week++){for(let day=0;day<7;day++){let v=get(tempoFeedbackKey(week,day),null);if(v?.rating==='green')level++;if(v?.rating==='red')level--}}return Math.max(-3,Math.min(3,level))}
function adjustedTempoLabel(label,w){let level=tempoLevelBefore(w);if(!level)return label;let changed=String(label).replace(/(\d{1,2}):(\d{2})(?=\/km)/g,(all,m,sec)=>clock(+m*60+ +sec+(level>0?-5*level:8*Math.abs(level))));if(changed===String(label))changed+=level>0?` · iets zwaarder (+${level})`:` · iets makkelijker (${level})`;return changed}
function tempoAlternatives(){return RUN_ALTERNATIVES[2]||[]}
function replanKey(w,d){return `replan-${w}-${d}`}
function tempoOriginalDay(w){let p=plan(w);return p.findIndex(x=>/tempo|interval|×|@/i.test(String(x[0]||'')))}
function tempoMove(w){let d=tempoOriginalDay(w);return d>=0?get(replanKey(w,d),null):null}
function tempoDisplayForDay(w,d,base){let orig=tempoOriginalDay(w),mv=tempoMove(w);if(orig<0)return base;if(mv&&d===mv.target)return adaptiveQuality(w);if(mv&&d===orig)return 'Tempoloop verplaatst → '+D[mv.target];return base}
function validMoveDay(w,origin,target){return Number.isInteger(target)&&target>=0&&target<=6&&target!==origin&&!isPastTrainingDay(w,target)}
function hasOtherQuality(w,target){return (plan(w)[target]||[]).some(a=>/tempo|interval|×|@/i.test(String(a||'')))}
function heavyTrainingWarning(w,target){const labels=(plan(w)[target]||[]).map(String);const heavy=labels.some(a=>/tempo|interval|×|@|kracht|plyometrisch/i.test(a));return heavy?'Let op: op '+D[target]+' staat al een intensieve training. Controleer of deze combinatie voldoende herstel biedt. Toch verplaatsen?':null}
function tempoMoveBox(w,d){let orig=tempoOriginalDay(w),mv=tempoMove(w);if(orig<0)return '';if(d===orig){let choices=[0,1,2,3,4,5,6].filter(x=>validMoveDay(w,orig,x) && !hasOtherQuality(w,x));if(!choices.length&&!mv)return '';return `<div class="replanBox"><span class="replanBadge">TEMPOTRAINING</span><h4>${mv?'Verplaatst naar '+D[mv.target]:'Verplaats deze tempoloop'}</h4><p>Je kunt de snelle tempoloop naar een andere dag in dezelfde week verplaatsen. Je kunt naar een eerdere of latere dag in dezelfde week verplaatsen, zolang de datum niet voorbij is. Bij een zware training op de doeldag krijg je eerst een waarschuwing.</p><div class="replanActions">${choices.map(x=>`<button class="secondary" onclick="moveTempo(${w},${orig},${x})">${D[x]}</button>`).join('')}${mv?`<button class="danger" onclick="clearTempoMove(${w},${orig})">Herstellen</button>`:''}</div></div>`}if(mv&&d===mv.target)return `<div class="replanBox"><span class="replanBadge">EXTRA TEMPOTRAINING</span><h4>${esc(adaptiveQuality(w))}</h4><p>Verplaatst vanaf ${D[orig]}. Rond het resultaat hier af; dit blijft dezelfde tempotraining voor je succesrate.</p>${trainingResultBox(w,orig)}</div>`;return ''}
function moveTempo(w,orig,target){target=Number(target);if(!validMoveDay(w,orig,target))return alert('Kies een andere dag in dezelfde week die vandaag of later valt.');if(hasOtherQuality(w,target))return alert('Op deze dag staat al een interval- of tempotraining.');const warning=heavyTrainingWarning(w,target);if(warning&&!confirm(warning))return;set(replanKey(w,orig),{target,created:new Date().toISOString()});renderTraining()}
function clearTempoMove(w,orig){localStorage.removeItem(replanKey(w,orig));renderTraining()}

function replanTraining(w,d,target){target=Number(target);if(!validMoveDay(w,d,target))return alert('Kies een andere dag in dezelfde week die vandaag of later valt.');if(hasOtherQuality(w,target))return alert('Op deze dag staat al een interval- of tempotraining.');const warning=heavyTrainingWarning(w,target);if(warning&&!confirm(warning))return;set(replanKey(w,d),{target,created:new Date().toISOString()});renderTraining()}
function clearReplan(w,d){localStorage.removeItem(replanKey(w,d));renderTraining()}
function replanBox(w,d){let v=get(replanKey(w,d),null);if(v)return `<div class="replanBox"><span class="replanBadge">HERPLAND</span><h4>Tempoloop verplaatst naar ${D[v.target]}</h4><p>De tempotraining blijft verplicht. Rond hem op ${D[v.target]} af; daarna kun je hem als voltooid registreren.</p><div class="replanActions"><button class="secondary" onclick="clearReplan(${w},${d})">Herplanning wissen</button></div></div>`;let choices=[0,1,2,3,4,5,6].filter(x=>validMoveDay(w,d,x)&&!hasOtherQuality(w,x));return `<div class="replanBox"><span class="replanBadge">MOET NOG WORDEN INGEHAALD</span><h4>Wanneer haal je deze tempoloop in?</h4><p>Niet uitgevoerd betekent niet vervallen. Kies een nieuwe dag in dezelfde week.</p><div class="replanActions">${choices.map(x=>`<button class="secondary" onclick="replanTraining(${w},${d},${x})">${D[x]}</button>`).join('')}</div></div>`}
function alternativeBox(w,d){if(!isTempoDay(w,d))return '';let options=tempoAlternatives(),v=get(altKey(w,d),null);if(!v)return `<div class="tempoCoachInfo"><b>Dit is een tempotraining</b><p>Wil je deze training veranderen? Kies dan een alternatief met een vergelijkbare trainingsprikkel. Noteer na afloop altijd het resultaat. Die feedback is belangrijk voor de planning van toekomstige tempolopen.</p></div><div class="alternativeBox"><h4>Andere tempotraining?</h4><p>Kies een variant met ongeveer dezelfde trainingsbelasting.</p><div class="alternativeActions"><button class="secondary" onclick="requestAlternative(${w},${d})">↻ Alternatieve tempotraining aanvragen</button></div></div>`;let a=options[v.idx];return `<div class="tempoCoachInfo"><b>Dit is een tempotraining</b><p>Je kunt de training hieronder wijzigen. Vul na afloop ook het resultaat in; daarmee worden toekomstige tempolopen indien nodig iets zwaarder of makkelijker.</p></div><div class="alternativeBox ${v.accepted?'accepted':''}"><span class="altBadge">${v.accepted?'GEKOZEN ALTERNATIEF':'VOORSTEL'}</span><h4>${esc(a.name)}</h4><p><b>${esc(a.detail)}</b></p><p>${esc(a.effort)}</p>${v.accepted?'':`<div class="alternativeOriginal">Vervangt: ${esc(originalRun(w,d))}</div>`}<div class="alternativeActions"><button class="primary" onclick="acceptAlternative(${w},${d})">${v.accepted?'✓ Gekozen':'Deze kiezen'}</button><button class="secondary" onclick="requestAlternative(${w},${d})">Andere variant</button><button class="danger" onclick="clearAlternative(${w},${d})">Origineel gebruiken</button></div></div>`}
const PLYO_EXERCISES=[
{name:'Side skaters',dose:'3 × 20 totaal',img:'plyo-side-skaters.png',desc:'Spring zijwaarts van been naar been en land telkens gecontroleerd.'},
{name:'Side-to-side hops',dose:'3 × 20 totaal',img:'plyo-side-to-side.png',desc:'Spring met beide voeten kort en snel zijwaarts over een denkbeeldige lijn.'},
{name:'Lunge jumps',dose:'3 × 8 per been',img:'plyo-lunge-jumps.png',desc:'Wissel in de lucht van lungepositie en land zacht met gebogen knieën.'},
{name:'Pogo jumps',dose:'3 × 20',img:'plyo-pogo.png',desc:'Maak korte veerkrachtige sprongen vanuit enkels en voorvoeten met vrijwel gestrekte knieën.'},
{name:'2/20 side hops',dose:'2 × 20 seconden',img:'plyo-2-20-side.png',desc:'Maak gedurende 20 seconden snelle korte laterale sprongen en herstel daarna.'},
{name:'Single-leg lateral bounds',dose:'3 × 8 per kant',img:'plyo-lateral-bound.png',desc:'Spring zijwaarts op één been, stabiliseer kort en spring gecontroleerd terug.'},
{name:'Squat jumps',dose:'3 × 8–10',img:'plyo-squat-jump.png',desc:'Zak in een squat, spring explosief omhoog en land gecontroleerd.'},
{name:'Low hurdle hops',dose:'4 × 5 sprongen',img:'plyo-hurdle-hops.png',desc:'Spring kort en ritmisch over lage obstakels met minimale grondcontacttijd.'}
];
function plyoSuggestions(w,d){return mixedExercises('plyometrisch',enabledExercises('plyometrisch',PLYO_EXERCISES),w+rtygExerciseVariant('plyometrisch',w,d)*997,d,4)}
function plyoTrainingBox(w,d){let list=plyoSuggestions(w,d);return `<div class="hint">Plyometrisch · 4 oefeningen · variatie per week</div><div class="strengthSuggestions">${selectedWorkoutMode('plyometrisch',w,d)==='videos'?'':list.map((x,i)=>x.kind==='video'?videoExerciseCard(x):`<article class="exerciseGuide">${window.RTYGExerciseSettings?.mode()==='video'?'':`<img src="${x.img}" alt="${x.name}" loading="lazy">`}<div class="exerciseGuideBody"><div class="exerciseGuideTop"><div><span class="exerciseNumber">${i+1}</span><h4>${x.name}</h4></div><b>${x.dose}</b></div><p>${x.desc}</p></div></article>`).join('')}${selectedWorkoutMode('plyometrisch',w,d)==='videos'?exerciseVideos('plyometrisch',w,d):''}</div>`}
const HOME_EXERCISES=[
{name:'Dribbelen op de plaats',dose:'3 × 60 seconden',img:'home-dribble.png',desc:'Loop licht op de plaats, houd de passen kort en beweeg de armen ontspannen mee.'},
{name:'Squat zonder gewicht',dose:'3 × 12–15',img:'home-squat.png',desc:'Zak gecontroleerd met de heupen naar achteren en houd knieën in de richting van de tenen.'},
{name:'Lunges zonder gewicht',dose:'3 × 8–10 per been',img:'home-lunge.png',desc:'Stap ruim naar voren, zak beheerst en duw via de voorste voet terug omhoog.'},
{name:'Wall sit',dose:'3 × 30–45 seconden',img:'home-wallsit.png',desc:'Leun met de rug tegen de muur en houd knieën en heupen ongeveer in een rechte hoek.'},

{name:'Standing calf raises',dose:'3 × 15–20',img:'home-calfraise.png',desc:'Kom langzaam op de voorvoeten, houd bovenaan kort vast en zak gecontroleerd.'}
];
window.RTYGExerciseCatalog={'leg-core':LEG_CORE_EXERCISES,'chest-arm':CHEST_ARM_EXERCISES,core:CORE_EXERCISES,plyometrisch:PLYO_EXERCISES,thuis:HOME_EXERCISES};
function homeSuggestions(w,d){return chooseExercises('thuis',enabledExercises('thuis',HOME_EXERCISES),w+rtygExerciseVariant('thuis',w,d)*997,d,5)}
function homeTrainingBox(w,d){let list=homeSuggestions(w,d);return `<div class="hint">Thuis training · 5 oefeningen van deze week</div><div class="strengthSuggestions">${selectedWorkoutMode('thuis',w,d)==='videos'?'':list.map((x,i)=>x.kind==='video'?videoExerciseCard(x):`<article class="exerciseGuide">${window.RTYGExerciseSettings?.mode()==='video'?'':`<img src="${x.img}" alt="${x.name}" loading="lazy">`}<div class="exerciseGuideBody"><div class="exerciseGuideTop"><div><span class="exerciseNumber">${i+1}</span><h4>${x.name}</h4></div><b>${x.dose}</b></div><p>${x.desc}</p></div></article>`).join('')}${selectedWorkoutMode('thuis',w,d)==='videos'?exerciseVideos('thuis',w,d):''}</div>`}
function extraDate(w,d){
 const start=scheduleStart();
 if(!start)throw new Error('Er is geen startdatum voor het trainingsschema ingesteld.');
 const date=new Date(start);
 date.setDate(date.getDate()+(Number(w)-1)*7+Number(d));
 const y=date.getFullYear(),m=String(date.getMonth()+1).padStart(2,'0'),day=String(date.getDate()).padStart(2,'0');
 return `${y}-${m}-${day}`;
}
function extraDayKey(w,d){return `extra-activity-${extraDate(w,d)}`}
function rtygCompletedDay(w,d){
 const planDay=window.RTS40ProfilePlan?.plan?.(w)?.[d]||[];
 return planDay.some((a,i)=>a&&!/^(rust|geen activiteit)/i.test(String(a))&&get(`act-${w}-${d}-${i}`,false)===true);
}
window.RTYGCompletedDay=rtygCompletedDay;
function renderTraining(){let w=+document.querySelector('.weekSelect').value,p=window.RTYGGetDisplayedPlan?.(w)||plan(w);let overview=`<div class="weekOverview">${p.map((acts,d)=>{let ok=get(`act-${w}-${d}-0`,false);return `<button type="button" aria-pressed="${selectedDay===d}" class="weekDay ${selectedDay===d?'active':''} ${ok?'doneDay':''}" onclick="selectedDay=${d};rtygTrainingSubview=null;renderTraining()"><span class="dow">${D[d].slice(0,2).toUpperCase()}</span><span class="dayDate">${dateLabel(w,d)||'--/--'}</span><span class="ico weekIcons">${(()=>{const cats=acts.length?((window.RTS40ProfilePlan&&RTS40ProfilePlan.categoriesForDay)?RTS40ProfilePlan.categoriesForDay(d):profileTypesForDay(d)):[];return cats.slice(0,acts.length).map(cat=>`<span>${trainingIcon('',cat)}</span>`).join('')})()}</span></button>`}).join('')}</div>`;
let d=selectedDay,acts=p[d];if(rtygCompletedDay(w,d)&&['swap','move'].includes(rtygTrainingSubview))rtygTrainingSubview=null;let html=`<article class="card dayDetail" data-training-date="${extraDate(w,d)}"><div class="dayhead"><h3>${acts.length?(/Kracht/i.test(acts[0])?'🏋️':/Thuis/i.test(acts[0])?'🏠':/Plyometrisch/i.test(acts[0])?'⚡':/Rust/i.test(acts[0])?'🌿':'🏃'):''} ${D[d]} <small>${fullDateLabel(w,d)}</small></h3><span class="pill">week ${w}</span></div><h2 class="rtyg-training-title">Mijn Training</h2>${acts.length?'':'<div class="details noTraining">Geen training gepland. Het schema is op deze datum nog niet gestart.</div>'}`;if(!acts.length){rtygTrainingSubview=null;html+=`</article>`;trainingDays.innerHTML=overview+html;return}if(!rtygTrainingSubview)html+=rtygEnduranceAlternativeNotice(w,d,acts);
 if(!rtygTrainingSubview)acts.forEach((a,i)=>{
 const generalMove=rtygGeneralMoveFor(w,d,i);
 if(generalMove && generalMove.target!==d){return;}
 let k=`act-${w}-${d}-${i}`,ok=get(k,false),shown=i===0?a:a;const category=window.RTS40ProfilePlan?.categoriesForDay(d)?.[0];const simple=category==='wandelen'||category==='fietsen';const variant=simple?window.RTYGActivityVariants?.pick(category,w,d):null;const title=simple?window.RTYGCategories?.label(category)||category:shown;const details=simple?a:null;html+=`<div class="activity rtyg-planned-display"><div class="${ok?'done':''}"><b>${esc(/^(rust|geen activiteit)/i.test(shown)?'Rust / herstel':title)}</b>${simple?(details?`<div class="details">${esc(details)}</div>`:''):(d===2?'<div class="details">10–15 min inlopen + kern + uitlopen · max. 60 min</div>':'')}</div></div>`});if(!rtygTrainingSubview){for(const moved of rtygGeneralMovesArriving(w,d)){
 const done=get(`act-${w}-${moved.origin}-${moved.index}`,false);
 const cat=window.RTS40ProfilePlan?.categoriesForDay(moved.origin)?.[0]||'';
 html+=`<section class="rtyg-moved-arrival"><strong>${esc(moved.label)}</strong><small>Verplaatst vanaf ${D[moved.origin]}</small>${done?'<span class="rtyg-moved-done">✓ Afgerond</span>':`<button type="button" class="rtyg-moved-finish" onclick="rtygFinishMoved(${w},${moved.origin},${moved.index},${d})">✓ Training afronden</button>`}</section>`;
 }}
 if(!rtygTrainingSubview && (isPastTrainingDay(w,d)||rtygCompletedDay(w,d)) && acts.some(a=>a&&!/^(rust|geen activiteit)/i.test(a))){
 const completed=rtygCompletedDay(w,d);
 html+=`<nav class="rtyg-six-toolbar" aria-label="Historische trainingsacties">${completed?'':`<button type="button" title="Verplaatsen" aria-label="Verplaatsen" onclick="rtygShowTrainingSubview('move')">🗓️</button>`}${/kracht|plyometrisch|thuis video|thuis training/i.test(acts.join(' '))?'':`<button type="button" title="Garmin-activiteit" aria-label="Garmin-activiteit" onclick="rtygShowTrainingSubview('garmin')">⌚</button>`}</nav>`;
 }
 if(!rtygCompletedDay(w,d) && !isPastTrainingDay(w,d) && !rtygTrainingSubview && (acts.some(a=>a&&!/^(rust|geen activiteit)/i.test(a))||rtygGeneralMovesArriving(w,d).length))html+=`<nav class="rtyg-six-toolbar aria-label="Trainingsacties">
<button type="button" title="Alternatieve training" aria-label="Alternatieve training" onclick="rtygShowTrainingSubview('swap')">🔄</button>
<button type="button" title="Training verplaatsen" aria-label="Training verplaatsen" onclick="rtygShowTrainingSubview('move')">🗓️</button>
<button type="button" title="Resultaat invoeren" aria-label="Resultaat invoeren" onclick="rtygShowTrainingSubview('result')">✅</button>
<button type="button" title="Hoe is mijn tempo berekend?" aria-label="Hoe is mijn tempo berekend?" onclick="rtygToggleTool('info')">ⓘ</button>


</nav>`;if(!rtygTrainingSubview&&acts.includes('Thuis training'))html+=rtygExerciseVariantNotice('thuis',w,d)+homeTrainingBox(w,d);if(!rtygTrainingSubview&&acts.includes('Video Training')){html+=rtygExerciseVariantNotice('thuisvideo',w,d);const videos=window.RTYGVideoLibrary?.selected('thuisvideo')||[];if(videos.length){const chosen=videos[(((w-1)*7+d)+rtygExerciseVariant('thuisvideo',w,d))%videos.length];html+='<div class="strengthSuggestions">'+videoExerciseCard({...chosen,name:chosen.title,kind:'video'})+'</div>';}else{html+='<p class="hint">Geen goedgekeurde videotraining beschikbaar in de bibliotheek.</p>';}}if(!rtygTrainingSubview&&acts.includes('Plyometrisch'))html+=rtygExerciseVariantNotice('plyometrisch',w,d)+plyoTrainingBox(w,d);if(rtygTrainingSubview==='result'){const actual=window.RTYGGetDisplayedPlan?.(w)?.[d]?.[0]||acts[0];html+=`<div class="hint rtyg-evaluation-plan"><b>Je beoordeelt deze training:</b><p>${esc(actual||'Geen training gepland')}</p></div>`;}if(rtygTrainingSubview==='move')html+=rtygTrainingToolPanel('move',isTempoDay(w,d)?tempoMoveBox(w,d):rtygGeneralMoveBox(w,d));let rp=get(replanKey(w,2),null);if(!rtygTrainingSubview&&rp&&rp.target===d&&d!==2){let tempo=selectedRun(w,2,plan(w)[2][0]);html+=`<div class="activity replannedActivity"><div><b>${esc(tempo)}</b><div class="details">Herpland vanaf woensdag · deze tempoloop moet nog worden uitgevoerd</div></div></div>`;}if(rtygTrainingSubview==='swap')html+=rtygTrainingToolPanel('swap',isTempoDay(w,d)?alternativeBox(w,d):rtygExerciseAlternativeBox(w,d,acts));if(rtygTrainingSubview==='garmin')html+=`<section class="rtyg-native-panel rtyg-historical-garmin"><button type="button" class="rtyg-native-back" onclick="rtygShowTrainingSubview(null)">‹ Terug naar Mijn Training</button><p class="hint">Bekijk je gekoppelde Garmin-activiteit of kies een andere. Handmatige resultaatinvoer blijft vergrendeld.</p><div class="rtyg-eval-garmin"><div data-rtyg-garmin-slot></div></div></section>`;if(rtygTrainingSubview==='result'&&rtygOnlySimpleEvaluation(w,d))html+=rtygTrainingToolPanel('result',rtygSimpleEvaluation(w,d));if(rtygTrainingSubview==='result'&&!rtygOnlySimpleEvaluation(w,d))html+=rtygTrainingToolPanel('result',rtygDistanceResultFields(w,d)+`<div class="rtyg-eval-garmin"><button type="button" class="secondary" aria-expanded="false" onclick="rtygToggleEvaluationGarmin(this)">⌚ Garmin Connect openen</button><div data-rtyg-garmin-slot hidden></div></div>`+(isTempoDay(w,d)?trainingResultBox(w,d):''));if(!rtygTrainingSubview&&acts.some(a=>/^Kracht(?: |$)/i.test(String(a)))){let kind='kracht',suggestions=strengthSuggestions(kind,w,d);html+=rtygExerciseVariantNotice('kracht',w,d);html+=`<div class="hint">Kracht · ${suggestions.length} voorgestelde oefeningen</div><div class="strengthSuggestions">${selectedWorkoutMode('kracht',w,d)==='videos'?'':suggestions.map((x,i)=>x.kind==='video'?videoExerciseCard(x):`<article class="exerciseGuide">${x.img?`<img src="${x.img}" alt="Illustratie van ${x.name}" loading="lazy">`:''}<div class="exerciseGuideBody"><div class="exerciseGuideTop"><div><span class="exerciseNumber">${i+1}</span><h4>${x.name}</h4></div><span class="setsBadge">${x.sets}</span></div><span class="exerciseType">${x.type}</span><p class="exerciseFocus">${x.focus}</p><p>${x.how}</p><details><summary>Techniektips</summary><ul>${x.tips.map(t=>`<li>${t}</li>`).join('')}</ul></details></div></article>`).join('')}${selectedWorkoutMode('kracht',w,d)==='videos'?exerciseVideos('kracht',w,d):''}</div>`;let strength=get(`str-${w}-${d}`,[]);strength.forEach((x,i)=>html+=strengthNote(x,w,d,i));html+=strengthForm(w,d)}html+=`</article>`;
if(rtygTrainingSubview){trainingDays.innerHTML=overview+html;return;}
let extras=get(extraDayKey(w,d),[]);
html+=`<details class="card extraCard rtyg-new-training"><summary>＋ Nieuwe training</summary>
${extras.map((x,i)=>renderExtraTrainingCard(w,d,i,x)).join('')}

<div class="extraChoice"><button class="linkbtn" type="button" onclick="showExtraLibrary(${w},${d})">Training laden</button><button class="linkbtn" type="button" onclick="toggle('weekly-extra-form')">Training zelf invoeren</button></div>
<div id="weekly-extra-library"></div><div class="form" id="weekly-extra-form"><input id="weekly-extra-name" placeholder="Bijv. Padel"><div class="field"><textarea id="weekly-extra-note" placeholder="Dag, duur, afstand of notitie"></textarea></div><button class="primary" onclick="saveWeeklyExtra(${w},${d})">Opslaan</button></div></details>`;trainingDays.innerHTML=overview+html;window.RTYGCoachGuide?.decorateTraining?.()}
const PLANNED_WORK=[24,20.4,24,24.5,24,20.4,24,24.5,24,20.1,24,11.8];
function resultKey(w,d){return tempoFeedbackKey(w,d)}
function trainingResultBox(w,d){let v=get(resultKey(w,d),{rating:'',note:'',saved:false});if(v.saved){let label=v.rating==='green'?'✅ Dit was prima te doen':v.rating==='orange'?'🟠 Hakken over de sloot':'🔴 Bij lange na niet gehaald';return `<div class="resultBox tempoFeedback"><div class="hint">RESULTAAT TEMPOTRAINING</div><div class="resultCompact"><b>${label}</b><p>${v.rating==='green'?'Toekomstige tempolopen worden iets zwaarder.':v.rating==='orange'?'Toekomstige tempolopen blijven op hetzelfde niveau.':'Toekomstige tempolopen worden iets makkelijker.'}</p>${v.note?`<div class="meta">${esc(v.note)}</div>`:''}<button class="editResult" onclick="editTrainingResult(${w},${d})">✎ Bewerken</button></div></div>`}return `<div class="resultBox tempoFeedback"><div class="hint">RESULTAAT TEMPOTRAINING</div><b>Hoe zwaar was deze tempotraining?</b><p class="details">Vul dit na iedere tempoloop in. De app gebruikt het resultaat uitsluitend om toekomstige tempolopen aan te passen; het verandert je voortgangsscore niet.</p><div class="resultStatus tempoRating"><button class="${v.rating==='green'?'active':''}" data-status="green" onclick="setResultStatus(${w},${d},'green')">✅ Dit was prima te doen</button><button class="${v.rating==='orange'?'active':''}" data-status="orange" onclick="setResultStatus(${w},${d},'orange')">🟠 Hakken over de sloot</button><button class="${v.rating==='red'?'active':''}" data-status="red" onclick="setResultStatus(${w},${d},'red')">🔴 Bij lange na niet gehaald</button></div><div class="field"><label>Notitie (optioneel)</label><textarea id="resultNote" placeholder="Wat ging goed of waar liep je tegenaan?">${esc(v.note||'')}</textarea></div><button class="primary" onclick="saveTrainingResult(${w},${d})">Resultaat opslaan</button></div>`}
function editTrainingResult(w,d){let v=get(resultKey(w,d),{});v.saved=false;set(resultKey(w,d),v);renderTraining()}
function setResultStatus(w,d,rating){let v=get(resultKey(w,d),{});v.rating=rating;set(resultKey(w,d),v);renderTraining()}
function saveTrainingResult(w,d){let v=get(resultKey(w,d),{});if(!v.rating)return alert('Kies eerst groen, oranje of rood.');v.note=document.querySelector('#resultNote')?.value.trim()||'';v.saved=true;set(resultKey(w,d),v);set(`act-${w}-${d}-0`,true);renderTraining()}
function showExtraLibrary(w,d){
 const host=document.querySelector('#weekly-extra-library');if(!host)return;
 const categories=window.RTYGCategories?.all?.()||[];
 host.innerHTML='<div class="extraLibrary"><select id="extraLibraryType">'+categories.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.label)+'</option>').join('')+'</select><button class="primary" onclick="addExtraFromLibrary('+w+','+d+')">Ophalen</button></div>';
}
function extraLibraryItems(type){
 if(['interval','tempoloop','duurloop'].includes(type)){
  const key=type==='tempoloop'?'tempo':type;
  return (window.RTYGRunningSelection?.cache?.[key]||[]).filter(x=>x.active!==false).map(x=>({name:x.title,note:x.description||'',item:x,kind:'running',key}));
 }
 if(['wandelen','fietsen'].includes(type))return (window.RTYGActivityVariants?.enabled(type)||[]).map(x=>({name:x.name,note:x.description||'',kind:'activity'}));
 const catalog=window.RTYGExerciseCatalog||{};
 const pictures=type==='kracht'?[...(catalog['leg-core']||[]),...(catalog['chest-arm']||[]),...(catalog.core||[])]:catalog[type]||[];
 const custom=(window.RTYGCustomExercises||[]).filter(x=>x.category===type&&x.active!==false);
 const allowed=window.RTYGExerciseSettings?.allowed(type,[...pictures,...custom])||[...pictures,...custom];
 const videos=(window.RTYGVideoLibrary?.selected(type)||[]).map(x=>({name:x.title,note:'▶ Video',kind:'video',id:x.id,youtube_url:x.youtube_url||''}));
 return [...allowed.map(x=>({name:x.name,note:x.desc||x.description||'',kind:'exercise'})),...videos];
}
async function addExtraFromLibrary(w,d){
 const type=document.querySelector('#extraLibraryType')?.value;if(!type)return;
 const pool=extraLibraryItems(type);if(!pool.length){alert('Geen goedgekeurde trainingen of oefeningen in deze categorie.');return}
 // A stable selection for this saved extra activity, with no changes on refresh.
 const k=extraDayKey(w,d),existing=get(k,[]);const seed=(w*73856093+existing.length*19349663+type.length*83492791)>>>0;
 const selected=pool[seed%pool.length];const category=window.RTYGCategories?.label(type)||type;
 let note=selected.note||'';
 if(selected.kind==='running'){
  const advice=window.RTYGPlanEngine?.advice?.(selected.name,w,selected.key)||{};
  note=[advice.schemaText&&'Schematempo: '+advice.schemaText,advice.text&&'Persoonlijk richttempo: '+advice.text,selected.item.recovery&&'Herstel: '+selected.item.recovery+' min',note].filter(Boolean).join(' · ');
 }
 existing.push({name:category,note:selected.name+(note?' · '+note:''),libraryType:type,libraryItem:selected.name,libraryKind:selected.kind,videoId:selected.kind==='video'?selected.id:null,videoUrl:selected.kind==='video'?selected.youtube_url||'':''});
 set(k,existing);window.dispatchEvent(new Event('rtyg:plan-updated'));window.RTS40Sync?.uploadNow?.().catch(console.error);renderTraining();
}
function extraCategory(x){
 const label=String(x.libraryType||x.category||x.name||'').toLowerCase();
 return ({'intervaltraining':'interval','tempoloop':'tempoloop','duurloop':'duurloop','wandelen':'wandelen','fietsen':'fietsen','hardlopen':'duurloop','krachttraining':'kracht','plyometrisch':'plyometrisch'})[label]||label;
}
function extraVideoUrl(x){
 if(x.libraryKind!=='video'&&x.libraryType!=='thuisvideo')return '';
 let url=x.videoUrl||'';
 if(!url){
  const videos=window.RTYGVideoLibrary?.selected('thuisvideo')||[];
  const video=videos.find(v=>(x.videoId!=null&&String(v.id)===String(x.videoId))||v.title===x.libraryItem);
  url=video?.youtube_url||'';
 }
 try{
  const u=new URL(url);
  const host=u.hostname.toLowerCase();
  if(u.protocol!=='https:'||!['youtube.com','www.youtube.com','m.youtube.com','youtu.be','www.youtu.be'].includes(host))return '';
  return u.href;
 }catch{return ''}
}
function renderExtraTrainingCard(w,d,i,x){
 const category=extraCategory(x);
 const distance=['wandelen','fietsen','duurloop','tempoloop','interval'].includes(category);
 const completed=x.completed===true;
 const title=esc(x.name||'Training'),note=esc(x.note||'');
 const checkbox=`<label class="activity rtyg-extra-activity"><input type="checkbox" ${completed?'checked':''} onchange="setExtraCompleted(${w},${d},${i},this.checked)"><span><strong>${title}</strong>${note?`<small>${note}</small>`:''}</span></label>`;
 const distanceField=distance?(window.RTYGAdventures?.extra(w,d,i,category)||`<div class="rtyg-distance-field"><label>Afgelegde afstand (km) <input id="rtyg-extra-manual-${w}-${d}-${i}" type="number" min="0.01" max="1000" step="0.01" value="${Number(x.distanceKm)>0?Number(x.distanceKm):''}"></label><button type="button" onclick="rtygSaveExtraManualDistance(${w},${d},${i})">Afstand opslaan</button></div>`):'';
 const videoUrl=extraVideoUrl(x);
 const videoId=(()=>{if(!videoUrl)return '';try{const u=new URL(videoUrl);const id=u.hostname.endsWith('youtu.be')?u.pathname.split('/')[1]:u.pathname.startsWith('/shorts/')||u.pathname.startsWith('/embed/')?u.pathname.split('/')[2]:u.searchParams.get('v');return /^[a-zA-Z0-9_-]{11}$/.test(id||'')?id:''}catch{return ''}})();
 const videoLink=videoUrl?`<a class="rtyg-extra-video-link" href="${esc(videoUrl)}" target="_blank" rel="noopener noreferrer">${videoId?`<img src="https://img.youtube.com/vi/${videoId}/hqdefault.jpg" alt="Videovoorbeeld" loading="lazy" style="width:160px;max-width:100%;border-radius:9px;display:block;margin-bottom:8px">`:''}▶ Bekijk video</a>`:'';
 return `<section class="rtyg-extra-training" aria-label="Extra training ${title}">
 <div class="rtyg-extra-training-top"><strong>${title}</strong><details class="rtyg-extra-actions"><summary aria-label="Acties voor ${title}" title="Trainingacties">⋯</summary><div class="rtyg-extra-action-menu"><button type="button" onclick="removeExtraTraining(${w},${d},${i})">Training verwijderen</button></div></details></div>
 ${checkbox}
 ${videoLink}
 ${distanceField}
 </section>`;
}
function removeExtraTraining(w,d,i){
 if(!window.confirm('Deze extra training verwijderen?'))return;
 window.RTYGAdventures?.removeExtra?.(w,d,i);
 removeItem(extraDayKey(w,d),i);
 renderTraining();window.dispatchEvent(new Event('rtyg:plan-updated'));
 window.RTS40Sync?.uploadNow?.().catch(console.error);
}
function setExtraCompleted(w,d,i,completed){
 const k=extraDayKey(w,d),items=get(k,[]);
 if(!items[i])return;
 items[i].completed=!!completed;
 set(k,items);
 window.RTYGRewards?.draw?.();
 window.RTS40Sync?.uploadNow?.().catch(console.error);
}
function saveWeeklyExtra(w,d){let name=document.querySelector('#weekly-extra-name').value.trim();if(!name)return;let k=extraDayKey(w,d),a=get(k,[]);a.push({name,date:extraDate(w,d),note:document.querySelector('#weekly-extra-note').value.trim()});set(k,a);window.dispatchEvent(new Event('rtyg:plan-updated'));window.RTS40Sync?.uploadNow?.().catch(console.error);renderTraining()}
function strengthNote(x,w,d,i){return `<div class="log"><div class="logtop"><div><b>🏋️ ${esc(x.exercise)}</b><div class="details">${x.sets.length} sets · ${esc(x.note)}</div></div><button class="danger" onclick="removeItem('str-${w}-${d}',${i});renderTraining()">×</button></div><ol class="sets">${x.sets.map((s,j)=>`<li>Set ${j+1}: ${s.reps} herhalingen × ${s.weight} kg</li>`).join('')}</ol></div>`}
function strengthForm(w,d){return `<button class="linkbtn" onclick="toggle('strform-${d}')">＋ Krachtoefening toevoegen</button><div class="form" id="strform-${d}"><div class="grid2"><input id="ex-${d}" placeholder="Oefening, bijv. Squat"><select id="sc-${d}" onchange="drawSets(${d})">${[1,2,3,4,5,6].map(n=>`<option ${n===3?'selected':''}>${n}</option>`).join('')}</select></div><div class="hint">Aantal sets</div><div id="sets-${d}"></div><textarea id="sn-${d}" placeholder="Notitie, bijv. techniek voelde goed"></textarea><button class="primary" onclick="saveStrength(${w},${d})">Oefening opslaan</button></div>`}
function drawSets(d){let n=+document.querySelector(`#sc-${d}`).value,el=document.querySelector(`#sets-${d}`);el.innerHTML=Array.from({length:n},(_,i)=>`<div class="setrow"><span>Set ${i+1}</span><input type="number" min="0" id="rep-${d}-${i}" placeholder="Herhalingen"><input type="number" min="0" step="0.5" id="kg-${d}-${i}" placeholder="Gewicht kg"></div>`).join('')}
function saveStrength(w,d){let ex=document.querySelector(`#ex-${d}`).value.trim(),n=+document.querySelector(`#sc-${d}`).value;if(!ex)return alert('Vul een oefening in.');let sets=Array.from({length:n},(_,i)=>({reps:+document.querySelector(`#rep-${d}-${i}`).value||0,weight:+document.querySelector(`#kg-${d}-${i}`).value||0}));let k=`str-${w}-${d}`,a=get(k,[]);a.push({exercise:ex,sets,note:document.querySelector(`#sn-${d}`).value.trim()});set(k,a);renderTraining()}
function saveAlt(w,d){let name=document.querySelector(`#an-${d}`).value.trim();if(!name)return;let k=`alt-${w}-${d}`,a=get(k,[]);a.push({name,note:document.querySelector(`#at-${d}`).value.trim()});set(k,a);renderTraining()}function removeItem(k,i){if(/^weekly-extra-\d+$/.test(k))window.RTYGAdventures?.removeLegacyExtra?.(Number(k.split('-').at(-1)),i);let a=get(k,[]);a.splice(i,1);set(k,a);window.RTYGRewards?.draw?.();window.RTS40Sync?.uploadNow?.().catch(console.error)}function toggle(id){let e=document.querySelector('#'+id);e.classList.toggle('open');if(id.startsWith('strform')&&e.classList.contains('open'))drawSets(+id.split('-')[1])}
  // Nutrition is stored per user and calendar date in Supabase, not in app_state.
// Nutrition data are authoritative in Supabase; rewards keeps a user-scoped in-memory cache.
function renderFood(){
 const w=+foodWeek.value,d=+foodDay.value,v=window.RTYGRewards?.nutritionEntry?.(w,d)||{},m=foodMeal(w,d);
 const choice=(name,value)=>`<fieldset class="nutrition-choice"><legend>${name}</legend><label><input type="radio" name="${value}" value="" ${v[value]==null?'checked':''}> Niet ingevuld</label><label><input type="radio" name="${value}" value="yes" ${v[value]==='yes'?'checked':''}> Ja</label><label><input type="radio" name="${value}" value="no" ${v[value]==='no'?'checked':''}> Nee</label></fieldset>`;
 foodPanel.innerHTML=`<article class="card"><div class="dayhead"><h3>🥗 Maaltijdsuggestie voor ${D[d]}</h3></div><img class="foodHero" src="${FOOD_IMG[d]}" alt="${esc(m[0])}" loading="lazy"><div class="meal"><div class="hint">AVONDETEN · 2 PERSONEN</div><b>${esc(m[0])}</b><div class="ingredients">${m[1].map(x=>`<span class="ingredient">${esc(x)}</span>`).join('')}</div><div class="recipe"><h4>Recept</h4><ol>${m[2].map(x=>`<li>${esc(x)}</li>`).join('')}</ol></div></div></article><article class="card"><h3>Dagregistratie</h3><p class="hint">Beide vragen zijn optioneel. De XP-waarden zijn instelbaar via Configuratie.</p>${choice('Gesnoept of chips op?','snacks')}${choice('Alcohol op?','alcoholChoice')}<div class="field"><label for="foodNote">Notitie</label><textarea id="foodNote" placeholder="Optionele notitie">${esc(v.note||'')}</textarea></div><button class="primary" id="saveFoodButton" onclick="saveFood()" ${window.RTYGRewards?.nutritionReady?.()?'':'disabled'}>Dag opslaan</button><div id="foodSaved" class="saved" role="status">${window.RTYGRewards?.nutritionReady?.()?'':'Dagregistraties laden…'}</div></article>`;
 if(!window.RTYGRewards?.nutritionReady?.())window.RTYGRewards?.loadNutrition?.().then(()=>{if(+foodWeek.value===w&&+foodDay.value===d)renderFood()}).catch(err=>{const status=document.getElementById('foodSaved');if(status)status.textContent='⚠ '+err.message});
}
async function saveFood(){
 const w=+foodWeek.value,d=+foodDay.value;
 const choice=n=>document.querySelector(`input[name="${n}"]:checked`)?.value||null;
 const entry={snacks:choice('snacks'),alcoholChoice:choice('alcoholChoice'),note:document.getElementById('foodNote')?.value.trim()||''};
 const button=document.getElementById('saveFoodButton'),status=document.getElementById('foodSaved');
 if(button)button.disabled=true;if(status)status.textContent='Opslaan in Supabase…';
 try{
  const before=window.RTYGRewards.tally().xp;
  await window.RTYGRewards.saveNutrition(w,d,entry);
  const after=window.RTYGRewards.tally().xp,delta=after-before,cfg=window.RTYGRewards.config();
  const snack=entry.snacks==='yes'?Number(cfg.nutrition?.snacksYes??-3):entry.snacks==='no'?Number(cfg.nutrition?.snacksNo??2):0;
  const alcohol=entry.alcoholChoice==='yes'?Number(cfg.nutrition?.alcoholYes??-3):entry.alcoholChoice==='no'?Number(cfg.nutrition?.alcoholNo??2):0;
  if(status)status.textContent=`✓ Opgeslagen in Supabase · Snack ${snack} XP · Alcohol ${alcohol} XP · Totaal ${after} XP`;
  window.RTYGRewards.draw();if(delta)window.RTYGRewards.celebrateNutrition?.(delta,after);
 }catch(err){console.error('Voeding opslaan mislukt',err);if(status)status.textContent='⚠ Niet opgeslagen: '+(err.message||err)}finally{if(button)button.disabled=false}
}

function weekWeight(w){let direct=get(`progress-weight-${w}`,'');if(direct!==''&&direct!==null)return direct;for(let d=6;d>=0;d--){let old=get(`prog-${w}-${d}`,null);if(old&&old.weight!==''&&old.weight!=null)return old.weight}return ''}
function activityWeight(label){let text=String(label||'');if(/Rust/i.test(text))return 0;if(/tempo|interval|×|@/i.test(text))return 3;let m=text.match(/(\d+(?:[.,]\d+)?)\s*km/i);if(m&&parseFloat(m[1].replace(',','.'))>=10)return 2;return 1}
function weekSuccess(w){try{let items=plan(w),earned=0,total=0;items.forEach((acts,d)=>acts.forEach((a,i)=>{let shown=i===0?a:a,weight=activityWeight(shown);if(!weight)return;total+=weight;if(get(`act-${w}-${d}-${i}`,false))earned+=weight}));return {earned,total,rate:total?Math.round(earned/total*100):0}}catch(err){console.warn('Succesrate kon niet worden berekend',err);return {earned:0,total:0,rate:0}}}
function rateClass(rate){return rate>=80?'rateGood':rate>=50?'rateMid':'rateLow'}
function weekWeight(w){try{let direct=get(`progress-weight-${w}`,'');if(direct!==''&&direct!==null)return direct;for(let d=6;d>=0;d--){let old=get(`prog-${w}-${d}`,null);if(old&&old.weight!==''&&old.weight!=null)return old.weight}}catch(e){}return ''}
function renderProgress(){const el=document.getElementById('progressPanel');if(el)el.replaceChildren();}

function saveWeekWeight(w,value){set(`progress-weight-${w}`,value);renderProgress()}
const TEST_MOMENTS=[{week:3,km:3,label:'3 km zo snel mogelijk'},{week:6,km:5,label:'5 km zo snel mogelijk'},{week:9,km:7,label:'7 km zo snel mogelijk'}];
function testSecs(v){if(!v)return 0;let p=v.split(':').map(Number);return p.length===2&&p.every(Number.isFinite)?p[0]*60+p[1]:0}
function testPace(v,km){let sec=testSecs(v);if(!sec)return '–';let p=Math.round(sec/km),m=Math.floor(p/60),s=String(p%60).padStart(2,'0');return `${m}:${s}/km`}
function renderTests(){if(!document.querySelector('#testPanel'))return;testPanel.innerHTML=TEST_MOMENTS.map(t=>{let v=get(`test-${t.week}`,{time:'',note:''});return `<div class="testMoment"><span class="pill">week ${t.week}</span><div class="testDistance">${t.km} kilometer</div><b>${t.label}</b><p class="hint">Volledige inspanning. Noteer je nettotijd; het tempo wordt automatisch berekend.</p><div class="testMomentGrid"><label>Tijd (mm:ss)<input id="testtime-${t.week}" inputmode="numeric" placeholder="bijv. 11:45" value="${esc(v.time)}"></label><label>Notitie<input id="testnote-${t.week}" placeholder="parcours, weer, gevoel…" value="${esc(v.note)}"></label></div>${v.time?`<div class="savedTest">✓ ${esc(v.time)} · gemiddeld ${testPace(v.time,t.km)}</div>`:''}<button class="primary" style="margin-top:9px" onclick="saveTest(${t.week})">Meetmoment opslaan</button></div>`}).join('')}
function saveTest(w){let t=TEST_MOMENTS.find(x=>x.week===w),time=document.querySelector(`#testtime-${w}`).value.trim(),note=document.querySelector(`#testnote-${w}`).value.trim();if(time&&!/^\d{1,2}:\d{2}$/.test(time))return alert('Gebruik tijd als mm:ss, bijvoorbeeld 11:45.');set(`test-${w}`,{time,note});renderTests()}
document.querySelectorAll('.tabs button').forEach(b=>b.onclick=()=>{document.querySelectorAll('.tabs button,.view').forEach(x=>x.classList.remove('active'));b.classList.add('active');document.querySelector('#'+b.dataset.tab).classList.add('active')});document.querySelector('.weekSelect').addEventListener('change',e=>{set('uiWeek',+e.target.value);selectedDay=0;rtygTrainingSubview=null;renderTraining()});foodWeek.onchange=foodDay.onchange=renderFood;refreshGoal();renderTraining();renderFood();renderTests();try{renderProgress()}catch(e){console.error(e)}if('serviceWorker'in navigator)addEventListener('load',()=>navigator.serviceWorker.register('./sw.js?v=36'));



(()=>{if(document.getElementById('rtyg-native-training-style'))return;const style=document.createElement('style');style.id='rtyg-native-training-style';style.textContent=`
#trainingDays .rtyg-native-actions{display:inline-flex;gap:6px;margin:10px 0 0 0;align-items:center;flex-wrap:wrap}
#trainingDays .rtyg-native-action{border:1px solid #d6e4e9;background:#f7fafb;border-radius:9px;width:34px;height:32px;padding:0;cursor:pointer;font-size:16px}
#trainingDays .rtyg-native-panel{background:#fff;border:1px solid #d7e5ec;border-radius:14px;padding:16px;margin:14px 0}
#trainingDays .rtyg-native-panel-head{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:15px}
#trainingDays .rtyg-native-panel-head h3{margin:0;font-size:18px}
#trainingDays .rtyg-native-back{border:0;background:#e7f5ed;color:#075d48;border-radius:9px;padding:10px 13px;font-weight:700;cursor:pointer}
#trainingDays .rtyg-native-panel .alternativeBox,#trainingDays .rtyg-native-panel .replanBox,#trainingDays .rtyg-native-panel .resultBox{display:block!important}
`;document.head.append(style)})();

/* Unified controls for the existing tempo-focus panel. This is intentionally integrated
   with the app renderer rather than loaded as a competing script. */
(()=>{'use strict';
let activeTool=null,queued=false,updating=false;
const names={swap:'Andere training',move:'Verplaatsen',result:'Evaluatie'};
const classes={swap:'.tf-blue',move:'.tf-red',result:'.tf-green'};
function sync(){
 if(updating)return;updating=true;
 try{
  const card=document.querySelector('#trainingDays .dayDetail');
  if(!card)return;
  const panel=card.querySelector('.tf-panel');
  const activity=card.querySelector('.tf-primaryQualityActivity')||card.querySelector('.activity');
  if(!panel||!activity)return;
  let bar=card.querySelector('.rtyg-unified-actions');
  if(!bar){bar=document.createElement('div');bar.className='rtyg-unified-actions';activity.after(bar)}
  // All action buttons live directly beneath the main activity, in the same visual card.
  const available=Object.keys(classes).filter(key=>panel.querySelector(classes[key]));
  bar.replaceChildren();
  for(const key of available){const button=document.createElement('button');button.type='button';button.dataset.rtygTool=key;button.title=names[key];button.setAttribute('aria-label',names[key]);button.textContent=({swap:'🔄',move:'📅',result:'✅'})[key];bar.append(button)}
  panel.classList.add('rtyg-unified-panel');
  const sections=panel.querySelector('.tf-sections');
  if(!sections)return;
  let back=panel.querySelector('.rtyg-unified-back');
  if(!back){back=document.createElement('button');back.type='button';back.className='rtyg-unified-back';back.textContent='‹ Terug naar Mijn Training';panel.prepend(back)}
  if(activeTool&&!available.includes(activeTool))activeTool=null;
  panel.hidden=!activeTool;
  back.hidden=!activeTool;
  for(const key of Object.keys(classes)){
   const section=sections.querySelector(classes[key]);if(section)section.hidden=activeTool!==key;
  }
  card.classList.toggle('rtyg-unified-open',!!activeTool);
 }finally{updating=false}
}
function schedule(){if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;sync()})}
document.addEventListener('click',e=>{
 const button=e.target.closest('[data-rtyg-tool],.rtyg-unified-back');if(!button)return;
 e.preventDefault();e.stopPropagation();
 activeTool=button.matches('.rtyg-unified-back')?null:button.dataset.rtygTool;
 schedule();
},true);
function init(){const host=document.getElementById('trainingDays');if(!host)return;
 const observer=new MutationObserver(changes=>{
  if(changes.some(c=>c.target===host)){activeTool=null}
  // Ignore mutations made to the action bar itself.
  if(changes.some(c=>!c.target.closest?.('.rtyg-unified-actions,.rtyg-unified-back')))schedule();
 });
 observer.observe(host,{childList:true,subtree:true});schedule();
 window.addEventListener('rts40:state-changed',schedule);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();

(()=>{if(document.getElementById('rtyg-extra-unified-style'))return;
 const style=document.createElement('style');style.id='rtyg-extra-unified-style';style.textContent=`
 .extraCard .rtyg-extra-training{border:1px solid #c9dfe9;border-radius:14px;background:#f3f8fb;padding:15px;margin:12px 0;color:#12324b}
 .extraCard .rtyg-extra-training-top{display:flex;justify-content:space-between;align-items:flex-start;gap:10px}
 .extraCard .rtyg-extra-training-top strong{font-size:16px}
 .extraCard .rtyg-extra-training-top p{font-size:13px;color:#567184;margin:7px 0 0;white-space:pre-wrap}
 .extraCard .rtyg-extra-actions{position:relative;flex-shrink:0}
 .extraCard .rtyg-extra-actions summary{list-style:none;display:grid;place-items:center;width:29px;height:29px;border:1px solid #cbdde7;border-radius:9px;background:white;color:#476274;cursor:pointer;font-size:20px}
 .extraCard .rtyg-extra-actions summary::-webkit-details-marker{display:none}
 .extraCard .rtyg-extra-action-menu{position:absolute;right:0;top:34px;background:white;border:1px solid #cbdde7;box-shadow:0 4px 14px #12324b20;border-radius:9px;padding:6px;z-index:5;min-width:165px}
 .extraCard .rtyg-extra-action-menu button{border:0;background:white;color:#9b2626;padding:10px;text-align:left;cursor:pointer;width:100%}
 .extraCard .rtyg-extra-training-register{margin-top:13px}
 .extraCard .rtyg-extra-checkbox{display:flex;align-items:center;gap:10px;font-weight:700;padding:12px;border:1px solid #d2e3ea;border-radius:11px;background:#fff}
 .extraCard .rtyg-extra-checkbox input{width:19px;height:19px}
 .extraCard .rtyg-extra-distance{display:grid;grid-template-columns:1fr;gap:10px;border:1px solid #d2e3ea;background:#fff;border-radius:11px;padding:13px}
 .extraCard .rtyg-extra-distance>label{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
 .extraCard .rtyg-extra-distance input[type=number]{max-width:145px}
 .extraCard .rtyg-extra-distance button{justify-self:start;background:#0ca87b;color:white;border:0;border-radius:9px;padding:10px 14px;font-weight:700;cursor:pointer}
 .extraCard .extraChoice{display:flex;gap:12px;flex-wrap:wrap;margin-top:15px}
 .extraCard .extraChoice button{border:1px solid #c9dfe9;border-radius:10px;padding:10px 13px;background:#eaf5ef;color:#075d48;font-weight:750;cursor:pointer}
 `;document.head.append(style);
})();

(()=>{if(document.getElementById('rtyg-extra-card-parity'))return;const style=document.createElement('style');style.id='rtyg-extra-card-parity';style.textContent=`
.extraCard .rtyg-extra-training{background:transparent;border:0;padding:0;margin:14px 0 20px}
.extraCard .rtyg-extra-training-top{margin-bottom:9px}
.extraCard .rtyg-extra-activity{display:flex!important;align-items:center!important;gap:9px!important;min-height:65px;padding:15px!important;margin:0 0 10px!important;border:1px solid #d7e5ec!important;border-radius:13px!important;background:#f5f9fb!important}
.extraCard .rtyg-extra-activity input{width:22px!important;height:22px!important;flex:0 0 22px!important;margin:0!important}
.extraCard .rtyg-extra-activity span{display:flex;flex-direction:column;gap:6px}
.extraCard .rtyg-extra-activity small{font-size:12px;color:#55738b;font-weight:400}
.extraCard .rtyg-extra-distance-field{display:grid!important;grid-template-columns:auto minmax(0,115px)!important;align-items:center;justify-content:start;gap:12px 10px!important;margin:0!important;padding:14px!important;background:#f3f9fb!important;border:1px solid #cfe1e9!important;border-radius:13px!important}
.extraCard .rtyg-extra-distance-field label{grid-column:1;font-size:13px}
.extraCard .rtyg-extra-distance-field input{grid-column:2;width:115px;max-width:100%;padding:10px;border:1px solid #bcd2e1;border-radius:9px}
.extraCard .rtyg-extra-distance-field small{grid-column:1/-1;font-size:12px;color:#54758c}
.extraCard .rtyg-extra-distance-field button{grid-column:1/-1;justify-self:start;background:#08a77c;color:white;border:0;border-radius:9px;padding:10px 13px;font-weight:700;cursor:pointer}
@media(max-width:430px){.extraCard .rtyg-extra-distance-field{grid-template-columns:1fr!important}.extraCard .rtyg-extra-distance-field input{grid-column:1}}
`;document.head.append(style)})();

(()=>{if(document.getElementById('rtyg-extra-video-link-style'))return;const el=document.createElement('style');el.id='rtyg-extra-video-link-style';el.textContent='.rtyg-extra-video-link{display:inline-flex;align-items:center;gap:6px;margin:10px 0;padding:10px 14px;border-radius:10px;background:#e4f5ed;color:#075d48;font-weight:750;text-decoration:none}.rtyg-extra-video-link:hover{text-decoration:underline}';document.head.append(el)})();

function rtygSkipTraining(w,d){
 const key='rtyg.skip.'+w+'-'+d;
 const current=window.RTS40State?.get()?.results?.[key];
 const skipped=current==='true'||current===true||localStorage.getItem(key)==='true';
 if(!skipped && plan(w)[d].some((a,i)=>get('act-'+w+'-'+d+'-'+i,false))){alert('Maak eerst de voltooiing ongedaan voordat je deze training overslaat.');return;}
 if(!confirm(skipped?'SKIP ongedaan maken?':'Deze training overslaan?'))return;
 const value=!skipped;
 localStorage.setItem(key,JSON.stringify(value));
 if(window.RTS40State){const results={...(RTS40State.get().results||{})};results[key]=JSON.stringify(value);RTS40State.update('results',results)}
 renderTraining();window.dispatchEvent(new Event('rtyg:skip-changed'));
 window.RTS40Sync?.uploadNow?.().catch(console.error);
}

function rtygToggleTool(kind){
 const card=document.querySelector('#trainingDays .dayDetail');if(!card)return;
 if(kind==='info'){const info=card.querySelector('details.tf-pace-why');if(info){const box=info.closest('.tf-main-pace-explanation');const opening=!info.open;if(box){box.hidden=!opening;box.style.setProperty('display',opening?'block':'none','important');}info.open=opening;if(opening)info.scrollIntoView({block:'nearest'});}return;}
 if(kind==='garmin'){const panel=card.querySelector('[data-garmin-unified]');if(!panel)return;
 const holder=panel.closest('.rtyg-tool-garmin');if(holder?.tagName==='DETAILS'){holder.open=!holder.open;return;}
 panel.hidden=!panel.hidden;return;}
}

// General activity moves are an overlay on the plan, never a plan regeneration.
// Completion remains keyed to the original activity, avoiding double counts and XP.
function rtygGeneralMoveKey(w,origin,index){return 'rtyg.general.move.'+w+'-'+origin+'-'+index}
function rtygGeneralMoveFor(w,origin,index){const key=rtygGeneralMoveKey(w,origin,index);const raw=localStorage.getItem(key)??window.RTS40State?.get?.()?.preferences?.[key];let v=null;try{v=typeof raw==='string'?JSON.parse(raw):raw}catch{};return v&&Number.isInteger(v.target)&&v.target>=0&&v.target<7&&v.target!==origin?v:null}
function rtygGeneralMovesArriving(w,d){const result=[];const weekPlan=plan(w);for(let origin=0;origin<7;origin++){
 if(origin===d)continue;(weekPlan[origin]||[]).forEach((label,index)=>{const move=rtygGeneralMoveFor(w,origin,index);if(move?.target===d)result.push({origin,index,label:String(label)})});
 }return result;}
function rtygGeneralMoveBox(w,d){const activities=(plan(w)[d]||[]).map((label,index)=>({label,index})).filter(x=>!/^(rust|geen activiteit)/i.test(x.label));
 if(!activities.length)return '<p>Geen geplande training om te verplaatsen.</p>';
 const choices=[0,1,2,3,4,5,6].filter(x=>x!==d&&!isPastTrainingDay(w,x));
 return `<div class="replanBox"><h4>Training verplaatsen</h4><p>Kies een andere dag in dezelfde week. De training blijft meetellen op de oorspronkelijke registratie, zonder dubbele XP.</p>${activities.map(a=>{
 const current=rtygGeneralMoveFor(w,d,a.index);
 return `<div style="margin:12px 0"><b>${esc(a.label)}</b>${current?`<p>Verplaatst naar ${D[current.target]}</p><button type="button" onclick="rtygClearGeneralMove(${w},${d},${a.index})">Herstellen</button>`:''}<div class="replanActions">${choices.map(target=>`<button type="button" class="secondary" onclick="rtygSetGeneralMove(${w},${d},${a.index},${target})">${D[target]}</button>`).join('')}</div></div>`}).join('')}</div>`;
}
function rtygSaveGeneralMove(w,origin,index,value){
 const key=rtygGeneralMoveKey(w,origin,index),serialized=JSON.stringify(value);
 localStorage.setItem(key,serialized);
 const state=window.RTS40State?.get?.();if(state)window.RTS40State.update('preferences',{...(state.preferences||{}),[key]:serialized});
 window.dispatchEvent(new Event('rtyg:plan-updated'));
}
function rtygFinishMoved(w,origin,index,target){
 const move=rtygGeneralMoveFor(w,origin,index);
 if(!move||move.target!==target)return alert('Deze training is niet meer naar deze dag verplaatst.');
 const key=`act-${w}-${origin}-${index}`;
 if(get(key,false)===true)return;
 if(!confirm('De verplaatste training als afgerond registreren?'))return;
 localStorage.setItem(key,'true');
 const state=window.RTS40State?.get?.();if(state)window.RTS40State.update('results',{...(state.results||{}),[key]:'true'});
 window.dispatchEvent(new Event('rtyg:plan-updated'));
 window.RTS40Sync?.uploadNow?.().catch(console.error);
 rtygTrainingSubview=null;renderTraining();
}
function rtygSetGeneralMove(w,origin,index,target){
 if(!Number.isInteger(target)||target<0||target>6||target===origin||isPastTrainingDay(w,target))return alert('Kies een geldige toekomstige dag in dezelfde week.');
 if(get(`act-${w}-${origin}-${index}`,false))return alert('Een afgeronde training kun je niet verplaatsen.');
 const destination=plan(w)[target]||[];
 if(destination.some(x=>/kracht|plyometrisch|tempo|interval/i.test(String(x)))&&!confirm('Op deze dag staat al een mogelijk zware training. Toch verplaatsen?'))return;
 rtygSaveGeneralMove(w,origin,index,{target,updatedAt:new Date().toISOString()});
 rtygTrainingSubview=null;renderTraining();window.RTS40Sync?.uploadNow?.().catch(console.warn);
}
function rtygClearGeneralMove(w,origin,index){rtygSaveGeneralMove(w,origin,index,null);rtygTrainingSubview=null;renderTraining();window.RTS40Sync?.uploadNow?.().catch(console.warn)}

function rtygSimpleEvaluation(w,d){
 const acts=window.RTYGGetDisplayedPlan?.(w)?.[d]||plan(w)[d]||[];
 return acts.map((a,i)=>{
  const type=String(a||'').toLowerCase();
  const cat=String(window.RTS40ProfilePlan?.categoriesForDay(d)?.[i]||'').toLowerCase();
  const kind=/video|thuisvideo/.test(type+' '+cat)?'video':/plyometr/.test(type+' '+cat)?'plyo':/kracht/.test(type+' '+cat)?'kracht':null;
  if(!kind)return '';
  let names;
  if(kind==='video'){
   const videos=window.RTYGVideoLibrary?.selected?.('thuisvideo')||[];
   names=[videos.length?videos[(((w-1)*7+d)+rtygExerciseVariant('thuisvideo',w,d))%videos.length]?.title||a:a];
  }else names=(kind==='kracht'?strengthSuggestions('kracht',w,d):plyoSuggestions(w,d)).map(x=>x.name);
  if(!names.length)names=[a];
  const stored=get(`rtyg-eval-parts-${w}-${d}-${i}`,null);
  const chosen=Array.isArray(stored)?stored:names;
  return `<section class="rtyg-simple-evaluation" style="margin:10px 0;padding:12px;border:1px solid #d6e5ec;border-radius:10px"><p style="margin:0 0 10px"><b>Welke ${kind==='video'?'training':'oefeningen'} heb je uitgevoerd?</b></p>${names.map(name=>`<label class="rtyg-eval-choice" style="display:grid!important;grid-template-columns:18px minmax(0,1fr)!important;align-items:start!important;justify-content:start!important;gap:9px!important;margin:7px 0!important;width:100%!important;text-align:left!important"><input style="width:16px!important;height:16px!important;min-width:16px!important;margin:2px 0 0!important;position:static!important;justify-self:start!important" type="checkbox" data-eval-index="${i}" value="${esc(name)}" ${chosen.includes(name)?'checked':''}><span style="display:block!important;min-width:0!important;max-width:100%!important;text-align:left!important;overflow-wrap:anywhere">${esc(name)}</span></label>`).join('')}<button type="button" onclick="rtygSaveSimpleEvaluation(${w},${d},${i})" style="margin-top:12px">Training voltooien</button></section>`;
 }).join('');
}
function rtygSaveSimpleEvaluation(w,d,i){
 const boxes=[...document.querySelectorAll(`#trainingDays input[data-eval-index="${i}"]`)];
 const names=boxes.filter(b=>b.checked).map(b=>b.value);
 if(!names.length){alert('Selecteer minimaal een uitgevoerd onderdeel.');return;}
 set(`rtyg-eval-parts-${w}-${d}-${i}`,names);
 if(!get(`act-${w}-${d}-${i}`,false))set(`act-${w}-${d}-${i}`,true);
 window.RTS40Sync?.uploadNow?.().catch(console.warn);
 rtygTrainingSubview=null;renderTraining();
}
window.rtygSaveSimpleEvaluation=rtygSaveSimpleEvaluation;
function rtygOnlySimpleEvaluation(w,d){
 const acts=window.RTYGGetDisplayedPlan?.(w)?.[d]||plan(w)[d]||[];
 return acts.length>0&&acts.every((a,i)=>/video|thuisvideo|kracht|plyometr/i.test(String(a)+' '+String(window.RTS40ProfilePlan?.categoriesForDay(d)?.[i]||'')));
}
function rtygDistanceResultFields(w,d){
 const activities=window.RTYGGetDisplayedPlan?.(w)?.[d]||plan(w)[d]||[];const visibleTitle=document.querySelector('#trainingDays .rtyg-training-title')?.parentElement?.querySelector('.rtyg-chosen-training')?.textContent||'';
 return activities.map((a,i)=>{
 const originalCategory=window.RTS40ProfilePlan?.categoriesForDay(d)?.[i]||window.RTS40ProfilePlan?.categoriesForDay(d)?.[0]||'';
 const shown=String(a||'').toLowerCase()+' '+String(visibleTitle).toLowerCase();
 // A replacement run must use the displayed activity, not the original strength category.
 const replacementCategory=/interval/.test(shown)?'interval':/tempo/.test(shown)?'tempoloop':/wandelen/.test(shown)?'wandelen':/fiets/.test(shown)?'fietsen':/duurloop|hardlop|\bkm\b|rustig.*lopen|rennen/.test(shown)?'duurloop':null;
 const category=replacementCategory||originalCategory;
 const eligible=/wandelen|fietsen|duur|tempo|interval|hardlopen|lopen/i.test(category+' '+a);
 if(!eligible&& !/heuvelloop|heuvelop|hardlop|duurloop|interval|tempo|rennen/i.test(document.querySelector('#trainingDays .dayDetail')?.textContent||''))return '';
 const done=get(`act-${w}-${d}-${i}`,false);
 return `<section class="rtyg-result-distance"><h4>${esc(a)}</h4>${window.RTYGAdventures?.plannedField(w,d,i,replacementCategory||'duurloop',done)||`<div class="rtyg-distance-field"><label for="rtyg-fallback-km-${w}-${d}-${i}">Afgelegde afstand (km)</label><input id="rtyg-fallback-km-${w}-${d}-${i}" type="number" min="0.01" max="1000" step="0.01" inputmode="decimal" placeholder="Bijv. 5,10"><button type="button" onclick="rtygSaveReplacementDistance(${w},${d},${i})">Afstand opslaan</button></div>`}</section>`;
 }).join('');
}

// Garmin is an optional section of Evaluation. Preserve the original Garmin component
// and its event listeners instead of rebuilding or reimporting an activity.
function rtygPlaceGarminInEvaluation(){
 const card=document.querySelector('#trainingDays .dayDetail');if(!card)return;
 const slot=card.querySelector('[data-rtyg-garmin-slot]');
 const component=card.querySelector('[data-garmin-unified]');
 if(!component)return;
 const holder=component.closest('.rtyg-tool-garmin')||component;
 if(slot){
  if(holder.parentElement!==slot)slot.append(holder);
  holder.hidden=false;
  if(holder.tagName==='DETAILS')holder.open=true;
  component.hidden=false;
  const button=card.querySelector('.rtyg-eval-garmin>button');
  const expanded=!button || button.getAttribute('aria-expanded')==='true';
  slot.hidden=!expanded;
 }else{
  // On the main training page the Garmin panel should never open automatically.
  holder.hidden=true;
  if(holder.tagName==='DETAILS')holder.open=false;
 }
}
function rtygToggleEvaluationGarmin(button){
 const slot=button?.nextElementSibling;if(!slot)return;
 const show=slot.hidden;slot.hidden=!show;
 button.setAttribute('aria-expanded',String(show));
 button.textContent=show?'⌚ Garmin Connect sluiten':'⌚ Garmin Connect openen';
 if(show)rtygPlaceGarminInEvaluation();
}
(function(){
 function start(){const host=document.getElementById('trainingDays');if(!host)return;
  let queued=false;
  new MutationObserver(()=>{if(queued)return;queued=true;queueMicrotask(()=>{queued=false;rtygPlaceGarminInEvaluation()})}).observe(host,{childList:true,subtree:true});
  rtygPlaceGarminInEvaluation();
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();

// Exercise-only alternatives. Tempo/interval alternatives are deliberately untouched.
function rtygExerciseAlternativeKind(acts){
 const joined=(acts||[]).join(' ').toLowerCase();
 if(joined.includes('plyometrisch'))return 'plyometrisch';
 if(joined.includes('thuis video training'))return 'thuisvideo';
 if(joined.includes('thuis training'))return 'thuis';
 if(/kracht/.test(joined))return 'kracht';
 if(/wandelen|wandeling/.test(joined))return 'wandelen';
 if(/fietsen|fiets|wielrennen/.test(joined))return 'fietsen';
 return null;
}
function rtygExerciseVariantKey(kind,w,d){return 'rtyg.exercise.alt.'+kind+'.'+w+'.'+d}
function rtygExerciseVariant(kind,w,d){
 const v=get(rtygExerciseVariantKey(kind,w,d),0);const n=Number(v);
 return Number.isInteger(n)&&n>=0&&n<=20?n:0;
}
function rtygExerciseVariantNotice(kind,w,d){return rtygExerciseVariant(kind,w,d)>0?'<p class="hint">✅ Gekozen alternatief: andere oefeningen uit je trainingsbibliotheek.</p>':''}
function rtygExerciseAlternativeBox(w,d,acts){
 const kind=rtygExerciseAlternativeKind(acts);
 if(!kind)return '<p>Voor deze training zijn nog geen oefenalternatieven beschikbaar.</p>';
 const variant=rtygExerciseVariant(kind,w,d);
 if(kind==='wandelen'||kind==='fietsen')return rtygEnduranceAlternativeBox(kind,w,d,acts);
 const poolSize=kind==='thuisvideo'?(window.RTYGVideoLibrary?.selected('thuisvideo')||[]).length:
 kind==='plyometrisch'?enabledExercises('plyometrisch',PLYO_EXERCISES).length:
 kind==='thuis'?enabledExercises('thuis',HOME_EXERCISES).length:
 enabledExercises('kracht',[...LEG_CORE_EXERCISES,...CHEST_ARM_EXERCISES,...CORE_EXERCISES]).length;
 if(poolSize<2)return '<p>Er zijn onvoldoende goedgekeurde oefeningen om een alternatief samen te stellen. Voeg eerst meer oefeningen toe aan de bibliotheek.</p>';
 const label=kind==='plyometrisch'?'plyometrische oefeningen':kind==='kracht'?'krachtoefeningen':kind==='thuisvideo'?'thuisvideo’s':'thuisoefeningen';
 return `<div class="tempoCoachInfo"><h4>Alternatieve training</h4><p>Kies een andere samenstelling van ${label}. De oorspronkelijke training en je planning blijven behouden. Alleen de voorgestelde oefeningen veranderen.</p><p>${variant?'Er is momenteel een alternatief geselecteerd.':'Je gebruikt momenteel de standaardtraining.'}</p><button type="button" class="primary" onclick="rtygChooseExerciseAlternative('${kind}',${w},${d})">🔄 Andere oefeningen plannen</button> ${variant?`<button type="button" class="secondary" onclick="rtygRestoreExerciseAlternative('${kind}',${w},${d})">Oorspronkelijke oefeningen herstellen</button>`:''}</div>`;
}
function rtygChooseExerciseAlternative(kind,w,d){
 const current=rtygExerciseVariant(kind,w,d);
 const next=current>=20?1:current+1;
 set(rtygExerciseVariantKey(kind,w,d),next);
 rtygTrainingSubview=null;renderTraining();
 window.RTS40Sync?.uploadNow?.().catch(console.warn);
}
function rtygRestoreExerciseAlternative(kind,w,d){
 set(rtygExerciseVariantKey(kind,w,d),0);
 rtygTrainingSubview=null;renderTraining();
 window.RTS40Sync?.uploadNow?.().catch(console.warn);
}

// Walking and cycling alternatives change the prescribed session, not the activity count.
// Choices are advisory and retain the original distance/duration unless user explicitly chooses a variant.
function rtygEnduranceAlternatives(kind){return kind==='wandelen'?
 [
  {name:'Rustige wandeling',detail:'Wandel in ontspannen praattempo op vlak terrein. Houd ongeveer de geplande tijd aan.'},
  {name:'Natuurwandeling',detail:'Wandel op een afwisselende route, zonder hoge intensiteit. Houd ongeveer de geplande tijd aan.'},
  {name:'Wandeling in twee blokken',detail:'Verdeel de geplande wandeltijd over twee rustige blokken met een korte pauze.'}
 ]:[
  {name:'Rustige fietstocht',detail:'Fiets in een comfortabel praattempo. Houd ongeveer de geplande tijd aan.'},
  {name:'Fietsen op vlak terrein',detail:'Kies een vlakke route en houd de inspanning gelijkmatig en licht.'},
  {name:'Fietstocht met korte pauze',detail:'Verdeel de geplande fietstijd in twee gelijkmatige blokken met een korte pauze.'}
 ];}
function rtygEnduranceAlternativeBox(kind,w,d,acts){
 const options=rtygEnduranceAlternatives(kind);
 const selected=rtygExerciseVariant(kind,w,d);
 return `<div class="tempoCoachInfo"><h4>Alternatieve ${kind==='wandelen'?'wandeling':'fietstraining'}</h4><p>Een andere invulling met vergelijkbare rustige belasting. De geplande training en het aantal trainingen blijven gelijk.</p>${options.map((x,i)=>`<article class="activity" style="margin:8px 0;padding:12px"><b>${esc(x.name)}</b><p>${esc(x.detail)}</p><button type="button" class="secondary" onclick="rtygSelectEnduranceAlternative('${kind}',${w},${d},${i+1})">${selected===i+1?'✓ Geselecteerd':'Dit alternatief kiezen'}</button></article>`).join('')}${selected?`<button type="button" class="secondary" onclick="rtygRestoreExerciseAlternative('${kind}',${w},${d})">Oorspronkelijke training herstellen</button>`:''}</div>`;
}
function rtygSelectEnduranceAlternative(kind,w,d,variant){
 if(!['wandelen','fietsen'].includes(kind)||!Number.isInteger(variant)||variant<1||variant>3)return;
 set(rtygExerciseVariantKey(kind,w,d),variant);
 rtygTrainingSubview=null;renderTraining();window.RTS40Sync?.uploadNow?.().catch(console.warn);
}
function rtygEnduranceAlternativeNotice(w,d,acts){
 const kind=rtygExerciseAlternativeKind(acts);if(kind!=='wandelen'&&kind!=='fietsen')return '';
 const selected=rtygExerciseVariant(kind,w,d);if(!selected)return '';
 const option=rtygEnduranceAlternatives(kind)[selected-1];
 return option?`<div class="hint" role="status"><b>✅ Gekozen alternatief: ${esc(option.name)}</b><p>${esc(option.detail)}</p></div>`:'';
}

(()=>{const style=document.createElement('style');style.textContent=`#trainingDays .rtyg-planned-display{display:block!important;width:100%!important;box-sizing:border-box!important;min-height:0!important}#trainingDays .rtyg-planned-display>div,#trainingDays .rtyg-planned-display b{display:block!important;min-width:0!important;width:100%!important;white-space:normal!important;word-break:normal!important;overflow-wrap:normal!important}#trainingDays .rtyg-new-training{margin-top:12px;padding:12px 16px!important}#trainingDays .rtyg-new-training>summary{cursor:pointer;color:#075d48;font-weight:750;list-style:none}#trainingDays .rtyg-new-training>summary::-webkit-details-marker{display:none}#trainingDays .rtyg-new-training:not([open]){padding:10px 14px!important}`;document.head.append(style)})();

function rtygSaveExtraManualDistance(w,d,i){const el=document.getElementById(`rtyg-extra-manual-${w}-${d}-${i}`);const km=Number(el?.value);if(!el||!Number.isFinite(km)||km<=0||km>1000){alert('Vul een geldige afstand in kilometers in.');return}const k=extraDayKey(w,d),items=get(k,[]);if(!items[i])return;items[i].distanceKm=km;items[i].distanceSource='manual';items[i].completed=true;set(k,items);window.dispatchEvent(new Event('rtyg:plan-updated'));window.RTS40Sync?.uploadNow?.().catch(console.warn);renderTraining()}

function rtygSaveReplacementDistance(w,d,i){const input=document.getElementById(`rtyg-fallback-km-${w}-${d}-${i}`);const km=Number(input?.value);if(!input||!Number.isFinite(km)||km<=0||km>1000){alert('Vul een geldige afstand in kilometers in.');return}localStorage.setItem(`rtyg.manual.distance.${w}-${d}-${i}`,String(km));localStorage.setItem(`act-${w}-${d}-${i}`,'true');window.dispatchEvent(new Event('rtyg:plan-updated'));window.RTS40Sync?.uploadNow?.().catch(console.warn);renderTraining()}

(()=>{const style=document.createElement('style');style.textContent=`#trainingDays .rtyg-moved-arrival{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;border:1px solid #b4d7c8;border-radius:10px;padding:12px;margin:8px 0;min-width:0}#trainingDays .rtyg-moved-arrival>div{min-width:0;flex:1 1 180px}#trainingDays .rtyg-moved-arrival b{overflow-wrap:normal;word-break:normal}#trainingDays .rtyg-moved-finish{border:1px solid #a9d5c4;border-radius:9px;padding:9px 12px;background:#e8f6ef;color:#075d48;font-weight:700;cursor:pointer}#trainingDays .rtyg-moved-done{color:#087e60;font-weight:700}`;document.head.append(style)})();

(()=>{const st=document.createElement('style');st.textContent=`#trainingDays .dayDetail .rtyg-moved-arrival{display:flex!important;flex-direction:column!important;align-items:stretch!important;gap:5px!important;width:100%!important;box-sizing:border-box!important;padding:12px!important;background:#f5f9fb!important;border:1px solid #d7e5ec!important;border-radius:11px!important}#trainingDays .rtyg-moved-arrival strong{display:block!important;width:auto!important;min-width:0!important;font-size:15px!important;white-space:normal!important;word-break:normal!important;overflow-wrap:break-word!important}#trainingDays .rtyg-moved-arrival small{display:block!important;width:auto!important;white-space:normal!important;word-break:normal!important;font-size:12px!important;color:#607b8e!important}#trainingDays .rtyg-moved-arrival button{align-self:flex-start!important;width:auto!important;max-width:100%!important;margin-top:6px!important}`;document.head.append(st)})();
