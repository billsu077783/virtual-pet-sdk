import test from 'node:test';
import assert from 'node:assert/strict';
import {resolvePose} from '../packages/pet-core/src/fmc01-contract.mjs';
import {CHIBI_PROBE_SHA,CHIBI_SEAT_RIG,sampleHipSwingSeatProbe} from '../tools/assets/fmc-chibi-pose-probe.mjs';
const sample=(options={})=>sampleHipSwingSeatProbe({assetSha256:CHIBI_PROBE_SHA,...options});
const base=resolvePose({},'integrated',{psd:false});
const axis=(i,d)=>{const q=[0,0,0,Math.cos(d*Math.PI/360)];q[i]=Math.sin(d*Math.PI/360);return q;};
const near=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]))<1e-10;
test('hip swing keeps knee, ankle, arms, tail and morphs at standing baseline',()=>{
 for(const hipPitch of [55,60,65,75,85,90])for(const spread of [0,15,25])for(const amount of [0,.25,.5,.75,1]){
  const x=sample({hipPitch,spread,amount});
  assert.equal(x.rig,CHIBI_SEAT_RIG);
  for(const [key,q] of Object.entries(base.rotations)){
   if(!['posX_hip','negX_hip'].includes(key))assert.deepEqual(x.pose.rotations[key],q);
   else assert.ok(Math.abs(Math.hypot(...x.pose.rotations[key])-1)<1e-10);
  }
  assert.deepEqual(x.pose.morphs,base.morphs);
 }
});
test('90-degree endpoint maps standing downward sole normal forward, ankle correction opt-in',()=>{
 const x=sample({hipPitch:90,spread:0});
 for(const s of ['posX','negX'])assert.ok(near(x.pose.rotations[s+'_hip'],axis(0,-90)));
 const y=sample({ankleCorrection:20});
 for(const s of ['posX','negX']){
  assert.ok(near(y.pose.rotations[s+'_ankle'],axis(0,-20)));
  assert.deepEqual(y.pose.rotations[s+'_knee'],base.rotations[s+'_knee']);
 }
 const z=sample({amount:0});
 for(const k of Object.keys(base.rotations))assert.ok(near(z.pose.rotations[k],base.rotations[k]));
 assert.throws(()=>sample({amount:NaN}));
 assert.throws(()=>sample({hipPitch:120}));
 assert.throws(()=>sample({assetSha256:'wrong'}));
});
