import assert from 'node:assert/strict';
import {createFmcFrameLoop} from '../packages/pet-core/src/fmc/fmc151-frame-policy.mjs';
let id=0,visible=true,steps=0,errors=0,throwNow=false;
const callbacks=new Map(),cancelled=[];
const requestFrame=fn=>{const n=++id;callbacks.set(n,fn);return n;};
const cancelFrame=n=>{cancelled.push(callbacks.get(n));callbacks.delete(n);};
const fire=()=>{assert.equal(callbacks.size,1);const [n,fn]=callbacks.entries().next().value;callbacks.delete(n);fn(n*16);};
for(let i=0;i<10;i++){
 const loop=createFmcFrameLoop({requestFrame,cancelFrame,canRun:()=>visible,step(){steps++;if(throwNow)throw Error('render failure');},onError(e){errors++;assert.equal(e.message,'render failure');}});
 assert.equal(loop.start(),true);assert.equal(loop.start(),false);for(let j=0;j<12;j++)fire();
 visible=false;loop.stop();assert.equal(callbacks.size,0);assert.equal(loop.start(),false);
 const stale=cancelled.at(-1);visible=true;assert.equal(loop.start(),true);stale(0);assert.equal(callbacks.size,1);fire();
 visible=false;fire();assert.equal(callbacks.size,0);assert.equal(loop.running,false);
 visible=true;loop.start();throwNow=true;fire();throwNow=false;assert.equal(loop.running,false);assert.equal(callbacks.size,0);
 loop.start();const late=callbacks.values().next().value;loop.dispose();loop.dispose();late(0);assert.equal(loop.start(),false);assert.equal(callbacks.size,0);
}
assert.equal(steps,140);assert.equal(errors,10);console.log(JSON.stringify({mounts:10,steps,errors,staleCallbacksBlocked:true,noPendingAfterDispose:true}));
