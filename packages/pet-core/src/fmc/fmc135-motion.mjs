// FMC135: Motion owns base-pose transitions, not expression or physics.
import {resolveFmcOwnership} from "./fmc133-physics-policy.mjs";
export const CROSSFADE_CLIPS=Object.freeze(["FMC119_Idle_D","R26H Idle hold","R26H Idle to wave","R2 walk"]);
const ease=t=>t*t*(3-2*t);
function slerp(a,b,t){
 const na=Math.hypot(...a),nb=Math.hypot(...b);
 if(!(na>1e-8&&nb>1e-8))throw new RangeError("invalid quaternion");
 a=a.map(v=>v/na);b=b.map(v=>v/nb);
 let dot=a.reduce((s,x,i)=>s+x*b[i],0);
 if(dot<0){dot=-dot;b=b.map(v=>-v);}
 const mix=dot>.9995?a.map((x,i)=>x+(b[i]-x)*t):(()=>{
  const angle=Math.acos(Math.min(1,dot)),s=Math.sin(angle);
  return a.map((x,i)=>(Math.sin((1-t)*angle)*x+Math.sin(t*angle)*b[i])/s);
 })();
 const n=Math.hypot(...mix);return mix.map(x=>x/n);
}
export function blendMotionPose(a,b,t){
 if(!Number.isFinite(t)||t<0||t>1)throw new RangeError("invalid blend weight");
 if(t===0)return structuredClone(a);
 if(t===1)return structuredClone(b);
 const out={...b};
 for(const k of ["bones","morphs","translations","scales"]){
  const x=a[k],y=b[k];
  if(!x||!y||Object.keys(x).length!==Object.keys(y).length)throw new Error("pose layout mismatch "+k);
  out[k]={};
  for(const [name,v] of Object.entries(y)){
   const u=x[name];
   if(!u||u.length!==v.length||!Array.from(u).every(Number.isFinite)||!Array.from(v).every(Number.isFinite))throw new Error("pose channel mismatch "+name);
   out[k][name]=k==="bones"?slerp(Array.from(u),Array.from(v),t):Array.from(u,(n,i)=>n+(v[i]-n)*t);
  }
 }
 return out;
}
const defaultMotion=()=>({name:"FMC119_Idle_D",loop:true,speed:1,start:0,ownership:{face:true,head:true,gaze:true,ear:true,breath:true},contact:false});
export function createMotionTimeline(bridge){
 const catalog=new Set(bridge.clips.map(c=>c.name));
 let current=defaultMotion(),change=null;
 const poseAt=time=>bridge.sample(current.name,Math.max(0,time-current.start)*current.speed,current.loop);
 function sample(time){
  if(!Number.isFinite(time)||time<0)throw new RangeError("invalid motion time");
  const target=poseAt(time);
  if(!change)return {pose:target,ownership:{...current.ownership}};
  const t=Math.max(0,Math.min(1,(time-change.start)/change.duration));
  if(t===1){change=null;return {pose:target,ownership:{...current.ownership}};}
  return {pose:blendMotionPose(change.from,target,ease(t)),ownership:{...current.ownership}};
 }
 function play(name,options,time){
  const {loop=true,speed=1,ownership=defaultMotion().ownership,contact,transition=0}=options??{};
  if(!catalog.has(name)||typeof loop!=="boolean"||!Number.isFinite(speed)||speed<=0||speed>4||!Number.isFinite(time)||time<0||!Number.isFinite(transition)||transition<0||transition>2)throw new RangeError("invalid motion");
  const next=resolveFmcOwnership(ownership,{contact}),old=resolveFmcOwnership(current.ownership,{contact:current.contact});
  if(transition>0&&(!CROSSFADE_CLIPS.includes(current.name)||!CROSSFADE_CLIPS.includes(name)||contact||current.contact||Object.keys(next).some(k=>next[k]!==old[k])))throw new RangeError("crossfade not admitted for this clip/contact/ownership combination; use explicit cut or authored transition");
  const from=transition>0?sample(time).pose:null;
  current={name,loop,speed,start:time,ownership:{...ownership},contact};
  change=from?{from,start:time,duration:transition}:null;
 }
 return {sample,play,contact:()=>current.contact,reset(){current=defaultMotion();change=null;},state(time){return {name:current.name,transitioning:!!change&&time<change.start+change.duration};}};
}
