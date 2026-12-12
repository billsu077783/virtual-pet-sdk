import * as T from 'three';
import {createFmcThreePlayer} from '@virtual-pet/core/fmc-three-experimental';
import {createFmcHost,createFmcFrameLoop,createFmcNativeEndpoint} from '@virtual-pet/core/fmc-experimental';
import {bindFmcPlatformLink} from './fmc156-platform-link.mjs';
const stage=document.querySelector('#stage'),status=document.querySelector('#status');
const params=new URLSearchParams(location.search),session=params.get('session'),mode=params.get('mode');
const host=createFmcHost({createPlayer:createFmcThreePlayer});
let endpoint,link,renderer,observer,loop,closed=false,external=true,lost=false,active=true,loaded=false;
const abort=new AbortController(),scene=new T.Scene(),camera=new T.PerspectiveCamera(34,1,.01,100);
scene.add(new T.HemisphereLight(0xfff8e9,0x799b94,2.1));
for(const [color,intensity,pos] of [[0xfff3df,3,[-3,5,4]],[0xd3efff,1.5,[3,3,-4]]]){
 const l=new T.DirectionalLight(color,intensity);l.position.set(...pos);scene.add(l);
}
const canRun=()=>!closed&&!lost&&active&&external&&!document.hidden&&!!renderer&&!host.getState().disposed;
function sync(){if(closed||host.getState().disposed)return;host.setVisible(canRun());if(canRun())loop?.start();else loop?.stop();}
function cleanup(){
 if(closed)return;closed=true;abort.abort();loop?.dispose();observer?.disconnect();
 document.removeEventListener('visibilitychange',sync);window.removeEventListener('pagehide',hide);window.removeEventListener('pageshow',show);
 endpoint?.close();link?.close();host.dispose();renderer?.dispose();renderer?.domElement.remove();
}
function hide(e){active=false;sync();if(!e.persisted)cleanup();}
function show(){active=true;sync();}
function resize(){if(closed||lost||!renderer)return;const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();if(!host.getState().disposed)host.invalidate();}
function fit(root){root.updateWorldMatrix(true,true);const box=new T.Box3().setFromObject(root,true),center=box.getCenter(new T.Vector3()),r=Math.max(box.getSize(new T.Vector3()).length(),.1);camera.position.copy(center).add(new T.Vector3(0,r*.18,r*1.8));camera.near=Math.max(.001,r*.002);camera.far=r*100;camera.lookAt(center);camera.updateProjectionMatrix();}
async function loadLocal(){
 try{let bytes;
 if(mode==='rn'){
  const data=document.querySelector('#fmc-private-model');if(!data||!data.textContent)throw Error('private asset not bundled');
  const raw=atob(data.textContent);data.remove();bytes=Uint8Array.from(raw,c=>c.charCodeAt(0)).buffer;
 }else{
  const response=await fetch(new URL('./private/fmc144.glb',location.href),{signal:abort.signal,redirect:'error'});
  if(!response.ok)throw Error('private asset not bundled');bytes=await response.arrayBuffer();
 }
 if(closed)return;
 const r=await host.load(bytes,{assetProfile:'fmc144'});if(closed)return;if(r.status!=='ready')throw Error('asset verification failed');
 scene.add(host.getScene());fit(host.getScene());host.invalidate();loaded=true;status.textContent='';sync();
 }catch(e){if(!closed)status.textContent=String(e.message??e);}
}
try{
 renderer=new T.WebGLRenderer({alpha:true,antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.setClearColor(0,0);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;stage.append(renderer.domElement);
 camera.position.set(0,1,4);
 loop=createFmcFrameLoop({requestFrame:fn=>requestAnimationFrame(fn),cancelFrame:id=>cancelAnimationFrame(id),canRun,step(now){const f=host.tick(now);if(f.render)renderer.render(scene,camera);},onError(e){status.textContent=String(e);host.pause();}});
 observer=new ResizeObserver(resize);observer.observe(stage);
 renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;sync();});
 renderer.domElement.addEventListener('webglcontextrestored',()=>{lost=false;resize();sync();});
 renderer.domElement.addEventListener('click',()=>{if(canRun()&&loaded)host.dispatch({type:'tap'});});
 link=bindFmcPlatformLink({window,session,mode,receive:raw=>endpoint?.receive(raw)});
 const adapter={...host,setVisible(value){external=value;sync();},dispose(){host.dispose();queueMicrotask(cleanup);}};
 endpoint=createFmcNativeEndpoint({host:adapter,session,send:link.send,onError:()=>queueMicrotask(cleanup)});
 document.addEventListener('visibilitychange',sync);window.addEventListener('pagehide',hide);window.addEventListener('pageshow',show);
 resize();sync();link.ready();status.textContent='Loading local pet';void loadLocal();
}catch(e){status.textContent=String(e);cleanup();}
