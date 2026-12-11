// Experimental renderer-independent FMC runtime. Exact FMC128 only.
import {dynamicExpression,EXPRESSIONS} from "./fmc130-dynamic.mjs";
import {physiologyAtTime} from "./fmc131-physiology.mjs";
import {FMC128_SHA256} from "./fmc128-mouth-targets.mjs";
export {FMC128_SHA256,EXPRESSIONS};
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const ease=x=>x*x*(3-2*x);
const unit=x=>{if(!Number.isFinite(x)||x<0||x>1)throw new RangeError("expected finite [0,1]");return x;};
const positive=x=>{if(!Number.isFinite(x)||x<=0)throw new RangeError("expected positive duration");return x;};
const mix=(a,b,t)=>a+(b-a)*t;
const arrayMix=(a,b,t)=>a.map((x,i)=>mix(x,b[i],t));
const closed=r=>r.body[46]+r.body[47]>0;
const round=r=>r.body[48]>0;
const compatible=(a,b)=>[46,47,48].every(i=>(a.body[i]>0)===(b.body[i]>0))
 && (!(closed(a)||closed(b))||Math.max(a.jawDegrees,b.jawDegrees)<=3)
 && (!(round(a)||round(b))||Math.max(a.jawDegrees,b.jawDegrees)<=14);
function interpolate(a,b,t){
 const r=structuredClone(a);
 for(const i of Object.keys(r.body))r.body[i]=mix(a.body[i],b.body[i],t);
 for(const k of ["lidPos","lidNeg"])r[k]=arrayMix(a[k],b[k],t);
 for(const k of ["head","neck","gaze"])r.motion[k]=arrayMix(a.motion[k],b.motion[k],t);
 r.motion.ear=mix(a.motion.ear,b.motion.ear,t);
 r.jawDegrees=mix(a.jawDegrees,b.jawDegrees,t);
 r.body[0]=clamp(r.jawDegrees/5);r.body[1]=clamp((r.jawDegrees-5)/5);
 r.lowerToothL.weight=clamp((r.jawDegrees-10.5)/7.5);
 for(const k of ["roundToothL","roundToothR"])r[k].weight=r.body[48];
 return r;
}
export function createFmcController({seed=12345,autoBlink=true,emotionPeriod=2.4,breathPeriod=3.8}={}){
 positive(emotionPeriod);positive(breathPeriod);
 if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw new RangeError("uint32 seed required");
 let rng=seed>>>0,time=0,paused=false,emotion="neutral",strength=1,change=null,blinkStart=null,yawnStart=null;
 const gap=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return 2.8+2.4*rng/4294967296;};
 let nextBlink=gap();
 const phase=()=>time%emotionPeriod/emotionPeriod;
 const raw=()=>{
   const b=dynamicExpression(emotion,strength,phase());
   if(!change)return b;
   const t=clamp((time-change.start)/change.duration);
   if(t===1){change=null;return b;}
   const a=change.from;
   if(compatible(a,b))return interpolate(a,b,ease(t));
   const n=dynamicExpression("neutral",0,phase());
   return t<=.5?interpolate(a,n,ease(t*2)):interpolate(n,b,ease(t*2-1));
 };
 function setEmotion(name,intensity=1,duration=.25){
   if(!EXPRESSIONS.includes(name))throw new RangeError("unknown emotion");
   unit(intensity);positive(duration);
   if(yawnStart!==null&&time-yawnStart<2.4)return false;
   change={from:raw(),start:time,duration};emotion=name;strength=intensity;return true;
 }
 function requestYawn(){
   const r=raw();
   if(change||emotion==="sleep"||round(r)||yawnStart!==null)return false;
   yawnStart=time;return true;
 }
 function sample(ownership){
   if(!ownership||typeof ownership!=="object"||typeof ownership.contact!=="boolean")throw new TypeError("explicit contact ownership required");
   const o={contact:ownership.contact,face:!!ownership.face,head:!!ownership.head,gaze:!!ownership.gaze,ear:!!ownership.ear,breath:!!ownership.breath};
   const r=raw();
   const suppressed=[];
   if(yawnStart!==null&&(o.face||o.contact||round(r))){yawnStart=null;suppressed.push("yawn cancelled by ownership");}
   const blink=emotion==="sleep"||o.face?null:blinkStart;
   const result=physiologyAtTime(r,{seconds:time,blinkStart:blink,yawnStart,breathPeriod,protectHead:o.contact,breathOwned:o.breath});
   if(o.contact||o.head){result.motion.head=[0,0,0];result.motion.neck=[0,0,0];}
   if(o.contact||o.ear)result.motion.ear=0;
   if(o.gaze)result.motion.gaze=[0,0];
   if(o.face)suppressed.push("face owned by body animation");
   if(o.contact)suppressed.push("contact protects head ears and breath");
   if(o.head)suppressed.push("head owned by body animation");
   if(o.gaze)suppressed.push("gaze owned by body animation");
   if(o.ear)suppressed.push("ears owned by body animation");
   if(o.breath)suppressed.push("breath owned by body animation");
   return {time,emotion,strength,paused,transitioning:!!change,ownership:o,suppressed,control:result};
 }
 function advance(dt,ownership){
   if(!Number.isFinite(dt)||dt<0||dt>60)throw new RangeError("dt in seconds must be in [0,60]");
   // Validate before state mutation.
   if(!ownership||typeof ownership.contact!=="boolean")throw new TypeError("explicit contact ownership required");
   if(!paused)time+=dt;
   if(autoBlink)while(nextBlink<=time){blinkStart=nextBlink;nextBlink+=gap();}
   if(blinkStart!==null&&time-blinkStart>=.24)blinkStart=null;
   if(yawnStart!==null&&time-yawnStart>=2.4)yawnStart=null;
   return sample(ownership);
 }
 return {setEmotion,requestYawn,advance,sample,pause(){paused=true;},resume(){paused=false;},reset(){rng=seed>>>0;time=0;paused=false;emotion="neutral";strength=1;change=null;blinkStart=null;yawnStart=null;nextBlink=gap();}};
}
