import test from 'node:test';
import assert from 'node:assert/strict';
import {createBodyPlayer,placeBodySegment,bodySeam} from '../apps/pet-lab/src/fmc01-body-player.mjs';
import {BODY_JOINTS,BODY_MODES,BODY_STYLES,bodyGeometry} from '../apps/pet-lab/src/fmc01-body-layer.mjs';
import {createR3Solver} from '../apps/pet-lab/src/motion-r3.ts';
import {planBodyBrake,brakePhase,flatSupport} from '../apps/pet-lab/src/fmc01-body-brake.mjs';
const translations={pelvis_probe:[0,-.7,.32],spine_probe:[0,.05,.04],chest_probe:[0,.23,-.01],neck_probe:[0,.18,-.005],posX_hip:[.24,.11,-.04],posX_knee:[.02,-.15,.11],posX_ankle:[0,-.14,-.07],negX_hip:[-.24,.11,-.04],negX_knee:[-.02,-.15,.11],negX_ankle:[0,-.14,-.07],tail_base:[0,0,-.28],tail_mid:[0,-.03,-.3],tail_bend:[-.015,.12,-.23],tail_tip:[-.01,.24,-.13]};
const parents={spine_probe:'pelvis_probe',chest_probe:'spine_probe',neck_probe:'chest_probe',posX_hip:'pelvis_probe',posX_knee:'posX_hip',posX_ankle:'posX_knee',negX_hip:'pelvis_probe',negX_knee:'negX_hip',negX_ankle:'negX_knee',tail_base:'pelvis_probe',tail_mid:'tail_base',tail_bend:'tail_mid',tail_tip:'tail_bend'};
const g=bodyGeometry(Object.fromEntries(Object.entries(translations).map(([n,translation])=>[n,{translation,parent:parents[n]??'',rotation:[0,0,0,1],scale:[1,1,1]}]))),solve=createR3Solver(g.legs,g.pivot);
const c=(mode,style='natural')=>({mode,style});
const close=(a,b)=>assert.ok(Math.hypot(...a.map((v,i)=>v-b[i]))<1e-9);
test('all R2/R3 segment endpoints gate in every mode/style pairing',()=>{
 let ok=0,max=0;
 for(const m of BODY_MODES)for(const s of BODY_STYLES)for(const n of BODY_MODES)for(const t of BODY_STYLES){
 const p=createBodyPlayer(solve,g.pivot);p.seek(c(m,s),1);const before=p.sample();p.request(c(n,t));const after=p.sample(),gate=bodySeam(before,after);
 assert.ok(gate.ok,m+' '+s+' -> '+n+' '+t+' '+gate.error);assert.equal(p.state().config.mode,n);assert.equal(p.state().blocked,null);max=Math.max(max,gate.error);ok++;
 }assert.equal(ok,1296);
});
test('walk to turn to run retains world position and heading at seams',()=>{
 const p=createBodyPlayer(solve,g.pivot);p.request(c('walk'));p.advance(.8);const before=p.sample();p.request(c('turn-pos'));close(before.offset,p.sample().offset);assert.equal(p.state().queued.mode,'turn-pos');
 p.advance(2.7);assert.equal(p.state().config.mode,'turn-pos');const turnStart=p.sample();assert.ok(turnStart.offset[2]>.5);
 p.advance(1.8);const turned=p.sample();p.request(c('run'));close(turned.offset,p.sample().offset);assert.ok(Math.abs(turned.yaw-p.sample().yaw)<1e-9);
 p.advance(2.4);const end=p.sample();assert.ok(end.offset[0]>.2&&end.offset[2]>turnStart.offset[2]);assert.ok(end.yaw>.4);
});
test('stop request while airborne waits for endpoint, then preserves location',()=>{
 const p=createBodyPlayer(solve,g.pivot);p.request(c('jump-forward'));p.advance(.6);const before=p.sample();assert.ok(before.airborne);p.stop();close(before.offset,p.sample().offset);assert.ok(p.state().stopping);
 p.advance(.1);assert.ok(p.state().playing);p.advance(1);assert.equal(p.state().playing,false);assert.equal(p.state().phase,1);assert.ok(p.sample().offset[2]>.2);assert.ok(p.sample().support.every(Boolean));p.clear();assert.equal(p.sample(),undefined);
});
test('paused queue holds and unsafe seam rejects',()=>{
 const p=createBodyPlayer(solve,g.pivot);p.seek(c('walk'),.4);p.request(c('run'));const before=p.sample();p.advance(1);close(before.offset,p.sample().offset);p.resume();p.advance(10);assert.equal(p.state().config.mode,'run');
 const bad=(m,t,s)=>{const x=solve(m,t,s);return m==='run'?{...x,support:[false,true]}:x;};const b=createBodyPlayer(bad,g.pivot);b.seek(c('walk'),1);const prev=b.sample();b.request(c('run'));assert.notEqual(b.state().blocked,null);assert.equal(b.state().config.mode,'walk');close(prev.offset,b.sample().offset);
 assert.throws(()=>p.advance(-1));assert.throws(()=>p.seek(c('run'),NaN));
});
test('time step subdivision preserves trajectory across queued seam',()=>{
 const a=createBodyPlayer(solve,g.pivot),b=createBodyPlayer(solve,g.pivot);
 for(const p of [a,b]){p.request(c('walk'));p.request(c('run'));}
 a.advance(4);for(let i=0;i<240;i++)b.advance(1/60);
 close(a.sample().offset,b.sample().offset);assert.ok(Math.abs(a.state().phase-b.state().phase)<1e-9);
});

test('walk early stop reaches flat double support with zero terminal phase speed',()=>{
 const p=createBodyPlayer(solve,g.pivot);p.request(c('walk'));p.advance(.2);
 const before=p.sample(),start=p.state().phase;p.stop();assert.ok(p.state().braking);close(before.offset,p.sample().offset);
 const plan=planBodyBrake(solve,c('walk'),start);assert.ok(plan&&plan.seconds<3.3);
 const eps=1e-5;assert.ok(Math.abs((brakePhase(plan,eps)-start)*plan.duration/eps-1)<1e-4);
 assert.ok(Math.abs((plan.target-brakePhase(plan,plan.seconds-eps))*plan.duration/eps)<1e-4);
 p.advance(plan.seconds);assert.ok(p.state().heldEarly);assert.ok(flatSupport(p.sample()));assert.equal(p.state().playing,false);
 const held=p.sample();p.advance(5);close(held.offset,p.sample().offset);for(let i=0;i<2;i++)close(held.targets[i],p.sample().targets[i]);
 p.resume();p.advance(.1);assert.ok(Math.abs(p.state().phase-plan.target-.025/3.5)<1e-9);
});
test('brake and resume timing is invariant to frame subdivision',()=>{
 const a=createBodyPlayer(solve,g.pivot),b=createBodyPlayer(solve,g.pivot);
 for(const p of [a,b]){p.request(c('walk'));p.advance(.2);p.stop();}
 a.advance(.3);for(let i=0;i<18;i++)b.advance(1/60);close(a.sample().offset,b.sample().offset);
 a.advance(1);b.advance(1);for(const p of [a,b])p.resume();
 a.advance(.37);for(let i=0;i<37;i++)b.advance(.01);close(a.sample().offset,b.sample().offset);
});
test('running flight falls back to endpoint; repeated stop does not restart braking',()=>{
 const p=createBodyPlayer(solve,g.pivot);p.request(c('run'));p.advance(.5);p.stop();assert.equal(p.state().braking,false);assert.ok(p.state().stopping);p.advance(3);assert.equal(p.state().phase,1);
 const a=createBodyPlayer(solve,g.pivot);a.request(c('walk'));a.advance(.2);a.stop();a.advance(.1);const phase=a.state().phase;a.stop();assert.equal(a.state().phase,phase);a.advance(1);assert.ok(a.state().heldEarly);
});
test('all proposed early brake endpoints are flat and earlier than original end',()=>{
 for(const mode of BODY_MODES)for(const style of BODY_STYLES)for(let i=0;i<100;i++){
 const p=i/100,config=c(mode,style),b=planBodyBrake(solve,config,p);
 if(!b)continue;
 assert.ok(b.target>p&&b.target<1);assert.ok(b.seconds<(1-p)*b.duration);assert.ok(flatSupport(solve(mode,b.target,style)));
 assert.equal(brakePhase(b,0),p);assert.equal(brakePhase(b,b.seconds),b.target);
 }
});

test('opt-in run landing holds a new location and can chain the next motion',()=>{
 const p=createBodyPlayer(solve,g.pivot,g);assert.equal(p.state().landingEnabled,false);
 p.enableLanding(true);p.request(c('run'));p.advance(.48);const before=p.sample();p.stop();
 assert.ok(p.state().landingActive);close(before.offset,p.sample().offset);
 p.advance(.3);assert.ok(p.state().landingActive);p.pause();const held=p.sample();p.advance(1);close(held.offset,p.sample().offset);
 p.resume();p.advance(1);assert.ok(p.state().landed);assert.ok(p.sample().support.every(Boolean));assert.ok(p.sample().offset[2]>.175&&p.sample().offset[2]<.75);
 const end=p.sample();p.request(c('turn-pos'));assert.equal(p.state().config.mode,'turn-pos');assert.equal(p.state().landed,false);close(end.offset,p.sample().offset);
});
test('landing opt-in retains fallback and handles queued change and explicit reset',()=>{
 const a=createBodyPlayer(solve,g.pivot,g);a.request(c('run'));a.advance(.48);a.stop();assert.equal(a.state().landingActive,false);
 const b=createBodyPlayer(solve,g.pivot,g);b.enableLanding(true);b.request(c('run'));b.advance(.48);b.stop();b.request(c('walk'));b.advance(1);assert.equal(b.state().config.mode,'walk');assert.ok(b.sample().offset[2]>.175);
 b.clear();assert.equal(b.sample(),undefined);assert.equal(b.state().landingActive,false);
});
test('landing path timing does not depend on frame partition',()=>{
 const a=createBodyPlayer(solve,g.pivot,g),b=createBodyPlayer(solve,g.pivot,g);
 for(const p of [a,b]){p.enableLanding(true);p.request(c('run'));p.advance(.48);p.stop();p.request(c('walk'));}
 a.advance(.9);for(let i=0;i<90;i++)b.advance(.01);
 close(a.sample().offset,b.sample().offset);assert.ok(Math.abs(a.state().phase-b.state().phase)<1e-9);
});
