import * as T from "three";
import {OrbitControls} from "three/addons/controls/OrbitControls.js";
import {createFmcThreePlayer} from "@virtual-pet/core/fmc-three-experimental";
import {EXPRESSIONS,createFmcBehavior,createFmcFramePolicy,createFmcFrameLoop} from "@virtual-pet/core/fmc-experimental";
import {hitFmcPet,createDragProjection} from "./fmc150-hit.mjs";
import {bindFmcPointer} from "./fmc150-pointer.mjs";
const el=id=>document.getElementById(id),status=el("status"),stage=el("stage");
let player=null,behavior=null,pointer,renderer,controls,observer,intersection,generation=0,dead=false,lost=false,stageVisible=true,pageActive=true,orbiting=false,activityUntil=0;
const policy=createFmcFramePolicy();
const scene=new T.Scene(),camera=new T.PerspectiveCamera(34,1,.01,100);
const placement=new T.Group(),raycaster=new T.Raycaster();scene.add(placement);
scene.add(new T.HemisphereLight(0xfff8e9,0x799b94,2.1));
for(const [color,intensity,pos] of [[0xfff3df,3,[-3,5,4]],[0xd3efff,1.5,[3,3,-4]]]){
 const l=new T.DirectionalLight(color,intensity);l.position.set(...pos);scene.add(l);
}
const message=e=>{status.textContent=e instanceof Error?e.message:String(e);};
const guard=fn=>()=>{if(!player)return;try{fn();policy.invalidate();schedule();}catch(e){message(e);}};
const manualGuard=fn=>guard(()=>{if(behavior){message("行为模式下请使用行为事件，或重置返回手动模式");return;}fn();});
const setOptions=(select,items)=>{select.replaceChildren(...items.map(x=>{const o=document.createElement("option");o.value=x;o.textContent=x;return o;}));};
setOptions(el("emotion"),EXPRESSIONS);
function canRun(){return !dead&&!lost&&pageActive&&stageVisible&&!document.hidden&&!!renderer;}
function clearInputBaseline(){if(player&&!player.getClock().paused){player.pause();player.resume();}}
function resize(){if(!renderer||lost||dead)return;pointer?.cancel();const w=stage.clientWidth,h=stage.clientHeight;if(w&&h){renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();policy.invalidate();schedule();}}
function frame(now){
 const b=behavior?.getState(),m=player?.getMotionState(),clock=player?.getClock();
 const elastic=player?.getContactElasticState(),telemetry=el("hostVelocityEnabled").checked;
 const decision=policy.sample(now,{visible:canRun(),ready:!!player,paused:clock?.paused??false,interactive:!!pointer?.active||orbiting||now<activityUntil,manual:!!player&&!behavior,telemetry,elastic:elastic?.active??false,behavior:b,motion:m});
 if(!decision.render)return;
 if(decision.rebased)clearInputBaseline();
 if(player){
  const input=telemetry&&!clock.paused?{lateralVelocity:Number(el("hostVelocity").value)}:undefined;
  const f=(behavior??player).advance(decision.dt,input),motion=player.getMotionState(),state=behavior?.getState(),response=player.getContactElasticState();
  el("behaviorState").textContent=state?`行为 ${state.mode} · ${state.source}${state.pending?" → "+state.pending:""}${state.exiting?" · 等待安全退出":""}`:"手动模式";
  el("telemetry").textContent=`时间 ${f.time.toFixed(2)}s · ${f.expression.emotion} · ${f.expression.suppressed.join(" / ")||"自由叠加"} · ${motion.posture??motion.name}${motion.phase?" / "+motion.phase:""}${motion.queuedPosture?" → "+motion.queuedPosture:""}${response.active?" · 弹性 "+response.reason:""}`;
 }
 el("framePolicy").textContent=`运行档位 ${decision.mode} · 目标上限 ${decision.targetFps} FPS`;
 controls.update();renderer.render(scene,camera);
}
const loop=createFmcFrameLoop({requestFrame:fn=>requestAnimationFrame(fn),cancelFrame:id=>cancelAnimationFrame(id),canRun,step:frame,onError(e){pointer?.cancel();message(e);player?.pause();policy.reset();}});
function stop(){loop.stop();pointer?.cancel();policy.reset();orbiting=false;activityUntil=0;if(!dead)clearInputBaseline();el("framePolicy").textContent="不可见 / 挂起 · 0 FPS";}
function schedule(){loop.start();}
function fit(object){
 object.updateMatrixWorld(true);const box=new T.Box3().setFromObject(object,true),center=box.getCenter(new T.Vector3()),size=box.getSize(new T.Vector3());
 const radius=Math.max(size.length(),.1),dist=radius*1.8;
 camera.position.copy(center).add(new T.Vector3(0,radius*.18,dist));
 camera.near=Math.max(.001,radius*.002);camera.far=radius*100;camera.updateProjectionMatrix();
 controls.target.copy(center);controls.update();
}
function applyMotion(){
 const ownership=el("preserve").checked?{face:true,head:true,gaze:true,ear:true,breath:true}:{};
 player.play(el("clip").value,{speed:Number(el("speed").value),transition:Number(el("transition").value),loop:el("loop").checked,ownership,contact:el("contact").checked});
}
try{
 renderer=new T.WebGLRenderer({alpha:false,antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.setClearColor(0xdfe8e4);
 renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;
 stage.append(renderer.domElement);camera.position.set(0,1,4);controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;
 const activity=()=>{activityUntil=performance.now()+250;schedule();};
 controls.addEventListener('start',()=>{orbiting=true;activity();});controls.addEventListener('end',()=>{orbiting=false;activity();});controls.addEventListener('change',activity);
 pointer=bindFmcPointer({canvas:renderer.domElement,controls,getContext:()=>player&&behavior&&canRun()?{behavior,mode:el("pointerMode").value,root:player.scene}:null,
 hit(c,e){const r=renderer.domElement.getBoundingClientRect();if(!r.width||!r.height)return false;return hitFmcPet(c.root,camera,raycaster,{x:2*(e.clientX-r.left)/r.width-1,y:1-2*(e.clientY-r.top)/r.height});},
 prepareDrag(c){const r=renderer.domElement.getBoundingClientRect(),start=placement.position.clone(),center=new T.Box3().setFromObject(c.root,true).getCenter(new T.Vector3()),project=createDragProjection(camera,center,start,r.width,r.height);return {apply(dx,dy){placement.position.copy(project(dx,dy));placement.updateMatrixWorld(true);},rollback(){placement.position.copy(start);placement.updateMatrixWorld(true);}};},onMessage:message});
 observer=new ResizeObserver(resize);observer.observe(stage);
 if(typeof IntersectionObserver==='function'){intersection=new IntersectionObserver(entries=>{const entry=entries.at(-1);if(!entry)return;stageVisible=entry.isIntersecting&&entry.intersectionRatio>0;if(stageVisible)schedule();else stop();});intersection.observe(stage);}
 resize();schedule();
 renderer.domElement.addEventListener("webglcontextlost",e=>{e.preventDefault();lost=true;stop();message("WebGL 上下文丢失，已暂停；恢复后可继续。");});
 renderer.domElement.addEventListener("webglcontextrestored",()=>{lost=false;resize();schedule();});
}catch(e){message(e);}
el("file").addEventListener("change",async()=>{
 const file=el("file").files?.[0];if(!file||!renderer||dead)return;
 pointer?.cancel();const token=++generation,assetProfile=el("assetProfile").value;message("正在校验并加载模型…");
 let candidate=null;
 try{
  candidate=await createFmcThreePlayer(await file.arrayBuffer(),{assetProfile});
  if(dead||token!==generation){candidate.dispose();return;}
  pointer?.cancel();player?.dispose();placement.clear();placement.position.set(0,0,0);behavior=null;player=candidate;candidate=null;placement.add(player.scene);policy.reset();
  setOptions(el("clip"),player.clips.map(c=>c.name));el("clip").value="FMC119_Idle_D";el("contact").checked=false;el("preserve").checked=true;
  fit(player.scene);message(`精确资产 ${assetProfile} 已加载 · ${player.clips.length} 段动作`);schedule();
 }catch(e){candidate?.dispose();if(token===generation)message(e);}
});
el("clip").addEventListener("change",()=>{el("contact").checked=true;});
el("play").addEventListener("click",manualGuard(applyMotion));
el("enableBehavior").addEventListener("click",guard(()=>{if(behavior)return;pointer?.cancel();player.reset();policy.reset();behavior=createFmcBehavior(player,{autonomous:el("autonomous").checked});schedule();}));
el("disableBehavior").addEventListener("click",guard(()=>{if(!behavior)return;pointer?.cancel();behavior=null;player.reset();policy.reset();schedule();}));
el("autonomous").addEventListener("change",guard(()=>{pointer?.cancel();behavior?.setAutonomous(el("autonomous").checked);}));
el("pointerMode").addEventListener("change",()=>pointer?.cancel());
for(const [id,event] of [["behaviorTap",{type:"tap"}],["behaviorPet",{type:"pet"}],["behaviorNudge",{type:"nudge",strength:.6}],["behaviorRest",{type:"rest"}],["behaviorSleep",{type:"sleep"}],["behaviorWake",{type:"wake"}],["behaviorStop",{type:"stop"}]])el(id).addEventListener("click",guard(()=>{if(!behavior){message("请先进入行为模式");return;}pointer?.cancel();if(!behavior.dispatch(event))message("已有更高优先级的待执行行为");}));
const postureOptions=()=>({holdCycles:el("indefiniteHold").checked?null:Number(el("holdCycles").value),speed:Number(el("speed").value)});
el("playPosture").addEventListener("click",manualGuard(()=>player.playPosture(el("posture").value,postureOptions())));
el("exitPosture").addEventListener("click",manualGuard(()=>player.exitPosture()));
el("switchPosture").addEventListener("click",manualGuard(()=>player.switchPosture(el("posture").value,postureOptions())));
el("express").addEventListener("click",manualGuard(()=>{if(!player.setEmotion(el("emotion").value,Number(el("strength").value)))message("哈欠期间暂不切换情绪");}));
el("yawn").addEventListener("click",manualGuard(()=>{if(!player.requestYawn())message("当前情绪或过渡不允许哈欠");}));
for(const [id,strength] of [["tailLeft",-1],["tailRight",1]])el(id).addEventListener("click",manualGuard(()=>{if(!player.requestTailImpulse(strength))message("当前动作、接触、暂停或未结束的响应不允许触发尾巴惯性");}));
el("contactElastic").addEventListener("click",manualGuard(()=>{if(!player.requestContactElastic())message("仅稳定卧姿保持、无待切换、未暂停且无活动响应时允许弹性测试");}));
el("pause").addEventListener("click",guard(()=>{pointer?.cancel();(behavior??player).pause();}));
el("resume").addEventListener("click",guard(()=>{(behavior??player).resume();schedule();}));
el("reset").addEventListener("click",guard(()=>{pointer?.cancel();placement.position.set(0,0,0);placement.updateMatrixWorld(true);(behavior??player).reset();policy.reset();el("clip").value="FMC119_Idle_D";el("preserve").checked=true;el("contact").checked=false;el("speed").value="1";el("transition").value="0";el("loop").checked=true;el("emotion").value="neutral";el("strength").value="1";schedule();}));
document.addEventListener("visibilitychange",()=>document.hidden?stop():schedule());
window.addEventListener("pagehide",e=>{pageActive=false;stop();if(e.persisted)return;dead=true;generation++;loop.dispose();policy.dispose();intersection?.disconnect();observer?.disconnect();pointer?.dispose();controls?.dispose();player?.dispose();renderer?.dispose();renderer?.domElement.remove();});
window.addEventListener("pageshow",()=>{pageActive=true;schedule();});
