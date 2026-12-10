// FMC66: measured B-derived supine extension endpoints, not production poses.
// The private POSITION morph is essential to the measured corrected geometry.
// This module never applies a corrected ground offset to an uncorrected mesh.
import {sampleRestDesignProbe} from './fmc-rest-design-probe.mjs';
const axis=d=>[Math.sin(d*Math.PI/360),0,0,Math.cos(d*Math.PI/360)];
const variants={
 F1:{tail:[[-0.7870436315481275,0,0,0.6168973350886965],[-0.23818711005445242,-0.029731384957419556,0.000021915025767128834,0.9707641036174306],[-0.2677702944991376,-0.002292814434073882,0.01636482677548957,0.9633410636064593],[0,0,0,1]],upperGap:.017447200457416864,headGap:.029475444758774574,tailGap:.052547005279887773,penetration:.009111752064711987,extreme:965},
 F2:{tail:[[-0.7373606475443586,-0.29530152851375335,-0.1872545769857445,0.5779550208349219],[-0.21227456855282242,-0.09737498941944334,0.05508802188267567,0.9707846974619708],[-0.25237433644691654,-0.08645547225429558,0.003850895345803213,0.9637519474560355],[0,0,0,1]],upperGap:.01744719209910134,headGap:.029475444758774574,tailGap:.06297239702031497,penetration:.009069101229655235,extreme:957}
};
export const SUPINE_EXTENSION_VARIANTS=Object.freeze(Object.keys(variants));
export function sampleSupineExtensionDiagnostic({assetSha256,variant,groundY=-.9505620150105558}){
 if(!Object.hasOwn(variants,variant)||!Number.isFinite(groundY))throw Error('Invalid supine extension diagnostic');
 const base=sampleRestDesignProbe({assetSha256,profile:'supineRelax',groundY});
 const p=variants[variant],rotations={...base.pose.rotations,spine_probe:axis(-20),chest_probe:axis(10),neck_probe:axis(-12),head_probe:axis(19)};
 for(const [i,k] of ['base','mid','bend','tip'].entries())rotations['tail_'+k]=[...p.tail[i]];
 return {variant,pose:{...base.pose,rotations,rootRotation:axis(-94),translation:[0,0,0]},
 requiresPrivateCorrective:'FMC65_supine_'+variant,correctedDisplayOffset:[0,groundY-(-.122974111284205),0],
 correctedEndpointEvidence:{displayUpperGap:p.upperGap,displayHeadGap:p.headGap,displayTailGap:p.tailGap,supportRelativePenetration:p.penetration,extremeEdges:p.extreme,newDegenerate:0},
 admitted:false,scope:'Uncorrected endpoint only; display offset and evidence require the exact private corrective. Display grounding is not independent support or collision acceptance.'};
}
