import test from 'node:test';
import assert from 'node:assert/strict';
import {resolvePose,INTEGRATED_BODY_KEYS} from '../packages/pet-core/src/fmc01-contract.mjs';
import {EXPRESSIONS,VISEMES} from '../packages/pet-core/src/fmc01-expression.mjs';
import {FACE_V2_ASSET,FACE_V2_BODY_KEYS,isFaceV2Asset,sampleFaceV2,composeFaceV2,createFaceV2Player} from '../packages/pet-core/src/fmc01-face-v2.mjs';
const base={...resolvePose({'head.yaw':21,'R26H_posX_shoulder.x':10,'tail_base.y':12,'extra.posX_paw':.4,'extra.breath':.5},'integrated'),pelvisOffset:[0,.1,.3]};
test('V2 has exact diagnostic gate and independent geometry controls',()=>{
 assert.ok(isFaceV2Asset(FACE_V2_ASSET.bytes,FACE_V2_ASSET.sha256));assert.ok(!isFaceV2Asset(FACE_V2_ASSET.bytes,'bad'));assert.ok(!isFaceV2Asset(117606508,FACE_V2_ASSET.sha256));
 const moon=sampleFaceV2({id:'squint-laugh'}),angry=sampleFaceV2({id:'angry'}),puff=sampleFaceV2({id:'puff'});
 assert.equal(moon.geometry.moonPlus,1);assert.equal(angry.geometry.FMC2_cheek_posX,1);assert.equal(angry.geometry.FMC2_brow_angry_posX,1);assert.equal(puff.geometry.FMC2_mouthLine,1);
 for(const [mouth,k] of [['line','FMC2_mouthLine'],['frown','FMC2_mouthFrown'],['round','FMC2_mouthRound']])assert.equal(sampleFaceV2({id:'neutral',mouth}).geometry[k],1);
 assert.equal(sampleFaceV2({id:'neutral',mouth:'wide'}).geometry.jawDegrees,32);
 assert.throws(()=>sampleFaceV2({id:'neutral',jawDegrees:33}));assert.throws(()=>sampleFaceV2({id:'neutral',mouth:'bad'}));
});
test('V2 geometry remains normalized and preserves non-face data',()=>{
 let count=0;for(const id of Object.keys(EXPRESSIONS))for(const intensity of [0,.5,1])for(const side of ['posX','negX'])for(let i=0;i<=16;i++){
 const f=sampleFaceV2({id,intensity,side,time:i/8}),p=composeFaceV2(base,f.controls,f.geometry);
 count++;assert.equal(p.morphs.dragon_mesh.length,INTEGRATED_BODY_KEYS.length+9);
 assert.equal(p.morphs['lid_overlay_+1'].length,5);assert.equal(p.morphs['lid_overlay_-1'].length,5);
 for(const n of ['lid_overlay_+1','lid_overlay_-1'])assert.ok(p.morphs[n].reduce((s,x)=>s+x,0)<=1+1e-9);
 assert.ok(Math.abs(Math.hypot(...p.rotations.jaw_probe)-1)<1e-9);
 for(const k of ['head_probe','tail_base','R26H_posX_shoulder'])assert.deepEqual(p.rotations[k],base.rotations[k]);
 for(const k of ['pelvisOffset','rootYaw','translation'])assert.deepEqual(p[k],base[k]);
 for(const [i,k] of INTEGRATED_BODY_KEYS.entries())if(k.includes('_paw_')||k==='FMC_breath'||k.startsWith('FMC01_corrective_'))assert.equal(p.morphs.dragon_mesh[i],base.morphs.dragon_mesh[i]);
 }assert.equal(count,40*3*2*17);
});
test('V2 mouth speech arbitration and smooth geometry interruption',()=>{
 for(const id of Object.keys(EXPRESSIONS))for(const viseme of Object.keys(VISEMES)){
 const s=sampleFaceV2({id,viseme,speech:1,time:.4,blink:1});
 const p=composeFaceV2(base,s.controls,s.geometry);
 for(const n of ['lid_overlay_+1','lid_overlay_-1'])assert.ok(Math.abs(p.morphs[n].reduce((a,b)=>a+b,0)-1)<1e-9);
 if(id==='sleep')assert.equal(s.geometry.jawDegrees,0);else if(viseme==='M')assert.equal(s.geometry.jawDegrees,0);
 }
 const p=createFaceV2Player();p.set({id:'angry'});p.advance(.13);const a=p.frame();p.set({id:'squint-laugh'});assert.deepEqual(p.frame(),a);p.advance(.12);const b=p.frame();p.stop();assert.deepEqual(p.frame(),b);p.advance(.25);assert.equal(p.state().active,false);
});

test('sleep wins over stale explicit mouth and jaw settings, without removing awake overrides',()=>{
 for(const mouth of ['auto','neutral','line','frown','round','wide'])for(const jawDegrees of [undefined,0,16,25,32])for(const viseme of Object.keys(VISEMES))for(const intensity of [0,.5,1])for(const speech of [0,.5,1]){
  const f=sampleFaceV2({id:'sleep',mouth,jawDegrees,viseme,intensity,speech,blink:1});
  assert.equal(f.geometry.jawDegrees,0);
  for(const k of ['FMC2_mouthLine','FMC2_mouthFrown','FMC2_mouthRound'])assert.equal(f.geometry[k],0);
  for(const k of ['face.jaw','face.tongue','extra.tongue_lateral','extra.tongue_vertical'])assert.equal(f.controls[k],0);
 }
 assert.equal(sampleFaceV2({id:'neutral',mouth:'round',jawDegrees:32}).geometry.jawDegrees,32);
 assert.equal(sampleFaceV2({id:'neutral',mouth:'round',jawDegrees:32}).geometry.FMC2_mouthRound,1);
 const player=createFaceV2Player();player.set({id:'neutral',mouth:'round',jawDegrees:32});player.advance(.25);
 player.set({id:'sleep',mouth:'round',jawDegrees:32});player.advance(.25);
 assert.equal(player.frame().geometry.jawDegrees,0);assert.equal(player.frame().geometry.FMC2_mouthRound,0);
});

test('V2 speech blends an expression-only jaw once, preserving manual awake overrides',()=>{
 for(const id of Object.keys(EXPRESSIONS))for(const intensity of [.5,1])for(const side of ['posX','negX'])for(const time of [0,.17,.43])for(const viseme of Object.keys(VISEMES)){
  const cfg={id,intensity,side,time,viseme};
  const a=sampleFaceV2({...cfg,speech:0}).geometry.jawDegrees;
  const b=sampleFaceV2({...cfg,speech:1}).geometry.jawDegrees;
  for(const speech of [.25,.5,.75]){
   const j=sampleFaceV2({...cfg,speech}).geometry.jawDegrees;
   assert.ok(Math.abs(j-(a*(1-speech)+b*speech))<1e-9,id);
  }
 }
 assert.equal(sampleFaceV2({id:'neutral',mouth:'round',jawDegrees:32,viseme:'M',speech:1}).geometry.jawDegrees,32);
});
test('V2 explicit blink overrides moon shape and restores it without affecting jaw',()=>{
 for(const intensity of [.25,.5,1])for(const side of ['posX','negX'])for(const blink of [0,.25,.5,.75,1]){
  const f=sampleFaceV2({id:'squint-laugh',time:.4,intensity,side,blink});
  assert.equal(f.geometry.moonPlus,intensity*(1-blink));
  assert.equal(f.geometry.moonMinus,intensity*(1-blink));
  const p=composeFaceV2(base,f.controls,f.geometry);
  for(const n of ['lid_overlay_+1','lid_overlay_-1']){
   assert.ok(p.morphs[n].reduce((a,b)=>a+b,0)<=1+1e-9);
   if(blink===1){assert.equal(p.morphs[n][3],1);assert.equal(p.morphs[n][4],0);}
  }
 }
});
test('V2 tongue envelope is continuous across the closed-jaw gate',()=>{
 for(const id of ['lick','playful'])for(const time of [.1,.2,.3,.4]){
  const a=sampleFaceV2({id,time,jawDegrees:6}).controls;
  let prior;
  for(let i=0;i<=320;i++){
   const j=i/10,f=sampleFaceV2({id,time,jawDegrees:j});
   for(const k of ['face.tongue','extra.tongue_lateral','extra.tongue_vertical']){
    if(j<=2)assert.equal(Math.abs(f.controls[k]),0);
    if(j>=6)assert.equal(f.controls[k],a[k]);
    if(prior)assert.ok(Math.abs(f.controls[k]-prior[k])<.04,k);
   }
   prior=f.controls;
  }
 }
});
