// Diagnostic mesh-height audit. Input heights must come from evaluated vertices
// in a common ground-normal coordinate system, with disjoint named region masks.
// No pose solver, physical stability certification, or automatic asset admission.
function heights(v,label){
 if(!Array.isArray(v)||!v.length||v.some(x=>!Number.isFinite(x)))throw Error('Invalid height samples: '+label);
 return v;
}
function minimum(v){return v.reduce((a,b)=>Math.min(a,b),Infinity);}
export function auditRestingSupport({regions,supportRegions,tailRegions,contactBand,penetrationTolerance,minCoverage}){
 if(!regions||typeof regions!=='object'||Array.isArray(regions)||!Array.isArray(supportRegions)||!supportRegions.length||
 !Array.isArray(tailRegions)||!tailRegions.length||
 ![contactBand,penetrationTolerance].every(x=>Number.isFinite(x)&&x>=0)||
 !Number.isFinite(minCoverage)||minCoverage<=0||minCoverage>1)throw Error('Invalid resting support configuration');
 const labels=[...supportRegions,...tailRegions];
 if(new Set(labels).size!==labels.length||labels.some(n=>typeof n!=='string'||!Object.hasOwn(regions,n)))throw Error('Invalid or overlapping region labels');
 const checked=Object.fromEntries(Object.entries(regions).map(([n,v])=>[n,heights(v,n)]));
 // The ground offset is derived exclusively from designated torso support.
 const supportMin=Math.min(...supportRegions.map(n=>minimum(checked[n])));
 const groundOffset=-supportMin;
 const details=Object.fromEntries(Object.entries(checked).map(([n,v])=>{
  const low=minimum(v)+groundOffset;
  const coverage=v.filter(h=>h+groundOffset>=-penetrationTolerance&&h+groundOffset<=contactBand).length/v.length;
  return [n,{minHeight:low,contactCoverage:coverage,penetration:Math.max(0,-low)}];
 }));
 const tailPenetration=Math.max(...tailRegions.map(n=>details[n].penetration));
 const maxPenetration=Math.max(...Object.values(details).map(r=>r.penetration));
 const insufficientSupport=supportRegions.filter(n=>details[n].contactCoverage<minCoverage);
 return {groundOffset,details,tailPenetration,maxPenetration,insufficientSupport,
  pass:insufficientSupport.length===0&&maxPenetration<=penetrationTolerance,
  scope:'sampled mesh heights only; not physical support forces, mesh collisions, or visual acceptance'};
}

// Fixed bind-weight masks. Exclude even small tail influence from ground support.
// Inputs are parallel arrays over the SAME referenced vertex IDs.
export function selectTorsoSupport({torsoWeights,tailWeights,minTorsoWeight=.85,maxTailWeight=1e-7}){
 if(!Array.isArray(torsoWeights)||!Array.isArray(tailWeights)||torsoWeights.length!==tailWeights.length||!torsoWeights.length||
 ![minTorsoWeight,maxTailWeight].every(x=>Number.isFinite(x)&&x>=0&&x<=1)||
 minTorsoWeight<=0||maxTailWeight>1e-7)throw Error('Invalid support weight mask');
 const support=[],excluded=[];
 for(let i=0;i<torsoWeights.length;i++){
  const a=torsoWeights[i],b=tailWeights[i];
  if(![a,b].every(x=>Number.isFinite(x)&&x>=0&&x<=1+1e-6)||a+b>1+1e-6)throw Error('Invalid disjoint skin weights');
  if(a>=minTorsoWeight){if(b<=maxTailWeight)support.push(i);else excluded.push(i);}
 }
 if(!support.length)throw Error('No tail-independent torso support vertices');
 return {support,excluded};
}
