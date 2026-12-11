// Finite externally driven sphere handoff diagnostic; no force closure or pickup claim.
import {ASSET_SHA,RADIUS,sampleReviewedGrip} from './fmc115-grasp-proxy.mjs';
export const SOURCE_SHA=ASSET_SHA;
export const CORRECTED_SHA='cca5dee0e5d452ecbd8f081dce113d0b3a347ef542964858cc1977428e03d6c4';
export const EXTRA_TARGETS=Object.freeze(['FMC117_hug_16','FMC117_hug_25']);
export const EXTERNAL_OFFSET=.4;
const smooth=u=>u*u*(3-2*u);
export function sampleHandoff({assetSha,frame,enabled=true}){
 if(![SOURCE_SHA,CORRECTED_SHA].includes(assetSha)||!Number.isFinite(frame)||typeof enabled!=='boolean')throw Error('Invalid handoff request');
 if(!enabled||frame<50||frame>100||!Number.isInteger(frame*2))return {active:false,admitted:false};
 const hold=frame>=70&&frame<=80;
 const anchor=sampleReviewedGrip({assetSha:SOURCE_SHA,frame:hold?frame:frame<70?70:80,enabled:true});
 if(!anchor.active)throw Error('Unreviewed hold anchor');
 const center=[...anchor.center];
 if(!hold){const u=frame<70?(frame-50)/20:(100-frame)/20;center[1]-=EXTERNAL_OFFSET*(1-smooth(u));}
 return {active:true,phase:hold?'hold':frame<70?'approach':'release',center,radius:RADIUS,coordinateSpace:'blender-world-z-up',near:hold,contactCertified:false,ownership:'external-kinematic-proxy',admitted:false};
}
export function sampleHugSupplement({time}){
 if(!Number.isFinite(time)||time<0||time>4)throw Error('Invalid corrective time');
 const f=time*25,g=Math.min(f-50,100-f);
 const weights=g<=0?[0,0]:g<=16?[g/16,0]:[1-(g-16)/9,(g-16)/9];
 return {weights,admitted:false};
}
// The added weights are absolute overrides on the exact 42-target diagnostic asset.
import {bindPawNearContact} from './fmc108-paw-near-contact.mjs';
import {sampleReviewedCorrective} from './fmc116-reviewed-feedback.mjs';
export function bindHugSupplement({assetSha,targetNames}){
 if(assetSha!==CORRECTED_SHA||!Array.isArray(targetNames)||targetNames.length!==42||EXTRA_TARGETS.some((n,i)=>targetNames[40+i]!==n||targetNames.filter(v=>v===n).length!==1))throw Error('Unverified hug supplement layout');
 bindPawNearContact({assetSha:SOURCE_SHA,targetNames:targetNames.slice(0,40)});
 return {indices:[40,41],targets:EXTRA_TARGETS,admitted:false};
}
export function sampleCorrectedHug({assetSha,targetNames,time}){
 const b=bindHugSupplement({assetSha,targetNames}),base=sampleReviewedCorrective({assetSha:SOURCE_SHA,targetNames:targetNames.slice(0,40),time}),w=sampleHugSupplement({time}).weights;
 return {owner:'FMC117',channels:[...base.channels,...b.indices.map((index,i)=>({index,name:b.targets[i],value:w[i]}))],mode:'absolute',admitted:false};
}
