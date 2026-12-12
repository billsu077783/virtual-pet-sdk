// Host-neutral single-pointer gesture classifier. Coordinates are host logical pixels,
// time is monotonic milliseconds. No timers, rig access, or behavior queue.
const finite=Number.isFinite;
function point(p){
 if(!p||!Number.isSafeInteger(p.id)||![p.x,p.y,p.time].every(finite)||p.time<0)throw new RangeError('invalid pointer sample');
 return {id:p.id,x:p.x,y:p.y,time:p.time};
}
export function createFmcGesture(){
 let active=null;
 function begin(sample,{hit,mode='pet'}={}){
  const p=point(sample);
  if(typeof hit!=='boolean'||!['pet','drag'].includes(mode))throw new RangeError('invalid gesture mode or hit');
  if(active||!hit)return false;
  active={start:p,last:p,mode,path:0,maximum:0,dragging:false};return true;
 }
 function move(sample){
  const p=point(sample),a=active;if(!a||p.id!==a.start.id||p.time<a.last.time)return null;
  a.path+=Math.hypot(p.x-a.last.x,p.y-a.last.y);a.last=p;
  const dx=p.x-a.start.x,dy=p.y-a.start.y;a.maximum=Math.max(a.maximum,Math.hypot(dx,dy));
  if(a.mode==='drag'&&a.maximum>=12)a.dragging=true;
  return {dx,dy,dragging:a.dragging};
 }
 function end(sample){
  const u=move(sample);if(!u)return null;
  const a=active;active=null;const elapsed=a.last.time-a.start.time;let event=null;
  if(!a.dragging&&a.maximum<=8&&a.path<=16&&elapsed<=500)event={type:'tap'};
  else if(a.mode==='pet'&&a.maximum>=8&&a.path>=32&&elapsed>=180)event={type:'pet'};
  else if(a.dragging&&Math.abs(u.dx)>=12)event={type:'nudge',strength:Math.sign(u.dx)*Math.min(1,Math.abs(u.dx)/120)};
  return {...u,event};
 }
 return Object.freeze({begin,move,end,cancel(){active=null;},get active(){return active!==null;}});
}
