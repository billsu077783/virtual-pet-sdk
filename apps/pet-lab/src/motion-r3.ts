import {createR2Solver,rollFoot,FOOT_PROFILE,mulQ,durationR2,isR2Mode} from './motion-r2.ts';
import type {R2Mode,Style,HandControls} from './motion-r2.ts';
import {solveLeg,fromTo} from './foot-ik.ts';
import type {Leg,Vec3,Quat} from './foot-ik.ts';
export const EXTRA_MODES=['jump','jump-forward','hop','walk-jump','run-jump','raise-pos','raise-neg','raise-both','grasp-pos','grasp-neg','rake-pos','rake-neg','chop-pos','chop-neg','strike-pos','strike-neg'] as const;
export type MotionMode=R2Mode|typeof EXTRA_MODES[number];
export const REVISED_HANDS=['arm-pos','arm-neg','elbow','wrist','wave-pos','wave-neg','wave-both','reach','hold','raise-pos','raise-neg','raise-both','grasp-pos','grasp-neg','rake-pos','rake-neg','chop-pos','chop-neg','strike-pos','strike-neg'] as const;
export const JUMPS=['jump','jump-forward','hop','walk-jump','run-jump'] as const;
export function isMotionMode(s:string):s is MotionMode{return isR2Mode(s)||EXTRA_MODES.some(m=>m===s);}
export function durationR3(m:MotionMode){if(m==='jump'||m==='jump-forward')return 1.25;if(m==='hop')return 2.4;if(m==='walk-jump')return 3.5;if(m==='run-jump')return 2.4;return isR2Mode(m)?durationR2(m):2.2;}
const cl=(t:number)=>Math.max(0,Math.min(1,t));const sm=(t:number)=>{t=cl(t);return t*t*(3-2*t);};const rad=(d:number)=>d*Math.PI/180;
const add=(a:Vec3,b:Vec3):Vec3=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];const sub=(a:Vec3,b:Vec3):Vec3=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];const scale=(a:Vec3,s:number):Vec3=>[a[0]*s,a[1]*s,a[2]*s];const dot=(a:Vec3,b:Vec3)=>a.reduce((x,v,i)=>x+v*b[i],0);const unit=(v:Vec3)=>scale(v,1/Math.hypot(...v));const cross=(a:Vec3,b:Vec3):Vec3=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const inv=(q:Quat):Quat=>[-q[0],-q[1],-q[2],q[3]];const axis=(i:number,d:number):Quat=>{const q:Quat=[0,0,0,Math.cos(rad(d)/2)];q[i]=Math.sin(rad(d)/2);return q;};const xyz=(x:number,y:number,z:number)=>mulQ(mulQ(axis(2,z),axis(1,y)),axis(0,x));const rotate=(q:Quat,v:Vec3):Vec3=>mulQ(mulQ(q,[...v,0]),inv(q)).slice(0,3) as Vec3;
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
function slerp(a:Quat,b:Quat,t:number):Quat{let d=a.reduce((s,x,i)=>s+x*b[i],0);if(d<0){b=b.map(x=>-x) as Quat;d=-d;}const th=Math.acos(Math.max(-1,Math.min(1,d)));const q=th<1e-5?a.map((x,i)=>mix(x,b[i],t)):a.map((x,i)=>(x*Math.sin((1-t)*th)+b[i]*Math.sin(t*th))/Math.sin(th));return q.map(x=>x/Math.hypot(...q)) as Quat;}
const identity:Quat=[0,0,0,1];
// Arm targets are in the verified bind chest frame. Use a distinct elbow pole for raised vs inward gestures.
function arm(side:number,target:Vec3,pole:Vec3,palm:Vec3,digits:Vec3,weight:number,twist=0){
 const h:Vec3=[side*.2,-.31,.4],e:Vec3=[side*.3,-.43,.51],w:Vec3=[side*.273,-.443,.605];const u=sub(e,h),l=sub(w,e),A=Math.hypot(...u),B=Math.hypot(...l),d=sub(target,h),dir=unit(d),r=Math.min(A+B-.006,Math.max(Math.abs(A-B)+.006,Math.hypot(...d))),along=(A*A-B*B+r*r)/(2*r),n=unit(sub(pole,scale(dir,dot(pole,dir)))),el=add(h,add(scale(dir,along),scale(n,Math.sqrt(Math.max(0,A*A-along*along))))),wr=add(h,scale(dir,r));
 const hq=fromTo(u,sub(el,h));let eq=fromTo(l,sub(wr,el));
 // The original palm faces inward; distal claw axis points inward/down. Align both projected directions.
 const pn:Vec3=unit([-side*.48,0,.88]),pd:Vec3=unit([-side*.65,-.63,-.3545]),pn2=unit(palm),pd2=unit(sub(digits,scale(pn2,dot(digits,pn2))));const align=fromTo(pn,pn2),v=rotate(align,pd),angle=Math.atan2(dot(pn2,cross(v,pd2)),dot(v,pd2))+rad(twist),turn:Quat=[...scale(pn2,Math.sin(angle/2)),Math.cos(angle/2)],wq=mulQ(turn,align);
 const lower=unit(sub(wr,el)),diff=mulQ(wq,inv(eq)),projection=dot(diff.slice(0,3) as Vec3,lower),tw=2*Math.atan2(projection,diff[3]);const twSmall=Math.atan2(Math.sin(tw),Math.cos(tw))*.65;eq=mulQ([...scale(lower,Math.sin(twSmall/2)),Math.cos(twSmall/2)],eq);
 return [slerp(identity,hq,weight),slerp(identity,mulQ(inv(hq),eq),weight),slerp(identity,mulQ(inv(eq),wq),weight)] as const;
}
function pawFlex(side:number,deg:number):Quat{const a=unit([.7,-side*.71,-side*.10]);return [...scale(a,Math.sin(rad(deg)/2)),Math.cos(rad(deg)/2)];}
function pawGesture(mode:MotionMode,t:number,side:number){if(mode.endsWith('-pos')&&side!==1||mode.endsWith('-neg')&&side!==-1)return 0;const e=sm(t/.23)*sm((1-t)/.23),close=sm((t-.30)/.26);if(mode.startsWith('grasp'))return e*mix(-12,31,close);if(mode.startsWith('rake'))return e*mix(-12,24,close);if(mode.startsWith('strike'))return e*mix(-8,26,close);if(mode.startsWith('wave')||mode.startsWith('raise')||mode.startsWith('chop'))return -13*e;if(mode==='hold')return 12*e;return 0;}
function hand(mode:MotionMode,t:number,side:number){const w=sm(t/.23)*sm((1-t)/.23),sign=side,sw=Math.sin(6*Math.PI*(t-.23)),active=mode.endsWith('-pos')?side===1:mode.endsWith('-neg')?side===-1:true;if(!active)return [identity,identity,identity] as const;
 let target:Vec3=[sign*.34,-.20,.49],pole:Vec3=[sign,.1,.3],palm:Vec3=[0,0,1],digits:Vec3=[0,1,0],twist=0;
 if(mode.startsWith('wave')){target=[sign*(.36+.025*sw),-.14+.035*sw,.49];twist=sign*17*sw;}
 else if(mode.startsWith('raise')){target=[sign*.33,-.085,.45];pole=[sign,0,.4];}
 else if(mode==='hold'){target=[sign*.11,-.42,.695];pole=[sign,-.3,.2];palm=[0,0,-1];digits=[-sign,0,0];}
 else if(mode==='reach'){target=[sign*.18,-.33,.66];pole=[sign,-.4,0];palm=[0,0,1];digits=[0,1,0];}
 else if(mode==='elbow'){target=[sign*.32,-.26,.55];palm=[-sign,0,0];digits=[0,1,0];}
 else if(mode==='wrist'){return [identity,identity,xyz(38*sw*w,sign*30*w,sign*25*sw*w)] as const;}
 else if(mode.startsWith('grasp')){target=[sign*.20,-.35,.64];palm=[0,0,1];digits=[0,1,0];twist=sign*35*sm((t-.35)/.28);}
 else if(mode.startsWith('rake')){const f=sm((t-.30)/.38);target=[sign*mix(.36,.19,f),mix(-.18,-.44,f),.58];palm=[0,0,1];digits=[0,1,0];twist=sign*40*f;}
 else if(mode.startsWith('chop')){const f=sm((t-.32)/.32);target=[sign*.32,mix(-.10,-.47,f),mix(.44,.59,f)];palm=[sign,0,0];digits=[0,0,1];}
 else if(mode.startsWith('strike')){const f=sm((t-.30)/.20);target=[sign*mix(.38,.15,f),-.31,mix(.40,.665,f)];pole=[sign,-.2,-.25];palm=[0,0,1];digits=[0,-1,0];}
 else {target=[sign*.43,-.23,.45];palm=[0,0,1];digits=[sign,1,0];}
 return arm(side,target,pole,palm,digits,w,twist);
}
export function createR3Solver(legs:[Leg,Leg],pivot:Vec3,expressiveRun=false,runFlight=false){const base=createR2Solver(legs,pivot),run=expressiveRun?createR2Solver(legs,pivot,FOOT_PROFILE,true,runFlight):base;type Pose=ReturnType<typeof base>;
 function jump(t:number,style:Style,distance:number,height:number):Pose{const p=base('shift',0,style),a=cl((t-.30)/.40),fly=t>.30&&t<.70,arc=4*a*(1-a),crouch=t<.30?-.046*Math.sin(Math.PI*t/.30)**2:t>.70?-.047*Math.sin(Math.PI*(t-.70)/.30)**2:0,roll=t<.30?12*Math.sin(Math.PI*t/.30)**2:t>.70?-7*Math.sin(Math.PI*(t-.70)/.30)**2:10*Math.sin(2*Math.PI*a)*arc;
  const z=distance*sm(a),lift=height*arc,offset:Vec3=[0,lift+crouch,z],pitch=rad(roll),targets=legs.map((l,i)=>rollFoot({position:add(l.ankle,[0,0,z]),yaw:0},pitch,lift+.022*arc,FOOT_PROFILE[i]));
  const solutions=legs.map((l,i)=>solveLeg(l,[0,0,0],sub(targets[i],offset)));const rotations:Record<string,Quat>={...p.rotations,spine_probe:xyz(10*arc-6*crouch/.047,0,0),chest_probe:xyz(7*arc,0,0),neck_probe:xyz(-5*arc,0,0)};
  for(let i=0;i<2;i++){const s=solutions[i],n=i===0?'posX':'negX',sign=i===0?1:-1;rotations[n+'_hip']=s.hipRotation;rotations[n+'_knee']=mulQ(inv(s.hipRotation),s.kneeRotation);rotations[n+'_ankle']=mulQ(inv(s.kneeRotation),axis(0,roll));rotations[n+'_shoulder']=xyz(-38*arc+17*crouch/.047,0,sign*12*arc);rotations[n+'_elbow']=xyz(-24*arc,0,0);rotations[n+'_wrist']=xyz(12*arc,0,0);}
  for(const n of ['base','mid','bend','tip'])rotations['tail_'+n]=xyz(-9*arc-7*crouch/.047,0,0);
  return {...p,offset,center:add(pivot,offset),targets,solutions,rotations,footPitch:[pitch,pitch],lift:[lift,lift],support:[!fly,!fly],airborne:fly,travel:z};}
 return (mode:MotionMode,t:number,style:Style='natural',hands?:[Partial<HandControls>,Partial<HandControls>]):Pose=>{if(!isMotionMode(mode)||!Number.isFinite(t))throw Error('Invalid R3 mode');t=cl(t);const h=style==='gentle'?.13:style==='lively'?.21:.17;let p:Pose;
  if(mode==='jump')p=jump(t,style,0,h);else if(mode==='jump-forward')p=jump(t,style,style==='gentle'?.20:style==='lively'?.36:.28,h);else if(mode==='hop'){p=jump((t===1?1:(t*2)%1),style,0,h*.8);}
  else if(mode==='walk-jump'||mode==='run-jump'){
   const gait=mode==='walk-jump'?'walk':'run',start=gait==='walk'?.41:.36,end=gait==='walk'?.59:.64,prep=start-.10,settle=end+.11,a=cl((t-start)/(end-start)),arc=4*a*(1-a),active=t>start&&t<end;
   p=base(gait,t,style,hands);if(t<=prep||t>=settle)return {...p,duration:durationR3(mode)};const crouch=t>prep&&t<start?-.032*Math.sin(Math.PI*(t-prep)/(start-prep))**2:t>end&&t<settle?-.037*Math.sin(Math.PI*(t-end)/(settle-end))**2:0;
   // Keep the original horizontal path and velocity. Lift both feet and pelvis while retaining the alternating gait phase.
   const lift=h*(gait==='run'?1.15:1)*arc,offset=add(p.offset,[0,lift+crouch,0]),targets=p.targets.map(x=>add(x,[0,lift+.015*arc,0])),solutions=legs.map((l,i)=>solveLeg(l,[0,0,0],sub(targets[i],offset))),rotations={...p.rotations};
   for(let i=0;i<2;i++){const n=i===0?'posX':'negX',s=solutions[i];rotations[n+'_hip']=s.hipRotation;rotations[n+'_knee']=mulQ(inv(s.hipRotation),s.kneeRotation);rotations[n+'_ankle']=mulQ(inv(s.kneeRotation),axis(0,p.footPitch[i]*180/Math.PI));rotations[n+'_shoulder']=mulQ(rotations[n+'_shoulder'],xyz(-19*arc,0,0));rotations[n+'_elbow']=mulQ(rotations[n+'_elbow'],xyz(-12*arc,0,0));}
   for(const n of ['base','mid','bend','tip'])rotations['tail_'+n]=mulQ(rotations['tail_'+n],xyz(-5*arc-6*crouch/.037,0,0));
   p={...p,offset,center:add(pivot,offset),targets,solutions,rotations,support:active?[false,false]:p.support,lift:p.lift.map(x=>x+lift),airborne:active||p.airborne};
  }
  else if(REVISED_HANDS.some(m=>m===mode)){p=base('shift',0,style);for(let i=0;i<2;i++){const n=i===0?'posX':'negX',q=hand(mode,t,i===0?1:-1);p.rotations[n+'_shoulder']=q[0];p.rotations[n+'_elbow']=q[1];p.rotations[n+'_wrist']=q[2];p.rotations[n+'_paw_curl']=pawFlex(i===0?1:-1,pawGesture(mode,t,i===0?1:-1));}}
  else if(isR2Mode(mode))p=(mode==='run'?run:base)(mode,t,style,hands);else throw Error('Unimplemented R3 mode');return {...p,duration:durationR3(mode)};
 };
}
