import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createFmcGesture} from '../../packages/pet-core/src/fmc/fmc150-gesture.mjs';
import {hitFmcPet,createDragProjection} from '../../apps/pet-lab/src/fmc150-hit.mjs';
import {createFmcBehavior} from '../../packages/pet-core/src/fmc/fmc149-behavior.mjs';
import {createFmcThreePlayer as createPlayer} from '../../packages/pet-core/src/fmc/fmc134-three-player.mjs';
import {Scene,PerspectiveCamera,Vector3,Box3,Raycaster} from 'three';
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
const bytes=await readFile(process.argv[2]);assert.equal(createHash('sha256').update(bytes).digest('hex'),'9594e7441cbb18b3009eb3f887cec020e205f3d991436d811ecb09ade4ccaf16');
const player=await createPlayer(bytes,{assetProfile:'fmc144',controllerOptions:{autoBlink:false}}),behavior=createFmcBehavior(player,{autonomous:false});
const parent=new Scene();parent.add(player.scene);parent.updateMatrixWorld(true);
const camera=new PerspectiveCamera(34,1,.01,100),box=new Box3().setFromObject(player.scene,true),center=box.getCenter(new Vector3()),radius=Math.max(box.getSize(new Vector3()).length(),.1);
camera.position.copy(center).add(new Vector3(0,radius*.18,radius*1.8));camera.lookAt(center);camera.updateMatrixWorld(true);
const ray=new Raycaster(),gesture=createFmcGesture();let hits=0,misses=0,frames=0,vertices=0,contactFrames=0;
const pos=(x,y)=>({x,y});
function hit(x,y,expected){const r=hitFmcPet(player.scene,camera,ray,pos(x,y));assert.equal(r,expected,`${x},${y}`);if(r)hits++;else misses++;}
const s=(id,x,y,time)=>({id,x,y,time});
function dispatch(mode,points){assert.equal(gesture.begin(points[0],{hit:hitFmcPet(player.scene,camera,ray,pos(0,0)),mode}),true);for(const p of points.slice(1,-1))gesture.move(p);const u=gesture.end(points.at(-1));if(u.event)assert.equal(behavior.dispatch(u.event),true);return u;}
function step(dt=.05){const f=behavior.advance(dt);frames++;if(f.physics.contact){contactFrames++;for(let i=29;i<=33;i++)assert.equal(f.pose.morphs.dragon_mesh[i],f.motion.pose.morphs.dragon_mesh[i]);}
 player.scene.traverse(m=>{if(m.isMesh){if(m.isSkinnedMesh)m.skeleton.update();const v=m.position.clone();for(let i=0;i<m.geometry.attributes.position.count;i+=Math.max(1,Math.floor(m.geometry.attributes.position.count/3))){m.getVertexPosition(i,v).applyMatrix4(m.matrixWorld);assert.ok(v.toArray().every(Number.isFinite));vertices++;}}});return f;}
function until(pred){for(let i=0;i<1000;i++){if(pred())return;step();}throw Error('timeout');}
hit(0,0,true);for(const [x,y] of [[-.99,-.99],[.99,.99],[-.99,.99],[.99,-.99],[1.1,0]])hit(x,y,false);
dispatch('pet',[s(1,0,0,0),s(1,1,1,100)]);step();assert.equal(behavior.getState().mode,'greet');until(()=>behavior.getState().mode==='idle');
dispatch('pet',[s(2,0,0,0),s(2,20,0,100),s(2,0,0,200)]);step();assert.equal(behavior.getState().mode,'pet');until(()=>behavior.getState().mode==='idle');
// Actual host placement is separate from all authored local pose arrays.
const before=behavior.advance(0).pose;
const apply=createDragProjection(camera,center,parent.position,400,400),next=apply(60,20);
parent.position.copy(next);parent.updateMatrixWorld(true);
const after=behavior.advance(0).pose;assert.deepEqual(after,before);
const projected=center.clone().add(next).project(camera);assert.ok(Math.abs(projected.x-.3)<1e-9&&Math.abs(projected.y+.1)<1e-9);
hit(projected.x,projected.y,true);hit(-.99,.99,false);
const clamped=center.clone().add(apply(10000,-10000)).project(camera);assert.ok(Math.abs(clamped.x-.8)<1e-9&&Math.abs(clamped.y-.8)<1e-9);
parent.position.set(0,0,0);parent.updateMatrixWorld(true);
dispatch('drag',[s(3,0,0,0),s(3,60,20,200)]);step();assert.equal(behavior.getState().mode,'nudge');let changed=false;for(let i=0;i<30;i++){const f=step();if(f.pose.bones.tail_tip.some((v,k)=>v!==f.motion.pose.bones.tail_tip[k]))changed=true;}assert.ok(changed);until(()=>behavior.getState().mode==='idle');
behavior.dispatch({type:'sleep'});until(()=>player.getMotionState().phase==='hold');
// Aim at a real visible portion of the changed pose; pose bounds updated for ray test.
const sleepCenter=new Box3().setFromObject(player.scene,true).getCenter(new Vector3()).project(camera);
hit(sleepCenter.x,sleepCenter.y,true);hit(.99,.99,false);
gesture.begin(s(4,0,0,0),{hit:true,mode:'pet'});assert.equal(behavior.dispatch(gesture.end(s(4,0,0,100)).event),true);step();assert.equal(behavior.getState().exiting,true);until(()=>behavior.getState().mode==='greet');assert.equal(player.getMotionState().posture,undefined);until(()=>behavior.getState().mode==='idle');
player.dispose();const report={hits,misses,frames,vertices,contactFrames,placementLocalPoseUnchanged:true,anchorClamp:true,tailResponse:changed,gracefulSleepExit:true};await writeFile(process.argv[3],JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
