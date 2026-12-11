import assert from "node:assert/strict";
import {contactElasticScale,resolveElasticSupport} from "../packages/pet-core/src/fmc/fmc138-elastic-contact.mjs";
let samples=0;
for(const peakTime of [.05,.16,.32,1,2])for(const amplitude of [0,.01,.025,.05]){
 for(let i=0;i<=240;i++){
  const elapsed=peakTime*i/24;
  const s=contactElasticScale({elapsed,amplitude,peakTime,authoredPressure:.7});
  assert.ok(s>=1-amplitude-1e-12&&s<=1);
  if(i===24)assert.ok(Math.abs(s-(1-amplitude))<1e-12);
  assert.equal(contactElasticScale({elapsed,amplitude,peakTime,authoredPressure:0}),1);
  samples++;
 }
}
assert.equal(contactElasticScale({elapsed:Number.MAX_VALUE,authoredPressure:1}),1);
assert.equal(contactElasticScale({elapsed:-1,authoredPressure:1}),1);
for(const bad of [{elapsed:NaN,authoredPressure:1},{elapsed:1,authoredPressure:-1},{elapsed:1,authoredPressure:1,amplitude:.051},{elapsed:1,authoredPressure:1,peakTime:0}])assert.throws(()=>contactElasticScale(bad));
const reference=Array.from({length:100},(_,i)=>i*.0002);
const geometry={reference,candidate:reference.map(v=>v-.02),referenceMinimum:-.01,candidateMinimum:-.03};
const a=resolveElasticSupport({requestedScale:.975,geometry});
assert.equal(a.accepted,true);assert.ok(Math.abs(a.offset-.02)<1e-12);
const b=resolveElasticSupport({requestedScale:.975,geometry:{...geometry,candidateMinimum:-.1}});
assert.equal(b.accepted,false);assert.equal(b.appliedScale,1);assert.equal(b.offset,0);
assert.deepEqual(resolveElasticSupport({requestedScale:1}),{accepted:true,appliedScale:1,offset:0,reasons:[]});
assert.throws(()=>resolveElasticSupport({requestedScale:NaN}));
assert.equal(resolveElasticSupport({requestedScale:.975,geometry}).offset,a.offset);
console.log("FMC138",samples,"analytic response samples and fallback/input checks passed");
