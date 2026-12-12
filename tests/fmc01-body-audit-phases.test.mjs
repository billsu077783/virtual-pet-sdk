import test from 'node:test';
import assert from 'node:assert/strict';
import {auditGesturePhases,matchedFootDelta} from '../tools/assets/fmc01-body-audit-phases.mjs';
test('independent phase schedules use body duration and distinct arm offsets',()=>{
 assert.deepEqual(auditGesturePhases(.5,2),[{side:'posX',phase:.5}]);
 const a=auditGesturePhases(.5,2,'independent'),b=auditGesturePhases(.5,3,'independent');
 assert.equal(a.length,2);assert.equal(a[1].side,'negX');assert.notEqual(a[0].phase,a[1].phase);assert.notEqual(a[0].phase,b[0].phase);
 for(let i=0;i<=100;i++)for(const g of auditGesturePhases(i/100,7.7,'independent'))assert.ok(g.phase>=0&&g.phase<1);
 assert.throws(()=>auditGesturePhases(NaN,2,'independent'));assert.throws(()=>auditGesturePhases(.5,0));
});
test('matched foot comparison detects displacement that floor-only comparison misses',()=>{
 const feet={posX:{refs:[[0,0]]},negX:{refs:[[0,1]]}},a=[[0,0,0,1,0,0]];
 assert.equal(matchedFootDelta(feet,a,a),0);
 assert.equal(matchedFootDelta(feet,a,[[.5,0,0,1,0,0]]),.5);
 assert.throws(()=>matchedFootDelta(feet,a,[[0,0,0]]));
});
