// FMC68: staged limb timing for two measured resting transitions.
// Diagnostic FK interpolation only, not a contact IK or a production transition.
// The caller owns root translation and measured grounding. The profiles are
// canonical forward arcs; reverse samples retrace precisely, without sign guesses.
import {sampleRestWorldTail} from './fmc-rest-world-tail.mjs';
const I=[0,0,0,1],clamp=x=>Math.min(1,Math.max(0,x)),ease=x=>{x=clamp(x);return x*x*(3-2*x);};
function unit(q){if(!Array.isArray(q)||q.length!==4||!q.every(Number.isFinite))throw Error('Invalid quaternion');const n=Math.hypot(...q);if(n<1e-12)throw Error('Zero quaternion');return q.map(v=>v/n);}
const mul=(a,b)=>unit([a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]]);
const axis=(i,d)=>{const q=[0,0,0,Math.cos(d*Math.PI/360)];q[i]=Math.sin(d*Math.PI/360);return q;};
function slerp(a,b,t){a=unit(a);b=unit(b);let c=a.reduce((s,x,i)=>s+x*b[i],0);if(c<0){b=b.map(x=>-x);c=-c;}if(c>.999999)return unit(a.map((x,i)=>x+(b[i]-x)*t));const th=Math.acos(clamp(c)),s=Math.sin(th);return unit(a.map((x,i)=>(Math.sin((1-t)*th)*x+Math.sin(t*th)*b[i])/s));}
const profiles=Object.freeze({
 'side-prone':Object.freeze({armShift:-.12,legShift:.10,shoulder:8,elbow:-8,hip:8,lowerShoulderZ:-25}),
 'prone-stand':Object.freeze({armShift:-.12,legShift:.10,shoulder:8,elbow:-8,hip:8,lowerShoulderZ:0})
});
export const REST_LIMB_ARCS=Object.freeze(Object.keys(profiles));
export function sampleRestLimbTransition({arc,from,to,phase,reverse=false}){
 if(!Object.hasOwn(profiles,arc)||!Number.isFinite(phase)||phase<0||phase>1||typeof reverse!=='boolean'||!from?.rotations||!to?.rotations)throw Error('Invalid rest limb transition');
 const p=profiles[arc],t=reverse?1-phase:phase,u=ease(t),pulse=Math.sin(Math.PI*t)**2,keys=Object.keys(from.rotations);
 if(keys.length!==Object.keys(to.rotations).length||keys.some(k=>!Object.hasOwn(to.rotations,k)))throw Error('Mismatched endpoint joint layout');
 for(const k of keys){unit(from.rotations[k]);unit(to.rotations[k]);}
 const rootRotation=slerp(from.rootRotation??I,to.rootRotation??I,u),rotations={};
 for(const j of keys){const shift=j.startsWith('R26H_')?p.armShift:/_(hip|knee|ankle)$/.test(j)?p.legShift:0;rotations[j]=slerp(from.rotations[j],to.rotations[j],ease(t+4*shift*t*(1-t)));}
 for(const side of ['posX','negX']){
  const edits=[['R26H_'+side+'_shoulder',p.shoulder],['R26H_'+side+'_elbow',p.elbow],[side+'_hip',-p.hip],[side+'_knee',p.hip],[side+'_ankle',-p.hip*.5]];
  for(const [j,a] of edits){if(!Object.hasOwn(rotations,j))throw Error('Missing limb joint '+j);rotations[j]=mul(axis(0,a*pulse),rotations[j]);}
  if(side==='negX'&&p.lowerShoulderZ){const j='R26H_'+side+'_shoulder';rotations[j]=mul(axis(2,p.lowerShoulderZ*pulse),rotations[j]);}
 }
 Object.assign(rotations,sampleRestWorldTail({from,to,current:{rootRotation,rotations},phase:t}).rotations);
 // Exact endpoints, including their original quaternion signs.
 if(t===0||t===1){const end=t===0?from:to;return {rootRotation:[...(end.rootRotation??I)],rotations:Object.fromEntries(keys.map(k=>[k,[...end.rotations[k]]])),canonicalPhase:t,admitted:false};}
 return {rootRotation,rotations,canonicalPhase:t,admitted:false,scope:'staged limb diagnostic; caller must evaluate actual mesh grounding, contact and collision'};
}
