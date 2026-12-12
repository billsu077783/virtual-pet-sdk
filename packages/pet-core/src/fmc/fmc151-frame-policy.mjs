// Host-neutral frame admission. No timer, renderer, or second simulation clock.
const EPS=.01, MAX_GAP=250, MAX_DT=.12;
export function selectFmcFrameMode({visible=true,ready=true,paused=false,interactive=false,manual=false,telemetry=false,elastic=false,behavior,motion}={}){
 if(!visible)return {mode:'hidden',targetFps:0,advancing:false};
 if(!ready||paused)return {mode:paused?'paused':'empty',targetFps:interactive?60:0,advancing:false};
 if(interactive||manual||telemetry||elastic||behavior?.pending||behavior?.exiting||motion?.transitioning||motion?.queuedPosture||motion?.phase==='enter'||motion?.phase==='exit')return {mode:'active',targetFps:60,advancing:true};
 if(motion?.phase==='hold'&&behavior?.mode==='sleep')return {mode:'sleep',targetFps:10,advancing:true};
 if(motion?.phase==='hold'&&behavior?.mode==='rest')return {mode:'rest',targetFps:15,advancing:true};
 if(behavior?.mode==='idle'&&!motion?.posture)return {mode:'idle',targetFps:30,advancing:true};
 return {mode:'active',targetFps:60,advancing:true};
}
export function createFmcFramePolicy(){
 let lastTick=null,lastSim=null,due=null,key=null,dirty=true,disposed=false;
 function reset(){lastTick=null;lastSim=null;due=null;key=null;dirty=true;}
 function sample(now,state){
  if(!Number.isFinite(now)||now<0)throw new RangeError('invalid host timestamp');
  if(disposed)return {mode:'disposed',targetFps:0,render:false,dt:0,rebased:false};
  const p=selectFmcFrameMode(state);
  if(p.mode==='hidden'){reset();return {mode:p.mode,targetFps:0,render:false,dt:0,rebased:false};}
  const gap=lastTick!==null&&(now<lastTick||now-lastTick>MAX_GAP),rebased=lastTick===null||gap;
  if(gap)reset();
  lastTick=now;
  const nextKey=p.mode+':'+p.targetFps,changed=key!==nextKey;
  if(changed){key=nextKey;due=null;}
  if(!p.advancing)lastSim=null;
  const period=p.targetFps?1000/p.targetFps:Infinity;
  const render=dirty||changed||(p.targetFps>0&&(due===null||now+EPS>=due));
  if(!render)return {mode:p.mode,targetFps:p.targetFps,render:false,dt:0,rebased};
  dirty=false;
  if(p.targetFps>0){
   // Preserve cadence on 60/90/120/144Hz displays, rather than rounding a
   // sleep interval to the next host refresh on every frame.
   due=due===null||now+EPS<due?now+period:due+period*Math.max(1,Math.floor((now+EPS-due)/period)+1);
  }else due=null;
  const dt=p.advancing&&lastSim!==null?Math.min(MAX_DT,Math.max(0,(now-lastSim)/1000)):0;
  lastSim=p.advancing?now:null;
  return {mode:p.mode,targetFps:p.targetFps,render:true,dt,rebased};
 }
 return Object.freeze({sample,invalidate(){if(!disposed)dirty=true;},reset(){if(!disposed)reset();},dispose(){disposed=true;reset();}});
}

// One host-owned callback chain. Stale callbacks from a stopped epoch cannot
// restart it, even if the host delivers them after cancellation.
export function createFmcFrameLoop({requestFrame,cancelFrame,canRun,step,onError}){
 let pending=null,epoch=0,running=false,disposed=false;
 function stop(){
  running=false;epoch++;
  if(pending!==null){const id=pending;pending=null;cancelFrame(id);}
 }
 function queue(){
  const token=epoch;
  pending=requestFrame(now=>{
   if(token!==epoch||!running||disposed)return;
   pending=null;
   if(!canRun()){stop();return;}
   try{step(now);}catch(error){stop();onError?.(error);return;}
   if(token===epoch&&running&&!disposed){if(canRun())queue();else stop();}
  });
 }
 return Object.freeze({start(){if(disposed||running||!canRun())return false;running=true;queue();return true;},stop,dispose(){if(!disposed){disposed=true;stop();}},get running(){return running;}});
}
