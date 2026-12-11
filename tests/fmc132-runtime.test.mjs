import assert from "node:assert/strict";
import {createFmcController,EXPRESSIONS} from "../packages/pet-core/src/fmc/index.mjs";
import {createFmcBinding,RIG_LAYOUT,OWNED_BONES} from "../packages/pet-core/src/fmc/index.mjs";
import {readFile} from "node:fs/promises";
const own={contact:false},contact={contact:true};
const valid=f=>{
 const r=f.control;
 assert.ok(r.jawDegrees>=0&&r.jawDegrees<=18);
 assert.ok(!r.body[48]||r.jawDegrees<=14);
 assert.ok(!(r.body[46]+r.body[47])||r.jawDegrees<=3);
 assert.ok(Object.values(r.body).every(x=>Number.isFinite(x)&&x>=0&&x<=1));
 assert.ok([r.lidPos,r.lidNeg].every(a=>a.every(x=>x>=0&&x<=1)&&a.reduce((a,b)=>a+b,0)<=1+1e-9));
};
let count=0;
for(const a of EXPRESSIONS)for(const b of EXPRESSIONS){
 const c=createFmcController({autoBlink:false});
 c.setEmotion(a,.8,.2);c.advance(.3,own);
 c.setEmotion(b,1,.3);
 for(let i=0;i<30;i++){valid(c.advance(.01,own));count++;}
}
// interrupt from current state; raw shape is continuous, not restart at neutral.
const c=createFmcController({autoBlink:false});
 c.setEmotion("happy",1,.4);c.advance(.23,own);
const before=c.sample(own).control;c.setEmotion("laugh",1,.4);
assert.deepEqual(c.sample(own).control,before);
c.pause();const frozen=c.sample(own);assert.deepEqual(c.advance(30,own),frozen);c.resume();
c.advance(1,own);assert.equal(c.requestYawn(),true);assert.equal(c.setEmotion("surprised"),false);
for(let i=0;i<240;i++){valid(c.advance(.01,own));count++;}
c.advance(.01,own);assert.equal(c.setEmotion("surprised"),true);c.advance(.5,own);assert.equal(c.requestYawn(),false);
c.reset();c.setEmotion("sleepy");c.advance(.5,own);assert.equal(c.requestYawn(),true);
const protectedFrame=c.advance(.9,contact);assert.ok(protectedFrame.suppressed.includes("yawn cancelled by ownership"));assert.deepEqual(protectedFrame.control.motion.head,[0,0,0]);assert.equal(protectedFrame.control.physiology.breath,0);
const beforeBad=c.sample(own);assert.throws(()=>c.advance(1,{}));assert.deepEqual(c.sample(own),beforeBad);
assert.throws(()=>c.advance(-1,own));assert.throws(()=>c.setEmotion("bad"));assert.throws(()=>c.setEmotion("happy",NaN));
const s1=createFmcController({seed:42}),s2=createFmcController({seed:42});s1.setEmotion("happy");s2.setEmotion("happy");
let max=0;
for(let sec=1;sec<=120;sec++){
 let a,b;for(let i=0;i<30;i++)a=s1.advance(1/30,own);for(let i=0;i<60;i++)b=s2.advance(1/60,own);
 for(const k of ["lidPos","lidNeg"])for(let i=0;i<5;i++)max=Math.max(max,Math.abs(a.control[k][i]-b.control[k][i]));
 max=Math.max(max,Math.abs(a.control.physiology.breath-b.control.physiology.breath));
}
assert.ok(max<1e-8,`clock parity ${max}`);
console.log("controller cases",count,"30/60 parity",max);
if(process.env.FMC_GLB){
 const bytes=await readFile(process.env.FMC_GLB),binding=await createFmcBinding(bytes);
 const bad=Buffer.from(bytes);bad[bad.length-1]^=1;await assert.rejects(createFmcBinding(bad),/SHA/);
 const base={bones:Object.fromEntries(OWNED_BONES.map(k=>[k,[0,0,0,1]])),morphs:Object.fromEntries(Object.entries(RIG_LAYOUT).map(([k,a])=>[k,a.map(()=>0)]))};
 base.bones.tail_tip=[.2,0,0,.98];base.morphs.dragon_mesh[30]=.7;base.morphs.dragon_mesh[25]=.3;
 const old=structuredClone(base);
 const controller=createFmcController({autoBlink:false});controller.setEmotion("laugh");let f=controller.advance(.8,own);
 const out=binding.apply(base,f);assert.deepEqual(base,old);assert.equal(out.morphs.dragon_mesh[30],.7);assert.deepEqual(out.bones.tail_tip,base.bones.tail_tip);assert.ok(out.morphs.dragon_mesh[25]>=.3);
 assert.deepEqual(binding.apply(base,f),out);
 f=controller.sample({contact:true,face:true,gaze:true});assert.deepEqual(binding.apply(base,f),base);
 console.log("exact GLB gate, tamper rejection, pure pose binding passed");
}
