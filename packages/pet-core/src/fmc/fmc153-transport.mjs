// Experimental host-neutral JSON v1 transport; no renderer or asset access.
export function createFmcTransport({host,send}={}){
 if(!host||typeof host.subscribe!=='function'||typeof host.getState!=='function'||typeof send!=='function')throw new TypeError('host and send required');
 const commands=['hello','getState','dispatch','setVisible','setAutonomous','pause','resume','reset','dispose'];
 const simpleEvents=['tap','pet','rest','sleep','wake','stop'];
 const stateKeys=['version','revision','ready','loading','disposed','visible','paused','autonomous','profile','time','mode','pending','posture','phase'];
 const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
 const exact=(x,keys)=>record(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
 const snapshot=s=>Object.fromEntries(stateKeys.map(k=>[k,s[k]]));
 let closed=false,handshake=false,busy=false,lastId=0,sequence=0,delivering=false;
 const result=(id,ok,value)=>JSON.stringify(ok?{version:1,id,type:'result',ok,value}:{version:1,id,type:'result',ok,error:value});
 const reject=(id,code)=>result(id,false,code);
 const unsub=host.subscribe(e=>{
  if(closed||!handshake)return;
  delivering=true;
  try{send(JSON.stringify({version:1,id:null,type:'event',sequence:++sequence,event:e.type,state:snapshot(e.state),...(e.code?{code:e.code}:{})}));}catch{/* transport failure is isolated from host ownership */}finally{delivering=false;}
 });
 function receive(raw){
  if(typeof raw!=='string'||raw.length>4096)return reject(null,'invalid-message');
  let m;try{m=JSON.parse(raw);}catch{return reject(null,'invalid-message');}
  const id=record(m)&&typeof m.id==='string'&&/^req-[1-9]\d{0,14}$/.test(m.id)?m.id:null;
  if(!id||!exact(m,['version','id','type','method','params'])||m.type!=='command')return reject(id,'invalid-message');
  if(closed)return reject(id,'closed');
  if(busy||delivering)return reject(id,'reentrant');
  if(m.version!==1)return reject(id,'unsupported-version');
  const n=Number(id.slice(4));if(n<=lastId)return reject(id,'stale-id');lastId=n;
  if(!commands.includes(m.method))return reject(id,'unknown-method');
  const p=m.params;
  if(m.method==='dispatch'){
   if(!record(p)||!(simpleEvents.includes(p.type)&&exact(p,['type'])||p.type==='nudge'&&exact(p,['type','strength'])&&typeof p.strength==='number'&&Number.isFinite(p.strength)&&Math.abs(p.strength)<=1))return reject(id,'invalid-params');
  }else if(m.method==='setVisible'||m.method==='setAutonomous'){
   if(!exact(p,['value'])||typeof p.value!=='boolean')return reject(id,'invalid-params');
  }else if(!exact(p,[]))return reject(id,'invalid-params');
  if(!handshake&&m.method!=='hello')return reject(id,'handshake-required');
  if(handshake&&m.method==='hello')return reject(id,'already-handshaken');
  busy=true;
  try{
   if(m.method==='hello'){const state=snapshot(host.getState());handshake=true;return result(id,true,{protocol:1,methods:commands.slice(1),state});}
   const before=host.getState();
   if(m.method==='getState')return result(id,true,snapshot(before));
   if(before.disposed)return reject(id,'host-disposed');
   if((m.method==='dispatch'||m.method==='reset')&&!before.ready)return reject(id,'not-ready');
   let accepted;
   switch(m.method){
    case 'dispatch':accepted=host.dispatch(p);break;
    case 'setVisible':host.setVisible(p.value);break;
    case 'setAutonomous':host.setAutonomous(p.value);break;
    case 'pause':host.pause();break;
    case 'resume':host.resume();break;
    case 'reset':host.reset();break;
    case 'dispose':host.dispose();break;
   }
   return result(id,true,{...(m.method==='dispatch'?{accepted}:{}),state:snapshot(host.getState())});
  }catch{return reject(id,'command-failed');}finally{busy=false;}
 }
 return Object.freeze({receive,close(){if(closed)return;closed=true;unsub();}});
}
