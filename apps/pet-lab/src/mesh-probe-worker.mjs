import {reduceGlb,TARGETS} from './mesh-probe-core.mjs';
self.onmessage=async event=>{try{const {buffer,target}=event.data;if(!TARGETS.includes(target))throw Error('无效档位');const result=await reduceGlb(buffer,target);self.postMessage({ok:true,...result},[result.buffer]);}catch(error){self.postMessage({ok:false,error:String(error)});}};
