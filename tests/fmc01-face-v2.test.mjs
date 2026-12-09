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
