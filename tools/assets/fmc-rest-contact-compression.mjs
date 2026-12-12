// FMC69: bounded contact squash for Q-style resting diagnostics.
// Geometric pose-space morphs, not a force/rigid/soft-body collision solver.
// Actual playback uses the deterministic envelope; the damped load function
// is an experimental runtime primitive, not yet used in that GLB playback.
export const CONTACT_STATES=Object.freeze(['supine','side','prone']);
export const CONTACT_KEYS=Object.freeze(CONTACT_STATES.map(k=>'FMC69_contact_'+k));
export const CONTACT_PROFILES=Object.freeze({
 supine:Object.freeze({depth:.065,band:.28,bulge:.065}),
 side:Object.freeze({depth:.065,band:.28,bulge:.065}),
 prone:Object.freeze({depth:.035,band:.19,bulge:.045})
});
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const ease=x=>{x=clamp(x);return x*x*(3-2*x);};
// The monotone normal-height mapping before skinning / seam smoothing.
// 'normalCorrection' offsets part of the root's downward displacement.
// Derivative is strictly positive if 2*depth < band. Lateral compensation
// is bounded: it approximates incompressibility but does not conserve volume.
export function sampleCompressionField({height,depth,band,bulge,radial=[0,0],maxLateral=.018}){
 if(![height,depth,band,bulge,maxLateral].every(finite)||height<0||depth<0||band<=0||2*depth>=band||
    bulge<0||bulge>.2||maxLateral<0||!Array.isArray(radial)||radial.length!==2||!radial.every(finite))
  throw Error('Invalid contact field');
 const fall=Math.max(0,1-height/band),gradient=1-2*depth/band*fall;
 const factor=Math.min(bulge,1/Math.sqrt(gradient)-1)*fall;
 const v=radial.map(x=>x*factor),mag=Math.hypot(...v),scale=mag>maxLateral?maxLateral/mag:1;
 return {normalCorrection:depth*fall*fall,lateral:v.map(x=>x*scale),heightGradient:gradient,admitted:false};
}
// Same late loading / early unloading profile as the actual FMC69 replay.
export function sampleRestContactEnvelope({from,to,phase,hold=false}){
 if(!['stand','crouch','straight',...CONTACT_STATES].includes(from)||
    !['stand','crouch','straight',...CONTACT_STATES].includes(to)||!finite(phase)||phase<0||phase>1||typeof hold!=='boolean')
  throw Error('Invalid contact envelope');
 const w=CONTACT_STATES.map(k=>hold?Number(k===to):from===to?Number(k===to):
  (from===k?1-ease(phase/.5):0)+(to===k?ease((phase-.5)/.5):0));
 return w;
}
// Experimental critical-damping state update for a normalized contact load.
// Exact solution for a constant target over dt. No source of contact force
// is assumed; caller supplies target from validated contact state.
export function advanceContactLoad({amount,velocity,target,dt,omega=12}){
 if(![amount,velocity,target,dt,omega].every(finite)||amount<0||amount>1||target<0||target>1||dt<0||omega<=0||omega>120)
  throw Error('Invalid contact load state');
 if(dt===0)return {amount,velocity};
 const y=amount-target,c=velocity+omega*y,e=Math.exp(-omega*dt);
 if(e===0)return {amount:target,velocity:0};
 const next=target+(y+c*dt)*e,rate=(velocity-omega*c*dt)*e;
 if(!finite(next)||!finite(rate))throw Error('Unbounded contact state');
 if(next<=0)return {amount:0,velocity:0};
 if(next>=1)return {amount:1,velocity:0};
 return {amount:next,velocity:rate};
}
// Input pose must be the exact 32-channel diagnostic layout, with zero owned
// contact slots. Existing face, breath, seat and supine corrective slots stay.
export function applyRestContactOverlay({pose,bodyMorphNames,weights}){
 if(!Array.isArray(bodyMorphNames)||bodyMorphNames.length!==32||bodyMorphNames[25]!=='FMC_breath'||
   bodyMorphNames.slice(26,29).join(',')!=='FMC_crouchSupport,FMC_straightRound,FMC65_supine_F2'||
   bodyMorphNames.slice(29).join(',')!==CONTACT_KEYS.join(','))throw Error('Wrong contact morph layout');
 const old=pose?.morphs?.dragon_mesh;
 if(!Array.isArray(old)||old.length!==32||!old.every(x=>finite(x)&&x>=0&&x<=1)||old.slice(29).some(x=>x!==0)||
    !Array.isArray(weights)||weights.length!==3||!weights.every(x=>finite(x)&&x>=0&&x<=1)||weights.reduce((a,b)=>a+b,0)>1+1e-10)
  throw Error('Contact ownership or weight conflict');
 return {pose:{...pose,morphs:{...pose.morphs,dragon_mesh:[...old.slice(0,29),...weights]}},admitted:false,
  scope:'contact morph weights only; measured grounding, collision, and production acceptance separate'};
}
