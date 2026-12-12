// Bench-only finite motion segments. No arbitrary mid-stride retarget or physics.
import {BODY_JOINTS,BODY_MODES,BODY_STYLES} from './fmc01-body-layer.mjs';
import {planBodyBrake,brakePhase,RESUME_SECONDS} from './fmc01-body-brake.mjs';
import {planRunLanding,sampleRunStop} from './fmc01-run-landing.mjs';
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]);
const ry=(p,a)=>[p[0]*Math.cos(a)+p[2]*Math.sin(a),p[1],-p[0]*Math.sin(a)+p[2]*Math.cos(a)];
const mul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
const yq=a=>[0,Math.sin(a/2),0,Math.cos(a/2)];
const qdist=(a,b)=>Math.min(Math.hypot(...sub(a,b)),Math.hypot(...add(a,b)));
export const SEAM_TOLERANCE=1e-6;
function validate(c){if(!BODY_MODES.includes(c.mode)||!BODY_STYLES.includes(c.style))throw Error('Invalid body config');return {...c};}
export function placeBodySegment(sample,pivot,origin,yaw){
 return {...sample,offset:add(origin,ry(sample.offset,yaw)),yaw:yaw+sample.yaw,
 center:add(add(pivot,origin),ry(sub(sample.center,pivot),yaw)),footYaw:sample.footYaw.map(v=>v+yaw),
 targets:sample.targets.map(t=>add(add(pivot,origin),ry(sub(t,pivot),yaw))),
 rotations:{...sample.rotations,pelvis_probe:mul(yq(yaw),sample.rotations.pelvis_probe)}};
}
export function bodySeam(a,b){
 const error=Math.max(Math.hypot(...sub(a.offset,b.offset)),...a.targets.map((p,i)=>Math.hypot(...sub(p,b.targets[i]))),...BODY_JOINTS.map(n=>qdist(a.rotations[n],b.rotations[n])));
 return {ok:!a.airborne&&!b.airborne&&a.support.every(Boolean)&&b.support.every(Boolean)&&Number.isFinite(error)&&error<=SEAM_TOLERANCE,error};
}
export function createBodyPlayer(solve,pivot,geometry){
 let config=null,queued=null,phase=0,playing=false,origin=[0,0,0],yaw=0,blocked=null,stopping=false,brake=null,heldEarly=false,ramp=null,landing=null,landingEnabled=false;
 function sample(){if(!config)return undefined;const local=landing&&landing.elapsed>=landing.plan.wait?sampleRunStop(landing.plan,(landing.elapsed-landing.plan.wait)/landing.plan.duration):solve(config.mode,phase,config.style);return placeBodySegment(local,pivot,origin,yaw);}
 function enableLanding(enabled){landingEnabled=!!geometry&&!!enabled;}
 function state(){return {active:!!config,config:config?{...config}:null,queued:queued?{...queued}:null,phase,playing,blocked,stopping,braking:!!brake,heldEarly,brakeTarget:brake?.target??null,landingEnabled,landingActive:!!landing&&phase<1,landed:!!landing&&phase===1};}
 function clear(){config=null;queued=null;phase=0;playing=false;origin=[0,0,0];yaw=0;blocked=null;stopping=false;brake=null;heldEarly=false;ramp=null;landing=null;}
 function begin(next){config=validate(next);phase=0;playing=true;blocked=null;stopping=false;brake=null;heldEarly=false;ramp=null;landing=null;}
 function chain(next){
  const a=sample(),local=solve(next.mode,0,next.style);
  // Solve the new anchor against its own phase-zero pose, not an assumed zero offset.
  const nextYaw=a.yaw-local.yaw,nextOrigin=sub(a.offset,ry(local.offset,nextYaw));
  const b=placeBodySegment(local,pivot,nextOrigin,nextYaw),gate=bodySeam(a,b);
  if(!gate.ok){blocked=gate.error;playing=false;queued=null;return false;}
  origin=nextOrigin;yaw=nextYaw;queued=null;begin(next);return true;
 }
 function request(next){next=validate(next);if(!config){begin(next);return;}
  blocked=null;
  if(brake||(landing&&phase<1)){queued=next;return;} // finish existing deceleration; resume explicitly from held stance
  stopping=false;
  if(phase===1){chain(next);return;}
  queued=next;
 }
 function stop(){if(!config)return;queued=null;blocked=null;if(brake||(landing&&phase<1))return;if(heldEarly||phase===1){playing=false;stopping=false;return;}
  const speed=ramp?Math.min(1,ramp.elapsed/RESUME_SECONDS):1;
  // A paused pose is not treated as a moving one. Retain the normal endpoint fallback.
  if(landingEnabled&&playing&&!ramp){const plan=planRunLanding(solve,geometry,config,phase);if(plan){landing={plan,elapsed:0,start:phase};stopping=true;return;}}
  brake=playing?planBodyBrake(solve,config,phase,speed):null;ramp=null;stopping=true;playing=true;
 }
 function pause(){playing=false;}
 function resume(){if(config&&phase<1){if(heldEarly){heldEarly=false;ramp={elapsed:0};}playing=true;}}
 function seek(next,p){if(!Number.isFinite(p)||p<0||p>1)throw Error('Invalid phase');config=validate(next);phase=p;queued=null;playing=false;stopping=false;blocked=null;brake=null;heldEarly=false;ramp=null;landing=null;}
 function advance(dt){
  if(!Number.isFinite(dt)||dt<0)throw Error('Invalid delta');
  if(playing&&landing&&phase<1){const remain=landing.plan.seconds-landing.elapsed,used=Math.min(dt,remain);landing.elapsed+=used;dt-=used;
   phase=landing.elapsed<landing.plan.wait?Math.min(landing.plan.entry,landing.start+landing.elapsed/solve(config.mode,landing.start,config.style).duration):landing.plan.entry;
   if(used>=remain){landing.elapsed=landing.plan.seconds;phase=1;playing=false;stopping=false;if(queued){if(!chain(queued))return;}else return;}else return;
  }
  if(playing&&brake){brake.elapsed=Math.min(brake.seconds,brake.elapsed+dt);phase=brakePhase(brake,brake.elapsed);
   if(brake.elapsed>=brake.seconds){brake=null;heldEarly=true;playing=false;stopping=false;}return;}
  if(playing&&ramp){const old=ramp.elapsed,used=Math.min(dt,RESUME_SECONDS-old),next=old+used;
   // Integral of a linear speed ramp; independent of frame subdivision.
   dt=dt-used+(next*next-old*old)/(2*RESUME_SECONDS);ramp.elapsed=next;if(next>=RESUME_SECONDS)ramp=null;}
  while(playing&&config){
   const duration=solve(config.mode,phase,config.style).duration;
   if(!(duration>0&&Number.isFinite(duration)))throw Error('Invalid segment duration');
   const remaining=(1-phase)*duration,step=Math.min(dt,remaining);
   phase=step>=remaining?1:phase+step/duration;dt-=step;
   if(phase<1)return;
   if(stopping||!queued){playing=false;stopping=false;return;}
   if(!chain(queued)||dt<=0)return;
  }
 }
 return {state,sample,clear,request,stop,pause,resume,seek,advance,enableLanding};
}
