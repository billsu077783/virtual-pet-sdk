import assert from "node:assert/strict";
import {solveRegionalSupport,REGIONAL_SUPPORT_DIAGNOSTIC as policy} from "../packages/pet-core/src/fmc/fmc137-regional-support.mjs";
const ref=Array.from({length:100},(_,i)=>i*.0002);
const referenceMinimum=-.01;
const original=ref.slice();
let count=0;
for(let i=-100;i<=100;i++){
 const d=i*.001;
 const cand=ref.map(x=>x+d);
 const r=solveRegionalSupport({reference:ref,candidate:cand,referenceMinimum,candidateMinimum:referenceMinimum+d});
 assert.equal(r.accepted,true);assert.ok(Math.abs(r.offset+d)<1e-12);
 assert.equal(r.coverageRatio,1);assert.ok(r.extraPenetration<1e-12);count++;
}
assert.deepEqual(ref,original);
const a=solveRegionalSupport({reference:ref,candidate:ref,referenceMinimum,candidateMinimum:referenceMinimum});
const tail=solveRegionalSupport({reference:ref,candidate:ref,referenceMinimum,candidateMinimum:-.03});
assert.equal(tail.offset,a.offset);assert.equal(tail.accepted,false);assert.ok(tail.reasons.includes("additional whole-rig penetration"));
const spread=ref.map((x,i)=>i<20?x:x+.15);
const c=solveRegionalSupport({reference:ref,candidate:spread,referenceMinimum,candidateMinimum:referenceMinimum});
assert.equal(c.accepted,false);assert.ok(c.reasons.includes("regional coverage loss"));
const moved=ref.map(x=>x-.25);
assert.ok(solveRegionalSupport({reference:ref,candidate:moved,referenceMinimum,candidateMinimum:-.26}).reasons.includes("offset budget"));
for(const bad of [{},{reference:[],candidate:[]},{reference:ref,candidate:ref.slice(1),referenceMinimum,candidateMinimum:referenceMinimum},{reference:ref,candidate:ref,referenceMinimum:1,candidateMinimum:referenceMinimum},{reference:ref,candidate:ref,referenceMinimum,candidateMinimum:NaN}])assert.throws(()=>solveRegionalSupport(bad));
assert.equal(policy.minCoverageRatio,.9);
console.log("FMC137",count,"uniform displacement samples plus tail independence, rejection and input gates passed");
