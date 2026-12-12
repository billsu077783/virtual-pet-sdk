// Private actual Three CPU lifecycle smoke; no WebGL, texture or device performance claim.
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createFmcFramePolicy} from '../../packages/pet-core/src/fmc/fmc151-frame-policy.mjs';
import {createFmcBehavior} from '../../packages/pet-core/src/fmc/fmc149-behavior.mjs';
import {createFmcThreePlayer as createPlayer} from '../../packages/pet-core/src/fmc/fmc134-three-player.mjs';
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
const bytes=await readFile(process.argv[2]);assert.equal(createHash('sha256').update(bytes).digest('hex'),'9594e7441cbb18b3009eb3f887cec020e205f3d991436d811ecb09ade4ccaf16');
const player=await createPlayer(bytes,{assetProfile:'fmc144',controllerOptions:{autoBlink:false}});
const behavior=createFmcBehavior(player,{autonomous:false}),policy=createFmcFramePolicy();
let now=0,hostTicks=0,frames=0,vertices=0,contactFrames=0,hiddenTicks=0,pausedTicks=0,maxDt=0,last;
const counts={};
function tick(opts={}){
 const b=behavior.getState(),m=player.getMotionState(),before=player.getClock().time;
 const f=policy.sample(now,{paused:b.paused,behavior:b,motion:m,...opts});now+=1000/120;hostTicks++;
 if(!f.render){assert.equal(player.getClock().time,before);if(f.mode==='hidden')hiddenTicks++;if(f.mode==='paused')pausedTicks++;return f;}
 if(f.rebased&&!b.paused){behavior.pause();behavior.resume();}
 const r=behavior.advance(f.dt);assert.ok(Math.abs(r.time-before-f.dt)<1e-10);
 maxDt=Math.max(maxDt,f.dt);counts[f.mode]=(counts[f.mode]??0)+1;frames++;last=r;
 if(r.physics.contact){contactFrames++;for(let i=29;i<=33;i++)assert.equal(r.pose.morphs.dragon_mesh[i],r.motion.pose.morphs.dragon_mesh[i]);assert.equal(r.expression.control.physiology.breath,0);}
 player.scene.traverse(o=>{if(o.isMesh){if(o.isSkinnedMesh)o.skeleton.update();const v=o.position.clone(),n=o.geometry.attributes.position.count;for(let i=0;i<n;i+=Math.max(1,Math.floor(n/3))){o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld);assert.ok(v.toArray().every(Number.isFinite));vertices++;}}});
 return f;
}
function until(pred){for(let i=0;i<120*60;i++){if(pred())return;tick();}throw Error('condition timeout '+JSON.stringify(behavior.getState()));}
function stable(expected,seconds){
 tick();const start=player.getClock().time,n=counts[expected]??0;
 for(let i=0;i<120*seconds;i++){const f=tick();assert.equal(f.mode,expected);}
 const updates=counts[expected]-n,elapsed=player.getClock().time-start;
 assert.ok(Math.abs(updates-seconds*({idle:30,rest:15,sleep:10,active:60}[expected]))<=1);
 assert.ok(Math.abs(elapsed-seconds)<=.12);
 return {updates,elapsed};
}
const idle=stable('idle',10);
behavior.dispatch({type:'rest'});until(()=>player.getMotionState().phase==='hold');const rest=stable('rest',10);
behavior.dispatch({type:'sleep'});assert.equal(tick().mode,'active');until(()=>behavior.getState().mode==='sleep'&&player.getMotionState().phase==='hold');const sleep=stable('sleep',10);
const heldTime=player.getClock().time,heldPose=structuredClone(last.pose);const beforeHidden=frames;
for(let i=0;i<120*5;i++)tick({visible:false});
now+=120000;assert.equal(frames,beforeHidden);assert.equal(player.getClock().time,heldTime);
const resumed=tick();assert.equal(resumed.dt,0);assert.deepEqual(last.pose,heldPose);
behavior.pause();tick();const pauseTime=player.getClock().time;const pausedBefore=frames;
for(let i=0;i<120*3;i++)tick();assert.equal(frames,pausedBefore);assert.equal(player.getClock().time,pauseTime);
const camera=tick({interactive:true});assert.equal(camera.dt,0);assert.equal(camera.render,true);
behavior.resume();assert.equal(tick().dt,0);
behavior.dispatch({type:'wake'});const wake=tick();assert.equal(wake.targetFps,60);assert.equal(behavior.getState().exiting,true);
until(()=>behavior.getState().mode==='idle'&&!player.getMotionState().posture);
const gapTime=player.getClock().time;now+=10000;assert.equal(tick().dt,0);assert.equal(player.getClock().time,gapTime);
policy.dispose();assert.equal(tick().render,false);player.dispose();player.dispose();
const result={hostTicks,frames,vertices,contactFrames,hiddenTicks,pausedTicks,maxDt,counts,idle,rest,sleep,hiddenClockFrozen:true,resumedPoseIdentical:true,pausedCameraOnly:true,wakeActive:true,gapRebased:true,dispose:true};
await writeFile(process.argv[3],JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
