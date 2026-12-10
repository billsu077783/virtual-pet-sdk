// FMC65: user-selected original prone/side are unchanged; supine B tail-only
// alternatives. The measured corrected endpoints also require their matching
// private pose-space morph. Never use the correction measurements to claim that
// this uncorrected pose is grounded or ready for production.
import {sampleRestDesignProbe} from './fmc-rest-design-probe.mjs';

const variants=Object.freeze({
 C1:Object.freeze({
  tail:Object.freeze([
   [0.13214972975340308,-0.7926908695935334,-0.02120440317992786,0.5947503740855766],
   [0.10222515474752517,-0.0024493440182653046,0.32231377205948103,0.9410939649107912],
   [0.01503377128326587,-0.20804976488374785,-0.0726305201455035,0.9753020499292583],
   [0,-0.08715574274765817,0,0.9961946980917455]
  ].map(Object.freeze)),
  correction:'FMC65_supine_C1',tailGapAfterCorrection:0.02720474559209772,
  extremeEdgesAfterCorrection:786,correctiveGroups:524
 }),
 C2:Object.freeze({
  tail:Object.freeze([
   [0.20581051568017195,-0.8479021654775346,-0.0055732412125507206,0.4885415933125407],
   [-0.14828959252375315,0.14573756136299632,0.3618225938985086,0.9087657401672122],
   [0.18209139517091597,-0.19603727676489033,-0.036562330178533366,0.962847498794711],
   [0,-0.08715574274765817,0,0.9961946980917455]
  ].map(Object.freeze)),
  correction:'FMC65_supine_C2',tailGapAfterCorrection:0.03789843186999722,
  extremeEdgesAfterCorrection:806,correctiveGroups:451
 })
});
export const SUPINE_TAIL_VARIANTS=Object.freeze(Object.keys(variants));
export function sampleSupineTailDiagnostic({assetSha256,variant,groundY=-.9505620150105558}){
 if(!Object.hasOwn(variants,variant))throw Error('Unknown supine tail variant');
 const base=sampleRestDesignProbe({assetSha256,profile:'supineRelax',groundY,displayGround:false});
 const cfg=variants[variant],rotations={...base.pose.rotations};
 for(const [i,k] of ['base','mid','bend','tip'].entries())rotations['tail_'+k]=[...cfg.tail[i]];
 return {variant,pose:{...base.pose,rotations},requiresPrivateCorrective:cfg.correction,
  correctedEndpointEvidence:{tailGap:cfg.tailGapAfterCorrection,extremeEdges:cfg.extremeEdgesAfterCorrection,correctiveGroups:cfg.correctiveGroups,penetration:0,newDegenerate:0},
  admitted:false,scope:'uncorrected B-based tail diagnostic; corrected metrics only valid with exact private matching morph, not applied here; visual support remains to be reviewed'};
}
