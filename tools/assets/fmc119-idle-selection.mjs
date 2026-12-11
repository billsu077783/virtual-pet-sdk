// Approved visual D profile for the exact private FMC119 diagnostic asset.
// No automatic production admission, no changes to legacy animation data.
export const ASSET_SHA='fc9025ab3ca832a49b7ecc9aa3d6758460c4869fa13da16373b76aad4188c1f6';
export const SOURCE_SHA='cca5dee0e5d452ecbd8f081dce113d0b3a347ef542964858cc1977428e03d6c4';
export const CLIPS=Object.freeze({hold:'FMC119_Idle_D',enter:'FMC119_Enter_Idle_D',exit:'FMC119_Exit_Idle_D'});
export function bindSelectedIdle({assetSha,clipNames,targetNames}){
 if(assetSha!==ASSET_SHA||!Array.isArray(clipNames)||Object.values(CLIPS).some(n=>clipNames.filter(v=>v===n).length!==1)||!Array.isArray(targetNames)||targetNames.length!==42||targetNames[21]!=='FMC_posX_paw_curl'||targetNames[23]!=='FMC_negX_paw_curl')throw Error('Unverified idle-D asset');
 return Object.freeze({variant:'D',clips:CLIPS,enterSeconds:.4,exitSeconds:.4,holdSeconds:1,admitted:false});
}
// Only route these clips after the caller grants exclusive neutral/Idle ownership.
// No arbitrary gesture -> Idle transition solver yet.
export function resolveIdleClip({phase,idleOwned,assetSha}){
 if(assetSha!==ASSET_SHA||!Object.hasOwn(CLIPS,phase)||typeof idleOwned!=='boolean')throw Error('Invalid idle request');
 return idleOwned?{active:true,clip:CLIPS[phase],mode:'absolute',admitted:false}:{active:false,admitted:false};
}
