import * as T from 'three';
import {createDragon} from './dragon';
import {blend,clamp,samplePose,springStep} from './motion';
import type {Motion,Pose} from './motion';
export type {Motion} from './motion';
export type PetEvent = {type:'ready'|'motion'|'tap'|'error'|'contextlost'|'contextrestored'; motion?:Motion; message?:string};
export interface PetOptions { transparent?:boolean; fps?:number; onEvent?:(event:PetEvent)=>void; }
export interface PetController { play(motion:Motion):void; setRotation(radians:number):void; pause():void; resume():void; dispose():void; getState():{motion:Motion;paused:boolean}; }
export function createPet(container:HTMLElement,options:PetOptions={}):PetController {
  const emit=(e:PetEvent)=>options.onEvent?.(e);
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.75));
  renderer.setClearColor(0xf1f5f2,options.transparent===false?1:0);
  renderer.outputColorSpace=T.SRGBColorSpace; renderer.toneMapping=T.ACESFilmicToneMapping;
  const canvas=renderer.domElement;canvas.style.cssText='display:block;width:100%;height:100%;touch-action:none';container.append(canvas);
  const scene=new T.Scene();const camera=new T.PerspectiveCamera(34,1,.1,50);camera.position.set(0,2.4,5.7);camera.lookAt(0,1.05,0);
  scene.add(new T.HemisphereLight(0xfff8e9,0x799b94,2.2));const key=new T.DirectionalLight(0xfff3df,3.0);key.position.set(-3,5,4);scene.add(key);const rim=new T.DirectionalLight(0xd3efff,1.5);rim.position.set(3,3,-4);scene.add(rim);
  const pet=createDragon();scene.add(pet.root);
  let motion:Motion='idle', elapsed=0, mixTime=1, pose:Pose=samplePose('idle',0), from=pose, rotation=0, yaw=0, yawVelocity=0;
  let manualPaused=false, disposed=false, lost=false, pageSuspended=false, raf=0, last=0;
  const frameInterval=1000/clamp(Number.isFinite(options.fps)?options.fps!:60,10,60);
  const blocked=()=>manualPaused||disposed||lost||pageSuspended||document.hidden;
  function resize(){if(disposed||lost)return;const w=container.clientWidth,h=container.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
  const observer=new ResizeObserver(resize);observer.observe(container);resize();
  function schedule(){if(!raf&&!blocked()){last=0;raf=requestAnimationFrame(frame);}}
  function stop(){if(raf)cancelAnimationFrame(raf);raf=0;last=0;}
  function play(next:Motion){if(disposed||!['idle','walk','jump','sleep'].includes(next))return;from={...pose};mixTime=0;elapsed=0;motion=next;emit({type:'motion',motion});}
  function frame(now:number){raf=0;if(blocked())return;if(!last)last=now-frameInterval;if(now-last>=frameInterval-1){const dt=Math.min((now-last)/1000,.05);last=now;elapsed+=dt;mixTime+=dt;pose=blend(from,samplePose(motion,elapsed),mixTime/.18);if(motion==='jump'&&elapsed>=.95){play('idle');if(blocked())return;}
    [yaw,yawVelocity]=springStep(yaw,yawVelocity,rotation,dt);pet.root.rotation.y=yaw;pet.root.position.y=pose.lift;pet.body.scale.set(1/Math.sqrt(pose.squash),pose.squash,1/Math.sqrt(pose.squash));pet.body.rotation.z=pose.sway;pet.tail.rotation.y=pose.tail;
    pet.legs.forEach((l,i)=>{l.rotation.x=pose.stride*(i===0?1:-1)});pet.arms.forEach((l,i)=>{l.rotation.x=-pose.stride*(i===0?1:-1)*.7});pet.eyes.forEach(e=>e.scale.y=pose.eye);renderer.render(scene,camera);
  }if(!raf&&!blocked())raf=requestAnimationFrame(frame);}
  const ray=new T.Raycaster();const pointer=new T.Vector2();
  function onPointer(e:PointerEvent){if(disposed||lost)return;const r=canvas.getBoundingClientRect();if(!r.width||!r.height)return;pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(pointer,camera);if(ray.intersectObject(pet.root,true).length){emit({type:'tap'});play('jump');}}
  function visibility(){if(blocked())stop();else schedule();}
  function pageHide(){pageSuspended=true;visibility();}
  function pageShow(){pageSuspended=false;visibility();}
  function contextLost(e:Event){e.preventDefault();lost=true;stop();emit({type:'contextlost'});}
  function contextRestored(){lost=false;resize();emit({type:'contextrestored'});schedule();}
  canvas.addEventListener('pointerdown',onPointer);canvas.addEventListener('webglcontextlost',contextLost);canvas.addEventListener('webglcontextrestored',contextRestored);document.addEventListener('visibilitychange',visibility);window.addEventListener('pagehide',pageHide);window.addEventListener('pageshow',pageShow);
  schedule();queueMicrotask(()=>{if(!disposed)emit({type:'ready'});});
  return {play,setRotation(r){if(!disposed&&Number.isFinite(r))rotation=clamp(r,-Math.PI*2,Math.PI*2);},pause(){if(disposed)return;manualPaused=true;stop();},resume(){if(disposed)return;manualPaused=false;schedule();},getState(){return {motion,paused:blocked()};},dispose(){if(disposed)return;disposed=true;stop();observer.disconnect();document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pagehide',pageHide);window.removeEventListener('pageshow',pageShow);canvas.removeEventListener('pointerdown',onPointer);canvas.removeEventListener('webglcontextlost',contextLost);canvas.removeEventListener('webglcontextrestored',contextRestored);pet.dispose();renderer.dispose();renderer.forceContextLoss();canvas.remove();}};
}

// Reusable facial parameters and rig adapter; exact asset gate is used by the lab.
export {FACE_KEYS,FACE_EXPRESSIONS,NOSE_KEYS,NOSE_EXPRESSIONS,expressionDuration,neutralFace,sanitizeFace,sampleExpression,blendFace,correctiveWeights,resolveFace,createFaceController} from './face-control';
export type {FaceKey,FacePose,FaceExpression} from './face-control';
export {createFaceRuntime,isFaceAsset,FACE_ASSET_SHA,FACE_ASSET_V61_SHA,FACE_ASSET_V62_SHA,FACE_ASSET_R2_SHA,FACE_ASSET_R6_SHA} from './face-runtime';
export type {FaceNode} from './face-runtime';

export {sampleFaceHeadPitch,createFaceTimeline,createBodyFaceLayer} from './body-face-layer';
