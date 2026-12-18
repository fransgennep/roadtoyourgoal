(()=>{'use strict';
const fn='garmin-extended',baseFn='garmin-personal', $=(root,s)=>root.querySelector(s);
function sessionClient(){return window.roadToSub40Supabase?.client}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function sec(n){if(n==null||!Number.isFinite(Number(n)))return '–';n=Math.round(Number(n));return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')}
function pace(m,s){return m>0&&s>0?sec(s/(m/1000))+'/km':'–'}
async function api(action,id,extended=false){const c=sessionClient();if(!c)throw Error('Supabase ontbreekt');const {data:{session}}=await c.auth.getSession();if(!session)throw Error('Log in');const res=await fetch(c.supabaseUrl+'/functions/v1/'+(extended?fn:baseFn),{method:'POST',headers:{Authorization:'Bearer '+session.access_token,apikey:c.supabaseKey,'Content-Type':'application/json'},body:JSON.stringify(extended?{activityId:id}:{action,activityId:id})});let j;try{j=await res.json()}catch{throw Error('Garmin-service gaf geen geldig JSON-antwoord (HTTP '+res.status+'). Controleer de Supabase Edge Function en authenticatie.')};if(!res.ok)throw Error((j.error||j.message||'Garmin-service fout')+' (HTTP '+res.status+')');return j}
function normalize(a){const d=a?.summaryDTO??a??{};return {id:String(a.activityId??a.id??d.activityId??''),name:a.activityName??a.name??d.activityName??'Garmin-training',date:d.startTimeLocal??d.startTimeGMT??a.startTimeLocal??a.startTimeGMT??'',distance:d.distance??a.distance??null,seconds:d.movingDuration??d.duration??a.movingDuration??a.duration??null,hr:d.averageHR??a.averageHR??null,hrMax:d.maxHR??a.maxHR??null,type:a.activityType?.typeKey??a.activityType??''}}
function status(root,msg){$(root,'[data-unified-status]').textContent=msg}
async function db(){const c=sessionClient();if(!c)throw Error('Supabase ontbreekt');const {data:{user},error}=await c.auth.getUser();if(error||!user)throw Error('Log eerst in');return {c,user}}
const num=x=>x==null?null:(Number.isFinite(Number(x))?Number(x):null);
function extractSeries(j){const metrics=j?.charts?.metricDescriptors??[];const points=j?.charts?.activityDetailMetrics??[];const idx=(names)=>metrics.findIndex(m=>names.some(n=>String(m.key??m.name??'').toLowerCase().includes(n)));
const lat=idx(['latitude']),lon=idx(['longitude']),hr=idx(['heartrate','heart_rate']),spd=idx(['speed']),dist=idx(['distance']),time=idx(['timestamp','elapsedtime']);
const get=(row,i)=>i<0?null:num(row.metrics?.[i]??row[i]);
return points.map(p=>({lat:get(p,lat),lon:get(p,lon),hr:get(p,hr),speed:get(p,spd),distance:get(p,dist),time:get(p,time)}));}
function splitRows(data){const d=data?.detail??{};const ss=d.splitSummaries??[];const result=[];for(const group of ss){for(const x of group.splitData??group.splits??[]){const m=num(x.distance??x.totalDistance),s=num(x.duration??x.movingDuration);if(m&&s)result.push({distance:m,seconds:s,hr:num(x.averageHR??x.averageHeartRate)})}}return result.slice(0,100)}
function zoneRows(z){const a=Array.isArray(z)?z:Array.isArray(z?.zones)?z.zones:[];const running=a.find(x=>/run/i.test(JSON.stringify(x.sport??x.sportType??'')))??a[0];const vals=running?.zones??running?.heartRateZones??[];return Array.isArray(vals)?vals:[]}
function haversine(a,b){const rad=Math.PI/180,R=6371000,dlat=(b.lat-a.lat)*rad,dlon=(b.lon-a.lon)*rad,x=Math.sin(dlat/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin(dlon/2)**2;return 2*R*Math.asin(Math.min(1,Math.sqrt(x)))}
function gpsSplits(points){const rows=points.filter(p=>Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&Number.isFinite(p.time));if(rows.length<3)return [];const first=rows[0].time,last=rows[rows.length-1].time;const span=last-first;if(!(span>0))return [];const unit=(Math.abs(first)>1e11||span>86400000)?1000:1;let total=0,mark=1000,prev=rows[0],prevT=first,out=[];for(let i=1;i<rows.length;i++){const pt=rows[i];const segment=haversine(prev,pt);if(segment>150||segment<=0){prev=pt;continue}const start=total;total+=segment;while(total>=mark){const f=(mark-start)/segment;const at=prev.time+(pt.time-prev.time)*f;const duration=(at-prevT)/unit;if(duration>0&&duration<3600)out.push({distance:1000,seconds:duration,hr:null});prevT=at;mark+=1000}prev=pt}return out.slice(0,100)}
function drawRoute(root,pts){const good=pts.filter(p=>Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180);const canvas=$(root,'[data-panel=route] canvas');const mapEl=$(root,'[data-route-map]');if(good.length<2){canvas.hidden=true;if(mapEl)mapEl.hidden=true;$(root,'[data-route-status]').textContent='Geen GPS-punten beschikbaar.';return}canvas.hidden=true;if(mapEl){mapEl.hidden=false;if(window.L){if(root._garminMap){root._garminMap.remove();root._garminMap=null}const map=window.L.map(mapEl,{scrollWheelZoom:false});root._garminMap=map;window.L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap-bijdragers',maxZoom:19}).addTo(map);const line=window.L.polyline(good.map(x=>[x.lat,x.lon]),{color:'#079b79',weight:4}).addTo(map);map.fitBounds(line.getBounds(),{padding:[18,18]});setTimeout(()=>{map.invalidateSize(true);map.fitBounds(line.getBounds(),{padding:[24,24],maxZoom:16});},250);$(root,'[data-route-status]').textContent='Route op OpenStreetMap, '+good.length+' GPS-punten.';return}mapEl.hidden=true}
const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;const xs=good.map(p=>p.lon*Math.cos(good[0].lat*Math.PI/180)),ys=good.map(p=>p.lat);const minx=Math.min(...xs),maxx=Math.max(...xs),miny=Math.min(...ys),maxy=Math.max(...ys),dx=Math.max(maxx-minx,0.00001),dy=Math.max(maxy-miny,0.00001),scale=Math.min((w-36)/dx,(h-36)/dy);ctx.clearRect(0,0,w,h);ctx.strokeStyle='#0a9e7c';ctx.lineWidth=3;ctx.beginPath();good.forEach((pt,i)=>{const x=18+(xs[i]-minx)*scale,y=h-18-(ys[i]-miny)*scale;i?ctx.lineTo(x,y):ctx.moveTo(x,y)});ctx.stroke();canvas.hidden=false;$(root,'[data-route-status]').textContent='Schematische GPS-route, '+good.length+' punten (kaartbibliotheek niet geladen).'}
function plotSeries(wrap,points){
 const usable=points.filter(p=>Number.isFinite(p.time)).sort((a,b)=>a.time-b.time);
 const origin=usable[0]?.time??0,unit=Math.abs(origin)>1e11?1000:1;
 const duration=usable.length?(usable[usable.length-1].time-origin)/unit:0;
 const raw=usable.filter(p=>Number.isFinite(p.speed)&&p.speed>0);
 // Median pace in a five-second window rejects short GPS spikes without erasing two-minute intervals.
 const paceRows=[];let loIndex=0,hiIndex=0;
 for(let i=0;i<raw.length;i++){
  const t=raw[i].time;while(loIndex<i&&(t-raw[loIndex].time)/unit>2.5)loIndex++;
  while(hiIndex<raw.length&&(raw[hiIndex].time-t)/unit<=2.5)hiIndex++;
  const samples=[];for(let k=loIndex;k<hiIndex;k++){const speed=raw[k].speed,pace=1000/speed;if(pace>=150&&pace<=720)samples.push(pace)}
  if(samples.length){samples.sort((a,b)=>a-b);const med=samples[Math.floor(samples.length/2)];paceRows.push({...raw[i],pace:med})}
 }
 // Bridge only very short sensor dropouts (max 8 seconds), never long missing stretches.
 const bridged=[];for(let i=0;i<paceRows.length;i++){const prev=paceRows[i-1],cur=paceRows[i];if(prev){const dt=(cur.time-prev.time)/unit;if(dt>2&&dt<=8&&Math.abs(cur.pace-prev.pace)<180){for(let t=prev.time+2*unit;t<cur.time;t+=2*unit){const f=(t-prev.time)/(cur.time-prev.time);bridged.push({...prev,time:t,pace:prev.pace+(cur.pace-prev.pace)*f})}}}bridged.push(cur)}
 const hr=usable.filter(p=>Number.isFinite(p.hr)&&p.hr>30&&p.hr<240);
 const chart=(selector,rows,getValue,color,format,fixed)=>{
  const canvas=$(wrap,selector),ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height,left=58,right=14,top=16,bottom=32,pw=w-left-right,ph=h-top-bottom;
  ctx.clearRect(0,0,w,h);ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);ctx.font='12px system-ui, sans-serif';ctx.textBaseline='middle';
  if(rows.length<2||duration<=0){ctx.fillStyle='#64748b';ctx.fillText('Geen bruikbare metingen beschikbaar',left,h/2);return}
  const vals=rows.map(getValue);let min=Math.min(...vals),max=Math.max(...vals);
  // Stable running-pace axis, expanded only when actual valid observations require it.
  let axisLo,axisHi;if(fixed){const sorted=[...vals].sort((a,b)=>a-b);const q=(f)=>sorted[Math.min(sorted.length-1,Math.floor(f*(sorted.length-1)))];axisLo=Math.max(150,Math.floor((q(.02)-25)/30)*30);axisHi=Math.min(720,Math.ceil((q(.98)+40)/30)*30);axisLo=Math.min(axisLo,240);axisHi=Math.max(axisHi,480);if(axisHi-axisLo<240)axisHi=Math.min(720,axisLo+240);}else{const pad=Math.max((max-min)*.12,5);axisLo=Math.max(0,min-pad);axisHi=max+pad}
  ctx.strokeStyle='#e2e8f0';ctx.lineWidth=1;ctx.fillStyle='#475569';ctx.textAlign='right';
  for(let i=0;i<=4;i++){const y=top+ph*i/4,v=fixed?axisLo+(axisHi-axisLo)*i/4:axisHi-(axisHi-axisLo)*i/4;ctx.beginPath();ctx.moveTo(left,y);ctx.lineTo(w-right,y);ctx.stroke();ctx.fillText(format(v),left-8,y)}
  ctx.textAlign='center';ctx.textBaseline='top';for(let i=0;i<=4;i++)ctx.fillText(sec(duration*i/4),left+pw*i/4,h-bottom+8);
  ctx.save();ctx.beginPath();ctx.rect(left,top,pw,ph);ctx.clip();ctx.beginPath();let previous=null;
  for(const r of rows){const x=left+pw*((r.time-origin)/unit)/duration,y=top+ph*(fixed?(getValue(r)-axisLo):(axisHi-getValue(r)))/(axisHi-axisLo);if(!Number.isFinite(x+y))continue;const yy=Math.max(top,Math.min(top+ph,y));if(!previous||(r.time-previous.time)/unit>15)ctx.moveTo(x,yy);else ctx.lineTo(x,yy);previous=r}
  ctx.strokeStyle=color;ctx.lineWidth=2;ctx.stroke();ctx.restore();
  const show=e=>{const rect=canvas.getBoundingClientRect(),x=(e.clientX-rect.left)*w/rect.width,target=origin+Math.max(0,Math.min(1,(x-left)/pw))*duration*unit;let best=usable[0];for(const r of usable)if(Math.abs(r.time-target)<Math.abs(best.time-target))best=r;let near=paceRows[0];for(const r of paceRows)if(Math.abs(r.time-target)<Math.abs((near?.time??0)-target))near=r;const pace=near&&Math.abs(near.time-target)/unit<=5?sec(near.pace)+'/km':'–';$(wrap,'[data-chart-cursor]').textContent='Tijd '+sec((best.time-origin)/unit)+' · Tempo '+pace+' · Hartslag '+(best.hr??'–')+' bpm'};
  canvas.onclick=show;canvas.onpointermove=e=>{if(e.pointerType==='mouse')show(e)};
 };
 chart('[data-tempo-chart]',bridged,r=>r.pace,'#008e72',sec,true);
 chart('[data-hr-chart]',hr,r=>r.hr,'#df5c7d',v=>String(Math.round(v)),false);
 $(wrap,'[data-chart-cursor]').textContent=paceRows.length+' gefilterde tempopunten · '+hr.length+' hartslagpunten. Tempo-as: dynamisch, maximaal 2:30–12:00/km.';
}

function renderOverview(root,record,pts){const el=$(root,'[data-overview-analysis]');if(!el)return;el.replaceChildren();const h=document.createElement('h4');h.textContent='Trainingssamenvatting';el.append(h);const items=[['Afstand',record.distance_m!=null?(record.distance_m/1000).toFixed(2)+' km':'–'],['Looptijd',sec(record.duration_s)],['Gemiddeld tempo',sec(record.average_pace_s_per_km)+'/km'],['Gem. / max. hartslag',(record.average_hr??'–')+' / '+(record.max_hr??'–')+' bpm']];const dl=document.createElement('dl');dl.className='gu-overview-grid';for(const [label,value] of items){const box=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=value;box.append(dt,dd);dl.append(box)}el.append(dl);}
function analyzeHeartRate(points,maxHr){const rows=(Array.isArray(points)?points:[]).filter(p=>Number.isFinite(Number(p.time))&&Number.isFinite(Number(p.hr))&&Number(p.hr)>=35&&Number(p.hr)<=230).sort((a,b)=>a.time-b.time);if(rows.length<3)return null;const scale=Math.abs(Number(rows[0].time))>1e11?1000:1;let measured=0,high=0,veryHigh=0,weighted=0;for(let i=1;i<rows.length;i++){const dt=(Number(rows[i].time)-Number(rows[i-1].time))/scale;if(dt<=0||dt>15)continue;const ratio=Number(rows[i-1].hr)/maxHr;measured+=dt;weighted+=dt*ratio;if(ratio>=.8)high+=dt;if(ratio>=.9)veryHigh+=dt}if(measured<120)return null;return {minutes:measured/60,highFraction:high/measured,veryHighFraction:veryHigh/measured,meanFraction:weighted/measured}}
function scoreEffort(info,record,maxHr,trainingType){
 const easy=/rustig|herstel|duurloop/i.test(trainingType);
 const intense=/interval|tempo|heuvel|sprint/i.test(trainingType);
 if(!info){const km=Number(record?.distance_m)/1000,seconds=Number(record?.duration_s),pace=Number(record?.average_pace_s_per_km)||(km>0?seconds/km:0);const valid=km>0&&seconds>0&&Number.isFinite(pace)&&pace>0;return {suggestion:valid?'✅ Basisanalyse beschikbaar':'⚪ Onvoldoende gegevens',confidence:valid?'basis':'laag',signals:valid?[km.toFixed(2)+' km afgelegd', 'Gemiddeld '+sec(pace)+'/km','Geen betrouwbare hartslagreeks voor belastingsoordeel']:['Afstand of looptijd ontbreekt'],intensity:'Niet vast te stellen zonder hartslag',goal:valid?'✅ Training uitgevoerd; tempo en afstand beschikbaar. Doelintensiteit niet te beoordelen.':'⚪ Afstand en looptijd ontbreken'};}
 const high=info.highFraction,veryHigh=info.veryHighFraction;
 const low=high<.12&&veryHigh<.02,highLoad=high>=.30||veryHigh>=.10;
 const intensity=highLoad?'Relatief hoog':low?'Overwegend laag':'Gemengd';
 let goal='⚪ Onvoldoende gegevens om het trainingsdoel te toetsen';
 if(easy)goal=highLoad?'🟡 Afwijking van trainingsdoel':low?'✅ Past bij trainingsdoel':'⚪ Onvoldoende duidelijk voor een oordeel';
 // An interval session cannot be judged by aggregate heart rate alone.
 if(intense)goal='⚪ Onvoldoende gegevens over de geplande intensieve blokken';
 const signals=[Math.round(high*100)+'% boven 80% HRmax',Math.round(veryHigh*100)+'% boven 90% HRmax'];
 return {suggestion:goal,confidence:'beperkt',signals,intensity,goal};
}
function zoneBounds(extra,maxHr){
 const raw=Array.isArray(extra?.zone_settings)?extra.zone_settings:[];
 const limits=raw.map(z=>({lo:Number(z.minHeartRate??z.minHR??z.lowerLimit??z.low??z.from??z.min),hi:Number(z.maxHeartRate??z.maxHR??z.upperLimit??z.high??z.to??z.max)}));
 if(limits.length===5&&limits.every(z=>Number.isFinite(z.lo)&&Number.isFinite(z.hi)&&z.hi>z.lo))return {bounds:limits,source:'Garmin-zonegrenzen'};
 if(!Number.isFinite(maxHr)||maxHr<100)return null;
 return {bounds:[[.5,.6],[.6,.7],[.7,.8],[.8,.9],[.9,1.01]].map(([lo,hi])=>({lo:Math.round(lo*maxHr),hi:Math.round(hi*maxHr)})),source:'Geschatte zones op basis van HRmax, niet bevestigd als Garmin-zones'};
}
function renderZoneTime(root,points,extra,maxHr){
 const area=$(root,'[data-overview-analysis]');if(!area)return;
 const old=area.querySelector('[data-zone-time]');old?.remove();
 const section=document.createElement('section');section.dataset.zoneTime='';
 const heading=document.createElement('h4');heading.textContent='Tijd per hartslagzone';section.append(heading);area.append(section);
 const cfg=zoneBounds(extra,maxHr);if(!cfg){section.append('Geen persoonlijke hartslagzonegrenzen beschikbaar.');return}
 const rows=(Array.isArray(points)?points:[]).filter(p=>Number.isFinite(Number(p.time))&&Number.isFinite(Number(p.hr))&&Number(p.hr)>=35&&Number(p.hr)<=230).sort((a,b)=>a.time-b.time);
 const totals=[0,0,0,0,0];let measured=0;const unit=Math.abs(Number(rows[0]?.time))>1e11?1000:1;
 for(let i=1;i<rows.length;i++){const dt=(Number(rows[i].time)-Number(rows[i-1].time))/unit;if(!(dt>0&&dt<=15))continue;const bpm=Number(rows[i-1].hr);const idx=cfg.bounds.findIndex((z,k)=>bpm>=z.lo&&(bpm<z.hi||(k===4&&bpm<=z.hi)));if(idx<0)continue;totals[idx]+=dt;measured+=dt;}
 if(measured<120){section.append('Onvoldoende bruikbare hartslagmetingen voor een zoneverdeling.');return}
 const note=document.createElement('p');note.textContent=cfg.source+' · '+Math.round(measured/60)+' minuten met geldige zonegegevens.';section.append(note);
 totals.forEach((t,i)=>{const row=document.createElement('div');row.style.margin='9px 0';const label=document.createElement('div');const mm=Math.floor(t/60),ss=Math.round(t%60);label.textContent='Z'+(i+1)+' ('+cfg.bounds[i].lo+'–'+cfg.bounds[i].hi+' bpm): '+mm+':'+String(ss).padStart(2,'0')+' · '+Math.round(t/measured*100)+'%';const bar=document.createElement('div');bar.style.cssText='height:9px;border-radius:8px;background:#e4ebe8;overflow:hidden';const fill=document.createElement('div');fill.style.cssText='height:100%;background:'+['#7ba8d6','#46a98b','#dfbb59','#e88d4e','#d96670'][i]+';width:'+Math.min(100,t/measured*100)+'%';bar.append(fill);row.append(label,bar);section.append(row)});
}
function plannedTrainingContext(){
 const w=Number(document.querySelector('.weekSelect')?.value)||1;
 const buttons=[...document.querySelectorAll('#trainingDays .weekDay')];
 const d=Math.max(0,buttons.findIndex(x=>x.getAttribute('aria-pressed')==='true'));
 const label=String(window.RTYGGetDisplayedPlan?.(w)?.[d]?.[0]||window.RTS40ProfilePlan?.plan?.(w)?.[d]?.[0]||'');
 const category=String(window.RTS40ProfilePlan?.categoriesForDay?.(d)?.[0]||'').toLowerCase();
 const text=(label+' '+category).toLowerCase();
 const kind=/interval|\d\s*[×x]\s*\d/.test(text)?'interval':/tempo|drempel|stevig/.test(text)?'tempo':/duurloop|rustig|\bkm\b|hardlop/.test(text)?'duurloop':'onbekend';
 const match=label.match(/(\d+(?:[.,]\d+)?)\s*km\b/i);
 const distance=match?Number(match[1].replace(',','.')):null;
 return {label,category,kind,distance};
}
function addAnalysisLine(parent,label,text){const p=document.createElement('p');const strong=document.createElement('strong');strong.textContent=label+' ';p.append(strong,document.createTextNode(text));parent.append(p)}
const RTYG_CONTEXT_OPTIONS=[['snow','Sneeuw / gladheid'],['hills','Veel hoogtemeters'],['wind','Veel wind'],['heat','Warmte'],['fatigue','Vermoeidheid'],['pain','Lichamelijke klachten']];
function rtygCoachEvaluate(plan,record,hr,splits,context){
 const km=Number(record.distance_m)/1000,seconds=Number(record.duration_s);
 const distanceOK=Number.isFinite(km)&&km>0;
 const target=Number(plan.distance),hasTarget=Number.isFinite(target)&&target>0;
 const ratio=distanceOK&&hasTarget?km/target:null;
 const pace=Number(record.average_pace_s_per_km)||(distanceOK&&seconds>0?seconds/km:NaN);
 const high=hr?.highFraction,veryHigh=hr?.veryHighFraction;
 const highLoad=!!hr&&(high>=.30||veryHigh>=.10);
 const lowLoad=!!hr&&high<.12&&veryHigh<.02;
 const distanceState=ratio===null?'unknown':ratio>=.95?'met':'short';
 const intensityState=!hr?'unknown':plan.kind==='duurloop'?(highLoad?'high':lowLoad?'appropriate':'mixed'):'unverified';
 let verdict='⚪ Nog niet volledig te beoordelen';
 if(plan.kind==='duurloop'&&hr)verdict=highLoad?'🟠 Gedeeltelijk volgens plan':lowLoad&&distanceState!=='short'?'🟢 Waarschijnlijk volgens plan':'🟠 Gemengde trainingsbelasting';
 else if(distanceState==='short')verdict='🟠 Afstand lager dan gepland';
 else if(plan.kind==='tempo'||plan.kind==='interval')verdict='⚪ Uitvoering bekend, snelle blokken nog niet getoetst';
 const splitPaces=(splits||[]).map(x=>{const m=Number(x.distance??x.totalDistance),t=Number(x.seconds??x.duration??x.movingDuration);return m>=500&&t>0?t/(m/1000):NaN}).filter(Number.isFinite);
 const reasons=[];
 if(ratio!==null)reasons.push(Math.round(ratio*100)+'% van de geplande afstand gelopen.');
 if(hr)reasons.push(Math.round(high*100)+'% van '+Math.round(hr.minutes)+' minuten boven 80% HRmax; '+Math.round(veryHigh*100)+'% boven 90%.');
 if(splitPaces.length>=3)reasons.push('Bruikbare splits: '+splitPaces.length+', tempobereik '+sec(Math.min(...splitPaces))+'–'+sec(Math.max(...splitPaces))+'/km.');
 let advice=plan.kind==='duurloop'&&highLoad?'De inspanning lag waarschijnlijk hoger dan bedoeld. Laat bij een volgende rustige duurloop de intensiteit leidend zijn, niet het tempo.':plan.kind==='duurloop'&&lowLoad?'De gemeten belasting past redelijk bij een rustige duurloop. Controleer ook je gevoel.':plan.kind==='interval'||plan.kind==='tempo'?'Controleer de snelle blokken afzonderlijk. Het gemiddelde tempo bewijst niet dat de herhalingen volgens plan gingen.':'Gebruik afstand, tempo en je eigen ervaring om de training te beoordelen.';
 if(context.tags.length)advice+=' Geregistreerde omstandigheden kunnen de afwijking mede verklaren, maar veranderen de gemeten belasting niet.';
 return {verdict,distanceState,intensityState,ratio,km,pace,seconds,reasons,advice,splitCount:splitPaces.length,hasHR:!!hr};
}
function detectGarminEfforts(points){
 const raw=(points||[]).filter(p=>Number.isFinite(Number(p.time))&&Number.isFinite(Number(p.speed))&&Number(p.speed)>0.8&&Number(p.speed)<9).map(p=>({time:Number(p.time),speed:Number(p.speed),hr:Number(p.hr)})).sort((a,b)=>a.time-b.time);
 if(raw.length<35)return {efforts:[],rows:raw,reason:'Te weinig snelheidsmetingen'};
 const unit=raw[0].time>1e11?1000:1;
 const sorted=raw.map(r=>r.speed).sort((a,b)=>a-b),q=f=>sorted[Math.floor(f*(sorted.length-1))];
 const high=Math.max(2,q(.65),q(.25)*1.20),low=high*.88;
 // Smooth short GPS fluctuations before segmenting; bridge gaps up to 8 seconds.
 const rows=raw.map((r,i)=>({...r,smooth:raw.slice(Math.max(0,i-2),Math.min(raw.length,i+3)).reduce((a,x)=>a+x.speed,0)/Math.min(5,Math.min(raw.length,i+3)-Math.max(0,i-2))}));
 const segments=[];let start=-1,lastFast=-1;
 for(let i=0;i<rows.length;i++){
  if(i&&((rows[i].time-rows[i-1].time)/unit)>12){if(start>=0)segments.push([start,lastFast]);start=-1;lastFast=-1}
  if(rows[i].smooth>=high){if(start<0)start=i;lastFast=i}
  else if(start>=0&&rows[i].smooth>=low){lastFast=i}
  else if(start>=0&&lastFast>=0&&(rows[i].time-rows[lastFast].time)/unit>8){segments.push([start,lastFast]);start=-1;lastFast=-1}
 }
 if(start>=0)segments.push([start,lastFast]);
 const efforts=segments.map(([a,b])=>{
  const duration=(rows[b].time-rows[a].time)/unit;
  let distance=0,hrSum=0,hrCount=0;
  for(let i=a+1;i<=b;i++){const dt=(rows[i].time-rows[i-1].time)/unit;if(dt>0&&dt<=10)distance+=(rows[i].speed+rows[i-1].speed)/2*dt}
  for(let i=a;i<=b;i++)if(rows[i].hr>=35&&rows[i].hr<=230){hrSum+=rows[i].hr;hrCount++}
  return {start:rows[a].time,end:rows[b].time,duration,km:distance/1000,pace:distance>0?duration*1000/distance:null,hr:hrCount?hrSum/hrCount:null};
 }).filter(x=>x.duration>=20&&x.duration<=240&&x.km>.025);
 return {efforts:efforts.slice(0,50),rows,reason:efforts.length?'':'Geen betrouwbaar afgebakende snelle blokken'};
}
function renderIntervalAssessment(section,plan,points,maxHr,extra){
 if(plan.kind!=='interval'&&plan.kind!=='tempo')return false;
 const result=detectGarminEfforts(points),efforts=result.efforts;
 const box=document.createElement('div');box.dataset.intervalAssessment='';box.style.cssText='margin-top:12px;padding:12px;border:1px solid #c9dfd5;border-radius:10px';section.append(box);
 const heading=document.createElement('h5');heading.textContent='Interval- en inspanningsanalyse';box.append(heading);
 if(!efforts.length){rtygCoachLine(box,'Detectie:',result.reason+'.');return true}
 const mean=efforts.reduce((a,b)=>a+b.duration,0)/efforts.length;
 const seconds=efforts.reduce((a,b)=>a+b.duration,0),distance=efforts.reduce((a,b)=>a+b.km,0);
 const expected=plan.label.match(/(\d+)\s*[×x]\s*(\d+)\s*sec/i);
 const comparison=expected?'Gepland '+expected[1]+' × '+expected[2]+' s; gemeten '+efforts.length+' vermoedelijke blokken van gemiddeld '+Math.round(mean)+' s.':'Gemeten '+efforts.length+' vermoedelijke snelle blokken, gemiddeld '+Math.round(mean)+' s.';
 rtygCoachLine(box,'Uitvoering:',comparison);
 if(expected)rtygCoachLine(box,'Duiding:',mean<Number(expected[2])*.9?'De gedetecteerde blokken zijn gemiddeld korter dan gepland.':mean>Number(expected[2])*1.1?'De gedetecteerde blokken zijn gemiddeld langer dan gepland.':'De gemiddelde blokduur ligt dicht bij het plan.');
 if(distance>0)rtygCoachLine(box,'Tempo tijdens snelle blokken:',sec(seconds/distance)+'/km, gewogen naar afstand (niet het gemiddelde over de hele training).');
 const cfg=zoneBounds(extra,maxHr);
 if(cfg){
  const zoneSeconds=[0,0,0,0,0],fastSeconds=[0,0,0,0,0],recoverySeconds=[0,0,0,0,0];
  const rows=result.rows,unit=rows[0].time>1e11?1000:1;
  for(let i=1;i<rows.length;i++){
   const dt=(rows[i].time-rows[i-1].time)/unit,hr=rows[i-1].hr;
   if(!(dt>0&&dt<=10&&hr>=35&&hr<=230))continue;
   const zone=cfg.bounds.findIndex((z,k)=>hr>=z.lo&&(hr<z.hi||(k===4&&hr<=z.hi)));
   if(zone<0)continue;
   const t=rows[i-1].time,fast=efforts.some(e=>t>=e.start&&t<=e.end);
   zoneSeconds[zone]+=dt;(fast?fastSeconds:recoverySeconds)[zone]+=dt;
  }
  const fmt=n=>Math.floor(n/60)+':'+String(Math.round(n%60)).padStart(2,'0');
  const heading2=document.createElement('h5');heading2.textContent='Inspanningszones: snelle blokken versus herstel';box.append(heading2);
  const source=document.createElement('small');source.textContent=cfg.source+'; tijd op basis van hartslagmetingen. Herstel omvat ook warming-up en cooling-down.';box.append(source);
  const total=zoneSeconds.reduce((a,b)=>a+b,0);
  if(total>=120){
   for(let i=0;i<5;i++){
    const row=document.createElement('p');row.style.margin='5px 0';row.textContent='Z'+(i+1)+' ('+cfg.bounds[i].lo+'–'+cfg.bounds[i].hi+' bpm): snel '+fmt(fastSeconds[i])+' · overig '+fmt(recoverySeconds[i]);box.append(row);
   }
   const hard=zoneSeconds[3]+zoneSeconds[4],fastHard=fastSeconds[3]+fastSeconds[4];
   rtygCoachLine(box,'Belasting:',fmt(hard)+' in Z4–Z5 over de hele training; '+fmt(fastHard)+' daarvan tijdens gedetecteerde snelle blokken.');
  }else rtygCoachLine(box,'Inspanningszones:','Onvoldoende betrouwbare hartslagduur voor een verdeling.');
 }else rtygCoachLine(box,'Inspanningszones:','Geen bruikbare persoonlijke of geschatte zonegrenzen.');
 const note=document.createElement('small');note.textContent='Automatische snelheidsdetectie: aantallen kunnen afwijken van handmatig gelopen herhalingen. Geen bevestiging van hellingspercentage of Garmin-laps.';box.append(note);
 return true;
}
function rtygCoachLine(parent,heading,text){const p=document.createElement('p');const b=document.createElement('strong');b.textContent=heading+' ';p.append(b,document.createTextNode(text));parent.append(p)}
async function renderRatingHint(root,record,points){
 const area=$(root,'[data-overview-analysis]');if(!area)return;
 area.querySelector('[data-rating-hint]')?.remove();
 const section=document.createElement('section');section.dataset.ratingHint='';section.className='gu-rating-hint';
 section.style.cssText='padding:16px;border-radius:14px;background:#eef8f2;margin:16px 0;line-height:1.5';area.append(section);
 const heading=document.createElement('h4');heading.textContent='Jouw trainingsanalyse';section.append(heading);const loading=document.createElement('p');loading.textContent='Analyse wordt opgebouwd…';section.append(loading);
 const plan=plannedTrainingContext();
 const date=selectedTrainingDate()||String(record.started_at||'').slice(0,10);
 let userId='';let maxHr=null;
 try{const {c,user}=await db();userId=user.id;const {data,error}=await c.from('user_heart_rate_settings').select('max_hr').maybeSingle();if(!error&&Number(data?.max_hr)>0)maxHr=Number(data.max_hr)}catch(e){console.warn('Coachinstellingen niet beschikbaar',e)}
 const key='rtyg.coach.context.v1.'+(userId||'local')+'.'+date+'.'+String(record.garmin_activity_id||'');
 let context={tags:[],note:''};try{const saved=JSON.parse(localStorage.getItem(key)||'null');if(saved&&Array.isArray(saved.tags))context={tags:saved.tags.filter(t=>RTYG_CONTEXT_OPTIONS.some(o=>o[0]===t)),note:String(saved.note||'').slice(0,500)}}catch{}
 const hr=maxHr?analyzeHeartRate(points,maxHr):null;
 if(maxHr)renderZoneTime(root,points,root._garminExtra,maxHr);
 const splits=Array.isArray(root._garminExtra?.split_data)?root._garminExtra.split_data:[];
 const evaluation=rtygCoachEvaluate(plan,record,hr,splits,context);
 const intervalAnalyzed=renderIntervalAssessment(section,plan,points,maxHr,root._garminExtra);
 loading.remove();const headline=document.createElement('p');headline.className='gu-rating-label';headline.textContent=intervalAnalyzed?'Beoordeling op basis van gemeten snelle blokken en hartslagzones':evaluation.verdict;section.append(headline);
 if(plan.label)rtygCoachLine(section,'Gepland:',plan.label);
 if(Number.isFinite(evaluation.km)&&evaluation.km>0)rtygCoachLine(section,'Uitgevoerd:',evaluation.km.toFixed(2)+' km'+(Number.isFinite(evaluation.pace)?' · '+sec(evaluation.pace)+'/km':'')+(evaluation.seconds>0?' · '+sec(evaluation.seconds):''));
 rtygCoachLine(section,'Afstand:',evaluation.distanceState==='met'?'✅ Minimaal 95% van de geplande afstand.':evaluation.distanceState==='short'?'⚠ Minder dan 95% van de geplande afstand.':'⚪ Geen eenduidige geplande afstand gevonden.');
 if(!intervalAnalyzed)rtygCoachLine(section,'Intensiteit:',evaluation.intensityState==='high'?'⚠ Relatief hoog voor een rustige duurloop.':evaluation.intensityState==='appropriate'?'✅ Overwegend rustig volgens HRmax-indicatie.':evaluation.intensityState==='mixed'?'🟠 Wisselende belasting.':'⚪ Niet betrouwbaar te toetsen met de beschikbare gegevens.');
 const advice=document.createElement('p');const ab=document.createElement('strong');ab.textContent='Advies van je coach: ';advice.append(ab,document.createTextNode(evaluation.advice));if(!intervalAnalyzed)section.append(advice);
 const foot=document.createElement('p');foot.style.fontSize='12px';foot.textContent='Jouw ervaring blijft leidend. Deze analyse vult geen resultaat of XP automatisch in. Omstandigheden worden voorlopig alleen op dit apparaat bewaard.';section.append(foot);
}
function renderSaved(root,record,extra){root._selected=record;const summary=$(root,'[data-unified-summary]');summary.hidden=false;summary.innerHTML='<strong>'+esc(record.activity_name)+'</strong><span>'+new Date(record.started_at).toLocaleDateString('nl-NL')+'</span><div class="gu-metrics"><div><b>'+(record.distance_m!=null?(record.distance_m/1000).toFixed(2)+' km':'–')+'</b><small>Afstand</small></div><div><b>'+sec(record.duration_s)+'</b><small>Tijd</small></div><div><b>'+sec(record.average_pace_s_per_km)+'/km</b><small>Tempo</small></div><div><b>'+(record.average_hr??'–')+' bpm</b><small>Gem. hartslag</small></div></div>';
root._garminExtra=extra;const pts=Array.isArray(extra?.route_points)?extra.route_points:[];
const splits=Array.isArray(extra?.split_data)&&extra.split_data.length?extra.split_data:gpsSplits(pts);
const split=$(root,'[data-splits]');split.replaceChildren();if(!splits.length)split.textContent='Geen bruikbare splits beschikbaar.';else{const ol=document.createElement('ol');splits.forEach((r,i)=>{const li=document.createElement('li');li.textContent=(i+1)+'. '+(Number(r.distance)/1000).toFixed(2)+' km · '+pace(Number(r.distance),Number(r.seconds))+' · '+(r.hr??'–')+' bpm';ol.append(li)});split.append(ol)}
$(root,'[data-route-map]').hidden=true;$(root,'canvas:not([data-tempo-chart]):not([data-hr-chart])').hidden=true;
if(pts.length){drawRoute(root,pts);plotSeries(root,pts)}else{$(root,'[data-route-status]').textContent='Geen route opgeslagen.';plotSeries(root,[])}
renderOverview(root,record,pts);
const bb=root._garminExtra?.bodyBattery??root._garminExtra?.body_battery;
const before=Number(bb?.start??bb?.before),after=Number(bb?.end??bb?.after);
if(Number.isFinite(before)&&Number.isFinite(after)&&before>=0&&before<=100&&after>=0&&after<=100){const area=$(root,'[data-overview-analysis]');const line=document.createElement('p');line.className='gu-body-battery';line.textContent='Body Battery: '+before+' → '+after+' ('+(after-before>0?'+':'')+(after-before)+' punten)';area?.append(line)}
renderRatingHint(root,record,pts).catch(e=>{console.error('Garmin assessment:',e);const area=$(root,'[data-overview-analysis]');const section=area?.querySelector('[data-rating-hint]');if(section){section.replaceChildren();const h=document.createElement('h4');h.textContent='Jouw trainingsanalyse';const msg=document.createElement('p');msg.textContent='Analyse tijdelijk niet beschikbaar. Trainingsgegevens en hartslagzones blijven zichtbaar.';section.append(h,msg)}});$(root,'[data-unified-content]').hidden=false;
}
function selectedTrainingDate(){const card=document.querySelector('#trainingDays .dayDetail');if(!card)return null;if(/^\d{4}-\d{2}-\d{2}$/.test(card.dataset.trainingDate||''))return card.dataset.trainingDate;const label=card.querySelector('.dayhead h3 small')?.textContent??'';const text=label+' '+(card.querySelector('.dayhead h3')?.textContent??'');const m=text.match(/\b(\d{1,2})\s+(jan|feb|mrt|mar|apr|mei|jun|jul|aug|sep|okt|oct|nov|dec)(?:\s+(20\d{2}))?/i);if(!m)return null;const months={jan:1,feb:2,mrt:3,mar:3,apr:4,mei:5,jun:6,jul:7,aug:8,sep:9,okt:10,oct:10,nov:11,dec:12};const year=m[3]??String(new Date().getFullYear());return year+'-'+String(months[m[2].toLowerCase()]).padStart(2,'0')+'-'+m[1].padStart(2,'0')}
async function linkedId(c,date){if(!date)return null;const {data,error}=await c.from('garmin_training_links').select('garmin_activity_id').eq('training_date',date).maybeSingle();if(error)throw Error(error.message);return data?.garmin_activity_id??null}
async function reconcileLinkedTraining(root,id){
 const date=selectedTrainingDate();if(!date||!id)return;
 const week=Number(document.querySelector('.weekSelect')?.value),day=typeof selectedDay==='number'?selectedDay:new Date(date+'T12:00:00').getDay()-1;
 if(Number.isInteger(week)&&week>0&&Number.isInteger(day)&&day>=0&&day<7){
  const doneKey=`act-${week}-${day}-0`;
  if(localStorage.getItem(doneKey)!=='true'){
   localStorage.setItem(doneKey,'true');
   window.dispatchEvent(new Event('rtyg:plan-updated'));
  }
 }

 const row=root._rows?.find(r=>String(r.garmin_activity_id)===String(id));
 const key='extra-activity-'+date;let extras;
 try{extras=JSON.parse(localStorage.getItem(key)||'[]')}catch{return}
 if(!Array.isArray(extras)||!extras.length)return;
 // Only one extra workout can be resolved safely by a date-level Garmin link.
 const eligible=extras.filter(x=>/duurloop|tempo|interval|hardlop|rennen|running|trail|wandelen|fietsen/i.test([x.name,x.category,x.libraryType,x.libraryItem].join(' ')));
 const candidates=eligible.length?eligible:extras;
 if(candidates.length!==1)return;
 const x=candidates[0];if(x.garminActivityId&&String(x.garminActivityId)!==String(id))return;
 const km=Number(row?.distance_m)/1000;
 const changed=!x.completed||String(x.garminActivityId)!==String(id)||(km>0&&x.distanceSource!=='manual'&&x.distanceKm!==Math.round(km*100)/100);
 if(!changed)return;
 x.completed=true;x.garminActivityId=String(id);
 if(Number.isFinite(km)&&km>0&&km<1000&&x.distanceSource!=='manual'){x.distanceKm=Math.round(km*100)/100;x.distanceSource='garmin'}
 localStorage.setItem(key,JSON.stringify(extras));
 window.dispatchEvent(new Event('rtyg:plan-updated'));
 try{await window.RTS40Sync?.uploadNow?.()}catch(e){console.warn('Garmin completion sync:',e)}
}
async function saveLink(root){const date=selectedTrainingDate(),id=$(root,'[data-unified-pick]').value;if(!date||!id)throw Error('Open eerst een geplande training en selecteer een Garmin-activiteit');const {c,user}=await db();const {error}=await c.from('garmin_training_links').upsert({user_id:user.id,training_date:date,garmin_activity_id:id},{onConflict:'user_id,training_date'});if(error)throw Error(error.message);status(root,'✅ Garmin-activiteit gekoppeld.');root._linked=true;root._editing=false;await reconcileLinkedTraining(root,id);syncMode(root)}
function syncMode(root){const linked=!!root._linked,edit=!!root._editing;const picker=$(root,'[data-unified-pick]');const link=$(root,'[data-link-training]');const change=$(root,'[data-change-training]');const importPanel=$(root,'[data-import-panel]');const summary=$(root,'[data-unified-summary]');const content=$(root,'[data-unified-content]');const hasSelection=!!picker?.value;if(picker)picker.closest('label').hidden=linked&&!edit;if(link)link.hidden=!edit;if(change){change.hidden=!linked;change.textContent=edit?'Annuleren':'Wijzigen'}if(linked&&!edit&&importPanel)importPanel.hidden=true;if(summary)summary.hidden=!hasSelection;if(content)content.hidden=!hasSelection;if(root._emptyMessage)root._emptyMessage.hidden=hasSelection;}
async function autoLink(root,id){const date=selectedTrainingDate();if(!date||!id)return false;const {c,user}=await db();const {error}=await c.from('garmin_training_links').upsert({user_id:user.id,training_date:date,garmin_activity_id:id},{onConflict:'user_id,training_date'});if(error)throw Error(error.message);root._linked=true;root._editing=false;await reconcileLinkedTraining(root,id);syncMode(root);return true}
async function refresh(root,selectId){const {c}=await db();const {data:rows,error}=await c.from('garmin_activities').select('garmin_activity_id,activity_name,started_at,distance_m,duration_s,average_pace_s_per_km,average_hr,max_hr').order('started_at',{ascending:false}).limit(40);if(error)throw Error(error.message);root._rows=rows??[];const pick=$(root,'[data-unified-pick]');pick.replaceChildren();pick.add(new Option('Kies Garmin-training',''));if(!rows?.length){$(root,'[data-unified-content]').hidden=true;return}for(const r of rows)pick.add(new Option(new Date(r.started_at).toLocaleDateString('nl-NL')+' · '+r.activity_name,String(r.garmin_activity_id)));const day=selectedTrainingDate();let chosen=null;try{chosen=await linkedId(c,day)}catch(e){status(root,'Koppeling nog niet beschikbaar: '+e.message)}root._linked=!!chosen;if(!chosen){const matches=day?rows.filter(r=>r.started_at?.slice(0,10)===day):[];if(matches.length===1){chosen=matches[0].garmin_activity_id;try{await autoLink(root,chosen)}catch(e){status(root,'Automatisch koppelen mislukt: '+e.message)}}else if(matches.length>1)status(root,'Meerdere Garmin-activiteiten op '+day+'. Selecteer de juiste en koppel deze.')}if(selectId&&rows.some(r=>String(r.garmin_activity_id)===String(selectId)))chosen=selectId;if(chosen&&rows.some(r=>String(r.garmin_activity_id)===String(chosen))){pick.value=chosen;await openSelected(root);syncMode(root)}else{$(root,'[data-unified-content]').hidden=true;root._linked=false;syncMode(root);status(root,'Geen gekoppelde Garmin-training voor deze datum. Kies een activiteit en klik Koppelen.')}}
async function openSelected(root){const id=$(root,'[data-unified-pick]').value;const row=root._rows?.find(r=>String(r.garmin_activity_id)===String(id));if(!row)return;const {c}=await db();const {data,error}=await c.from('garmin_activity_extras').select('route_points,split_data,zone_settings,planned_date').eq('garmin_activity_id',id).maybeSingle();if(error)throw Error(error.message);renderSaved(root,row,data);if(root._linked)await reconcileLinkedTraining(root,id);window.__rtygGarminSelectedDistance={id:String(row.garmin_activity_id),date:row.started_at?.slice(0,10),km:Number(row.distance_m)/1000};syncMode(root);window.dispatchEvent(new Event('rtyg:garmin-selection'));status(root,'');}
async function refreshExistingDetails(root){
 const id=$(root,'[data-unified-pick]')?.value;
 if(!id)throw Error('Selecteer eerst de gekoppelde Garmin-activiteit.');
 const {c,user}=await db();
 status(root,'FIT-route, splits en hartslag opnieuw ophalen…');
 const extended=await api(null,id,true);
 const points=extractSeries(extended).filter(p=>Object.values(p).some(v=>v!=null)).slice(0,10000);
 const splits=splitRows(extended);
 const fallback=gpsSplits(points);
 const zones=zoneRows(extended.zones).slice(0,10);
 const {data:existing,error:readError}=await c.from('garmin_activity_extras').select('route_points,split_data,zone_settings,planned_date').eq('user_id',user.id).eq('garmin_activity_id',id).maybeSingle();
 if(readError)throw Error(readError.message);
 const route_points=points.length?points:(existing?.route_points??[]);
 const split_data=splits.length?splits:(fallback.length?fallback:(existing?.split_data??[]));
 const zone_settings=zones.length?zones:(existing?.zone_settings??[]);
 const {error}=await c.from('garmin_activity_extras').upsert({user_id:user.id,garmin_activity_id:id,route_points,split_data,zone_settings,planned_date:existing?.planned_date??null},{onConflict:'user_id,garmin_activity_id'});
 if(error)throw Error('Opslaan Garmin-details: '+error.message);
 await openSelected(root);
 const gps=route_points.filter(p=>Number.isFinite(p.lat)&&Number.isFinite(p.lon)).length;
 const hr=route_points.filter(p=>Number.isFinite(p.hr)).length;
 status(root,`Garmin bijgewerkt: ${gps} GPS-punten, ${hr} hartslagmetingen, ${split_data.length} splits.`);
}
async function importActivity(root){const id=$(root,'[data-garmin-remote]').value;if(!id)throw Error('Selecteer eerst een Garmin-activiteit');const {c,user}=await db();status(root,'Basisgegevens en uitgebreide gegevens ophalen…');const detail=normalize(await api('detail',id));if(!detail.date||Number.isNaN(new Date(detail.date).getTime()))throw Error('Garmin startdatum ontbreekt');const payload={user_id:user.id,garmin_activity_id:id,activity_name:detail.name,started_at:new Date(detail.date).toISOString(),distance_m:detail.distance,duration_s:detail.seconds,average_pace_s_per_km:detail.distance>0&&detail.seconds>0?detail.seconds/(detail.distance/1000):null,average_hr:detail.hr,max_hr:detail.hrMax};
// Retrieve extended data before writing. If unavailable, preserve any previously stored extras.
let extended=null;try{extended=await api(null,id,true)}catch(e){status(root,'Uitgebreide Garmin-gegevens niet beschikbaar: '+e.message+'; basisgegevens worden wel opgeslagen.')}
const {error}=await c.from('garmin_activities').upsert(payload,{onConflict:'user_id,garmin_activity_id'});if(error)throw Error(error.message);
if(extended&&extended.charts?.available!==false){const points=extractSeries(extended).filter(p=>p.lat!=null&&p.lon!=null).slice(0,2000);const splits=splitRows(extended);const zoneSettings=zoneRows(extended.zones).slice(0,10);const {data:existing}=await c.from('garmin_activity_extras').select('planned_date').eq('garmin_activity_id',id).maybeSingle();const {error:extraError}=await c.from('garmin_activity_extras').upsert({user_id:user.id,garmin_activity_id:id,route_points:points,split_data:splits.length?splits:gpsSplits(points),zone_settings:zoneSettings,planned_date:existing?.planned_date??null},{onConflict:'user_id,garmin_activity_id'});if(extraError)status(root,'Basisgegevens opgeslagen, uitgebreide opslag mislukt: '+extraError.message)}
await refresh(root,id);try{if(await autoLink(root,id))status(root,'✅ Garmin-training geïmporteerd en gekoppeld.')}catch(e){status(root,'Training opgeslagen, koppeling niet gelukt: '+e.message)}if(!root._linked)status(root,extended?'✅ Training opgeslagen.':'✅ Basisgegevens opgeslagen.');$(root,'[data-import-panel]').hidden=true;
}
function setup(root){if(root.querySelector('[data-garmin-unified]'))return;const wrap=document.createElement('section');wrap.dataset.garminUnified='';wrap.className='garmin-unified';wrap.innerHTML='<header class="gu-head"><h3>⌚ Garmin Connect</h3><button type="button" data-import-toggle>+ Garmin ophalen</button></header><div data-import-panel hidden><label>Garmin-activiteit<select data-garmin-remote><option value="">Klik op Activiteiten ophalen</option></select></label><div class="gu-actions"><button type="button" data-fetch-list>Vernieuw Garmin-lijst</button><button type="button" data-import-confirm>Deze activiteit gebruiken</button></div></div><label class="gu-history-label">Garmin-training bij deze geplande training<select data-unified-pick></select></label><button type="button" data-link-training>Koppeling wijzigen</button><button type="button" data-change-training hidden>Wijzigen</button><div data-unified-summary hidden></div><div data-unified-content hidden><nav class="gu-tabs" aria-label="Trainingsanalyse"><button type="button" data-panel-button="overview" aria-pressed="true">Overzicht</button><button type="button" data-panel-button="charts" aria-pressed="false">Grafieken</button><button type="button" data-panel-button="route" aria-pressed="false">Route</button><button type="button" data-panel-button="splits" aria-pressed="false">Splits</button></nav><section data-panel="overview"><div data-overview-analysis></div></section><section data-panel="charts" hidden><div class="gu-chart"><strong>Tempo (min/km)</strong><canvas data-tempo-chart width="650" height="180"></canvas></div><div class="gu-chart"><strong>Hartslag (bpm)</strong><canvas data-hr-chart width="650" height="180"></canvas></div><p data-chart-cursor role="status"></p></section><section data-panel="route" hidden><div data-route-map class="rtyg-garmin-map" hidden></div><canvas width="480" height="260" hidden></canvas><p data-route-status></p></section><section data-panel="splits" hidden><div data-splits></div></section></div><p data-unified-status role="status" aria-live="polite"></p>';root.append(wrap);
const retry=document.createElement('button');retry.type='button';retry.textContent='Details opnieuw ophalen';retry.dataset.garminRefreshDetails='';$(wrap,'[data-unified-summary]').after(retry);retry.addEventListener('click',async()=>{retry.disabled=true;try{await refreshExistingDetails(wrap)}catch(e){status(wrap,'⚠ '+e.message)}finally{retry.disabled=false}});
$(wrap,'[data-import-toggle]').addEventListener('click',()=>{const panel=$(wrap,'[data-import-panel]');panel.hidden=!panel.hidden;if(!panel.hidden)$(wrap,'[data-fetch-list]').click()});
$(wrap,'[data-fetch-list]').addEventListener('click',async()=>{try{status(wrap,'Garmin-activiteiten ophalen…');const r=await api('list');const raw=Array.isArray(r)?r:r.activities??r.results??[];const list=raw.map(normalize).filter(x=>x.id&&/run|trail|treadmill/i.test(String(x.type)));const sel=$(wrap,'[data-garmin-remote]');sel.replaceChildren();sel.add(new Option('Kies een hardloopactiviteit',''));list.forEach(x=>sel.add(new Option((x.date?new Date(x.date).toLocaleDateString('nl-NL'):'')+' · '+x.name,x.id)));const date=selectedTrainingDate();const matches=list.filter(x=>x.date&&new Date(x.date).toLocaleDateString('sv-SE')===date);if(matches.length===1){sel.value=matches[0].id;status(wrap,'Activiteit op deze datum gevonden. Kies Deze activiteit gebruiken.')}else status(wrap,matches.length>1?'Meerdere activiteiten op deze datum. Kies de juiste.':list.length+' activiteiten gevonden. Kies de juiste activiteit.')}catch(e){status(wrap,'⚠ '+e.message)}});
$(wrap,'[data-import-confirm]').addEventListener('click',async()=>{const btn=$(wrap,'[data-import-confirm]');btn.disabled=true;try{await importActivity(wrap)}catch(e){status(wrap,'⚠ '+e.message)}finally{btn.disabled=false}});
$(wrap,'[data-unified-pick]').addEventListener('change',()=>{wrap._editing=true;openSelected(wrap).catch(e=>status(wrap,'⚠ '+e.message))});$(wrap,'[data-change-training]').addEventListener('click',()=>{wrap._editing=!wrap._editing;syncMode(wrap)});$(wrap,'[data-link-training]').addEventListener('click',()=>saveLink(wrap).catch(e=>status(wrap,'⚠ '+e.message)));
$(wrap,'.gu-tabs').querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{const name=b.dataset.panelButton;wrap.querySelectorAll('[data-panel]').forEach(p=>p.hidden=p.dataset.panel!==name);wrap.querySelectorAll('[data-panel-button]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));if(name==='route'&&wrap._garminMap)setTimeout(()=>wrap._garminMap.invalidateSize(true),120)}));
refresh(wrap).catch(e=>status(wrap,'⚠ '+e.message));}
function init(){const host=document.getElementById('trainingDays');if(!host)return;const attach=()=>{const card=host.querySelector('.dayDetail');if(card)setup(card)};new MutationObserver(attach).observe(host,{childList:true});attach()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();})();
