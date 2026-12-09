import test from 'node:test';
import assert from 'node:assert/strict';
import {createR3Solver} from '../apps/pet-lab/src/motion-r3.ts';
const pivot=[0,-.7,.32],legs=[1,-1].map(s=>({hip:[s*.24,-.59,.28],knee:[s*.26,-.74,.39],ankle:[s*.26,-.88,.32]}));
const base=createR3Solver(legs,pivot,true),flight=createR3Solver(legs,pivot,true,true),regular=createR3Solver(legs,pivot),guard=createR3Solver(legs,pivot,false,true);
test('flight changes only common vertical translation in airborne frames',()=>{
 for(const style of ['gentle','natural','lively']){
 let max=0;
 for(let i=0;i<=720;i++){const x=base('run',i/720,style),y=flight('run',i/720,style),h=y.offset[1]-x.offset[1];
 assert.deepEqual(x.support,y.support);assert.equal(x.airborne,y.airborne);assert.equal(x.offset[0],y.offset[0]);assert.equal(x.offset[2],y.offset[2]);
 if(!x.airborne)assert.deepEqual(x,y);
 else{assert.ok(h>=-1e-12&&h<=.045000000001);for(let j=0;j<2;j++){assert.ok(Math.abs(y.targets[j][1]-x.targets[j][1]-h)<1e-12);assert.ok(y.solutions.every(q=>!q.clamped&&q.error<1e-7));}
 for(const n of Object.keys(x.rotations))assert.ok(Math.hypot(...x.rotations[n].map((v,j)=>v-y.rotations[n][j]))<1e-11);}
 max=Math.max(max,y.offset[1]);}
 assert.ok(max>.025);
 }
});
test('flight switch does not affect regular profile or non-run motions',()=>{
 for(const m of ['shift','step','walk','walk-run','turn-pos','turn-neg','jump','jump-forward','hop','walk-jump','run-jump','run'])for(const s of ['gentle','natural','lively'])for(let i=0;i<=20;i++){
 assert.deepEqual(regular(m,i/20,s),guard(m,i/20,s));if(m!=='run')assert.deepEqual(base(m,i/20,s),flight(m,i/20,s));}
});
