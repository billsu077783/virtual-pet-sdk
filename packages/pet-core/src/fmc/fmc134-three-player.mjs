// FMC134 Three.js host adapter. Experimental; exact private FMC128 only.
import {AnimationMixer} from "three";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {clone} from "three/addons/utils/SkeletonUtils.js";
import {createFmcBinding,RIG_LAYOUT} from "./fmc132-binding.mjs";
import {createFmcRuntime} from "./fmc133-runtime.mjs";
import {resolveFmcOwnership} from "./fmc133-physics-policy.mjs";
import {createThreePoseBridge} from "./fmc134-three-bridge.mjs";
export async function createFmcThreePlayer(glb,{controllerOptions}={}){
 const source=glb instanceof Uint8Array?glb:glb instanceof ArrayBuffer?new Uint8Array(glb):null;
 if(!source)throw new TypeError("GLB bytes required");
 // Copy once: asset verified and loaded from the same immutable snapshot.
 const bytes=source.slice();
 const binding=await createFmcBinding(bytes);
 const n=new DataView(bytes.buffer).getUint32(12,true);
 const json=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+n)));
 const loaded=await new GLTFLoader().parseAsync(bytes.buffer,"");
 const scene=loaded.scene;
 let bridge,runtime,hidden,disposed=false;
 function releaseHidden(){if(!hidden)return;const s=new Set();hidden.traverse(o=>{if(o.skeleton)s.add(o.skeleton);});for(const k of s)k.dispose();}
 function release(){
  const geometry=new Set(),materials=new Set(),textures=new Set(),images=new Set(),skeletons=new Set();
  scene.traverse(o=>{
   if(o.geometry)geometry.add(o.geometry);
   if(o.skeleton)skeletons.add(o.skeleton);
   for(const m of (Array.isArray(o.material)?o.material:o.material?[o.material]:[]))materials.add(m);
  });
  for(const m of materials)for(const v of Object.values(m))if(v?.isTexture)textures.add(v);
  for(const t of textures){if(t.source?.data?.close)images.add(t.source.data);t.dispose();}
  for(const i of images)i.close();
  for(const m of materials)m.dispose();
  for(const g of geometry)g.dispose();
  for(const s of skeletons)s.dispose();
  scene.removeFromParent();
 }
 try{
  hidden=clone(scene);const pairs=new Map();
  function pair(a,b){if(a.children.length!==b.children.length)throw new Error("clone topology mismatch");pairs.set(a,b);for(let i=0;i<a.children.length;i++)pair(a.children[i],b.children[i]);}
  pair(scene,hidden);
  const visible={},shadow={};
  for(const [i,node] of json.nodes.entries()){
   const o=await loaded.parser.getDependency("node",i);
   if(!pairs.has(o)||Object.hasOwn(visible,node.name))throw new Error("unmapped GLB node "+node.name);
   visible[node.name]=o;shadow[node.name]=pairs.get(o);
  }
  bridge=createThreePoseBridge({visible,shadow,mixer:new AnimationMixer(hidden),clips:loaded.animations});
  const catalog=new Set(bridge.clips.map(c=>c.name));
  const preserve={face:true,head:true,gaze:true,ear:true,breath:true};
  let current={name:"FMC119_Idle_D",loop:true,speed:1,start:0,ownership:{...preserve},contact:false};
  runtime=createFmcRuntime({binding,controllerOptions,body:{sample(time){return {pose:bridge.sample(current.name,Math.max(0,time-current.start)*current.speed,current.loop),ownership:current.ownership};}},physics:{sample(){return {contact:current.contact};}}});
  const check=()=>{if(disposed)throw new Error("player disposed");};
  function advance(dt=0){check();const frame=runtime.advance(dt);bridge.apply(frame.pose);scene.updateMatrixWorld(true);return frame;}
  function play(name,{loop=true,speed=1,ownership=preserve,contact}={}){
   check();
   if(!catalog.has(name)||typeof loop!=="boolean"||!Number.isFinite(speed)||speed<=0||speed>4)throw new RangeError("invalid motion");
   // All contact metadata is explicit. Unknown clips are not silently classified.
   resolveFmcOwnership(ownership,{contact});
   current={name,loop,speed,start:runtime.getClock().time,ownership:{...ownership},contact};
   return advance(0);
  }
  function reset(){check();runtime.reset();current={name:"FMC119_Idle_D",loop:true,speed:1,start:0,ownership:{...preserve},contact:false};return advance(0);}
  function dispose(){if(disposed)return;disposed=true;bridge.dispose();releaseHidden();release();}
  const out={scene,clips:bridge.clips,advance,play,reset,dispose,
   setEmotion(...args){check();return runtime.setEmotion(...args);},requestYawn(){check();return runtime.requestYawn();},
   pause(){check();runtime.pause();},resume(){check();runtime.resume();},getClock(){check();return runtime.getClock();}};
  advance(0);
  return out;
 }catch(e){bridge?.dispose();releaseHidden();release();throw e;}
}
