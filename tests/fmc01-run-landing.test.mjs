import test from 'node:test';
import assert from 'node:assert/strict';
import {createR3Solver} from '../apps/pet-lab/src/motion-r3.ts';
import {planRunLanding,sampleRunLanding,sampleRunStop} from '../apps/pet-lab/src/fmc01-run-landing.mjs';
const pivot=[0,-.7,.32],legs=[1,-1].map(s=>({hip:[s*.24,-.59,.28],knee:[s*.26,-.74,.39],ankle:[s*.26,-.88,.32]})),geometry={pivot,legs},solve=createR3Solver(legs,pivot);
const dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
const quatdist=(a,b)=>Math.min(dist(a,b),dist(a,b.map(x=>-x)));
test('forward run stop two-stage candidates on all styles; no backward pelvis or moving stance ankle',()=>{
 let count=0;
 for(const style of ['gentle','natural','lively'])for(let i=0;i<100;i++){
 const phase=i/100,p=planRunLanding(solve,geometry,{mode:'run',style},phase);if(!p)continue;count++;
 assert.ok(p.seconds<(1-phase)*2.4);
 for(const stage of [p.first,p.second]){let last=stage.start.offset[2];for(let j=0;j<=120;j++){const x=sampleRunLanding(stage,j/120);assert.equal(dist(x.targets[stage.stance],stage.start.targets[stage.stance]),0);assert.ok(x.floor.every(y=>y>=-1e-7));assert.ok(x.solutions.every(s=>!s.clamped&&s.error<1e-7));assert.ok(x.offset[2]>=last-1e-10);last=x.offset[2];}}
 const a=sampleRunStop(p,0),mid=sampleRunLanding(p.first,1),next=sampleRunLanding(p.second,0),end=sampleRunStop(p,1);
 for(const n of Object.keys(a.rotations)){assert.ok(quatdist(a.rotations[n],p.first.start.rotations[n])<1e-6);assert.ok(quatdist(mid.rotations[n],next.rotations[n])<1e-6);assert.ok(quatdist(end.rotations[n],solve('run',1,style).rotations[n])<1e-6);}
 assert.ok(end.support.every(Boolean));assert.ok(end.floor.every(y=>Math.abs(y)<1e-7));
 }
 assert.ok(count>180);
});
test('reject unsupported modes and late requests',()=>{
 assert.equal(planRunLanding(solve,geometry,{mode:'jump',style:'natural'},.2),null);
 assert.equal(planRunLanding(solve,geometry,{mode:'run',style:'natural'},.95),null);
});
