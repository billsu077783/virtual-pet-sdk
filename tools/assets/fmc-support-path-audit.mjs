// Numerical solver-path diagnostic. Targets are not measured mesh contact,
// and this report does not admit an asset or establish safe ranges.
const finite=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);
const distance=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
function angle(a,b){
 const chord=Math.min(distance(a,b),distance(a,b.map(x=>-x)));
 return 4*Math.asin(Math.min(1,chord/2))*180/Math.PI;
}
export function auditSupportPath(sample,{steps=1024,supportNames,driftTolerance=1e-9,ikTolerance=1e-9}={}){
 if(typeof sample!=='function'||!Number.isInteger(steps)||steps<1||steps>65536||
 !Array.isArray(supportNames)||!supportNames.length||supportNames.some(k=>typeof k!=='string'||!k)||
 new Set(supportNames).size!==supportNames.length||
 ![driftTolerance,ikTolerance].every(x=>Number.isFinite(x)&&x>=0))throw Error('Invalid path audit configuration');
 const report={samples:steps+1,unsupportedSamples:0,maxIKResidual:0,maxPlantedTargetDrift:0,
 maxTargetStep:0,maxPelvisStep:0,maxJointStepDegrees:0,maxJoint:null,peakJointPhase:null};
 let prior,keys;
 for(let i=0;i<=steps;i++){
  const phase=i/steps,r=sample(phase),p=r?.pose;
  if(!p||!finite(p.pelvisOffset,3)||!p.rotations||!Object.keys(p.rotations).length||
   !Array.isArray(r.support)||r.support.length!==supportNames.length||r.support.some(x=>typeof x!=='boolean')||
   !Number.isFinite(r.error)||r.error<0)throw Error('Invalid support sample at '+phase);
  const current=Object.keys(p.rotations).sort();
  if(!keys)keys=current;
  if(current.length!==keys.length||current.some((k,j)=>k!==keys[j]))throw Error('Joint set changed at '+phase);
  if(!r.support.some(Boolean))report.unsupportedSamples++;
  report.maxIKResidual=Math.max(report.maxIKResidual,r.error);
  for(const k of keys){
   const q=p.rotations[k];
   if(!finite(q,4)||Math.abs(Math.hypot(...q)-1)>1e-8)throw Error('Invalid quaternion '+k+' at '+phase);
   if(prior){
    const a=angle(prior.pose.rotations[k],q);
    if(a>report.maxJointStepDegrees){report.maxJointStepDegrees=a;report.maxJoint=k;report.peakJointPhase=phase;}
   }
  }
  for(const [j,k] of supportNames.entries()){
   const target=r.targets?.[k];
   if(!finite(target,3))throw Error('Invalid support target '+k+' at '+phase);
   if(prior){
    const d=distance(prior.targets[k],target);
    report.maxTargetStep=Math.max(report.maxTargetStep,d);
    if(prior.support[j]&&r.support[j])report.maxPlantedTargetDrift=Math.max(report.maxPlantedTargetDrift,d);
   }
  }
  if(prior)report.maxPelvisStep=Math.max(report.maxPelvisStep,distance(prior.pose.pelvisOffset,p.pelvisOffset));
  // Snapshot only required values; a sampler may reuse mutable output buffers.
  prior={pose:{pelvisOffset:[...p.pelvisOffset],rotations:Object.fromEntries(keys.map(k=>[k,[...p.rotations[k]]]))},support:[...r.support],
   targets:Object.fromEntries(supportNames.map(k=>[k,[...r.targets[k]]]))};
 }
 return {...report,pass:report.unsupportedSamples===0&&report.maxIKResidual<=ikTolerance&&report.maxPlantedTargetDrift<=driftTolerance,
  scope:'sampled solver targets only; not mesh collision, physical balance, or visual acceptance'};
}
