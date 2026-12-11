// Requires workspace Three.js; deliberately not skipped when dependency is absent.
import assert from "node:assert/strict";
import {Group,Mesh,BufferGeometry,Float32BufferAttribute,MeshBasicMaterial,AnimationClip,AnimationMixer,VectorKeyframeTrack,NumberKeyframeTrack} from "three";
import {clone} from "three/addons/utils/SkeletonUtils.js";
import {createThreePoseBridge} from "../packages/pet-core/src/fmc/fmc134-three-bridge.mjs";
import {RIG_LAYOUT} from "../packages/pet-core/src/fmc/fmc132-binding.mjs";
const root=new Group(),visible={},shadow={};
for(const [name,layout] of Object.entries(RIG_LAYOUT)){
 const g=new Group();g.name=name;root.add(g);visible[name]=g;
 for(let i=0;i<2;i++){
  const geom=new BufferGeometry();geom.setAttribute("position",new Float32BufferAttribute([0,0,0,1,0,0,0,1,0],3));
  geom.morphAttributes.position=layout.map(k=>{const a=new Float32BufferAttribute([0,0,0,1,0,0,0,1,0],3);a.name=k;return a;});
  const m=new Mesh(geom,new MeshBasicMaterial());m.name=name+"_primitive_"+i;g.add(m);
 }
}
const hidden=clone(root);
for(const n of Object.keys(visible))shadow[n]=hidden.getObjectByName(n);
const tracks=[new VectorKeyframeTrack("dragon_mesh.position",[0,2],[0,0,0,2,0,0])];
for(let i=0;i<2;i++){
 const v=new Array(98).fill(0);v[49+30]=1;
 tracks.push(new NumberKeyframeTrack("dragon_mesh_primitive_"+i+".morphTargetInfluences",[0,2],v));
}
const clips=[new AnimationClip("walk",2,tracks),new AnimationClip("idle",1,[new VectorKeyframeTrack("dragon_mesh.position",[0,1],[0,0,0,0,0,0])])];
const mixer=new AnimationMixer(hidden),bridge=createThreePoseBridge({visible,shadow,mixer,clips});
const a=bridge.sample("walk",1);assert.ok(Math.abs(a.translations.dragon_mesh[0]-1)<1e-7);assert.ok(Math.abs(a.morphs.dragon_mesh[30]-.5)<1e-7);
a.morphs.dragon_mesh[30]=.8;bridge.apply(a);
assert.ok(visible.dragon_mesh.children.every(o=>o.morphTargetInfluences[30]===.8));
assert.ok(shadow.dragon_mesh.children.every(o=>Math.abs(o.morphTargetInfluences[30]-.5)<1e-7));
for(let i=0;i<120;i++)assert.ok(Math.abs(bridge.sample("walk",1).morphs.dragon_mesh[30]-.5)<1e-7);
assert.ok(Math.abs(bridge.sample("walk",5,false).translations.dragon_mesh[0]-2)<1e-7);
assert.equal(bridge.sample("idle",.5).morphs.dragon_mesh[30],0);
assert.ok(Math.abs(bridge.sample("walk",.5).morphs.dragon_mesh[30]-.25)<1e-7);
bridge.dispose();
root.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});
console.log("FMC134 actual Three AnimationMixer and multi-primitive bridge synthetic scene passed");
