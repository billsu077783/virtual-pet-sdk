// Opt-in behavior orchestration; uses the player's clock and existing three systems.
import {createFmcActionCatalog} from './fmc140-action-catalog.mjs';
import {validateMotionInput} from './fmc146-motion-input.mjs';
const IDLE='FMC119_Idle_D';
const OWNERSHIP=Object.freeze({face:false,head:true,gaze:false,ear:true,breath:true});
const PRIORITY=Object.freeze({stop:50,wake:40,tap:30,pet:30,nudge:30,rest:20,sleep:20});
const AUTO=['curious','greet','rest'];
const waitFor=Object.freeze({pet:2.5,curious:2,nudge:1.5,wake:1.5});
export function createFmcBehavior(player,{seed=12345,autonomous=true,minIdle=8,maxIdle=16}={}){
 if(!Number.isInteger(seed)||seed<0||seed>0xffffffff||typeof autonomous!=='boolean'||!Number.isFinite(minIdle)||!Number.isFinite(maxIdle)||minIdle<1||maxIdle<minIdle||maxIdle>120)throw new RangeError('invalid behavior options');
 for(const k of ['advance','getClock','getMotionState','play','playPosture','exitPosture','setEmotion','requestTailImpulse','pause','resume','reset'])if(typeof player?.[k]!=='function')throw new TypeError('behavior player missing '+k);
 const catalog=createFmcActionCatalog(player.clips.map(c=>c.name)),idle=catalog.resolve('idle'),wave=catalog.resolve('wave');
 const waveDuration=player.clips.find(c=>c.name===wave.name)?.duration;
 if(!Number.isFinite(waveDuration)||waveDuration<=0)throw new RangeError('invalid wave duration');
 const clock=player.getClock(),initial=player.getMotionState();
 if(clock.time!==0||clock.paused||initial.name!==IDLE||initial.posture||initial.transitioning)throw new RangeError('behavior requires a fresh/reset player');
 let rng=seed>>>0,auto=autonomous,mode='idle',source='system',pending=null,deadline=Infinity,nextAuto=Infinity,exiting=false,emotionPending=null;
 const random=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296;};
 const schedule=time=>{nextAuto=auto?time+minIdle+(maxIdle-minIdle)*random():Infinity;};
 const emotion=(name,strength=1)=>{emotionPending={name,strength};flushEmotion();};
 function flushEmotion(){if(emotionPending&&player.setEmotion(emotionPending.name,emotionPending.strength,.25))emotionPending=null;}
 function idleMotion(transition){return player.play(idle.name,{...idle.options,ownership:{...OWNERSHIP},transition});}
 function enterIdle(time){mode='idle';source='system';deadline=Infinity;exiting=false;emotion('neutral');schedule(time);}
 function start(intent,time){
  const {kind,origin,strength}=intent;mode=kind;source=origin;deadline=Infinity;exiting=false;nextAuto=Infinity;
  if(kind==='idle'){enterIdle(time);return;}
  if(kind==='greet'){player.play(wave.name,{...wave.options,ownership:{...OWNERSHIP},transition:.4});emotion('happy',.85);deadline=time+waveDuration;return;}
  if(kind==='rest'||kind==='sleep'){player.playPosture(kind==='rest'?'sit':'prone',{holdCycles:origin==='auto'?1:null});emotion(kind==='rest'?'sleepy':'sleep');return;}
  emotion(kind==='pet'?'enjoyment':kind==='curious'?'thinking':kind==='nudge'?'surprised':'happy',kind==='nudge'?Math.abs(strength):.75);
  if(kind==='nudge')player.requestTailImpulse(strength); // Existing physics can reject busy/ineligible impulses; never queue them.
  deadline=time+waitFor[kind];
 }
 function dispatch(event){
  if(!event||typeof event!=='object'||!Object.hasOwn(PRIORITY,event.type))throw new RangeError('unknown behavior event');
  const type=event.type,priority=PRIORITY[type];
  if(type==='nudge'&&(!Number.isFinite(event.strength)||Math.abs(event.strength)>1||event.strength===0))throw new RangeError('normalized nonzero nudge required');
  if(Object.keys(event).some(k=>k!=='type'&&(type!=='nudge'||k!=='strength')))throw new RangeError('unknown behavior event field');
  if(pending&&pending.priority>priority)return false;
  pending={kind:type==='tap'?'greet':type==='stop'?'idle':type,origin:'user',priority,strength:event.strength};return true;
 }
 function tick(time){
  const state=player.getMotionState();
  if(state.posture){if(pending&&!exiting){player.exitPosture();exiting=true;}flushEmotion();return;}
  if(mode==='rest'||mode==='sleep'){enterIdle(time);}
  if(mode==='greet'){
   if(time<deadline){flushEmotion();return;}
   idleMotion(.4);mode='returning';deadline=Infinity;emotion('neutral');return;
  }
  if(state.transitioning){flushEmotion();return;}
  if(mode==='returning')enterIdle(time);
  if(pending){const next=pending;start(next,time);pending=null;return;}
  if(mode!=='idle'&&time>=deadline)enterIdle(time);
  if(mode==='idle'&&auto&&time>=nextAuto){const kind=AUTO[Math.floor(random()*AUTO.length)];start({kind,origin:'auto'},time);return;}
  flushEmotion();
 }
 function advance(dt=0,input){
  if(!Number.isFinite(dt)||dt<0||dt>60)throw new RangeError('dt in seconds must be in [0,60]');
  validateMotionInput(input);
  const c=player.getClock();if(!c.paused&&dt>0)tick(c.time);
  return player.advance(dt,input);
 }
 function reset(){player.reset();rng=seed>>>0;auto=autonomous;pending=null;emotionPending=null;idleMotion(0);enterIdle(0);return player.advance(0);}
 idleMotion(0);enterIdle(0);
 return Object.freeze({dispatch,advance,reset,pause:()=>player.pause(),resume:()=>player.resume(),
  setAutonomous(enabled){if(typeof enabled!=='boolean')throw new TypeError('boolean required');if(auto!==enabled){auto=enabled;schedule(player.getClock().time);}},
  getState(){const c=player.getClock();return {time:c.time,paused:c.paused,mode,source,pending:pending?.kind??null,exiting,autonomous:auto,nextAutonomousAt:Number.isFinite(nextAuto)?nextAuto:null};}
 });
}
