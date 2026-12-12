// Exact asset gate and pure local-pose binding for FMC132.
import {verifyFmcAsset} from "./fmc143-asset-profile.mjs";
export const RIG_LAYOUT=Object.freeze({"dragon_mesh":["jawCorrectHalf","jawCorrectFull","noseScrunch","nostrilPlus","nostrilMinus","FMC01_corrective_92","FMC01_corrective_95","FMC_negX_browUp","FMC_negX_browDown","FMC_negX_cornerUp","FMC_negX_cornerDown","FMC_negX_cheekPuff","FMC_negX_cheekLift","FMC_posX_browUp","FMC_posX_browDown","FMC_posX_cornerUp","FMC_posX_cornerDown","FMC_posX_cheekPuff","FMC_posX_cheekLift","FMC_lipRound","FMC_lipWide","FMC_posX_paw_curl","FMC_posX_paw_extend","FMC_negX_paw_curl","FMC_negX_paw_extend","FMC_breath","FMC_crouchSupport","FMC_straightRound","FMC65_supine_F2","FMC69_contact_supine","FMC69_contact_side","FMC69_contact_prone","FMC70_supineLumbar","FMC70_sideHeadChest","FMC107_raise_8","FMC107_raise_16","FMC107_raise_25","FMC107_hug_8","FMC107_hug_16","FMC107_hug_25","FMC117_hug_16","FMC117_hug_25","FMC126_negX_broadPuff","FMC126_posX_broadPuff","FMC126_negX_frown","FMC126_posX_frown","FMC128_mouthLine","FMC128_mouthInvertedV","FMC128_mouthRound"],"lid_overlay_+1":["blink25","blink50","blink75","blink100","FMC125_smileCrescent"],"lid_overlay_-1":["blink25","blink50","blink75","blink100","FMC125_smileCrescent"],"lower_tooth_L":["FMC127_lowerToothClearance","FMC128_roundTooth"],"lower_tooth_R":["FMC128_roundTooth"],"tongue":["FMC_tongue_up","FMC_tongue_down","FMC_tongue_left","FMC_tongue_right"]});
for(const names of Object.values(RIG_LAYOUT))Object.freeze(names);
export const OWNED_BONES=Object.freeze(["jaw_probe","head_probe","neck_probe","posX_eye_probe","negX_eye_probe","posX_ear","negX_ear"]);
const faceIndices=Object.freeze([0,1,2,3,4,7,8,9,10,11,12,13,14,15,16,17,18,19,20,42,43,44,45,46,47,48]);
const clamp=x=>Math.max(0,Math.min(1,x));
function vec(v,n,name){
 if(!v||v.length!==n||Array.from(v).some(x=>!Number.isFinite(x)))throw new TypeError("invalid "+name);
 return Array.from(v);
}
function unit(x){if(!Number.isFinite(x)||x<0||x>1)throw new RangeError("invalid control weight");return x;}
function mul(a,b){const [x,y,z,w]=a,[X,Y,Z,W]=b;return [w*X+x*W+y*Z-z*Y,w*Y-x*Z+y*W+z*X,w*Z+x*Y-y*X+z*W,w*W-x*X-y*Y-z*Z];}
function norm(q){const n=Math.hypot(...q);if(!(n>1e-8))throw new RangeError("invalid quaternion");return q.map(x=>x/n);}
function axis(i,degrees){if(!Number.isFinite(degrees))throw new RangeError("invalid degrees");const a=degrees*Math.PI/360,q=[0,0,0,Math.cos(a)];q[i]=Math.sin(a);return q;}
function offset(q,a){return norm(mul(norm(q),mul(mul(axis(0,a[0]),axis(1,a[1])),axis(2,a[2]))));}
export async function createFmcBinding(glb,{assetProfile="fmc128"}={}){
 const bytes=glb instanceof Uint8Array?glb:glb instanceof ArrayBuffer?new Uint8Array(glb):null;
 const digest=await verifyFmcAsset(bytes,assetProfile);
 validateFmcRig(bytes);
 return Object.freeze({assetSHA256:digest,apply:applyFmcPose});
}
// Layout validation only; caller must separately authenticate the asset bytes.
export function validateFmcRig(bytes){
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),n=d.getUint32(12,true);
 if(d.getUint32(0,true)!==0x46546c67||d.getUint32(4,true)!==2||d.getUint32(8,true)!==bytes.byteLength||d.getUint32(16,true)!==0x4e4f534a||n>bytes.length-20)throw new RangeError("invalid GLB");
 const raw=bytes.subarray(20,20+n);
 const j=JSON.parse(typeof TextDecoder==='function'?new TextDecoder('utf-8',{fatal:true}).decode(raw):decodeURIComponent(Array.from(raw,x=>'%'+x.toString(16).padStart(2,'0')).join('')));
 for(const [name,names] of Object.entries(RIG_LAYOUT)){
  const found=j.nodes.filter(x=>x.name===name);
  if(found.length!==1||JSON.stringify(j.meshes[found[0].mesh]?.extras?.targetNames)!==JSON.stringify(names))throw new RangeError("rig layout mismatch "+name);
 }
 for(const name of OWNED_BONES)if(j.nodes.filter(x=>x.name===name&&!x.rotation&&!x.matrix).length!==1)throw new RangeError("bone layout mismatch "+name);
 return j;
}
export function applyFmcPose(base,frame){
  if(!base?.bones||!base?.morphs||!frame?.ownership||!frame?.control)throw new TypeError("base and frame required");
  // Host provides a freshly evaluated body pose EVERY frame, never previous output.
  const r=frame.control,o=frame.ownership,bones={...base.bones},morphs={...base.morphs};
  const getB=k=>vec(base.bones[k],4,k);
  const getM=k=>vec(base.morphs[k],RIG_LAYOUT[k].length,k);
  const body=getM("dragon_mesh");
  if(!o.face){
   for(const i of faceIndices)body[i]=unit(r.body[i]);
   if(!Number.isFinite(r.jawDegrees)||r.jawDegrees<0||r.jawDegrees>18||(body[48]>0&&r.jawDegrees>14)||((body[46]+body[47]>0)&&r.jawDegrees>3))throw new RangeError("unverified jaw/profile range");
   bones.jaw_probe=axis(0,r.jawDegrees);
   for(const [k,v] of [["lid_overlay_+1",r.lidPos],["lid_overlay_-1",r.lidNeg]]){
    const a=vec(v,5,k).map(unit);if(a.reduce((s,x)=>s+x,0)>1+1e-9)throw new RangeError("eyelid weights exceed budget");morphs[k]=a;
   }
   morphs.lower_tooth_L=[unit(r.lowerToothL.weight),unit(r.roundToothL.weight)];
   morphs.lower_tooth_R=[unit(r.roundToothR.weight)];
   morphs.tongue=vec(r.physiology.tongue,4,"tongue").map(unit);
  }
  if(!o.contact&&!o.breath)body[25]=clamp(body[25]+unit(r.physiology.breath));
  morphs.dragon_mesh=body;
  if(!o.contact&&!o.head)for(const k of ["head","neck"])bones[k+"_probe"]=offset(getB(k+"_probe"),vec(r.motion[k],3,k));
  if(!o.gaze)for(const s of ["posX","negX"])bones[s+"_eye_probe"]=offset(getB(s+"_eye_probe"),[r.motion.gaze[1],r.motion.gaze[0],0]);
  if(!o.contact&&!o.ear)for(const [s,sign] of [["posX",1],["negX",-1]])bones[s+"_ear"]=offset(getB(s+"_ear"),[0,0,sign*r.motion.ear]);
  return {...base,bones,morphs};
 }
