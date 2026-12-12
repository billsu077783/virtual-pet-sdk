import test from 'node:test';
import assert from 'node:assert/strict';
import {bindFmcPlatformLink} from '../apps/pet-lab/src/fmc156-platform-link.mjs';
function checkLink(bind,assert){
 const session='local_session_12345678',got=[],sent=[],listeners=new Map();
 const native={FmcBridge:{postMessage:v=>sent.push(v)}};
 const n=bind({window:native,session,mode:'native',receive:v=>got.push(v)});
 n.ready();assert(sent[0]==='FMC_READY:'+session);native.fmcReceive('payload');assert(got[0]==='payload');n.close();assert(native.fmcReceive===undefined);
 const parent={postMessage:(v,o)=>sent.push([v,o])},w={parent,location:{origin:'https://example.test'},addEventListener:(n,f)=>listeners.set(n,f),removeEventListener:(n,f)=>{if(listeners.get(n)===f)listeners.delete(n);}};
 const l=bind({window:w,session,mode:'web',receive:v=>got.push(v)});l.ready();assert(sent.at(-1)[1]===w.location.origin);
 const h=listeners.get('message');h({source:{},origin:w.location.origin,data:'wrong'});h({source:parent,origin:'https://other.test',data:'wrong'});h({source:parent,origin:w.location.origin,data:{}});
 assert(got.length===1);h({source:parent,origin:w.location.origin,data:'valid'});assert(got[1]==='valid');l.close();assert(listeners.size===0);
}
test('FMC156 native and iframe source isolation',()=>checkLink(bindFmcPlatformLink,assert.ok));
