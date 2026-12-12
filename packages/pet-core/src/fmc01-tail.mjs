// Exact bilateral asset diagnostic; probe angles are NOT certified safe ranges.
import {CONTRACT,resolvePose} from './fmc01-contract.mjs';
export const TAIL_ASSET=Object.freeze({sha256:'6feebf06000a13724a2827511884b00ced5bbb17a03b072fbbc30b8bfa623d5d',bytes:117606508});
export const TAIL_JOINTS=Object.freeze(['tail_base','tail_mid','tail_bend','tail_tip']);
export const TAIL_CHANNELS=Object.freeze(TAIL_JOINTS.flatMap(n=>['x','y','z'].map(a=>n+'.'+a)));
export const TAIL_MOTIONS=Object.freeze(['wag','lift','side-curl','vertical-curl','s-curve','tip-flick']);
const valid01=v=>Number.isFinite(v)&&v>=0&&v<=1;
const clamp=v=>Math.min(1,Math.max(0,v));
const smooth=v=>{v=clamp(v);return v*v*(3-2*v);};
const identity=()=>Object.fromEntries(TAIL_JOINTS.map(n=>[n,[0,0,0,1]]));
function gate(asset){if(!asset||asset.sha256!==TAIL_ASSET.sha256||asset.bytes!==TAIL_ASSET.bytes)throw Error('Unverified tail diagnostic asset');}
const finiteQuat=q=>Array.isArray(q)&&q.length===4&&q.every(Number.isFinite)&&Math.abs(Math.hypot(...q)-1)<1e-8;
function checkRotations(r){
 if(!r||Object.keys(r).length!==TAIL_JOINTS.length||TAIL_JOINTS.some(n=>!finiteQuat(r[n])))throw Error('Invalid tail rotations');
}
function slerp(a,b,t){
 if(t===0)return [...a];if(t===1)return [...b];
 let d=a.reduce((v,x,i)=>v+x*b[i],0);
 if(d<0){b=b.map(x=>-x);d=-d;}
 d=clamp(d);const h=Math.acos(d);
 const q=d>.999999?a.map((x,i)=>x*(1-t)+b[i]*t):a.map((x,i)=>(x*Math.sin((1-t)*h)+b[i]*Math.sin(t*h))/Math.sin(h));
 const norm=Math.hypot(...q);return q.map(x=>x/norm);
}
const mix=(a,b,t)=>Object.fromEntries(TAIL_JOINTS.map(n=>[n,slerp(a[n],b[n],t)]));
function multiply(a,b){
 const [x,y,z,w]=a,[i,j,k,l]=b;
 const q=[w*i+x*l+y*k-z*j,w*j-x*k+y*l+z*i,w*k+x*j-y*i+z*l,w*l-x*i-y*j-z*k];
 const norm=Math.hypot(...q);return q.map(v=>v/norm);
}
// Strict request validation: do not silently clamp excessive angles.
export function sampleTailPose({asset,angles={}}){
 gate(asset);
 if(!angles||typeof angles!=='object'||Array.isArray(angles))throw Error('Invalid tail angles');
 for(const [k,v] of Object.entries(angles)){
  const channel=CONTRACT.controls.find(c=>c.id===k);
  if(!TAIL_CHANNELS.includes(k)||!channel||!Number.isFinite(v)||v<channel.probeRange[0]||v>channel.probeRange[1])throw Error('Invalid tail probe '+k);
 }
 const controls=Object.fromEntries(TAIL_CHANNELS.map(k=>[k,angles[k]??0]));
 const pose=resolvePose(controls,'integrated',{psd:false});
 return {controls,rotations:Object.fromEntries(TAIL_JOINTS.map(n=>[n,pose.rotations[n]]))};
}
// Each isolated local axis: neutral -> positive -> neutral -> negative -> neutral.
// Raw local axes are not anatomical claims; use actual mesh validation to establish ranges.
export function sampleTailSweep({asset,channel,phase,amplitude=90}){
 gate(asset);
 if(!TAIL_CHANNELS.includes(channel)||!valid01(phase)||!Number.isFinite(amplitude)||amplitude<0||amplitude>90)throw Error('Invalid tail sweep');
 const t=phase*4,i=Math.min(3,Math.floor(t)),u=smooth(t-i),p=[0,amplitude,0,-amplitude,0];
 return sampleTailPose({asset,angles:{[channel]:p[i]+(p[i+1]-p[i])*u}});
}
// Six unadmitted, coordinated local-axis motion probes, independent of body phase.
export function sampleTailMotion({asset,id,phase,intensity=1,side='posX'}){
 gate(asset);
 if(!TAIL_MOTIONS.includes(id)||!valid01(phase)||!valid01(intensity)||!['posX','negX'].includes(side))throw Error('Invalid tail motion');
 const sign=side==='posX'?1:-1,e=phase===0||phase===1?0:Math.sin(Math.PI*phase)**2*intensity;
 const angles={};
 for(const [i,n] of TAIL_JOINTS.entries()){
  if(id==='wag')angles[n+'.y']=sign*[55,45,35,25][i]*Math.sin(4*Math.PI*phase-i*.45)*e;
  if(id==='lift')angles[n+'.x']=[55,40,25,15][i]*Math.sin(2*Math.PI*phase)*e;
  if(id==='side-curl')angles[n+'.y']=sign*[55,60,65,70][i]*e;
  if(id==='vertical-curl')angles[n+'.x']=[55,60,65,70][i]*e;
  if(id==='s-curve')angles[n+'.y']=sign*[50,-55,60,-65][i]*e;
  if(id==='tip-flick'&&i===3)angles[n+'.y']=sign*75*Math.sin(4*Math.PI*phase)*e;
 }
 return sampleTailPose({asset,angles});
}
// Replace only the four local tail joints; zero weight is exactly the input pose.
// Offset mode retains the caller's existing tail motion; composed angles need separate mesh validation.
export function composeTailPose(base,rotations,{asset,weight=1,mode='replace'}={}){
 gate(asset);checkRotations(rotations);
 if(!valid01(weight)||!['replace','offset'].includes(mode)||!base?.rotations||TAIL_JOINTS.some(n=>!finiteQuat(base.rotations[n])))throw Error('Invalid tail composition');
 if(weight===0)return base;
 const result={...base.rotations};
 for(const n of TAIL_JOINTS){
  const target=mode==='replace'?rotations[n]:multiply(base.rotations[n],rotations[n]);
  result[n]=slerp(base.rotations[n],target,weight);
 }
 return {...base,rotations:result};
}
// Independent local-offset player; interruption starts at the currently sampled offset.
// Stop fades to identity, leaving body, facial controls, and existing tail animation intact.
export function createTailPlayer({asset,transitionSeconds=.25}){
 gate(asset);
 if(!Number.isFinite(transitionSeconds)||transitionSeconds<=0)throw Error('Invalid tail transition');
 let from=identity(),to=identity(),elapsed=transitionSeconds,paused=false,active=false,stopping=false;
 const frame=()=>mix(from,to,smooth(elapsed/transitionSeconds));
 function set(angles){
  const next=sampleTailPose({asset,angles}).rotations;
  from=frame();to=next;elapsed=0;active=true;paused=false;stopping=false;
 }
 function stop(){if(!active)return;from=frame();to=identity();elapsed=0;paused=false;stopping=true;}
 function clear(){from=identity();to=identity();elapsed=transitionSeconds;paused=false;active=false;stopping=false;}
 function advance(dt){
  if(!Number.isFinite(dt)||dt<0)throw Error('Invalid tail dt');
  if(paused||!active)return;
  elapsed=Math.min(transitionSeconds,elapsed+dt);
  if(stopping&&elapsed===transitionSeconds)clear();
 }
 function apply(base){return active?composeTailPose(base,frame(),{asset,mode:'offset'}):base;}
 return {set,stop,clear,advance,frame,apply,pause:()=>{paused=true;},resume:()=>{paused=false;},state:()=>({active,paused,stopping})};
}
