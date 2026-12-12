// FMC97 finite coordinated greeting intent. Targets only; no runtime admission.
import {sampleTailImpulse} from './fmc95-tail-inertia.mjs';
export function sampleGreeting({time,side='posX',strength=1}){
 if(!Number.isFinite(time)||time<0||time>2||!['posX','negX'].includes(side)||!Number.isFinite(strength)||strength<0||strength>1)throw Error('Invalid greeting input');
 const sign=side==='posX'?1:-1;
 const e=time===0||time===2?0:Math.sin(Math.PI*time/2)**2*strength;
 return {arm:{kind:'wave',side,time,weight:.45*strength},root:[-sign*.012*e,-.008*e,0],pelvis:[0,0,-sign*3*e],spine:[3*e,0,sign*3*e],chest:[0,sign*3*e,0],headWorld:[0,sign*8*e,-sign*5*e],tail:sampleTailImpulse({time,events:[{time:.24,strength:sign*.45*strength},{time:.84,strength:-sign*.35*strength}]}),support:['posX','negX'],admitted:false};
}
