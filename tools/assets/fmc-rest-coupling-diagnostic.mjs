// FMC60 measured coupling diagnostics. These are NOT approved motion ranges.
// All poses use the FMC59 stage skeleton and keep both seat morphs disabled.
import {FMC59_SEAT_STAGE_SHA} from './fmc-seat-rest-stage.mjs';
import {resolvePose} from '../../packages/pet-core/src/fmc01-contract.mjs';

const axis=(i,d)=>{const q=[0,0,0,Math.cos(d*Math.PI/360)];q[i]=Math.sin(d*Math.PI/360);return q;};
const mul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
const xyz=(x,y,z)=>mul(mul(axis(2,z),axis(1,y)),axis(0,x));
const unit=q=>{const n=Math.hypot(...q);return q.map(x=>x/n);};
const freeze=x=>Object.freeze({...x,tail:Object.freeze(x.tail??[0,0,0,0])});
export const REST_COUPLING_PROFILES=Object.freeze({
 proneClearance:freeze({kind:'prone',axis:0,root:75,chest:-20,head:-25,shoulderX:-10,supportMin:-.806072760337517,penetration:0,coverage:.0008140579384684482,extremeEdges:115,blocker:'abdomen contact too localized and forepaws remain raised'}),
 proneForepaw:freeze({kind:'prone',axis:0,root:75,chest:-15,head:-45,shoulderX:-10,tail:[-20,0,0,0],supportMin:-0.8060400624547268,penetration:0,coverage:.0010105546822366943,forepawGap:.00514156550715783,extremeEdges:36,blocker:'forepaws nearer ground but abdominal support still too localized; not a natural prone endpoint yet'}),
 // FMC62 profiles measure contact coverage at .015; earlier profiles at .02.
 proneHeadContact:freeze({kind:'prone',axis:0,root:75,chest:-15,head:40,shoulderX:-10,tail:[-20,0,0,0],supportMin:-.8060400624547268,penetration:0,coverage:.00039299348753649225,extremeEdges:38,blocker:'head near contact, abdominal contact remains too localized'}),
 sideLowerContact:freeze({kind:'side',axis:2,root:90,chest:-15,head:-7,lowerShoulderZ:10,lowerHipZ:10,lowerKneeZ:-10,supportMin:-.3776876117504594,penetration:.03168024473423775,coverage:.03980462609476757,extremeEdges:373,blocker:'lower limbs nearly touch but skull gap and local penetration remain'}),
 supineTailProbe:freeze({kind:'supine',axis:0,root:-75,pelvis:-20,spine:20,head:0,hipX:40,kneeX:20,ankleX:-40,tail:[95,65,10,0],supportMin:-.2715660935764792,penetration:.06894898611720585,coverage:.0005614192679092747,extremeEdges:768,blocker:'uncompressed input to separate tail compression trial; rear head, feet and back support insufficient'}),
 sideModerate:freeze({kind:'side',axis:2,root:90,chest:-15,head:-15,lowerShoulderZ:10,lowerHipZ:20,supportMin:-.3776876117504594,penetration:.02572735102175938,coverage:.04954525039299349,extremeEdges:477,blocker:'mixed hip region still penetrates'}),
 sideClearance:freeze({kind:'side',axis:2,root:90,chest:-15,head:-15,lowerShoulderZ:10,lowerHipZ:60,supportMin:-.3776876117504594,penetration:.002720543605055914,coverage:.04954525039299349,extremeEdges:781,blocker:'excessive lower-hip deformation; do not adopt'}),
 supineClearance:freeze({kind:'supine',axis:0,root:-75,pelvis:-20,spine:20,tail:[110,90,0,0],supportMin:-.2715660935764792,penetration:.008559607560877924,coverage:.0006175611947002021,extremeEdges:563,blocker:'extreme tail rotation, insufficient back support and residual mixed-region penetration; do not adopt'})
});
export function sampleRestCouplingDiagnostic({assetSha256,profile,groundY}){
 if(assetSha256!==FMC59_SEAT_STAGE_SHA||!Object.hasOwn(REST_COUPLING_PROFILES,profile)||!Number.isFinite(groundY))throw Error('Invalid exact resting diagnostic');
 const p=REST_COUPLING_PROFILES[profile],base=resolvePose({},'integrated',{psd:false}),rotations={...base.rotations};
 for(const key of ['pelvis','spine','chest','neck','head'])rotations[key+'_probe']=axis(p.axis,p[key]??0);
 for(const [i,k] of ['base','mid','bend','tip'].entries())rotations['tail_'+k]=axis(0,p.tail[i]);
 for(const side of ['posX','negX']){
  const key='R26H_'+side+'_shoulder';
  rotations[key]=unit(mul(xyz(p.shoulderX??0,0,side==='negX'?(p.lowerShoulderZ??0):0),base.rotations[key]));
 }
 for(const side of ['posX','negX'])for(const joint of ['hip','knee','ankle'])if(p[joint+'X']!==undefined)rotations[side+'_'+joint]=axis(0,p[joint+'X']);
 if(p.lowerHipZ!==undefined)rotations.negX_hip=axis(2,p.lowerHipZ);
 if(p.lowerKneeZ!==undefined)rotations.negX_knee=axis(2,p.lowerKneeZ);
 return {profile,pose:{...base,rotations,rootRotation:axis(p.axis,p.root),translation:[0,groundY-p.supportMin,0],morphs:{...base.morphs,dragon_mesh:[...base.morphs.dragon_mesh,0,0]}},measured:p,admitted:false,scope:'exact CPU endpoint comparison only; not a safe-range, material, collision or transition acceptance'};
}
