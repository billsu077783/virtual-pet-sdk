import * as T from 'three';
import {solveMotion} from './foot-ik.ts';
import {solveTurn} from './turn-ik.ts';
import type {Leg,Mode} from './foot-ik.ts';
export type RuntimeMode=Mode|'turn-neg'|'turn-pos';
export function isTurn(mode:string):mode is 'turn-neg'|'turn-pos'{return mode==='turn-neg'||mode==='turn-pos';}
export const IK_ASSET_HASH='c7766915c3bc41d0719ff7f58dec375965d6e7b780e3565ce002ac9a949f4081';
export async function isIKAsset(buf:ArrayBuffer){
 if(buf.byteLength!==10225936||!globalThis.crypto?.subtle)return false;
 const digest=await crypto.subtle.digest('SHA-256',buf);
 return Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')===IK_ASSET_HASH;
}
// Exact V4.1 only; its rest joint axes and pelvis parent frame are identity.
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
 const reset=()=>{pelvis.position.copy(rest);for(const b of bones)b.quaternion.identity();root.updateMatrixWorld(true);};
 function apply(mode:RuntimeMode,phase:number){
  if(isTurn(mode)){
   const pose=solveTurn(legs,rest.toArray(),mode==='turn-neg'?-1:1,phase);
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
