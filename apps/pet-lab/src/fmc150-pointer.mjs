// DOM adapter for one claimed pointer. Host controls own all placement/rendering.
import {createFmcGesture} from '@virtual-pet/core/fmc-experimental';
export function bindFmcPointer({canvas,controls,getContext,hit,prepareDrag,onMessage=()=>{}}){
 const gesture=createFmcGesture();let session=null,disposed=false;
 const sample=e=>({id:e.pointerId,x:e.clientX,y:e.clientY,time:e.timeStamp});
 const consume=e=>{e.preventDefault();e.stopImmediatePropagation();};
 function finish(rollback){
  const s=session;if(!s)return;session=null;gesture.cancel();
  try{if(rollback)s.drag?.rollback();}finally{
   controls.enabled=s.controlsEnabled;
   if(s.autoSuspended)s.behavior.setAutonomous(true);
   try{if(canvas.hasPointerCapture(s.id))canvas.releasePointerCapture(s.id);}catch{}
  }
 }
 function cancel(){finish(true);}
 function down(e){
  if(disposed)return;
  if(session){consume(e);return;}
  if(e.isPrimary===false||e.button!==0)return;
  const c=getContext();
  if(!c||c.mode==='observe'||c.behavior.getState().paused)return;
  try{
   if(!hit(c,e))return;
   const state=c.behavior.getState();
   if(c.mode==='drag'&&(state.mode!=='idle'||state.pending)){onMessage('拖拽仅在稳定待机、无待执行行为时启用');return;}
   if(!gesture.begin(sample(e),{hit:true,mode:c.mode}))return;
   const drag=c.mode==='drag'?prepareDrag(c,e):null;
   const s={id:e.pointerId,behavior:c.behavior,mode:c.mode,controlsEnabled:controls.enabled,drag,autoSuspended:false};
   session=s;
   canvas.setPointerCapture(e.pointerId);
   controls.enabled=false;
   if(drag&&state.autonomous){s.behavior.setAutonomous(false);s.autoSuspended=true;}
   consume(e);
  }catch(err){gesture.cancel();finish(true);onMessage(err);}
 }
 function valid(e){
  if(!session||session.id!==e.pointerId)return false;
  const c=getContext();
  if(!c||c.behavior!==session.behavior||c.mode!==session.mode){cancel();return false;}
  const state=c.behavior.getState();
  if(state.paused||session.drag&&(state.mode!=='idle'||state.pending)){cancel();return false;}
  return true;
 }
 function move(e){
  if(!valid(e))return;
  consume(e);
  try{const u=gesture.move(sample(e));if(u?.dragging)session.drag?.apply(u.dx,u.dy);}catch(err){cancel();onMessage(err);}
 }
 function up(e){
  if(!valid(e))return;
  consume(e);
  try{
   const u=gesture.end(sample(e));
   if(!u){cancel();return;}
   const s=session;
   if(u.dragging)s.drag?.apply(u.dx,u.dy);
   finish(false);
   if(u.event&&!s.behavior.dispatch(u.event))onMessage('已有更高优先级的待执行行为');
  }catch(err){cancel();onMessage(err);}
 }
 function interrupted(e){if(session&&e.pointerId===session.id){consume(e);cancel();}}
 const handlers={pointerdown:down,pointermove:move,pointerup:up,pointercancel:interrupted,lostpointercapture:interrupted};
 for(const [type,handler] of Object.entries(handlers))canvas.addEventListener(type,handler,{capture:true,passive:false});
 return Object.freeze({cancel,get active(){return session!==null;},dispose(){if(disposed)return;disposed=true;cancel();for(const [type,handler] of Object.entries(handlers))canvas.removeEventListener(type,handler,true);}});
}
