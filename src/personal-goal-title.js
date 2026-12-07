(() => {
  'use strict';
  const header = () => document.getElementById('raceTitleDisplay');
  const subtitle = () => document.getElementById('rtyg-personal-goal-subtitle');
  function getProfile() {
    try { return window.RTS40ProfilePlan?.profile?.() || null; } catch { return null; }
  }
  function values() {
    const p=getProfile();
    if (!p || !p.goalType || !p.startDate) return ['Stel je trainingsdoel in','Vul je profiel in om je persoonlijke doel te zien.'];
    const name=String(p.raceTitle||'').trim();
    const distance=Number(p.distanceKm);
    const km=Number.isFinite(distance)&&distance>0?`${distance.toLocaleString('nl-NL')} km`:'';
    const time=String(p.targetTime||'').trim();
    const title=name && name.toLowerCase()!=='roadtoyourgoal'?name:(p.goalType==='fitness'?'Fitter worden':km||'Mijn trainingsdoel');
    const detail=p.goalType==='fitness'?'Werken aan je algemene fitheid':(km+(p.goalType==='time'&&time?' in '+time:''));
    return [title,detail||'Stap voor stap naar jouw persoonlijke doel.'];
  }
  function update() {
    const h=header();if(!h)return;
    const [title,detail]=values();
    if(h.textContent!==title)h.textContent=title;
    let sub=subtitle();
    if(!sub){sub=h.parentElement?.querySelector('.muted');if(sub)sub.id='rtyg-personal-goal-subtitle';}
    if(sub&&sub.textContent!==detail)sub.textContent=detail;
  }
  window.RTYGPersonalGoalTitle=()=>values()[0];
  window.RTYGRefreshPersonalGoal=update;
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',update);else update();
  ['rts40:state-changed','rtyg:sync-ready','rtyg:menu-settings-changed','storage'].forEach(name=>window.addEventListener(name,update));
})();
