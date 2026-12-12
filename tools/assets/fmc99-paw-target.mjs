// FMC99 wrist-position intent in neutral shoulder-parent reference coordinates.
// Targets are diagnostic requests, not certified reachable or collision-free.
import {sampleUpperIntent} from './fmc98-upper-intents.mjs';
export function samplePawTarget({kind,time,strength=1}){
 if(!['raise','hug'].includes(kind))throw Error('Invalid paw intent');
 const r=sampleUpperIntent({kind,time,strength});
 const e=time===0||time===2?0:Math.sin(Math.PI*time/2)**2*strength;
 const delta=kind==='raise'?[.065*.45,.27*.45,-.035*.45]:[-.145*.45,.025*.45,.055*.45];
 return {...r,wristOffsets:{posX:delta.map(v=>v*e),negX:delta.map((v,i)=>v*e*(i===0?-1:1))},admitted:false};
}
