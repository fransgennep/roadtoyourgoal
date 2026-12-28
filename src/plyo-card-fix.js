/* RoadToYourGoal: restore plyometric exercise list in individual activity cards.
   Load after src/app-main.js. Does not alter training completion state. */
(() => {
  'use strict';
  const host = document.getElementById('trainingDays');
  if (!host || typeof window.plyoTrainingBox !== 'function') return;
  let pending = false;
  function refresh() {
    const week = Number(document.querySelector('.weekSelect')?.value);
    if (!Number.isInteger(week)) return;
    host.querySelectorAll('.rtyg-activity-card[id^="rtyg-item-"]').forEach(card => {
      const title = card.querySelector('.rtyg-activity-heading strong')?.textContent || '';
      if (!/plyometrisch/i.test(title) || card.querySelector('.rtyg-plyo-exercises')) return;
      const origin = Number(card.dataset.origin);
      if (!Number.isInteger(origin)) return;
      const content = document.createElement('div');
      content.className = 'rtyg-plyo-exercises';
      content.style.cssText = 'margin-top:14px;min-width:0;width:100%;';
      content.innerHTML = window.plyoTrainingBox(week, origin);
      card.append(content);
      content.querySelectorAll('[data-plyo-check]').forEach(input => {
        input.closest('.exerciseGuide')?.classList.toggle('rtyg-exercise-done', input.checked);
      });
    });
  }
  const observer = new MutationObserver(() => {
    if (pending) return;
    pending = true;
    queueMicrotask(() => { pending = false; refresh(); });
  });
  observer.observe(host, {childList:true, subtree:true});
  refresh();
})();
