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
