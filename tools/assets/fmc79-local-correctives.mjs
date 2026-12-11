// FMC79: bounded corrective overlays for separately measured diagnostic layouts.
// No collision solver, production admission, or automatic physical requests.
// Shoulder and paw layouts have NOT been verified together.
const SHA='734956090fabbed55aa77539bca2a186c0853ffb1c0b3bcbfb7b512025598df8';
export const CORRECTIVE_SOURCE_SHA=SHA;
const PAW=['FMC_posX_paw_curl','FMC_posX_paw_extend','FMC_negX_paw_curl','FMC_negX_paw_extend'];
export const PAW_BOOST_KEYS=Object.freeze(PAW.map(k=>'FMC79_'+k+'_boost'));
export const SHOULDER_KEY='FMC79_raiseShoulder';
const TAIL=['FMC_breath','FMC_crouchSupport','FMC_straightRound','FMC65_supine_F2','FMC69_contact_supine','FMC69_contact_side','FMC69_contact_prone','FMC70_supineLumbar','FMC70_sideHeadChest'];
function check({assetSha256,bodyMorphNames,weights},extra){
 if(assetSha256!==SHA||!Array.isArray(bodyMorphNames)||bodyMorphNames.length!==34+extra.length||bodyMorphNames.slice(21,25).join(',')!==PAW.join(',')||bodyMorphNames.slice(25,34).join(',')!==TAIL.join(',')||bodyMorphNames.slice(34).join(',')!==extra.join(',')||!Array.isArray(weights)||weights.length!==bodyMorphNames.length||weights.some(v=>!Number.isFinite(v)||v<0||v>1)||weights.slice(34).some(v=>v!==0))throw Error('Invalid or conflicting FMC79 diagnostic overlay');
}
export function applyRaiseShoulderCorrective(args){
 check(args,[SHOULDER_KEY]);
 const {kind,time,weights}=args;
 if(kind!=='raise'||!Number.isFinite(time)||time<0||time>2)throw Error('Only measured raise path supported');
 const u=Math.max(0,Math.min(time/.5,1,(2-time)/.5));
 return {weights:[...weights.slice(0,34),u*u*(3-2*u)],admitted:false,physicalRequests:{}};
}
export function applyPawBoost(args){
 check(args,PAW_BOOST_KEYS);
 const {kind,gain,weights}=args;
 if(kind!=='grab'||!Number.isFinite(gain)||gain<1||gain>2)throw Error('Only measured grab gain range supported');
 return {weights:[...weights.slice(0,34),...weights.slice(21,25).map(v=>v*(gain-1))],admitted:false,physicalRequests:{}};
}
