// FMC71: engine-neutral, opt-in activation policy for future physics adapters.
// Pure selection only: no integration, collision detection, mesh mutation,
// simulated force, production admission or asset-specific morph indices.
export const PHYSICAL_CAPABILITIES=Object.freeze({
 contactCompression:Object.freeze({trigger:'contactLoad',kind:'continuous'}),
 impactAbsorption:Object.freeze({trigger:'impactStrength',kind:'event'}),
 inertialFollow:Object.freeze({trigger:'motionChange',kind:'continuous'}),
 touchDeformation:Object.freeze({trigger:'touchLoad',kind:'continuous'})
});
const keys=Object.freeze(Object.keys(PHYSICAL_CAPABILITIES));
const isObject=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const normalized=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=1;
function validateMap(map,label,allowed,check){
 if(!isObject(map)||Object.keys(map).some(k=>!allowed.includes(k)||!check(map[k])))throw Error('Invalid '+label);
}
// Request is a per-action maximum, not a force or an automatic trigger.
// Signals are normalized by a validated contact/motion/input provider.
// Impact is a one-shot event: the caller must not replay a consumed event.
// Ownership is resolved before this policy; absent permission fails closed.
// Disabled or no-longer-triggered targets are zero; the solver owns gradual
// release of any earlier state. Do not abruptly zero existing morph weights.
export function resolvePhysicalTargets({enabled=false,requests={},supported={},permitted={},signals={}}={}){
 if(typeof enabled!=='boolean')throw Error('Invalid physics enabled flag');
 validateMap(requests,'physical requests',keys,normalized);
 validateMap(supported,'asset support',keys,x=>typeof x==='boolean');
 validateMap(permitted,'channel permission',keys,x=>typeof x==='boolean');
 validateMap(signals,'physical signals',keys.map(k=>PHYSICAL_CAPABILITIES[k].trigger),normalized);
 const targets={},reasons={};
 for(const key of keys){
  const request=requests[key]??0,signal=signals[PHYSICAL_CAPABILITIES[key].trigger]??0;
  let reason='active';
  if(!enabled)reason='disabled';
  else if(request===0)reason='not-requested';
  else if(supported[key]!==true)reason='unsupported';
  else if(permitted[key]!==true)reason='ownership-unavailable';
  else if(signal===0)reason='no-trigger';
  targets[key]=reason==='active'?request*signal:0;reasons[key]=reason;
 }
 return {targets,reasons,admitted:false,scope:'activation targets only; integration, residual release, collisions and rendering belong to validated adapters'};
}
