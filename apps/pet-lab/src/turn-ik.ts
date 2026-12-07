import {solveLeg} from './foot-ik.ts';
import type {Leg,Vec3} from './foot-ik.ts';
export type TurnDirection=1|-1;
export const TURN_STEPS=7,TURN_DURATION=4.2,TURN_DEGREES=30;
const clamp=(t:number)=>Math.max(0,Math.min(1,t));
const ease=(t:number)=>{t=clamp(t);return t*t*(3-2*t);};
const add=(a:Vec3,b:Vec3):Vec3=>a.map((v,i)=>v+b[i]) as Vec3;
const sub=(a:Vec3,b:Vec3):Vec3=>a.map((v,i)=>v-b[i]) as Vec3;
export function rotateY(v:Vec3,yaw:number):Vec3{const c=Math.cos(yaw),s=Math.sin(yaw);return [c*v[0]+s*v[2],v[1],-s*v[0]+c*v[2]];}
function heading(phase:number,dir:TurnDirection){const x=clamp(phase)*TURN_STEPS,k=Math.min(6,Math.floor(x)),u=x-k;return dir*Math.PI/36*(Math.min(k,6)+(k<6?ease((u-.2)/.6):0));}
// A finite turn: seven alternating swings, six 5-degree body increments, then catch-up.
// Feet lock both position and yaw in asset scene coordinates throughout each stance interval.
export function solveTurn(legs:[Leg,Leg],pivot:Vec3,dir:TurnDirection,phase:number){
 if(!Number.isFinite(phase)||!(dir===1||dir===-1))throw Error('Invalid turn input');
 const t=clamp(phase),x=t*TURN_STEPS,k=Math.min(6,Math.floor(x)),u=x-k;
 const swing=(k%2)^(dir===-1?1:0),a=ease((u-.2)/.6),lift=Math.sin(Math.PI*a)**2;
 const yaw=heading(t,dir),shift=ease(u/.2)*(1-ease((u-.8)/.2));
 const offset=rotateY([(swing===0?-1:1)*.015*shift,-.025*shift,0],yaw);
 const center=add(pivot,offset),support:[boolean,boolean]=[true,true];support[swing]=a===0||a===1;
 const footYaw:[number,number]=[0,0],targets:[Vec3,Vec3]=[[0,0,0],[0,0,0]];
 for(let i=0;i<2;i++){
  let last=0;for(let s=0;s<k;s++)if(((s%2)^(dir===-1?1:0))===i)last=Math.min(s+1,6);
  const start=dir*last*Math.PI/36,end=dir*Math.min(k+1,6)*Math.PI/36;
  const p0=add(pivot,rotateY(sub(legs[i].ankle,pivot),start));
  const p1=add(pivot,rotateY(sub(legs[i].ankle,pivot),end));
  const f=i===swing?a:0;
  footYaw[i]=start+(end-start)*f;
  targets[i]=p0.map((v,d)=>v+(p1[d]-v)*f+(d===1&&i===swing?.012*lift:0)) as Vec3;
 }
 const solutions=legs.map((l,i)=>solveLeg(l,[0,0,0],add(pivot,rotateY(sub(targets[i],center),-yaw))));
 // Deterministic delayed counter-rotation, not a physics spring. Tail settles at end.
 const lag=yaw-heading(Math.max(0,t-.045),dir);const tailYaw=[-.6,-.45,-.3,-.15].map(v=>v*lag);
 return {yaw,offset,center,footYaw,targets,support,solutions,tailYaw,stage:k};
}
