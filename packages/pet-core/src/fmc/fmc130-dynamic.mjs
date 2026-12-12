// FMC130 additive diagnostic layer, exact FMC128 asset; no production binding.
import {EXPRESSIONS,solveExpression} from "./fmc129-expressions.mjs";
const motion={
 neutral:[0,0,0,0,0,0,0],
 happy:[-2,0,2,0,-2,3,1],
 laugh:[-5,0,2,0,-2,5,2],
 squintSmile:[-2,0,5,0,0,3,1],
 sad:[6,0,-3,0,4,-4,1],
 aggrieved:[3,0,4,0,-4,-3,1],
 disdain:[-2,5,-5,-6,0,-2,1],
 angry:[6,0,0,0,-4,-4,1],
 fierce:[5,0,0,0,-3,-5,3],
 clingy:[-2,3,8,2,-4,3,2],
 shy:[7,-5,-5,-6,4,-3,1],
 enjoyment:[-6,0,3,0,0,2,1],
 thinking:[-3,3,6,5,-5,1,1],
 confused:[0,-3,-8,-3,-2,4,1],
 dizzy:[0,0,0,0,0,-1,1],
 sleepy:[6,0,0,0,3,-4,1],
 sleep:[0,0,0,0,0,0,0],
 surprised:[-5,0,0,0,-4,6,1],
};
// glTF axes: head pitch X, yaw Y, roll Z. Values in degrees.
const smooth=x=>x*x*(3-2*x);
const unit=x=>{if(!Number.isFinite(x)||x<0||x>1)throw new RangeError("expected [0,1]");return x;};
export function dynamicExpression(name,intensity,phase,protectHead=false){
 const s=unit(intensity),t=unit(phase);
 const r=solveExpression(name,s),p=motion[name];
 const wave=Math.sin(2*Math.PI*t),cos=Math.cos(2*Math.PI*t),a=p[6];
 const dizzy=name==="dizzy",fierce=name==="fierce",sleepy=name==="sleepy";
 const head=[(p[0]+a*wave)*s,(p[1]+(dizzy?5:fierce?3:0)*wave)*s,(p[2]+(dizzy?6:0)*cos)*s];
 const gaze=[(p[3]+(dizzy?6:0)*cos)*s,(p[4]+(dizzy?4:0)*wave)*s];
 const ear=(p[5]+a*wave*.35)*s;
 // A supported contact pose owns head and neck: only gaze and face remain additive.
 return {...r,motion:{head:protectHead?[0,0,0]:head.map(x=>x*.8),neck:protectHead?[0,0,0]:head.map(x=>x*.2),gaze,ear:protectHead?0:ear,tongue:0}};
}
export function transition(from,to,progress,phase,protectHead=false){
 const t=unit(progress);unit(phase);
 if(from===to)return dynamicExpression(from,1,phase,protectHead);
 // Neutral bridge for distinct expressions: no incompatible closed lip / wide jaw overlap.
 // The cubic ease has zero derivative at endpoints and at the neutral midpoint.
 return t<=.5?dynamicExpression(from,1-smooth(t*2),phase,protectHead):dynamicExpression(to,smooth((t-.5)*2),phase,protectHead);
}
export {EXPRESSIONS};
