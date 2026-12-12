// Unified experimental host session. Renderer and frame callback ownership remain with the host.
import {createFmcBehavior} from './fmc149-behavior.mjs';
import {createFmcFramePolicy} from './fmc151-frame-policy.mjs';
import {validateMotionInput} from './fmc146-motion-input.mjs';
const PROFILES=new Set(['fmc128','fmc140','fmc144']);
export function createFmcHost({createPlayer,behaviorOptions={}}={}){
 if(typeof createPlayer!=='function')throw new TypeError('trusted player factory required');
 const options={...behaviorOptions};
 let auto=options.autonomous??true;
 if(typeof auto!=='boolean')throw new TypeError('autonomous must be boolean');
 let current=null,loading=false,visible=true,paused=false,disposed=false,epoch=0,revision=0,notifying=false,lastKey='';
 const listeners=new Set(),policy=createFmcFramePolicy();
 const guard=()=>{if(disposed)throw Error('host disposed');if(notifying)throw Error('host commands are not reentrant during notification');};
 function state(){
  const b=current?.behavior.getState(),m=current?.player.getMotionState();
  return Object.freeze({version:1,revision,ready:!!current,loading,disposed,visible,paused,autonomous:auto,profile:current?.profile??null,time:b?.time??0,mode:b?.mode??null,pending:b?.pending??null,posture:m?.posture??null,phase:m?.phase??null});
 }
 function notify(type,code){
  const s=state(),event=Object.freeze({type,state:s,...(code?{code}:{})});
  notifying=true;try{for(const fn of [...listeners]){try{fn(event);}catch{/* subscriber cannot break ownership or other listeners */}}}finally{notifying=false;}
 }
 function changed(){
  const {time,...rest}=state(),key=JSON.stringify(rest);
  if(key!==lastKey){lastKey=key;notify('state');}
 }
 function release(p){
  if(!p)return;
  try{p.dispose();}catch{if(!disposed)notify('error','dispose-failed');}
 }
 function rebase(){
  policy.reset();
  if(current&&!paused){current.behavior.pause();current.behavior.resume();}
 }
 async function load(bytes,{assetProfile='fmc144'}={}){
  guard();
  if(!PROFILES.has(assetProfile))throw new RangeError('unknown asset profile');
  if(!(bytes instanceof Uint8Array)&&!(bytes instanceof ArrayBuffer))throw new TypeError('GLB bytes required');
  const snapshot=bytes instanceof Uint8Array?new Uint8Array(bytes):bytes.slice(0);
  const token=++epoch;loading=true;notify('loading');changed();
  let candidate=null,b;
  try{
   // Snapshot before yielding; the trusted factory enforces exact asset SHA/size.
   candidate=await createPlayer(snapshot,{assetProfile});
   if(disposed||token!==epoch){release(candidate);return {status:'superseded'};}
   if(!candidate||typeof candidate.dispose!=='function'||!candidate.scene)throw Error('invalid player');
   b=createFmcBehavior(candidate,{...options,autonomous:auto});
   if(paused)b.pause();
  }catch{
   release(candidate);
   if(disposed||token!==epoch)return {status:'superseded'};
   loading=false;notify('error','load-failed');changed();return {status:'failed'};
  }
  const old=current;current={player:candidate,behavior:b,profile:assetProfile};loading=false;revision++;rebase();
  release(old?.player);notify('ready');changed();return {status:'ready',revision};
 }
 function requireReady(){guard();if(!current)throw Error('host not ready');return current;}
 function tick(now,{interactive=false,input}={}){
  guard();validateMotionInput(input);
  if(typeof interactive!=='boolean')throw new TypeError('interactive must be boolean');
  const c=current,b=c?.behavior.getState(),m=c?.player.getMotionState();
  const decision=policy.sample(now,{visible,ready:!!c,paused,interactive,telemetry:input!==undefined,behavior:b,motion:m});
  if(!decision.render||!c)return {...decision,frame:null};
  if(decision.rebased&&!paused){c.behavior.pause();c.behavior.resume();}
  const frame=c.behavior.advance(decision.dt,paused?undefined:input);changed();
  return {...decision,frame};
 }
 return Object.freeze({
  load,tick,getState:state,getScene:()=>current?.player.scene??null,
  subscribe(fn){guard();if(typeof fn!=='function')throw new TypeError('listener required');listeners.add(fn);return ()=>listeners.delete(fn);},
  dispatch(event){const c=requireReady(),accepted=c.behavior.dispatch(event);if(accepted){policy.invalidate();changed();}return accepted;},
  setVisible(value){guard();if(typeof value!=='boolean')throw new TypeError('visible must be boolean');if(value!==visible){visible=value;rebase();changed();}},
  setAutonomous(value){guard();if(typeof value!=='boolean')throw new TypeError('autonomous must be boolean');if(value!==auto){auto=value;current?.behavior.setAutonomous(value);policy.invalidate();changed();}},
  pause(){guard();if(!paused){current?.behavior.pause();paused=true;policy.reset();changed();}},
  resume(){guard();if(paused){current?.behavior.resume();paused=false;policy.reset();changed();}},
  reset(){const c=requireReady();c.behavior.reset();c.behavior.setAutonomous(auto);if(paused)c.behavior.pause();policy.reset();changed();},
  invalidate(){guard();policy.invalidate();},
  dispose(){if(disposed)return;guard();disposed=true;epoch++;loading=false;const old=current;current=null;policy.dispose();release(old?.player);notify('disposed');listeners.clear();}
 });
}
