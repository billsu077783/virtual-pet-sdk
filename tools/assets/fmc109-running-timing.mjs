// FMC109 bounded running timing refinement. Finite diagnostic, not a runtime gait solver.
import {sampleCoordinatedGait} from './fmc100-coordinated-gait.mjs';
const events=[0,16,28,38,48,58,68,80,92],takeoff=[0,16,28,35,45,55,65,80,92];
const sides=['posX','negX'];
const bump=u=>u<=0||u>=1?0:Math.sin(Math.PI*u)**2;
const shaped=(u,p)=>u<=0||u>=1?0:Math.sin(Math.PI*.5*(u<=p?u/p:(1-u)/(1-p)))**2;
export function sampleRunningTiming({time,restAnkles}){
 const base=sampleCoordinatedGait({time,restAnkles});
 const raw=time*25,f=Math.abs(raw-Math.round(raw))<1e-9?Math.round(raw):raw;
 let phase=0;while(phase<7&&f>=events[phase+1])phase++;
 const u=(f-events[phase])/(events[phase+1]-events[phase]),b=bump(u),sign=phase%2===0?-1:1;
 const run=phase>=2&&phase<=5,release=takeoff[phase+1];
 const root=[...base.root],feet={};
 if(run&&f<=release)root[1]=-.014*shaped((f-events[phase])/(release-events[phase]),.40);
 for(const [j,s] of sides.entries()){
  const world=[...base.feet[s].world];
  for(let i=3;i<=6;i++){
   if((i-1)%2!==j)continue;
   const start=takeoff[i-1],end=events[i];
   if(f>start&&f<end){const q=(f-start)/(end-start);world[1]+=.076*(shaped(q,.46)-bump(q));break;}
  }
  feet[s]={...base.feet[s],world};
 }
 const ramp=f<=28||f>=68?0:Math.min(1,(f-28)/5,(68-f)/5),env=ramp*ramp*(3-2*ramp);
 const swing=sign*Math.cos(Math.PI*u)*env,walk=sign*b*(1-env),lift=b*env;
 const armDegrees={};for(const [s,k] of [['posX',1],['negX',-1]])armDegrees[s]={shoulderX:k*(4*walk+12*swing),elbowX:-k*(2*walk+5*swing),wristX:k*(walk+3*swing)};
 const bodyDegrees={...base.bodyDegrees,spinePitch:6*env+2*lift,headPitch:-4*env-lift,shoulderPosX:armDegrees.posX.shoulderX,shoulderNegX:armDegrees.negX.shoulderX,tailBendYaw:2*walk+2.5*swing,tailTipYaw:walk+2*swing};
 return {...base,root,feet,bodyDegrees,armDegrees,admitted:false};
}
