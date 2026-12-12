import test from 'node:test';
import assert from 'node:assert/strict';
import {auditRestingSupport,selectTorsoSupport} from '../tools/assets/fmc-resting-support-audit.mjs';
const config={supportRegions:['back','pelvis'],tailRegions:['tail'],contactBand:.02,penetrationTolerance:.001,minCoverage:.5};
test('tail below torso is flagged rather than raising the torso to rest on tail',()=>{
 const a=auditRestingSupport({...config,regions:{back:[.1,.11,.12],pelvis:[.11,.11,.12],tail:[-.1,.3],head:[.2]}});
 assert.equal(a.groundOffset,-.1);assert.ok(Math.abs(a.tailPenetration-.2)<1e-10);assert.equal(a.pass,false);
});
test('a single torso vertex cannot certify broad resting contact',()=>{
 const a=auditRestingSupport({...config,regions:{back:[0,.4,.5,.6],pelvis:[.01,.01,.02,.2],tail:[.3,.4]}});
 assert.deepEqual(a.insufficientSupport,['back']);assert.equal(a.pass,false);
});
test('torso-supported, nonpenetrating synthetic sample passes height gate only',()=>{
 const a=auditRestingSupport({...config,regions:{back:[0,.01,.02,.4],pelvis:[.01,.01,.02,.3],tail:[0,.05,.3],head:[.2]}});
 assert.equal(a.pass,true);assert.equal(a.tailPenetration,0);
 assert.throws(()=>auditRestingSupport({...config,tailRegions:['back'],regions:{back:[0],pelvis:[0]}}));
 assert.throws(()=>auditRestingSupport({...config,regions:{back:[0],pelvis:[NaN],tail:[0]}}));
});

test('ground support mask excludes mixed tail-influenced torso vertices',()=>{
 const r=selectTorsoSupport({torsoWeights:[.99,.9,.85,.84,1],tailWeights:[.01,.00001,0,0,0]});
 assert.deepEqual(r.support,[2,4]);assert.deepEqual(r.excluded,[0,1]);
 assert.throws(()=>selectTorsoSupport({torsoWeights:[.9],tailWeights:[.1]}));
 assert.throws(()=>selectTorsoSupport({torsoWeights:[.9],tailWeights:[.1],maxTailWeight:.1}));
 assert.throws(()=>selectTorsoSupport({torsoWeights:[1],tailWeights:[.1]}));
});
