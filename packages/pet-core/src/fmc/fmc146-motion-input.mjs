// Physics input adapter: normalized host lateral velocity, not measured force.
// One sample per advancing frame; no autonomous clock or queued impulses.
const HIGH=2, LOW=.5, FULL=8, GAP=.12;
export function validateMotionInput(input){
 if(input===undefined)return undefined;
 if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).length!==1||!Object.hasOwn(input,'lateralVelocity')||!Number.isFinite(input.lateralVelocity)||Math.abs(input.lateralVelocity)>1)throw new RangeError('normalized lateralVelocity in [-1,1] required');
 return input.lateralVelocity;
}
export function createTailMotionInput(){
 let previous=null,armed=true;
 function reset(){previous=null;armed=true;}
 function observe({time,velocity,allowed,paused,advanced},request){
  if(!allowed||paused){reset();return false;}
  if(!advanced)return false; // sample/advance(0) cannot emit or consume velocity
  if(velocity===undefined){reset();return false;}
  const last=previous;previous={time,velocity};
  if(!last||time-last.time>GAP||time<=last.time){armed=true;return false;}
  const a=(velocity-last.velocity)/(time-last.time),m=Math.abs(a);
  if(m<=LOW){armed=true;return false;}
  if(!armed||m<HIGH)return false;
  armed=false; // consume edge even if busy, no delayed impulse
  return request(Math.sign(a)*Math.min(1,m/FULL));
 }
 return Object.freeze({observe,reset});
}
