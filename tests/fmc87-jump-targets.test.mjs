import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleJump,sampleLandingFeedback} from '../tools/assets/fmc87-jump-targets.mjs';
const restAnkles={posX:[.26,-.866,.344],negX:[-.26,-.866,.344]};
const close=(a,b,t=1e-8)=>assert.ok(Math.abs(a-b)<t,`${a} vs ${b}`);
for(const [mode,d] of [['stationary',0],['short',.20],['long',.36]]){
 test(`${mode}: support, flight, landing-only response and endpoints`,()=>{
  for(let f=0;f<=40;f+=.5){
   const r=sampleJump({mode,time:f/25,restAnkles});
   assert.equal(r.flight,f>10&&f<24);assert.equal(r.admitted,false);
   for(const s of Object.keys(restAnkles)){
    const v=r.feet[s].world;
    if(!r.flight){close(v[1],restAnkles[s][1]);close(v[2],restAnkles[s][2]+(f>=24?d:0))}
    else assert.ok(v[1]>restAnkles[s][1]);
   }
   assert.equal(!!r.physicalRequests.landing,f>24&&f<40);
  }
  const s=f=>sampleJump({mode,time:f/25,restAnkles}),h=1e-5;
  close(s(0).root[2],0);close(s(40).root[2],d);
  for(const f of [10,24])for(let j=0;j<3;j++)close((s(f).root[j]-s(f-h).root[j])/h,(s(f+h).root[j]-s(f).root[j])/h,1e-5);
 });
}
test('landing feedback only on contact, bounded and settles',()=>{
 for(const impact of [0,.3,1])for(let i=0;i<=100;i++){
  const r=sampleLandingFeedback({elapsed:i/100,duration:1,impact,contact:true});
  assert.ok(r.weight>=0&&r.weight<=impact);assert.ok(r.rootCompression<=.06);
  assert.equal(sampleLandingFeedback({elapsed:i/100,duration:1,impact,contact:false}).active,false);
  if(i===0||i===100)assert.equal(r.active,false);
 }
});
test('reject invalid inputs',()=>{
 assert.throws(()=>sampleJump({mode:'run',time:0,restAnkles}));
 assert.throws(()=>sampleJump({mode:'short',time:2,restAnkles}));
 assert.throws(()=>sampleLandingFeedback({elapsed:0,duration:0,impact:.5,contact:true}));
 assert.throws(()=>sampleLandingFeedback({elapsed:0,duration:1,impact:2,contact:true}));
});
