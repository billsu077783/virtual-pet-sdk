// FMC103 finite walk-run-leap-recovery path with continuous contact schedule.
// Kinematic targets, not dynamics or general runtime admission.
import {sampleLandingFeedback} from './fmc87-jump-targets.mjs';
import {sampleTailImpulse} from './fmc95-tail-inertia.mjs';
const fs=[0,16,28,38,48,58,68,72,86,96,106,118];
const z=[0,.04,.12,.215,.325,.435,.545,.60,.82,.95,1.06,1.12];
const v=[0,.125,.205,.275,.275,.275,.32,.38,.34,.30,.15,0];
const steps={posX:[[0,16,.08,.06],[28,38,.27,.076],[45,58,.49,.076],[65,86,.84,.055],[96,106,1.12,.06]],negX:[[16,28,.16,.06],[35,48,.38,.076],[55,68,.60,.076],[72,86,.87,.173],[86,96,1,.065],[106,118,1.12,.04]]};
const bump=u=>u<=0||u>=1?0:Math.sin(Math.PI*u)**2;
const smooth=u=>u*u*(3-2*u);
const sides=['posX','negX'];
const vec=a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite);
export function sampleContinuousLeap({time,restAnkles}){
 if(!Number.isFinite(time)||time<0||time>118/25||!sides.every(s=>vec(restAnkles?.[s])))throw Error('Invalid leap input');
 const raw=time*25,f=Math.abs(raw-Math.round(raw))<1e-9?Math.round(raw):raw;
 let p=0;while(p<fs.length-2&&f>=fs[p+1])p++;
 const u=(f-fs[p])/(fs[p+1]-fs[p]),dt=(fs[p+1]-fs[p])/25,e=bump(u),sgn=p%2===0?-1:1;
 const forward=(2*u**3-3*u*u+1)*z[p]+(u**3-2*u*u+u)*v[p]*dt+(-2*u**3+3*u*u)*z[p+1]+(u**3-u*u)*v[p+1]*dt;
 const release=[35,45,55,65].find(k=>f>k&&f<k+3);
 const shortAir=release!==undefined?bump((f-release)/3):0,leap=bump((f-72)/14),prep=bump((f-68)/4),down=bump((f-86)/10);
 const landed=f>=86&&f<=96?sampleLandingFeedback({elapsed:(f-86)/25,duration:.4,impact:.7,contact:true}):null;
 let y;
 if(p>=2&&p<=5){const start=fs[p],r=fs[p+1]-3;y=f<=r?-.014*bump((f-start)/(r-start)):.056*shortAir;}
 else if(p===6)y=-.022*prep;else if(p===7)y=.145*leap;else if(p===8)y=-(landed?.rootCompression??0);else y=-.012*e;
 const feet={},support=[];
 for(const s of sides){
  let prev=0,travel=0,lift=0,on=true;
  for(const [start,end,d,h] of steps[s]){
   if(f>=end){prev=d;travel=prev;continue}
   if(f<=start){travel=prev;break}
   const q=(f-start)/(end-start);travel=prev+(d-prev)*smooth(q);lift=h*bump(q);on=false;break;
  }
  if(on)support.push(s);
  lift+=.031*shortAir+(s==='posX'?.14*leap:0);
  const a=restAnkles[s];feet[s]={world:[a[0],a[1]+lift,a[2]+travel],yaw:0};
 }
 const env=smooth(Math.max(0,Math.min(1,(f-28)/5,(106-f)/12)));
 const phaseArm=p<=5||p>=8?sgn*e:0;
 const arm={};
 for(const [s,k] of [['posX',1],['negX',-1]])arm[s]={shoulderX:k*phaseArm*(4+8*env)-4*prep-8*leap+3*down,elbowX:-k*phaseArm*(2+3*env)+3*prep+6*leap+4*down,wristX:k*phaseArm*(1+2*env)-2*leap-2*down};
 const tail=sampleTailImpulse({time,events:[{time:86/25,strength:.45}]});
 return {root:[(p<=5||p>=8?sgn*.008*e:0),y,forward],rootYaw:0,feet,support,flight:support.length===0,arm,bodyDegrees:{spinePitch:6*env+3*prep-2*leap,spineRoll:sgn*2*e,chestPitch:3*env+2*prep,chestRoll:-sgn*e,headPitch:-4*env-2*prep,headRoll:-sgn*1.5*e,tailPitch:-5*prep+3*leap-3*down},tailYaw:tail.angles.map((a,i)=>a+sgn*e*[4,2,2,1][i]),landingMorphWeight:landed?.weight??0,admitted:false};
}
