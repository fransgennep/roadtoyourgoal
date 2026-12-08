(()=>{'use strict';
const cache={interval:[],tempo:[],duurloop:[]};
const client=()=>window.roadToSub40Supabase?.client;
async function refresh(){if(!client())return;for(const type of Object.keys(cache)){
 const {data,error}=await client().from('running_workouts').select('*').eq('type',type).eq('active',true).order('created_at',{ascending:true});
 if(error)console.warn('Trainingsbibliotheek:',error.message);
 cache[type]=error?[]:(data||[]);
}
window.dispatchEvent(new Event('rtyg-running-library-loaded'));
}
// The personal plan is authoritative. Library records are only alternatives or extra activities.
window.RTYGRunningSelection={cache,refresh};
window.addEventListener('load',refresh);
})();
