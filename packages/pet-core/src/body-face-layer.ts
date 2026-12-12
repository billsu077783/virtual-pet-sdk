import {expressionDuration,neutralFace,sampleExpression} from './face-control.ts';
import type {FaceExpression,FacePose} from './face-control.ts';
import type {FaceNode} from './face-runtime.ts';
import nose from './nose-presets.json' with {type:'json'};
const clamp=(x:number)=>Math.min(1,Math.max(0,Number.isFinite(x)?x:0));
export function sampleFaceHeadPitch(name:FaceExpression,phase:number):number{
 const rows=nose.actions[name as keyof typeof nose.actions];if(!rows)return 0;
 const t=clamp(phase);let i=0;while(i+1<rows.length-1&&t>rows[i+1][0])i++;
 const a=rows[i],b=rows[i+1],u=(t-a[0])/(b[0]-a[0]);return a[13]+(b[13]-a[13])*u;
}
// Independent, finite one-shot facial timeline. Body motion does not determine its duration.
export function createFaceTimeline(){let name:FaceExpression|undefined,phase=0,playing=false;return {
 getState:()=>({name,phase,playing}),select(next?:FaceExpression){name=next;phase=0;playing=false;},
 seek(t:number){phase=clamp(t);playing=false;},play(){if(!name)return false;if(phase>=1)phase=0;playing=true;return true;},pause(){playing=false;},
 advance(dt:number){if(playing&&name){phase=clamp(phase+Math.max(0,Number.isFinite(dt)?dt:0)/expressionDuration(name));if(phase>=1-1e-12){phase=1;playing=false;}}return phase;},
 sample(){return name?{face:sampleExpression(name,phase),headPitch:sampleFaceHeadPitch(name,phase)}:{face:neutralFace(),headPitch:0};}
 };}
// Only the IK path may own this optional head-local layer. Baked clips retain their own head tracks.
export function createBodyFaceLayer(root:FaceNode,face:{apply(p:Partial<FacePose>):void;reset():void}){
 const head=root.getObjectByName('head_probe'),neck=root.getObjectByName('neck_probe');if(!head?.isBone||!neck?.isBone||head.parent!==neck)throw Error('Unexpected combined head hierarchy');
 const q=head.quaternion;if(Math.hypot(q.x,q.y,q.z,Math.abs(q.w)-1)>1e-7||Math.hypot(head.scale.x-1,head.scale.y-1,head.scale.z-1)>1e-7)throw Error('Unexpected combined head bind axes');
 const rest=[q.x,q.y,q.z,q.w] as const;
 function setPitch(degrees:number){const a=Math.max(-8,Math.min(8,Number.isFinite(degrees)?degrees:0))*Math.PI/360;const s=Math.sin(a),c=Math.cos(a);q.set(rest[0]*c+rest[3]*s,rest[1]*c+rest[2]*s,rest[2]*c-rest[1]*s,rest[3]*c-rest[0]*s);}
 return {apply(p:Partial<FacePose>,headPitch=0){setPitch(headPitch);face.apply(p);},reset(){q.set(...rest);face.reset();root.updateMatrixWorld(true);}};
}
