// FMC75: measured offline Blender-only roll clearance candidate.
// Do not apply to the glTF joint-local basis or any runtime skeleton.
// Exact FMC74 diagnostic playback and Blender import basis are prerequisites.
export const ROLL_CLEARANCE_ASSET='0afc3fea669092ad7f6b71f7d09fd3c658a5a04626189b8dc0e14337e70675df';
export const ROLL_CLEARANCE_BASIS='blender-4.5.17-imported-pose-local';
export function sampleRollClearance({assetSha256,basis,sourceTime}){
 if(assetSha256!==ROLL_CLEARANCE_ASSET||basis!==ROLL_CLEARANCE_BASIS||!Number.isFinite(sourceTime)||sourceTime<0||sourceTime>27)throw Error('Wrong clearance diagnostic binding');
 const active=sourceTime>10.5&&sourceTime<12;
 const angle=active?8*Math.sin(Math.PI*(sourceTime-10.5)/1.5)**2:0;
 return {joint:'tail_base',axis:'z',angleDegrees:angle,composition:'postmultiply',admitted:false,scope:'offline candidate only; not a whole-body collision certificate'};
}
