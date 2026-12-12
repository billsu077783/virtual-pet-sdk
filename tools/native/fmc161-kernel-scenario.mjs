// Test-only deterministic fixture. No private GLB, no fake production asset admission.
// Same production math/clock/ownership logic; authored-pose provider and contact geometry are synthetic.
import {applyFmcPose,RIG_LAYOUT,OWNED_BONES} from '../../packages/pet-core/src/fmc/fmc132-binding.mjs';
import {FMC_ASSET_PROFILES} from '../../packages/pet-core/src/fmc/fmc143-asset-profile.mjs';
import {createFmcRuntime} from '../../packages/pet-core/src/fmc/fmc133-runtime.mjs';
import {createMotionTimeline} from '../../packages/pet-core/src/fmc/fmc135-motion.mjs';
import {TAIL_BONES,tailInertiaEligible} from '../../packages/pet-core/src/fmc/fmc145-tail-inertia.mjs';
import {encodeNativePose} from '../../packages/pet-core/src/fmc/fmc161-native-pose.mjs';
// Only a fallback for plain finite pose/control records, not general structuredClone.
export function clonePoseRecord(v){
 if(v===null||typeof v!=='object')return v;
 if(Array.isArray(v))return v.map(clonePoseRecord);
 if(Object.getPrototypeOf(v)!==Object.prototype&&Object.getPrototypeOf(v)!==null)throw TypeError('unsupported diagnostic clone');
 return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,clonePoseRecord(x)]));
}
export function createDiagnosticRuntime(){
 if(typeof globalThis.structuredClone!=='function')globalThis.structuredClone=clonePoseRecord;
 const nodes=[...new Set([...OWNED_BONES,...TAIL_BONES,...Object.keys(RIG_LAYOUT),'FMC67_DiagnosticRoot'])];
 const counts=Object.fromEntries(Object.entries(RIG_LAYOUT).map(([k,v])=>[k,v.length]));
 const pose=(name,t)=>{
  const p={bones:Object.fromEntries(nodes.map(n=>[n,[0,0,0,1]])),translations:Object.fromEntries(nodes.map(n=>[n,[0,0,0]])),scales:Object.fromEntries(nodes.map(n=>[n,[1,1,1]])),morphs:Object.fromEntries(Object.entries(counts).map(([k,n])=>[k,Array(n).fill(0)]))};
  p.translations.FMC67_DiagnosticRoot[0]=(name==='R2 walk'?1:.1)*Math.sin(t);
  return p;
 };
 const timeline=createMotionTimeline({clips:[{name:'FMC119_Idle_D',duration:2},{name:'R2 walk',duration:2}],sample:pose});
 let contact=false;
 // This binding is deliberately test-only, exactly as existing synthetic FMC133 tests.
 const rt=createFmcRuntime({binding:{assetSHA256:FMC_ASSET_PROFILES.fmc144.sha256,apply:applyFmcPose},body:{sample:t=>timeline.sample(t)},physics:{sample:({time})=>({contact,tailInertia:tailInertiaEligible(timeline.state(time),contact)})},controllerOptions:{seed:4321}});
 return {nodes,counts,rt,timeline,setContact(value){contact=value;}};
}
export function runKernelScenario(){
 const {nodes,counts,rt,timeline,setContact}=createDiagnosticRuntime();
 const frames=[];
 const push=(label,dt)=>{const r=rt.advance(dt);frames.push({label,time:r.time,emotion:r.expression.emotion,ownership:r.expression.ownership,pose:encodeNativePose(r.pose,nodes,counts)});};
 timeline.play('FMC119_Idle_D',{ownership:{},contact:false},0);
 rt.setEmotion('clingy');push('emotion',.25);
 if(!rt.requestTailImpulse(.8))throw Error('tail not admitted');push('tail',.24);
 timeline.play('R2 walk',{ownership:{},contact:false,transition:.4},rt.getClock().time);push('blend',.2);push('walk',.3);
 setContact(true);push('contact-protected',.1);
 rt.pause();push('paused',1);rt.resume();setContact(false);push('resumed',.2);
 rt.reset();timeline.reset();push('reset',0);
 return {version:1,frames};
}
