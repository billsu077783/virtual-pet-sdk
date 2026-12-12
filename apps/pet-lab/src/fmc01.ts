import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {CONTRACT,resolvePose,resetGroup,normalizeControls,INTEGRATED_ASSET,INTEGRATED_BODY_KEYS,INTEGRATED_TONGUE_KEYS,isChannelAvailable,sampleProbeSweep,PSD_KEYS} from '../../../packages/pet-core/src/fmc01-contract.mjs';
import type {ProbeValues,ProbeProfile} from '../../../packages/pet-core/src/fmc01-contract.mjs';
import {BILATERAL_ASSET,benchAsset} from './fmc01-gesture-bench.mjs';
import type {GestureSide} from './fmc01-gesture-bench.mjs';
import {createGesturePlayer} from './fmc01-gesture-player.mjs';
import {createR3Solver} from './motion-r3.ts';
import {BODY_JOINTS,BODY_MODES,BODY_STYLES,bodyGeometry,composeBody,bodyOwns} from './fmc01-body-layer.mjs';
import {createBodyPlayer} from './fmc01-body-player.mjs';
import {retargetGaitArms} from './fmc01-gait-arms.mjs';
import {sampleUnifiedScene,UNIFIED_SCENES} from './fmc01-unified.mjs';
import {SUPPORT_BONES,verifySupportBind} from './fmc01-support.mjs';
import {EXPRESSIONS,VISEMES,FACE_CONTROLS,composeExpression,createExpressionPlayer} from '../../../packages/pet-core/src/fmc01-expression.mjs';
import {FACE_V2_ASSET,FACE_V2_BODY_KEYS,FACE_V2_LID_KEY,isFaceV2Asset,composeFaceV2,createFaceV2Player} from '../../../packages/pet-core/src/fmc01-face-v2.mjs';
import {TAIL_ASSET,TAIL_CHANNELS,TAIL_MOTIONS,sampleTailSweep,sampleTailMotion,composeTailPose} from '../../../packages/pet-core/src/fmc01-tail.mjs';
const el=<E extends HTMLElement>(id:string)=>document.getElementById(id) as E;
const status=el<HTMLElement>('status'),stage=el<HTMLElement>('stage'),panel=el<HTMLElement>('panel'),file=el<HTMLInputElement>('asset');
let values:ProbeValues={},generation=0,profile:ProbeProfile='base',assetHash='';
let root:T.Group|undefined,renderer:T.WebGLRenderer|undefined,scene:T.Scene|undefined,camera:T.PerspectiveCamera|undefined;
let bindings:ReturnType<typeof bind>|undefined,center=new T.Vector3(),distance=4;
const inputs=new Map<string,{input:HTMLInputElement;out:HTMLOutputElement}>();
const resets:HTMLButtonElement[]=[];
const psdEnable=el<HTMLInputElement>('psd-enable'),psdValues=el<HTMLElement>('psd-values');
psdEnable.addEventListener('change',()=>{if(bindings)apply();});
const scanSelect=el<HTMLSelectElement>('scan-channel'),scanPlay=el<HTMLButtonElement>('scan-play'),scanReset=el<HTMLButtonElement>('scan-reset'),scanSlider=el<HTMLInputElement>('scan-phase');
let scanRaf=0,scanLast=0,scanPhase=0,scanSession:{id:string;start:number}|undefined;
function pauseScan(){if(scanRaf)cancelAnimationFrame(scanRaf);scanRaf=0;scanLast=0;scanPlay.textContent='播放扫描';}
function abandonScan(){pauseScan();scanSession=undefined;scanPhase=0;scanSlider.value='0';}
function beginScan(){if(!bindings)return false;clearTail();if(bodyActive()){clearBody();apply();sync();}if(gestureActive()){stopGesture();apply();sync();}const c=CONTRACT.controls.find(c=>c.id===scanSelect.value);if(!c||!isChannelAvailable(c,profile))return false;if(FACE_CONTROLS.includes(c.id)&&expressionPlayer().state().active)clearExpression();if(!scanSession)scanSession={id:c.id,start:values[c.id]??0};return true;}
function seekScan(t:number){if(!beginScan()||!scanSession)return;const c=CONTRACT.controls.find(c=>c.id===scanSession!.id)!;scanPhase=Math.max(0,Math.min(1,t));values=normalizeControls({...values,[c.id]:sampleProbeSweep(c,scanSession.start,scanPhase)},profile);scanSlider.value=String(scanPhase);apply();sync();}
function scanFrame(now:number){scanRaf=0;if(!bindings||document.hidden){pauseScan();return;}if(!scanLast)scanLast=now;const dt=Math.min(.1,(now-scanLast)/1000);scanLast=now;seekScan(scanPhase+dt/6);if(scanPhase<1){scanRaf=requestAnimationFrame(scanFrame);}else pauseScan();}
for(const c of CONTRACT.controls){const opt=document.createElement('option');opt.value=c.id;opt.textContent=c.group+' / '+c.label;scanSelect.append(opt);}
scanSelect.addEventListener('change',()=>{if(scanSession&&bindings){values=normalizeControls({...values,[scanSession.id]:scanSession.start},profile);apply();}abandonScan();sync();});
scanPlay.addEventListener('click',()=>{if(scanRaf){pauseScan();return;}if(scanPhase>=1)abandonScan();if(!beginScan())return;scanPlay.textContent='暂停扫描';scanRaf=requestAnimationFrame(scanFrame);});
scanSlider.addEventListener('input',()=>{pauseScan();seekScan(Number(scanSlider.value));});
scanReset.addEventListener('click',()=>{if(scanSession&&bindings){values=normalizeControls({...values,[scanSession.id]:scanSession.start},profile);apply();}abandonScan();sync();});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseScan();});
const gestureKind=el<HTMLSelectElement>('gesture-kind'),gestureSide=el<HTMLSelectElement>('gesture-side'),gestureAmplitude=el<HTMLSelectElement>('gesture-amplitude'),gesturePlay=el<HTMLButtonElement>('gesture-play'),gestureStop=el<HTMLButtonElement>('gesture-stop'),gesturePhaseInput=el<HTMLInputElement>('gesture-phase'),gestureFace=el<HTMLInputElement>('gesture-face'),gestureStatus=el<HTMLElement>('gesture-status');
const gesturePlayer=createGesturePlayer();
let gestureRaf=0,gestureLast:number|undefined;
const currentSide=()=>gestureSide.value as GestureSide;
const canGesture=()=>Boolean(bindings&&assetHash===BILATERAL_ASSET.sha256);
const isV2=()=>assetHash===FACE_V2_ASSET.sha256;
const canExpression=()=>Boolean(bindings&&(canGesture()||isV2()));
const config=()=>({side:currentSide(),kind:gestureKind.value as 'forward'|'raised'|'shoulder'|'shoulder-front'|'shoulder-side'|'shoulder-twist',amplitude:Number(gestureAmplitude.value),assetSha256:assetHash,faceOverlay:gestureFace.checked});
const gestureActive=()=>gesturePlayer.state().active;
function cancelGestureFrame(){if(gestureRaf)cancelAnimationFrame(gestureRaf);gestureRaf=0;gestureLast=undefined;}
function pauseGesture(){cancelGestureFrame();gesturePlayer.pause();sync();}
function stopGesture(){cancelGestureFrame();gesturePlayer.clear();gesturePhaseInput.value='0';}
function prepareGesture(){if(!canGesture())return false;if(scanSession)values=normalizeControls({...values,[scanSession.id]:scanSession.start},profile);abandonScan();return true;}
function drawGesture(){gesturePhaseInput.value=String(gesturePlayer.state().phase);apply();sync();}
function scheduleGesture(){if(!gestureRaf&&gesturePlayer.state().playing&&!document.hidden){gestureLast=undefined;gestureRaf=requestAnimationFrame(gestureFrame);}}
function gestureFrame(now:number){gestureRaf=0;if(!canGesture()||document.hidden){pauseGesture();return;}
 const dt=gestureLast===undefined?0:Math.min(.1,(now-gestureLast)/1000);gestureLast=now;
 gesturePlayer.advance(dt,values,gaitBase());drawGesture();
 if(gesturePlayer.state().playing)gestureRaf=requestAnimationFrame(gestureFrame);else gestureLast=undefined;
}
gesturePlay.addEventListener('click',()=>{if(gesturePlayer.state().playing){pauseGesture();return;}if(!prepareGesture())return;
 if(gestureActive()&&gesturePlayer.state().phase<1)gesturePlayer.resume();else gesturePlayer.start(config(),values,gaitBase());
 drawGesture();scheduleGesture();
});
gesturePhaseInput.addEventListener('input',()=>{if(!prepareGesture())return;cancelGestureFrame();gesturePlayer.seek(config(),Number(gesturePhaseInput.value));drawGesture();});
gestureStop.addEventListener('click',()=>{if(!canGesture())return;gesturePlayer.stop(values,gaitBase());drawGesture();scheduleGesture();});
for(const input of [gestureKind,gestureSide,gestureAmplitude,gestureFace])input.addEventListener('change',()=>{if(!canGesture())return;if(!gestureActive()){sync();return;}gesturePlayer.change(config(),values,gaitBase());drawGesture();scheduleGesture();});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseGesture();});
const bodyExpressive=el<HTMLInputElement>('body-expressive'),bodySwing=el<HTMLInputElement>('body-swing'),bodyLanding=el<HTMLInputElement>('body-landing'),bodyMode=el<HTMLSelectElement>('body-mode'),bodyStyle=el<HTMLSelectElement>('body-style'),bodyPlay=el<HTMLButtonElement>('body-play'),bodyStop=el<HTMLButtonElement>('body-stop'),bodySlider=el<HTMLInputElement>('body-phase'),bodyStatus=el<HTMLElement>('body-status');
type BodyMode=typeof BODY_MODES[number];type BodyStyle=typeof BODY_STYLES[number];
let bodyRaf=0,bodyLast:number|undefined;
for(const m of BODY_MODES){const option=document.createElement('option');option.value=m;option.textContent=({shift:'重心转移',step:'原地踏步',walk:'走路',run:'跑动','walk-run':'走转跑','turn-pos':'正向转身','turn-neg':'反向转身',jump:'原地跳','jump-forward':'前跳',hop:'连续跳','walk-jump':'走跳','run-jump':'跑跳'})[m];bodyMode.append(option);}
bodyMode.value='walk';
for(const m of BODY_STYLES){const option=document.createElement('option');option.value=m;option.textContent=({gentle:'轻柔',natural:'自然',lively:'活跃'})[m];bodyStyle.append(option);}
bodyStyle.value='natural';

const player=()=>bindings?.bodyPlayer;
const canBody=()=>Boolean(canGesture()&&player());
const bodyActive=()=>Boolean(player()?.state().active);
const bodyConfig=()=>({mode:bodyMode.value as BodyMode,style:bodyStyle.value as BodyStyle});
function cancelBodyFrame(){if(bodyRaf)cancelAnimationFrame(bodyRaf);bodyRaf=0;bodyLast=undefined;}
function pauseBody(){cancelBodyFrame();player()?.pause();sync();}
function clearBody(){cancelBodyFrame();player()?.clear();bodySlider.value='0';}
bodyExpressive.addEventListener('change',()=>{if(bodyActive()||gestureActive())return;if(bodyExpressive.checked){bodyLanding.checked=false;player()?.enableLanding(false);}apply();sync();});
bodySwing.addEventListener('change',()=>{apply();sync();});
bodyLanding.addEventListener('change',()=>{player()?.enableLanding(bodyLanding.checked&&!bodyExpressive.checked);sync();});
function prepareBody(){if(!canBody())return false;if(scanSession)values=normalizeControls({...values,[scanSession.id]:scanSession.start},profile);abandonScan();return true;}
function drawBody(){bodySlider.value=String(player()?.state().phase??0);apply();sync();}
function scheduleBody(){if(!bodyRaf&&player()?.state().playing&&!document.hidden){bodyLast=undefined;bodyRaf=requestAnimationFrame(bodyFrame);}}
function bodyFrame(now:number){bodyRaf=0;if(!canBody()||document.hidden){pauseBody();return;}const dt=bodyLast===undefined?0:Math.min(.1,(now-bodyLast)/1000);bodyLast=now;player()!.advance(dt);drawBody();if(player()!.state().playing)bodyRaf=requestAnimationFrame(bodyFrame);else bodyLast=undefined;}
bodyPlay.addEventListener('click',()=>{if(!prepareBody())return;const p=player()!,s=p.state();if(s.playing){pauseBody();return;}if(s.active&&s.phase<1)p.resume();else p.request(bodyConfig());drawBody();scheduleBody();});
bodySlider.addEventListener('input',()=>{if(!prepareBody())return;cancelBodyFrame();player()!.seek(bodyConfig(),Number(bodySlider.value));drawBody();});
bodyStop.addEventListener('click',()=>{if(!canBody())return;player()!.stop();drawBody();scheduleBody();});
el<HTMLButtonElement>('body-reset').addEventListener('click',()=>{clearBody();apply();sync();});
for(const input of [bodyMode,bodyStyle])input.addEventListener('change',()=>{if(!canBody()||!bodyActive())return;player()!.request(bodyConfig());drawBody();scheduleBody();});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseBody();});
const unifiedKind=el<HTMLSelectElement>('unified-kind'),unifiedSide=el<HTMLSelectElement>('unified-side'),unifiedIntensity=el<HTMLSelectElement>('unified-intensity'),unifiedPlay=el<HTMLButtonElement>('unified-play'),unifiedStop=el<HTMLButtonElement>('unified-stop'),unifiedSlider=el<HTMLInputElement>('unified-phase'),unifiedStatus=el<HTMLElement>('unified-status');
for(const [id,scene] of Object.entries(UNIFIED_SCENES)){const opt=document.createElement('option');opt.value=id;opt.textContent=scene.label;unifiedKind.append(opt);}
let unifiedActive=false,unifiedPhase=0,unifiedRaf=0,unifiedLast:number|undefined;
function pauseUnified(){if(unifiedRaf)cancelAnimationFrame(unifiedRaf);unifiedRaf=0;unifiedLast=undefined;}
function clearUnified(){pauseUnified();unifiedActive=false;unifiedPhase=0;unifiedSlider.value='0';}
function prepareUnified(){if(!canBody()||!bindings?.unifiedSolver)return false;if(!unifiedActive){if(scanSession)values=normalizeControls({...values,[scanSession.id]:scanSession.start},profile);abandonScan();stopGesture();clearBody();unifiedActive=true;}return true;}
function drawUnified(){unifiedSlider.value=String(unifiedPhase);apply();sync();}
function unifiedFrame(now:number){unifiedRaf=0;if(!unifiedActive||document.hidden){pauseUnified();sync();return;}const dt=unifiedLast===undefined?0:Math.min(.1,(now-unifiedLast)/1000);unifiedLast=now;unifiedPhase=Math.min(1,unifiedPhase+dt/UNIFIED_SCENES[unifiedKind.value].duration);if(unifiedPhase<1)unifiedRaf=requestAnimationFrame(unifiedFrame);else unifiedLast=undefined;drawUnified();}
unifiedPlay.addEventListener('click',()=>{if(!prepareUnified())return;if(unifiedRaf){pauseUnified();sync();return;}if(unifiedPhase===1)unifiedPhase=0;unifiedLast=undefined;unifiedRaf=requestAnimationFrame(unifiedFrame);drawUnified();});
unifiedSlider.addEventListener('input',()=>{if(!prepareUnified())return;pauseUnified();unifiedPhase=Number(unifiedSlider.value);drawUnified();});
unifiedStop.addEventListener('click',()=>{clearUnified();apply();sync();});
for(const input of [unifiedKind,unifiedSide,unifiedIntensity])input.addEventListener('change',()=>{if(unifiedActive){pauseUnified();unifiedPhase=0;drawUnified();}});
document.addEventListener('visibilitychange',()=>{if(document.hidden){pauseUnified();sync();}});
const expKind=el<HTMLSelectElement>('expression-kind'),expIntensity=el<HTMLInputElement>('expression-intensity'),expSide=el<HTMLSelectElement>('expression-side'),expViseme=el<HTMLSelectElement>('expression-viseme'),expSpeech=el<HTMLInputElement>('expression-speech'),expBlink=el<HTMLInputElement>('expression-blink'),expPlay=el<HTMLButtonElement>('expression-play'),expStop=el<HTMLButtonElement>('expression-stop'),expStatus=el<HTMLElement>('expression-status');
const expPlayer=createExpressionPlayer(),expV2Player=createFaceV2Player();const expressionPlayer=()=>isV2()?expV2Player:expPlayer;const expMouth=el<HTMLSelectElement>('expression-mouth'),expJawOverride=el<HTMLInputElement>('expression-jaw-override'),expJaw=el<HTMLInputElement>('expression-jaw');let expRaf=0,expLast:number|undefined;
for(const [id,d] of Object.entries(EXPRESSIONS)){const o=document.createElement('option');o.value=id;o.textContent=d.group+' / '+d.label;expKind.append(o);}
for(const id of Object.keys(VISEMES)){const o=document.createElement('option');o.value=id;o.textContent=id;expViseme.append(o);}
expKind.value='happy';
const expConfig=()=>({id:expKind.value,intensity:Number(expIntensity.value),side:expSide.value as 'posX'|'negX',viseme:expViseme.value,speech:Number(expSpeech.value),blink:Number(expBlink.value),mouth:expMouth.value as 'auto'|'neutral'|'line'|'frown'|'round'|'wide',jawDegrees:isV2()&&expJawOverride.checked?Number(expJaw.value):undefined});
function pauseExpression(){if(expRaf)cancelAnimationFrame(expRaf);expRaf=0;expLast=undefined;expressionPlayer().pause();}
function clearExpression(){pauseExpression();expPlayer.clear();expV2Player.clear();expMouth.value='auto';expJawOverride.checked=false;expJaw.value='0';}
function scheduleExpression(){if(!expRaf&&expressionPlayer().state().active&&!expressionPlayer().state().paused&&!document.hidden){expLast=undefined;expRaf=requestAnimationFrame(expressionFrame);}}
function expressionFrame(now:number){expRaf=0;if(!canExpression()||document.hidden){pauseExpression();sync();return;}const dt=expLast===undefined?0:Math.min(.1,(now-expLast)/1000);expLast=now;expressionPlayer().advance(dt);apply();if(expressionPlayer().state().active&&!expressionPlayer().state().paused)expRaf=requestAnimationFrame(expressionFrame);else{expLast=undefined;sync();}}
expPlay.addEventListener('click',()=>{if(!canExpression())return;const s=expressionPlayer().state();if(s.active&&!s.paused&&s.config){pauseExpression();sync();return;}if(s.active&&s.paused&&s.config)expressionPlayer().resume();else expressionPlayer().set(expConfig());apply();sync();scheduleExpression();});
expStop.addEventListener('click',()=>{if(!canExpression())return;expressionPlayer().stop();scheduleExpression();apply();sync();});
for(const c of [expKind,expIntensity,expSide,expViseme,expSpeech,expBlink,expMouth,expJawOverride,expJaw])c.addEventListener('change',()=>{if(!canExpression())return;if(!expressionPlayer().state().active){sync();return;}expressionPlayer().set(expConfig());apply();sync();scheduleExpression();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){pauseExpression();sync();}});

// Tail preview has an independent phase clock; no change to production motions.
const tailKind=el<HTMLSelectElement>('tail-kind'),tailChannel=el<HTMLSelectElement>('tail-channel'),tailSide=el<HTMLSelectElement>('tail-side'),tailStrength=el<HTMLInputElement>('tail-strength'),tailMode=el<HTMLSelectElement>('tail-mode'),tailPhaseInput=el<HTMLInputElement>('tail-phase'),tailPlay=el<HTMLButtonElement>('tail-play'),tailStop=el<HTMLButtonElement>('tail-stop'),tailStatus=el<HTMLElement>('tail-status');
for(const channel of TAIL_CHANNELS){const o=document.createElement('option');o.value=channel;o.textContent=channel;tailChannel.append(o);}
const tailLabels:Record<typeof TAIL_MOTIONS[number],string>={wag:'分段摆动',lift:'上下抬降','side-curl':'侧向卷曲','vertical-curl':'上下卷曲','s-curve':'S形弯曲','tip-flick':'尾尖独立摆动'};
for(const id of TAIL_MOTIONS){const o=document.createElement('option');o.value=id;o.textContent=tailLabels[id];tailKind.append(o);}
let tailActive=false,tailPhase=0,tailRaf=0,tailLast:number|undefined;
const canTail=()=>canGesture()&&assetHash===TAIL_ASSET.sha256&&BILATERAL_ASSET.bytes===TAIL_ASSET.bytes;
const tailAsset=()=>({sha256:assetHash,bytes:BILATERAL_ASSET.bytes});
function pauseTail(){if(tailRaf)cancelAnimationFrame(tailRaf);tailRaf=0;tailLast=undefined;}
function clearTail(){pauseTail();tailActive=false;tailPhase=0;tailPhaseInput.value='0';}
function prepareTail(){if(!canTail())return false;if(scanSession){values=normalizeControls({...values,[scanSession.id]:scanSession.start},profile);abandonScan();}tailActive=true;return true;}
function drawTail(){tailPhaseInput.value=String(tailPhase);apply();sync();}
function tailFrame(now:number){tailRaf=0;if(!canTail()||!tailActive||document.hidden){pauseTail();sync();return;}const dt=tailLast===undefined?0:Math.min(.1,(now-tailLast)/1000);tailLast=now;tailPhase=Math.min(1,tailPhase+dt/(tailKind.value==='sweep'?6:3));if(tailPhase<1)tailRaf=requestAnimationFrame(tailFrame);else tailLast=undefined;drawTail();}
function applyTail<P extends ReturnType<typeof resolvePose>>(base:P):P{
 if(!tailActive||!canTail())return base;
 const asset=tailAsset(),intensity=Number(tailStrength.value);
 if(tailKind.value==='sweep'){
  const sample=sampleTailSweep({asset,channel:tailChannel.value as typeof TAIL_CHANNELS[number],phase:tailPhase,amplitude:90*intensity});
  return composeTailPose(base,sample.rotations,{asset,mode:'replace'});
 }
 const sample=sampleTailMotion({asset,id:tailKind.value as typeof TAIL_MOTIONS[number],phase:tailPhase,intensity,side:tailSide.value as 'posX'|'negX'});
 return composeTailPose(base,sample.rotations,{asset,mode:tailMode.value as 'replace'|'offset'});
}
function syncTail(){
 const ready=canTail(),sweep=tailKind.value==='sweep';
 for(const c of [tailKind,tailStrength,tailPhaseInput,tailPlay,tailStop])c.disabled=!ready;
 tailChannel.disabled=!ready||!sweep;tailSide.disabled=!ready||sweep;tailMode.disabled=!ready||sweep;
 tailPlay.textContent=tailRaf?'暂停尾部':'播放尾部';
 tailStatus.textContent=!ready?'仅精确双侧融合诊断 GLB 可用':tailActive?'独立尾部时间轴；切换/停止为显式复位，探测角度非安全范围。':'默认关闭；可与身体及表情同播，未验证的组合仅作诊断。';
}
tailPlay.addEventListener('click',()=>{if(!prepareTail())return;if(tailRaf){pauseTail();sync();return;}if(tailPhase===1)tailPhase=0;tailLast=undefined;tailRaf=requestAnimationFrame(tailFrame);drawTail();});
tailPhaseInput.addEventListener('input',()=>{if(!prepareTail())return;pauseTail();tailPhase=Number(tailPhaseInput.value);drawTail();});
tailStop.addEventListener('click',()=>{clearTail();apply();sync();});
for(const c of [tailKind,tailChannel,tailSide,tailStrength,tailMode])c.addEventListener('change',()=>{if(tailActive){pauseTail();tailPhase=0;drawTail();}else sync();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){pauseTail();sync();}});

const requiredMorphs:Record<string,string[]>={dragon_mesh:['jawCorrectHalf','jawCorrectFull','noseScrunch','nostrilPlus','nostrilMinus'],'lid_overlay_+1':['blink25','blink50','blink75','blink100'],'lid_overlay_-1':['blink25','blink50','blink75','blink100']};
function bind(model:T.Object3D,profile:ProbeProfile,bodyEnabled=false,faceV2=false){
 const find=(name:string)=>{const o=model.getObjectByName(name);if(!o)throw Error('Missing node '+name);return o;};
 const bones=new Map<string,T.Bone>();
 for(const name of Object.keys(resolvePose().rotations)){const o=find(name);if(!(o instanceof T.Bone))throw Error('Not a bone: '+name);bones.set(name,o);}
 const tongue=find('tongue');if(tongue.parent!==find('jaw_probe'))throw Error('Tongue attachment mismatch');
 const morphs=new Map<string,{values:number[];indices:number[]}[]>();
 const expected=profile==='integrated'?{...requiredMorphs,dragon_mesh:faceV2?[...INTEGRATED_BODY_KEYS,...FACE_V2_BODY_KEYS]:INTEGRATED_BODY_KEYS,tongue:INTEGRATED_TONGUE_KEYS,...(faceV2?{'lid_overlay_+1':[...requiredMorphs['lid_overlay_+1'],FACE_V2_LID_KEY],'lid_overlay_-1':[...requiredMorphs['lid_overlay_-1'],FACE_V2_LID_KEY]}:{})}:requiredMorphs;
 for(const [name,keys] of Object.entries(expected)){const found:{values:number[];indices:number[]}[]=[];find(name).traverse(o=>{if(!(o instanceof T.Mesh)||!o.morphTargetInfluences||!o.morphTargetDictionary)return;const indices=keys.map(k=>o.morphTargetDictionary![k]);if(o.morphTargetInfluences.length!==keys.length||new Set(indices).size!==keys.length||indices.some(i=>!Number.isInteger(i)||i<0||i>=o.morphTargetInfluences!.length))throw Error('Morph dictionary mismatch '+name);found.push({values:o.morphTargetInfluences,indices});});if(found.length!==(name==='dragon_mesh'?7:name==='tongue'?1:2))throw Error('Unexpected primitive count '+name+': '+found.length);morphs.set(name,found);}
 const neck=find('neck_probe');if(!(neck instanceof T.Bone))throw Error('Missing neck bone');bones.set('neck_probe',neck);
 const pelvis=bones.get('pelvis_probe')!,pelvisRest=pelvis.position.clone();
 let bodyPlayer:ReturnType<typeof createBodyPlayer>|undefined,unifiedSolver:ReturnType<typeof createR3Solver>|undefined,unifiedGeometry:ReturnType<typeof bodyGeometry>|undefined;
 // The exact bilateral SHA gate is checked before binding and again before playback.
 if(bodyEnabled){
  verifySupportBind(Object.fromEntries(SUPPORT_BONES.map(n=>{const b=bones.get(n)!;return [n,{parent:b.parent?.name??'',translation:b.position.toArray(),rotation:b.quaternion.toArray(),scale:b.scale.toArray()}];})));
  const geometry=bodyGeometry(Object.fromEntries(BODY_JOINTS.map(n=>{const b=bones.get(n)!;return [n,{parent:b.parent?.name??'',translation:b.position.toArray(),rotation:b.quaternion.toArray(),scale:b.scale.toArray()}];})));
  const ordinary=createR3Solver(geometry.legs,geometry.pivot),expressive=createR3Solver(geometry.legs,geometry.pivot,true,true);
  unifiedSolver=expressive;unifiedGeometry=geometry;bodyPlayer=createBodyPlayer((mode,phase,style,hands)=>(bodyExpressive.checked?expressive:ordinary)(mode,phase,style,hands),geometry.pivot,geometry);
 }
 return {bones,tongue,tongueRest:tongue.position.clone(),morphs,pelvis,pelvisRest,bodyPlayer,unifiedSolver,unifiedGeometry};
}
function disposeModel(model:T.Object3D){const materials=new Set<T.Material>(),geometries=new Set<T.BufferGeometry>(),textures=new Set<T.Texture>(),skins=new Set<T.Skeleton>();model.traverse(o=>{if(o instanceof T.SkinnedMesh)skins.add(o.skeleton);if(o instanceof T.Mesh){geometries.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m);}});for(const m of materials){for(const v of Object.values(m))if(v instanceof T.Texture)textures.add(v);m.dispose();}for(const x of textures)x.dispose();for(const x of geometries)x.dispose();for(const x of skins)x.dispose();}
function clear(){clearTail();clearExpression();clearUnified();abandonScan();stopGesture();clearBody();bodyLanding.checked=false;bodySwing.checked=false;bodyExpressive.checked=false;assetHash='';gestureFace.checked=false;psdEnable.checked=false;psdValues.textContent='修形未启用';bindings=undefined;if(root){scene?.remove(root);disposeModel(root);root=undefined;}render();sync();}
function render(){if(!renderer||!scene||!camera)return;const a=Number(el<HTMLInputElement>('orbit').value)*Math.PI/180,d=distance/Number(el<HTMLInputElement>('zoom').value);camera.position.set(center.x+Math.sin(a)*d,center.y+d*.12,center.z+Math.cos(a)*d);camera.lookAt(center);renderer.render(scene,camera);}
function init(){if(renderer)return;renderer=new T.WebGLRenderer({antialias:true,alpha:false});renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;stage.append(renderer.domElement);scene=new T.Scene();scene.background=new T.Color(0xe7eeea);camera=new T.PerspectiveCamera(34,1,.01,100);scene.add(new T.HemisphereLight(0xfff7e9,0x8ba99d,2.2));const key=new T.DirectionalLight(0xfff2df,3);key.position.set(3,5,4);scene.add(key);const rim=new T.DirectionalLight(0xd9efff,1.5);rim.position.set(-3,3,-4);scene.add(rim);resize();}
function resize(){if(!renderer||!camera)return;const w=Math.max(1,stage.clientWidth),h=Math.max(1,stage.clientHeight);renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();render();}
const observer=new ResizeObserver(resize);observer.observe(stage);
function gaitBase(sample=player()?.sample()){if(!canBody()||!bodySwing.checked||player()?.state().config?.mode!=='run'||!sample)return {};return retargetGaitArms(sample.rotations,CONTRACT.idle,resolvePose(values,profile,{psd:false}).rotations);}
function apply(){if(!root||!bindings)return;const enabled=profile==='integrated'&&assetHash!==BILATERAL_ASSET.sha256&&!isV2()&&psdEnable.checked;const sample=bodyActive()&&canBody()?bindings.bodyPlayer!.sample():undefined;const gait=gaitBase(sample);const manual=resolvePose(values,profile,{psd:enabled});const base=gestureActive()?gesturePlayer.pose(values,gait):{...manual,rotations:{...manual.rotations,...gait}};const raw=unifiedActive&&bindings.unifiedSolver?sampleUnifiedScene({id:unifiedKind.value,phase:unifiedPhase,intensity:Number(unifiedIntensity.value),side:unifiedSide.value as 'posX'|'negX'|'both',assetSha256:assetHash},bindings.unifiedSolver,bindings.unifiedGeometry).pose:composeBody(base,sample);const tailed=applyTail(raw);const frame=expressionPlayer().frame(),v2Frame=expV2Player.frame(),p=isV2()?composeFaceV2(tailed,v2Frame.controls,v2Frame.geometry,v2Frame.weight):composeExpression(tailed,frame.controls,frame.weight);bindings.pelvis.position.copy(bindings.pelvisRest).add(new T.Vector3(...p.pelvisOffset));psdValues.textContent=enabled?PSD_KEYS.map(k=>k+': '+p.morphs.dragon_mesh[INTEGRATED_BODY_KEYS.indexOf(k)].toFixed(4)).join(' / '):'修形未启用';for(const [n,q] of Object.entries(p.rotations))bindings.bones.get(n)!.quaternion.set(...q);for(const [n,w] of Object.entries(p.morphs))for(const m of bindings.morphs.get(n)!)m.indices.forEach((idx,i)=>m.values[idx]=w[i]);bindings.tongue.position.copy(bindings.tongueRest).add(new T.Vector3(...p.tongue));root.position.set(...p.translation);root.rotation.set(0,p.rootYaw,0);root.updateMatrixWorld(true);render();}
function sync(){syncTail();for(const c of CONTRACT.controls){const item=inputs.get(c.id)!;item.input.disabled=(tailActive&&c.group==='尾巴')||(expressionPlayer().state().active&&FACE_CONTROLS.includes(c.id))||unifiedActive||!bindings||!isChannelAvailable(c,profile)||(gestureActive()&&gesturePlayer.owns(c.id))||(bodyActive()&&bodyOwns(c.id));item.input.title=isChannelAvailable(c,profile)?'诊断范围，未验收':'当前资产未导出';item.input.value=String(values[c.id]??0);item.out.value=String(values[c.id]??0)+(c.unit==='deg'?'°':'');}for(const b of resets)b.disabled=unifiedActive||!bindings;el<HTMLButtonElement>('reset').disabled=!bindings;for(const opt of scanSelect.options){const c=CONTRACT.controls.find(c=>c.id===opt.value)!;opt.disabled=!isChannelAvailable(c,profile);}if(scanSelect.selectedOptions[0]?.disabled)scanSelect.value=CONTRACT.controls.find(c=>isChannelAvailable(c,profile))!.id;scanSelect.disabled=scanPlay.disabled=scanReset.disabled=scanSlider.disabled=!bindings;psdEnable.disabled=!bindings||profile!=='integrated'||assetHash===BILATERAL_ASSET.sha256||isV2();const available=canGesture();const es=expressionPlayer().state();for(const c of [expKind,expIntensity,expSide,expViseme,expSpeech,expBlink,expPlay,expStop])c.disabled=!canExpression();expMouth.disabled=expJawOverride.disabled=!canExpression()||!isV2();expJaw.disabled=!canExpression()||!isV2()||!expJawOverride.checked;expPlay.textContent=es.active&&!es.paused&&es.config?'暂停表情':'播放表情';expStatus.textContent=es.active?'表情独立层；仅覆盖面部，头颈/全身/掌爪/呼吸继续独立。':isV2()?'V2几何候选：月牙眼、鼓腮、眉形及独立嘴型；仅面部诊断。':'40种表情候选，非最终视觉验收。';const bodyAvailable=canBody();bodyLanding.disabled=!bodyAvailable||bodyExpressive.checked;bodyExpressive.disabled=!bodyAvailable||bodyActive()||gestureActive();bodySwing.disabled=!bodyAvailable||bodyActive()||gestureActive();bodyMode.disabled=bodyStyle.disabled=bodyPlay.disabled=bodyStop.disabled=bodySlider.disabled=el<HTMLButtonElement>('body-reset').disabled=!bodyAvailable;const bs=player()?.state();bodyPlay.textContent=bs?.playing?'暂停全身运动':'播放全身运动';bodyStatus.textContent=!bodyAvailable?'仅双肩候选支持全身运动':bs?.blocked!==null&&bs?.blocked!==undefined?'衔接门禁拒绝；保持当前段末姿态':bs?.landingActive?'跑动两步收步诊断中':bs?.landed?'两步收步完成；保持站姿及当前位置':bs?.braking?'正在减速至双足平放位置':bs?.heldEarly?'已提前停止并保持双足姿态；播放继续原步态，或立即复位':bs?.stopping?'停止请求：无更早合适落脚点，完成当前段后保持位置':bs?.queued?'已排队 '+bs.queued.mode+' / '+bs.queued.style+'，等待当前段末双足支撑':bs?.active?'当前 '+bs.config?.mode+' / '+bs.config?.style+'；末帧保留位置，显式复位才清除。':'全身运动就绪；足底及组合视觉尚未验收。';gestureKind.disabled=gestureSide.disabled=gesturePlay.disabled=gestureStop.disabled=gesturePhaseInput.disabled=gestureFace.disabled=!available;gestureAmplitude.disabled=!available||gestureKind.value!=='forward';const gs=gesturePlayer.state();gesturePlay.textContent=gs.playing?'暂停动作':'播放动作';gestureStatus.textContent=!available?'仅双肩权重整改候选支持动作时间轴':gs.releasing?'正在平滑恢复手动姿态':gs.transitioning?'正在过渡；暂时锁定受影响的手臂和掌爪':gs.active?'动作覆盖当前侧肩肘腕及掌爪；其他控制保留。':'已就绪 · 选择前伸掌爪、屈肘高位挥手或独立肩部动作；诊断幅度非安全限位。';unifiedKind.disabled=unifiedSide.disabled=unifiedIntensity.disabled=unifiedPlay.disabled=unifiedStop.disabled=unifiedSlider.disabled=!canBody();unifiedPlay.textContent=unifiedRaf?'暂停统一场景':'播放统一场景';unifiedStatus.textContent=unifiedActive?'场景独占诊断时间轴；停止恢复手动值，换场景显式复位。':'25类诊断场景；非最终安全验收。';if(unifiedActive){for(const c of [scanSelect,scanPlay,scanReset,scanSlider,gestureKind,gestureSide,gestureAmplitude,gesturePlay,gestureStop,gesturePhaseInput,gestureFace,bodyMode,bodyStyle,bodyPlay,bodyStop,bodySlider,bodySwing,bodyExpressive,bodyLanding,el<HTMLButtonElement>('body-reset')])c.disabled=true;}}
const groups=[...new Set(CONTRACT.controls.map(c=>c.group))];
for(const group of groups){const detail=document.createElement('details');const summary=document.createElement('summary');summary.textContent=group+' ('+CONTRACT.controls.filter(c=>c.group===group).length+')';detail.append(summary);const reset=document.createElement('button');reset.textContent='本组复位';reset.disabled=true;reset.addEventListener('click',()=>{if(group==='尾巴')clearTail();abandonScan();if(gestureActive()&&CONTRACT.controls.some(c=>c.group===group&&gesturePlayer.owns(c.id)))stopGesture();if(bodyActive()&&CONTRACT.controls.some(c=>c.group===group&&bodyOwns(c.id)))clearBody();values=resetGroup(values,group,profile);apply();sync();});resets.push(reset);detail.append(reset);for(const c of CONTRACT.controls.filter(c=>c.group===group)){const label=document.createElement('label');label.className='control';const span=document.createElement('span');span.textContent=c.label+(c.available?'':'（新增候选）');const input=document.createElement('input');input.type='range';input.min=String(c.probeRange[0]);input.max=String(c.probeRange[1]);input.step=c.unit==='deg'?'1':'.01';input.disabled=true;input.value='0';input.setAttribute('aria-label',c.label);input.dataset.channel=c.id;const out=document.createElement('output');out.value='0';inputs.set(c.id,{input,out});input.addEventListener('input',()=>{if(!bindings||(tailActive&&c.group==='尾巴')||!isChannelAvailable(c,profile)||(gestureActive()&&gesturePlayer.owns(c.id))||(bodyActive()&&bodyOwns(c.id)))return;abandonScan();values=normalizeControls({...values,[c.id]:Number(input.value)},profile);apply();sync();});label.append(span,out,input);detail.append(label);}panel.append(detail);}
file.addEventListener('change',async()=>{const token=++generation;clear();values={};const f=file.files?.[0];if(!f)return;status.textContent='校验本地文件…';let loaded:T.Object3D|undefined;try{if(f.size!==CONTRACT.asset.bytes&&f.size!==INTEGRATED_ASSET.bytes&&f.size!==FACE_V2_ASSET.bytes)throw Error('文件大小不匹配');if(!crypto.subtle)throw Error('需要安全上下文（HTTPS/localhost）');const buffer=await f.arrayBuffer(),hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buffer)),n=>n.toString(16).padStart(2,'0')).join('');const faceV2=isFaceV2Asset(f.size,hash),detected=faceV2?{profile:'integrated' as const,gesture:false,asset:FACE_V2_ASSET}:benchAsset(f.size,hash);if(!detected)throw Error('SHA-256 不匹配，禁止绑定');if(token!==generation)return;status.textContent='加载真实 GLB…';const gltf=await new GLTFLoader().parseAsync(buffer,'');loaded=gltf.scene;if(token!==generation){disposeModel(loaded);return;}if(gltf.animations.length!==100||gltf.animations[82]?.name!==CONTRACT.asset.idleClipName)throw Error('动画索引不匹配');const b=bind(loaded,detected.profile,detected.gesture,faceV2);init();profile=detected.profile;assetHash=hash;root=new T.Group();root.add(loaded);loaded=undefined;scene!.add(root);bindings=b;apply();const box=new T.Box3().setFromObject(root,true);box.getCenter(center);distance=Math.max(1,box.getSize(new T.Vector3()).length()*1.65);render();sync();status.textContent=faceV2?'已绑定V2私有面部几何诊断候选；全身自动动作门禁保持原SHA。':detected.gesture?'已绑定双肩权重整改候选 · 92 项诊断控制及动作时间轴；PSD 未验证，禁用。':profile==='integrated'?'已绑定新增 Morph 诊断 GLB · 92 项控制候选。可选 PSD 诊断驱动；法线及动态视觉仍未验收。':'已绑定原融合 GLB · 78 项可操作 / 14 项未导出。范围未经安全验收；不播放历史动画。';}catch(e){if(loaded)disposeModel(loaded);if(token===generation){clear();status.textContent='拒绝加载：'+(e instanceof Error?e.message:String(e));}}});
el<HTMLButtonElement>('reset').addEventListener('click',()=>{clearTail();clearExpression();clearUnified();abandonScan();stopGesture();clearBody();values={};apply();sync();});
for(const [id,a] of [['front',0],['side',90],['back',180]] as const)el<HTMLButtonElement>(id).addEventListener('click',()=>{el<HTMLInputElement>('orbit').value=String(a);render();});
for(const id of ['orbit','zoom'])el<HTMLInputElement>(id).addEventListener('input',render);
el<HTMLButtonElement>('export').addEventListener('click',()=>{const url=URL.createObjectURL(new Blob([JSON.stringify({...CONTRACT,activeProfile:profile,psdDiagnosticEnabled:profile==='integrated'&&assetHash!==BILATERAL_ASSET.sha256&&psdEnable.checked,assetVerified:Boolean(bindings),gestureDiagnosticEnabled:canGesture(),asset:isV2()?FACE_V2_ASSET:assetHash===BILATERAL_ASSET.sha256?BILATERAL_ASSET:profile==='integrated'?INTEGRATED_ASSET:CONTRACT.asset,controls:CONTRACT.controls.map(c=>({...c,available:isChannelAvailable(c,profile)})),morphTargetNames:profile==='integrated'?{dragon_mesh:INTEGRATED_BODY_KEYS,tongue:INTEGRATED_TONGUE_KEYS}:undefined},null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='fmc01-diagnostic-contract.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
window.addEventListener('pagehide',e=>{pauseTail();pauseExpression();pauseUnified();pauseScan();pauseGesture();pauseBody();if(e.persisted)return;generation++;observer.disconnect();clear();renderer?.dispose();});
sync();
