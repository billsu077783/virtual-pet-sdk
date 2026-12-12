// FMC64 measured visual-design probes; no production admission.
// Exact FMC50 source geometry (FMC59 with both seat morphs disabled).
import {FMC50_SEAT_ASSET_SHA} from './fmc-chibi-pose-probe.mjs';
import {FMC59_SEAT_STAGE_SHA} from './fmc-seat-rest-stage.mjs';
import {resolvePose} from '../../packages/pet-core/src/fmc01-contract.mjs';
const axis=(i,d)=>{const q=[0,0,0,Math.cos(d*Math.PI/360)];q[i]=Math.sin(d*Math.PI/360);return q;};
const mul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
const xyz=(a)=>{const [x,y,z]=typeof a==='number'?[a,0,0]:a;return mul(mul(axis(2,z),axis(1,y)),axis(0,x));};
const unit=q=>q.map(x=>x/Math.hypot(...q));
const arms=(x,z,el,wr=0)=>Object.fromEntries(['posX','negX'].flatMap((s,i)=>[['R26H_'+s+'_shoulder',[x,0,i?-z:z]],['R26H_'+s+'_elbow',[el,0,0]],['R26H_'+s+'_wrist',[wr,0,0]]]));
const legs=(h,k,a,z)=>Object.fromEntries(['posX','negX'].flatMap((s,i)=>[[s+'_hip',[h,0,i?-z:z]],[s+'_knee',[k,0,0]],[s+'_ankle',[a,0,0]]]));
const tails=a=>Object.fromEntries(['base','mid','bend','tip'].map((k,i)=>['tail_'+k,a[i]]));
const profiles={
 pronePaw:{root:[95,0,0],changes:{pelvis_probe:-8,spine_probe:3,chest_probe:-8,neck_probe:-8,head_probe:8,...arms(-15,8,5,-15),...legs(-15,15,-5,8),...tails([-60,-35,-20,0])},supportMin:-.6634397013623063,meshMin:-.6925472457131527,extreme:637},
 proneRest:{root:[97,0,0],changes:{pelvis_probe:-10,spine_probe:5,chest_probe:-10,neck_probe:-10,head_probe:-5,...arms(-15,5,15),...legs(-12,20,-10,10),...tails([[-55,25,0],[-30,25,0],[-15,20,0],[0,0,0]])},supportMin:-.6129484871323185,meshMin:-.6522425341163923,extreme:714},
 sideTailClear:{root:[0,0,87],changes:{pelvis_probe:[0,0,-5],chest_probe:[0,0,-5],neck_probe:[0,0,0],head_probe:[0,-35,-8],R26H_negX_shoulder:[-5,0,12],R26H_posX_shoulder:[-12,0,3],posX_hip:[-20,0,8],negX_hip:[0,0,15],posX_knee:[15,0,0],negX_knee:[5,0,-5],...tails([[0,-15,0],[0,-20,0],[0,-15,0],[0,0,0]])},supportMin:-.3866028508674639,meshMin:-.434300436864377,extreme:394},
 sideDiagonal:{root:[-18,0,87],changes:{pelvis_probe:[0,0,-5],chest_probe:[0,0,-5],neck_probe:[0,0,-5],head_probe:[0,25,-8],R26H_negX_shoulder:[0,0,15],R26H_posX_shoulder:[-12,0,5],posX_hip:[-20,0,10],negX_hip:[0,0,15],posX_knee:[15,0,0],negX_knee:[5,0,-5],...tails([[0,-20,0],[0,-25,0],[0,-15,0],[0,0,0]])},supportMin:-.37973539665478256,meshMin:-.4272257220814955,extreme:540},
 supineRelax:{root:[-88,0,0],changes:{pelvis_probe:15,spine_probe:-10,chest_probe:5,neck_probe:-8,head_probe:10,...arms(-10,12,10),...legs(-10,10,0,20),...tails([[40,-65,0],[25,-40,0],[10,-20,0],[0,-10,0]])},supportMin:-.12419577452922537,meshMin:-.1953610405812096,extreme:721}
};
export const REST_DESIGN_PROFILES=Object.freeze(Object.keys(profiles));
export function sampleRestDesignProbe({assetSha256,profile,groundY=-.9505620150105558,displayGround=false}){
 if(![FMC50_SEAT_ASSET_SHA,FMC59_SEAT_STAGE_SHA].includes(assetSha256)||!Object.hasOwn(profiles,profile)||!Number.isFinite(groundY)||typeof displayGround!=='boolean')throw Error('Invalid resting design diagnostic');
 const p=profiles[profile],base=resolvePose({},'integrated',{psd:false}),rotations={...base.rotations};
 for(const [k,v] of Object.entries(p.changes)){
  const q=xyz(v);rotations[k]=unit(k.startsWith('R26H_')?mul(q,base.rotations[k]):q);
 }
 const body=base.morphs.dragon_mesh;
 if(body.length!==26)throw Error('Unexpected morph layout');
 const min=displayGround?p.meshMin:p.supportMin;
 return {profile,pose:{...base,rotations,rootRotation:unit(xyz(p.root)),translation:[0,groundY-min,0],morphs:{...base.morphs,dragon_mesh:assetSha256===FMC59_SEAT_STAGE_SHA?[...body,0,0]:body}},
 measured:{supportMin:p.supportMin,meshMin:p.meshMin,supportRelativePenetration:p.supportMin-p.meshMin,extremeEdges:p.extreme,newDegenerate:0},displayGround,admitted:false,
 scope:displayGround?'display-only lowest-mesh grounding, cannot certify support':'head/torso diagnostic grounding; residual penetration and visual failures remain'};
}
