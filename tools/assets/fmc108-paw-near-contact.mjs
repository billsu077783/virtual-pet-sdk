// FMC108 reviewed finite hug adjustment, not an anatomical palm or physical contact solver.
// Local glTF quaternion postmultiplication; zero on the entire raise phase.
export const ASSET_SHA='d9cce5c7eb2aa8622c96275e1de3fc1eee8e14fad084160075c1ccaee1f2e6d1';
const targets=['raise','hug'].flatMap(k=>[8,16,25].map(f=>`FMC107_${k}_${f}`));
export function bindPawNearContact({assetSha,targetNames}){
 if(assetSha!==ASSET_SHA||!Array.isArray(targetNames)||targetNames.length!==40||targets.some((n,i)=>targetNames[34+i]!==n||targetNames.filter(x=>x===n).length!==1))throw Error('Unverified asset layout');
 const curlIndices=['posX','negX'].map(s=>targetNames.indexOf(`FMC_${s}_paw_curl`));
 if(curlIndices[0]!==21||curlIndices[1]!==23||['posX','negX'].some(s=>targetNames.filter(x=>x===`FMC_${s}_paw_curl`).length!==1))throw Error('Unverified curl layout');
 return {curlIndices,admitted:false};
}
export function samplePawNearContact({time}){
 if(!Number.isFinite(time)||time<0||time>4)throw Error('Invalid diagnostic time');
 const u=(time-2)/2,e=u<=0||u>=1?0:Math.sin(Math.PI*u)**2;
 const a=10*e,h=a*Math.PI/360;
 return {wristDegrees:{posX:-a,negX:a},localDelta:{posX:[0,0,-Math.sin(h),Math.cos(h)],negX:[0,0,Math.sin(h),Math.cos(h)]},curl:.25*e,admitted:false};
}
// Threshold is a diagnostic model-unit convention, not physical contact evidence.
export function summarizeNearContact({posX,negX,regionalNewPeak,threshold=.002}){
 if(!Number.isFinite(threshold)||threshold<=0||!Number.isInteger(regionalNewPeak)||regionalNewPeak<0)throw Error('Invalid contact diagnostic');
 const near={};
 for(const [s,r] of Object.entries({posX,negX})){
  if(!r||!(r.opposedMin===null||Number.isFinite(r.opposedMin)&&r.opposedMin>=0))throw Error('Invalid surface distance');
  near[s]=r.opposedMin!==null&&r.opposedMin<=threshold;
 }
 return {near,bilateralNear:near.posX&&near.negX&&regionalNewPeak===0,regionalNewPeak,contactCertified:false,admitted:false};
}
