// Diagnostic replay of the private FMC77 33-key clips. No runtime admission.
export const GESTURE_ASSET='734956090fabbed55aa77539bca2a186c0853ffb1c0b3bcbfb7b512025598df8';
export const GESTURES=Object.freeze(['wave','raise','hug','grab','rake','chop','tap']);
const sides=['posX','negX'];
const joints=sides.flatMap(s=>['shoulder','elbow','wrist'].map(k=>`R26H_${s}_${k}`));
const isQ=q=>Array.isArray(q)&&q.length===4&&q.every(Number.isFinite)&&Math.abs(Math.hypot(...q)-1)<1e-5;
const normalize=q=>q.map(x=>x/Math.hypot(...q));
function slerp(a,b,t){a=normalize(a);b=normalize(b);let d=a.reduce((s,x,i)=>s+x*b[i],0);if(d<0){d=-d;b=b.map(x=>-x);}if(d>.999999)return normalize(a.map((x,i)=>x+t*(b[i]-x)));const th=Math.acos(Math.min(1,d)),den=Math.sin(th);return normalize(a.map((x,i)=>(x*Math.sin((1-t)*th)+b[i]*Math.sin(t*th))/den));}
const weights=v=>[Math.max(0,v),Math.max(0,-v)];
export function sampleGesturePath({assetSha256,kind,keys,time}){
 if(assetSha256!==GESTURE_ASSET||!GESTURES.includes(kind)||!Number.isFinite(time)||time<0||time>2||!Array.isArray(keys)||keys.length!==33)throw Error('Wrong diagnostic gesture binding');
 for(let i=0;i<33;i++){const k=keys[i];if(k?.time!==i/16||!k.q||Object.keys(k.q).length!==6||joints.some(j=>!isQ(k.q[j]))||!Array.isArray(k.paw)||k.paw.length!==2||k.paw.some(v=>!Number.isFinite(v)||Math.abs(v)>1))throw Error('Invalid gesture keys');}
 // Endpoints must agree and no residual paw curl/extension may remain.
 if(joints.some(j=>Math.abs(Math.abs(keys[0].q[j].reduce((s,x,i)=>s+x*keys[32].q[j][i],0))-1)>1e-5)||[...keys[0].paw,...keys[32].paw].some(v=>v!==0))throw Error('Non-returning gesture path');
 const i=Math.min(31,Math.floor(time*16)),u=time*16-i,a=keys[i],b=keys[i+1];
 const rotations=Object.fromEntries(joints.map(j=>[j,slerp(a.q[j],b.q[j],u)]));const morphs={};
 for(const [j,s] of sides.entries()){const aw=weights(a.paw[j]),bw=weights(b.paw[j]);for(const [n,k] of ['curl','extend'].entries())morphs[`FMC_${s}_paw_${k}`]=(1-u)*aw[n]+u*bw[n];}
 return {rotations,bodyMorphWeights:morphs,physicalRequests:{},admitted:false,scope:'diagnostic replay only; caller supplies exact measured keys, verifies ownership and collision separately'};
}
