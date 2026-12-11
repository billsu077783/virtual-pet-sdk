// Exact-asset finite diagnostic corrective. No runtime admission.
export const ASSET_SHA='1e7d2151360f5f185680f06582a7bbadaee79bfee36a9d021dcf9e20b67d0a74';
const anchors=[28,34,37,43,46,49,55,58,61,67,70,73,76];
const knots=[24,...anchors,80];
export const TARGETS=Object.freeze(anchors.map(f=>`FMC112_leg_${f}`));
export function bindLowerCorrective({assetSha,targetNames}){
 if(assetSha!==ASSET_SHA||!Array.isArray(targetNames)||targetNames.length!==47||TARGETS.some((n,i)=>targetNames[34+i]!==n||targetNames.filter(v=>v===n).length!==1))throw Error('Unverified corrective asset layout');
 return {indices:anchors.map((_,i)=>34+i),targets:TARGETS,admitted:false};
}
export function sampleLowerCorrective({time}){
 if(!Number.isFinite(time)||time<0||time>4)throw Error('Invalid diagnostic time');
 const raw=time*25,f=Math.abs(raw-Math.round(raw))<1e-9?Math.round(raw):raw,w=anchors.map(()=>0);
 if(f>knots[0]&&f<knots.at(-1)){
  let j=0;while(f>knots[j+1])j++;
  const u=(f-knots[j])/(knots[j+1]-knots[j]);if(j>0)w[j-1]=1-u;if(j<anchors.length)w[j]=u;
 }
 return {weights:w,admitted:false};
}
