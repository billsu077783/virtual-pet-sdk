// FMC59: user-reviewed dual-seat stage freeze and initial lying-pose probes.
// These are development diagnostics, not production support or collision admission.
import {FMC50_SEAT_ASSET_SHA} from './fmc-chibi-pose-probe.mjs';
import {sampleGroundedSeatPathProbe} from './fmc-grounded-seat-path.mjs';
import {resolvePose} from '../../packages/pet-core/src/fmc01-contract.mjs';
export const FMC59_SEAT_STAGE_SHA='0a614e39b84441b6517d990e97b17f402d8d625cc1c54d3b28643e5a709ec90c';
export const SEAT_STAGE_MORPHS=Object.freeze(['FMC_crouchSupport','FMC_straightRound']);
const gate=sha=>{if(sha!==FMC59_SEAT_STAGE_SHA)throw Error('Wrong shared seat stage asset');};
export function sampleSeatStagePath({assetSha256,from,to,phase,origin=[0,0,0]}){
 gate(assetSha256);
 const p=sampleGroundedSeatPathProbe({assetSha256:FMC50_SEAT_ASSET_SHA,from,to,phase,origin});
 const u=phase*phase*(3-2*phase);
 const a=from==='crouch'?1:0,b=to==='crouch'?1:0;
 let straight=(from==='straight'?1-u:0)+(to==='straight'?u:0);
 if(from==='straight'&&to==='stand')straight=(1-u)**7;
 if(from==='stand'&&to==='straight')straight=u**7;
 const weights=[a*(1-u)+b*u,straight];
 const old=p.pose.morphs.dragon_mesh;
 if(old.length!==26)throw Error('Unexpected source morph layout');
 return {...p,pose:{...p.pose,morphs:{...p.pose.morphs,dragon_mesh:[...old,...weights]}},seatCorrectiveWeights:weights,stageVisualBaseline:'FMC56',admitted:false};
}
const axis=(i,d)=>{const q=[0,0,0,Math.cos(d*Math.PI/360)];q[i]=Math.sin(d*Math.PI/360);return q;};
// Exact CPU-sampled endpoints from the same base skeleton with both seat morphs off.
// supportMin excludes tail and head. Penetration is expected and blocks admission.
// Do not ground by full mesh minimum: that would hide the tail/head support defect.
const profiles=Object.freeze({
 prone:Object.freeze({axis:0,angle:75,head:-35,tail:Object.freeze([0,0,0,0]),supportMin:-.7977571839014015}),
 supine:Object.freeze({axis:0,angle:-75,head:0,tail:Object.freeze([70,35,10,0]),supportMin:-.25547810929580694}),
 side:Object.freeze({axis:2,angle:90,head:-35,tail:Object.freeze([0,0,0,0]),supportMin:-.37487516986909086})
});
export function sampleRestingStageProbe({assetSha256,kind,groundY}){
 gate(assetSha256);
 if(!Object.hasOwn(profiles,kind)||!Number.isFinite(groundY))throw Error('Invalid resting endpoint diagnostic');
 const p=profiles[kind],base=resolvePose({},'integrated',{psd:false}),rotations={...base.rotations,head_probe:axis(p.axis,p.head)};
 for(const [i,k] of ['base','mid','bend','tip'].entries())rotations['tail_'+k]=axis(0,p.tail[i]);
 return {kind,pose:{...base,rotations,rootRotation:axis(p.axis,p.angle),translation:[0,groundY-p.supportMin,0],morphs:{...base.morphs,dragon_mesh:[...base.morphs.dragon_mesh,0,0]}},supportMin:p.supportMin,admitted:false,scope:'initial CPU endpoint only; torso-grounded, known non-support penetration; no transition or physical support certification'};
}
