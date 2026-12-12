// Direct DOM Canvas adapter; no iframe or WebView. Qualification API.
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createFmcBinding} from './fmc132-binding.mjs';
import {resolveFmc162Command} from './fmc162-command-contract.mjs';
import {bindThreeFrame} from './fmc164-three-frame.mjs';
import {createVerifiedRealSession} from '../../../../tools/native/fmc161-real-session.mjs';
import {createMobileProbeSession} from '../../../../tools/native/fmc161-mobile-session.mjs';
import {createFixture} from '../../../../tools/native/fixture-data.mjs';

function release(root){
 const geometries=new Set(),materials=new Set(),textures=new Set(),images=new Set(),skeletons=new Set();
 root?.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.skeleton)skeletons.add(o.skeleton);for(const m of Array.isArray(o.material)?o.material:o.material?[o.material]:[])materials.add(m);});
 for(const m of materials)for(const v of Object.values(m))if(v?.isTexture)textures.add(v);
 for(const t of textures){if(t.source?.data?.close)images.add(t.source.data);t.dispose();}
 for(const i of images)i.close();for(const m of materials)m.dispose();for(const g of geometries)g.dispose();for(const s of skeletons)s.dispose();root?.removeFromParent();
}
export async function createFmcCanvasPet(container,{profile='fmc144',glb,signal}={}){
 if(!container||container.nodeType!==1||!['fmc144','synthetic'].includes(profile))throw TypeError('invalid host/profile');
 const doc=container.ownerDocument,win=doc.defaultView;if(!win)throw Error('detached document');
 const abort=()=>{if(signal?.aborted)throw new DOMException('Load aborted','AbortError');};
 abort();
 const real=profile==='fmc144';
 if(real&&!(glb instanceof ArrayBuffer)&&!(glb instanceof Uint8Array))throw TypeError('exact FMC144 bytes required');
 if(!real&&glb!==undefined)throw TypeError('synthetic profile uses built-in fixture only');
 const bytes=real?(glb instanceof Uint8Array?glb.slice():new Uint8Array(glb.slice(0))):createFixture();
 if(real)await createFmcBinding(bytes,{assetProfile:'fmc144'});
 abort();
 let session,loaded,renderer,resizeObserver,intersectionObserver,apply,dead=false,lost=false,failed=false,visible=true,inViewport=true,pageActive=true,raf=null,previous=null,frames=0,reason=null;
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(34,1,.001,1000);
 let focus=null,radius=1,yaw=0;
 function updateCamera(){if(!focus)return;const a=yaw*Math.PI/180;camera.position.copy(focus).add(new T.Vector3(Math.sin(a)*radius*3.5,radius*.15,Math.cos(a)*radius*3.5));camera.lookAt(focus);}
 const light=new T.DirectionalLight(0xfff3df,3);light.position.set(3,5,4);scene.add(light,new T.HemisphereLight(0xfff8e9,0x799b94,2.1));
 const canvas=doc.createElement('canvas');canvas.style.cssText='display:block;width:100%;height:100%;';canvas.setAttribute('aria-label','Virtual pet');
 const cancel=()=>{if(raf!==null)win.cancelAnimationFrame(raf);raf=null;previous=null;};
 const canRun=()=>!dead&&!failed&&!lost&&visible&&inViewport&&pageActive&&!doc.hidden&&container.isConnected&&container.clientWidth>0&&container.clientHeight>0;
 function schedule(){if(canRun()&&raf===null)raf=win.requestAnimationFrame(tick);else if(!canRun())cancel();}
 function tick(now){raf=null;if(!canRun()){previous=null;return;}
  try{const delta=previous===null?0:(now-previous)/1000;previous=now;apply(session.step(delta>=0&&delta<=.25?Math.min(.12,delta):0));renderer.render(scene,camera);frames++;schedule();}
  catch(e){failed=true;reason=String(e);cancel();}
 }
 function resize(){if(dead||lost)return;const w=container.clientWidth,h=container.clientHeight;if(w&&h){renderer.setPixelRatio(Math.min(win.devicePixelRatio||1,1.5,1024/Math.max(w,h)));renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}schedule();}
 function onLost(e){e.preventDefault();lost=true;cancel();}
 function onRestored(){if(dead)return;lost=false;resize();}
 function onHide(e){pageActive=false;cancel();if(!e.persisted)dispose();}
 function onShow(){pageActive=true;schedule();}
 function dispose(){if(dead)return;dead=true;cancel();resizeObserver?.disconnect();intersectionObserver?.disconnect();
  doc.removeEventListener('visibilitychange',schedule);win.removeEventListener('pagehide',onHide);win.removeEventListener('pageshow',onShow);
  signal?.removeEventListener('abort',dispose);canvas.removeEventListener('webglcontextlost',onLost);canvas.removeEventListener('webglcontextrestored',onRestored);
  try{release(loaded?.scene);}finally{loaded=null;apply=null;session=null;try{renderer?.dispose();renderer?.forceContextLoss();}finally{canvas.remove();renderer=null;}}
 }
 try{
  session=real?createVerifiedRealSession(bytes.buffer):createMobileProbeSession();
  const n=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getUint32(12,true),json=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+n)));
  loaded=await new GLTFLoader().parseAsync(bytes.buffer,'');abort();
  apply=await bindThreeFrame(loaded,json,session.layoutJSON,session.width,profile);abort();
  if(!session.command(1)||(!real&&!session.command(3)))throw Error('initial runtime command failed');
  apply(session.step(0));scene.add(loaded.scene);
  const box=new T.Box3().setFromObject(loaded.scene,true);focus=box.getCenter(new T.Vector3());radius=Math.max(box.getSize(new T.Vector3()).length()*.5,.1);updateCamera();
  renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});renderer.setClearColor(0,0);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;
  canvas.addEventListener('webglcontextlost',onLost);canvas.addEventListener('webglcontextrestored',onRestored);
  container.append(canvas);doc.addEventListener('visibilitychange',schedule);win.addEventListener('pagehide',onHide);win.addEventListener('pageshow',onShow);
  signal?.addEventListener('abort',dispose,{once:true});
  resizeObserver=new win.ResizeObserver(resize);resizeObserver.observe(container);
  if(win.IntersectionObserver){intersectionObserver=new win.IntersectionObserver(entries=>{inViewport=!!entries.at(-1)?.isIntersecting;schedule();});intersectionObserver.observe(container);}
  resize();
  return Object.freeze({
   command(action,value=0){if(dead||failed)return false;const op=resolveFmc162Command(action,value,profile);if(op===null)return false;try{return session.command(op,value)===true;}catch(e){failed=true;reason=String(e);cancel();return false;}},
   setViewAngle(degrees){if(!Number.isFinite(degrees)||Math.abs(degrees)>180)throw RangeError('view angle must be in [-180,180]');if(dead)return;yaw=degrees;updateCamera();schedule();},
   setVisible(v){if(typeof v!=='boolean')throw TypeError('visibility must be boolean');if(dead)return;visible=v;schedule();},
   status(){return {profile,ready:!dead&&!failed&&!lost,visible,foreground:pageActive&&!doc.hidden,failed,renderedFrames:frames,contextLost:lost,disposed:dead,error:reason};},dispose
  });
 }catch(e){dispose();throw e;}
}
