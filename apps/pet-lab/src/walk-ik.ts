import {solveLeg} from './foot-ik.ts';
import {rotateY} from './turn-ik.ts';
import type {TurnDirection} from './turn-ik.ts';
import {createTurnSequence,SEQUENCE_DURATION} from './turn-sequence.ts';
import type {Leg,Vec3} from './foot-ik.ts';
export const WALK_STEPS=7,WALK_DURATION=4.2,WALK_STRIDE=.05,WALK_DISTANCE=(WALK_STEPS-1)*WALK_STRIDE;
const clamp=(t:number)=>Math.max(0,Math.min(1,t));
const ease=(t:number)=>{t=clamp(t);return t*t*(3-2*t);};
// Finite straight-line gait on a level plane. Start/end at aligned feet.
// Each swing advances to its next foothold; the last swing catches up.
export function solveWalk(legs:[Leg,Leg],pivot:Vec3,phase:number){
 if(!Number.isFinite(phase))throw Error('Invalid walk phase');
 const t=clamp(phase),x=t*WALK_STEPS,k=Math.min(WALK_STEPS-1,Math.floor(x)),u=x-k;
 const swing=k%2,a=ease((u-.2)/.6),lift=Math.sin(Math.PI*a)**2;
 const travel=WALK_STRIDE*(Math.min(k,WALK_STEPS-1)+(k<WALK_STEPS-1?a:0));
 const shift=ease(u/.2)*(1-ease((u-.8)/.2));
 const offset:Vec3=[(swing===0?-1:1)*.015*shift,-.025*shift,travel];
 const center:Vec3=[pivot[0]+offset[0],pivot[1]+offset[1],pivot[2]+offset[2]];
 const support:[boolean,boolean]=[true,true];support[swing]=a===0||a===1;
 const targets=legs.map((l,i)=>{
  let last=0;for(let j=0;j<k;j++)if(j%2===i)last=Math.min(j+1,WALK_STEPS-1);
  const next=Math.min(k+1,WALK_STEPS-1),f=i===swing?a:0;
  return [l.ankle[0],l.ankle[1]+(i===swing?.012*lift:0),l.ankle[2]+WALK_STRIDE*(last+(next-last)*f)] as Vec3;
 }) as [Vec3,Vec3];
 const solutions=legs.map((l,i)=>solveLeg(l,[0,0,0],targets[i].map((v,j)=>v-offset[j]) as Vec3));
 // Modest procedural tail counter-sway, continuous at step boundaries.
 const tailYaw=[.025,.020,.015,.010].map(v=>v*(swing===0?1:-1)*Math.sin(Math.PI*u)**2);
 return {yaw:0,offset,center,footYaw:[0,0] as [number,number],targets,support,solutions,tailYaw,stage:k,travel};
}
export const ROUTE_DURATION=SEQUENCE_DURATION+WALK_DURATION;
// Turn and then advance along the new heading, without resetting the rig.
export function createWalkRoute(legs:[Leg,Leg],pivot:Vec3,dir:TurnDirection){
 const turn=createTurnSequence(legs,pivot,dir),end=turn(1),yaw=end.yaw;
 const transform=(p:Vec3):Vec3=>rotateY(p.map((v,i)=>v-pivot[i]) as Vec3,yaw).map((v,i)=>v+pivot[i]) as Vec3;
 return (phase:number)=>{
  if(!Number.isFinite(phase))throw Error('Invalid route phase');
  const t=clamp(phase)*ROUTE_DURATION;
  if(t<=SEQUENCE_DURATION)return {...turn(t/SEQUENCE_DURATION),travel:0};
  const u=clamp((t-SEQUENCE_DURATION)/WALK_DURATION),p=solveWalk(legs,pivot,u);
  return {...p,yaw,offset:rotateY(p.offset,yaw),center:transform(p.center),targets:p.targets.map(transform) as [Vec3,Vec3],footYaw:[yaw,yaw] as [number,number],tailYaw:p.tailYaw.map((v,i)=>v+end.tailYaw[i]*(1-ease(u*4))),stage:21+p.stage};
 };
}
