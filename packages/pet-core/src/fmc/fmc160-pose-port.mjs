// Renderer-neutral pose IO: canonical glTF local TRS (quaternion xyzw) and ordered morph weights.
// Driver methods must read a fresh authored pose and write only to the visible rig.
// No DOM, Three.js, animation clock or physics policy. Structural validation precedes writes.
export function createFmcPosePort({nodes,morphLayout,driver,clips}={}){
 const names=Array.from(nodes??[]), morphNames=Object.keys(morphLayout??{});
 if(!names.length||new Set(names).size!==names.length||names.some(n=>typeof n!=='string'||!n)||morphNames.some(n=>!names.includes(n)))throw Error('invalid rig layout');
 const counts=Object.fromEntries(morphNames.map(n=>[n,morphLayout[n]?.length]));
 if(morphNames.some(n=>!Number.isSafeInteger(counts[n])||counts[n]<1||new Set(morphLayout[n]).size!==counts[n]))throw Error('invalid morph layout');
 for(const k of ['sampleClip','readLocal','readMorph','writeLocal','writeMorph','dispose'])if(typeof driver?.[k]!=='function')throw Error('missing pose driver '+k);
 const catalog=new Map();
 for(const c of clips??[]){if(typeof c.name!=='string'||!c.name||!Number.isFinite(c.duration)||c.duration<=0||catalog.has(c.name))throw Error('invalid clip catalog');catalog.set(c.name,Object.freeze({name:c.name,duration:c.duration}));}
 let disposed=false;
 function check(){if(disposed)throw Error('bridge disposed');}
 function vec(v,n,label){if(!v||v.length!==n||Array.from(v).some(x=>!Number.isFinite(x)))throw Error('invalid pose '+label);return Array.from(v);}
 function local(q,t,s,name){return {rotation:vec(q,4,name),translation:vec(t,3,name),scale:vec(s,3,name)};}
 function sample(name,seconds,loop=true){
  check();const c=catalog.get(name);
  if(!c||!Number.isFinite(seconds)||seconds<0||typeof loop!=='boolean')throw RangeError('invalid clip or time');
  driver.sampleClip(name,loop?seconds%c.duration:Math.min(seconds,c.duration));
  const pose={bones:Object.create(null),translations:Object.create(null),scales:Object.create(null),morphs:Object.create(null)};
  for(const n of names){const p=driver.readLocal(n),v=local(p.rotation,p.translation,p.scale,n);pose.bones[n]=v.rotation;pose.translations[n]=v.translation;pose.scales[n]=v.scale;}
  for(const n of morphNames)pose.morphs[n]=vec(driver.readMorph(n),counts[n],n);
  // Plain records are the established FMC pose representation.
  return Object.fromEntries(Object.entries(pose).map(([k,v])=>[k,{...v}]));
 }
 function apply(pose){
  check();const tr=names.map(n=>[n,local(pose?.bones?.[n],pose?.translations?.[n],pose?.scales?.[n],n)]);
  const morph=morphNames.map(n=>[n,vec(pose?.morphs?.[n],counts[n],n)]);
  for(const [n,v] of tr)driver.writeLocal(n,v);
  for(const [n,v] of morph)driver.writeMorph(n,v);
 }
 return Object.freeze({sample,apply,clips:Object.freeze([...catalog.values()]),dispose(){if(disposed)return;disposed=true;driver.dispose();}});
}
