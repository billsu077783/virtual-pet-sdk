// Explicit small elastic release on stable authored contact; no force solver.
import {contactElasticScale,resolveElasticSupport} from './fmc138-elastic-contact.mjs';
const ROOT='FMC67_DiagnosticRoot', REGIONS=['supine','side','prone'], END=1.92;
export function contactElasticRegion(state,contact){
 if(contact!==true||state?.phase!=='hold'||state.queuedPosture)return undefined;
 return {supine:'supine',sideLie:'side',prone:'prone'}[state.posture];
}
function pressure(pose,region){
 const w=pose?.morphs?.dragon_mesh,i=REGIONS.indexOf(region);
 if(i<0||w?.length!==49||[28,29,30,31,32,33].some(k=>!Number.isFinite(w[k])))return 0;
 const p=w[29+i];
 if(p<.999999||p>1||w[29]!==w[32]||w[30]!==w[33]||[29,30,31].some((k,j)=>j!==i&&w[k]!==0)||i===0&&w[28]<p)return 0;
 return p;
}
export function createContactElastic(measure){
 let event=null,eligible=null,last={active:false,applied:false,reason:'inactive'};
 function reset(){event=null;eligible=null;last={active:false,applied:false,reason:'inactive'};}
 return Object.freeze({
  request(time,paused){if(typeof measure!=='function'||paused||event||!eligible)return false;event={time,region:eligible};return true;},
  apply(pose,time,region){
   eligible=typeof measure==='function'&&pressure(pose,region)>0?region:null;
   if(!event)return pose;
   if(!eligible||eligible!==event.region){reset();return pose;}
   const elapsed=time-event.time;if(elapsed>=END){event=null;last={active:false,applied:false,reason:'complete'};return pose;}
   const raw=contactElasticScale({elapsed,authoredPressure:pressure(pose,region)});
   const t=Math.max(0,Math.min(1,(elapsed-1.6)/.32));
   const scale=1-(1-raw)*(1-t*t*(3-2*t));
   if(scale===1){last={active:true,applied:false,reason:'start'};return pose;}
   const weights=Array.from(pose.morphs.dragon_mesh);
   for(const i of [29,30,31,32,33])weights[i]*=scale;
   const candidate={...pose,morphs:{...pose.morphs,dragon_mesh:weights}};
   try{
    const root=pose.translations?.[ROOT];if(root?.length!==3||!Array.from(root).every(Number.isFinite))throw Error('root missing');
    const decision=resolveElasticSupport({requestedScale:scale,geometry:measure(pose,candidate)});
    if(!decision.accepted){last={active:true,applied:false,reason:decision.reasons.join('; ')};return pose;}
    const position=Array.from(root);position[1]+=decision.offset;
    last={active:true,applied:true,reason:'accepted',scale,offset:decision.offset,coverage:decision.diagnostic.coverageRatio,penetration:decision.diagnostic.extraPenetration};
    return {...candidate,translations:{...pose.translations,[ROOT]:position}};
   }catch{last={active:true,applied:false,reason:'geometry unavailable'};return pose;}
  },
  state(){return {...last,active:event!==null};},reset
 });
}
