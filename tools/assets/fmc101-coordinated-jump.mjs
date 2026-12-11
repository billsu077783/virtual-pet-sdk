// FMC101 coordinated moving jump and explicit landing feedback. Diagnostic only.
import {sampleMovingJump} from './fmc88-moving-jump.mjs';
import {sampleTailImpulse} from './fmc95-tail-inertia.mjs';
const bump=u=>u<=0||u>=1?0:Math.sin(Math.PI*u)**2;
export function sampleCoordinatedJump({mode,time,restAnkles,offset=0}){
 const r=sampleMovingJump({mode,time,restAnkles,offset});
 const f=time*25,start=mode==='walk'?28:22,land=start+14,recover=mode==='walk'?54:46;
 const prep=bump((f-(start-12))/12),air=bump((f-start)/14),down=bump((f-land)/(recover-land));
 const tail=sampleTailImpulse({time,events:[{time:land/25,strength:mode==='walk'?.35:.45}]});
 return {...r,armOverlay:{shoulderX:-4*prep-8*air+3*down,elbowX:3*prep+6*air+4*down,wristX:-2*air-2*down},tailYaw:tail.angles,tailActive:tail.active,landingMorphWeight:r.physicalRequests.landing?.weight??0,admitted:false};
}
