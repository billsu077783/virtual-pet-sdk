import assert from 'node:assert/strict';
import {createFmcHost} from '../packages/pet-core/src/fmc/fmc152-host.mjs';
const IDLE='FMC119_Idle_D',WAVE='R26H Idle to wave';
function mock(label){
 let time=0,paused=false,name=IDLE,disposals=0;
 return {scene:{label},clips:[{name:IDLE,duration:1},{name:WAVE,duration:2.5}],get disposals(){return disposals;},
 getClock:()=>({time,paused}),getMotionState:()=>({name,transitioning:false}),advance(dt){if(!paused)time+=dt;return {time};},
 play(n){name=n;},playPosture(){},exitPosture(){return true;},setEmotion(){return true;},requestTailImpulse(){return true;},
 pause(){paused=true;},resume(){paused=false;},reset(){time=0;paused=false;name=IDLE;},dispose(){disposals++;}};
}
let requests=[],events=[],blocked=0;
const host=createFmcHost({createPlayer:(bytes,options)=>new Promise((resolve,reject)=>requests.push({bytes,options,resolve,reject})),behaviorOptions:{autonomous:false}});
const unsubscribe=host.subscribe(e=>{events.push(e);assert.ok(Object.isFrozen(e.state));try{host.pause();}catch{blocked++;}});
host.subscribe(()=>{throw Error('listener error');});
const b=Buffer.from([1,2,3]);const a=host.load(b);b[0]=9;assert.equal(requests[0].bytes[0],1);assert.equal(requests[0].options.assetProfile,'fmc144');
const first=mock('first');requests[0].resolve(first);assert.deepEqual(await a,{status:'ready',revision:1});assert.equal(host.getScene(),first.scene);
host.tick(0);host.tick(34);assert.equal(host.getState().time,.034);
const failed=host.load(b,{assetProfile:'fmc140'});host.tick(68);assert.equal(host.getState().time,.068);requests[1].reject(Error('bad GLB'));assert.deepEqual(await failed,{status:'failed'});assert.equal(host.getScene(),first.scene);assert.equal(first.disposals,0);
const stale=host.load(b);const newer=host.load(b);const second=mock('second'),late=mock('late');host.pause();requests[3].resolve(second);assert.deepEqual(await newer,{status:'ready',revision:2});assert.equal(first.disposals,1);assert.equal(host.getState().paused,true);requests[2].resolve(late);assert.deepEqual(await stale,{status:'superseded'});assert.equal(late.disposals,1);
host.dispatch({type:'tap'});host.tick(100);host.tick(134);assert.equal(host.getState().pending,'greet');assert.equal(host.getState().time,0);host.resume();host.tick(200);host.tick(217);assert.equal(host.getState().mode,'greet');
host.setVisible(false);const t=host.getState().time;for(let i=0;i<600;i++)assert.equal(host.tick(300+i*100).render,false);assert.equal(host.getState().time,t);host.setVisible(true);assert.equal(host.tick(100000).dt,0);assert.equal(host.getState().time,t);
host.setAutonomous(true);host.reset();assert.equal(host.getState().autonomous,true);host.pause();host.reset();assert.equal(host.getState().paused,true);host.resume();
const invalid=host.load(b,{assetProfile:'unknown'});await assert.rejects(invalid,/profile/);assert.equal(host.getState().revision,2);
assert.throws(()=>host.tick(100001,{input:{lateralVelocity:2}}));assert.throws(()=>host.dispatch({type:'invalid'}));
assert.ok(events.every(e=>Object.isFrozen(e)&&Object.isFrozen(e.state)));const n=events.length;unsubscribe();host.setAutonomous(false);assert.equal(events.length,n);assert.ok(blocked>0);
const pending=host.load(b),end=mock('after disposal');host.dispose();host.dispose();assert.equal(second.disposals,1);requests[4].resolve(end);assert.deepEqual(await pending,{status:'superseded'});assert.equal(end.disposals,1);assert.equal(host.getScene(),null);assert.equal(host.getState().disposed,true);assert.throws(()=>host.tick(0));
console.log(JSON.stringify({events:n,reentrantBlocked:blocked,hiddenTicks:600,disposalCounts:[first,late,second,end].map(x=>x.disposals),snapshot:true,rollback:true,lastWins:true,pausePreserved:true}));
