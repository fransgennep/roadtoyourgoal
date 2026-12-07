/* Display the current signed-in profile goal in the app header. */
(() => {
  'use strict';
  function goalTitle() {
    const p=window.RTS40ProfilePlan?.profile?.();
    if (!p?.goalType || !p.startDate) return 'Stel je trainingsdoel in';
    const km=Number(p.distanceKm);
    const distance=Number.isFinite(km)&&km>0?(km===21.0975?'Halve marathon':km===42.195?'Marathon':`${km.toLocaleString('nl-NL')} km`):'';
    if (p.goalType==='fitness') return 'Fitter worden';
    if (p.goalType==='time' && distance && p.targetTime) return `${distance} in ${p.targetTime}`;
    if (distance) return distance;
    return p.raceTitle && p.raceTitle!=='RoadToYourGoal'?p.raceTitle:'Stel je trainingsdoel in';
  }
  window.RTYGPersonalGoalTitle=goalTitle;
  function update() {
    const node=document.getElementById('raceTitleDisplay');
    if (node) node.textContent=goalTitle();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',update);
  else update();
  for(const event of ['rts40:state-changed','rtyg:sync-ready','rtyg:menu-settings-changed','storage']) window.addEventListener(event,update);
})();
