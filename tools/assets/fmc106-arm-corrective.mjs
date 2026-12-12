// FMC106 exact diagnostic asset binding. Not a runtime admission.
export const ASSET_SHA='1faf5491594b6dbbe45869d3ebda9621561b8e18709663a047c587ad32b675c2';
export const TARGETS=Object.freeze(['FMC105_raiseStrain','FMC105_hugStrain']);
export function bindArmCorrective({assetSha,targetNames}){
 if(assetSha!==ASSET_SHA||!Array.isArray(targetNames)||targetNames.length!==36||
 TARGETS.some((n,i)=>targetNames[34+i]!==n||targetNames.filter(x=>x===n).length!==1))
 throw Error('Unverified corrective asset layout');
 return Object.freeze({indices:[34,35],targets:TARGETS,admitted:false});
}
export function sampleArmCorrective({time}){
 if(!Number.isFinite(time)||time<0||time>4)throw Error('Invalid diagnostic time');
 const phase=Math.min(1,Math.floor(time/2)),u=(time-phase*2)/2;
 const e=u===0||u===1?0:Math.sin(Math.PI*u)**2;
 return {weights:phase===0?[e,0]:[0,e],admitted:false};
}
