/* RoadToYourGoal menu guidance: no changes to training data or generation. */
(() => {
  'use strict';
  const menuSelector = '.rtyg-nav .rtyg-more';
  function complete() {
    const p = window.RTS40ProfilePlan?.profile?.() || {};
    const schedule = Array.isArray(p.schedule) && p.schedule.some(day => Array.isArray(day) && day.some(Boolean));
    return Boolean(p.goalType && p.startDate && Number(p.weeks) > 0 && schedule && localStorage.getItem('rtyg.profileConfigured.v1') === 'true');
  }
  function existingPlan() {
    const state = window.RTS40State?.get?.();
    if (state?.trainingPlan?.generatedAt) return true;
    try { return Boolean(JSON.parse(localStorage.getItem('rtyg.frozenPlan.v1') || 'null')?.generatedAt); } catch { return false; }
  }
  function makeGroup(title, id) {
    const section = document.createElement('section');
    section.className = 'rtyg-menu-group'; section.dataset.menuGroup = id;
    const label = document.createElement('div'); label.className = 'rtyg-menu-heading'; label.textContent = title;
    section.append(label); return section;
  }
  function decorate(button, title, subtitle) {
    button.textContent = '';
    const line = document.createElement('span'); line.className = 'rtyg-menu-label'; line.textContent = title;
    const hint = document.createElement('small'); hint.className = 'rtyg-menu-hint'; hint.textContent = subtitle;
    button.append(line, hint);
  }
  function refresh(menu) {
    const profile = menu.querySelector('[data-action="profile"]');
    const generate = menu.querySelector('#rtyg-schema-menu');
    if (!profile || !generate) return;
    const ready = complete(); const hasPlan = existingPlan();
    decorate(profile, '① 👤 Mijn profiel instellen', ready ? '✓ Profiel compleet · Je kunt je gegevens aanpassen.' : 'Bepaal je doel, trainingsdagen en voorkeuren.');
    decorate(generate, hasPlan ? '② 📅 Trainingsschema vernieuwen' : '② 📅 Trainingsschema maken', ready ? (hasPlan ? 'Er bestaat al een schema. Vernieuwen vraagt bevestiging.' : '✓ Klaar om je schema te maken.') : '🔒 Stel eerst je profiel in.');
    generate.setAttribute('aria-disabled', String(!ready));
    generate.classList.toggle('rtyg-menu-locked', !ready);
  }
  function arrange() {
    const menu = document.querySelector(menuSelector);
    if (!menu) return;
    const profile = menu.querySelector('[data-action="profile"]');
    let generate = menu.querySelector('#rtyg-schema-menu');
    if (!generate) { generate = document.createElement('button'); generate.id = 'rtyg-schema-menu'; generate.type = 'button'; menu.append(generate); }
    const rewards = menu.querySelector('[data-go="rewards"]');
    const tests = menu.querySelector('[data-go="tests"]');
    const adventures = menu.querySelector('[data-go="progress"]');
    const config = menu.querySelector('[data-action="config"]');
    const logout = menu.querySelector('[data-action="logout"]');
    if (![profile, generate, rewards, tests, adventures, config, logout].every(Boolean)) return;
    if (!menu.querySelector('[data-menu-group="plan"]')) {
      const plan = makeGroup('MIJN TRAININGSPLAN', 'plan');
      const progress = makeGroup('MIJN VOORTGANG', 'progress');
      const other = makeGroup('OVERIG', 'other');
      menu.append(plan, progress, other);
      plan.append(profile, generate);
      progress.append(rewards, tests, adventures);
      other.append(config, logout);
        const guide=document.createElement('button');guide.type='button';guide.id='rtyg-coach-guide-button';
        decorate(guide,'📖 Zo werkt jouw coach','Uitleg over je schema, trainingskeuzes en voortgang.');
        other.insertBefore(guide,config);
      decorate(rewards, '🏆 Mijn prestaties', '');
      decorate(tests, '⏱️ Mijn meetmomenten', '');
      decorate(adventures, '🗺️ Mijn avonturen', '');
      decorate(config, '⚙️ Instellingen', '');
      decorate(logout, '🚪 Uitloggen', '');
    }
    refresh(menu);
  }
  // Capture before the existing schema handler, without interfering with profile editing.
  document.addEventListener('click', event => {
    const button = event.target.closest?.('#rtyg-schema-menu');
    if (!button) return;
    if (!complete()) {
      event.preventDefault(); event.stopImmediatePropagation();
      window.RTYGSchemaMenuMode = false;
      document.querySelector('.rtyg-nav .rtyg-more')?.setAttribute('hidden', '');
      window.RTS40OpenProfile?.();
      return;
    }
    if (existingPlan() && !window.confirm('Je hebt al een trainingsschema. Wil je doorgaan naar het maken van een nieuw schema? Controleer je profiel voordat je het bestaande schema vervangt.')) {
      event.preventDefault(); event.stopImmediatePropagation(); return;
    }
    event.preventDefault(); event.stopImmediatePropagation();
    window.RTYGSchemaMenuMode = true;
    document.querySelector('.rtyg-nav .rtyg-more')?.setAttribute('hidden', '');
    window.RTS40OpenProfile?.();
  }, true);
  let pending = false;
  function queue() {
    if (pending) return; pending = true;
    requestAnimationFrame(() => { pending = false; arrange(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', queue);
  else queue();
  const observer = new MutationObserver(records => {
    if (records.some(record => [...record.addedNodes].some(node => node.nodeType === 1 && (node.matches?.('.rtyg-more,#rtyg-schema-menu') || node.querySelector?.('.rtyg-more,#rtyg-schema-menu'))))) queue();
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
  window.addEventListener('rts40:state-changed', queue);
  window.addEventListener('storage', queue);
  document.addEventListener('click', event => { if (event.target.closest?.('.rtyg-nav [data-page="more"]')) queue(); });
})();
