// FMC100 phase-synchronous shoulder, elbow, wrist and distal-tail overlay.
// Keeps FMC86 contact schedule and root trajectory. Diagnostic only.
import {sampleRunTransition} from './fmc86-run-refinement.mjs';
const boundaries=[0,16,28,38,48,58,68,80,92];
export function sampleCoordinatedGait({time,restAnkles}){
 const r=sampleRunTransition({time,restAnkles});
 const raw=time*25,f=Math.abs(raw-Math.round(raw))<1e-9?Math.round(raw):raw;
 let phase=0;while(phase<7&&f>=boundaries[phase+1])phase++;
 const u=(f-boundaries[phase])/(boundaries[phase+1]-boundaries[phase]);
 const b=u<=0||u>=1?0:Math.sin(Math.PI*u)**2;
 const sign=phase%2===0?-1:1;
 const ramp=f<=28||f>=68?0:Math.min(1,(f-28)/5,(68-f)/5),env=ramp*ramp*(3-2*ramp);
 const arm={};
 for(const [s,k] of [['posX',1],['negX',-1]])arm[s]={shoulderX:k*sign*b*(4+8*env),elbowX:-k*sign*b*(2+3*env),wristX:k*sign*b*(1+2*env)};
 return {...r,bodyDegrees:{...r.bodyDegrees,shoulderPosX:arm.posX.shoulderX,shoulderNegX:arm.negX.shoulderX,tailBendYaw:sign*2*b,tailTipYaw:sign*b},armDegrees:arm,admitted:false};
}
