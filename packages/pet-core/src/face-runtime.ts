import {neutralFace,resolveFace,createFaceController,NOSE_KEYS} from './face-control.ts';
import type {FacePose} from './face-control.ts';
export const FACE_ASSET_SHA='fc58ca8a888f5044335fb6765e7f64ca5d2ac9633b38683eb6857d3861cbf4d5';
export const FACE_ASSET_V61_SHA='ecaa5ef07535f189851ff8befd1b6daa29b08a2e1d2bc71a83a71d69883b55d4';
export const FACE_ASSET_V62_SHA='59b3051161bc2addb86adab746d200d5f965d519c72735c8cb7a2f1291f84f27';
export const FACE_ASSET_R2_SHA='808bd0aa677b62c493427d1fc0acc382995366d24074e4fd29d734e87438038a';
export const FACE_ASSET_RESTORED_SHA='b220e9909238512a6cf5c32f61ccf48400c1694c74719b88091a48cd4864b408';
export async function isFaceAsset(buf:ArrayBuffer):Promise<boolean>{const expected=buf.byteLength===20226916?FACE_ASSET_SHA:buf.byteLength===20776668?FACE_ASSET_V61_SHA:buf.byteLength===23196056?FACE_ASSET_V62_SHA:buf.byteLength===25314776?FACE_ASSET_R2_SHA:buf.byteLength===25559252?FACE_ASSET_RESTORED_SHA:undefined;if(!expected||!globalThis.crypto?.subtle)return false;const hash=await crypto.subtle.digest('SHA-256',buf);return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')===expected;}
// Structural adapter shared by Three Object3D and the dependency-free fixture.
export interface FaceNode {name:string;parent:FaceNode|null;isBone?:boolean;quaternion:{x:number;y:number;z:number;w:number;set(x:number,y:number,z:number,w:number):unknown};position:{x:number;y:number;z:number;set(x:number,y:number,z:number):unknown};scale:{x:number;y:number;z:number};getObjectByName(name:string):FaceNode|undefined;traverse(fn:(node:FaceNode)=>void):void;updateMatrixWorld(force?:boolean):void;morphTargetInfluences?:number[];morphTargetDictionary?:Record<string,number>}
const jawNames=['jawCorrectHalf','jawCorrectFull'];const lidNames=['blink25','blink50','blink75','blink100'];
export function createFaceRuntime(root:FaceNode){
 const get=(name:string)=>{const n=root.getObjectByName(name);if(!n)throw Error('Missing facial node '+name);return n;};const head=get('head_probe'),jaw=get('jaw_probe'),tongue=get('tongue');
 const rotations=resolveFace(neutralFace()).rotations;const bones=Object.entries(rotations).map(([name])=>{const n=get(name);if(!n.isBone||n.parent!==head)throw Error('Unexpected facial bone hierarchy: '+name);const q=n.quaternion;if(Math.hypot(q.x,q.y,q.z,Math.abs(q.w)-1)>1e-6||Math.hypot(n.scale.x-1,n.scale.y-1,n.scale.z-1)>1e-6)throw Error('Unexpected facial bind axes: '+name);return [name,n] as const;});
 if(tongue.parent!==jaw||get('upper_tooth_L').parent!==head||get('upper_tooth_R').parent!==head||get('lower_tooth_L').parent!==jaw||get('lower_tooth_R').parent!==jaw||get('eye_sphere_+1').parent!==get('posX_eye_probe')||get('eye_sphere_-1').parent!==get('negX_eye_probe'))throw Error('Unexpected oral/eye attachments');
 const rest=[tongue.position.x,tongue.position.y,tongue.position.z] as const;
 function morphs(name:string,names:string[],parent?:FaceNode){const group=get(name);if(parent&&group.parent!==parent)throw Error('Unexpected morph parent '+name);const targets:{values:number[];indices:number[]}[]=[];group.traverse(n=>{const v=n.morphTargetInfluences,d=n.morphTargetDictionary;if(!v||!d)return;const ix=names.map(k=>d[k]);if(v.length!==names.length||new Set(ix).size!==names.length||ix.some(i=>!Number.isInteger(i)||i<0||i>=v.length))throw Error('Unexpected morph dictionary '+name);targets.push({values:v,indices:ix});});if(targets.length!==2)throw Error('Expected two morph primitives for '+name);return targets;}
 const counts:number[]=[];get('dragon_mesh').traverse(n=>{if(n.morphTargetInfluences)counts.push(n.morphTargetInfluences.length);});
 const supportsNose=counts.length===2&&counts.every(n=>n===5);
 const m=[morphs('dragon_mesh',supportsNose?[...jawNames,...NOSE_KEYS]:jawNames),morphs('lid_overlay_+1',lidNames,head),morphs('lid_overlay_-1',lidNames,head)];const controller=createFaceController();
 function apply(p:Partial<FacePose>){const f=resolveFace(p);for(const [name,b] of bones)b.quaternion.set(...f.rotations[name]);[supportsNose?[...f.jaw,...f.nose]:f.jaw,f.lidPlus,f.lidMinus].forEach((w,i)=>m[i].forEach(t=>t.indices.forEach((n,k)=>t.values[n]=w[k])));tongue.position.set(rest[0]+f.tongue[0],rest[1]+f.tongue[1],rest[2]+f.tongue[2]);root.updateMatrixWorld(true);}
 return {supportsNose,apply,setTarget:controller.setTarget,advance(dt:number,halfLife?:number){const p=controller.step(dt,halfLife);apply(p);return p;},reset(){apply(controller.reset());}};
}
