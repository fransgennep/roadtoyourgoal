/* RoadToYourGoal 3.2: copy-only update. No schedule or stored data changes. */
(function () {
  'use strict';
  function updateCopy() {
    const main = document.querySelector('main.app') || document;
    const header = main.querySelector('header');
    if (header) {
      for (const el of header.querySelectorAll('small,span,p,div')) {
        if (el.children.length) continue;
        const text = (el.textContent || '').trim();
        if (/^12[ -]?week challenge$/i.test(text)) el.textContent = 'JOUW DOEL. JOUW ROUTE.';
        if (/^Training, kracht, voeding en herstel in (e[eé]n|1) logboek$/i.test(text)) {
          el.textContent = 'Stap voor stap naar jouw persoonlijke doel.';
        }
      }
    }
    const profile = document.querySelector('.pg-modal, .pg-overlay, [role="dialog"]');
    if (!profile) return;
    const heading = [...profile.querySelectorAll('h2,h3,h4,legend')]
      .find(el => /weekplanning/i.test(el.textContent || ''));
    if (!heading || profile.querySelector('#rtyg-weekplanning-help')) return;
    const info = document.createElement('p');
    info.id = 'rtyg-weekplanning-help';
    info.style.cssText = 'margin:8px 0 16px;color:#526879;line-height:1.55;font-size:.95rem';
    info.textContent = 'Geef aan op welke dagen je beschikbaar bent en welke trainingen je wilt doen. RoadToYourGoal gebruikt dit om jouw persoonlijke schema samen te stellen. Komt een training later niet goed uit? Dan kun je deze verplaatsen naar een andere beschikbare dag.';
    heading.insertAdjacentElement('afterend', info);
  }
  let pending = false;
  const schedule = () => {
    if (pending) return;
    pending = true;
    setTimeout(() => { pending = false; updateCopy(); }, 0);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', schedule);
  else schedule();
  new MutationObserver(schedule).observe(document.documentElement, {childList:true,subtree:true});
})();
