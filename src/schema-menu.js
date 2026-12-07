/* RoadToYourGoal: standalone menu entry and safe schema dialog.
   Deliberately does not delete data until the current plan engine and storage
   adapters have been integrated and verified. */
(()=>{
 'use strict';
 const label='Schema genereren';
 function addMenu(){
  const candidates=[...document.querySelectorAll('button,a,[role="menuitem"]')];
  const logout=candidates.find(el=>el.textContent.trim()==='Uitloggen' && el.closest('nav,[role="menu"],.menu,.dropdown'));
  if(!logout||document.getElementById('rtyg-schema-menu'))return;
  const item=document.createElement('button');
  item.id='rtyg-schema-menu';item.type='button';item.textContent=label;
  item.className=logout.className;
  item.addEventListener('click',openDialog);
  logout.before(item);
 }
 function openDialog(){
  document.getElementById('rtyg-schema-dialog')?.remove();
  const overlay=document.createElement('div');overlay.id='rtyg-schema-dialog';
  overlay.style.cssText='position:fixed;inset:0;background:#071827b8;z-index:99999;display:grid;place-items:center;padding:16px';
  overlay.innerHTML=`<section role="dialog" aria-modal="true" aria-labelledby="rtyg-schema-title" style="background:#fff;color:#193850;border-radius:16px;padding:24px;width:min(560px,100%);max-height:90vh;overflow:auto"><h2 id="rtyg-schema-title">Schema genereren</h2><fieldset><legend>Schema aanpassen</legend><label style="display:block;margin:12px 0"><input type="radio" name="rtyg-schema-mode" value="future" checked> Alleen toekomstige weken aanpassen (aanbevolen)</label><label style="display:block;margin:12px 0"><input type="radio" name="rtyg-schema-mode" value="reset"> Hele schema opnieuw genereren (RESET ALLE DATA)</label></fieldset><p id="rtyg-schema-warning" hidden style="color:#a02222"><strong>LET OP: RESET ALLE DATA</strong><br>Alle persoonlijke voortgang, XP, activiteiten, kilometers, Adventures, meetmomenten, kracht- en voedingsregistraties worden permanent verwijderd. Account en profiel blijven behouden. Dit kan niet ongedaan worden gemaakt.</p><p id="rtyg-schema-status">De generatieknop is uitgeschakeld totdat de actuele schemagenerator en alle opslaglocaties veilig zijn gekoppeld.</p><button type="button" disabled>Schema genereren en toepassen</button> <button type="button" id="rtyg-schema-close">Sluiten zonder opslaan</button></section>`;
  overlay.querySelectorAll('input[name="rtyg-schema-mode"]').forEach(r=>r.addEventListener('change',()=>overlay.querySelector('#rtyg-schema-warning').hidden=overlay.querySelector('input:checked').value!=='reset'));
  overlay.querySelector('#rtyg-schema-close').onclick=()=>overlay.remove();
  overlay.addEventListener('click',e=>{if(e.target===overlay)overlay.remove()});
  document.body.append(overlay);
 }
 new MutationObserver(addMenu).observe(document.documentElement,{childList:true,subtree:true});
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',addMenu);else addMenu();
})();
