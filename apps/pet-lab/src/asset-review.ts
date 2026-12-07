import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {inspectGlb} from './glb-intake';
import './asset-review.css';
const stage=document.querySelector<HTMLElement>('#asset-stage')!;
const input=document.querySelector<HTMLInputElement>('#asset-file')!;
const status=document.querySelector<HTMLElement>('#asset-status')!;
const metrics=document.querySelector<HTMLElement>('#asset-metrics')!;
let renderer:T.WebGLRenderer|undefined, controls:OrbitControls|undefined, ro:ResizeObserver|undefined;
const scene=new T.Scene(),camera=new T.PerspectiveCamera(38,1,.01,100);
let target:T.Object3D|undefined, env:T.WebGLRenderTarget|undefined, generation=0, clay=false, radius=2, closed=false;
const originals=new Map<T.Mesh,T.Material|T.Material[]>();
const gray=new T.MeshStandardMaterial({color:0xb9b9b9,roughness:.83});
function render(){if(!closed&&!document.hidden)renderer?.render(scene,camera)}
function disposeModel(root:T.Object3D){
 const gs=new Set<T.BufferGeometry>(),ms=new Set<T.Material>(),ts=new Set<T.Texture>();
 root.traverse(o=>{if(o instanceof T.Mesh){gs.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])ms.add(m);}});
 for(const m of ms){for(const v of Object.values(m))if(v instanceof T.Texture)ts.add(v);if(m!==gray)m.dispose();}
 for(const t of ts)t.dispose();for(const g of gs)g.dispose();
}
function clear(){
 generation++;
 for(const [m,mat] of originals)m.material=mat;originals.clear();clay=false;
 if(target){scene.remove(target);disposeModel(target);target=undefined;}
 status.textContent='等待真实 GLB';metrics.textContent='';input.value='';render();
}
function angle(a:number){if(!controls)return;camera.position.set(Math.sin(a)*radius, radius*.12,Math.cos(a)*radius).add(controls.target);controls.update();render();}
try{
 renderer=new T.WebGLRenderer({alpha:true,antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.setClearColor(0xffffff,0);renderer.toneMapping=T.ACESFilmicToneMapping;renderer.outputColorSpace=T.SRGBColorSpace;stage.append(renderer.domElement);
 const pmrem=new T.PMREMGenerator(renderer),room=new RoomEnvironment();env=pmrem.fromScene(room,.04);room.dispose();pmrem.dispose();scene.environment=env.texture;
 scene.add(new T.HemisphereLight(0xffffff,0xb8b5c6,1.2));const key=new T.DirectionalLight(0xffeee0,2.3);key.position.set(-3,5,4);scene.add(key);
 const fill=new T.DirectionalLight(0xc7e7ff,1.1);fill.position.set(3,2,-4);scene.add(fill);
 controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=false;controls.addEventListener('change',render);camera.position.set(0,.3,3);controls.update();
 const resize=()=>{if(!renderer)return;const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();render();};ro=new ResizeObserver(resize);ro.observe(stage);resize();
}catch(e){status.textContent='渲染初始化失败：'+String(e);input.disabled=true;}
input.addEventListener('change',async()=>{
 const file=input.files?.[0];if(!file||closed||!renderer||!controls)return;
 clear();const ticket=generation;status.textContent='解析真实 GLB…';
 try{
 if(file.size>100*1024*1024)throw Error('文件超过 100 MiB');
 const buf=await file.arrayBuffer();const info=inspectGlb(buf);if(ticket!==generation||closed)return;
 const manager=new T.LoadingManager();manager.setURLModifier(url=>{if(!url.startsWith('blob:')&&!url.startsWith('data:'))throw Error('禁止外部资源 URL');return url;});
 const gltf=await new GLTFLoader(manager).parseAsync(buf,'');
 if(ticket!==generation||closed){disposeModel(gltf.scene);return;}
 let triangles=0;gltf.scene.traverse(o=>{if(o instanceof T.Mesh){triangles+=(o.geometry.index?.count??o.geometry.attributes.position?.count??0)/3;originals.set(o,o.material);}});
 const bounds=new T.Box3().setFromObject(gltf.scene),size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3()),span=Math.max(size.x,size.y,size.z);
 if(!Number.isFinite(span)||span<=0||triangles<1){originals.clear();disposeModel(gltf.scene);throw Error('模型无有效体积或三角面');}
 const wrapper=new T.Group();wrapper.add(gltf.scene);gltf.scene.position.sub(center);wrapper.scale.setScalar(2/span);target=wrapper;scene.add(wrapper);
 radius=1.55/Math.tan(Math.min(T.MathUtils.degToRad(camera.fov/2),Math.atan(Math.tan(T.MathUtils.degToRad(camera.fov/2))*camera.aspect)));controls.target.set(0,0,0);controls.minDistance=.5;controls.maxDistance=radius*4;angle(.55);
 metrics.textContent=JSON.stringify({...info,triangles:Math.round(triangles),sourceBounds:[size.x,size.y,size.z]},null,2);status.textContent='真实 GLB 已加载（待人工验收）';render();
 }catch(e){if(ticket===generation&&!closed)status.textContent='导入失败：'+String(e);}
});
document.querySelectorAll<HTMLButtonElement>('[data-angle]').forEach(b=>b.addEventListener('click',()=>angle(Number(b.dataset.angle))));
document.querySelector('#clear-asset')?.addEventListener('click',clear);
document.querySelector('#clay')?.addEventListener('click',()=>{clay=!clay;for(const [m,mat] of originals)m.material=clay?gray:mat;render();});
document.querySelector<HTMLSelectElement>('#background')?.addEventListener('change',e=>{stage.dataset.bg=(e.currentTarget as HTMLSelectElement).value;render();});
document.addEventListener('visibilitychange',render);
window.addEventListener('pagehide',e=>{if(e.persisted)return;clear();closed=true;ro?.disconnect();controls?.dispose();env?.dispose();gray.dispose();renderer?.dispose();renderer?.domElement.remove();document.removeEventListener('visibilitychange',render);});
window.addEventListener('pageshow',render);
