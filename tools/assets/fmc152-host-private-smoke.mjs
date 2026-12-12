import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {createFmcHost} from '../../packages/pet-core/src/fmc/fmc152-host.mjs';
import {createFmcThreePlayer as createPlayer} from '../../packages/pet-core/src/fmc/fmc134-three-player.mjs';
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
const bytes=await readFile(process.argv[2]);let created=0,disposed=0;
const host=createFmcHost({behaviorOptions:{autonomous:false},createPlayer:async(b,o)=>{
 const p=await createPlayer(b,{...o,controllerOptions:{autoBlink:false}});created++;
 return {...p,dispose(){disposed++;p.dispose();}};
}});
let events=[],frames=0,vertices=0,contact=0,now=0;
host.subscribe(e=>events.push(e.type));
assert.deepEqual(await host.load(bytes),{status:'ready',revision:1});const original=host.getScene();
function tick(options={}){const r=host.tick(now,options);now+=1000/120;
 if(r.frame){frames++;const f=r.frame;if(f.physics.contact){contact++;for(let i=29;i<=33;i++)assert.equal(f.pose.morphs.dragon_mesh[i],f.motion.pose.morphs.dragon_mesh[i]);}
 host.getScene().traverse(m=>{if(m.isMesh){if(m.isSkinnedMesh)m.skeleton.update();const v=m.position.clone(),n=m.geometry.attributes.position.count;for(let i=0;i<n;i+=Math.max(1,Math.floor(n/3))){m.getVertexPosition(i,v).applyMatrix4(m.matrixWorld);assert.ok(v.toArray().every(Number.isFinite));vertices++;}}});}return r;
}
function until(fn){for(let i=0;i<7200;i++){if(fn())return;tick();}throw Error('timeout');}
tick();host.dispatch({type:'tap'});until(()=>host.getState().mode==='greet');until(()=>host.getState().mode==='idle');
host.dispatch({type:'sleep'});until(()=>host.getState().phase==='hold');host.invalidate();const f=tick({interactive:true}).frame;const time=host.getState().time;
host.setVisible(false);for(let i=0;i<600;i++)assert.equal(tick().render,false);assert.equal(host.getState().time,time);host.setVisible(true);
const resumed=tick();assert.equal(resumed.dt,0);assert.deepEqual(resumed.frame.pose,f.pose);
host.dispatch({type:'wake'});assert.equal(tick().targetFps,60);until(()=>host.getState().mode==='idle'&&!host.getState().posture);
const bad=new Uint8Array(bytes);bad[bad.length-1]^=1;assert.deepEqual(await host.load(bad),{status:'failed'});assert.equal(host.getScene(),original);assert.equal(disposed,0);
host.pause();assert.deepEqual(await host.load(bytes),{status:'ready',revision:2});assert.notEqual(host.getScene(),original);assert.equal(disposed,1);assert.equal(host.getState().paused,true);assert.equal(tick().dt,0);host.resume();assert.equal(tick().dt,0);
host.dispose();host.dispose();assert.equal(created,2);assert.equal(disposed,2);assert.equal(host.getScene(),null);assert.equal(events.filter(e=>e==='ready').length,2);assert.equal(events.filter(e=>e==='error').length,1);
const report={frames,vertices,contact,created,disposed,events:events.length,ready:2,failed:1,hiddenTicks:600,poseExactAfterResume:true,realTamperRollback:true};
await writeFile(process.argv[3],JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
