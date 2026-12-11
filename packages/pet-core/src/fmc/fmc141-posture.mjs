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
 if(!Number.isFinite(duration))throw new RangeError("posture duration overflow");
 function at(elapsed){
  if(!Number.isFinite(elapsed)||elapsed<0)throw new RangeError('invalid posture time');
  if(elapsed>=duration)return {clip:D,time:0,phase:'done'};
  let t=elapsed*speed;
  for(const s of segments){if(t<s.duration)return {clip:s.clip,time:s.from+(s.to-s.from)*(t/s.duration),phase:s.phase};t-=s.duration;}
  return {clip:D,time:0,phase:'done'};
 }
 return Object.freeze({id,duration,segments:Object.freeze(segments.map(Object.freeze)),at});
}
// FMC142: one authored cycle supports indefinite hold and graceful exit.
// No independently advancing timer. All boundaries use shared simulation time.
function playback(id,clips,options={}){
 const {holdCycles=1,speed=1}=options;
 const indefinite=holdCycles===null;
 const plan=createPosturePlan(id,clips,{holdCycles:indefinite?1:holdCycles,speed});
 const entry=plan.segments.filter(s=>s.phase==='enter').reduce((a,s)=>a+s.duration,0)/speed;
 const hold=plan.segments.filter(s=>s.phase==='hold').reduce((a,s)=>a+s.duration,0)/speed;
 const cycle=hold/(indefinite?1:holdCycles),originalExit=entry+hold;
 let release=indefinite?Infinity:originalExit;
 const exitDuration=plan.duration-originalExit;
 function at(t){
  if(!Number.isFinite(t)||t<0)throw new RangeError('invalid posture time');
  if(t>=release)return plan.at(originalExit+(t-release));
  if(indefinite&&t>=entry)return plan.at(entry+(t-entry)%cycle);
  return plan.at(t);
 }
 function requestExit(t){
  if(t>=release)return false;
  // Exit at the next authored anchor; never cut from the middle of a hold.
  const boundary=t<=entry?entry:entry+Math.ceil((t-entry)/cycle)*cycle;
  const next=Math.min(release,Math.max(t,boundary));
  if(next===release)return false;
  release=next;return true;
 }
 return {id,at,requestExit,end:()=>release+exitDuration,release:()=>release,indefinite};
}
// Extends the existing Motion timeline, using the same mixer and caller clock.
export function withPostureRoutes(timeline,bridge){
 let active=null,pending=null;
 const validTime=time=>{if(!Number.isFinite(time)||time<0)throw new RangeError('invalid posture time');};
 function sample(time){
  validTime(time);
  // At most one queued route. A large time step may cross both endpoints.
  while(active){
   const elapsed=time-active.start,step=active.route.at(elapsed);
   if(step.phase!=='done')return {pose:bridge.sample(step.clip,step.time,false),ownership:{...active.ownership}};
   const {ownership}=active,finish=active.start+active.route.end();
   if(pending){active={route:pending,start:finish,ownership};pending=null;continue;}
   timeline.play(D,{contact:false,ownership,loop:true},time);active=null;
  }
  return timeline.sample(time);
 }
 function playPosture(id,options,time){
  validTime(time);
  if(active||timeline.state(time).name!==D||timeline.state(time).transitioning||timeline.contact())throw new RangeError('posture route requires unprotected D Idle and no active transition');
  const route=playback(id,bridge.clips,options);
  const {ownership}=timeline.sample(time);
  if(!ownership.head||!ownership.ear||!ownership.breath)throw new RangeError('posture entry requires head, ear and breath ownership');
  active={route,start:time,ownership:{...ownership}};
 }
 function exitPosture(time){
  validTime(time);if(!active)return false;
  pending=null;return active.route.requestExit(time-active.start);
 }
 function switchPosture(id,options,time){
  validTime(time);
  if(!active){playPosture(id,options,time);return;}
  // Validate the entire new request before altering the active route.
  const next=playback(id,bridge.clips,options);
  active.route.requestExit(time-active.start);pending=next;
 }
 return {sample,playPosture,exitPosture,switchPosture,play(...args){if(active)throw new RangeError('posture route active; request exit or explicitly reset');return timeline.play(...args);},contact:()=>active!==null||timeline.contact(),reset(){active=null;pending=null;timeline.reset();},state(time){return active?{name:SOURCE,transitioning:false,posture:active.route.id,phase:active.route.at(time-active.start).phase,queuedPosture:pending?.id,indefinite:active.route.indefinite&&active.route.release()===Infinity}:timeline.state(time);}};
}
