import assert from 'node:assert/strict';
import {createPosturePlan,POSTURES,withPostureRoutes} from '../packages/pet-core/src/fmc/fmc141-posture.mjs';
const clips=[{name:'FMC119_Idle_D',duration:1},{name:'FMC119_Exit_Idle_D',duration:.4},{name:'FMC119_Enter_Idle_D',duration:.4},{name:'FMC70_regional_contact',duration:15}];
const ownership={head:true,ear:true,breath:true};
function setup(){let name=clips[0].name,contact=false;const bridge={clips,sample:(clip,time)=>({clip,time})};const base={sample:time=>({pose:{clip:name,time},ownership}),play(n,o){name=n;contact=o.contact;},state:()=>({name,transitioning:false}),contact:()=>contact,reset(){name=clips[0].name;contact=false;}};return withPostureRoutes(base,bridge);}
let cases=0;
for(const id of POSTURES)for(const speed of [.5,1,2]){
 const plan=createPosturePlan(id,clips,{speed}),entry=plan.segments.filter(s=>s.phase==='enter').reduce((n,s)=>n+s.duration,0)/speed,cycle=plan.segments.filter(s=>s.phase==='hold').reduce((n,s)=>n+s.duration,0)/speed;
 for(const time of [0,entry/2,entry,entry+.3*cycle,entry+.99*cycle,entry+cycle,entry+901.3*cycle]){
  const m=setup();m.playPosture(id,{holdCycles:null,speed},0);const before=m.sample(time).pose;assert.equal(m.exitPosture(time),true);assert.deepEqual(m.sample(time).pose,before);assert.equal(m.exitPosture(time),false);assert.equal(m.contact(),true);
  const release=time<=entry?entry:entry+Math.ceil((time-entry)/cycle)*cycle;
  m.sample(release+plan.duration-entry-cycle+.00001);assert.equal(m.contact(),false);assert.equal(m.state(release+plan.duration).name,clips[0].name);cases++;
 }
 const m=setup();m.playPosture(id,{holdCycles:null,speed},0);for(let i=0;i<7200;i++){const t=entry+cycle*i/17;const expected=plan.at(entry+(t-entry)%cycle);assert.deepEqual(m.sample(t).pose,{clip:expected.clip,time:expected.time});assert.equal(m.state(t).phase,'hold');assert.equal(m.contact(),true);cases++;}
}
for(const a of POSTURES)for(const b of POSTURES){const m=setup();m.playPosture(a,{holdCycles:null},0);const t=createPosturePlan(a,clips).duration/2;const pose=m.sample(t).pose;m.switchPosture(b,{holdCycles:null},t);assert.equal(m.state(t).queuedPosture,b);assert.deepEqual(m.sample(t).pose,pose);assert.throws(()=>m.switchPosture('run',{},t));assert.equal(m.state(t).queuedPosture,b);m.sample(t+60);assert.equal(m.state(t+60).posture,b);assert.equal(m.state(t+60).phase,'hold');assert.equal(m.contact(),true);m.exitPosture(t+60);m.sample(t+120);assert.equal(m.contact(),false);cases++;}
const m=setup();assert.equal(m.exitPosture(0),false);m.playPosture('sit',{holdCycles:null},0);m.switchPosture('prone',{},4);m.exitPosture(4);assert.equal(m.state(4).queuedPosture,undefined);m.sample(60);assert.equal(m.contact(),false);m.playPosture('sit',{holdCycles:null},60);m.switchPosture('prone',{},61);m.reset();assert.equal(m.contact(),false);assert.equal(m.state(62).queuedPosture,undefined);
assert.throws(()=>createPosturePlan('sit',clips,{speed:Number.MIN_VALUE}));console.log('FMC142',cases,'hold/release/switch cases, queue cancellation, reset and overflow checks passed');
