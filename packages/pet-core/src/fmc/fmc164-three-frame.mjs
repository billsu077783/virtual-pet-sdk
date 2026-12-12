// Renderer adapter for the exact Float32 layout shared by mobile native hosts.
import {RIG_LAYOUT} from './fmc132-binding.mjs';
export async function bindThreeFrame(loaded,json,layoutJSON,width,profile){
 const real=profile==='fmc144',layout=JSON.parse(layoutJSON);
 if(!real&&profile!=='synthetic')throw Error('unknown profile');
 if(layout.version!==1||!Array.isArray(layout.nodes)||!Array.isArray(layout.morphs)||layout.nodes.length!==(real?49:1)||layout.morphs.length!==(real?6:1)||width!==(real?851:18))throw Error('frame layout mismatch');
 const map=new Map(),nodesInScene=new Set();loaded.scene.traverse(o=>nodesInScene.add(o));
 for(let i=0;i<json.nodes.length;i++){const name=json.nodes[i].name,o=await loaded.parser.getDependency('node',i);if(!name||map.has(name)||!nodesInScene.has(o))throw Error('node map mismatch '+name);map.set(name,o);}
 const locals=[],morphs=[],seen=new Set();let offset=1,primitives=0;
 for(const n of layout.nodes){const o=map.get(n);if(!o||seen.has(n)||!o.matrix?.fromArray)throw Error('transform mapping '+n);seen.add(n);locals.push({o,offset});offset+=16;}
 if(real&&seen.size!==map.size)throw Error('incomplete node mapping');
 seen.clear();
 for(const m of layout.morphs){
  const o=map.get(m.name),count=m.count,p=m.primitives??1,targets=[];
  const names=real?RIG_LAYOUT[m.name]:['ProbeMorph'];
  if(!o||seen.has(m.name)||!names||names.length!==count)throw Error('morph mapping '+m.name);seen.add(m.name);
  o.traverse(v=>{if(v.morphTargetInfluences)targets.push(v);});
  if(targets.length!==p||targets.some(v=>v.morphTargetInfluences.length!==count||names.some((n,i)=>v.morphTargetDictionary?.[n]!==i)))throw Error('primitive morph layout '+m.name);
  morphs.push({targets,count,offset});offset+=count;primitives+=p;
 }
 if(offset!==width||primitives!==(real?14:1))throw Error('frame width/primitive mismatch');
 return function apply(frame){
  if(!(frame instanceof Float32Array)||frame.length!==width||frame.some(v=>!Number.isFinite(v)))throw Error('invalid frame');
  for(const {o,offset} of locals){o.matrixAutoUpdate=false;o.matrix.fromArray(frame,offset);o.matrixWorldNeedsUpdate=true;}
  for(const {targets,count,offset} of morphs)for(const o of targets)for(let i=0;i<count;i++)o.morphTargetInfluences[i]=frame[offset+i];
  loaded.scene.updateMatrixWorld(true);
 };
}
