import test from 'node:test';
import assert from 'node:assert/strict';
import {localMatrix,encodeNativePose} from '../packages/pet-core/src/fmc/fmc161-native-pose.mjs';
test('glTF column-major TRS, morph order and validation',()=>{
 const m=localMatrix([0,0,Math.SQRT1_2,Math.SQRT1_2],[3,4,5],[2,3,4]);
 const expected=[0,2,0,0,-3,0,0,0,0,0,4,0,3,4,5,1];
 assert.ok(m.every((v,i)=>Math.abs(v-expected[i])<1e-6));
 assert.throws(()=>localMatrix([0,0,0,0],[0,0,0],[1,1,1]));
 assert.throws(()=>localMatrix([0,0,0,1],[1e100,0,0],[1,1,1]));
 const p={bones:{joint:[0,0,0,1]},translations:{joint:[0,0,0]},scales:{joint:[1,1,1]},morphs:{joint:[.25,.75]}};
 const a=encodeNativePose(p,['joint'],{joint:2});assert.equal(a.version,1);assert.deepEqual(a.morphs[0].weights,[.25,.75]);
 assert.throws(()=>encodeNativePose(p,['joint'],{joint:1}));assert.throws(()=>encodeNativePose(p,['joint','joint'],{joint:2}));
});
