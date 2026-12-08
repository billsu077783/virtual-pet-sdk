import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {inspectGlb} from './glb-intake';
import './asset-compare.css';
import {createFootRuntime,isIKAsset,isFiniteMotion,isTravel,isSequence,finiteMotionDuration,supportsTravel} from './foot-runtime';
import type {VerifiedIK} from './foot-runtime';
import {createMotionR2Runtime} from './motion-r2-runtime';
import {isR2Mode,durationR2,STYLES} from './motion-r2';
import {JUMPS,durationR3} from './motion-r3';
import type {R2Mode} from './motion-r2';
function isR2LabMode(m:string):m is R2Mode|typeof JUMPS[number]{return isR2Mode(m)||JUMPS.some(n=>n===m);}
import type {HandControls,Style} from './motion-r2';
import {FACE_KEYS,FACE_EXPRESSIONS,NOSE_KEYS,NOSE_EXPRESSIONS,neutralFace,sampleExpression} from '../../../packages/pet-core/src/face-control.ts';
import type {FaceKey,FaceExpression} from '../../../packages/pet-core/src/face-control.ts';
import {createFaceRuntime,isFaceAsset} from '../../../packages/pet-core/src/face-runtime.ts';
import {createBodyFaceLayer,createFaceTimeline} from '../../../packages/pet-core/src/body-face-layer.ts';
if(new URLSearchParams(location.search).get('probe')==='1'){
 document.title='M1-02 · 母版与减面候选对照';document.querySelector('h1')!.textContent='M1-02 · 母版 / 减面候选对照';
 for(const [id,title,label] of [['f1','Meshy 冻结母版','选择原始 Meshy GLB'],['f2','减面候选','选择候选 GLB']]){
  const panel=document.querySelector<HTMLElement>('[data-slot='+id+']')!;panel.querySelector('h2')!.textContent=title;
  const file=panel.querySelector<HTMLLabelElement>('.file')!;if(file.firstChild)file.firstChild.textContent=label+' ';
 }
}
const headMode=new URLSearchParams(location.search).get('headprobe')==='1';
const motionPanel=document.querySelector<HTMLElement>('#head-motion')!,clipSelect=document.querySelector<HTMLSelectElement>('#head-clip')!,playButton=document.querySelector<HTMLButtonElement>('#head-play')!,restButton=document.querySelector<HTMLButtonElement>('#head-rest')!,timeInput=document.querySelector<HTMLInputElement>('#head-time')!;
if(headMode){
 motionPanel.hidden=false;document.title='M1-02 · 角色蒙皮动态验收';document.querySelector('h1')!.textContent='M1-02 · 静态基准 / 角色运动实验';
 for(const [id,title,label] of [['f1','40K Clean v1','选择静态清理版 GLB'],['f2','角色运动候选','选择蒙皮实验 GLB']]){
  const panel=document.querySelector<HTMLElement>('[data-slot='+id+']')!;panel.querySelector('h2')!.textContent=title;
  const file=panel.querySelector<HTMLLabelElement>('.file')!;if(file.firstChild)file.firstChild.textContent=label+' ';
 }
 const last=document.querySelector('main > p:last-of-type');if(last)last.textContent='观察头颈、四肢和尾部；实时 IK 只用于已校验 V4.1/V4.2/V6.2/Motion R2 的运动诊断，未完成生产级全身 Rig。';
}
const ikMode=document.querySelector<HTMLSelectElement>('#ik-mode')!,ikStatus=document.querySelector<HTMLElement>('#ik-status')!;
let footRuntime:ReturnType<typeof createFootRuntime>|undefined;
let r2Runtime:ReturnType<typeof createMotionR2Runtime>|undefined;
const r2Style=document.querySelector<HTMLSelectElement>('#r2-style')!,r2HandBox=document.querySelector<HTMLElement>('#r2-hand-inputs')!,r2HandReset=document.querySelector<HTMLButtonElement>('#r2-hand-reset')!;
const handKeys=['swing','raise','elbow','wrist'] as const,handLabels={swing:'前后摆',raise:'抬手',elbow:'屈肘',wrist:'手腕'};
let handControls:[HandControls,HandControls]=[{swing:0,raise:0,elbow:0,wrist:0},{swing:0,raise:0,elbow:0,wrist:0}];const handInputs:HTMLInputElement[]=[];
for(let i=0;i<2;i++)for(const key of handKeys){const label=document.createElement('label'),input=document.createElement('input');input.type='range';input.min='-1';input.max='1';input.step='.01';input.value='0';input.disabled=true;input.id='r2-hand-'+i+'-'+key;label.htmlFor=input.id;label.append((i===0?'+X ':'−X ')+handLabels[key]+' ',input);r2HandBox.append(label);handInputs.push(input);input.addEventListener('input',()=>{handControls[i][key]=Number(input.value);if(r2Runtime&&runtimeActive())seekMotion(phase);});}
function resetHands(){handControls=[{swing:0,raise:0,elbow:0,wrist:0},{swing:0,raise:0,elbow:0,wrist:0}];for(const i of handInputs)i.value='0';}
function updateR2Panel(){const enabled=!!r2Runtime&&isR2LabMode(ikMode.value),handEnabled=enabled&&(isR2Mode(ikMode.value)||ikMode.value==='walk-jump'||ikMode.value==='run-jump');r2Style.disabled=!enabled;r2HandReset.disabled=!handEnabled;for(const input of handInputs)input.disabled=!handEnabled;}
let verifiedRuntime:VerifiedIK=false;
const faceEnable=document.querySelector<HTMLInputElement>('#face-enable')!,facePreset=document.querySelector<HTMLSelectElement>('#face-preset')!,faceNeutral=document.querySelector<HTMLButtonElement>('#face-neutral')!,faceStatus=document.querySelector<HTMLElement>('#face-status')!,faceInputBox=document.querySelector<HTMLElement>('#face-inputs')!;
let faceRuntime:ReturnType<typeof createFaceRuntime>|undefined,manualFace=neutralFace();
let bodyFaceLayer:ReturnType<typeof createBodyFaceLayer>|undefined;
const faceTimeline=createFaceTimeline(),facePlay=document.querySelector<HTMLButtonElement>('#face-play')!,faceTime=document.querySelector<HTMLInputElement>('#face-time')!;
function selectedExpression(){const n=facePreset.value as FaceExpression;return FACE_EXPRESSIONS.includes(n)?n:undefined;}
function independentFace(){return !!bodyFaceLayer&&runtimeActive()&&faceEnable.checked&&!!selectedExpression();}
function syncFaceClock(){const s=faceTimeline.getState();facePlay.disabled=faceTime.disabled=!independentFace();facePlay.textContent=s.playing?'暂停表情':'播放表情';faceTime.value=String(s.phase);}
const faceInputs=new Map<FaceKey,HTMLInputElement>();
const faceLabels:Record<FaceKey,string>={jaw:'张嘴',blinkPlus:'+X 眼睑',blinkMinus:'−X 眼睑',gazeX:'水平视线',gazeY:'垂直视线',earPlus:'+X 耳',earMinus:'−X 耳',mane:'鬃毛',tongue:'舌头',noseScrunch:'耸鼻',nostrilPlus:'+X 鼻翼',nostrilMinus:'−X 鼻翼'};
for(const key of FACE_KEYS){const label=document.createElement('label'),input=document.createElement('input');input.type='range';input.min=['gazeX','gazeY','earPlus','earMinus','mane'].includes(key)?'-1':'0';input.max='1';input.step='.01';input.value='0';input.disabled=true;input.id='face-'+key;label.htmlFor=input.id;label.append(faceLabels[key]+' ',input);faceInputBox.append(label);faceInputs.set(key,input);input.addEventListener('input',()=>{manualFace[key]=Number(input.value);if(faceRuntime&&faceEnable.checked&&facePreset.value==='manual')seekMotion(phase);});}
function updateFacePanel(){faceEnable.disabled=!faceRuntime;const enabled=!!faceRuntime&&faceEnable.checked;facePreset.disabled=!enabled;faceNeutral.disabled=!enabled;for(const [key,input] of faceInputs)input.disabled=!enabled||facePreset.value!=='manual'||(NOSE_KEYS.some(k=>k===key)&&!faceRuntime?.supportsNose);for(const option of facePreset.options)if(NOSE_EXPRESSIONS.some(k=>k===option.value))option.disabled=!faceRuntime?.supportsNose;syncFaceClock();}
function resetFaceInputs(){faceTimeline.select();manualFace=neutralFace();facePreset.value='manual';for(const input of faceInputs.values())input.value='0';}
function releaseFace(){if(bodyFaceLayer)bodyFaceLayer.reset();else faceRuntime?.reset();bodyFaceLayer=undefined;faceRuntime=undefined;faceEnable.checked=false;resetFaceInputs();updateFacePanel();faceStatus.textContent='需要导入已验证的 V6.0 / V6.1 / V6.2 / Motion R2 GLB。文件不上传。';}
function applyFace(t:number){if(!faceRuntime||!faceEnable.checked)return;const preset=selectedExpression();if(runtimeActive()&&bodyFaceLayer){const s=faceTimeline.sample();bodyFaceLayer.apply(preset?s.face:manualFace,preset?s.headPitch:0);}else faceRuntime.apply(preset?sampleExpression(preset,t):manualFace);}
function sequenceOptions(){for(const o of ikMode.options){if(o.dataset.r2==='1')o.disabled=!r2Runtime;else if(isSequence(o.value)||isTravel(o.value))o.disabled=!supportsTravel(verifiedRuntime);}updateR2Panel();}
function runtimeActive(){return !!r2Runtime&&isR2LabMode(ikMode.value)||!!footRuntime&&(ikMode.value==='shift'||ikMode.value==='step'||isFiniteMotion(ikMode.value));}
function bodyFinite(){return r2Runtime&&isR2LabMode(ikMode.value)?ikMode.value!=='shift'&&ikMode.value!=='step':isFiniteMotion(ikMode.value);}
function bodyDuration(){return r2Runtime&&isR2LabMode(ikMode.value)?(isR2Mode(ikMode.value)?durationR2(ikMode.value):durationR3(ikMode.value)):bodyFinite()?finiteMotionDuration(ikMode.value):2;}
const sync=document.querySelector<HTMLInputElement>('#sync')!;
const mode=document.querySelector<HTMLSelectElement>('#mode')!;
const bg=document.querySelector<HTMLSelectElement>('#background')!;
type Slot={el:HTMLElement,stage:HTMLElement,input:HTMLInputElement,status:HTMLElement,metrics:HTMLElement,scene:T.Scene,camera:T.PerspectiveCamera,renderer:T.WebGLRenderer,controls:OrbitControls,env:T.WebGLRenderTarget,observer:ResizeObserver,root?:T.Group,materials:Map<T.Mesh,T.Material|T.Material[]>,generation:number,yaw:number,span:number,closed:boolean};
const slots:Slot[]=[];
const clay=new T.MeshStandardMaterial({color:0xb9b9b9,roughness:.83});
const wire=new T.MeshBasicMaterial({color:0x516c69,wireframe:true});
let syncing=false,closed=false;
let motionRoot:T.Object3D|undefined,motionSlot:Slot|undefined,mixer:T.AnimationMixer|undefined,action:T.AnimationAction|undefined,clips:T.AnimationClip[]=[],raf=0,last=0,phase=0,bodyPlaying=false;
function syncPlayback(){playButton.textContent=bodyPlaying?'暂停':'播放';syncFaceClock();}
function stopMotion(){if(raf)cancelAnimationFrame(raf);raf=0;last=0;bodyPlaying=false;faceTimeline.pause();syncPlayback();}
function scheduleMotion(){if(!raf&&(bodyPlaying||faceTimeline.getState().playing)&&!document.hidden){last=0;raf=requestAnimationFrame(tickMotion);}}
function reconcilePlayback(){if(!bodyPlaying&&!faceTimeline.getState().playing){if(raf)cancelAnimationFrame(raf);raf=0;last=0;}else scheduleMotion();syncPlayback();}
function releaseMotion(){stopMotion();mixer?.stopAllAction();releaseFace();r2Runtime?.reset();r2Runtime=undefined;resetHands();r2Style.value='natural';footRuntime?.reset();footRuntime=undefined;verifiedRuntime=false;sequenceOptions();ikMode.value='clip';ikMode.disabled=true;ikStatus.textContent='实时 IK 仅对精确 V4.1/V4.2/V6.2/Motion R2 候选开放；原有 GLB 动画照常播放。';if(mixer&&motionRoot)mixer.uncacheRoot(motionRoot);mixer=undefined;action=undefined;motionRoot=undefined;motionSlot=undefined;clips=[];phase=0;clipSelect.replaceChildren();timeInput.value='0';for(const el of [clipSelect,playButton,restButton,timeInput])el.disabled=true;}
function seekMotion(t:number){if(!motionSlot)return;phase=T.MathUtils.clamp(t,0,1);
 if(r2Runtime&&isR2LabMode(ikMode.value)){const style=r2Style.value as Style,p=r2Runtime.apply(ikMode.value,phase,STYLES.includes(style)?style:'natural',handControls);ikStatus.textContent='Motion R2 | 支撑脚 '+p.support.filter(Boolean).length+' / 2 | '+(p.airborne?'腾空 | ':'')+'脚掌俯仰 '+p.footPitch.map(x=>T.MathUtils.radToDeg(x).toFixed(1)+'°').join(' / ')+' | 目标误差 '+Math.max(...p.solutions.map(s=>s.error)).toExponential(2)+' | 可达限制 '+p.solutions.filter(s=>s.clamped).length+' | 转向 '+T.MathUtils.radToDeg(p.yaw).toFixed(1)+'° | 位移 '+p.travel.toFixed(3);}
 else if(footRuntime&&(ikMode.value==='shift'||ikMode.value==='step'||isFiniteMotion(ikMode.value))){
  const p=footRuntime.apply(ikMode.value,phase);ikStatus.textContent='实时 IK | 支撑脚 '+p.support.filter(Boolean).length+' / 2 | 目标最大误差 '+Math.max(...p.solutions.map(s=>s.error)).toExponential(2)+' | 可达限制 '+p.solutions.filter(s=>s.clamped).length+('yaw' in p?' | 转向 '+T.MathUtils.radToDeg(p.yaw).toFixed(1)+'°':'')+('travel' in p?' | 行走距离 '+Number(p.travel).toFixed(3):'');
 }else{if(!mixer||!action)return;action.time=phase*action.getClip().duration;mixer.update(0);}
 applyFace(phase);timeInput.value=String(phase);render(motionSlot);}
function chooseMotion(){if(ikMode.selectedOptions[0]?.disabled||(isSequence(ikMode.value)||isTravel(ikMode.value))&&!supportsTravel(verifiedRuntime))ikMode.value='clip';stopMotion();mixer?.stopAllAction();if(bodyFaceLayer)bodyFaceLayer.reset();else faceRuntime?.reset();footRuntime?.reset();r2Runtime?.reset();faceTimeline.select(selectedExpression());action=undefined;clipSelect.disabled=runtimeActive()||!clips.length;updateR2Panel();updateFacePanel();if(runtimeActive()){seekMotion(0);return;}if(r2Runtime)ikStatus.textContent='已核对 Motion R2 SHA-256，可选择已保留步态、五种跳跃候选及原手部动作。';else if(footRuntime)ikStatus.textContent='已核对资产 SHA-256，可切换实时 IK；90° 序列及位移行走支持 V4.2 / V6.2。';const clip=clips[Number(clipSelect.value)];if(!mixer||!clip)return;action=mixer.clipAction(clip);action.reset().play();action.paused=true;seekMotion(0);}
function attachMotion(s:Slot,root:T.Object3D,animations:T.AnimationClip[],verifiedIK:VerifiedIK,verifiedFace:boolean){if(!headMode||s.el.dataset.slot!=='f2')return;releaseMotion();clips=animations.filter(c=>Number.isFinite(c.duration)&&c.duration>0);if(!clips.length)return;motionRoot=root;motionSlot=s;mixer=new T.AnimationMixer(root);root.traverse(o=>{if(o instanceof T.SkinnedMesh)o.frustumCulled=false;});clips.forEach((c,i)=>{const o=document.createElement('option');o.value=String(i);o.textContent=c.name||'Clip '+(i+1);clipSelect.append(o);});for(const el of [clipSelect,playButton,restButton,timeInput])el.disabled=false;if(verifiedIK){try{if(verifiedIK==='r2')r2Runtime=createMotionR2Runtime(root);else footRuntime=createFootRuntime(root);verifiedRuntime=verifiedIK;sequenceOptions();ikMode.disabled=false;}catch(e){ikStatus.textContent='IK 初始化失败：'+String(e);}}if(verifiedFace){try{faceRuntime=createFaceRuntime(root);faceStatus.textContent=faceRuntime.supportsNose?'已核对 V6.2 / Motion R2 SHA-256，十二项面部控制可用。':'已核对 V6.0 / V6.1 SHA-256，九项面部控制可用；鼻部功能仅 V6.2 / Motion R2。';}catch(e){faceStatus.textContent='面部控制初始化失败：'+String(e);}}if(verifiedRuntime==='v62'||verifiedRuntime==='r2'){try{if(!faceRuntime?.supportsNose)throw Error('需要完整 V6.2 面部绑定');bodyFaceLayer=createBodyFaceLayer(root,faceRuntime);}catch(e){footRuntime?.reset();footRuntime=undefined;r2Runtime?.reset();r2Runtime=undefined;verifiedRuntime=false;sequenceOptions();ikMode.disabled=true;ikStatus.textContent='全身与面部组合初始化失败：'+String(e);}}updateFacePanel();chooseMotion();}
function tickMotion(now:number){raf=0;if(closed||document.hidden||(!action&&!runtimeActive())||!motionSlot||motionSlot.renderer.getContext().isContextLost()){stopMotion();return;}const dt=last?Math.min((now-last)/1000,.1):0;last=now;
 if(bodyPlaying){const finite=runtimeActive()&&bodyFinite(),next=phase+dt/(runtimeActive()?bodyDuration():(action?.getClip().duration??2));phase=finite?Math.min(1,next):next%1;if(finite&&next>=1)bodyPlaying=false;}
 if(independentFace())faceTimeline.advance(dt);else faceTimeline.pause();
 seekMotion(phase);syncPlayback();if(bodyPlaying||faceTimeline.getState().playing)raf=requestAnimationFrame(tickMotion);else last=0;
}
clipSelect.addEventListener('change',chooseMotion);
ikMode.addEventListener('change',chooseMotion);
r2Style.addEventListener('change',()=>{if(r2Runtime&&runtimeActive())seekMotion(phase);});
r2HandReset.addEventListener('click',()=>{resetHands();if(r2Runtime&&runtimeActive())seekMotion(phase);});
faceEnable.addEventListener('change',()=>{if(!faceRuntime)return;if(runtimeActive()&&bodyFaceLayer){if(!faceEnable.checked){faceTimeline.pause();bodyFaceLayer.reset();}else faceTimeline.select(selectedExpression());updateFacePanel();seekMotion(phase);reconcilePlayback();return;}const p=phase,playing=bodyPlaying;chooseMotion();seekMotion(p);if(playing){bodyPlaying=true;reconcilePlayback();}});
facePreset.addEventListener('change',()=>{if(!faceRuntime||!faceEnable.checked)return;if(runtimeActive()&&bodyFaceLayer){faceTimeline.select(selectedExpression());updateFacePanel();seekMotion(phase);reconcilePlayback();return;}updateFacePanel();if(faceRuntime.supportsNose&&NOSE_EXPRESSIONS.some(n=>n===facePreset.value)){const i=clips.findIndex(c=>c.name==='Face '+facePreset.value);if(i>=0){const playing=bodyPlaying;clipSelect.value=String(i);chooseMotion();if(playing){bodyPlaying=true;reconcilePlayback();}return;}}seekMotion(phase);});
faceNeutral.addEventListener('click',()=>{resetFaceInputs();updateFacePanel();if(faceRuntime&&faceEnable.checked)seekMotion(phase);reconcilePlayback();});
facePlay.addEventListener('click',()=>{if(!independentFace()||document.hidden)return;if(faceTimeline.getState().playing)faceTimeline.pause();else faceTimeline.play();seekMotion(phase);reconcilePlayback();});
faceTime.addEventListener('input',()=>{if(!independentFace())return;faceTimeline.seek(Number(faceTime.value));seekMotion(phase);reconcilePlayback();});
playButton.addEventListener('click',()=>{if(bodyPlaying){bodyPlaying=false;reconcilePlayback();return;}if((!action&&!runtimeActive())||document.hidden)return;if(runtimeActive()&&bodyFinite()&&phase>=1)seekMotion(0);bodyPlaying=true;reconcilePlayback();});
restButton.addEventListener('click',()=>{bodyPlaying=false;seekMotion(0);reconcilePlayback();});
timeInput.addEventListener('input',()=>{bodyPlaying=false;seekMotion(Number(timeInput.value));reconcilePlayback();});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopMotion();});
window.addEventListener('pagehide',stopMotion);
function render(s:Slot){if(!s.closed&&!document.hidden&&!s.renderer.getContext().isContextLost())s.renderer.render(s.scene,s.camera)}
function renderAll(){for(const s of slots)render(s)}
function changed(s:Slot){if(sync.checked&&!syncing){syncing=true;try{for(const other of slots)if(other!==s){other.camera.position.copy(s.camera.position);other.controls.target.copy(s.controls.target);other.controls.update();}}finally{syncing=false;}}render(s);}
function dispose(root:T.Object3D){const gs=new Set<T.BufferGeometry>(),ms=new Set<T.Material>(),ts=new Set<T.Texture>();root.traverse(o=>{if(o instanceof T.Mesh){gs.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])ms.add(m);}});root.traverse(o=>{if(o instanceof T.SkinnedMesh)o.skeleton.dispose();});for(const m of ms){for(const v of Object.values(m))if(v instanceof T.Texture)ts.add(v);m.dispose();}for(const t of ts)t.dispose();for(const g of gs)g.dispose();}
function restore(s:Slot){for(const [m,mat] of s.materials)m.material=mat;}
function clear(s:Slot){if(s===motionSlot)releaseMotion();s.generation++;restore(s);s.materials.clear();if(s.root){s.scene.remove(s.root);dispose(s.root);s.root=undefined;}s.yaw=0;s.span=2;s.input.value='';s.metrics.textContent='';s.status.textContent='等待真实 GLB';render(s);}
function applyMode(s:Slot){for(const [m,mat] of s.materials)m.material=mode.value==='clay'?clay:mode.value==='wire'?wire:mat;render(s);}
function distance(){let r=2.5;for(const s of slots){const halfFov=T.MathUtils.degToRad(s.camera.fov/2),halfHorizontal=Math.atan(Math.tan(halfFov)*s.camera.aspect);r=Math.max(r,Math.hypot(s.span,2)*.65/Math.tan(Math.min(halfFov,halfHorizontal)));}return r;}
function preset(a:number){const r=distance();syncing=true;try{for(const s of slots){s.controls.target.set(0,0,0);s.controls.minDistance=.45;s.controls.maxDistance=Math.max(40,r*4);s.camera.position.set(Math.sin(a)*r,r*.09,Math.cos(a)*r);s.controls.update();}}finally{syncing=false;}renderAll();}
async function load(s:Slot,file:File){clear(s);const ticket=s.generation;s.status.textContent='解析真实 GLB…';let parsed:T.Object3D|undefined;try{const start=performance.now();if(file.size>100*1024*1024)throw Error('文件超过 100 MiB');const buf=await file.arrayBuffer();const info=inspectGlb(buf);const verifiedIK=headMode&&s.el.dataset.slot==='f2'&&await isIKAsset(buf);const verifiedFace=headMode&&s.el.dataset.slot==='f2'&&await isFaceAsset(buf);if(ticket!==s.generation||s.closed)return;const manager=new T.LoadingManager();manager.setURLModifier(url=>{if(!url.startsWith('blob:')&&!url.startsWith('data:'))throw Error('禁止外部资源 URL');return url;});const gltf=await new GLTFLoader(manager).parseAsync(buf,'');parsed=gltf.scene;if(ticket!==s.generation||s.closed){dispose(parsed);return;}
let triangles=0,vertices=0;const textures=new Set<T.Texture>();gltf.scene.traverse(o=>{if(o instanceof T.Mesh){const pos=o.geometry.getAttribute('position');triangles+=(o.geometry.index?.count??pos?.count??0)/3;vertices+=pos?.count??0;s.materials.set(o,o.material);for(const m of Array.isArray(o.material)?o.material:[o.material])for(const v of Object.values(m))if(v instanceof T.Texture)textures.add(v);}});
const bounds=new T.Box3().setFromObject(gltf.scene),size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());if(!Number.isFinite(size.y)||size.y<=0||!Number.isFinite(triangles)||triangles<1)throw Error('模型无有效高度或三角面');const root=new T.Group(),pivot=new T.Group();pivot.add(gltf.scene);pivot.position.copy(center).negate();root.add(pivot);root.scale.setScalar(2/size.y);s.span=Math.hypot(size.x,size.z)*2/size.y;s.root=root;s.scene.add(root);parsed=undefined;
const dimensions=[...textures].map(t=>{const image=t.image as {width?:number,height?:number}|undefined;return image?.width&&image?.height?image.width+' × '+image.height:'未知';});s.metrics.textContent=['文件 '+(file.size/1e6).toFixed(2)+' MB','三角面 '+Math.round(triangles).toLocaleString('en-US'),'顶点 '+vertices.toLocaleString('en-US'),'网格 / 材质 '+info.meshes+' / '+info.materials,'贴图 '+info.textures+'；'+dimensions.join(' / '),'骨骼 / 动画 '+info.skins+' / '+info.animations,'解析及准备 '+Math.round(performance.now()-start)+' ms（非运行性能）'].join('\n');s.status.textContent='真实 GLB 已加载（待人工验收）';applyMode(s);preset(.55);attachMotion(s,gltf.scene,gltf.animations,verifiedIK,verifiedFace);
}catch(e){if(parsed){s.materials.clear();dispose(parsed);}if(ticket===s.generation&&!s.closed)s.status.textContent='导入失败：'+String(e);}}
function init(el:HTMLElement){const stage=el.querySelector<HTMLElement>('.stage')!,input=el.querySelector<HTMLInputElement>('input[type=file]')!,status=el.querySelector<HTMLElement>('.status')!,metrics=el.querySelector<HTMLElement>('.metrics')!;let renderer:T.WebGLRenderer|undefined,env:T.WebGLRenderTarget|undefined,controls:OrbitControls|undefined;try{const scene=new T.Scene(),camera=new T.PerspectiveCamera(38,1,.01,1000);renderer=new T.WebGLRenderer({alpha:true,antialias:true});renderer.setPixelRatio(1);renderer.setClearColor(0xffffff,0);renderer.toneMapping=T.ACESFilmicToneMapping;renderer.outputColorSpace=T.SRGBColorSpace;stage.append(renderer.domElement);const pmrem=new T.PMREMGenerator(renderer),room=new RoomEnvironment();try{env=pmrem.fromScene(room,.04);}finally{room.dispose();pmrem.dispose();}scene.environment=env.texture;scene.add(new T.HemisphereLight(0xffffff,0xb8b5c6,1.2));const key=new T.DirectionalLight(0xffeee0,2.3);key.position.set(-3,5,4);scene.add(key);const fill=new T.DirectionalLight(0xc7e7ff,1.1);fill.position.set(3,2,-4);scene.add(fill);controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=false;controls.enablePan=false;camera.position.set(0,.3,4);controls.update();const observer=new ResizeObserver(()=>{if(s.closed)return;const w=stage.clientWidth,h=stage.clientHeight;if(w&&h){s.renderer.setSize(w,h,false);s.camera.aspect=w/h;s.camera.updateProjectionMatrix();render(s);}});const s:Slot={el,stage,input,status,metrics,scene,camera,renderer,controls,env,observer,materials:new Map(),generation:0,yaw:0,span:2,closed:false};slots.push(s);observer.observe(stage);controls.addEventListener('change',()=>changed(s));input.addEventListener('change',()=>{const file=input.files?.[0];if(file&&!s.closed)void load(s,file);});el.querySelectorAll<HTMLButtonElement>('[data-yaw]').forEach(b=>b.addEventListener('click',()=>{if(s.root){s.yaw=(s.yaw+Number(b.dataset.yaw))%360;s.root.rotation.y=T.MathUtils.degToRad(s.yaw);render(s);}}));el.querySelector('[data-clear]')?.addEventListener('click',()=>clear(s));renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();if(s===motionSlot)stopMotion();status.textContent='WebGL 上下文丢失，请尝试刷新或使用桌面浏览器';});renderer.domElement.addEventListener('webglcontextrestored',()=>{status.textContent=s.root?'真实 GLB 已加载（待人工验收）':'等待真实 GLB';render(s);});}catch(e){controls?.dispose();env?.dispose();renderer?.dispose();renderer?.domElement.remove();status.textContent='渲染初始化失败：'+String(e);input.disabled=true;}}
document.querySelectorAll<HTMLElement>('.panel').forEach(init);
document.querySelectorAll<HTMLButtonElement>('[data-angle]').forEach(b=>b.addEventListener('click',()=>preset(Number(b.dataset.angle))));
sync.addEventListener('change',()=>{if(sync.checked&&slots[0])changed(slots[0]);});
mode.addEventListener('change',()=>slots.forEach(applyMode));
bg.addEventListener('change',()=>{for(const s of slots)s.stage.dataset.bg=bg.value;renderAll();});
document.addEventListener('visibilitychange',renderAll);window.addEventListener('pageshow',renderAll);
window.addEventListener('pagehide',e=>{if(e.persisted||closed)return;closed=true;for(const s of slots){s.closed=true;clear(s);s.observer.disconnect();s.controls.dispose();s.env.dispose();s.renderer.dispose();s.renderer.domElement.remove();}clay.dispose();wire.dispose();document.removeEventListener('visibilitychange',renderAll);window.removeEventListener('pageshow',renderAll);});
