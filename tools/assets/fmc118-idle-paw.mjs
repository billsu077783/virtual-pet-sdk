// Isolated pose target for the exact reviewed FMC117 diagnostic asset.
// Never add these absolute wrist targets to a baked action or its corrective channels.
export const ASSET_SHA='cca5dee0e5d452ecbd8f081dce113d0b3a347ef542964858cc1977428e03d6c4';
const options={D:[-.07267541438341141,.3666594624519348,-.23066812753677368,.8983715176582336],E:[.11348113417625427,.4186899662017822,.015338374301791191,.9008803963661194]};
const base=[.02065717987716198,.39756935834884644,-.10900690406560898,.910839855670929];
const normalized=q=>{const l=Math.hypot(...q);return q.map(v=>v/l)};
function slerp(a,b,t){a=normalized(a);b=normalized(b);if(t===0)return a;if(t===1)return b;let dot=a.reduce((s,v,i)=>s+v*b[i],0);if(dot<0){b=b.map(v=>-v);dot=-dot}dot=Math.max(-1,Math.min(1,dot));if(dot>.9995)return normalized(a.map((v,i)=>v+(b[i]-v)*t));const h=Math.acos(dot),s=Math.sin(h);return normalized(a.map((v,i)=>(v*Math.sin((1-t)*h)+b[i]*Math.sin(t*h))/s));}
export function sampleIdlePaw({assetSha,variant='D',weight=1,idleOwned=false}){
 if(assetSha!==ASSET_SHA||!Object.hasOwn(options,variant)||!Number.isFinite(weight)||weight<0||weight>1||typeof idleOwned!=='boolean')throw Error('Invalid idle paw diagnostic request');
 if(!idleOwned)return {active:false,admitted:false};
 const q=slerp(base,options[variant],weight),r=[q[0],-q[1],-q[2],q[3]];
 return {active:true,mode:'absolute',wrist:{R26H_posX_wrist:q,R26H_negX_wrist:r},curl:{FMC_posX_paw_curl:.3*weight,FMC_negX_paw_curl:.3*weight},admitted:false};
}
