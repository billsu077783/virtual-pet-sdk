import test from 'node:test';
import assert from 'node:assert/strict';
import {REST_LIMB_ARCS,sampleRestLimbTransition} from '../tools/assets/fmc-rest-limb-transition.mjs';
const I=[0,0,0,1],rx=d=>[Math.sin(d*Math.PI/360),0,0,Math.cos(d*Math.PI/360)];
function endpoints(){
 const rotations={pelvis_probe:I,spine_probe:I,head_probe:I,tail_base:I,tail_mid:I,tail_bend:I,tail_tip:I};
 for(const side of ['posX','negX']){
  for(const k of ['shoulder','elbow','wrist'])rotations['R26H_'+side+'_'+k]=I;
  for(const k of ['hip','knee','ankle'])rotations[side+'_'+k]=I;
 }
 return [{rootRotation:rx(75),rotations},{rootRotation:I,rotations:{...rotations,tail_base:rx(20),negX_hip:rx(8)}}];
}
test('canonical staged arcs are reversible and preserve exact endpoints',()=>{
 const [from,to]=endpoints(),saved=JSON.stringify([from,to]);
 for(const arc of REST_LIMB_ARCS){
  for(const phase of [0,.125,.5,.875,1]){
   const a=sampleRestLimbTransition({arc,from,to,phase});
   const b=sampleRestLimbTransition({arc,from,to,phase:1-phase,reverse:true});
   assert.deepEqual(a,b);assert.equal(a.admitted,false);
   for(const q of [a.rootRotation,...Object.values(a.rotations)])assert.ok(Math.abs(Math.hypot(...q)-1)<1e-10);
   if(phase===0||phase===1){const p=phase===0?from:to;assert.deepEqual(a.rootRotation,p.rootRotation);assert.deepEqual(a.rotations,p.rotations);}
  }
 }
 assert.equal(JSON.stringify([from,to]),saved);
});
test('side roll adds only the lower-side shoulder correction to otherwise identical staged arc',()=>{
 const [from,to]=endpoints(),phase=.5;
 const a=sampleRestLimbTransition({arc:'side-prone',from,to,phase});
 const b=sampleRestLimbTransition({arc:'prone-stand',from,to,phase});
 assert.notDeepEqual(a.rotations.R26H_negX_shoulder,b.rotations.R26H_negX_shoulder);
 for(const k of Object.keys(a.rotations))if(k!=='R26H_negX_shoulder')assert.deepEqual(a.rotations[k],b.rotations[k]);
 assert.throws(()=>sampleRestLimbTransition({arc:'side-prone',from,to,phase:NaN}));
 assert.throws(()=>sampleRestLimbTransition({arc:'unknown',from,to,phase}));
 assert.throws(()=>sampleRestLimbTransition({arc:'side-prone',from,to:{rotations:{}},phase}));
});
