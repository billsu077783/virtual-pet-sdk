import test from 'node:test';
import assert from 'node:assert/strict';
import {createR3Solver} from '../apps/pet-lab/src/motion-r3.ts';
const pivot=[0,-.7,.32],legs=[1,-1].map(s=>({hip:[s*.24,-.59,.28],knee:[s*.26,-.74,.39],ankle:[s*.26,-.88,.32]}));
const base=createR3Solver(legs,pivot),enhanced=createR3Solver(legs,pivot,true);
test('expressive run increases lift without changing planted targets or horizontal travel',()=>{
 for(const style of ['gentle','natural','lively']){
 let a=0,b=0;
 for(let i=0;i<=240;i++){const x=base('run',i/240,style),y=enhanced('run',i/240,style);
 assert.deepEqual(x.support,y.support);assert.equal(x.offset[0],y.offset[0]);assert.equal(x.offset[2],y.offset[2]);
 for(let j=0;j<2;j++)if(x.support[j])assert.deepEqual(x.targets[j],y.targets[j]);
 assert.ok(y.solutions.every(s=>!s.clamped&&s.error<1e-7));a=Math.max(a,...x.lift);b=Math.max(b,...y.lift);
 if(i===0||i===240)for(const n of Object.keys(x.rotations))assert.ok(Math.hypot(...x.rotations[n].map((v,j)=>v-y.rotations[n][j]))<1e-9);
 }assert.ok(b>a*1.34);
 }
});
test('expressive run has no impact on other motion modes including run-jump',()=>{
 for(const m of ['shift','step','walk','walk-run','turn-pos','turn-neg','jump','jump-forward','hop','walk-jump','run-jump'])for(const s of ['gentle','natural','lively'])for(let i=0;i<=20;i++)assert.deepEqual(base(m,i/20,s),enhanced(m,i/20,s));
});
