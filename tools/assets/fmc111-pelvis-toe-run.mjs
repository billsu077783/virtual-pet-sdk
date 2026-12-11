// FMC111 bounded pelvis and toe-roll targets; diagnostic, not contact certification or runtime IK.
import {sampleBoundingRun} from './fmc110-bounding-run.mjs';
const events=[0,16,28,40,52,64,76,88,100],takeoff=[0,16,28,34,46,58,70,88,100],sides=['posX','negX'];
const vec=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
const bump=u=>u<=0||u>=1?0:Math.sin(Math.PI*u)**2;
const smooth=u=>u*u*(3-2*u);
const sub=(a,b)=>a.map((x,i)=>x-b[i]),add=(a,b)=>a.map((x,i)=>x+b[i]);
function rx(v,deg){const a=deg*Math.PI/180,c=Math.cos(a),s=Math.sin(a);return [v[0],c*v[1]-s*v[2],s*v[1]+c*v[2]];}
export function soleRollOffset({ankle,pivot,points,degrees}){
 if(!vec(ankle)||!vec(pivot)||!Array.isArray(points)||!points.length||!points.every(vec)||!Number.isFinite(degrees)||degrees<0||degrees>3)throw Error('Invalid sole roll geometry');
 if(degrees===0)return [0,0,0];
 const offset=sub(add(pivot,rx(sub(ankle,pivot),degrees)),ankle);
 let lo=Infinity,rotatedLo=Infinity;
 for(const point of points){lo=Math.min(lo,point[1]);rotatedLo=Math.min(rotatedLo,rx(sub(point,ankle),degrees)[1]+ankle[1]+offset[1]);}
 offset[1]+=lo-rotatedLo;return offset;
}
export function samplePelvisToeRun({time,restAnkles,solePoints,toePivots}){
 const base=sampleBoundingRun({time,restAnkles});
 for(const s of sides)if(!vec(toePivots?.[s])||!Array.isArray(solePoints?.[s])||!solePoints[s].length||!solePoints[s].every(vec))throw Error('Invalid sole geometry');
 const raw=time*25,f=Math.abs(raw-Math.round(raw))<1e-9?Math.round(raw):raw;
 let phase=0;while(phase<7&&f>=events[phase+1])phase++;
 const u=(f-events[phase])/(events[phase+1]-events[phase]),ramp=f<=28||f>=76?0:Math.min(1,(f-28)/5,(76-f)/5),env=smooth(ramp),lift=bump(u)*env;
 const feet={};
 for(const s of sides){
  let pitch=0,roll=0;const anchor=restAnkles[s];
  let world=[...base.feet[s].world];
  if(phase>=2&&phase<=5){
   const release=takeoff[phase+1],outgoing=sides[1-phase%2];
   if(f>release){const x=(f-release)/(events[phase+1]-release);pitch=6*bump(x)*(s===sides[phase%2]?-1:1);if(s===outgoing)roll=3*(1-smooth(x));}
   else if(s===outgoing&&base.support.includes(s)){roll=3*smooth((f-events[phase])/(release-events[phase]));}
   world=add(world,soleRollOffset({ankle:anchor,pivot:toePivots[s],points:solePoints[s],degrees:roll}));pitch+=roll;
  }
  feet[s]={world,yaw:0,pitch,roll,anchor:[...anchor]};
 }
 return {...base,feet,pelvisPitch:6*env,bodyDegrees:{...base.bodyDegrees,spinePitch:4*env+2*lift,headPitch:-7*env-lift},admitted:false};
}
