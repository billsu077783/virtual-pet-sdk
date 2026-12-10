// FMC30 private chibi pose diagnostics. No production mixer, safe-range or contact admission.
// Exact FMC23 rebind only; do not pass these rotations to the original bilateral asset.
import {CONTRACT,resolvePose} from '../../packages/pet-core/src/fmc01-contract.mjs';
export const CHIBI_PROBE_SHA='e9b2031e26965039a8105f580de81b7db3f0c873df8ed903e81dddb492d1e4cd';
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
 if(!(crouch?[0,5,10,15,20,25]:[-20,-15,-10,0]).includes(th)||![0,10,20].includes(pelvisPitch)||!(crouch?[.1,.25]:[.3]).includes(sp))throw Error('Unsupported diagnostic parameter');
 const base=resolvePose({},'integrated',{psd:false}),rotations={...base.rotations},p=axis(0,pelvisPitch),rad=Math.PI/180;
 rotations.pelvis_probe=p;rotations.head_probe=axis(0,-.6*pelvisPitch);rotations.neck_probe=[0,0,0,1];
 for(const [s,sign] of [['posX',1],['negX',-1]]){
  const a=[sign*.020000000000000018,-.09608016903630842,.10839234953451464],b=[0,-.14558656251171673,-.09924068837708698];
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
