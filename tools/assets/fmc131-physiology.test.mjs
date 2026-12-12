import assert from "node:assert/strict";
import {dynamicExpression} from "./fmc130-dynamic.mjs";
import {blendEmotion,physiology,physiologyAtTime,eventEnvelope,EXPRESSIONS} from "./fmc131-physiology.mjs";
let count=0;
const check=r=>{
 assert.ok(r.jawDegrees>=0&&r.jawDegrees<=18);
 assert.ok(r.body[48]===0||r.jawDegrees<=14);
 assert.ok(r.body[46]+r.body[47]===0||r.jawDegrees<=3);
 assert.ok(Object.values(r.body).every(x=>Number.isFinite(x)&&x>=0&&x<=1));
 assert.ok([r.lidNeg,r.lidPos].every(a=>a.every(x=>x>=0&&x<=1)&&a.reduce((s,x)=>s+x,0)<=1+1e-9));
 count++;
};
for(const a of EXPRESSIONS)for(const b of EXPRESSIONS){
 assert.deepEqual(blendEmotion(a,b,0,.25).r,dynamicExpression(a,1,.25));
 assert.deepEqual(blendEmotion(a,b,1,.25).r,dynamicExpression(b,1,.25));
 for(let i=0;i<=20;i++)check(physiology(blendEmotion(a,b,i/20,.25).r));
}
for(let i=0;i<=2400;i++){
 const r=physiologyAtTime(dynamicExpression("sleepy",1,.25),{seconds:i/1000,blinkStart:.25,yawnStart:0});
 check(r);assert.ok(r.physiology.tongue.every(x=>x>=0&&x<=.18));
}
assert.equal(blendEmotion("happy","laugh",.5,.25).mode,"direct");
assert.ok(blendEmotion("happy","laugh",.5,.25).r.jawDegrees>0);
assert.equal(blendEmotion("shy","surprised",.5,.25).mode,"neutralBridge");
assert.throws(()=>physiology(dynamicExpression("surprised",1,0),{yawn:1}),RangeError);
assert.equal(physiologyAtTime(dynamicExpression("sleep",1,0,true),{seconds:1,protectHead:true}).physiology.breath,0);
assert.equal(physiologyAtTime(dynamicExpression("neutral",1,0),{seconds:1,breathOwned:true}).physiology.breath,0);
assert.equal(eventEnvelope(0,0,.24,.35,.08),0);
assert.equal(eventEnvelope(.24,0,.24,.35,.08),0);
console.log("FMC131 verified",count,"samples");
