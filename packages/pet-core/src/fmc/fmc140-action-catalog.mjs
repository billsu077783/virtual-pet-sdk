// Semantic names resolve to existing diagnostic clips; not a new playback layer.
// Do not silently substitute historical run for the frozen FMC114 candidate.
const full=Object.freeze({face:true,head:true,gaze:true,ear:true,breath:true});
const definitions=Object.freeze({
 idle:{clip:'FMC119_Idle_D',loop:true,contact:false},
 walk:{clip:'R2 walk',loop:true,contact:false},
 legacyRun:{clip:'R2 run',loop:true,contact:false},
 run:{clip:null,reason:'FMC114 frozen candidate not integrated'},
 jump:{clip:'R3 jump',loop:false,contact:false},
 jumpForward:{clip:'R3 jump-forward',loop:false,contact:false},
 hop:{clip:'R3 hop',loop:false,contact:false},
 walkJump:{clip:'R3 walk-jump',loop:false,contact:false},
 legacyRunJump:{clip:'R3 run-jump',loop:false,contact:false},
 wave:{clip:'R26H Idle to wave',loop:false,contact:false},
 raise:{clip:'R26H Idle to raise',loop:false,contact:false},
 hold:{clip:'R26H Idle to hold',loop:false,contact:false},
 grasp:{clip:'R26H grasp gesture',loop:false,contact:false},
 paw:{clip:'R26H paw gesture',loop:false,contact:false},
 chop:{clip:'R26H chop gesture',loop:false,contact:false},
 strike:{clip:'R26H strike gesture',loop:false,contact:false},
 contactSequence:{clip:'FMC70_regional_contact',loop:false,contact:true},
 sit:{clip:null,reason:'standalone supported sit not integrated'},
 supine:{clip:null,reason:'independent entry/hold/exit not integrated'},
 sideLie:{clip:null,reason:'independent entry/hold/exit not integrated'},
 prone:{clip:null,reason:'independent entry/hold/exit not integrated'}
});
export function createFmcActionCatalog(clips){
 if(!Array.isArray(clips)||clips.some(x=>typeof x!=='string'||!x)||new Set(clips).size!==clips.length)throw new TypeError('unique clip names required');
 const names=new Set(clips);
 const actions=Object.freeze(Object.entries(definitions).map(([id,d])=>Object.freeze({id,clip:d.clip,available:d.clip!==null&&names.has(d.clip),reason:d.clip===null?d.reason:!names.has(d.clip)?'clip missing':null})));
 function resolve(id){
  if(!Object.hasOwn(definitions,id))throw new RangeError('unknown action');
  const d=definitions[id],a=actions.find(x=>x.id===id);
  if(!a.available)throw new RangeError(a.reason);
  // Preserve authored channels by default; overlay is an explicit host decision.
  return {name:d.clip,options:{loop:d.loop,contact:d.contact,ownership:{...full},speed:1,transition:0}};
 }
 return Object.freeze({actions,resolve});
}
