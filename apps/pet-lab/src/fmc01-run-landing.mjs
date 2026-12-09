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
 const offset=vec(start.offset,velocity.offset,end,t,duration),targets=legs.map(l=>add(l.ankle,end));
 targets[stance]=[...start.targets[stance]];
 targets[sw]=vec(start.targets[sw],velocity.target,targets[sw],t,duration);
 targets[sw][1]+=bump*16*t*t*(1-t)*(1-t);
 const pitch=[0,0];pitch[sw]=herm(start.footPitch[sw],velocity.pitch,0,t,duration);
 const solutions=legs.map((l,i)=>solveLeg(l,offset,targets[i]));
 const rotations=Object.fromEntries(Object.entries(start.rotations).map(([n,q])=>[n,fade(q,smooth(t))]));
 for(let i=0;i<2;i++){const n=i===0?'posX':'negX',s=solutions[i],q=s.hipRotation,k=s.kneeRotation;rotations[n+'_hip']=q;rotations[n+'_knee']=mulQ(inv(q),k);rotations[n+'_ankle']=mulQ(inv(k),[Math.sin(pitch[i]/2),0,0,Math.cos(pitch[i]/2)]);}
 const floor=legs.map((l,i)=>floorDelta(l,FOOT_PROFILE[i],targets[i],pitch[i]));
 return {...start,offset,center:add(pivot,offset),targets,solutions,rotations,footPitch:pitch,footYaw:[0,0],lift:floor.map(x=>Math.max(0,x)),support:legs.map((_,i)=>i===stance||t===1),airborne:false,travel:Math.hypot(offset[0],offset[2]),floor};
}
export function planRunLanding(solve,geometry,config,phase){
 if(config.mode!=='run'||!Number.isFinite(phase)||phase<0||phase>=1)return null;
 const {legs,pivot}=geometry,base=solve('run',phase,config.style),d=base.duration;
 const h=1e-4,step=1/120/d;
 for(let j=0;j<=60;j++){
  const entry=phase+j*step;if(entry<=h||entry>=1-h)continue;
  const s=solve('run',entry,config.style),lo=solve('run',entry-h,config.style),hi=solve('run',entry+h,config.style),den=2*h*d;
  if(s.airborne||s.support.filter(Boolean).length!==1||Math.abs(s.yaw)>1e-9)continue;
  const stance=s.support[0]?0:1,sw=1-stance;
  if(Math.abs(s.footPitch[stance])>1e-7||s.lift[stance]>1e-7||s.lift[sw]<.015||norm(sub(hi.targets[stance],lo.targets[stance]))>1e-8)continue;
  const end=sub(s.targets[stance],legs[stance].ankle);
  if(Math.abs(end[1])>1e-7||end[2]<s.offset[2]-.025)continue;
  const velocity={offset:scale(sub(hi.offset,lo.offset),1/den),target:scale(sub(hi.targets[sw],lo.targets[sw]),1/den),pitch:(hi.footPitch[sw]-lo.footPitch[sw])/den};
  for(const duration of [.32,.40,.48,.56])for(const bump of [.02,.04,.06]){
   const wait=(entry-phase)*d;if(wait+duration>=(1-phase)*d-1e-8)continue;
   const plan={start:s,velocity,legs,pivot,stance,end,duration,bump,entry,wait,seconds:wait+duration};
   const a=sampleRunLanding(plan,0);
   if(Object.keys(s.rotations).some(n=>qdist(s.rotations[n],a.rotations[n])>1e-6))continue;
   let valid=true;
   for(let i=0;i<=64;i++){
    const x=sampleRunLanding(plan,i/64);
    if(x.solutions.some(q=>q.clamped||q.error>1e-7)||x.floor.some(y=>y< -1e-7)||x.offset[2]<s.offset[2]-.03||x.offset[2]>end[2]+.04){valid=false;break;}
   }
   if(valid)return plan;
  }
 }
 return null;
}
