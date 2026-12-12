// Local ordered loopback; same serialized messages as a future native channel, no native transport yet.
export function createFmcLocalChannel({host,createTransport,onEvent=()=>{}}){
 let counter=0,sequence=0,closed=false,active=false,state=null;
 const wire=createTransport({host,send(raw){
  const e=JSON.parse(raw);
  if(e.version!==1||e.type!=='event'||e.id!==null||e.sequence!==sequence+1)throw Error('invalid event sequence');
  sequence=e.sequence;state=e.state;onEvent(e);
 }});
 function request(method,params={}){
  if(closed)throw Error('channel closed');
  if(active)throw Error('channel request is reentrant');
  active=true;
  try{
   const id='req-'+(++counter);
   const r=JSON.parse(wire.receive(JSON.stringify({version:1,id,type:'command',method,params})));
   if(r.version!==1||r.id!==id||r.type!=='result'||typeof r.ok!=='boolean')throw Error('invalid protocol result');
   if(!r.ok)throw Error(r.error);
   if(method==='getState')state=r.value;else if(r.value?.state)state=r.value.state;
   return r.value;
  }finally{active=false;}
 }
 try{const h=request('hello');if(h.protocol!==1||!Array.isArray(h.methods))throw Error('invalid handshake');}
 catch(e){wire.close();throw e;}
 return Object.freeze({request,getState:()=>state,get sequence(){return sequence;},close(){if(closed)return;closed=true;wire.close();}});
}
