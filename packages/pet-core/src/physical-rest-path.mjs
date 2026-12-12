// FMC73: diagnostic playhead interruption on a previously measured path.
// No pose blending across unrelated arcs, no contact solver. All times in seconds.
// Caller must keep the same path/asset and pass the current signed playhead rate.
// The plan brakes within the verified interval before changing direction.
const finite=Number.isFinite;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const ease=u=>u*u*(3-2*u);
export function planRestPathInterruption({start,end,position,rate,target,brakeSeconds=.35}){
 if(![start,end,position,rate,target,brakeSeconds].every(finite)||end<=start||position<start||position>end||target<start||target>end||Math.abs(rate)>1||brakeSeconds<=0||brakeSeconds>1)
  throw Error('Invalid measured rest path interruption');
 const room=rate>0?end-position:position-start;
 if(rate!==0&&room===0)throw Error('Outward rate at verified path boundary');
 const brakeDuration=rate===0?0:Math.min(brakeSeconds,2*room/Math.abs(rate));
 const stop=clamp(position+rate*brakeDuration/2,start,end);
 const distance=Math.abs(target-stop);
 const travelDuration=distance===0?0:Math.max(.25,1.5*distance);
 return Object.freeze({start,end,position,rate,target,brakeDuration,stop,travelDuration,duration:brakeDuration+travelDuration,admitted:false});
}
export function sampleRestPathInterruption(plan,time){
 if(!plan||!finite(time)||time<0||time>plan.duration)throw Error('Invalid rest interruption sample');
 if(time===0)return {position:plan.position,rate:plan.rate};
 if(time===plan.duration)return {position:plan.target,rate:0};
 if(time===plan.brakeDuration)return {position:plan.stop,rate:0};
 if(time<plan.brakeDuration){
  const u=time/plan.brakeDuration;
  return {position:plan.position+plan.rate*time*(1-u/2),rate:plan.rate*(1-u)};
 }
 const u=(time-plan.brakeDuration)/plan.travelDuration;
 return {position:plan.stop+(plan.target-plan.stop)*ease(u),rate:(plan.target-plan.stop)*6*u*(1-u)/plan.travelDuration};
}
