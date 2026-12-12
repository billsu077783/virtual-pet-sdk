// FMC80: exact combined diagnostic layout, not production admission.
// Applies only to the two measured, separate action windows.
export const COMBINED_ASSET_SHA='03e2bd189f0922403999b3377880f434938668d4bf23ab3f90ae685f3160996f';
const tail=['FMC_posX_paw_curl','FMC_posX_paw_extend','FMC_negX_paw_curl','FMC_negX_paw_extend','FMC_breath','FMC_crouchSupport','FMC_straightRound','FMC65_supine_F2','FMC69_contact_supine','FMC69_contact_side','FMC69_contact_prone','FMC70_supineLumbar','FMC70_sideHeadChest','FMC79_raiseShoulder','FMC79_FMC_posX_paw_curl_boost','FMC79_FMC_posX_paw_extend_boost','FMC79_FMC_negX_paw_curl_boost','FMC79_FMC_negX_paw_extend_boost'];
const kinds=['wave','raise','hug','grab','rake','chop','tap'];
export function applyCombinedArmCorrectives({assetSha256,bodyMorphNames,weights,kind,time}){
 if(assetSha256!==COMBINED_ASSET_SHA||!Array.isArray(bodyMorphNames)||bodyMorphNames.length!==39||bodyMorphNames.slice(21).join(',')!==tail.join(',')||!Array.isArray(weights)||weights.length!==39||weights.some(v=>!Number.isFinite(v)||v<0||v>1)||weights.slice(34).some(v=>v!==0)||!kinds.includes(kind)||!Number.isFinite(time)||time<0||time>2)throw Error('Wrong or conflicting FMC80 diagnostic layout');
 const out=[...weights];
 if(kind==='raise'){const u=Math.max(0,Math.min(time/.5,1,(2-time)/.5));out[34]=u*u*(3-2*u);}
 if(kind==='grab')for(let i=0;i<4;i++)out[35+i]=.6*out[21+i];
 return {weights:out,physicalRequests:{},admitted:false};
}
