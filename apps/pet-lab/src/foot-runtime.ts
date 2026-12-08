import * as T from 'three';
import {solveMotion} from './foot-ik.ts';
import {solveTurn,TURN_DURATION} from './turn-ik.ts';
import {createTurnSequence,SEQUENCE_DURATION} from './turn-sequence.ts';
import {solveWalk,createWalkRoute,WALK_DURATION,ROUTE_DURATION} from './walk-ik.ts';
import type {Leg,Mode} from './foot-ik.ts';
export type RuntimeMode=Mode|'turn-neg'|'turn-pos'|'sequence-neg'|'sequence-pos'|'walk'|'route-neg'|'route-pos';
export function isTravel(mode:string):mode is 'walk'|'route-neg'|'route-pos'{return mode==='walk'||mode==='route-neg'||mode==='route-pos';}
export function isFiniteMotion(mode:string):mode is Exclude<RuntimeMode,Mode>{return isTurn(mode)||isTravel(mode);}
export function finiteMotionDuration(mode:string){return mode==='walk'?WALK_DURATION:mode==='route-neg'||mode==='route-pos'?ROUTE_DURATION:isSequence(mode)?SEQUENCE_DURATION:TURN_DURATION;}
export function isSequence(mode:string):mode is 'sequence-neg'|'sequence-pos'{return mode==='sequence-neg'||mode==='sequence-pos';}
export function isTurn(mode:string):mode is 'turn-neg'|'turn-pos'|'sequence-neg'|'sequence-pos'{return mode==='turn-neg'||mode==='turn-pos'||isSequence(mode);}
export const IK_ASSET_HASH='c7766915c3bc41d0719ff7f58dec375965d6e7b780e3565ce002ac9a949f4081';
export const IK_ASSET_V42_HASH='121952b88fa806ca9de5abc57f44d079208f4abe89254fdff2e0e5521d993a50';
export const IK_ASSET_V62_HASH='59b3051161bc2addb86adab746d200d5f965d519c72735c8cb7a2f1291f84f27';
export const IK_ASSET_R2_HASH='808bd0aa677b62c493427d1fc0acc382995366d24074e4fd29d734e87438038a';
export const IK_ASSET_R6_HASH='b176ffb2e0b5ee637beb6b94ad32d317d476531e57577e061f6e532669a55d30';
export type VerifiedIK=false|'v41'|'v42'|'v62'|'r2'|'r6';
export function supportsTravel(version:VerifiedIK){return version==='v42'||version==='v62'||version==='r2'||version==='r6';}
export async function isIKAsset(buf:ArrayBuffer):Promise<VerifiedIK>{
 if((buf.byteLength!==10225936&&buf.byteLength!==10966416&&buf.byteLength!==23196056&&buf.byteLength!==25314776&&buf.byteLength!==43023320)||!globalThis.crypto?.subtle)return false;
 const digest=await crypto.subtle.digest('SHA-256',buf);
 const hash=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
 return hash===IK_ASSET_HASH?'v41':hash===IK_ASSET_V42_HASH?'v42':hash===IK_ASSET_V62_HASH?'v62':hash===IK_ASSET_R2_HASH?'r2':hash===IK_ASSET_R6_HASH?'r6':false;
}
// Exact V4.1/V4.2/V6.2 only; their verified local rest joint axes and pelvis parent frame are identity.
export function createFootRuntime(root:T.Object3D){
 const bone=(name:string)=>{const b=root.getObjectByName(name);if(!(b instanceof T.Bone))throw Error('Missing IK bone '+name);return b;};
 const pelvis=bone('pelvis_probe'),rest=pelvis.position.clone();
 const chains=['posX','negX'].map(s=>[bone(s+'_hip'),bone(s+'_knee'),bone(s+'_ankle')] as const);
 const tail=['base','mid','bend','tip'].map(n=>bone('tail_'+n));
 const bones=[pelvis,...chains.flat(),...tail];
 if(tail.some((b,i)=>b.parent!==(i?tail[i-1]:pelvis)))throw Error('Unexpected tail hierarchy');
 if(bones.some(b=>b.scale.distanceTo(new T.Vector3(1,1,1))>1e-7||b.quaternion.angleTo(new T.Quaternion())>1e-7))throw Error('Unexpected bind axes');
 if(chains.some(([h,k,a])=>h.parent!==pelvis||k.parent!==h||a.parent!==k))throw Error('Unexpected leg hierarchy');
 const legs=chains.map(([h,k,a])=>{const hip=rest.clone().add(h.position),knee=hip.clone().add(k.position),ankle=knee.clone().add(a.position);return {hip:hip.toArray(),knee:knee.toArray(),ankle:ankle.toArray()};}) as [Leg,Leg];
 const sequences=new Map<number,ReturnType<typeof createTurnSequence>>();
 const routes=new Map<number,ReturnType<typeof createWalkRoute>>();
 const reset=()=>{pelvis.position.copy(rest);for(const b of bones)b.quaternion.identity();root.updateMatrixWorld(true);};
 function apply(mode:RuntimeMode,phase:number){
  if(isFiniteMotion(mode)){
   const dir=mode==='turn-neg'||mode==='sequence-neg'||mode==='route-neg'?-1:1;
   let pose;
   if(mode==='walk')pose=solveWalk(legs,rest.toArray(),phase);
   else if(isTravel(mode)){let route=routes.get(dir);if(!route){route=createWalkRoute(legs,rest.toArray(),dir);routes.set(dir,route);}pose=route(phase);}
   else if(isSequence(mode)){let sequence=sequences.get(dir);if(!sequence){sequence=createTurnSequence(legs,rest.toArray(),dir);sequences.set(dir,sequence);}pose=sequence(phase);}else pose=solveTurn(legs,rest.toArray(),dir,phase);
   pelvis.position.copy(rest).add(new T.Vector3(...pose.offset));pelvis.rotation.set(0,pose.yaw,0);
   const yAxis=new T.Vector3(0,1,0);
   for(let i=0;i<2;i++){
    const [h,k,a]=chains[i],s=pose.solutions[i],hq=new T.Quaternion(...s.hipRotation),kq=new T.Quaternion(...s.kneeRotation);
    h.quaternion.copy(hq);k.quaternion.copy(hq.clone().invert().multiply(kq));a.quaternion.copy(kq.clone().invert().multiply(new T.Quaternion().setFromAxisAngle(yAxis,pose.footYaw[i]-pose.yaw)));
   }
   tail.forEach((b,i)=>b.rotation.set(0,pose.tailYaw[i],0));root.updateMatrixWorld(true);return pose;
  }
  pelvis.quaternion.identity();tail.forEach(b=>b.quaternion.identity());
  const pose=solveMotion(legs,mode,phase);pelvis.position.copy(rest).add(new T.Vector3(...pose.offset));
  for(let i=0;i<2;i++){
   const [h,k,a]=chains[i],s=pose.solutions[i];
   const hq=new T.Quaternion(...s.hipRotation),kq=new T.Quaternion(...s.kneeRotation);
   h.quaternion.copy(hq);k.quaternion.copy(hq.clone().invert().multiply(kq));a.quaternion.copy(kq.clone().invert());
  }
  root.updateMatrixWorld(true);return pose;
 }
 return {reset,apply};
}
