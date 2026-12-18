(()=>{'use strict';
const cache={interval:[],tempo:[],duurloop:[]};
const client=()=>window.roadToSub40Supabase?.client;
async function refresh(){for(const type of Object.keys(cache))cache[type]=(window.RTYGRunningLibrary?.get?.(type)||[]).map(x=>({...x}));window.dispatchEvent(new Event('rtyg-running-selection-ready'))}
// The personal plan is authoritative. Library records are only alternatives or extra activities.
window.RTYGRunningSelection={cache,refresh};
window.addEventListener('load',refresh);window.addEventListener('rtyg-running-library-loaded',refresh);window.addEventListener('rtyg:sync-ready',refresh);
})();
