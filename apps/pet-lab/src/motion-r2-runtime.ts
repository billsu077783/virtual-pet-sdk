import type {FaceNode} from '../../../packages/pet-core/src/face-runtime.ts';
import type {Leg,Vec3} from './foot-ik.ts';
import {createR2Solver,isR2Mode} from './motion-r2.ts';
import {createR3Solver,JUMPS} from './motion-r3.ts';
import type {R2Mode,Style,HandControls} from './motion-r2.ts';
export function createMotionR2Runtime(root:FaceNode){
 const get=(n:string)=>{const b=root.getObjectByName(n);if(!b?.isBone)throw Error('Missing R2 joint '+n);const q=b.quaternion,s=b.scale;if(Math.hypot(q.x,q.y,q.z,Math.abs(q.w)-1)>1e-7||Math.hypot(s.x-1,s.y-1,s.z-1)>1e-7)throw Error('Unexpected R2 bind axes '+n);return b;};
 const v=(n:FaceNode):Vec3=>[n.position.x,n.position.y,n.position.z],add=(a:Vec3,b:Vec3):Vec3=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],pelvis=get('pelvis_probe'),pivot=v(pelvis),bones=new Map<string,FaceNode>([['pelvis_probe',pelvis]]);
 const child=(n:string,p:FaceNode)=>{const b=get(n);if(b.parent!==p)throw Error('Unexpected R2 hierarchy '+n);bones.set(n,b);return b;};
 const spine=child('spine_probe',pelvis),chest=child('chest_probe',spine);child('neck_probe',chest);
 const legs=['posX','negX'].map(s=>{const h=child(s+'_hip',pelvis),k=child(s+'_knee',h),a=child(s+'_ankle',k);const shoulder=child(s+'_shoulder',chest),elbow=child(s+'_elbow',shoulder);child(s+'_wrist',elbow);const hip=add(pivot,v(h)),knee=add(hip,v(k));return {hip,knee,ankle:add(knee,v(a))};}) as [Leg,Leg];
 let p=pelvis;for(const n of ['base','mid','bend','tip'])p=child('tail_'+n,p);
 const solve=createR2Solver(legs,pivot),jump=createR3Solver(legs,pivot);
 return {apply(mode:R2Mode|typeof JUMPS[number],phase:number,style:Style='natural',hands?:[Partial<HandControls>,Partial<HandControls>]){const r=isR2Mode(mode)?solve(mode,phase,style,hands):jump(mode,phase,style,hands);pelvis.position.set(...add(pivot,r.offset));for(const [n,q] of Object.entries(r.rotations)){const b=bones.get(n);if(!b)throw Error('Unbound R2 track '+n);b.quaternion.set(...q);}root.updateMatrixWorld(true);return r;},reset(){pelvis.position.set(...pivot);for(const b of bones.values())b.quaternion.set(0,0,0,1);root.updateMatrixWorld(true);}};
}
