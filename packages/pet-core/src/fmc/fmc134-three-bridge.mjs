// FMC134: adapter between one hidden motion rig and one visible rig.
// No Three dependency here: the caller supplies the cloned hierarchy and mixer.
import {RIG_LAYOUT} from "./fmc132-binding.mjs";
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
 let action=null,selected=null,disposed=false;
 const check=()=>{if(disposed)throw new Error("bridge disposed");};
 function sample(name,seconds,loop=true){
  check();
  const clip=catalog.get(name);
  if(!clip||!Number.isFinite(seconds)||seconds<0||!Number.isFinite(clip.duration)||clip.duration<=0)throw new RangeError("invalid clip or time");
  if(selected!==name){
   mixer.stopAllAction();
   action=mixer.clipAction(clip);
   action.reset().play();
   selected=name;
  }
  // Explicit local time and zero-delta evaluation: the hidden rig is never
  // overlaid by expression. No feedback from the previous visible frame.
  action.enabled=true;action.paused=false;
  action.time=loop?seconds%clip.duration:Math.min(seconds,clip.duration);
  mixer.update(0);
  const pose={bones:{},morphs:{},translations:{},scales:{}};
  for(const n of names){
   const o=shadow[n];pose.bones[n]=o.quaternion.toArray();pose.translations[n]=o.position.toArray();pose.scales[n]=o.scale.toArray();
  }
  for(const n of morphNames){
   const a=Array.from(sm[n][0].morphTargetInfluences);
   if(a.some(x=>!Number.isFinite(x))||sm[n].some(o=>o.morphTargetInfluences.some((x,i)=>Math.abs(x-a[i])>1e-6)))throw new Error("inconsistent primitive weights "+n);
   pose.morphs[n]=a;
  }
  return pose;
 }
 function apply(pose){
  check();
  const finite=(a,n)=>a?.length===n&&Array.from(a).every(Number.isFinite);
  // Validate all inputs before mutating the visible rig.
  for(const n of names)if(!finite(pose.bones[n],4)||!finite(pose.translations[n],3)||!finite(pose.scales[n],3))throw new Error("invalid pose "+n);
  for(const n of morphNames)if(!finite(pose.morphs[n],RIG_LAYOUT[n].length))throw new Error("invalid morph "+n);
  for(const n of names){
   const o=visible[n];o.quaternion.fromArray(pose.bones[n]);o.position.fromArray(pose.translations[n]);o.scale.fromArray(pose.scales[n]);
  }
  for(const n of morphNames)for(const o of vm[n])for(let i=0;i<pose.morphs[n].length;i++)o.morphTargetInfluences[i]=pose.morphs[n][i];
 }
 function dispose(){if(disposed)return;disposed=true;mixer.stopAllAction();mixer.uncacheRoot(mixer.getRoot());}
 return {sample,apply,dispose,clips:clips.map(c=>({name:c.name,duration:c.duration}))};
}
