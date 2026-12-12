import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {createFmcThreePlayer} from '@virtual-pet/core/fmc-three-experimental';
import {createFmcHost,createFmcFrameLoop,createFmcTransport} from '@virtual-pet/core/fmc-experimental';
import {hitFmcPet,createDragProjection} from './fmc150-hit.mjs';
import {bindFmcPointer} from './fmc150-pointer.mjs';
import {createFmcLocalChannel} from './fmc154-local-channel.mjs';
const el=id=>document.getElementById(id),stage=el('stage'),message=e=>{el('status').textContent=e instanceof Error?e.message:String(e);};
const host=createFmcHost({createPlayer:createFmcThreePlayer});
const scene=new T.Scene(),placement=new T.Group(),camera=new T.PerspectiveCamera(34,1,.01,100),raycaster=new T.Raycaster();
scene.add(placement,new T.HemisphereLight(0xfff8e9,0x799b94,2.1));
for(const [color,intensity,pos] of [[0xfff3df,3,[-3,5,4]],[0xd3efff,1.5,[3,3,-4]]]){const light=new T.DirectionalLight(color,intensity);light.position.set(...pos);scene.add(light);}
let renderer,controls,pointer,observer,intersection,loop,dead=false,visible=true,pageActive=true,lost=false,activity=0,generation=0;
function canRun(){return !dead&&!lost&&pageActive&&visible&&!document.hidden&&!!renderer;}
function sync(){pointer?.cancel();if(dead)return;channel.request('setVisible',{value:canRun()});if(canRun())loop?.start();else loop?.stop();}
function fit(root){root.updateWorldMatrix(true,true);const box=new T.Box3().setFromObject(root,true),center=box.getCenter(new T.Vector3()),r=Math.max(box.getSize(new T.Vector3()).length(),.1);camera.position.copy(center).add(new T.Vector3(0,r*.18,r*1.8));camera.near=Math.max(.001,r*.002);camera.far=r*100;camera.updateProjectionMatrix();controls.target.copy(center);controls.update();}
function resize(){if(dead||lost||!renderer)return;pointer?.cancel();const w=stage.clientWidth,h=stage.clientHeight;if(w&&h){renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();host.invalidate();}}
function stateText(s){const out=el('state');for(const k of ['ready','loading','disposed','visible','paused','autonomous','revision'])out.dataset[k]=String(s[k]);for(const b of el('commands').querySelectorAll('button'))b.disabled=!s.ready||s.disposed||s.loading;el('reset').disabled=!s.ready||s.loading||s.disposed;el('auto').checked=s.autonomous;for(const id of ['file','auto','pause','resume','dispose','mode'])el(id).disabled=s.disposed;out.textContent='版本 '+s.revision+' · '+(s.mode??'未加载')+(s.pending?' → '+s.pending:'')+(s.phase?' / '+s.phase:'')+(s.paused?' · 暂停':'');}
const channel=createFmcLocalChannel({host,createTransport:createFmcTransport,onEvent(e){el('protocol').dataset.sequence=String(e.sequence);stateText(e.state);if(e.event==='loading')message('正在校验和加载…');if(e.event==='error')message(e.code==='load-failed'?'加载失败，保留原角色':e.code);if(e.event==='ready')message('模型就绪');if(e.event==='disposed')message('实例已销毁');}});
el('protocol').textContent='协议 v1 · 本地回环已握手';el('protocol').dataset.ready='true';el('protocol').dataset.sequence='0';stateText(channel.getState());
const behavior=Object.freeze({getState:()=>channel.getState(),dispatch:event=>channel.request('dispatch',event).accepted,setAutonomous:value=>channel.request('setAutonomous',{value})});
function close(){if(dead)return;dead=true;generation++;loop?.dispose();try{pointer?.dispose();}catch(e){message(e);}observer?.disconnect();intersection?.disconnect();try{channel.request('dispose');}catch(e){host.dispose();message(e);}finally{channel.close();el('protocol').dataset.ready='false';document.removeEventListener('visibilitychange',sync);controls?.dispose();renderer?.dispose();renderer?.domElement.remove();}}
try{
 renderer=new T.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.setClearColor(0xdfe8e4);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;stage.append(renderer.domElement);
 camera.position.set(0,1,4);controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.addEventListener('change',()=>{activity=performance.now()+250;});
 pointer=bindFmcPointer({canvas:renderer.domElement,controls,getContext:()=>canRun()&&host.getState().ready&&!host.getState().loading?{behavior,root:host.getScene(),mode:el('mode').value}:null,
 hit(c,e){const r=renderer.domElement.getBoundingClientRect();return !!r.width&&!!r.height&&hitFmcPet(c.root,camera,raycaster,{x:2*(e.clientX-r.left)/r.width-1,y:1-2*(e.clientY-r.top)/r.height});},
 prepareDrag(c){const r=renderer.domElement.getBoundingClientRect(),start=placement.position.clone(),center=new T.Box3().setFromObject(c.root,true).getCenter(new T.Vector3()),project=createDragProjection(camera,center,start,r.width,r.height);return {apply(dx,dy){placement.position.copy(project(dx,dy));placement.updateMatrixWorld(true);},rollback(){placement.position.copy(start);placement.updateMatrixWorld(true);}};},onMessage:message});
 loop=createFmcFrameLoop({requestFrame:fn=>requestAnimationFrame(fn),cancelFrame:id=>cancelAnimationFrame(id),canRun,step(now){const f=host.tick(now,{interactive:pointer.active||now<activity});if(f.render){controls.update();renderer.render(scene,camera);}},onError(e){message(e);pointer.cancel();channel.request('pause');}});
 observer=new ResizeObserver(resize);observer.observe(stage);if(typeof IntersectionObserver==='function'){intersection=new IntersectionObserver(entries=>{visible=!!entries.at(-1)?.isIntersecting;sync();});intersection.observe(stage);}
 renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;sync();});renderer.domElement.addEventListener('webglcontextrestored',()=>{lost=false;resize();sync();});
 resize();sync();
}catch(e){message(e);close();}
const guard=fn=>()=>{if(dead)return;try{pointer?.cancel();fn();loop?.start();}catch(e){message(e);}};
el('file').addEventListener('change',async()=>{const file=el('file').files?.[0];if(!file||dead)return;pointer.cancel();const token=++generation;try{const bytes=await file.arrayBuffer();if(dead||token!==generation)return;const r=await host.load(bytes);if(dead||r.status!=='ready')return;placement.clear();placement.position.set(0,0,0);placement.add(host.getScene());fit(host.getScene());host.invalidate();loop.start();}catch(e){if(!dead)message(e);}});
for(const b of el('commands').querySelectorAll('button'))b.addEventListener('click',guard(()=>{if(!behavior.dispatch({type:b.dataset.event}))message('已有更高优先级事件');}));
el('auto').addEventListener('change',guard(()=>behavior.setAutonomous(el('auto').checked)));el('mode').addEventListener('change',()=>pointer?.cancel());
el('pause').addEventListener('click',guard(()=>channel.request('pause')));el('resume').addEventListener('click',guard(()=>channel.request('resume')));el('reset').addEventListener('click',guard(()=>{channel.request('reset');placement.position.set(0,0,0);placement.updateMatrixWorld(true);}));el('dispose').addEventListener('click',close);
document.addEventListener('visibilitychange',sync);window.addEventListener('pagehide',e=>{pageActive=false;sync();if(!e.persisted)close();});window.addEventListener('pageshow',()=>{pageActive=true;sync();});
