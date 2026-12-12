// FMC98 finite coordinated upper-body action targets; diagnostic only.
import {sampleGreeting} from './fmc97-greeting.mjs';
import {sampleTailImpulse} from './fmc95-tail-inertia.mjs';
export function sampleUpperIntent({kind,time,strength=1}){
 if(!['waveNeg','raise','hug'].includes(kind)||!Number.isFinite(time)||time<0||time>2||!Number.isFinite(strength)||strength<0||strength>1)throw Error('Invalid upper intent');
 if(kind==='waveNeg')return {...sampleGreeting({time,side:'negX',strength}),kind};
 const e=time===0||time===2?0:Math.sin(Math.PI*time/2)**2*strength;
 const raise=kind==='raise';
 return {kind,arm:{kind,side:'both',time,weight:(raise?.40:.35)*strength},root:[0,-(raise?.006:.012)*e,0],pelvis:[(raise?-2:2)*e,0,0],spine:[(raise?-3:4)*e,0,0],chest:[(raise?-2:2)*e,0,0],headWorld:[(raise?8:-8)*e,0,0],tail:sampleTailImpulse({time,events:[]}),support:['posX','negX'],admitted:false};
}
export function sampleUpperSequence({time}){
 if(!Number.isFinite(time)||time<0||time>6)throw Error('Invalid sequence time');
 const raw=time*25,f=Math.abs(raw-Math.round(raw))<1e-9?Math.round(raw):raw;
 const phase=Math.min(2,Math.floor(f/50));
 return sampleUpperIntent({kind:['waveNeg','raise','hug'][phase],time:(f-phase*50)/25});
}
