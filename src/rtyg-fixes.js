/* RoadToYourGoal: compact profile and clickable plan steps.
   Deliberately leaves profile, Garmin and plan business logic untouched. */
(() => {
  'use strict';
  if (document.getElementById('rtyg-ui-refinement-20261219')) return;
  const style = document.createElement('style');
  style.id = 'rtyg-ui-refinement-20261219';
  style.textContent = `
    /* Profile: reduce vertical space in Garmin suggestions and editable fields. */
    #pgModal .pg-card { padding: clamp(12px, 2.5vw, 22px) !important; }
    #pgModal .pg-section-card { padding: 12px !important; margin-bottom: 10px !important; }
    #pgModal .pg-section-heading { margin-bottom: 7px !important; }
    #pgModal .pg-section-heading h3 { margin: 0 0 3px !important; }
    #pgModal .pg-section-heading p { margin: 0 !important; line-height: 1.35 !important; }
    #pgModal .pg-running-grid, #pgModal .pg-grid { row-gap: 8px !important; }
    #pgModal .pg-condition-group { margin: 3px 0 0 !important; }
    #pgModal .pg-condition-group h4 { margin: 6px 0 3px !important; }
    #pgModal .pg-condition-fields { gap: 6px 10px !important; }
    #pgModal .pg-condition-fields > .pg-condition-field { gap: 2px !important; }
    #pgModal .pg-condition-fields .pg-field-title { min-height: 14px !important; line-height: 14px !important; }
    #pgModal .pg-condition-fields .pg-condition-field > input { height: 30px !important; min-height: 30px !important; padding: 4px 9px !important; }
    #pgModal .pg-heart-details { margin-top: 6px !important; padding-top: 5px !important; }
    #pgModal #pgGarminSuggestions { padding: 9px 12px !important; margin: 5px 0 7px !important; }
    #pgModal .pg-garmin-choices h4 { margin: 7px 0 2px !important; }
    #pgModal .pg-garmin-choice { padding: 2px 3px !important; min-height: 24px !important; line-height: 1.2 !important; }
    #pgModal #pgGarminSuggestions p { margin: 5px 0 !important; line-height: 1.3 !important; }
    #pgModal #pgGarminSuggestions > button { padding: 7px 11px !important; }
    /* Plan guide: rows are the actions; hide only their visual buttons. */
    #rtyg-plan-guide .guide-step { cursor: pointer; position: relative; display: grid !important;
      grid-template-columns: minmax(0,1fr) 24px !important; align-items: center !important;
      gap: 10px !important; padding: 13px 14px !important; }
    #rtyg-plan-guide .guide-step > .guide-text { min-width: 0 !important; width: auto !important; grid-column: 1 !important; }
    #rtyg-plan-guide .guide-step > button { position: absolute !important; inset: 0 !important;
      width: 100% !important; height: 100% !important; margin: 0 !important;
      opacity: 0 !important; background: transparent !important; cursor: pointer !important;
      border: 0 !important; z-index: 2 !important; }
    #rtyg-plan-guide .guide-step > .guide-status { grid-column: 2 !important;
      justify-self: center !important; width: 24px !important; margin: 0 !important;
      position: static !important; pointer-events: none !important; }
    #rtyg-plan-guide .guide-step:focus-within { outline: 2px solid #087d62; outline-offset: 2px; }
    #rtyg-plan-guide .guide-step:has(> button:disabled) { cursor: not-allowed; opacity: .65; }
    #rtyg-plan-guide .guide-step > button:disabled { cursor: not-allowed !important; }
    @media (hover:hover) { #rtyg-plan-guide .guide-step:not(:has(> button:disabled)):hover { background: #f0faf6; border-color: #83c9b5; } }
    @media (max-width: 540px) {
      #pgModal .pg-condition-fields { grid-template-columns: 1fr !important; gap: 5px !important; }
      #pgModal .pg-garmin-choice { grid-template-columns: minmax(0,1fr) auto 20px !important; gap: 7px !important; }
      #rtyg-plan-guide .guide-step { grid-template-columns: minmax(0,1fr) 24px !important; }
    }
  `;
  document.head.append(style);
})();
