// Lazy scratch Rig, shared immutable geometry/material, no playing mixer.
import {createContactGeometry} from './fmc147-contact-geometry.mjs';
export function createContactScratch({source,nodes,clone,createBridge}){
 let scratch=null,bridge=null,measure=null;
 function dispose(){
  bridge?.dispose();bridge=null;
  if(scratch){const skeletons=new Set();scratch.traverse(o=>{if(o.skeleton)skeletons.add(o.skeleton);});for(const s of skeletons)s.dispose();}
  scratch=null;measure=null;
 }
 function evaluate(reference,candidate){
  if(!measure){try{
   scratch=clone(source);const pairs=new Map();function pair(a,b){if(a.children.length!==b.children.length)throw Error('scratch topology mismatch');pairs.set(a,b);for(let i=0;i<a.children.length;i++)pair(a.children[i],b.children[i]);}pair(source,scratch);
   const map=Object.fromEntries(Object.entries(nodes).map(([k,v])=>[k,pairs.get(v)]));
   bridge=createBridge(map,scratch);measure=createContactGeometry(scratch,map.dragon_mesh,bridge.apply);
  }catch(e){dispose();throw e;}}
  return measure(reference,candidate);
 }
 return {evaluate,dispose};
}
