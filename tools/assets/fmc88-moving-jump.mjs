// FMC88 finite moving jump diagnostics. Not a runtime locomotion or collision solver.
import {sampleLandingFeedback} from './fmc87-jump-targets.mjs';
const configs={
 walk:{frames:[0,16,28,42,54,66,80],z:[0,.04,.115,.31,.405,.46,.48],v:[0,.13,.21,.21,.16,.09,0],steps:{posX:[[0,16,.08,.045],[28,42,.31,.15],[42,54,.45,.045],[66,80,.48,.035]],negX:[[16,28,.15,.045],[28,42,.38,.15],[54,66,.48,.045]]},height:.12,impact:.55},
 run:{frames:[0,12,22,36,46,56,68],z:[0,.05,.14,.37,.48,.55,.58],v:[0,.19,.29,.29,.23,.12,0],steps:{posX:[[0,12,.10,.06],[19,22,.10,.035],[22,36,.39,.173],[46,56,.58,.065]],negX:[[12,22,.18,.065],[22,36,.43,.173],[36,46,.52,.065],[56,68,.58,.04]]},height:.145,impact:.70}
};
const sides=['posX','negX'],vec=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
const bump=u=>u<=0||u>=1?0:Math.sin(Math.PI*u)**2;
export function sampleMovingJump({mode,time,restAnkles,offset=0}){
 if(!Object.hasOwn(configs,mode)||!Number.isFinite(time)||time<0||!Number.isFinite(offset)||!sides.every(s=>vec(restAnkles?.[s])))throw Error('Invalid jump inputs');
 const c=configs[mode],fs=c.frames,raw=time*25,t=Math.abs(raw-Math.round(raw))<1e-9?Math.round(raw):raw;
 if(t>fs[6])throw Error('Invalid jump time');
 let p=0;while(p<5&&t>=fs[p+1])p++;
 const u=(t-fs[p])/(fs[p+1]-fs[p]),dur=(fs[p+1]-fs[p])/25,env=bump(u),sign=p<3?1:-1;
 const z=(2*u**3-3*u*u+1)*c.z[p]+(u**3-2*u*u+u)*c.v[p]*dur+(-2*u**3+3*u*u)*c.z[p+1]+(u**3-u*u)*c.v[p+1]*dur;
 const y=p===2?c.height*env:p===3?-.06*c.impact*env:mode==='run'&&p===1?(t<=19?-.012*bump((t-12)/7):.024*bump((t-19)/3)):-.012*env;
 const feet={},support=[];
 for(const s of sides){
  let prev=0,target=0,lift=0,on=true;
  for(const [start,end,d,h] of c.steps[s]){
   if(t>=end){prev=d;target=prev;continue}
   if(t<=start){target=prev;break}
   const q=(t-start)/(end-start),e=q*q*(3-2*q);
   target=prev+(d-prev)*e;lift=h*bump(q);on=false;break;
  }
  if(on)support.push(s);
  const a=restAnkles[s];feet[s]={world:[a[0],a[1]+lift,a[2]+offset+target],yaw:0};
 }
 const landing=p===3?sampleLandingFeedback({elapsed:(t-fs[p])/25,duration:dur,impact:c.impact,contact:support.length>0}):null;
 return {root:[0,y,offset+z],rootYaw:0,feet,support,flight:support.length===0,
  bodyDegrees:{spinePitch:sign*3*env,chestPitch:sign*2*env,headPitch:-sign*2*env,tailBasePitch:-sign*6*env,tailMidPitch:-sign*3*env,shoulderPosX:-sign*6*env,shoulderNegX:-sign*6*env},
  physicalRequests:landing?.active?{landing}:{},admitted:false};
}
