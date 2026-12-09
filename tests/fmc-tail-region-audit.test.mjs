import test from 'node:test';
import assert from 'node:assert/strict';
import {buildTailRegions,compareTailRegions} from '../tools/assets/fmc-tail-region-audit.mjs';
const nodes=[{name:'tail_base'},{name:'tail_mid'},{name:'pelvis_probe'}];
const p={referenced:[0,1,2,3],edges:[0,1,1,2,2,3,0,2],skin:{joints:[0,1,2]},joints:[0,2,2,2,0,2,2,2,1,2,2,2,2,0,0,0],weights:[1,0,0,0,.5,.5,0,0,1,0,0,0,1,0,0,0]};
test('fixed skin masks distinguish segments, mixed junctions and non-tail vertices',()=>{
 const [r]=buildTailRegions([p],nodes);
 assert.equal(r.coverage.tail_base,1);assert.equal(r.coverage.tail_mid,1);assert.equal(r.coverage.junction,1);assert.equal(r.coverage.other,1);
 assert.equal(r.edgeGroups.junction.length,8);
});
test('regional strain records compression and extension and retains non-tail displacement',()=>{
 const regions=buildTailRegions([p],nodes),base={surfaces:[[0,0,0,1,0,0,2,0,0,3,0,0]]},current={surfaces:[[0,0,0,.1,0,0,2,0,0,3,0,0]]};
 const r=compareTailRegions(regions,base,current);assert.equal(r.junction.compressed,1);assert.equal(r.other.maxDisplacement,0);assert.equal(r.tail_mid.maxDisplacement,0);assert.equal(r.junction.minRatio,.1);
 assert.throws(()=>compareTailRegions(regions,base,{surfaces:[[]]}));
});
