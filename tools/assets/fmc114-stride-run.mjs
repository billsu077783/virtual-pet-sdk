// Exact-asset finite diagnostic corrective. No runtime admission.
export const ASSET_SHA='4e15ebfa5dabe5aa1cbf31ebc77c5f0a58dbaae1cccd780a17f846af20d4a286';
const anchors=[28,34,37,43,46,49,55,58,61,67,70,73,76];
const knots=[24,...anchors,80];
export const TARGETS=Object.freeze(anchors.map(f=>`FMC114_leg_${f}`));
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

import {samplePelvisToeRun} from './fmc111-pelvis-toe-run.mjs';
import {sampleBoundingRun} from './fmc110-bounding-run.mjs';
// Scale only locomotion displacement; retain the geometry-derived sole-roll offset.
export function sampleStrideRun(args){
 const b=samplePelvisToeRun(args), locomotion=sampleBoundingRun(args);
 const raw=args.time*25,f=Math.abs(raw-Math.round(raw))<1e-9?Math.round(raw):raw,r=f<=28||f>=76?0:Math.min(1,(f-28)/5,(76-f)/5),env=r*r*(3-2*r);
 const root=[...b.root];root[2]=1.5*root[2]+.012*env;
 const feet=Object.fromEntries(Object.entries(b.feet).map(([side,foot])=>{const world=[...foot.world];world[2]+=.5*(locomotion.feet[side].world[2]-args.restAnkles[side][2]);return [side,{...foot,world}];}));
 return {...b,root,feet,pelvisPitch:8*env,bodyDegrees:{...b.bodyDegrees,headPitch:b.bodyDegrees.headPitch+3.4*env},corrective:sampleLowerCorrective(args).weights,admitted:false};
}
