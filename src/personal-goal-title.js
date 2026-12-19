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
    // A subtle, always-visible entry point for existing users.
    const state=window.RTS40State?.get?.();
    let frozen=false;
    try { frozen=!!JSON.parse(localStorage.getItem('rtyg.frozenPlan.v1')||'null')?.generatedAt; } catch {}
    const hasPlan=!!state?.trainingPlan?.generatedAt||frozen;
    let action=document.getElementById('rtyg-manage-plan-dashboard');
    if(!hasPlan){action?.remove();return;}
    if(!action){
      action=document.createElement('button');action.type='button';
      action.id='rtyg-manage-plan-dashboard';
      action.textContent='⚙ Mijn trainingsplan beheren ›';
      action.title='Pas je trainingsdoel, trainingsdagen, oefeningen of planning aan';
      action.style.cssText='display:inline-block;margin:12px 0 4px;padding:9px 13px;border:1px solid #c5dbe4;border-radius:10px;background:transparent;color:#17435c;font:inherit;font-size:13px;font-weight:650;cursor:pointer;text-align:left;max-width:100%';
      action.addEventListener('click',()=>{
        if(typeof window.RTYGOpenPlanGuide==='function')window.RTYGOpenPlanGuide();
        else document.getElementById('rtyg-manage-plan')?.click();
      });
    }
    if(sub?.parentElement && action.parentElement!==sub.parentElement)sub.insertAdjacentElement('afterend',action);
    else if(!action.isConnected)h.insertAdjacentElement('afterend',action);

  }
  window.RTYGPersonalGoalTitle=()=>values()[0];
  window.RTYGRefreshPersonalGoal=update;
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',update);else update();
  ['rts40:state-changed','rtyg:sync-ready','rtyg:menu-settings-changed','storage'].forEach(name=>window.addEventListener(name,update));
})();
