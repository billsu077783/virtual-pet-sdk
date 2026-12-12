// Private actual Three CPU rig smoke; no texture decode, GPU, or visual acceptance.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
const file=process.argv[2]; if(!file)throw Error('private GLB path required');
const bytes=await readFile(file);assert.equal(createHash('sha256').update(bytes).digest('hex'),'fc6d8847a9ba63ec553038af373957839a8451478d20be288fa414b10ebee28a');
globalThis.self=globalThis;let imageStubs=0;globalThis.createImageBitmap=async()=>{imageStubs++;return {width:1,height:1,close(){}};};
const api=await import(process.argv[3]??'../../packages/pet-core/src/fmc/fmc134-three-player.mjs');
const createPlayer=api.createFmcThreePlayer??api.createPlayer;
const jlen=bytes.readUInt32LE(12),j=JSON.parse(bytes.toString('utf8',20,20+jlen)),bin=28+jlen,cache=new Map();
function accessor(i){if(cache.has(i))return cache.get(i);const a=j.accessors[i],v=j.bufferViews[a.bufferView],n={SCALAR:1,VEC3:3,VEC4:4}[a.type];assert.equal(a.componentType,5126);assert.ok(n&&!a.sparse);const o=bin+(v.byteOffset??0)+(a.byteOffset??0),stride=v.byteStride??4*n;const r=Array.from({length:a.count*n},(_,i)=>bytes.readFloatLE(o+Math.floor(i/n)*stride+4*(i%n)));cache.set(i,r);return r;}
const norm=q=>{const n=Math.hypot(...q);return q.map(x=>x/n);};
function slerp(a,b,t){a=norm(a);b=norm(b);let d=a.reduce((s,x,i)=>s+x*b[i],0);if(d<0){b=b.map(x=>-x);d=-d;}if(d>.9995)return norm(a.map((x,i)=>x+(b[i]-x)*t));const h=Math.acos(Math.min(1,d)),s=Math.sin(h);return a.map((x,i)=>(Math.sin((1-t)*h)*x+Math.sin(t*h)*b[i])/s);}
function value(anim,ch,t){const s=anim.samplers[ch.sampler];assert.equal(s.interpolation??'LINEAR','LINEAR');const x=accessor(s.input),y=accessor(s.output),n=y.length/x.length;let l=0,h=x.length-1;if(t<=x[0])return y.slice(0,n);if(t>=x[h])return y.slice(h*n,(h+1)*n);while(h-l>1){const m=(l+h)>>1;if(x[m]<=t)l=m;else h=m;}const a=y.slice(l*n,(l+1)*n),b=y.slice(h*n,(h+1)*n),u=(t-x[l])/(x[h]-x[l]);return ch.target.path==='rotation'?slerp(a,b,u):a.map((v,i)=>v+(b[i]-v)*u);}
const preserve={face:true,head:true,gaze:true,ear:true,breath:true};const p=await createPlayer(bytes,{controllerOptions:{autoBlink:false}});
let samples=0,trackChecks=0,rigChecks=0,vertexChecks=0,maxTrack=0,maxRig=0,skinMeshes=0,changed=0;
const err=(a,b,quat=false)=>{assert.equal(a.length,b.length);assert.ok(a.every(Number.isFinite)&&b.every(Number.isFinite));const e=Math.max(...a.map((v,i)=>Math.abs(v-b[i])));return quat?Math.min(e,Math.max(...a.map((v,i)=>Math.abs(v+b[i])))):e;};
const meshes=[];p.scene.traverse(o=>{if(o.isMesh)meshes.push(o);if(o.isSkinnedMesh)skinMeshes++;});
function verifyRig(f){for(const [n,q] of Object.entries(f.pose.bones)){const o=p.scene.getObjectByName(n);assert.ok(o,n);maxRig=Math.max(maxRig,err(o.quaternion.toArray(),q,true),err(o.position.toArray(),f.pose.translations[n]),err(o.scale.toArray(),f.pose.scales[n]));rigChecks+=3;}
for(const [n,w] of Object.entries(f.pose.morphs)){const o=p.scene.getObjectByName(n);let c=0;o.traverse(x=>{if(x.morphTargetInfluences){maxRig=Math.max(maxRig,err(x.morphTargetInfluences,w));rigChecks++;c++;}});assert.ok(c,n);}}
function vertices(){const out=[];p.scene.updateMatrixWorld(true);for(const m of meshes){if(m.isSkinnedMesh)m.skeleton.update();const count=m.geometry.attributes.position.count;const v=m.position.clone();for(let i=0;i<count;i+=Math.max(1,Math.floor(count/24))){m.getVertexPosition(i,v);v.applyMatrix4(m.matrixWorld);assert.ok(v.toArray().every(Number.isFinite),m.name);out.push(...v.toArray());vertexChecks++;}}return out;}
const start=performance.now();
for(const a of j.animations){const dur=p.clips.find(c=>c.name===a.name).duration;for(const ratio of [0,.5,1]){p.reset();p.play(a.name,{contact:true,ownership:preserve,loop:false});const f=p.advance(dur*ratio);for(const ch of a.channels){const n=j.nodes[ch.target.node].name,k=ch.target.path,expected=value(a,ch,dur*ratio),actual=k==='rotation'?f.pose.bones[n]:k==='translation'?f.pose.translations[n]:f.pose.morphs[n];const d=err(actual,expected,k==='rotation');if(d>2e-5)throw Error(`${a.name} ${ratio} ${n} ${k} ${d}`);maxTrack=Math.max(maxTrack,d);trackChecks++;}verifyRig(f);vertices();samples++;}}
// Real player transition with live expression; contact remains explicit.
p.reset();p.play('FMC119_Idle_D',{contact:false,ownership:{}});p.setEmotion('happy');p.advance(.5);const base=vertices();p.play('R2 walk',{contact:false,ownership:{},transition:.4});for(let i=0;i<60;i++){const f=p.advance(1/60);verifyRig(f);const a=vertices();if(a.some((x,i)=>Math.abs(x-base[i])>1e-5))changed++;}assert.ok(changed>0);assert.equal(p.getMotionState().transitioning,false);
// Every emotion over the actual rig, five intensity levels each, from fresh body.
let emotionSamples=0,transitionSamples=0;
const emotions=['neutral','happy','laugh','squintSmile','sad','aggrieved','disdain','angry','fierce','clingy','shy','enjoyment','thinking','confused','dizzy','sleepy','sleep','surprised'];
for(const name of emotions)for(const strength of [0,.25,.5,.75,1]){p.reset();p.play('FMC119_Idle_D',{contact:false,ownership:{}});p.setEmotion(name,strength,.25);const f=p.advance(.5);verifyRig(f);vertices();assert.equal(f.expression.emotion,name);assert.equal(f.expression.strength,strength);emotionSamples++;}
const crossfade=['FMC119_Idle_D','R26H Idle hold','R26H Idle to wave','R2 walk'];
for(const from of crossfade)for(const to of crossfade){p.reset();p.play(from,{contact:false,ownership:{}});p.setEmotion('happy');p.advance(.3);const a=vertices();const init=p.play(to,{contact:false,ownership:{},transition:.4});verifyRig(init);const b=vertices();assert.ok(err(a,b)<1e-7);for(let i=0;i<40;i++){const f=p.advance(.01);verifyRig(f);vertices();transitionSamples++;}assert.equal(p.getMotionState().transitioning,false);}
const contact=[];for(const t of [5,8.75,12.5]){p.reset();p.play('FMC70_regional_contact',{contact:true,ownership:{},loop:false});p.setEmotion('sleep');const f=p.advance(t);verifyRig(f);vertices();assert.equal(f.expression.control.physiology.breath,0);assert.deepEqual(f.expression.control.motion.head,[0,0,0]);for(let i=29;i<=33;i++)assert.equal(f.pose.morphs.dragon_mesh[i],f.motion.pose.morphs.dragon_mesh[i]);contact.push(f.pose.morphs.dragon_mesh.slice(29,34));}
p.pause();const time=p.getClock().time;assert.equal(p.advance(5).time,time);p.resume();assert.ok(p.advance(.1).time>time);p.dispose();p.dispose();assert.throws(()=>p.advance(0));assert.ok(maxRig<=1e-12);
console.log(JSON.stringify({samples,clips:j.animations.length,trackChecks,rigChecks,vertexChecks,maxTrack,maxRig,skinMeshes,meshes:meshes.length,images:imageStubs,motionOverlayFrames:60,changed,emotionSamples,transitionSamples,contact,elapsedMs:performance.now()-start},null,2));
