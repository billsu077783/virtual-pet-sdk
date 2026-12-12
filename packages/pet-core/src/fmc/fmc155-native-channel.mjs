// Platform-neutral asynchronous native-channel building blocks.
// The trusted platform binds the channel to a local document/instance. The session
// identifier prevents stale delivery, but is NOT authentication or an origin check.
import {createFmcTransport} from './fmc153-transport.mjs';
const LIMIT=16384, METHODS=['getState','dispatch','setVisible','setAutonomous','pause','resume','reset','dispose'];
const EVENTS=['loading','ready','error','state','disposed'];
const STATE_KEYS=['version','revision','ready','loading','disposed','visible','paused','autonomous','profile','time','mode','pending','posture','phase'];
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const exact=(x,keys)=>record(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const sessionValid=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{16,128}$/.test(s);
const wrap=(session,payload)=>JSON.stringify({session,payload});
function unwrap(raw,session){
 if(typeof raw!=='string'||raw.length>LIMIT)return null;
 try{const x=JSON.parse(raw);return exact(x,['session','payload'])&&x.session===session&&typeof x.payload==='string'?x.payload:null;}catch{return null;}
}
const enumOrNull=(x,values)=>x===null||values.includes(x);
function validState(s){
 const modes=['idle','greet','returning','pet','curious','nudge','rest','sleep','wake'];
 return exact(s,STATE_KEYS)&&s.version===1&&Number.isSafeInteger(s.revision)&&s.revision>=0&&
 ['ready','loading','disposed','visible','paused','autonomous'].every(k=>typeof s[k]==='boolean')&&
 typeof s.time==='number'&&Number.isFinite(s.time)&&s.time>=0&&
 enumOrNull(s.profile,['fmc128','fmc140','fmc144'])&&enumOrNull(s.mode,modes)&&enumOrNull(s.pending,modes)&&
 enumOrNull(s.posture,['sit','supine','sideLie','prone'])&&enumOrNull(s.phase,['enter','hold','exit','done']);
}
const safeCallback=(fn,value)=>{try{fn(value);}catch{}};
function optionsValid(session,send){if(!sessionValid(session)||typeof send!=='function')throw new TypeError('valid session and trusted send required');}
export function createFmcNativeEndpoint({host,session,send,onError=()=>{}}={}){
 optionsValid(session,send);
 let closed=false,wire;
 function close(){if(closed)return;closed=true;wire?.close();}
 function deliver(payload){
  if(closed)return;
  try{send(wrap(session,payload));}catch{close();safeCallback(onError,'send-failed');}
 }
 wire=createFmcTransport({host,send:deliver});
 return Object.freeze({receive(raw){
  if(closed)return false;
  const payload=unwrap(raw,session);if(payload===null)return false;
  deliver(wire.receive(payload));return !closed;
 },close,get closed(){return closed;}});
}
export function createFmcNativeClient({session,send,timeoutMs=5000,maxPending=32,onEvent=()=>{},onError=()=>{},setTimer=setTimeout,clearTimer=clearTimeout}={}){
 optionsValid(session,send);
 if(!Number.isInteger(timeoutMs)||timeoutMs<1||timeoutMs>60000||!Number.isInteger(maxPending)||maxPending<1||maxPending>128)throw new RangeError('invalid channel limits');
 let phase='new',counter=0,sequence=0,state=null,active=null,scheduled=false;
 const queue=[];
 function close(reason='closed'){
  if(phase==='closed')return;
  phase='closed';const error=new Error(reason);
  if(active){clearTimer(active.timer);active.reject(error);active=null;}
  for(const q of queue.splice(0))q.reject(error);
  if(reason!=='closed')safeCallback(onError,reason);
 }
 function schedule(){
  if(scheduled||phase==='closed')return;scheduled=true;
  Promise.resolve().then(()=>{scheduled=false;pump();});
 }
 function pump(){
  if(active||!queue.length||phase==='closed')return;
  const q=queue.shift();active=q;
  q.timer=setTimer(()=>close('timeout'),timeoutMs);
  try{send(wrap(session,q.raw));}catch{close('send-failed');}
 }
 function enqueue(method,params){
  if(queue.length+(active?1:0)>=maxPending)return Promise.reject(new Error('queue-full'));
  if(counter>=999999999999999)return Promise.reject(new Error('id-exhausted'));
  const id='req-'+(++counter);let raw;
  try{raw=JSON.stringify({version:1,id,type:'command',method,params});}catch{return Promise.reject(new Error('invalid-params'));}
  if(raw.length>4096)return Promise.reject(new Error('invalid-message'));
  return new Promise((resolve,reject)=>{queue.push({id,method,raw,resolve,reject,timer:null});schedule();});
 }
 function connect(){
  if(phase!=='new')return Promise.reject(new Error('invalid-connect-state'));
  phase='connecting';
  return enqueue('hello',{}).then(value=>value,error=>{close('handshake-failed');throw error;});
 }
 function request(method,params={}){
  if(phase!=='ready')return Promise.reject(new Error(phase==='closed'?'closed':'handshake-required'));
  if(!METHODS.includes(method))return Promise.reject(new Error('unknown-method'));
  return enqueue(method,params);
 }
 function receive(raw){
  if(phase==='closed')return false;
  const payload=unwrap(raw,session);if(payload===null)return false;
  let m;try{m=JSON.parse(payload);}catch{close('invalid-response');return false;}
  if(!record(m)||m.version!==1){close('invalid-response');return false;}
  if(m.type==='event'){
   const keys=['version','id','type','sequence','event','state',...(Object.hasOwn(m,'code')?['code']:[])];
   if((phase!=='ready'&&phase!=='connecting')||!exact(m,keys)||m.id!==null||m.sequence!==sequence+1||!EVENTS.includes(m.event)||!validState(m.state)||(Object.hasOwn(m,'code')&&!['load-failed','dispose-failed'].includes(m.code))){
    close('invalid-event');return false;
   }
   sequence=m.sequence;state=Object.freeze(m.state);safeCallback(onEvent,Object.freeze({...m,state}));return true;
  }
  if(!active||m.id!==active.id||m.type!=='result'||typeof m.ok!=='boolean'||!exact(m,['version','id','type','ok',m.ok?'value':'error'])){
   close('invalid-result');return false;
  }
  const q=active;
  if(m.ok){
   let next;
   if(q.method==='hello'){
    if(!exact(m.value,['protocol','methods','state'])||m.value.protocol!==1||!Array.isArray(m.value.methods)||m.value.methods.length!==METHODS.length||!METHODS.every((v,i)=>m.value.methods[i]===v)){close('invalid-handshake');return false;}
    next=m.value.state;
   }else if(q.method==='getState')next=m.value;
   else{
    if(!exact(m.value,q.method==='dispatch'?['accepted','state']:['state'])||(q.method==='dispatch'&&typeof m.value.accepted!=='boolean')){close('invalid-result');return false;}
    next=m.value.state;
   }
   if(!validState(next)){close('invalid-state');return false;}
   state=Object.freeze(next);
   if(q.method==='hello')phase='ready';
  }else if(typeof m.error!=='string'||!/^[a-z-]{1,64}$/.test(m.error)){close('invalid-result');return false;}
  active=null;clearTimer(q.timer);
  if(m.ok)q.resolve(m.value);else q.reject(new Error(m.error));
  schedule();return true;
 }
 return Object.freeze({connect,request,receive,close:()=>close(),getState:()=>state,get status(){return phase;}});
}
