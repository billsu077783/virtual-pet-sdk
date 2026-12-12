// FMC131 diagnostic physiology and compatible expression transitions. Not a production binding.
import {dynamicExpression,transition,EXPRESSIONS} from "./fmc130-dynamic.mjs";
const unit=x=>{if(!Number.isFinite(x)||x<0||x>1)throw new RangeError("expected [0,1]");return x;};
const ease=x=>x*x*(3-2*x);
const mix=(a,b,t)=>a+(b-a)*t;
const lerp=(a,b,t)=>a.map((x,i)=>mix(x,b[i],t));
const shape=r=>[46,47,48].map(i=>r.body[i]);
const maxClosed=r=>r.body[46]+r.body[47]>0;
function compatible(a,b){
 const x=shape(a),y=shape(b);
 return x.every((v,i)=>v===0||y[i]>0)&&y.every((v,i)=>v===0||x[i]>0)
  && (!maxClosed(a)||Math.max(a.jawDegrees,b.jawDegrees)<=3)
  && (!(x[2]||y[2])||Math.max(a.jawDegrees,b.jawDegrees)<=14);
}
function jaw(r,a){
 r.jawDegrees=a;r.body[0]=Math.min(1,a/5);r.body[1]=Math.min(1,Math.max(0,(a-5)/5));
 r.lowerToothL.weight=Math.max(0,(a-10.5)/7.5);
 return r;
}
export function blendEmotion(from,to,progress,phase,protectHead=false){
 const t=unit(progress),u=ease(t),a=dynamicExpression(from,1,phase,protectHead),b=dynamicExpression(to,1,phase,protectHead);
 if(t===0||from===to)return {r:a,mode:"direct"};
 if(t===1)return {r:b,mode:"direct"};
 if(!compatible(a,b))return {r:transition(from,to,t,phase,protectHead),mode:"neutralBridge"};
 const r=structuredClone(a);
 for(const i of Object.keys(r.body))r.body[i]=mix(a.body[i],b.body[i],u);
 for(const k of ["lidPos","lidNeg"])r[k]=lerp(a[k],b[k],u);
 for(const k of ["head","neck","gaze"])r.motion[k]=lerp(a.motion[k],b.motion[k],u);
 r.motion.ear=mix(a.motion.ear,b.motion.ear,u);
 for(const k of ["roundToothL","roundToothR"])r[k].weight=r.body[48];
 return {r:jaw(r,mix(a.jawDegrees,b.jawDegrees,u)),mode:"direct"};
}
// All phases normalized; caller owns clock. Breathing is an explicit additive budget,
// disabled during supported contact or when existing animation owns respiration.
export function physiology(base,{blink=0,breathPhase=0,yawn=0,tongue=0,protectHead=false,breathOwned=false}={}){
 const r=structuredClone(base);unit(blink);unit(breathPhase);unit(yawn);unit(tongue);
 // yawn replaces closed profile gradually; do not add a wide opening onto it.
 if(yawn>0){
   if(r.body[48]>0)throw new RangeError("yawn incompatible with round profile");
   const t=ease(yawn);
   for(const i of [19,20,9,10,15,16,44,45])r.body[i]*=1-t;
   for(const i of [46,47])r.body[i]*=1-ease(Math.min(1,t/.45));
   // First release closed profiles, then open. Conservative closed-profile bound.
   const open=Math.max(0,(t-.45)/.55);
   if(t>=.45){r.body[46]=0;r.body[47]=0;}
   jaw(r,mix(r.jawDegrees,14,open));
 }
 for(const k of ["lidPos","lidNeg"])r[k]=lerp(r[k],[0,0,0,1,0],ease(blink));
 const breathing=protectHead||breathOwned?0:.22*(1-Math.cos(2*Math.PI*breathPhase))/2;
 const tongueUp=r.body[48]===0?.18*tongue*ease(Math.min(1,Math.max(0,(r.jawDegrees-8)/2))):0;
 return {...r,physiology:{breath:breathing,tongue:[tongueUp,0,0,0]}};
}
export {EXPRESSIONS};

// Explicit time input; no timers or random schedule. Caller schedules events.
// Closed phase faster than reopening, and yawning holds briefly near maximum.
export function eventEnvelope(now,start,duration,peak=.5,hold=0){
 if(!Number.isFinite(now)||!Number.isFinite(start)||!Number.isFinite(duration)||duration<=0
   ||!(peak>0&&peak<1)||!(hold>=0&&peak+hold<1))throw new RangeError("invalid event timing");
 const t=(now-start)/duration;
 if(t<=0||t>=1)return 0;
 if(t<peak)return ease(t/peak);
 if(t<=peak+hold)return 1;
 return 1-ease((t-peak-hold)/(1-peak-hold));
}
export function physiologyAtTime(base,{seconds,blinkStart=null,yawnStart=null,breathPeriod=3.8,protectHead=false,breathOwned=false}={}){
 if(!Number.isFinite(seconds)||seconds<0||!Number.isFinite(breathPeriod)||breathPeriod<=0)throw new RangeError("invalid clock");
 const blink=blinkStart===null?0:eventEnvelope(seconds,blinkStart,.24,.35,.08);
 const yawn=yawnStart===null?0:eventEnvelope(seconds,yawnStart,2.4,.42,.14);
 return physiology(base,{blink:Math.max(blink,.65*yawn),breathPhase:(seconds%breathPeriod)/breathPeriod,yawn,tongue:yawn,protectHead,breathOwned});
}
