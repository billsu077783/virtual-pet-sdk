// FMC67: diagnostic world-orientation interpolation for the four-bone tail.
// Actual supported chain: pelvis_probe -> tail_base -> tail_mid -> tail_bend -> tail_tip.
// No ground solver, collision certificate, safe-angle guarantee or production admission.
export const REST_TAIL_CHAIN=Object.freeze(['tail_base','tail_mid','tail_bend','tail_tip']);
const identity=[0,0,0,1];
function unit(q){
 if(!Array.isArray(q)||q.length!==4||!q.every(Number.isFinite))throw Error('Invalid quaternion');
 const n=Math.hypot(...q);if(n<1e-12)throw Error('Zero quaternion');return q.map(v=>v/n);
}
const inv=q=>[-q[0],-q[1],-q[2],q[3]];
const mul=(a,b)=>unit([a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]]);
function slerp(a,b,t){
 a=unit(a);b=unit(b);let c=a.reduce((v,x,i)=>v+x*b[i],0);
 if(c<0){b=b.map(x=>-x);c=-c;}
 if(c>.999999)return unit(a.map((x,i)=>x+(b[i]-x)*t));
 const theta=Math.acos(Math.max(-1,Math.min(1,c))),s=Math.sin(theta);
 return unit(a.map((x,i)=>(Math.sin((1-t)*theta)*x+Math.sin(t*theta)*b[i])/s));
}
function parentWorld(pose){
 if(!pose||!pose.rotations||typeof pose.rotations!=='object')throw Error('Invalid tail endpoint');
 return mul(unit(pose.rootRotation??identity),unit(pose.rotations.pelvis_probe??identity));
}
function tailWorld(pose){
 let par=parentWorld(pose);const out={};
 for(const joint of REST_TAIL_CHAIN){par=mul(par,unit(pose.rotations[joint]??identity));out[joint]=par;}
 return out;
}
// Sample after root and pelvis have been evaluated. Phase is the raw segment
// phase; use the same smoothstep as the body path, with optional delayed tail.
export function sampleRestWorldTail({from,to,current,phase,curve='same'}){
 if(!Number.isFinite(phase)||phase<0||phase>1||!['same','late','early'].includes(curve))throw Error('Invalid tail phase or curve');
 const u=phase*phase*(3-2*phase),t=curve==='late'?u*u:curve==='early'?1-(1-u)**2:u;
 const a=tailWorld(from),b=tailWorld(to),rotations={},world={};
 let parent=parentWorld(current);
 for(const joint of REST_TAIL_CHAIN){
  const q=slerp(a[joint],b[joint],t);
  rotations[joint]=mul(inv(parent),q);world[joint]=q;parent=q;
 }
 return {rotations,world,admitted:false,scope:'diagnostic world-tail quaternion path; actual mesh grounding and collision remain separate'};
}
