import test from 'node:test';
import assert from 'node:assert/strict';
import {CONTRACT,resolvePose,INTEGRATED_BODY_KEYS} from '../packages/pet-core/src/fmc01-contract.mjs';
import {EXPRESSIONS,FACE_CONTROLS,FACE_BONES,VISEMES,sampleExpression,composeExpression,createExpressionPlayer} from '../packages/pet-core/src/fmc01-expression.mjs';
const required=['happy','laugh','squint-laugh','sad','wronged','dislike','angry','rage','coy','shy','enjoy','thinking','confused','dizzy','sleepy','sleep'];
test('all requested expressions present and all sampled channels valid',()=>{
 for(const id of required)assert.ok(Object.hasOwn(EXPRESSIONS,id));
 const unique=new Set();let count=0;
 for(const id of Object.keys(EXPRESSIONS)){
  unique.add(JSON.stringify(sampleExpression({id,time:.31})));
  for(const intensity of [0,.33,.66,1])for(const side of ['posX','negX'])for(let i=0;i<33;i++){
   const v=sampleExpression({id,intensity,side,time:i/16});count++;
   for(const [k,x] of Object.entries(v)){const c=CONTRACT.controls.find(c=>c.id===k);assert.ok(FACE_CONTROLS.includes(k)&&c&&Number.isFinite(x)&&x>=c.probeRange[0]&&x<=c.probeRange[1]);}
   const p=resolvePose(v,'integrated');for(const q of Object.values(p.rotations))assert.ok(Math.abs(Math.hypot(...q)-1)<1e-9);
  }
 }assert.equal(unique.size,Object.keys(EXPRESSIONS).length);assert.equal(count,Object.keys(EXPRESSIONS).length*4*2*33);
});
test('expression overlay leaves body head paws breath and root unchanged',()=>{
 const base={...resolvePose({'head.yaw':35,'R26H_posX_shoulder.x':23,'tail_base.y':20,'root.x':.3,'extra.posX_paw':.7,'extra.breath':.4},'integrated'),pelvisOffset:[0,.1,.3]};
 for(const id of Object.keys(EXPRESSIONS)){
  const p=composeExpression(base,sampleExpression({id,time:.42}));
  for(const k of Object.keys(base.rotations))if(!FACE_BONES.includes(k))assert.deepEqual(p.rotations[k],base.rotations[k]);
  for(const k of ['translation','rootYaw','pelvisOffset'])assert.deepEqual(p[k],base[k]);
  for(const [i,k] of INTEGRATED_BODY_KEYS.entries())if(k.includes('_paw_')||k==='FMC_breath'||k.startsWith('FMC01_corrective_'))assert.equal(p.morphs.dragon_mesh[i],base.morphs.dragon_mesh[i]);
 }
 assert.equal(composeExpression(base,{},0),base);assert.throws(()=>composeExpression(base,{'head.yaw':20}));
});
test('blink and speech compose without opening sleeping eyes or protruding tongue at closed mouth',()=>{
 for(const id of Object.keys(EXPRESSIONS))for(const viseme of Object.keys(VISEMES)){
  const a=sampleExpression({id,time:.37}),b=sampleExpression({id,time:.37,blink:1,viseme,speech:1});
  assert.equal(b['face.blinkPlus'],1);assert.equal(b['face.blinkMinus'],1);assert.equal(b['face.tongue'],0);
  if(id==='sleep')assert.equal(b['face.jaw'],0);
  else assert.equal(b['face.jaw'],VISEMES[viseme][0]);
  if(viseme==='M')assert.equal(b['face.jaw'],0);
 }
});
test('retarget pause stop and frame partition continuity',()=>{
 const p=createExpressionPlayer(),q=createExpressionPlayer();
 p.set({id:'happy'});p.advance(.18);const before=p.frame();p.set({id:'rage'});assert.deepEqual(p.frame(),before);
 p.advance(.08);p.pause();const hold=p.frame();p.advance(1);assert.deepEqual(p.frame(),hold);p.resume();p.stop();assert.deepEqual(p.frame(),hold);p.advance(.25);assert.equal(p.state().active,false);
 for(const v of [p,q])v.set({id:'dizzy'});p.advance(.8);for(let i=0;i<80;i++)q.advance(.01);
 for(const k of FACE_CONTROLS)assert.ok(Math.abs(p.frame().controls[k]-q.frame().controls[k])<1e-9);
 p.clear();assert.equal(p.frame().weight,0);assert.throws(()=>p.set({id:'invalid'}));
});
