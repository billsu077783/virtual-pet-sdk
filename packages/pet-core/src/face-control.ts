import config from './face-presets.json' with {type:'json'};
import nose from './nose-presets.json' with {type:'json'};
export const NOSE_KEYS=['noseScrunch','nostrilPlus','nostrilMinus'] as const;
export const NOSE_EXPRESSIONS=Object.keys(nose.actions) as (keyof typeof nose.actions)[];
export const FACE_KEYS=['jaw','blinkPlus','blinkMinus','gazeX','gazeY','earPlus','earMinus','mane','tongue',...NOSE_KEYS] as const;
export type FaceKey=typeof FACE_KEYS[number];
export type FacePose=Record<FaceKey,number>;
export type FaceExpression=keyof typeof config.expressions|keyof typeof nose.actions;
export type Quaternion=[number,number,number,number];
export const FACE_EXPRESSIONS=[...Object.keys(config.expressions),...NOSE_EXPRESSIONS] as FaceExpression[];
const unit=(n:number,lo=0)=>Math.max(lo,Math.min(1,Number.isFinite(n)?n:0));
export function neutralFace():FacePose{return {jaw:0,blinkPlus:0,blinkMinus:0,gazeX:0,gazeY:0,earPlus:0,earMinus:0,mane:0,tongue:0,noseScrunch:0,nostrilPlus:0,nostrilMinus:0};}
export function sanitizeFace(p:Partial<FacePose>):FacePose{const q=neutralFace();for(const key of FACE_KEYS)q[key]=unit(p[key]??0,['gazeX','gazeY','earPlus','earMinus','mane'].includes(key)?-1:0);return q;}
export function sampleExpression(name:FaceExpression,phase:number):FacePose{
 const legacy=config.expressions[name as keyof typeof config.expressions];const nasal=nose.expressionNose[name as keyof typeof nose.expressionNose];const f=legacy?legacy.map((row,i)=>[...row,...nasal[i]]):nose.actions[name as keyof typeof nose.actions];if(!f)throw Error('Unknown facial expression');const t=unit(phase);let i=0;while(i+1<f.length-1&&t>f[i+1][0])i++;
 const a=f[i],b=f[i+1],u=(t-a[0])/(b[0]-a[0]);const q=neutralFace();FACE_KEYS.forEach((k,j)=>q[k]=a[j+1]+(b[j+1]-a[j+1])*u);return sanitizeFace(q);
}
export function expressionDuration(name:FaceExpression):number{return nose.durations[name as keyof typeof nose.durations]??2;}
export function blendFace(from:FacePose,to:FacePose,t:number):FacePose{const a=sanitizeFace(from),b=sanitizeFace(to),u=unit(t);const q=neutralFace();for(const k of FACE_KEYS)q[k]=a[k]+(b[k]-a[k])*u;return q;}
export function correctiveWeights(amount:number,count:2|4):number[]{const t=unit(amount)*count,i=Math.min(count-1,Math.floor(t)),u=t-i,w=Array<number>(count).fill(0);if(i)w[i-1]=1-u;w[i]+=u;return w;}
const rad=(degrees:number)=>degrees*Math.PI/180;
function axisQuat(axis:0|1|2,angle:number):Quaternion{const q:Quaternion=[0,0,0,Math.cos(rad(angle)/2)];q[axis]=Math.sin(rad(angle)/2);return q;}
export function resolveFace(p:Partial<FacePose>){const a=sanitizeFace(p),yaw=rad(10*a.gazeX)/2,pitch=rad(-7*a.gazeY)/2,sx=Math.sin(pitch),cx=Math.cos(pitch),sy=Math.sin(yaw),cy=Math.cos(yaw),eye:Quaternion=[sx*cy,cx*sy,sx*sy,cx*cy],z=.004*a.tongue*a.jaw;
 const rotations:Record<string,Quaternion>={jaw_probe:axisQuat(0,10*a.jaw),posX_eye_probe:eye,negX_eye_probe:[...eye],posX_ear:axisQuat(2,(a.earPlus>=0?8:12)*a.earPlus),negX_ear:axisQuat(2,-(a.earMinus>=0?8:12)*a.earMinus),posX_mane:axisQuat(1,8*a.mane),negX_mane:axisQuat(1,8*a.mane),rear_mane:axisQuat(1,10*a.mane)};
 return {rotations,nose:NOSE_KEYS.map(k=>a[k]),jaw:correctiveWeights(a.jaw,2),lidPlus:correctiveWeights(a.blinkPlus,4),lidMinus:correctiveWeights(a.blinkMinus,4),tongue:[0,.35*z,z] as [number,number,number]};
}
// Elapsed-time transition; deterministic for a fixed target even when frame cadence changes.
export function createFaceController(initial:Partial<FacePose>={}){let current=sanitizeFace(initial),target={...current};return {getPose:()=>({...current}),setTarget(p:Partial<FacePose>){target=sanitizeFace({...target,...p});},step(dt:number,halfLife=.08){const seconds=Math.max(0,Number.isFinite(dt)?dt:0),h=Number.isFinite(halfLife)&&halfLife>0?halfLife:.08;current=blendFace(current,target,1-Math.pow(.5,seconds/h));return {...current};},reset(p:Partial<FacePose>={}){current=sanitizeFace(p);target={...current};return {...current};}};}
