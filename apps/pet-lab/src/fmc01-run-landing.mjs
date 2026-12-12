// Diagnostic run-to-stand path. Fixed planted ankle, original sole-hull model, not physical contact.
import {solveLeg} from './foot-ik.ts';
import {FOOT_PROFILE,mulQ} from './motion-r2.ts';
const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),scale=(a,s)=>a.map(x=>x*s);
const norm=a=>Math.hypot(...a),inv=q=>[-q[0],-q[1],-q[2],q[3]],identity=[0,0,0,1];
const herm=(a,v,b,t,d)=>(2*t**3-3*t*t+1)*a+(t**3-2*t*t+t)*d*v+(-2*t**3+3*t*t)*b;
const vec=(a,v,b,t,d)=>a.map((x,i)=>herm(x,v[i],b[i],t,d));
const qdist=(a,b)=>Math.min(norm(sub(a,b)),norm(add(a,b)));
const smooth=t=>t*t*(3-2*t);
function fade(q,t){const a=q[3]<0?q.map(x=>-x):q,b=a.map((x,i)=>x*(1-t)+identity[i]*t);return scale(b,1/norm(b));}
function floorDelta(leg,profile,target,pitch){const low=Math.min(...profile.hull.map(([y,z])=>Math.cos(pitch)*y-Math.sin(pitch)*z)),rest=Math.min(...profile.hull.map(p=>p[0]));return target[1]-leg.ankle[1]+low-rest;}
export function sampleRunLanding(plan,t){
 t=Math.max(0,Math.min(1,t));
 const {start,velocity,legs,pivot,stance,end,duration,bump}=plan,sw=1-stance;
 const offset=vec(start.offset,velocity.offset,end,t,duration),targets=plan.endTargets.map(x=>[...x]);
 targets[stance]=[...start.targets[stance]];
 targets[sw]=vec(start.targets[sw],velocity.target,targets[sw],t,duration);
 targets[sw][1]+=bump*16*t*t*(1-t)*(1-t);
 const pitch=[0,0];pitch[sw]=herm(start.footPitch[sw],velocity.pitch,0,t,duration);
 const solutions=legs.map((l,i)=>solveLeg(l,offset,targets[i]));
 const rotations=Object.fromEntries(Object.entries(start.rotations).map(([n,q])=>[n,fade(q,smooth(t))]));
 for(let i=0;i<2;i++){const n=i===0?'posX':'negX',s=solutions[i],q=s.hipRotation,k=s.kneeRotation;rotations[n+'_hip']=q;rotations[n+'_knee']=mulQ(inv(q),k);rotations[n+'_ankle']=mulQ(inv(k),[Math.sin(pitch[i]/2),0,0,Math.cos(pitch[i]/2)]);}
 const floor=legs.map((l,i)=>floorDelta(l,FOOT_PROFILE[i],targets[i],pitch[i]));
 return {...start,offset,center:add(pivot,offset),targets,solutions,rotations,footPitch:pitch,footYaw:[0,0],lift:floor.map(x=>Math.max(0,x)),support:legs.map((_,i)=>i===stance||t===1||(t===0&&start.support[i])),airborne:false,travel:Math.hypot(offset[0],offset[2]),floor};
}
// Two-stage candidate: place the airborne foot forward, then close the trailing foot.
// Only admit nondecreasing pelvis-z paths; both stages use fixed stance-ankle targets.
function validStage(plan){
 const distance=plan.end[2]-plan.start.offset[2],tangent=plan.velocity.offset[2]*plan.duration;
 // Hermite derivative = (1-t)*(tangent*(1-3*t)+6*distance*t).
 // These endpoint inequalities guarantee monotone forward displacement analytically.
 if(distance<0||tangent<0||tangent>3*distance)return false;
 const a=sampleRunLanding(plan,0);
 if(Object.keys(plan.start.rotations).some(n=>qdist(plan.start.rotations[n],a.rotations[n])>1e-6))return false;
 let last=plan.start.offset[2];
 for(let i=0;i<=64;i++){
  const x=sampleRunLanding(plan,i/64);
  if(x.solutions.some(q=>q.clamped||q.error>1e-7)||x.floor.some(y=>y< -1e-7)||x.offset[2]<last-1e-10)return false;
  last=x.offset[2];
 }
 return true;
}
export function sampleRunStop(plan,t){
 const sec=Math.min(plan.duration,Math.max(0,t*plan.duration));
 return sec<=plan.first.duration?sampleRunLanding(plan.first,sec/plan.first.duration):sampleRunLanding(plan.second,(sec-plan.first.duration)/plan.second.duration);
}
export function planRunLanding(solve,geometry,config,phase){
 if(config.mode!=='run'||!Number.isFinite(phase)||phase<0||phase>=1)return null;
 const {legs,pivot}=geometry,base=solve('run',phase,config.style),d=base.duration,h=1e-4,step=1/120/d;
 for(let j=0;j<=45;j++){
  const entry=phase+j*step;if(entry<=h||entry>=1-h)continue;
  const s=solve('run',entry,config.style),lo=solve('run',entry-h,config.style),hi=solve('run',entry+h,config.style),den=2*h*d;
  if(s.airborne||s.support.filter(Boolean).length!==1||Math.abs(s.yaw)>1e-9)continue;
  const stance=s.support[0]?0:1,sw=1-stance;
  if(Math.abs(s.footPitch[stance])>1e-7||s.lift[stance]>1e-7||s.lift[sw]<.015||norm(sub(hi.targets[stance],lo.targets[stance]))>1e-8)continue;
  const anchor=sub(s.targets[stance],legs[stance].ankle);
  if(Math.abs(anchor[1])>1e-7)continue;
  const velocity={offset:scale(sub(hi.offset,lo.offset),1/den),target:scale(sub(hi.targets[sw],lo.targets[sw]),1/den),pitch:(hi.footPitch[sw]-lo.footPitch[sw])/den};
  if(velocity.offset[2]<0)continue;
  const wait=(entry-phase)*d;
  for(const duration of [.28,.36,.44])for(const lead of [.10,.14,.18,.22,.26])for(const bump of [.025,.05]){
   const end=[0,-.025,anchor[2]+lead*.5],final=[0,0,anchor[2]+lead],closeDuration=.32;
   if(wait+duration+closeDuration>=(1-phase)*d-1e-8||end[2]<s.offset[2])continue;
   const endTargets=legs.map(l=>add(l.ankle,final));endTargets[stance]=[...s.targets[stance]];
   const first={start:s,velocity,legs,pivot,stance,end,endTargets,duration,bump};
   if(!validStage(first))continue;
   const mid=sampleRunLanding(first,1),second={start:mid,velocity:{offset:[0,0,0],target:[0,0,0],pitch:0},legs,pivot,stance:sw,end:final,endTargets:legs.map(l=>add(l.ankle,final)),duration:closeDuration,bump:.055};
   if(!validStage(second))continue;
   return {first,second,entry,wait,duration:duration+closeDuration,seconds:wait+duration+closeDuration};
  }
 }
 return null;
}
