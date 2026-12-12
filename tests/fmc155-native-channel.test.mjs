import test from 'node:test';
import assert from 'node:assert/strict';
import {createFmcNativeEndpoint,createFmcNativeClient} from '../packages/pet-core/src/fmc/fmc155-native-channel.mjs';
async function exercise(createFmcNativeEndpoint,createFmcNativeClient,check){
 const initial=()=>({version:1,revision:0,ready:false,loading:false,disposed:false,visible:true,paused:false,autonomous:true,profile:null,time:0,mode:null,pending:null,posture:null,phase:null});
 function pair(session='test_session_0123456789',limits={}){
  let state=initial(),listener,detached=0,calls=0,events=[],errors=[],out=[],incoming=[],timers=new Map(),tid=0;
  const emit=(type='state')=>listener?.({type,state:{...state}});
  const host={getState:()=>({...state}),subscribe(fn){listener=fn;return ()=>{listener=null;detached++;};},dispatch(p){calls++;state.pending=p.type==='tap'?'greet':null;emit();return p.type==='tap';},setVisible(v){calls++;state.visible=v;emit();},setAutonomous(v){calls++;state.autonomous=v;emit();},pause(){calls++;state.paused=true;emit();},resume(){calls++;state.paused=false;emit();},reset(){calls++;state.time=0;emit();},dispose(){calls++;state.disposed=true;state.ready=false;emit('disposed');}};
  const server=createFmcNativeEndpoint({host,session,send:r=>out.push(r)});
  const client=createFmcNativeClient({session,send:r=>incoming.push(r),onEvent:e=>events.push(e),onError:e=>errors.push(e),setTimer:fn=>{timers.set(++tid,fn);return tid;},clearTimer:id=>timers.delete(id),...limits});
  async function flush(){for(let i=0;i<10;i++){await Promise.resolve();while(incoming.length)server.receive(incoming.shift());while(out.length)client.receive(out.shift());}}
  return {host,server,client,events,errors,out,incoming,timers,flush,ready(){state.ready=true;state.profile='fmc144';state.revision++;emit('ready');},get detached(){return detached;},get calls(){return calls;}};
 }
 async function rejects(p,reason){let error;try{await p;}catch(e){error=e.message;}check(error===reason,reason);}
 const a=pair();
 await rejects(a.client.request('pause'),'handshake-required');
 const hello=a.client.connect();await a.flush();check((await hello).protocol===1&&a.client.status==='ready','handshake');
 await rejects(a.client.connect(),'invalid-connect-state');
 a.ready();await a.flush();check(a.client.getState().ready&&a.events.at(-1).event==='ready','ready event');
 const p=a.client.request('pause'),r=a.client.request('resume'),g=a.client.request('dispatch',{type:'tap'});await a.flush();
 check((await p).state.paused&&!(await r).state.paused&&(await g).accepted,'ordered calls');
 check(a.calls===3&&a.client.getState().pending==='greet','single dispatch');
 check(a.events.every((e,i)=>e.sequence===i+1),'ordered events');
 const bad=a.client.request('setVisible',{value:3});await a.flush();await rejects(bad,'invalid-params');
 check(a.client.status==='ready'&&a.calls===3,'ordinary error nonfatal');
 const foreign=JSON.stringify({session:'other_session_0123456789',payload:'{}'});
 check(!a.server.receive(foreign)&&!a.client.receive(foreign),'other session ignored');
 const invalid=JSON.stringify({session:'test_session_0123456789',payload:'{}',extra:true});
 check(!a.server.receive(invalid)&&!a.client.receive(invalid),'unexpected envelope fields rejected');
 const d=a.client.request('dispose');await a.flush();check((await d).state.disposed&&a.events.at(-1).event==='disposed','dispose');
 a.server.close();a.server.close();a.client.close();a.client.close();check(a.detached===1&&a.timers.size===0,'idempotent cleanup');
 await rejects(a.client.request('getState'),'closed');
 const b=pair('timeout_session_0123456789',{maxPending:2});
 const h=b.client.connect();await b.flush();await h;
 const one=b.client.request('pause'),two=b.client.request('resume');
 const oneCheck=rejects(one,'timeout'),twoCheck=rejects(two,'timeout');
 await rejects(b.client.request('getState'),'queue-full');
 await Promise.resolve();check(b.incoming.length===1&&b.timers.size===1,'only one active request');
 [...b.timers.values()][0]();await oneCheck;await twoCheck;
 check(b.client.status==='closed'&&b.errors[0]==='timeout'&&b.timers.size===0,'timeout closes entire channel');
 await b.flush();check(b.calls===1&&b.client.status==='closed','late response ignored; no retry');b.server.close();
 const c=pair('invalid_session_0123456789');
 const hc=c.client.connect();await c.flush();await hc;
 const q=c.client.request('getState'),qc=rejects(q,'invalid-result');await Promise.resolve();
 c.client.receive(JSON.stringify({session:'invalid_session_0123456789',payload:JSON.stringify({version:1,id:'req-999',type:'result',ok:true,value:{}})}));await qc;
 check(c.client.status==='closed'&&c.timers.size===0,'wrong correlation fails closed');c.server.close();
 const e=pair('events_session_0123456789');
 const he=e.client.connect();await e.flush();await he;
 e.ready();const valid=e.out[0];await e.flush();check(e.client.getState().revision===1,'first event');
 check(!e.client.receive(valid)&&e.errors[0]==='invalid-event','duplicate event closes');e.server.close();
 const f=pair('close_session_0123456789');
 const hf=f.client.connect();await f.flush();await hf;
 const pending=f.client.request('getState'),pc=rejects(pending,'closed');await Promise.resolve();f.client.close();await pc;
 check(f.timers.size===0&&f.detached===0,'client close does not own server');
 f.server.close();check(f.detached===1,'endpoint detached');
}
test('FMC155 asynchronous native channel isolation and lifecycle',async()=>exercise(createFmcNativeEndpoint,createFmcNativeClient,(ok,label)=>assert.ok(ok,label)));
