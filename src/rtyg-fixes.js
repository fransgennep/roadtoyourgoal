/* Mobile alignment correction for the three steps in Mijn trainingsplan.
   No training data, handlers, or desktop layout are changed. */
(() => {
  'use strict';
  if (document.getElementById('rtyg-plan-guide-mobile-alignment')) return;
  const style = document.createElement('style');
  style.id = 'rtyg-plan-guide-mobile-alignment';
  style.textContent = `
    @media (max-width: 600px) {
      #rtyg-plan-guide .guide-step {
        display: grid !important;
        grid-template-columns: minmax(0, 1fr) auto 24px !important;
        align-items: center !important;
        gap: 10px !important;
      }
      #rtyg-plan-guide .guide-text {
        min-width: 0 !important;
        width: auto !important;
        flex: none !important;
      }
      #rtyg-plan-guide .guide-step > button {
        grid-column: 2 !important;
        width: auto !important;
        min-width: 0 !important;
        margin: 0 !important;
        position: static !important;
        white-space: nowrap;
      }
      #rtyg-plan-guide .guide-step > .guide-status {
        grid-column: 3 !important;
        width: 24px !important;
        min-width: 24px !important;
        margin: 0 !important;
        position: static !important;
        justify-self: center !important;
        text-align: center !important;
      }
    }
    @media (max-width: 410px) {
      #rtyg-plan-guide .guide-step {
        grid-template-columns: minmax(0, 1fr) 24px !important;
      }
      #rtyg-plan-guide .guide-text {
        grid-column: 1 / -1 !important;
      }
      #rtyg-plan-guide .guide-step > button {
        grid-column: 1 !important;
        justify-self: start !important;
      }
      #rtyg-plan-guide .guide-step > .guide-status {
        grid-column: 2 !important;
      }
    }
  `;
  document.head.append(style);
})();
