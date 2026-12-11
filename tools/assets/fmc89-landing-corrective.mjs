// FMC89 position-only corrective for the exact private diagnostic candidate.
// Generic landing response remains in FMC87. No automatic runtime admission.
import {sampleLandingFeedback} from './fmc87-jump-targets.mjs';
export const FMC89_ASSET_SHA='12c1f8f81ef395bd2ead9e2f5ea7d80e59f46ad9c62e485e5fcbe45d3b5a8698';
export const FMC89_TARGET='FMC89_landingCompression';
export function bindLandingCorrective({assetSha,targetNames}){
 if(assetSha!==FMC89_ASSET_SHA||!Array.isArray(targetNames)||targetNames.length!==35||targetNames[34]!==FMC89_TARGET||targetNames.filter(v=>v===FMC89_TARGET).length!==1)throw Error('Unverified corrective asset layout');
 return Object.freeze({target:FMC89_TARGET,index:34,admitted:false});
}
export function sampleLandingCorrective(input){
 const response=sampleLandingFeedback(input);
 return {target:FMC89_TARGET,weight:response.weight,active:response.active,admitted:false};
}
