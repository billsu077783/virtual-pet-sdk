// Motion route over existing clips. No additional baked animation or clock.
const SOURCE='FMC70_regional_contact';
const D='FMC119_Idle_D', EXIT='FMC119_Exit_Idle_D', ENTER='FMC119_Enter_Idle_D';
const profiles=Object.freeze({sit:[0,3,3],supine:[0,4.5,6.5],sideLie:[0,8,10],prone:[15,13.5,11.5]});
export const POSTURES=Object.freeze(Object.keys(profiles));
export function createPosturePlan(id,clips,{holdCycles=1,speed=1}={}){
 if(!Object.hasOwn(profiles,id)||!Number.isInteger(holdCycles)||holdCycles<1||holdCycles>30||!Number.isFinite(speed)||speed<=0||speed>2)throw new RangeError('invalid posture request');
 const map=new Map(clips.map(c=>[c.name,c.duration]));
 if([D,EXIT,ENTER,SOURCE].some(n=>!Number.isFinite(map.get(n)))||Math.abs(map.get(SOURCE)-15)>1e-6||Math.abs(map.get(EXIT)-.4)>1e-6||Math.abs(map.get(ENTER)-.4)>1e-6)throw new RangeError('posture source missing or duration mismatch');
 const [start,anchor,holdEnd]=profiles[id],segments=[];
 const add=(clip,from,to,duration,phase)=>segments.push({clip,from,to,duration,phase});
 add(EXIT,0,map.get(EXIT),map.get(EXIT),'enter');
 add(SOURCE,start,anchor,Math.abs(anchor-start),'enter');
 for(let i=0;i<holdCycles;i++){
  // Ping-pong the authored hold to return exactly to its entry endpoint.
  // Sitting has a single authored endpoint; no invented breathing motion.
  if(anchor===holdEnd)add(SOURCE,anchor,anchor,2,'hold');
  else {add(SOURCE,anchor,holdEnd,Math.abs(holdEnd-anchor),'hold');add(SOURCE,holdEnd,anchor,Math.abs(holdEnd-anchor),'hold');}
 }
 add(SOURCE,anchor,start,Math.abs(anchor-start),'exit');
 add(ENTER,0,map.get(ENTER),map.get(ENTER),'exit');
 const duration=segments.reduce((s,x)=>s+x.duration,0)/speed;
 function at(elapsed){
  if(!Number.isFinite(elapsed)||elapsed<0)throw new RangeError('invalid posture time');
  if(elapsed>=duration)return {clip:D,time:0,phase:'done'};
  let t=elapsed*speed;
  for(const s of segments){if(t<s.duration)return {clip:s.clip,time:s.from+(s.to-s.from)*(t/s.duration),phase:s.phase};t-=s.duration;}
  return {clip:D,time:0,phase:'done'};
 }
 return Object.freeze({id,duration,segments:Object.freeze(segments.map(Object.freeze)),at});
}
// Extends the existing Motion timeline with a route, using its caller's time.
// No extra mixer or independently advancing state.
export function withPostureRoutes(timeline,bridge){
 let active=null;
 function sample(time){
  if(!active)return timeline.sample(time);
  const step=active.plan.at(time-active.start);
  if(step.phase==='done'){
   const {ownership}=active;
   timeline.play(D,{contact:false,ownership,loop:true},time);
   active=null;return timeline.sample(time);
  }
  return {pose:bridge.sample(step.clip,step.time,false),ownership:{...active.ownership}};
 }
 function playPosture(id,options,time){
  if(!Number.isFinite(time)||time<0)throw new RangeError('invalid posture time');
  if(active||timeline.state(time).name!==D||timeline.state(time).transitioning||timeline.contact())throw new RangeError('posture route requires unprotected D Idle and no active transition');
  const plan=createPosturePlan(id,bridge.clips,options);
  const {ownership}=timeline.sample(time);
  if(!ownership.head||!ownership.ear||!ownership.breath)throw new RangeError('posture entry requires head, ear and breath ownership');
  active={plan,start:time,ownership:{...ownership}};
 }
 return {sample,playPosture,play(...args){if(active)throw new RangeError('posture route active; finish or explicitly reset');return timeline.play(...args);},contact:()=>active!==null||timeline.contact(),reset(){active=null;timeline.reset();},state(time){return active?{name:SOURCE,transitioning:false,posture:active.plan.id,phase:active.plan.at(time-active.start).phase}:timeline.state(time);}};
}
