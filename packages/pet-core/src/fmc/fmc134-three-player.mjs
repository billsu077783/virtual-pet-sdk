// FMC134 Three.js host adapter. Experimental; pinned private asset profiles only.
import {AnimationMixer} from "three";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {clone} from "three/addons/utils/SkeletonUtils.js";
import {createFmcBinding,RIG_LAYOUT} from "./fmc132-binding.mjs";
import {createFmcRuntime} from "./fmc133-runtime.mjs";
import {createMotionTimeline} from "./fmc135-motion.mjs";
import {withPostureRoutes} from "./fmc141-posture.mjs";
import {createThreePoseBridge} from "./fmc134-three-bridge.mjs";
import {tailInertiaEligible} from "./fmc145-tail-inertia.mjs";
import {contactElasticRegion} from "./fmc147-contact-runtime.mjs";
import {createContactScratch} from "./fmc147-contact-scratch.mjs";
export async function createFmcThreePlayer(glb,{controllerOptions,assetProfile="fmc128"}={}){
 const source=glb instanceof Uint8Array?glb:glb instanceof ArrayBuffer?new Uint8Array(glb):null;
 if(!source)throw new TypeError("GLB bytes required");
 // Copy once: asset verified and loaded from the same immutable snapshot.
 const bytes=source.slice();
 const binding=await createFmcBinding(bytes,{assetProfile});
 const n=new DataView(bytes.buffer).getUint32(12,true);
 const json=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+n)));
 const loaded=await new GLTFLoader().parseAsync(bytes.buffer,"");
 const scene=loaded.scene;
 let bridge,runtime,hidden,scratch,disposed=false;
 function releaseHidden(){scratch?.dispose();if(!hidden)return;const s=new Set();hidden.traverse(o=>{if(o.skeleton)s.add(o.skeleton);});for(const k of s)k.dispose();}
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
  const motion=withPostureRoutes(createMotionTimeline(bridge),bridge);
  scratch=createContactScratch({source:hidden,nodes:shadow,clone,createBridge:(map,root)=>createThreePoseBridge({visible:map,shadow,mixer:new AnimationMixer(root),clips:[]})});
  runtime=createFmcRuntime({binding,controllerOptions,contactGeometry:scratch.evaluate,body:{sample:motion.sample},physics:{sample({time}){const contact=motion.contact();return {contact,tailInertia:tailInertiaEligible(motion.state(time),contact),elasticRegion:contactElasticRegion(motion.state(time),contact)};}}});
  const check=()=>{if(disposed)throw new Error("player disposed");};
  function advance(dt=0,input){check();const frame=runtime.advance(dt,input);bridge.apply(frame.pose);scene.updateMatrixWorld(true);return frame;}
  function play(name,options){check();motion.play(name,options,runtime.getClock().time);return advance(0);}
  function reset(){check();runtime.reset();motion.reset();return advance(0);}
  function dispose(){if(disposed)return;disposed=true;bridge.dispose();releaseHidden();release();}
  const out={scene,clips:bridge.clips,advance,play,reset,dispose, playPosture(id,options){check();motion.playPosture(id,options,runtime.getClock().time);return advance(0);},exitPosture(){check();return motion.exitPosture(runtime.getClock().time);},switchPosture(id,options){check();motion.switchPosture(id,options,runtime.getClock().time);return advance(0);},requestTailImpulse(strength){check();return runtime.requestTailImpulse(strength);},requestContactElastic(){check();return runtime.requestContactElastic();},getContactElasticState(){check();return runtime.getContactElasticState();},getMotionState(){check();return motion.state(runtime.getClock().time);},
   setEmotion(...args){check();return runtime.setEmotion(...args);},requestYawn(){check();return runtime.requestYawn();},
   pause(){check();runtime.pause();},resume(){check();runtime.resume();},getClock(){check();return runtime.getClock();}};
  advance(0);
  return out;
 }catch(e){bridge?.dispose();releaseHidden();release();throw e;}
}
