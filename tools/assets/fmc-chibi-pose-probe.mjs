// FMC30 private chibi pose diagnostics. No production mixer, safe-range or contact admission.
// Exact FMC23 rebind only; do not pass these rotations to the original bilateral asset.
import {CONTRACT,resolvePose} from '../../packages/pet-core/src/fmc01-contract.mjs';
export const CHIBI_PROBE_SHA='e9b2031e26965039a8105f580de81b7db3f0c873df8ed903e81dddb492d1e4cd';
// Shared exact-rebind anatomy. Both seated styles must use these unchanged
// bind-local segment vectors; only rotation targets differ.
export const CHIBI_SEAT_RIG=Object.freeze({
 assetSha256:CHIBI_PROBE_SHA,jointCount:35,
 thigh:Object.freeze([.020000000000000018,-.09608016903630842,.10839234953451464]),
 shin:Object.freeze([0,-.14558656251171673,-.09924068837708698])
});
const legBind=sign=>[[sign*CHIBI_SEAT_RIG.thigh[0],...CHIBI_SEAT_RIG.thigh.slice(1)],CHIBI_SEAT_RIG.shin];
const unit=a=>{const n=Math.hypot(...a);if(!n||!Number.isFinite(n))throw Error('Invalid vector');return a.map(x=>x/n);};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const mul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
const inv=q=>[-q[0],-q[1],-q[2],q[3]],rot=(q,v)=>mul(mul(q,[...v,0]),inv(q)).slice(0,3);
const axis=(i,d)=>{const q=[0,0,0,Math.cos(d*Math.PI/360)];q[i]=Math.sin(d*Math.PI/360);return q;};
const xyz=(x,y,z)=>mul(mul(axis(2,z),axis(1,y)),axis(0,x));
function align(a,b){a=unit(a);b=unit(b);const d=a.reduce((s,x,i)=>s+x*b[i],0);if(d<-1+1e-12){const v=[0,0,0];v[a.map(Math.abs).indexOf(Math.min(...a.map(Math.abs)))]=1;return [...unit(cross(a,v)),0];}return unit([...cross(a,b),1+d]);}
function gate(sha){if(sha!==CHIBI_PROBE_SHA)throw Error('Unverified private chibi asset');}
export function sampleChibiSeatProbe({type,assetSha256,pelvisOffset=[0,0,0],thighPitch,pelvisPitch=10,spread}){
 gate(assetSha256);
 if(!['crouch','straight'].includes(type)||!Array.isArray(pelvisOffset)||pelvisOffset.length!==3||!pelvisOffset.every(Number.isFinite))throw Error('Invalid seat probe');
 const crouch=type==='crouch',th=thighPitch??(crouch?15:-10),sp=spread??(crouch?.1:.3),sh=crouch?-90:-10,sole=crouch?0:-90;
 if(!(crouch?[0,5,10,14,15,20,25]:[-20,-15,-10,0]).includes(th)||![0,10,20].includes(pelvisPitch)||!(crouch?[.1,.25]:[.3]).includes(sp))throw Error('Unsupported diagnostic parameter');
 const base=resolvePose({},'integrated',{psd:false}),rotations={...base.rotations},p=axis(0,pelvisPitch),rad=Math.PI/180;
 rotations.pelvis_probe=p;rotations.head_probe=axis(0,-.6*pelvisPitch);rotations.neck_probe=[0,0,0,1];
 for(const [s,sign] of [['posX',1],['negX',-1]]){
  const [a,b]=legBind(sign);
  const h=align(a,[sign*sp,Math.sin(th*rad),Math.cos(th*rad)]),k=unit(mul(align(rot(h,b),[0,Math.sin(sh*rad),Math.cos(sh*rad)]),h));
  rotations[s+'_hip']=unit(mul(inv(p),h));rotations[s+'_knee']=unit(mul(inv(h),k));rotations[s+'_ankle']=unit(mul(inv(k),axis(0,sole)));
 }
 return {pose:{...base,rotations,pelvisOffset:[...pelvisOffset]},targets:{thighPitch:th,shinPitch:sh,solePitch:sole,pelvisPitch,spread:sp},scope:'kinematic diagnostic; caller supplies ground offset; no contact or visual admission'};
}
// Compact paw-led greeting: mild shoulder participation, elbow-led fold,
// wrist oscillation. Does not replace broad reach / support gestures.
export function sampleChibiPawProbe({side,phase,assetSha256,kind='greet'}){
 gate(assetSha256);
 if(!['posX','negX','both'].includes(side)||!['greet','tuck','excited'].includes(kind)||!Number.isFinite(phase)||phase<0||phase>1)throw Error('Invalid paw probe');
 const env=phase===0||phase===1?0:Math.sin(Math.PI*phase)**2,wave=Math.sin(4*Math.PI*phase),rotations={};
 for(const s of side==='both'?['posX','negX']:[side]){
  const sign=s==='posX'?1:-1;
  const angles=kind==='greet'?[[-6,0,sign*4],[-24,0,sign*14],[0,0,sign*12*wave]]:
    kind==='tuck'?[[-8,0,-sign*5],[-15,0,-sign*10],[0,0,sign*8]]:
    [[-10,0,sign*6],[-22,0,sign*8],[0,0,sign*8*wave]];
  for(const [i,n] of ['shoulder','elbow','wrist'].entries()){
   const key='R26H_'+s+'_'+n;
   rotations[key]=unit(mul(CONTRACT.idle[key],xyz(...angles[i].map(a=>a*env))));
  }
 }
 return {rotations,scope:'compact forepaw candidate, not a validated motion'};
}
// Tail motion only; overlay on an already selected posture. Half intensity
// is the diagnostic ceiling here, not a certified safe range.
export function sampleChibiTailProbe({kind,phase,assetSha256,intensity=.5}){
 gate(assetSha256);
 if(!['wag','lift'].includes(kind)||!Number.isFinite(phase)||phase<0||phase>1||!Number.isFinite(intensity)||intensity<0||intensity>.5)throw Error('Invalid tail probe');
 const env=phase===0||phase===1?0:Math.sin(Math.PI*phase)**2,rotations={};
 for(const [i,k] of ['base','mid','bend','tip'].entries()){
  const angle=kind==='wag'?(22-3*i)*Math.sin(4*Math.PI*phase-i*.55)*env*intensity:(16-3*i)*Math.sin(4*Math.PI*phase)*env*intensity;
  rotations['tail_'+k]=axis(kind==='wag'?1:0,angle);
 }
 return {rotations,scope:'tail overlay diagnostic; mesh collision and support not certified'};
}

// Straight-seat excited forepaw diagnostic. The relaxed seat baseline is
// distinct from standing idle; preserve it at both ends of the gesture.
// Only the tested bilateral excited variant is exposed, not a general
// safety envelope or a replacement for reach/support motions.
export function sampleChibiStraightPawProbe({phase,assetSha256}){
 const {rotations}=sampleChibiPawProbe({side:'both',kind:'excited',phase,assetSha256});
 for(const [s,sign] of [['posX',1],['negX',-1]]){
  for(const [n,delta] of [['shoulder',xyz(-10,0,sign*10)],['elbow',xyz(0,0,sign*20)]]){
   const key='R26H_'+s+'_'+n;
   rotations[key]=unit(mul(delta,rotations[key]));
  }
 }
 return {rotations,scope:'straight-seat forepaw diagnostic; discrete region checks only'};
}

// FMC37: both chibi seats on one immutable rig. Straight seat uses a common
// outward heading for thigh and shin, slight knee flexion, and mostly
// forward-facing soles. Ground offset is supplied by the diagnostic caller.
// 20/30 degree variants are discrete probes, NOT an admitted range.
export function sampleUnifiedChibiSeatProbe({type,assetSha256,pelvisOffset=[0,0,0],heading}){
 gate(assetSha256);
 if(type==='crouch'){
  if(heading!==undefined)throw Error('Heading is only a straight-seat diagnostic parameter');
  return {...sampleChibiSeatProbe({type,assetSha256,pelvisOffset}),rig:CHIBI_SEAT_RIG};
 }
 if(type!=='straight'||!Array.isArray(pelvisOffset)||pelvisOffset.length!==3||!pelvisOffset.every(Number.isFinite))throw Error('Invalid unified seat probe');
 const yaw=heading??20;
 if(![10,20,30].includes(yaw))throw Error('Unsupported straight-seat diagnostic heading');
 const th=-15,sh=-5,pel=10,sole=-90,soleYaw=.35*yaw,rad=Math.PI/180;
 const base=resolvePose({},'integrated',{psd:false}),rotations={...base.rotations},p=axis(0,pel);
 rotations.pelvis_probe=p;rotations.head_probe=axis(0,-.6*pel);rotations.neck_probe=[0,0,0,1];
 for(const [s,sign] of [['posX',1],['negX',-1]]){
  const [a,b]=legBind(sign);
  const dir=d=>[Math.cos(d*rad)*Math.sin(sign*yaw*rad),Math.sin(d*rad),Math.cos(d*rad)*Math.cos(yaw*rad)];
  const h=align(a,dir(th)),k=unit(mul(align(rot(h,b),dir(sh)),h));
  const foot=mul(axis(1,sign*soleYaw),axis(0,sole));
  rotations[s+'_hip']=unit(mul(inv(p),h));rotations[s+'_knee']=unit(mul(inv(h),k));rotations[s+'_ankle']=unit(mul(inv(k),foot));
 }
 return {pose:{...base,rotations,pelvisOffset:[...pelvisOffset]},targets:{thighPitch:th,shinPitch:sh,heading:yaw,solePitch:sole,soleYaw,pelvisPitch:pel},rig:CHIBI_SEAT_RIG,scope:'same-rig chibi endpoint diagnostic; no contact, visual, or transition admission'};
}

// FMC45: hip-driven whole-leg swing from the exact standing pose.
// In +Y up/+Z forward a negative X rotation brings the soles forward.
// Do not independently align knee/shin targets: the standing knee is retained.
// Optional ankle correction is explicit, defaults to zero and is diagnostic only.
// The caller owns pelvis translation/grounding; no production contact admission.
export function sampleHipSwingSeatProbe({assetSha256,amount=1,hipPitch=60,spread=15,ankleCorrection=0,pelvisOffset=[0,0,0]}){
 gate(assetSha256);
 if(!Number.isFinite(amount)||amount<0||amount>1||
    ![55,60,65,75,85,90].includes(hipPitch)||![0,15,25].includes(spread)||
    ![0,10,20,30].includes(ankleCorrection)||
    !Array.isArray(pelvisOffset)||pelvisOffset.length!==3||!pelvisOffset.every(Number.isFinite))throw Error('Invalid hip swing diagnostic');
 const t=amount*amount*(3-2*amount),base=resolvePose({},'integrated',{psd:false}),rotations={...base.rotations};
 for(const [s,sign] of [['posX',1],['negX',-1]]){
  const hip=s+'_hip',ankle=s+'_ankle';
  rotations[hip]=unit(mul(mul(axis(1,sign*spread*t),axis(0,-hipPitch*t)),base.rotations[hip]));
  if(ankleCorrection)rotations[ankle]=unit(mul(base.rotations[ankle],axis(0,-ankleCorrection*t)));
 }
 return {pose:{...base,rotations,pelvisOffset:[...pelvisOffset]},rig:CHIBI_SEAT_RIG,
  targets:{hipPitch,spread,ankleCorrection,amount,kneeLocked:true},
  scope:'hip-driven numerical pose probe; no mesh/contact/transition admission'};
}


// FMC51: one shared-asset diagnostic for both seats. Explicit pose interpolation,
// not a contact solver. The caller must provide measured pelvis offsets.
// The legacy CHIBI_PROBE_SHA gate is internal only: the actual input must be
// the exact FMC50 seam-repaired candidate (same skeleton, different weights).
export const FMC50_SEAT_ASSET_SHA='115ee35f78d3a9eb056996b115f8e3cfe41d33c5b5da16c9358fb1fba979c78c';
const qlerp=(a,b,t)=>{
 let d=a.reduce((s,x,i)=>s+x*b[i],0);
 if(d<0){b=b.map(x=>-x);d=-d;}
 d=Math.max(-1,Math.min(1,d));
 if(d>.9995)return unit(a.map((x,i)=>x+(b[i]-x)*t));
 const w=Math.acos(d),s=Math.sin(w);
 return unit(a.map((x,i)=>(Math.sin((1-t)*w)*x+Math.sin(t*w)*b[i])/s));
};
// FMC53: measured compact crouch candidates, on the same FMC50 rig.
// Pelvis pitch is reduced to five degrees; spine supplies the other five.
// Global thigh/shin directions and forward-facing sole orientation are
// independent of the pelvis. No bone scaling or extra corrective joints.
export function sampleCompensatedCrouchProbe({assetSha256,thighPitch=9.5,pelvisOffset}){
 if(assetSha256!==FMC50_SEAT_ASSET_SHA||![9.5,10].includes(thighPitch)||
 !Array.isArray(pelvisOffset)||pelvisOffset.length!==3||!pelvisOffset.every(Number.isFinite))throw Error('Invalid compensated crouch diagnostic');
 const base=resolvePose({},'integrated',{psd:false}),rotations={...base.rotations},p=axis(0,5),rad=thighPitch*Math.PI/180;
 rotations.pelvis_probe=p;rotations.spine_probe=axis(0,5);
 rotations.head_probe=axis(0,-6);rotations.neck_probe=[0,0,0,1];
 for(const [s,sign] of [['posX',1],['negX',-1]]){
  const [a,b]=legBind(sign),h=align(a,[sign*.1,Math.sin(rad),Math.cos(rad)]);
  const k=unit(mul(align(rot(h,b),[0,-1,0]),h));
  rotations[s+'_hip']=unit(mul(inv(p),h));rotations[s+'_knee']=unit(mul(inv(h),k));rotations[s+'_ankle']=inv(k);
 }
 return {pose:{...base,rotations,pelvisOffset:[...pelvisOffset]},rig:CHIBI_SEAT_RIG,
 targets:{thighPitch,shinPitch:-90,pelvisPitch:5,spinePitch:5,spread:.1},admitted:false,
 scope:'measured crouch endpoint candidate; regional self-overlap remains'};
}

export function sampleSharedSeatPath({assetSha256,from,to,phase,pelvisOffset,crouchPitch=15,ankleCorrection=0}){
 if(assetSha256!==FMC50_SEAT_ASSET_SHA)throw Error('Wrong seam-repaired diagnostic asset');
 if(!['stand','crouch','straight'].includes(from)||!['stand','crouch','straight'].includes(to)||
  !Number.isFinite(phase)||phase<0||phase>1||![9.5,10,14,15].includes(crouchPitch)||![0,20].includes(ankleCorrection)||
  !Array.isArray(pelvisOffset)||pelvisOffset.length!==3||!pelvisOffset.every(Number.isFinite))throw Error('Invalid shared seat path');
 const base=resolvePose({},'integrated',{psd:false});
 const endpoint=type=>type==='stand'?base.rotations:type==='crouch'?
 (crouchPitch<=10?sampleCompensatedCrouchProbe({assetSha256,thighPitch:crouchPitch,pelvisOffset}).pose.rotations:sampleChibiSeatProbe({type,assetSha256:CHIBI_PROBE_SHA,thighPitch:crouchPitch}).pose.rotations):
 sampleHipSwingSeatProbe({assetSha256:CHIBI_PROBE_SHA,hipPitch:60,spread:15,ankleCorrection}).pose.rotations;
 const a=endpoint(from),b=endpoint(to),u=phase*phase*(3-2*phase);
 const rotations=Object.fromEntries([...new Set([...Object.keys(a),...Object.keys(b)])].map(k=>[k,qlerp(a[k]??[0,0,0,1],b[k]??[0,0,0,1],u)]));
 return {pose:{...base,rotations,pelvisOffset:[...pelvisOffset]},rig:CHIBI_SEAT_RIG,from,to,phase,admitted:false,scope:'shared diagnostic interpolation only; grounding, full-mesh collision and visual regression required'};
}
