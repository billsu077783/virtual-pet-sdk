// FMC102 finite whole-body intent transition schedule; pose references must match reviewed asset.
const ids=['idle','wave','raise','hug','grab','idle'];
export function sampleUpperTransition({time}){
 if(!Number.isFinite(time)||time<0||time>3.2)throw Error('Invalid transition time');
 const raw=time*25,f=Math.abs(raw-Math.round(raw))<1e-9?Math.round(raw):raw;
 const phase=Math.min(4,Math.floor(f/16)),u=(f-phase*16)/16,e=u*u*(3-2*u);
 const weights=Object.fromEntries(['idle','wave','raise','hug','grab'].map(k=>[k,0]));
 weights[ids[phase]]+=1-e;weights[ids[phase+1]]+=e;
 return {from:ids[phase],to:ids[phase+1],weight:e,weights,grip:weights.grab*.25,support:['posX','negX'],admitted:false};
}
