import {solveLeg} from './foot-ik.ts';
import type {Leg,Vec3,Quat} from './foot-ik.ts';
export const STYLES=['gentle','natural','lively'] as const;
export type Style=typeof STYLES[number];
export const HAND_MODES=['arm-pos','arm-neg','elbow','wrist','wave-pos','wave-neg','wave-both','reach','hold'] as const;
export const R2_MODES=['shift','step','turn-neg','turn-pos','sequence-neg','sequence-pos','walk','route-neg','route-pos','run','walk-run',...HAND_MODES] as const;
export type R2Mode=typeof R2_MODES[number];
export type HandControls={swing:number;raise:number;elbow:number;wrist:number};
export type FootProfile={hull:[number,number][];heel:number;toe:number};
export const FOOT_PROFILE: [FootProfile,FootProfile]=[
 {hull:[[-.070518,.141023],[-.070439,-.000773],[-.070369,-.076787],[-.070226,-.100411],[-.070210,-.102978],[-.066939,-.112406],[-.052290,-.120743],[-.069885,.232226],[-.066798,.245108],[-.054928,.247906]],heel:-.103,toe:.232},
 {hull:[[-.070562,.161904],[-.070464,-.037108],[-.070395,-.100272],[-.070143,-.105924],[-.060053,-.117953],[-.042117,-.125217],[-.070175,.230069],[-.069606,.236581],[-.063363,.247122]],heel:-.106,toe:.230}
];
const rad=(a:number)=>a*Math.PI/180;
const clamp=(v:number,a=0,b=1)=>Math.min(b,Math.max(a,v));
const smooth=(v:number)=>{const t=clamp(v);return t*t*(3-2*t);};
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const add=(a:Vec3,b:Vec3):Vec3=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const sub=(a:Vec3,b:Vec3):Vec3=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const lerp=(a:Vec3,b:Vec3,t:number):Vec3=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];
const tangent=(a:number,b:number)=>a*b>0?2*a*b/(a+b):0;
// Shared Hermite boundary tangents avoid stopping the pelvis at every step.
function pathValue(stages:Stage[],i:number,u:number,get:(s:Stage)=>[number,number]){const st=stages[i],dt=st.end-st.start,[a,b]=get(st),s=(b-a)/dt;const slope=(k:number)=>{const t=stages[k];if(!t)return 0;const [v,w]=get(t);return (w-v)/(t.end-t.start);};const m0=tangent(slope(i-1),s)*dt,m1=tangent(s,slope(i+1))*dt;return (2*u**3-3*u*u+1)*a+(u**3-2*u*u+u)*m0+(-2*u**3+3*u*u)*b+(u**3-u*u)*m1;}
const ry=(p:Vec3,a:number):Vec3=>[p[0]*Math.cos(a)+p[2]*Math.sin(a),p[1],-p[0]*Math.sin(a)+p[2]*Math.cos(a)];
const axis=(k:number,a:number):Quat=>{const q:Quat=[0,0,0,Math.cos(a/2)];q[k]=Math.sin(a/2);return q;};
export const mulQ=(a:Quat,b:Quat):Quat=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
const inverse=(q:Quat):Quat=>[-q[0],-q[1],-q[2],q[3]];
const xyz=(x:number,y:number,z:number)=>mulQ(mulQ(axis(2,rad(z)),axis(1,rad(y))),axis(0,rad(x)));
const zero:HandControls={swing:0,raise:0,elbow:0,wrist:0};
const bounded=(x:number|undefined)=>clamp(Number.isFinite(x)?x!:0,-1,1);
export function handRotation(side:number,p:Partial<HandControls>){const v=[bounded(p.swing),bounded(p.raise),bounded(p.elbow),bounded(p.wrist)],scale=Math.min(1,1.25/Math.max(1e-9,Math.hypot(...v))),[swing,raise,elbow,wrist]=v.map(x=>x*scale);return [xyz(25*swing,0,side*40*raise),xyz(-26*elbow,0,side*7*elbow),xyz(24*wrist,0,side*9*wrist)] as const;}
const configs={gentle:{stride:.075,lift:.034,turnLift:.033,roll:8,arm:.35,runStride:.105,runLift:.060},natural:{stride:.090,lift:.049,turnLift:.043,roll:11,arm:.55,runStride:.125,runLift:.078},lively:{stride:.105,lift:.065,turnLift:.055,roll:14,arm:.78,runStride:.140,runLift:.093}} as const;
type Mark={position:Vec3;yaw:number};
type Swing={side:number;start:number;end:number;from:Mark;to:Mark;height:number;roll:number;run:boolean;extra:number};
type Track={stages:Stage[];swings:Swing[];duration:number;tail:number[][]};
type Stage={start:number;end:number;from:Vec3;to:Vec3;yaw0:number;yaw1:number;side:number;run:boolean;kind:'walk'|'turn'|'step'};
const isHand=(m:R2Mode)=>HAND_MODES.some(x=>x===m);
export const isR2Mode=(m:string):m is R2Mode=>R2_MODES.some(x=>x===m);
export function durationR2(mode:R2Mode){if(mode==='shift'||mode==='step')return 2;if(isHand(mode))return 2.2;if(mode==='walk')return 3.5;if(mode==='run')return 2.4;if(mode==='walk-run')return 5.9;if(mode.startsWith('turn-'))return 1.8;if(mode.startsWith('sequence-'))return 4.2;return 7.7;}
// Convert an ankle pose into a rolling sole pose. Flat stance keeps ankle translation fixed.
// Vertical support uses the lower hull of the actual rigid V6.2 sole, not an arbitrary foot height.
export function rollFoot(mark:Mark,pitch:number,lift:number,profile:FootProfile){
 const c=Math.cos(pitch),s=Math.sin(pitch),floor=Math.min(...profile.hull.map(p=>p[0])),low=Math.min(...profile.hull.map(([y,z])=>c*y-s*z));
 const z=pitch>=0?profile.toe:profile.heel;
 const dz=z-(s*floor+c*z);return add(mark.position,ry([0,floor-low+lift,dz],mark.yaw));
}
function footPose(s:Swing,time:number,profile:FootProfile){
 const t=clamp((time-s.start)/(s.end-s.start)),start=s.run?.09:.15,end=s.run?.91:.85,a=clamp((t-start)/(end-start)),progress=smooth(a);
 const mark:Mark={position:lerp(s.from.position,s.to.position,progress),yaw:mix(s.from.yaw,s.to.yaw,progress)};
 // Push off on toes, swing with a coordinated ankle, prepare heel contact, then settle.
 const knots=[0,start,.44,end,1],angles=[0,s.roll,s.roll*.28,-s.roll*.70,0];let k=0;while(k<3&&t>knots[k+1])k++;
 const pitch=rad(mix(angles[k],angles[k+1],smooth((t-knots[k])/(knots[k+1]-knots[k]))));
 const lift=s.height*Math.sin(Math.PI*a)**2;
 if(s.extra)mark.position=add(mark.position,ry([0,0,s.extra*Math.sin(Math.PI*a)**2],mark.yaw));
 return {target:rollFoot(mark,pitch,lift,profile),pitch,yaw:mark.yaw,support:a===0||a===1,lift,mark};
}
function handPose(mode:R2Mode,t:number,side:number):HandControls{
 const e=Math.sin(Math.PI*t)**2,w=Math.sin(6*Math.PI*t),on=mode.endsWith('-pos')?side===1:mode.endsWith('-neg')?side===-1:true;if(!on)return {...zero};
 if(mode==='elbow')return {...zero,elbow:e*.85};
 if(mode==='wrist')return {...zero,wrist:e*w};
 if(mode==='reach')return {swing:-.65*e,raise:.12*e,elbow:-.35*e,wrist:-.4*e};
 if(mode==='hold')return {swing:-.15*e,raise:-.22*e,elbow:.55*e,wrist:.15*e};
 if(mode.startsWith('wave'))return {swing:-.48*e,raise:.64*e,elbow:.50*e,wrist:.75*e*w};
 return {swing:-.55*e,raise:.8*e,elbow:.25*e,wrist:0};
}
export function createR2Solver(legs:[Leg,Leg],pivot:Vec3,profiles: [FootProfile,FootProfile]=FOOT_PROFILE,expressiveRun=false,runFlight=false){
 const cache=new Map<string,Track>();
 function plan(mode:R2Mode,style:Style){const key=mode+style,cached=cache.get(key);if(cached)return cached;
  const c=configs[style],stages:Stage[]=[],swings:Swing[]=[],feet:Mark[]=legs.map(l=>({position:l.ankle,yaw:0}));let center:Vec3=[0,0,0],yaw=0,time=0,stepIndex=0;
  const segment=(kind:'walk'|'turn'|'step',count:number,inc:number,sec:number,run=false,catchUp=true)=>{for(let i=0;i<count;i++){
   const side=stepIndex++%2,from=center,yaw0=yaw,advance=i<count-1||!catchUp;
   if(advance){if(kind==='turn')yaw+=inc;else if(kind==='walk')center=add(center,ry([0,0,inc],yaw));}
   const to:Mark={position:add(add(pivot,center),ry(sub(legs[side].ankle,pivot),yaw)),yaw};
   const start=time,end=time+sec;stages.push({start,end,from,to:center,yaw0,yaw1:yaw,side,run,kind});
   // Overlapping swings produce two real flight intervals per running cycle; start/end at rest.
   const overlap=run?.23*sec:0;swings.push({side,start:start-(run&&i>0?overlap:0),end:end+(run&&i<count-1?overlap:0),from:feet[side],to,height:kind==='turn'?c.turnLift:run?c.runLift*(expressiveRun&&mode==='run'?1.35:1):c.lift,roll:c.roll*(run?1.35:1),run,extra:kind==='step'?.028:0});feet[side]=to;time=end;
  }};
  if(mode==='step')segment('step',2,0,1);
  else if(mode==='walk')segment('walk',7,c.stride,.5);
  else if(mode==='run')segment('walk',7,c.runStride,2.4/7,true);
  else if(mode==='walk-run'){segment('walk',7,c.stride,.5,false,false);segment('walk',7,c.runStride,2.4/7,true);}
  else if(mode.startsWith('turn-'))segment('turn',3,rad(mode.endsWith('neg')?-15:15),.6);
  else if(mode.startsWith('sequence-')||mode.startsWith('route-')){segment('turn',7,rad(mode.endsWith('neg')?-15:15),.6);if(mode.startsWith('route-'))segment('walk',7,c.stride,.5);}
  // Deterministic critical damping; same result when seeking or playing. No wall-clock state.
  const tail:number[][]=[[0,0,0,0]],count=Math.max(1,Math.ceil(time*120)),dt=time/count,velocity=[0,0,0,0],omega=[14,12,10,8];
  for(let n=1;n<=count&&stages.length;n++){const at=(n-.5)*dt,k=stages.findIndex(s=>at<s.end),st=stages[Math.max(0,k)],u=clamp((at-st.start)/(st.end-st.start)),sway=(st.side===0?-1:1)*Math.sin(Math.PI*u)**2,turn=(st.yaw1-st.yaw0)/(st.end-st.start),target=(sway*(st.run?(expressiveRun&&mode==='run'?12:8):5)-turn*12*Math.sin(Math.PI*u)**2);const last=tail[tail.length-1];tail.push(last.map((x,i)=>{const w=omega[i],g=target*(1-i*.15),d=x-g,c=velocity[i]+w*d,e=Math.exp(-w*dt);velocity[i]=(velocity[i]-w*c*dt)*e;return g+(d+c*dt)*e;}));}
  const p={stages,swings,duration:time,tail};cache.set(key,p);return p;
 }
 return (mode:R2Mode,phase:number,style:Style='natural',hands?:[Partial<HandControls>,Partial<HandControls>])=>{
  if(!isR2Mode(mode)||!Number.isFinite(phase)||!STYLES.includes(style))throw Error('Invalid motion R2 input');
  const t=clamp(phase),c=configs[style],p=plan(mode,style),time=t*p.duration;let offset:Vec3=[0,0,0],yaw=0,side=0,run=false,step=0,u=0,env=0,sway=0,bob=0,lean=0;
  const feet=legs.map(l=>({target:l.ankle,pitch:0,yaw:0,support:true,lift:0,mark:{position:l.ankle,yaw:0}}));
  if(p.stages.length){const st=p.stages.find(s=>time<s.end)??p.stages[p.stages.length-1];step=p.stages.indexOf(st);u=clamp((time-st.start)/(st.end-st.start));side=st.side;run=st.run;
   yaw=pathValue(p.stages,step,u,s=>[s.yaw0,s.yaw1]);offset=[0,1,2].map(i=>pathValue(p.stages,step,u,s=>[s.from[i],s.to[i]])) as Vec3;env=Math.sin(Math.PI*u)**2;sway=(side===0?-1:1)*env;
   for(let i=0;i<2;i++){for(const swing of p.swings){if(swing.side!==i||time<swing.start)continue;feet[i]=footPose(swing,time,profiles[i]);}}
   const settle=smooth(time/.25)*smooth((p.duration-time)/.25);const minLift=Math.min(feet[0].lift,feet[1].lift);const expressive=expressiveRun&&mode==='run';bob=Math.min(expressive?.050:.035,minLift*(expressive?.95:.7));
   const blend=mode==='walk-run'?smooth((time-3.2)/.6):run?1:0,turnBlend=mode.startsWith('route-')?smooth((time-3.95)/.5):st.kind==='turn'?0:1;
   const down=mix(.009,expressive?.023:.017,blend)+(expressive?.011:.009)*env;offset=add(offset,ry([sway*mix(.023,.013,blend),-down*settle+bob,0],yaw));lean=mix(mix(2,4,turnBlend),expressive?15:11,blend)*settle;
  }else if(mode==='shift'){env=Math.sin(Math.PI*t)**2;sway=Math.sin(2*Math.PI*t)*env;offset=[.040*sway,-.044*env,0];}
  // Cap upward pelvis motion by the available reach of both legs; keep a flexion margin.
  if(p.stages.length){let cap=Infinity;for(let i=0;i<2;i++){const h=add(add(pivot,offset),ry(sub(legs[i].hip,pivot),yaw)),f=feet[i].target,L=Math.hypot(...sub(legs[i].knee,legs[i].hip))+Math.hypot(...sub(legs[i].ankle,legs[i].knee))-.006;const d=(h[0]-f[0])**2+(h[2]-f[2])**2;cap=Math.min(cap,f[1]+Math.sqrt(Math.max(0,L*L-d))-legs[i].hip[1]);}offset[1]=Math.min(offset[1],cap);}
  // Diagnostic common vertical displacement during the existing double-flight window.
  // Preserve both support targets and relative IK geometry; never lift a planted foot.
  if(expressiveRun&&runFlight&&mode==='run'&&feet.every(f=>!f.support)){
   const active=p.swings.filter(s=>time>s.start+.09*(s.end-s.start)&&time<s.start+.91*(s.end-s.start));
   if(active.length===2){const first=Math.max(...active.map(s=>s.start+.09*(s.end-s.start))),last=Math.min(...active.map(s=>s.start+.91*(s.end-s.start)));
    const h=.045*Math.sin(Math.PI*clamp((time-first)/(last-first)))**2;
    offset[1]+=h;for(const foot of feet){foot.target=add(foot.target,[0,h,0]);foot.lift+=h;}
   }
  }
  const center=add(pivot,offset),solutions=legs.map((l,i)=>solveLeg(l,[0,0,0],add(pivot,ry(sub(feet[i].target,center),-yaw))));
  const rotations:Record<string,Quat>={pelvis_probe:axis(1,yaw),spine_probe:xyz(lean*.45,0,-sway*3),chest_probe:xyz(lean*.55,0,-sway*2),neck_probe:xyz(-lean*.30,0,sway*2)};
  const arm=Math.sqrt(env)*c.arm*(run?1.25:1);for(let i=0;i<2;i++){const sign=i===0?1:-1,n=i===0?'posX':'negX',s=solutions[i],q=s.hipRotation,k=s.kneeRotation;rotations[n+'_hip']=q;rotations[n+'_knee']=mulQ(inverse(q),k);rotations[n+'_ankle']=mulQ(inverse(k),mulQ(axis(1,feet[i].yaw-yaw),axis(0,feet[i].pitch)));
   const h=isHand(mode)?handPose(mode,t,sign):{swing:(i===side?1:-1)*arm,raise:.14*env,elbow:.32*env*(run?1.5:1),wrist:(i===side?1:-1)*.18*env};const m=hands?.[i];const hp:HandControls={swing:clamp(h.swing+bounded(m?.swing),-1,1),raise:clamp(h.raise+bounded(m?.raise),-1,1),elbow:clamp(h.elbow+bounded(m?.elbow),-1,1),wrist:clamp(h.wrist+bounded(m?.wrist),-1,1)};
   const r=handRotation(sign,hp);rotations[n+'_shoulder']=r[0];rotations[n+'_elbow']=r[1];rotations[n+'_wrist']=r[2];}
  const ix=t*(p.tail.length-1),lo=Math.floor(ix),hi=Math.min(p.tail.length-1,lo+1),fade=smooth((p.duration-time)/.20);
  ['base','mid','bend','tip'].forEach((n,i)=>rotations['tail_'+n]=xyz(-lean*.15,p.stages.length?mix(p.tail[lo][i],p.tail[hi][i],ix-lo)*fade:sway*5*(1-i*.15),0));
  return {offset,yaw,center,targets:feet.map(f=>f.target),support:feet.map(f=>f.support),footYaw:feet.map(f=>f.yaw),footPitch:feet.map(f=>f.pitch),lift:feet.map(f=>f.lift),solutions,rotations,travel:Math.hypot(offset[0],offset[2]),stage:step,airborne:feet.every(f=>!f.support),duration:durationR2(mode)};
 };
}
