import test from 'node:test';
import assert from 'node:assert/strict';
import {CONTRACT} from '../packages/pet-core/src/fmc01-contract.mjs';
import {CHIBI_PROBE_SHA,sampleChibiSeatProbe,sampleChibiPawProbe,sampleChibiTailProbe,sampleChibiStraightPawProbe} from '../tools/assets/fmc-chibi-pose-probe.mjs';
test('private seat probes keep separate direction targets and do not scale bones',()=>{
 const a=sampleChibiSeatProbe({type:'crouch',assetSha256:CHIBI_PROBE_SHA}),b=sampleChibiSeatProbe({type:'straight',assetSha256:CHIBI_PROBE_SHA});
 assert.deepEqual(a.targets,{thighPitch:15,shinPitch:-90,solePitch:0,pelvisPitch:10,spread:.1});
 assert.equal(b.targets.solePitch,-90);assert.equal(b.targets.shinPitch,-10);
 for(const x of [a,b])for(const q of Object.values(x.pose.rotations))assert.ok(Math.abs(Math.hypot(...q)-1)<1e-9);
 assert.deepEqual(a.pose.pelvisOffset,[0,0,0]);
 assert.throws(()=>sampleChibiSeatProbe({type:'crouch',thighPitch:45,assetSha256:CHIBI_PROBE_SHA}));
 assert.throws(()=>sampleChibiSeatProbe({type:'straight',assetSha256:'wrong'}));
});
test('paw-led greeting owns active arm only, returns to idle and mirrors across sides',()=>{
 for(const t of [0,.125,.25,.5,.75,.875,1]){
  const a=sampleChibiPawProbe({side:'posX',phase:t,assetSha256:CHIBI_PROBE_SHA}),b=sampleChibiPawProbe({side:'negX',phase:t,assetSha256:CHIBI_PROBE_SHA});
  assert.equal(Object.keys(a.rotations).length,3);
  for(const [key,q] of Object.entries(a.rotations)){
   assert.ok(key.startsWith('R26H_posX_'));assert.ok(Math.abs(Math.hypot(...q)-1)<1e-9);
   const other=b.rotations[key.replace('posX','negX')];assert.ok(Math.hypot(...q.map((v,i)=>v-other[i]*(i===1||i===2?-1:1)))<1e-9);
   if(t===0||t===1)assert.ok(Math.hypot(...q.map((v,i)=>v-CONTRACT.idle[key][i]))<1e-9);
  }
 }
 assert.throws(()=>sampleChibiPawProbe({side:'posX',phase:NaN,assetSha256:CHIBI_PROBE_SHA}));
});

test('compact forepaw recipes mirror, own only selected limbs and preserve idle endpoints',()=>{
 for(const kind of ['greet','tuck','excited'])for(const phase of [0,.125,.25,.5,.75,.875,1]){
  const a=sampleChibiPawProbe({side:'both',phase,kind,assetSha256:CHIBI_PROBE_SHA}).rotations;
  assert.equal(Object.keys(a).length,6);
  for(const n of ['shoulder','elbow','wrist']){
   const key='R26H_posX_'+n,q=a[key],r=a['R26H_negX_'+n];
   assert.ok(Math.abs(Math.hypot(...q)-1)<1e-9);
   assert.ok(Math.hypot(...q.map((v,i)=>v-r[i]*(i===1||i===2?-1:1)))<1e-9);
   if(phase===0||phase===1)assert.ok(Math.hypot(...q.map((v,i)=>v-CONTRACT.idle[key][i]))<1e-9);
  }
  const one=sampleChibiPawProbe({side:'negX',phase,kind,assetSha256:CHIBI_PROBE_SHA}).rotations;
  assert.equal(Object.keys(one).length,3);
  for(const [k,q] of Object.entries(one))assert.deepEqual(q,a[k]);
 }
 assert.throws(()=>sampleChibiPawProbe({side:'both',kind:'invalid',phase:.5,assetSha256:CHIBI_PROBE_SHA}));
});
test('tail overlays remain independent of forepaws and lower body; endpoints return neutral',()=>{
 for(const kind of ['wag','lift'])for(const phase of [0,.125,.25,.5,.75,.875,1]){
  const r=sampleChibiTailProbe({kind,phase,assetSha256:CHIBI_PROBE_SHA}).rotations;
  assert.equal(Object.keys(r).length,4);
  for(const [k,q] of Object.entries(r)){
   assert.ok(k.startsWith('tail_'));assert.ok(Math.abs(Math.hypot(...q)-1)<1e-9);
   if(phase===0||phase===1)assert.ok(Math.hypot(q[0],q[1],q[2],q[3]-1)<1e-9);
  }
  const s=sampleChibiSeatProbe({type:'crouch',assetSha256:CHIBI_PROBE_SHA}).pose.rotations;
  const a=sampleChibiPawProbe({side:'both',phase,kind:'excited',assetSha256:CHIBI_PROBE_SHA}).rotations;
  const combined={...s,...a,...r};
  for(const k of Object.keys(s).filter(k=>/hip|knee|ankle|pelvis/.test(k)))assert.deepEqual(combined[k],s[k]);
 }
 assert.throws(()=>sampleChibiTailProbe({kind:'wag',phase:.5,intensity:.6,assetSha256:CHIBI_PROBE_SHA}));
 assert.throws(()=>sampleChibiTailProbe({kind:'wag',phase:.5,assetSha256:'wrong'}));
});

test('straight-seat forepaw retains its own relaxed base and owns only arms',()=>{
 const probe=phase=>sampleChibiStraightPawProbe({phase,assetSha256:CHIBI_PROBE_SHA}).rotations;
 const a=probe(0),b=probe(1);
 assert.deepEqual(a,b);
 assert.equal(Object.keys(a).length,6);
 assert.ok(Math.hypot(...a.R26H_posX_shoulder.map((v,i)=>v-CONTRACT.idle.R26H_posX_shoulder[i]))>.05);
 for(const phase of [0,.25,.5,.75,1]){
  const q=probe(phase);
  for(const n of ['shoulder','elbow','wrist']){
   const p=q['R26H_posX_'+n],m=q['R26H_negX_'+n];
   assert.ok(Math.abs(Math.hypot(...p)-1)<1e-9);
   assert.ok(Math.hypot(...p.map((v,i)=>v-m[i]*(i===1||i===2?-1:1)))<1e-9);
  }
  const body=sampleChibiSeatProbe({type:'straight',assetSha256:CHIBI_PROBE_SHA}).pose.rotations;
  const combined={...body,...q};
  for(const k of Object.keys(body).filter(k=>/hip|knee|ankle|pelvis|tail_/.test(k)))assert.deepEqual(combined[k],body[k]);
 }
 assert.throws(()=>sampleChibiStraightPawProbe({phase:NaN,assetSha256:CHIBI_PROBE_SHA}));
 assert.throws(()=>sampleChibiStraightPawProbe({phase:.5,assetSha256:'wrong'}));
});
