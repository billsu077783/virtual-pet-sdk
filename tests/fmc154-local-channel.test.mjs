import test from 'node:test';
import assert from 'node:assert/strict';
import {createFmcTransport} from '../packages/pet-core/src/fmc/fmc153-transport.mjs';
import {createFmcLocalChannel} from '../apps/pet-lab/src/fmc154-local-channel.mjs';
function exercise(createFmcLocalChannel,createFmcTransport,assert){
 let state={version:1,revision:0,ready:false,loading:false,disposed:false,visible:true,paused:false,autonomous:true,profile:null,time:0,mode:null,pending:null,posture:null,phase:null},listener,release=0,seen=[];
 const publish=(type='state')=>listener?.({type,state:{...state}});
 const host={getState:()=>({...state}),subscribe(fn){listener=fn;return ()=>{listener=null;release++;};},pause(){state.paused=true;publish();},resume(){state.paused=false;publish();},setVisible(v){state.visible=v;publish();},setAutonomous(v){state.autonomous=v;publish();},dispatch(){return false;},reset(){publish();},dispose(){state.disposed=true;state.ready=false;publish('disposed');}};
 const c=createFmcLocalChannel({host,createTransport:createFmcTransport,onEvent:e=>seen.push(e)});
 assert(c.getState().ready===false,'handshake');
 let bad=false;try{c.request('dispatch',{type:'tap'});}catch(e){bad=e.message==='not-ready';}assert(bad,'not ready');
 assert(c.request('pause').state.paused&&c.getState().paused,'pause');
 assert(!c.request('resume').state.paused,'resume');
 assert(!c.request('setAutonomous',{value:false}).state.autonomous,'auto');
 assert(!c.request('setVisible',{value:false}).state.visible,'visibility');
 state.ready=true;state.revision=1;publish('ready');assert(c.getState().revision===1,'unsolicited ready');
 assert(c.request('dispatch',{type:'tap'}).accepted===false,'dispatch reject');
 assert(c.request('getState').revision===1,'getState');
 assert(c.request('dispose').state.disposed,'dispose');
 assert(c.getState().disposed&&seen.at(-1).event==='disposed','dispose event');
 assert(seen.every((e,i)=>e.sequence===i+1)&&c.sequence===seen.length,'sequence');
 c.close();c.close();assert(release===1,'release once');
 bad=false;try{c.request('getState');}catch(e){bad=e.message==='channel closed';}assert(bad,'closed');
}
test('FMC154 loopback uses actual transport, correlates events and closes once',()=>exercise(createFmcLocalChannel,createFmcTransport,(ok,label)=>assert.ok(ok,label)));
