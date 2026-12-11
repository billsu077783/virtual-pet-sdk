// FMC107 six exact-asset diagnostic correction channels; no production admission.
export const ASSET_SHA='2a26e034a13e8e6d41499de1ed5c5fb26f98315d9398a78ba37723879289c01d';
export const TARGETS=Object.freeze(['raise','hug'].flatMap(k=>[8,16,25].map(f=>`FMC107_${k}_${f}`)));
export function bindSegmentCorrective({assetSha,targetNames}){
 if(assetSha!==ASSET_SHA||!Array.isArray(targetNames)||targetNames.length!==40||TARGETS.some((n,i)=>targetNames[34+i]!==n||targetNames.filter(v=>v===n).length!==1))throw Error('Unverified corrective asset layout');
 return {indices:[34,35,36,37,38,39],targets:TARGETS,admitted:false};
}
export function sampleSegmentCorrective({time}){
 if(!Number.isFinite(time)||time<0||time>4)throw Error('Invalid diagnostic time');
 const raw=time*25,f=Math.abs(raw-Math.round(raw))<1e-9?Math.round(raw):raw;
 const phase=Math.min(1,Math.floor(f/50)),local=f-phase*50,g=Math.min(local,50-local),knots=[0,8,16,25],weights=[0,0,0,0,0,0];
 if(g>0){let j=0;while(j<2&&g>knots[j+1])j++;const u=(g-knots[j])/(knots[j+1]-knots[j]);if(j>0)weights[phase*3+j-1]=1-u;weights[phase*3+j]=u;}
 return {weights,admitted:false};
}
