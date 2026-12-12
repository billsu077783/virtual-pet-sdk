// Diagnostic integration only. Absolute Morph overrides, never reapply wrist or bone transforms to baked clips.
import {ASSET_SHA as upperSHA,bindPawNearContact,samplePawNearContact} from './fmc108-paw-near-contact.mjs';
import {sampleSegmentCorrective,TARGETS as upperTargets} from './fmc107-segment-corrective.mjs';
import {ASSET_SHA as runSHA,bindLowerCorrective,sampleLowerCorrective} from './fmc114-stride-run.mjs';
import {sampleTailImpulse} from './fmc95-tail-inertia.mjs';
import {sampleLandingFeedback} from './fmc87-jump-targets.mjs';
export function sampleReviewedCorrective({assetSha,targetNames,time}){
 if(assetSha===upperSHA){
  const b=bindPawNearContact({assetSha,targetNames});
  const w=sampleSegmentCorrective({time}).weights,curl=samplePawNearContact({time}).curl;
  return {owner:'FMC108',channels:[...upperTargets.map((name,i)=>({name,index:34+i,value:w[i]})),...b.curlIndices.map(index=>({name:targetNames[index],index,value:curl}))],mode:'absolute',admitted:false};
 }
 if(assetSha===runSHA){
  const b=bindLowerCorrective({assetSha,targetNames}),w=sampleLowerCorrective({time}).weights;
  return {owner:'FMC114',channels:b.indices.map((index,i)=>({name:b.targets[i],index,value:w[i]})),mode:'absolute',admitted:false};
 }
 throw Error('No reviewed corrective layout for this asset');
}
// Explicit event requests only. A missing event is neutral; support loss suppresses landing.
// Results are requests, not automatic writes to the baked animation.
export function sampleReviewedFeedback({time,tailEvents=[],landingEvent=null,contact=false,enabled=true}){
 if(!Number.isFinite(time)||time<0||typeof contact!=='boolean'||typeof enabled!=='boolean')throw Error('Invalid feedback request');
 const tail=sampleTailImpulse({time,events:tailEvents,enabled});
 let landing={weight:0,rootCompression:0,active:false,admitted:false};
 if(landingEvent!==null){
  const {time:at,duration,impact}=landingEvent;
  if(!Number.isFinite(at)||at<0||!Number.isFinite(duration)||duration<=0||!Number.isFinite(impact)||impact<0||impact>1)throw Error('Invalid landing event');
  landing=sampleLandingFeedback({elapsed:Math.max(0,time-at),duration,impact,contact:enabled&&contact&&time>=at});
 }
 return {tail,landing,active:tail.active||landing.active,admitted:false};
}
