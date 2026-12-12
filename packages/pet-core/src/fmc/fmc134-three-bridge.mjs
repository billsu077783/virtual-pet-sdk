// FMC134 Three.js adapter over renderer-neutral FMC160 pose port.
import {RIG_LAYOUT} from "./fmc132-binding.mjs";
import {createFmcPosePort} from "./fmc160-pose-port.mjs";
export function createThreePoseBridge({visible,shadow,mixer,clips}){
 const names=Object.keys(visible);
 if(names.length===0||names.length!==Object.keys(shadow).length||names.some(n=>!shadow[n]))throw new Error("rig map mismatch");
 const morphNames=Object.keys(RIG_LAYOUT);
 const targets=(node,name)=>{
  const a=[];node.traverse(o=>{if(o.morphTargetInfluences)a.push(o);});
  const layout=RIG_LAYOUT[name];
  if(!a.length||a.some(o=>o.morphTargetInfluences.length!==layout.length||layout.some((k,i)=>o.morphTargetDictionary?.[k]!==i)))throw new Error("morph layout mismatch "+name);
  return a;
 };
 const vm=Object.fromEntries(morphNames.map(n=>[n,targets(visible[n],n)]));
 const sm=Object.fromEntries(morphNames.map(n=>[n,targets(shadow[n],n)]));
 const catalog=new Map(clips.map(c=>[c.name,c]));
 if(catalog.size!==clips.length)throw new Error("duplicate clip names");
 let action=null,selected=null;
 return createFmcPosePort({nodes:names,morphLayout:RIG_LAYOUT,clips,driver:{
  sampleClip(name,time){
   if(selected!==name){mixer.stopAllAction();action=mixer.clipAction(catalog.get(name));action.reset().play();selected=name;}
   action.enabled=true;action.paused=false;action.time=time;mixer.update(0);
  },
  readLocal(n){const o=shadow[n];return {rotation:o.quaternion.toArray(),translation:o.position.toArray(),scale:o.scale.toArray()};},
  readMorph(n){const a=Array.from(sm[n][0].morphTargetInfluences);
   if(a.some(x=>!Number.isFinite(x))||sm[n].some(o=>o.morphTargetInfluences.some((x,i)=>Math.abs(x-a[i])>1e-6)))throw new Error("inconsistent primitive weights "+n);
   return a;},
  writeLocal(n,p){const o=visible[n];o.quaternion.fromArray(p.rotation);o.position.fromArray(p.translation);o.scale.fromArray(p.scale);},
  writeMorph(n,v){for(const o of vm[n])for(let i=0;i<v.length;i++)o.morphTargetInfluences[i]=v[i];},
  dispose(){mixer.stopAllAction();mixer.uncacheRoot(mixer.getRoot());}
 }});
}
