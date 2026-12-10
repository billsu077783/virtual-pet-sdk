// FMC70: additional regional contact morphs on the exact FMC69 layout.
// Offline geometric squash/sag reference, not a force/contact simulator.
// A height map is monotone before regional blending, skin inversion and smoothing;
// it does not prove nonintersection of the actual resulting mesh.
import {CONTACT_KEYS} from './fmc-rest-contact-compression.mjs';
export const REGIONAL_CONTACT_KEYS=Object.freeze(['FMC70_supineLumbar','FMC70_sideHeadChest']);
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
export const REGIONAL_SQUASH=Object.freeze({
 supine:Object.freeze({depth:.105,band:.28,regional:.60}),
 side:Object.freeze({depth:.105,band:.28,regional:.60})
});
export function sampleRegionalSquash({height,depth,band,regional,mask}){
 if(![height,depth,band,regional,mask].every(finite)||height<0||depth<0||band<=0||2*depth>=band||regional<0||regional>1||mask<0||mask>1)throw Error('Invalid regional squash');
 const fall=Math.max(0,1-height/band),normal=depth*fall**2,h=height-depth+normal;
 const bias=Math.min(Math.max(h,0)*regional*mask*Math.max(0,1-height/.30)**2,.035);
 return {normalCorrection:normal-bias,rootDrop:depth,expectedHeight:h-bias,baseHeightGradient:1-2*depth/band*fall};
}
// Exact scalar mask used by the FMC70 E lumbar probe before seam smoothing.
// 'z' is in the measured diagnostic world frame, not a universal anatomical axis.
// Only matched private morphs can use the fixed coordinates.
export function sampleLumbarSag({height,z,torsoWeight,hipWeight,tailWeight,amount=.95}){
 if(![height,z,torsoWeight,hipWeight,tailWeight,amount].every(finite)||height<0||[torsoWeight,hipWeight,tailWeight,amount].some(v=>v<0||v>1))throw Error('Invalid lumbar sag inputs');
 const mask=Math.exp(-(((z-.39)/.155)**4))*smooth((torsoWeight+.8*hipWeight)/.7)*(1-smooth(tailWeight/.12))*(1-smooth((height-.12)/.24));
 const offset=-Math.min(.095,amount*Math.max(height-.005,0))*mask;
 return {offset,mask,expectedHeight:height+offset};
}
// Regional slots inherit their base contact loading. Preserve unrelated
// face/seat/F2/breath and base contact channels exactly. Root correction
// must be determined by actual evaluated mesh, not by these weights.
export function applyRegionalContactOverlay({pose,bodyMorphNames,strengths=[1,1]}){
 if(!Array.isArray(bodyMorphNames)||bodyMorphNames.length!==34||
 bodyMorphNames[25]!=='FMC_breath'||bodyMorphNames.slice(26,29).join(',')!=='FMC_crouchSupport,FMC_straightRound,FMC65_supine_F2'||
 bodyMorphNames.slice(29,32).join(',')!==CONTACT_KEYS.join(',')||bodyMorphNames.slice(32).join(',')!==REGIONAL_CONTACT_KEYS.join(','))throw Error('Wrong regional morph layout');
 const old=pose?.morphs?.dragon_mesh;
 if(!Array.isArray(old)||old.length!==34||!old.every(x=>finite(x)&&x>=0&&x<=1)||old.slice(32).some(x=>x!==0)||old.slice(29,32).reduce((a,b)=>a+b,0)>1+1e-10||
 !Array.isArray(strengths)||strengths.length!==2||!strengths.every(x=>finite(x)&&x>=0&&x<=1))throw Error('Regional ownership conflict');
 const weights=[old[29]*strengths[0],old[30]*strengths[1]];
 return {pose:{...pose,morphs:{...pose.morphs,dragon_mesh:[...old.slice(0,32),...weights]}},weights,admitted:false,
 scope:'diagnostic regional contact morph weights; exact private data and measured grounding required'};
}
