// Private GLB actual Three CPU test, no image decode/GPU claim.
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createFmcBehavior} from '../../packages/pet-core/src/fmc/fmc149-behavior.mjs';
const file=process.argv[2],url=process.argv[3],report=process.argv[4];
const bytes=await readFile(file);assert.equal(createHash('sha256').update(bytes).digest('hex'),'9594e7441cbb18b3009eb3f887cec020e205f3d991436d811ecb09ade4ccaf16');
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
const api=await import(url),create=api.createFmcThreePlayer??api.createPlayer;
const p=await create(bytes,{assetProfile:'fmc144',controllerOptions:{autoBlink:false}});
const meshes=[];p.scene.traverse(o=>{if(o.isMesh)meshes.push(o);});
let frames=0,vertices=0,contactFrames=0,tailFrames=0,rigChecks=0;const transitions=[];let last='';
function check(f,b){const s=b.getState(),m=p.getMotionState();assert.equal(f.time,s.time);assert.equal(f.physics.contact,!!m.posture);assert.equal(p.getContactElasticState().active,false);assert.equal(f.expression.ownership.face,false);assert.equal(f.expression.ownership.head,true);assert.equal(f.expression.ownership.ear,true);assert.equal(f.expression.ownership.breath,true);
 for(const [name,q] of Object.entries(f.pose.bones)){const o=p.scene.getObjectByName(name);assert.ok(o,name);assert.deepEqual(o.quaternion.toArray(),q);rigChecks++;}
 if(m.posture){assert.equal(f.expression.control.physiology.breath,0);assert.deepEqual(f.expression.control.motion.head,[0,0,0]);for(let i=29;i<=33;i++)assert.equal(f.pose.morphs.dragon_mesh[i],f.motion.pose.morphs.dragon_mesh[i]);contactFrames++;}
 for(const n of ['tail_base','tail_mid','tail_bend','tail_tip'])if(f.pose.bones[n].some((v,i)=>v!==f.motion.pose.bones[n][i])){tailFrames++;break;}
 for(const m of meshes){if(m.isSkinnedMesh)m.skeleton.update();const v=m.position.clone(),count=m.geometry.attributes.position.count;for(let i=0;i<count;i+=Math.max(1,Math.floor(count/12))){m.getVertexPosition(i,v).applyMatrix4(m.matrixWorld);assert.ok(v.toArray().every(Number.isFinite));vertices++;}}
 if(s.mode!==last){transitions.push([s.mode,s.source,Number(s.time.toFixed(6))]);last=s.mode;}frames++;return f;}
const b=createFmcBehavior(p,{autonomous:false});const step=(dt=.05,input)=>check(b.advance(dt,input),b);const until=(predicate,max=1000)=>{for(let i=0;i<max;i++){if(predicate())return;step();}throw Error('condition not reached '+JSON.stringify(b.getState()));};
const idle=()=>b.getState().mode==='idle'&&!b.getState().pending;
b.dispatch({type:'tap'});step();assert.equal(b.getState().mode,'greet');assert.equal(p.getMotionState().name,'R26H Idle to wave');b.dispatch({type:'sleep'});until(()=>p.getMotionState().phase==='hold');assert.equal(b.getState().mode,'sleep');assert.equal(p.getMotionState().posture,'prone');let f=step();assert.equal(f.expression.emotion,'sleep');
// Latest high-priority wake wins; never cut the protected posture.
b.dispatch({type:'pet'});b.dispatch({type:'wake'});assert.equal(b.dispatch({type:'rest'}),false);step();assert.equal(b.getState().exiting,true);until(()=>b.getState().mode==='wake');assert.equal(p.getMotionState().posture,undefined);until(idle);
b.dispatch({type:'rest'});until(()=>p.getMotionState().phase==='hold');assert.equal(p.getMotionState().posture,'sit');b.dispatch({type:'tap'});until(()=>b.getState().mode==='greet');until(idle);
b.dispatch({type:'pet'});f=step();assert.equal(f.expression.emotion,'enjoyment');b.pause();const frozen=b.getState();b.dispatch({type:'nudge',strength:.6});const paused=step(3);assert.equal(paused.time,frozen.time);assert.equal(b.getState().mode,'pet');b.resume();step();assert.equal(b.getState().mode,'nudge');until(idle);assert.ok(tailFrames>0);
// Both explicit impulse and ordinary per-frame telemetry use the existing Physics.
step(.05,{lateralVelocity:0});step(.05,{lateralVelocity:.4});for(let i=0;i<32;i++)step(.05,{lateralVelocity:.4});
const manualFrames=frames,manualTransitions=transitions.slice();
function autonomousRun(){b.reset();b.setAutonomous(true);last='';const start=transitions.length;for(let i=0;i<1200;i++)step(.1);return transitions.slice(start);}
const a=autonomousRun(),c=autonomousRun();assert.deepEqual(a,c);assert.ok(a.some(x=>x[1]==='auto'));assert.ok(a.some(x=>x[0]==='rest'));assert.ok(a.some(x=>x[0]==='greet'));assert.ok(a.some(x=>x[0]==='curious'));
p.dispose();const result={frames,manualFrames,autonomousFrames:2400,vertices,rigChecks,contactFrames,tailFrames,manualTransitions,autonomousTransitions:a.length,deterministic:true};await writeFile(report,JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
