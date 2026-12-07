import {solveTurn,rotateY,TURN_DURATION} from './turn-ik.ts';
import type {TurnDirection} from './turn-ik.ts';
import type {Leg,Vec3} from './foot-ik.ts';
export const SEQUENCE_TURNS=3,SEQUENCE_MOVE_SECONDS=TURN_DURATION*SEQUENCE_TURNS,SEQUENCE_DURATION=SEQUENCE_MOVE_SECONDS+1;
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
const plus=(a:Vec3,b:Vec3)=>a.map((v,i)=>v+b[i]) as Vec3;
const minus=(a:Vec3,b:Vec3)=>a.map((v,i)=>v-b[i]) as Vec3;
export type SpringState={position:number,velocity:number};
// Exact critical damping for a held target. Time in seconds, omega in rad/s.
export function advanceSpring(s:SpringState,target:number,omega:number,dt:number):SpringState{
 if(![s.position,s.velocity,target,omega,dt].every(Number.isFinite)||omega<=0||dt<0)throw Error('Invalid spring input');
 const x=s.position-target,c=s.velocity+omega*x,e=Math.exp(-omega*dt);
 return {position:target+(x+c*dt)*e,velocity:(s.velocity-omega*c*dt)*e};
}
// Chain three finite turns in a shared asset coordinate frame. No pose reset between segments.
// A fixed-rate scalar spring response table supports deterministic arbitrary seeks. Not a general physics simulation.
export function createTurnSequence(legs:[Leg,Leg],pivot:Vec3,dir:TurnDirection){
 if(dir!==1&&dir!==-1)throw Error('Invalid turn direction');
 const poseAt=(seconds:number)=>{
  const moving=Math.min(SEQUENCE_MOVE_SECONDS,Math.max(0,seconds)),seg=Math.min(SEQUENCE_TURNS-1,Math.floor(moving/TURN_DURATION)),u=clamp((moving-seg*TURN_DURATION)/TURN_DURATION),base=dir*seg*Math.PI/6;
  const p=solveTurn(legs,pivot,dir,u),offset=rotateY(p.offset,base);
  return {...p,yaw:p.yaw+base,offset,center:plus(pivot,offset),targets:p.targets.map(v=>plus(pivot,rotateY(minus(v,pivot),base))) as [Vec3,Vec3],footYaw:p.footYaw.map(v=>v+base) as [number,number],stage:seg*7+p.stage};
 };
 const rate=120,n=Math.ceil(SEQUENCE_DURATION*rate),dt=SEQUENCE_DURATION/n,omegas=[14,12,10,8];
 let states=omegas.map(()=>({position:0,velocity:0}));const track=[states.map(s=>s.position)];
 for(let i=1;i<=n;i++){
  const target=poseAt((i-.5)*dt).tailYaw;
  states=states.map((s,k)=>advanceSpring(s,target[k],omegas[k],dt));track.push(states.map(s=>s.position));
 }
 return (phase:number)=>{
  if(!Number.isFinite(phase))throw Error('Invalid sequence phase');
  const t=clamp(phase)*SEQUENCE_DURATION,p=poseAt(t),x=t/dt,k=Math.min(n-1,Math.floor(x)),a=clamp(x-k);
  return {...p,tailYaw:track[k].map((v,j)=>v+(track[k+1][j]-v)*a)};
 };
}
