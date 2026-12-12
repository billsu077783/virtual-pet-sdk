import assert from 'node:assert/strict';
import {bindFmcPointer} from '../apps/pet-lab/src/fmc150-pointer.mjs';
const handlers=new Map();let capture=null;
const canvas={addEventListener(n,f,o){assert.equal(o.capture,true);handlers.set(n,f);},removeEventListener(n,f,c){assert.equal(c,true);assert.equal(handlers.get(n),f);handlers.delete(n);},setPointerCapture(id){capture=id;},hasPointerCapture:id=>id===capture,releasePointerCapture(id){assert.equal(id,capture);capture=null;}};
const events=[];let state={paused:false,mode:'idle',pending:null,autonomous:true};
const behavior={getState:()=>({...state}),setAutonomous(v){state.autonomous=v;},dispatch(e){events.push(e);return true;}};
const controls={enabled:true};let mode='pet',hits=true,placement=[0,0],active=true,rollbacks=0;
const pointer=bindFmcPointer({canvas,controls,getContext:()=>active?{behavior,mode}:null,hit:()=>hits,prepareDrag:()=>{const start=placement.slice();return {apply(x,y){placement=[start[0]+x,start[1]+y];},rollback(){placement=start;rollbacks++;}};}});
function emit(type,x=0,y=0,time=0,id=1,other={}){
 let consumed=false;handlers.get(type)({pointerId:id,clientX:x,clientY:y,timeStamp:time,isPrimary:id===1,button:0,preventDefault(){consumed=true;},stopImmediatePropagation(){},...other});return consumed;
}
hits=false;assert.equal(emit('pointerdown'),false);assert.equal(controls.enabled,true);
hits=true;assert.equal(emit('pointerdown'),true);assert.equal(controls.enabled,false);assert.equal(capture,1);
assert.equal(emit('pointerdown',0,0,0,2),true);emit('pointerup',0,0,100);assert.deepEqual(events,[{type:'tap'}]);assert.equal(controls.enabled,true);assert.equal(capture,null);
emit('pointerdown');emit('pointermove',20,0,100);emit('pointerup',40,0,200);assert.deepEqual(events.at(-1),{type:'pet'});
mode='drag';emit('pointerdown');assert.equal(state.autonomous,false);emit('pointermove',60,20,100);assert.deepEqual(placement,[60,20]);emit('pointerup',60,20,200);assert.deepEqual(events.at(-1),{type:'nudge',strength:.5});assert.equal(state.autonomous,true);
emit('pointerdown');emit('pointermove',40,0,100);emit('pointercancel',40,0,150);assert.deepEqual(placement,[60,20]);assert.equal(rollbacks,1);assert.equal(events.length,3);
emit('pointerdown');emit('pointermove',40,0,100);emit('lostpointercapture',40,0,150);assert.equal(rollbacks,2);
state.mode='sleep';assert.equal(emit('pointerdown'),false);state.mode='idle';
emit('pointerdown');active=false;emit('pointermove',20,0,100);assert.equal(controls.enabled,true);assert.equal(capture,null);assert.equal(state.autonomous,true);active=true;
emit('pointerdown');emit('pointermove',10,20,100);state.pending='sleep';emit('pointermove',40,20,150);assert.equal(capture,null);assert.equal(state.autonomous,true);state.pending=null;
emit('pointerdown');mode='observe';emit('pointermove',40,20,150);assert.equal(capture,null);mode='drag';
emit('pointerdown');pointer.dispose();assert.equal(controls.enabled,true);assert.equal(handlers.size,0);pointer.dispose();assert.equal(events.length,3);
console.log('pointer capture, background orbit, tap, pet, drag, rollback, eligibility, cleanup passed');
