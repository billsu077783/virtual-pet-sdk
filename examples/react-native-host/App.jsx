import React,{useEffect,useMemo,useRef,useState} from 'react';
import {AppState,Button,SafeAreaView,Text,View} from 'react-native';
import Surface from './Surface';
import {createFmcNativeClient} from './protocol/fmc155-native-channel.mjs';
import {newSession} from './session';
export default function App(){
 const session=useMemo(newSession,[]);
 const send=useRef(null),client=useRef(null),alive=useRef(true),visible=useRef(AppState.currentState!=='background'&&AppState.currentState!=='inactive');
 const [state,setState]=useState(null),[status,setStatus]=useState('Waiting for local page'),[connected,setConnected]=useState(false);
 const report=e=>{if(alive.current)setStatus(String(e?.message??e));};
 const command=(method,params={})=>client.current?.request(method,params).then(value=>{if(alive.current&&value.state)setState(value.state);}).catch(report);
 function receive(raw){
  if(!alive.current)return;
  if(raw==='FMC_READY:'+session&&!client.current&&send.current){
   const c=createFmcNativeClient({session,send:raw=>send.current(raw),onEvent:e=>{if(alive.current)setState(e.state);},onError:e=>{if(alive.current){setConnected(false);report(e);}}});
   client.current=c;
   c.connect().then(h=>{if(!alive.current)return;setState(h.state);setConnected(true);setStatus('Protocol v1 connected');return c.request('setVisible',{value:visible.current});}).catch(report);
  }else client.current?.receive(raw);
 }
 useEffect(()=>{
  alive.current=true;
  const startup=setTimeout(()=>{if(!client.current)report('Local page handshake timeout');},30000);
  const sub=AppState.addEventListener('change',next=>{visible.current=next==='active';if(client.current?.status==='ready'&&!client.current.getState()?.disposed)command('setVisible',{value:visible.current});});
  return()=>{alive.current=false;clearTimeout(startup);sub.remove();client.current?.close();client.current=null;};
 },[]);
 const live=connected&&!state?.disposed,ready=live&&state?.ready;
 return <SafeAreaView style={{flex:1,backgroundColor:'#edf2ef'}}><View style={{flex:1}}><Surface session={session} onMessage={receive} onSend={s=>{send.current=s;}} onError={report}/></View>
 <Text>{status} · {state?.mode??'no model'}</Text><View style={{flexDirection:'row',flexWrap:'wrap'}}>
 {['tap','pet','rest','sleep','wake','stop'].map(type=><Button key={type} title={type} disabled={!ready} onPress={()=>command('dispatch',{type})}/>)}
 {['pause','resume','reset','dispose'].map(method=><Button key={method} title={method} disabled={!live||(method==='reset'&&!ready)} onPress={()=>command(method)}/>)}
 </View></SafeAreaView>;
}
