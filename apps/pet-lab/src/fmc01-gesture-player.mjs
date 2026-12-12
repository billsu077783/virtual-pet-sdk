// Diagnostic player; no collision or safety certification.
// Transitions preserve the current displayed arm pose, not the old clip's start.
import {resolvePose,normalizeControls} from '../../../packages/pet-core/src/fmc01-contract.mjs';
import {sampleGesture,GESTURE_ASSET_SHA} from '../../../tools/assets/fmc01-gesture-sequence.mjs';
export const TRANSITION_SECONDS=.25;
export const GESTURE_SECONDS=3;
const empty=()=>({rotations:{},paws:{},jaw:0,breath:0});
const clamp=t=>Math.min(1,Math.max(0,t));
const smooth=t=>t*t*(3-2*t);
const lerp=(a,b,t)=>a+(b-a)*t;
function unit(q){const n=Math.hypot(...q);return q.map(x=>x/n);}
function mixQuat(a,b,t){
 if(t===0)return [...a];if(t===1)return [...b];
 let d=a.reduce((s,x,i)=>s+x*b[i],0);
 if(d<0){b=b.map(x=>-x);d=-d;}d=clamp(d);
 if(d>.999999)return unit(a.map((x,i)=>lerp(x,b[i],t)));
 const theta=Math.acos(d),den=Math.sin(theta);
 return unit(a.map((x,i)=>(x*Math.sin((1-t)*theta)+b[i]*Math.sin(t*theta))/den));
}
function sampleLayer(config,phase){
 if(!config)return empty();
 const s=sampleGesture({...config,phase});
 return {rotations:s.rotations,paws:{['extra.'+config.side+'_paw']:s.controls['extra.'+config.side+'_paw']},
 jaw:config.faceOverlay?s.controls['face.jaw']:0,breath:config.faceOverlay?s.controls['extra.breath']:0};
}
function blend(base,values,a,b,t){
 if(t===1)return b;
 const rotations={},paws={};
 for(const k of new Set([...Object.keys(a.rotations),...Object.keys(b.rotations)]))
  rotations[k]=mixQuat(a.rotations[k]??base.rotations[k],b.rotations[k]??base.rotations[k],t);
 for(const k of new Set([...Object.keys(a.paws),...Object.keys(b.paws)]))
  paws[k]=lerp(a.paws[k]??values[k]??0,b.paws[k]??values[k]??0,t);
 return {rotations,paws,jaw:lerp(a.jaw,b.jaw,t),breath:lerp(a.breath,b.breath,t)};
}
function validate(c){
 if(c.assetSha256!==GESTURE_ASSET_SHA||!['posX','negX'].includes(c.side)||![15,30,45].includes(c.amplitude)||typeof c.faceOverlay!=='boolean'||!['forward','raised','shoulder','shoulder-front','shoulder-side','shoulder-twist'].includes(c.kind??'forward'))throw Error('Invalid diagnostic config');
 return {...c,kind:c.kind??'forward'};
}
export function createGesturePlayer(){
 let config=null,phase=0,playing=false,from=null,elapsed=0;
 function layer(values,baseRotations={}){
  const target=sampleLayer(config,phase);
  if(!from)return target;
  const base=resolvePose(values,'integrated',{psd:false});return blend({...base,rotations:{...base.rotations,...baseRotations}},values,from,target,smooth(clamp(elapsed/TRANSITION_SECONDS)));
 }
 function state(){return {active:!!config||!!from,playing,phase,transitioning:!!from,releasing:!config&&!!from,config:config?{...config}:null};}
 function clear(){config=null;phase=0;playing=false;from=null;elapsed=0;}
 function transition(next,p,values,run,baseRotations){
  const snapshot=layer(values,baseRotations);
  config=next;phase=p;from=snapshot;elapsed=0;playing=run;
 }
 function start(next,values,baseRotations){transition(validate(next),0,values,true,baseRotations);}
 function change(next,values,baseRotations){
  next=validate(next);
  if(!config)return;
  const p=next.side===config.side&&next.kind===config.kind?phase:0;
  // A paused selection change still fades to the selected held pose, then pauses.
  transition(next,p,values,playing,baseRotations);
 }
 function seek(next,p){
  if(!Number.isFinite(p)||p<0||p>1)throw Error('Invalid phase');
  config=validate(next);phase=p;from=null;elapsed=0;playing=false;
 }
 function stop(values,baseRotations){if(!config&&!from)return;transition(null,phase,values,true,baseRotations);}
 function pause(){playing=false;}
 function resume(){if(config||from)playing=true;}
 function advance(dt,values,baseRotations){
  if(!Number.isFinite(dt)||dt<0)throw Error('Invalid delta');
  if(!playing)return;
  if(config){
   const step=Math.min(dt,(1-phase)*GESTURE_SECONDS);
   phase=clamp(phase+step/GESTURE_SECONDS);
   if(from){elapsed+=step;if(elapsed>=TRANSITION_SECONDS)from=null;}
   if(phase>=1){stop(values,baseRotations);dt-=step;}else return;
  }
  if(from){elapsed+=dt;if(elapsed>=TRANSITION_SECONDS)clear();}
  else clear();
 }
 function owns(id){
  const keys=[...Object.keys(from?.rotations??{}),...Object.keys(sampleLayer(config,phase).rotations)];
  return ['posX','negX'].some(side=>keys.some(k=>k.startsWith('R26H_'+side+'_'))&&(id.startsWith('R26H_'+side+'_')||id==='extra.'+side+'_paw'));
 }
 function pose(values,baseRotations={}){
  const l=layer(values,baseRotations),v={...values,...l.paws};
  v['face.jaw']=(v['face.jaw']??0)+l.jaw;
  v['extra.breath']=(v['extra.breath']??0)+l.breath;
  const p=resolvePose(normalizeControls(v,'integrated'),'integrated',{psd:false});
  return {...p,rotations:{...p.rotations,...baseRotations,...l.rotations}};
 }
 return {state,clear,start,change,seek,stop,pause,resume,advance,owns,pose};
}
