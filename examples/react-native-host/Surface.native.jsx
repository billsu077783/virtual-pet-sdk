import React,{useEffect,useRef,useState} from 'react';
import {Text} from 'react-native';
import {Asset} from 'expo-asset';
import {WebView} from 'react-native-webview';
export default function Surface({session,onMessage,onSend,onError}){
 const ref=useRef(null),callbacks=useRef({onMessage,onSend,onError});
 callbacks.current={onMessage,onSend,onError};
 const [uri,setUri]=useState(null);
 useEffect(()=>{
  let active=true;
  Asset.fromModule(require('./assets/pet.html')).downloadAsync().then(asset=>{
   if(!active)return;
   const path=asset.localUri;
   if(!path||!path.startsWith('file://'))throw Error('Local packaged page unavailable');
   setUri(path+'?mode=rn&session='+encodeURIComponent(session));
  }).catch(e=>{if(active)callbacks.current.onError(e);});
  callbacks.current.onSend(raw=>{
   if(!active||!ref.current)throw Error('Native view unavailable');
   ref.current.injectJavaScript('window.fmcReceive('+JSON.stringify(raw)+');true;');
  });
  return()=>{active=false;};
 },[session]);
 if(!uri)return <Text>Preparing local bundled pet</Text>;
 const base=uri.split('?')[0];
 return <WebView ref={ref} source={{uri}} originWhitelist={['*']}
  onShouldStartLoadWithRequest={r=>r.url===uri||r.url===base||r.url==='about:blank'}
  onMessage={e=>{if(e.nativeEvent.url===uri||e.nativeEvent.url===base)callbacks.current.onMessage(e.nativeEvent.data);}}
  onError={e=>callbacks.current.onError(e.nativeEvent.description)}
  javaScriptEnabled allowFileAccess allowingReadAccessToURL={base}
  allowFileAccessFromFileURLs={false} allowUniversalAccessFromFileURLs={false}
  mixedContentMode="never" javaScriptCanOpenWindowsAutomatically={false} setSupportMultipleWindows={false}
  style={{backgroundColor:'transparent'}}/>;
}
