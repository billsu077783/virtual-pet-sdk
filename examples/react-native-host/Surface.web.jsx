import React,{useEffect,useRef} from 'react';
export default function Surface({session,onMessage,onSend}){
 const ref=useRef(null),callbacks=useRef({onMessage,onSend});callbacks.current={onMessage,onSend};
 useEffect(()=>{
  const origin=window.location.origin;
  const receive=e=>{if(e.origin===origin&&e.source===ref.current?.contentWindow&&typeof e.data==='string')callbacks.current.onMessage(e.data);};
  window.addEventListener('message',receive);
  callbacks.current.onSend(raw=>{if(!ref.current?.contentWindow)throw Error('iframe unavailable');ref.current.contentWindow.postMessage(raw,origin);});
  return()=>window.removeEventListener('message',receive);
 },[]);
 const url=new URL('./pet/fmc156.html',document.baseURI);
 url.searchParams.set('mode','web');url.searchParams.set('session',session);
 return <iframe ref={ref} title="Virtual pet" sandbox="allow-scripts allow-same-origin" src={url.href} style={{width:'100%',height:'100%',border:0,background:'transparent'}}/>;
}
