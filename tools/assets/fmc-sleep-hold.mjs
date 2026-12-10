// FMC74: sleep hold overlay for the exact FMC72 compact development layout.
// Only breath and eyelid channels change; no artificial inertial trigger.
// All times in seconds. This is an offline diagnostic envelope, not a
// production sleep state machine or a face/collision admission.
const BODY_TAIL=['FMC_breath','FMC_crouchSupport','FMC_straightRound','FMC65_supine_F2','FMC69_contact_supine','FMC69_contact_side','FMC69_contact_prone','FMC70_supineLumbar','FMC70_sideHeadChest'];
const LIDS=['lid_overlay_+1','lid_overlay_-1'];
const profiles=Object.freeze({supine:.22,side:.22,prone:.18});
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
function valid(v,n){return Array.isArray(v)&&v.length===n&&v.every(x=>Number.isFinite(x)&&x>=0&&x<=1);}
export function sampleSleepHold({kind,time}){
 if(!Object.hasOwn(profiles,kind)||!Number.isFinite(time)||time<0||time>6)throw Error('Invalid sleep hold');
 const boundary=time===0||time===6;
 const closure=boundary?0:(.65*smooth(time/.8)+.35*smooth((time-.8)/.6))*(1-smooth((time-4.5)/1.5));
 const breath=boundary?0:profiles[kind]*Math.sin(Math.PI*time/3)**2;
 const x=closure*4,i=Math.min(3,Math.floor(x)),u=x-i,lids=[0,0,0,0];
 if(i)lids[i-1]=1-u;lids[i]+=u;
 return {closure,breath,lids,physicalRequests:{},admitted:false};
}
export function applySleepHold({pose,bodyMorphNames,kind,time}){
 const m=pose?.morphs;
 if(!Array.isArray(bodyMorphNames)||bodyMorphNames.length!==34||bodyMorphNames.slice(25).join(',')!==BODY_TAIL.join(',')||!valid(m?.dragon_mesh,34))throw Error('Wrong sleep overlay layout');
 if(m.dragon_mesh[25]!==0||LIDS.some(k=>!valid(m[k],4)||m[k].some(x=>x!==0)))throw Error('Sleep overlay ownership conflict');
 const expected={supine:[28,29,32],side:[30,33],prone:[31]}[kind];
 if(!expected||[26,27,28,29,30,31,32,33].some(i=>m.dragon_mesh[i]!==Number(expected.includes(i))))throw Error('Sleep requires the matching frozen rest endpoint');
 const e=sampleSleepHold({kind,time}),body=[...m.dragon_mesh];body[25]=e.breath;
 return {pose:{...pose,morphs:{...m,dragon_mesh:body,[LIDS[0]]:[...e.lids],[LIDS[1]]:[...e.lids]}},envelope:e,admitted:false};
}
