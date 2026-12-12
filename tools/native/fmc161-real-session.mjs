// Internal trusted native candidate. Native host verifies SHA256 on the exact input
// before calling this factory; this is layout validation, NOT a separate hash API.
import {applyFmcPose,validateFmcRig,RIG_LAYOUT} from '../../packages/pet-core/src/fmc/fmc132-binding.mjs';
import {FMC_ASSET_PROFILES} from '../../packages/pet-core/src/fmc/fmc143-asset-profile.mjs';
import {createGlbPoseSampler} from '../../packages/pet-core/src/fmc/fmc161-glb-sampler.mjs';
import {createFmcRuntime} from '../../packages/pet-core/src/fmc/fmc133-runtime.mjs';
import {createMotionTimeline} from '../../packages/pet-core/src/fmc/fmc135-motion.mjs';
import {withPostureRoutes} from '../../packages/pet-core/src/fmc/fmc141-posture.mjs';
import {createFmcActionCatalog} from '../../packages/pet-core/src/fmc/fmc140-action-catalog.mjs';
import {tailInertiaEligible} from '../../packages/pet-core/src/fmc/fmc145-tail-inertia.mjs';
import {encodeNativePose} from '../../packages/pet-core/src/fmc/fmc161-native-pose.mjs';
import {createPortableContactGeometry} from '../../packages/pet-core/src/fmc/fmc161-contact-geometry.mjs';
import {contactElasticRegion} from '../../packages/pet-core/src/fmc/fmc147-contact-runtime.mjs';
import {FMC162_EMOTIONS,FMC162_MOTIONS} from '../../packages/pet-core/src/fmc/fmc162-command-contract.mjs';
import {clonePoseRecord} from './fmc161-kernel-scenario.mjs';
const ownership=Object.freeze({face:false,head:true,gaze:false,ear:true,breath:true});
export function createVerifiedRealSession(input,{contactDiagnostic=false}={}){
 if(typeof contactDiagnostic!=='boolean')throw Error('invalid diagnostic flag');
 if(typeof globalThis.structuredClone!=='function')globalThis.structuredClone=clonePoseRecord;
 const bytes=new Uint8Array(input);
 if(bytes.length!==FMC_ASSET_PROFILES.fmc144.bytes)throw Error('FMC144 size mismatch');
 const json=validateFmcRig(bytes),sampler=createGlbPoseSampler(bytes);
 if(sampler.nodes.length!==49||sampler.clips.length!==40||Object.keys(sampler.morphCounts).length!==6)throw Error('FMC144 layout mismatch');
 const nodes=sampler.nodes,counts=sampler.morphCounts;
 const morphs=Object.entries(counts).map(([name,count])=>{
  const node=json.nodes.find(n=>n.name===name),mesh=json.meshes[node.mesh];
  if(RIG_LAYOUT[name]?.length!==count)throw Error('morph layout mismatch');
  return {name,count,primitives:mesh.primitives.length};
 });
 const width=1+16*nodes.length+morphs.reduce((a,m)=>a+m.count,0);
 if(width!==851||morphs.reduce((a,m)=>a+m.primitives,0)!==14)throw Error('FMC144 frame layout mismatch');
 const layoutJSON=JSON.stringify({version:1,nodes:[...nodes],morphs});
 const motion=withPostureRoutes(createMotionTimeline(sampler),sampler),actions=createFmcActionCatalog(sampler.clips.map(c=>c.name));
 const geometry=contactDiagnostic?createPortableContactGeometry(bytes,{optimized:true}):undefined;
 const rt=createFmcRuntime({binding:{assetSHA256:FMC_ASSET_PROFILES.fmc144.sha256,apply:applyFmcPose},body:{sample:motion.sample},physics:{sample({time}){const contact=motion.contact();const state=motion.state(time);return {contact,tailInertia:tailInertiaEligible(state,contact),elasticRegion:contactDiagnostic?contactElasticRegion(state,contact):undefined};}},controllerOptions:{seed:4321},contactGeometry:geometry});
 // Full scan is a private diagnostic only. Native factory defaults to authored contact.
 const play=id=>{const state=motion.state(rt.getClock().time);if(state.posture||!actions.actions.some(a=>a.id===id&&a.available))return false;const a=actions.resolve(id);motion.play(a.name,{...a.options,ownership:{...ownership}},rt.getClock().time);return true;};
 play('idle');
 function command(op,value=0){
  if(!Number.isInteger(op)||!Number.isFinite(value))return false;
  if(op>=100&&op<100+FMC162_EMOTIONS.length)return value>=0&&value<=1&&rt.setEmotion(FMC162_EMOTIONS[op-100],value);
  if(op>=20&&op<=29){const id=Object.keys(FMC162_MOTIONS).find(k=>FMC162_MOTIONS[k]===op);return value===0&&!!id&&play(id);}
  if(op===2&&Math.abs(value)>1)return false;
  switch(op){
   case 1:return rt.setEmotion('clingy');
   case 2:return rt.requestTailImpulse(value);
   case 3:return play('walk');
   case 5:rt.pause();return true;
   case 6:rt.resume();return true;
   case 7:rt.reset();motion.reset();return play('idle');
   case 8:return play('idle');
   case 9:return play('wave');
   case 10:case 11:case 12:case 13:{
    const time=rt.getClock().time,state=motion.state(time);
    if(state.posture||state.name!=='FMC119_Idle_D'||state.transitioning||motion.contact())return false;
    motion.playPosture(['sit','supine','sideLie','prone'][op-10],{holdCycles:null},time);return true;
   }
   case 14:return motion.exitPosture(rt.getClock().time);
   case 15:return rt.requestYawn();
   case 16:return contactDiagnostic&&rt.requestContactElastic();
   default:return false;
  }
 }
 function step(dt){
  const r=rt.advance(dt),p=encodeNativePose(r.pose,nodes,counts),out=new Float32Array(width);
  out[0]=r.time;let offset=1;
  for(const t of p.transforms){out.set(t.matrix,offset);offset+=16;}
  for(const m of p.morphs){out.set(m.weights,offset);offset+=m.weights.length;}
  if(offset!==width||out.some(x=>!Number.isFinite(x)))throw Error('invalid real frame');
  return out;
 }
 return Object.freeze({width,layoutJSON,command,step,getContactState:rt.getContactElasticState});
}
