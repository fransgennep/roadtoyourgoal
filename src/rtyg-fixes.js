/* Update 1: optional HRV profile fields; no Garmin API or plan changes. */
(() => {
  'use strict';
  const keys = [
    ['hrvMs','HRV nachtgemiddelde (ms)','number'],
    ['hrvBaselineMs','HRV persoonlijke basislijn (ms)','number'],
    ['hrvDate','HRV meetdatum','date'],
    ['vo2maxDate','VO₂max meetdatum','date']
  ];
  function enhance() {
    const modal=document.getElementById('pgModal');
    if(!modal || window.RTYGSchemaMenuMode || modal.querySelector('#rtyg-recovery-fields')) return;
    const form=modal.querySelector('#pgForm'), running=modal.querySelector('.pg-running');
    if(!form||!running) return;
    const box=document.createElement('section');box.id='rtyg-recovery-fields';box.className='pg-condition-group';
    const h=document.createElement('h4');h.textContent='Herstel en metingen';box.append(h);
    const grid=document.createElement('div');grid.className='pg-condition-fields';
    const profile=window.RTS40State?.get?.()?.profile||{};
    for(const [key,title,type] of keys){
      const label=document.createElement('label');label.className='field pg-condition-field';
      const span=document.createElement('span');span.className='pg-field-title';span.textContent=title;
      const input=document.createElement('input');input.type=type;input.name=key;
      if(type==='number'){input.min='15';input.max='250';input.step='1';}
      input.value=profile[key]??'';label.append(span,input);grid.append(label);
    }
    box.append(grid);
    const note=document.createElement('small');note.textContent='HRV is persoonlijk. Gebruik trends, niet één meting, om herstel te beoordelen. De gegevens veranderen je schema nog niet automatisch.';box.append(note);
    const heart=running.querySelector('.pg-heart-details');if(heart)heart.before(box);else running.append(box);
    form.addEventListener('submit',()=>{
      const values=Object.fromEntries(keys.map(([key])=>[key,form.elements[key]?.value||'']));
      queueMicrotask(()=>{
        if(document.getElementById('pgModal')===modal)return; // Original validation rejected submit.
        const state=window.RTS40State;if(!state)return;
        const next={...(state.get().profile||{}),...values};state.update('profile',next);
        const json=JSON.stringify(next);
        localStorage.setItem('rtyg-profile-goal-v1',json);
        localStorage.setItem('rtyg-profile-backup-v1',json);
        window.RTS40Sync?.uploadNow?.().catch(console.error);
      });
    });
  }
  const style=document.createElement('style');style.textContent='#rtyg-recovery-fields{margin:7px 0}#rtyg-recovery-fields .pg-condition-fields{gap:7px 10px!important}#rtyg-recovery-fields input{box-sizing:border-box;width:100%;height:34px;padding:5px 9px;border:1px solid #b9cfe0;border-radius:8px}#rtyg-recovery-fields small{display:block;margin-top:7px;color:#567080;font-size:11px}';document.head.append(style);
  function boot(){let queued=false;new MutationObserver(()=>{if(queued)return;queued=true;queueMicrotask(()=>{queued=false;enhance();});}).observe(document.body,{childList:true,subtree:true});enhance();}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();
