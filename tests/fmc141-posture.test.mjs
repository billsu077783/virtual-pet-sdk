import assert from 'node:assert/strict';
import {createPosturePlan,POSTURES} from '../packages/pet-core/src/fmc/fmc141-posture.mjs';
const clips=[{name:'FMC119_Idle_D',duration:1},{name:'FMC119_Exit_Idle_D',duration:.4000000059604645},{name:'FMC119_Enter_Idle_D',duration:.4000000059604645},{name:'FMC70_regional_contact',duration:15}];
let samples=0;
for(const id of POSTURES)for(const speed of [.5,1,2])for(const holdCycles of [1,2,30]){
 const p=createPosturePlan(id,clips,{speed,holdCycles});assert.equal(p.at(0).clip,clips[1].name);assert.equal(p.at(p.duration).phase,'done');
 for(let i=0;i<=100;i++){const r=p.at(p.duration*i/100);assert.ok(r.time>=0&&r.time<=15);samples++;}
}
for(const x of [{holdCycles:0},{holdCycles:1.5},{speed:NaN},{speed:3}])assert.throws(()=>createPosturePlan('sit',clips,x));assert.throws(()=>createPosturePlan('run',clips));assert.throws(()=>createPosturePlan('sit',[]));
console.log('posture route samples',samples);
const {withPostureRoutes}=await import('../packages/pet-core/src/fmc/fmc141-posture.mjs');
const ownership={head:true,ear:true,breath:true};let name=clips[0].name,contact=false;
const bridge={clips,sample:(clip,time,loop)=>({clip,time,loop})};
const base={sample:time=>({pose:{clip:name,time},ownership}),play(n,o){name=n;contact=o.contact;},state:()=>({name,transitioning:false}),contact:()=>contact,reset(){name=clips[0].name;contact=false;}};
const m=withPostureRoutes(base,bridge);
m.playPosture('sit',{holdCycles:1},1);assert.equal(m.contact(),true);assert.equal(m.sample(1).pose.clip,clips[1].name);assert.throws(()=>m.play('other',{},1));assert.throws(()=>m.playPosture('prone',{},1));
const end=1+createPosturePlan('sit',clips).duration;m.sample(end+.001);assert.equal(m.contact(),false);assert.equal(m.state(end+.001).name,clips[0].name);
m.playPosture('prone',{},end+1);m.reset();assert.equal(m.contact(),false);ownership.head=false;assert.throws(()=>m.playPosture('sit',{},end+1));
console.log('posture timeline guards passed');
