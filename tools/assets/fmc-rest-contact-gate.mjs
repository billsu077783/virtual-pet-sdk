// FMC62: explicit user-defined contact requirements. Input is actual evaluated
// mesh heights in one world coordinate frame, NOT bone positions.
// Region masks must be semantic surface masks (no horn/ear vertices as skull).
// No physical load, full collision, or visual admission is implied.
export const REST_CONTACT_RULES=Object.freeze({
 prone:Object.freeze({head:'frontHead',torso:'abdomen',feet:'both',hands:'optional',tail:'optional'}),
 side:Object.freeze({head:'sideHead',torso:'sideTorso',feet:'lower',hands:'lower',tail:'optional'}),
 supine:Object.freeze({head:'backHead',torso:'backTorso',feet:'both',hands:'optional',tail:'compressed'})
});
const finiteArray=(a,label)=>{if(!Array.isArray(a)||!a.length||!a.every(Number.isFinite))throw Error('Invalid evaluated heights: '+label);return a;};
const min=a=>a.reduce((x,y)=>Math.min(x,y),Infinity);
const max=a=>a.reduce((x,y)=>Math.max(x,y),-Infinity);
export function auditRestContact({kind,lowerSide,regions,fullHeights,contactBand=.015,penetrationTolerance=.001,minCoverage=.001,tailCompression}){
 if(!Object.hasOwn(REST_CONTACT_RULES,kind)||!regions||typeof regions!=='object'||
 !Number.isFinite(contactBand)||contactBand<=0||!Number.isFinite(penetrationTolerance)||penetrationTolerance<0||
 !Number.isFinite(minCoverage)||minCoverage<=0||minCoverage>1||
 (kind==='side'&&!['posX','negX'].includes(lowerSide)))throw Error('Invalid rest contact configuration');
 const rule=REST_CONTACT_RULES[kind],feet=rule.feet==='both'?['foot_posX','foot_negX']:['foot_'+lowerSide];
 const required=[rule.torso,rule.head,...feet,...(rule.hands==='lower'?['hand_'+lowerSide]:[])];
 const all=[...new Set([...required,'hand_posX','hand_negX','foot_posX','foot_negX','tail','horns'])];
 for(const k of all)finiteArray(regions[k],k);
 finiteArray(fullHeights,'full mesh');
 // Ground ONLY from the independent torso surface; tail is never a root-height anchor.
 const ground=min(regions[rule.torso]);
 const details=Object.fromEntries(all.map(k=>{
  const a=regions[k],gap=min(a)-ground;
  return [k,{gap,coverage:a.filter(y=>y-ground>=-penetrationTolerance&&y-ground<=contactBand).length/a.length,
   penetration:Math.max(0,-gap)}];
 }));
 const missing=required.filter(k=>details[k].gap>contactBand||details[k].coverage<minCoverage);
 const penetration=Math.max(0,ground-min(fullHeights));
 let compression=null;
 if(kind==='supine'){
  // Same welded tail patch vertex IDs before/after correction, same torso-relative
  // frame. Compression is a geometric height-span reduction, not a force model.
  if(tailCompression){
   const a=finiteArray(tailCompression.before,'tail before'),b=finiteArray(tailCompression.after,'tail after');
   if(a.length!==b.length||a.length<2)throw Error('Tail patch sample mismatch');
   const span=max(a)-min(a);
   const ratio=span>1e-8?(max(b)-min(b))/span:Infinity;
   compression={ratio,previousPenetration:Math.max(0,ground-min(a)),afterGap:min(b)-ground,
    pass:ground-min(a)>penetrationTolerance&&min(b)-ground>=-penetrationTolerance&&
     min(b)-ground<=contactBand&&ratio>=.2&&ratio<=.95};
  }
  if(!compression?.pass)missing.push('tailCompression');
 }
 return {kind,required,ground,groundOffset:-ground,details,missing,penetration,compression,
  pass:missing.length===0&&penetration<=penetrationTolerance&&details.horns.penetration<=penetrationTolerance,
  admitted:false,scope:'geometric contact gate only; visual, collision, transition and force validation remain separate'};
}


// FMC63: user clarified Q-style naturalness is the acceptance priority.
// Keep the strict diagnostic above for historical comparisons, but do not
// require every suggested contact or mandatory tail compression for admission.
// The caller MUST provide actual evaluated surface masks; exclude horns,
// ears, mane and tail from the head/torso grounding regions.
export function auditRelaxedRestContact({kind,lowerSide,regions,fullHeights,
 contactBand=.025,penetrationTolerance=.003,torsoGapWarning=.045,minCoverage=.001,allowHeadSupport=true}){
 if(!Object.hasOwn(REST_CONTACT_RULES,kind)||!regions||typeof regions!=='object'||
 ![contactBand,penetrationTolerance,torsoGapWarning,minCoverage].every(Number.isFinite)||
 contactBand<=0||penetrationTolerance<0||torsoGapWarning<0||minCoverage<=0||minCoverage>1||
 typeof allowHeadSupport!=='boolean'||(kind==='side'&&!['posX','negX'].includes(lowerSide)))
  throw Error('Invalid relaxed rest contact configuration');
 const rule=REST_CONTACT_RULES[kind];
 const feet=rule.feet==='both'?['foot_posX','foot_negX']:['foot_'+lowerSide];
 const preferred=[rule.torso,rule.head,...feet,...(kind==='side'?['hand_'+lowerSide]:[])];
 const labels=[...new Set([...preferred,'hand_posX','hand_negX','foot_posX','foot_negX','tail','horns'])];
 for(const k of labels)finiteArray(regions[k],k);
 finiteArray(fullHeights,'full mesh');
 const torsoMin=min(regions[rule.torso]),headMin=min(regions[rule.head]);
 // A soft head surface may legitimately share support. Never lower the
 // anchor to the tail, horn or full mesh minimum just to hide penetration.
 const ground=allowHeadSupport?Math.min(torsoMin,headMin):torsoMin;
 const details=Object.fromEntries(labels.map(k=>{
  const a=regions[k],gap=min(a)-ground;
  return [k,{gap,coverage:a.filter(y=>y-ground>=-penetrationTolerance&&y-ground<=contactBand).length/a.length,
   penetration:Math.max(0,-gap)}];
 }));
 const penetration=Math.max(0,ground-min(fullHeights));
 const blockers=[];
 if(penetration>penetrationTolerance)blockers.push('meshPenetration');
 if(details.horns.penetration>penetrationTolerance)blockers.push('hornPenetration');
 if(details.tail.penetration>penetrationTolerance)blockers.push('tailBelowIndependentSupport');
 const advisoryContacts=preferred.filter(k=>details[k].gap>contactBand||details[k].coverage<minCoverage);
 const warnings=[];
 if(details[rule.torso].gap>torsoGapWarning||details[rule.torso].coverage<minCoverage)warnings.push('reviewTorsoSupport');
 if(kind==='supine'&&details.tail.gap<=contactBand)warnings.push('reviewTailCompressionOrSideClearance');
 return {kind,preferred,ground,groundOffset:-ground,details,penetration,blockers,advisoryContacts,warnings,
  geometricClearance:!blockers.length,visualReviewRequired:true,admitted:false,
  scope:'Q-style advisory contact geometry; no automatic visual, dynamic, collision or physical admission'};
}
