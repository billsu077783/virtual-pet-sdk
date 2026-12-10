import test from 'node:test';
import assert from 'node:assert/strict';
import {PHYSICAL_CAPABILITIES,resolvePhysicalTargets} from '../packages/pet-core/src/physical-capability-policy.mjs';
const keys=Object.keys(PHYSICAL_CAPABILITIES);
const yes=Object.fromEntries(keys.map(k=>[k,true]));
const all=Object.fromEntries(keys.map(k=>[k,1]));
const signals={contactLoad:1,impactStrength:1,motionChange:1,touchLoad:1};
test('default, pure animation and no actual trigger all have zero physical targets',()=>{
 for(const p of [{},{enabled:false,requests:all,supported:yes,permitted:yes,signals},{enabled:true,supported:yes,permitted:yes,signals},{enabled:true,requests:all,supported:yes,permitted:yes}]){
  assert.ok(Object.values(resolvePhysicalTargets(p).targets).every(v=>v===0));
 }
});
test('only the explicitly requested, supported, permitted and triggered capability activates',()=>{
 const p={enabled:true,requests:{contactCompression:.75,impactAbsorption:1},supported:yes,permitted:{contactCompression:true},signals:{contactLoad:.8,impactStrength:1,motionChange:1}};
 const before=JSON.stringify(p),r=resolvePhysicalTargets(p);
 assert.ok(Math.abs(r.targets.contactCompression-.6)<1e-12);
 assert.equal(r.targets.impactAbsorption,0);assert.equal(r.reasons.impactAbsorption,'ownership-unavailable');
 assert.equal(r.targets.inertialFollow,0);assert.equal(r.reasons.inertialFollow,'not-requested');
 assert.equal(r.admitted,false);assert.equal(JSON.stringify(p),before);
});
test('contact release and one-shot impact absence return zero targets, without claiming state reset',()=>{
 const p={enabled:true,requests:{contactCompression:1,impactAbsorption:.5},supported:yes,permitted:yes};
 assert.deepEqual(resolvePhysicalTargets({...p,signals:{contactLoad:1,impactStrength:.8}}).targets,{contactCompression:1,impactAbsorption:.4,inertialFollow:0,touchDeformation:0});
 assert.ok(Object.values(resolvePhysicalTargets(p).targets).every(v=>v===0));
 assert.equal(resolvePhysicalTargets({...p,supported:{},signals}).reasons.contactCompression,'unsupported');
});
test('invalid requests, capability names, signals or permissions fail closed',()=>{
 for(const p of [{enabled:'true'},{requests:{unknown:1}},{requests:{contactCompression:1.1}},{signals:{impactStrength:NaN}},{supported:{contactCompression:1}},{permitted:{touchDeformation:'yes'}},{signals:null}])assert.throws(()=>resolvePhysicalTargets(p));
});
