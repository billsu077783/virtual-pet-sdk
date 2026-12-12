import test from 'node:test';
import assert from 'node:assert/strict';
import {AnimationMixer} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createFixture} from '../tools/native/make-fixture.mjs';
import {createGlbPoseSampler} from '../packages/pet-core/src/fmc/fmc161-glb-sampler.mjs';
test('portable sampler matches actual Three GLTFLoader + AnimationMixer on native skin/morph fixture',async()=>{
 const bytes=createFixture(),sampler=createGlbPoseSampler(bytes);
 const gltf=await new GLTFLoader().parseAsync(bytes.buffer,'');
 const joint=await gltf.parser.getDependency('node',1),mesh=await gltf.parser.getDependency('node',0);
 const mixer=new AnimationMixer(gltf.scene),action=mixer.clipAction(gltf.animations[0]);action.play();
 for(const t of [0,.125,.25,.5,.625,.875,.999]){
  action.time=t;mixer.update(0);
  const pose=sampler.sample('NativeProbe',t,false);
  for(let k=0;k<3;k++)assert.ok(Math.abs(joint.position.toArray()[k]-pose.translations.ProbeJoint[k])<1e-6);
  assert.ok(Math.abs(mesh.morphTargetInfluences[0]-pose.morphs.ProbeMesh[0])<1e-6);
 }
 sampler.dispose();mixer.stopAllAction();mixer.uncacheRoot(gltf.scene);
 gltf.scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose();o.skeleton?.dispose();});
});
