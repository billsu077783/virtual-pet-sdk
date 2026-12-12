import test from 'node:test';
import assert from 'node:assert/strict';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createFixture} from '../tools/native/fixture-data.mjs';
import {createMobileProbeSession} from '../tools/native/fmc161-mobile-session.mjs';
import {bindThreeFrame} from '../packages/pet-core/src/fmc/fmc164-three-frame.mjs';
test('same mobile Float32 packet drives actual Three joint and morph',async()=>{
 const bytes=createFixture(),n=new DataView(bytes.buffer).getUint32(12,true),json=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+n)));
 const loaded=await new GLTFLoader().parseAsync(bytes.buffer,''),s=createMobileProbeSession(),apply=await bindThreeFrame(loaded,json,s.layoutJSON,s.width,'synthetic');
 assert.ok(s.command(1));assert.ok(s.command(3));
 const joint=await loaded.parser.getDependency('node',1),mesh=await loaded.parser.getDependency('node',0);
 for(const dt of [0,.1,.1,.25,.25]){const p=s.step(dt);apply(p);assert.deepEqual(joint.matrix.toArray(),Array.from(p.slice(1,17)));assert.equal(mesh.morphTargetInfluences[0],p[17]);}
 const p=s.step(.1);p[17]=NaN;assert.throws(()=>apply(p),/invalid frame/);
 const bad=JSON.parse(s.layoutJSON);bad.morphs[0].count=2;await assert.rejects(bindThreeFrame(loaded,json,JSON.stringify(bad),18,'synthetic'),/morph mapping/);
});
