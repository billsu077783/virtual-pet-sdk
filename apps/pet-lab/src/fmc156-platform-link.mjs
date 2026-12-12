// Platform must enforce trusted local page/navigation and instance lifetime.
export function bindFmcPlatformLink({window:win,session,mode,receive}){
 if(!/^[A-Za-z0-9_-]{16,128}$/.test(session??'')||typeof receive!=='function')throw Error('invalid session');
 if(mode==='native'||mode==='rn'){
  const bridge=mode==='rn'?win.ReactNativeWebView:win.FmcBridge;
  if(typeof bridge?.postMessage!=='function'||Object.hasOwn(win,'fmcReceive'))throw Error('native channel unavailable');
  const send=raw=>bridge.postMessage(raw),handler=raw=>typeof raw==='string'&&receive(raw);
  Object.defineProperty(win,'fmcReceive',{value:handler,configurable:true});
  return {send,ready:()=>send('FMC_READY:'+session),close(){if(win.fmcReceive===handler)delete win.fmcReceive;}};
 }
 if(mode==='web'&&win.parent!==win&&win.location.origin!=='null'){
  const origin=win.location.origin,parent=win.parent;
  const listener=e=>{if(e.source===parent&&e.origin===origin&&typeof e.data==='string')receive(e.data);};
  win.addEventListener('message',listener);
  const send=raw=>parent.postMessage(raw,origin);
  return {send,ready:()=>send('FMC_READY:'+session),close(){win.removeEventListener('message',listener);}};
 }
 throw Error('invalid mode');
}
