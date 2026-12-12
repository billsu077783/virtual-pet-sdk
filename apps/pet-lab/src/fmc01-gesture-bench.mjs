// Private diagnostic bench only; not a production profile or safety limit.
import {CONTRACT,INTEGRATED_ASSET,matchProfile,resolvePose,normalizeControls} from '../../../packages/pet-core/src/fmc01-contract.mjs';
import {sampleGesture,GESTURE_ASSET_SHA} from '../../../tools/assets/fmc01-gesture-sequence.mjs';
export const BILATERAL_ASSET={...INTEGRATED_ASSET,sha256:GESTURE_ASSET_SHA};
export function benchAsset(bytes,sha){
 if(bytes===BILATERAL_ASSET.bytes&&sha===GESTURE_ASSET_SHA)return {profile:'integrated',gesture:true,asset:BILATERAL_ASSET};
 const p=matchProfile(bytes,sha);return p?{profile:p,gesture:false,asset:p==='base'?CONTRACT.asset:INTEGRATED_ASSET}:null;
}
export function gestureOwns(id,side){return id.startsWith('R26H_'+side+'_')||id==='extra.'+side+'_paw';}
export function composeGesture(values,side,phase,amplitude,assetSha256,faceOverlay=false){
 const g=sampleGesture({side,phase,amplitude,assetSha256}),v={...values};
 v['extra.'+side+'_paw']=g.controls['extra.'+side+'_paw'];
 if(faceOverlay)for(const k of ['face.jaw','extra.breath'])v[k]=(v[k]??0)+g.controls[k];
 const p=resolvePose(normalizeControls(v,'integrated'),'integrated',{psd:false});
 return {...p,rotations:{...p.rotations,...g.rotations}};
}
