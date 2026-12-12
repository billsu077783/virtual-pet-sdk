import assert from 'node:assert/strict';
import {createFmcFramePolicy,selectFmcFrameMode} from '../packages/pet-core/src/fmc/fmc151-frame-policy.mjs';
const idle={behavior:{mode:'idle'},motion:{name:'FMC119_Idle_D'}};
const sleep={behavior:{mode:'sleep'},motion:{posture:'prone',phase:'hold'}};
const rest={behavior:{mode:'rest'},motion:{posture:'sit',phase:'hold'}};
const active={...idle,interactive:true};
let ticks=0;const counts=[];
for(const hz of [30,60,90,120,144])for(const [state,fps] of [[active,60],[idle,30],[rest,15],[sleep,10]]){
 const policy=createFmcFramePolicy();let renders=0,time=0;
 for(let i=0;i<=hz*60;i++){
  const f=policy.sample(i*1000/hz,state);assert.equal(f.targetFps,fps);
  if(f.render){renders++;time+=f.dt;}else assert.equal(f.dt,0);
  assert.ok(f.dt>=0&&f.dt<=.12);ticks++;
 }
 assert.ok(Math.abs(renders-(Math.min(hz,fps)*60+1))<=1,JSON.stringify({hz,fps,renders}));
 assert.ok(Math.abs(time-60)<=.12);counts.push({hz,fps,renders,seconds:time});
}
for(const state of [{...sleep,interactive:true},{...sleep,telemetry:true},{...sleep,elastic:true},{...sleep,behavior:{mode:'sleep',pending:'wake'}},{...sleep,behavior:{mode:'sleep',exiting:true}},{...sleep,motion:{posture:'prone',phase:'exit'}},{...idle,motion:{transitioning:true}},{...idle,manual:true}])assert.equal(selectFmcFrameMode(state).targetFps,60);
const p=createFmcFramePolicy();
assert.equal(p.sample(0,idle).dt,0);assert.equal(p.sample(33.34,idle).render,true);
const hidden={...idle,visible:false};for(let i=0;i<600;i++){const f=p.sample(100+i*100,hidden);assert.equal(f.render,false);assert.equal(f.dt,0);}
assert.equal(p.sample(90000,idle).dt,0);assert.ok(p.sample(90034,idle).dt>.033);
const paused={...idle,paused:true};assert.equal(p.sample(90035,paused).dt,0);
for(let i=0;i<300;i++)assert.equal(p.sample(90036+i*16,paused).render,false);
p.invalidate();assert.equal(p.sample(95000,paused).render,true);assert.equal(p.sample(95001,{...paused,interactive:true}).dt,0);
assert.equal(p.sample(95020,idle).dt,0);
assert.equal(p.sample(96000,idle).rebased,true);assert.equal(p.sample(96020,active).dt,.02);
assert.equal(p.sample(5,active).dt,0);p.reset();assert.equal(p.sample(10,idle).dt,0);p.dispose();p.dispose();p.invalidate();p.reset();assert.equal(p.sample(30,idle).render,false);
assert.throws(()=>createFmcFramePolicy().sample(NaN,idle));
console.log(JSON.stringify({ticks,counts,hiddenTicks:600,pausedTicks:300,guards:true}));
