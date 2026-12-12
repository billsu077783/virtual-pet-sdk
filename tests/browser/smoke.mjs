import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtemp, readFile, writeFile, mkdir, rm, access } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, sep, extname, join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const dist=resolve('apps/pet-lab/dist'), artifacts=resolve('tests/browser/artifacts');
await mkdir(artifacts,{recursive:true});
const report={browser:null,checks:[],errors:[],mode:'Chromium headless, SwiftShader; simulated visibility/BFCache events'};
let server,chrome,profile,ws,stderr='',nextId=0;
const pending=new Map();
async function waitFor(fn,label,timeout=15000){
  const deadline=Date.now()+timeout; let last;
  while(Date.now()<deadline){last=await fn();if(last)return last;await delay(100);}
  throw Error('Timed out: '+label+' (last='+JSON.stringify(last)+')');
}
function check(name,ok,detail){assert.ok(ok,name+': '+JSON.stringify(detail));report.checks.push({name,detail});console.log('PASS '+name);}
async function cdp(method,params={}){
  const id=++nextId;
  return new Promise((res,rej)=>{
    const timer=setTimeout(()=>{pending.delete(id);rej(Error('CDP timeout: '+method));},15000);
    pending.set(id,{res,rej,timer});ws.send(JSON.stringify({id,method,params}));
  });
}
async function evaluate(expression){
  const r=await cdp('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});
  if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);
  return r.result.value;
}
const probe=String.raw`
(()=>{
  const p=window.__petProbe={pending:new Set(),frames:0,draws:0,sample:null,wantSample:false};
  const request=window.requestAnimationFrame.bind(window),cancel=window.cancelAnimationFrame.bind(window);
  for(const name of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
    const old=WebGL2RenderingContext.prototype[name];
    WebGL2RenderingContext.prototype[name]=function(...args){p.draws++;return old.apply(this,args);};
  }
  window.requestAnimationFrame=cb=>{
    let id=request(t=>{
      p.pending.delete(id);p.frames++;const before=p.draws;cb(t);
      if(p.wantSample&&p.draws>before){
        const canvas=document.querySelector('#stage canvas'),gl=canvas?.getContext('webgl2');
        if(gl&&!gl.isContextLost()){
          const pixel=new Uint8Array(4), w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
          let opaque=0,transparent=0,corner=0,center=null;
          for(let y=1;y<12;y++)for(let x=1;x<12;x++){
            gl.readPixels(Math.floor(w*x/12),Math.floor(h*y/12),1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
            if(pixel[3]>200)opaque++;if(pixel[3]<5)transparent++;
            if(x===6&&y===6)center=Array.from(pixel);
          }
          gl.readPixels(1,1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);corner=pixel[3];
          p.sample={opaque,transparent,corner,center,w,h};p.wantSample=false;
        }
      }
    });
    p.pending.add(id);return id;
  };
  window.cancelAnimationFrame=id=>{p.pending.delete(id);return cancel(id);};
})();`;
const status=()=>evaluate("document.querySelector('#status')?.textContent");
const state=()=>evaluate("({frames:__petProbe.frames,draws:__petProbe.draws,pending:__petProbe.pending.size,canvases:document.querySelectorAll('#stage canvas').length})");
const click=selector=>evaluate("document.querySelector("+JSON.stringify(selector)+").click()");
async function sample(){
  await evaluate('__petProbe.sample=null;__petProbe.wantSample=true');
  return waitFor(()=>evaluate('__petProbe.sample'),'rendered pixels');
}
async function stopped(label){
  const a=await state();await delay(350);const b=await state();
  check(label,a.draws===b.draws&&b.pending===0,{before:a,after:b});
}
async function advancing(label){
  const a=await state();const b=await waitFor(async()=>{const x=await state();return x.draws>a.draws?x:null;},label);
  check(label,b.canvases===1&&b.pending<=1,b);
}
async function screenshot(name){
  const shot=await cdp('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
  await writeFile(join(artifacts,name+'.png'),Buffer.from(shot.data,'base64'));
}
try{
  await access(join(dist,'index.html'));
  server=createServer(async(req,res)=>{
    try{
      const url=new URL(req.url,'http://127.0.0.1');const path=resolve(dist,'.'+(url.pathname==='/'?'/index.html':decodeURIComponent(url.pathname)));
      if(!path.startsWith(dist+sep)){res.writeHead(403).end();return;}
      const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8'};
      res.writeHead(200,{'Content-Type':types[extname(path)]||'application/octet-stream','Cache-Control':'no-store'}).end(await readFile(path));
    }catch{if(!res.headersSent)res.writeHead(404);res.end();}
  });
  await new Promise((res,rej)=>{server.once('error',rej);server.listen(0,'127.0.0.1',res);});
  const url='http://127.0.0.1:'+server.address().port+'/';
  const candidates=[process.env.CHROME_BIN,'/usr/bin/google-chrome','/usr/bin/google-chrome-stable','/usr/bin/chromium','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean);
  let executable;for(const candidate of candidates){try{await access(candidate);executable=candidate;break;}catch{}}
  assert.ok(executable,'Chrome/Chromium missing; set CHROME_BIN');
  let target, startupError;
  report.browserStartup=[];
  // Retry only browser launch/readiness, never a failed WebGL or application assertion.
  for(let attempt=1;attempt<=2;attempt++){
    profile=await mkdtemp(join(tmpdir(),'pet-chrome-'));
    const child=spawn(executable,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+profile,'--window-size=1024,900','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','about:blank'],{stdio:['ignore','ignore','pipe']});
    chrome=child;
    let launchError, exited=false, launchStderr='';
    child.stderr.on('data',x=>{launchStderr=(launchStderr+x).slice(-12000);stderr=(stderr+x).slice(-24000);});
    child.once('error',e=>{launchError=e;});
    const exit=new Promise(res=>child.once('close',(code,signal)=>{exited=true;res({code,signal});}));
    try{
      target=await waitFor(async()=>{
        if(launchError)throw launchError;
        if(exited||child.exitCode!==null||child.signalCode!==null)throw Error('Chromium exited before DevTools readiness');
        try{
          const port=Number((await readFile(join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0]);
          if(!Number.isInteger(port)||port<1||port>65535)return null;
          const response=await fetch('http://127.0.0.1:'+port+'/json/list',{signal:AbortSignal.timeout(2000)});
          if(!response.ok)return null;
          const targets=await response.json();
          return targets.find(t=>t.type==='page'&&t.webSocketDebuggerUrl)||null;
        }catch{return null;}
      },'Chrome DevTools page target (attempt '+attempt+')',45000);
      report.browserStartup.push({attempt,status:'ready'});
      console.log('Chromium DevTools ready on launch attempt '+attempt);
      break;
    }catch(error){
      startupError=error;
      report.browserStartup.push({attempt,status:'failed',error:String(error),stderr:launchStderr});
      console.warn('Chromium launch attempt '+attempt+' failed: '+String(error)+'\n'+launchStderr);
      if(!exited){child.kill();await Promise.race([exit,delay(2000)]);if(!exited){child.kill('SIGKILL');await Promise.race([exit,delay(2000)]);}}
      if(!exited)throw Error('Failed to terminate Chromium after startup failure');
      chrome=undefined;
      await rm(profile,{recursive:true,force:true,maxRetries:3,retryDelay:200});
      profile=undefined;
      if(attempt<2)await delay(500);
    }
  }
  if(!target)throw Error('Chromium startup failed after two attempts: '+String(startupError));
  ws=new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res,rej)=>{const timer=setTimeout(()=>rej(Error('CDP WebSocket handshake timeout')),15000);ws.addEventListener('open',()=>{clearTimeout(timer);res();},{once:true});ws.addEventListener('error',e=>{clearTimeout(timer);rej(e);},{once:true});});
  ws.addEventListener('message',event=>{
    const m=JSON.parse(event.data);
    if(m.id){const p=pending.get(m.id);if(!p)return;pending.delete(m.id);clearTimeout(p.timer);if(m.error)p.rej(Error(JSON.stringify(m.error)));else p.res(m.result);}
    else if(m.method==='Runtime.exceptionThrown')report.errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);
  });
  await cdp('Runtime.enable');await cdp('Page.enable');
  await cdp('Page.addScriptToEvaluateOnNewDocument',{source:probe});
  await cdp('Page.navigate',{url});
  await waitFor(async()=>await evaluate("document.body.dataset.ready==='true'&&document.body.dataset.profile==='synthetic'"),'product site ready');
  await advancing('product root actual Canvas draw');
  check('product root and side navigation',await evaluate("document.querySelectorAll('#nav [data-page]').length===11&&document.querySelectorAll('iframe').length===0&&document.querySelector('h1').textContent.includes('3D')"),null);
  await screenshot('product-overview');
  await click('[data-page=motion]');await waitFor(async()=>await evaluate("location.hash==='#motion'&&document.querySelectorAll('#controls [data-command]').length===13"),'motion page');
  check('product real-only controls gated',await evaluate("document.querySelector('[data-command=\"motion.wave\"]').disabled&&!document.querySelector('[data-command=\"motion.walk\"]').disabled"),null);
  await click('[data-command="motion.walk"]');check('product semantic call accepted',await evaluate("document.querySelector('#result').textContent.includes('已接受')"),null);
  await click('[data-lang=flutter]');check('product Flutter example follows command',await evaluate("document.querySelector('#code').textContent.includes('PetMotion.walk')"),null);
  await click('[data-page=expression]');await waitFor(async()=>await evaluate("document.querySelectorAll('#controls [data-command]').length===18"),'emotion page');
  await click('[data-command="emotion.clingy"]');check('product emotion accepted',await evaluate("document.querySelector('#result').textContent.includes('已接受')"),null);
  await click('[data-page=api]');await waitFor(async()=>await evaluate("document.querySelectorAll('.doc-table tbody tr').length===41"),'API catalog');
  check('product API rows and navigation preserve canvas',(await state()).canvases===1,null);
  await click('[data-page=lifecycle]');await waitFor(async()=>await evaluate("!!document.querySelector('[data-ui=hide]')"),'lifecycle page');
  await click('[data-ui=hide]');await stopped('product hide stops draw');await click('[data-ui=show]');await advancing('product show restores draw');
  await click('[data-page=multi]');await waitFor(async()=>await evaluate("!!document.querySelector('[data-ui=add-second]')"),'multi page');
  await click('[data-ui=add-second]');await waitFor(async()=>await evaluate("document.querySelectorAll('#stage canvas').length===2&&document.querySelector('#result').textContent.includes('已创建')"),'second instance');
  check('product two independent canvases',await evaluate("document.querySelectorAll('#stage canvas').length===2"),null);
  await click('[data-target=second][data-command="runtime.pause"]');check('product second command accepted',await evaluate("document.querySelector('#result').textContent.includes('已接受')"),null);
  await click('[data-ui=remove-second]');await waitFor(async()=> (await state()).canvases===1,'second instance disposed');
  await click('[data-page=lifecycle]');await waitFor(async()=>await evaluate("!!document.querySelector('[data-ui=dispose]')"),'dispose page');
  await click('[data-ui=dispose]');await stopped('product dispose stops draw');check('product removes canvas',(await state()).canvases===0,null);
  await click('#synthetic');await waitFor(async()=>await evaluate("document.body.dataset.ready==='true'"),'product remount');
  await evaluate("(()=>{const d=new DataTransfer();d.items.add(new File([new Uint8Array(24)],'invalid.glb'));const i=document.querySelector('#asset-file');i.files=d.files;i.dispatchEvent(new Event('change'));})()");
  await waitFor(async()=>await evaluate("document.querySelector('#result').textContent.includes('加载失败')"),'product invalid asset');
  check('product does not fall back silently',(await state()).canvases===0,null);
  await cdp('Page.navigate',{url:url+'lab.html'});
  await waitFor(async()=>{try{return (await status())?.includes('ready');}catch{return false;}},'Lab ready');
  report.browser=await evaluate('navigator.userAgent');
  const first=await sample();
  check('real WebGL2 draw and transparent background',first.opaque>8&&first.transparent>8&&first.corner===0,first);
  await screenshot('front');
  await click('[data-motion="walk"]');check('walk command',(await status()).includes('walk'),await status());await advancing('walk renders');
  await click('[data-motion="sleep"]');check('sleep command',(await status()).includes('sleep'),await status());
  await click('[data-motion="idle"]');
  await evaluate("(()=>{const r=document.querySelector('#rotation');r.value='3.142';r.dispatchEvent(new Event('input'));})()");
  await delay(900);const back=await sample();check('rotation produces visible back render',back.opaque>8,back);await screenshot('back');
  await evaluate("(()=>{const r=document.querySelector('#rotation');r.value='0';r.dispatchEvent(new Event('input'));})()");
  await delay(900);
  await evaluate("(()=>{const c=document.querySelector('#stage canvas'),r=c.getBoundingClientRect();c.dispatchEvent(new PointerEvent('pointerdown',{clientX:r.left+1,clientY:r.top+1,bubbles:true}));})()");
  check('transparent corner does not trigger hit',(await status()).includes('idle'),await status());
  const xy=await evaluate("(()=>{const r=document.querySelector('#stage canvas').getBoundingClientRect();return {x:r.left+r.width*.5,y:r.top+r.height*.5};})()");
  await cdp('Input.dispatchMouseEvent',{type:'mousePressed',x:xy.x,y:xy.y,button:'left',clickCount:1});
  await cdp('Input.dispatchMouseEvent',{type:'mouseReleased',x:xy.x,y:xy.y,button:'left',clickCount:1});
  await waitFor(async()=> (await status())?.includes('jump'),'character hit triggers jump');
  check('character hit triggers jump',true,await status());
  await waitFor(async()=> (await status())?.includes('idle'),'jump returns to idle');
  check('jump returns to idle',true,await status());
  const initialSize=await evaluate("document.querySelector('#stage canvas').width");
  await cdp('Emulation.setDeviceMetricsOverride',{width:420,height:800,deviceScaleFactor:1,mobile:false});
  await waitFor(async()=>{const w=await evaluate("document.querySelector('#stage canvas').width");return w!==initialSize&&w>0;},'resize');
  const small=await sample();check('resize renders at new size',small.w!==first.w&&small.opaque>8,small);
  await screenshot('mobile-viewport');
  await click('#pause');await stopped('manual pause stops frame loop');
  await evaluate("window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}));window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));");
  await stopped('BFCache simulation preserves manual pause');
  await click('#resume');await advancing('resume starts one loop');
  await evaluate("Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));");
  await stopped('simulated hidden document stops loop');
  await evaluate("delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));");
  await advancing('visible document resumes');
  await evaluate("window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}));");
  await stopped('simulated pagehide stops loop');
  await evaluate("window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));");
  await advancing('simulated pageshow resumes');
  const hasLoss=await evaluate("window.__lossExt=document.querySelector('#stage canvas').getContext('webgl2').getExtension('WEBGL_lose_context');Boolean(window.__lossExt)");
  assert.ok(hasLoss,'WEBGL_lose_context unavailable');
  await evaluate('__lossExt.loseContext()');
  await waitFor(async()=> (await status())?.includes('contextlost'),'context lost event');
  await stopped('actual WebGL context loss stops loop');
  await delay(400);await evaluate('__lossExt.restoreContext()');
  await waitFor(async()=> (await status())?.includes('contextrestored'),'context restored event',20000);
  const restored=await sample();check('actual context restore renders again',restored.opaque>8,restored);
  await evaluate("for(let i=0;i<12;i++)document.querySelector('#reset').click();");
  await waitFor(async()=> (await status())?.includes('ready'),'remount ready');
  await advancing('12 remounts keep one canvas and loop');
  const remounted=await sample();check('remount renders',remounted.opaque>8,remounted);
  await evaluate("window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:false}));");
  await stopped('dispose stops all frame callbacks');
  check('dispose removes canvas',(await state()).canvases===0,await state());
  await evaluate("window.__oldGetContext=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){return type==='webgl2'?null:window.__oldGetContext.call(this,type,...args)}");
  await click('#reset');check('WebGL initialization failure reports error',(await status()).includes('初始化失败'),await status());
  check('failed initialization leaves no canvas',(await state()).canvases===0,await state());
  await evaluate("HTMLCanvasElement.prototype.getContext=window.__oldGetContext");
  await click('#reset');await waitFor(async()=> (await status())?.includes('ready'),'recover from unsupported context');
  await advancing('recover after failed initialization');await screenshot('recovered');
  await cdp('Page.navigate',{url:url+'fmc164.html'});
  await waitFor(async()=> (await status())==='ready synthetic','direct canvas ready');
  check('direct SDK canvas without iframe',await evaluate("document.querySelectorAll('#stage canvas').length===1&&document.querySelectorAll('iframe').length===0"),null);
  await advancing('direct SDK actual WebGL draw');
  const direct=await sample();check('direct SDK transparent canvas',direct.opaque>0&&direct.transparent>8&&direct.corner===0,direct);
  await click('#walk');check('direct semantic command accepted',(await status()).includes('accepted motion.walk'),await status());
  await click('#hide');await stopped('direct SDK hidden stops frame loop');
  await click('#show');await advancing('direct SDK show resumes');
  await click('#dispose');await stopped('direct SDK dispose stops loop');check('direct SDK removes canvas',(await state()).canvases===0,null);
  await click('#synthetic');await waitFor(async()=> (await status())==='ready synthetic','direct remount');await advancing('direct SDK remount');
  await evaluate("(()=>{const d=new DataTransfer();d.items.add(new File([new Uint8Array(24)],'invalid.glb'));const i=document.querySelector('#file');i.files=d.files;i.dispatchEvent(new Event('change'));})()");
  await waitFor(async()=> (await status())?.startsWith('load failed:'),'direct SDK rejects wrong real asset');check('no synthetic fallback on real error',(await state()).canvases===0,null);
  await cdp('Page.navigate',{url:url+'asset-review.html'});
  await waitFor(async()=>{try{return await evaluate("document.querySelector('#asset-status')?.textContent==='等待真实 GLB'&&!!document.querySelector('#asset-stage canvas')");}catch{return false;}},'asset intake viewer ready');
  check('asset viewer no fake model',await evaluate("document.querySelector('#asset-metrics').textContent===''"),null);
  await evaluate("(()=>{const d=new DataTransfer();d.items.add(new File([new Uint8Array(24)],'invalid.glb'));const i=document.querySelector('#asset-file');i.files=d.files;i.dispatchEvent(new Event('change'));})()");
  await waitFor(async()=>await evaluate("document.querySelector('#asset-status').textContent.includes('导入失败')"),'invalid GLB rejected');
  check('invalid local GLB rejected',true,null);
  await click('#clear-asset');check('asset intake resets',await evaluate("document.querySelector('#asset-status').textContent==='等待真实 GLB'"),null);
  await screenshot('asset-intake-empty');
  await cdp('Page.navigate',{url:url+'asset-compare.html'});
  await waitFor(async()=>{try{return await evaluate("document.querySelectorAll('.stage canvas').length===2&&Array.from(document.querySelectorAll('.status')).every(s=>s.textContent==='等待真实 GLB')");}catch{return false;}},'dual viewer ready');
  check('dual viewer no placeholder assets',await evaluate("Array.from(document.querySelectorAll('.metrics')).every(e=>e.textContent==='')"),null);
  await evaluate("(()=>{const d=new DataTransfer();d.items.add(new File([new Uint8Array(24)],'invalid.glb'));const i=document.querySelector('[data-slot=f2] input');i.files=d.files;i.dispatchEvent(new Event('change'));})()");
  await waitFor(async()=>await evaluate("document.querySelector('[data-slot=f2] .status').textContent.includes('导入失败')"),'dual invalid GLB rejected');
  check('dual viewer rejects invalid file independently',await evaluate("document.querySelector('[data-slot=f1] .status').textContent==='等待真实 GLB'"),null);
  await click('[data-slot=f2] [data-clear]');
  await click('[data-angle="3.1415926536"]');
  await evaluate("(()=>{const b=document.querySelector('#background');b.value='black';b.dispatchEvent(new Event('change'));})()");
  check('dual background applied to both panels',await evaluate("Array.from(document.querySelectorAll('.stage')).every(e=>e.dataset.bg==='black')"),null);
  await screenshot('dual-intake-empty');
  await cdp('Page.navigate',{url:url+'asset-compare.html?headprobe=1'});
  await waitFor(async()=>{try{return await evaluate("!document.querySelector('#head-motion').hidden&&document.querySelector('#head-play').disabled&&document.querySelectorAll('.stage canvas').length===2");}catch{return false;}},'head motion empty viewer');
  check('head controls disabled without real asset',await evaluate("document.querySelector('#ik-mode').disabled"),null);
  check('facial controls disabled without exact asset',await evaluate("document.querySelector('#face-enable').disabled&&document.querySelector('#face-preset').disabled&&document.querySelectorAll('#face-inputs input:disabled').length===12&&document.querySelector('#face-play').disabled&&document.querySelector('#face-time').disabled&&document.querySelector('#r2-style').disabled&&document.querySelectorAll('#r2-hand-inputs input:disabled').length===8&&document.querySelector('#r2-hand-reset').disabled"),null);
  check('both control panels default collapsed',await evaluate("!document.querySelector('#r2-panel').open&&!document.querySelector('#face-panel').open&&document.querySelector('#face-follow').value==='follow'&&document.querySelector('#face-follow').disabled"),null);
  const collapsedHeight=await evaluate("document.querySelector('#head-motion').getBoundingClientRect().height");
  await click('#r2-panel summary');await click('#face-panel summary');
  check('control panels expand independently',await evaluate("document.querySelector('#r2-panel').open&&document.querySelector('#face-panel').open"),null);
  check('expand reveals panel content',(await evaluate("document.querySelector('#head-motion').getBoundingClientRect().height"))>collapsedHeight,null);
  await click('#r2-panel summary');check('collapse one leaves other open',await evaluate("!document.querySelector('#r2-panel').open&&document.querySelector('#face-panel').open"),null);await click('#face-panel summary');
  const motionFixture=(()=>{
    const arrays=[new Float32Array([-1,-1,0,1,-1,0,0,1,0]),new Float32Array([0,.5,1]),new Float32Array([0,0,0,0,.3,0,0,0,0])];
    let offset=0;const views=arrays.map(a=>{const v={buffer:0,byteOffset:offset,byteLength:a.byteLength};offset+=a.byteLength;return v});
    const j={asset:{version:'2.0'},buffers:[{byteLength:offset}],bufferViews:views,accessors:[{bufferView:0,componentType:5126,count:3,type:'VEC3',min:[-1,-1,0],max:[1,1,0]},{bufferView:1,componentType:5126,count:3,type:'SCALAR',min:[0],max:[1]},{bufferView:2,componentType:5126,count:3,type:'VEC3'}],meshes:[{primitives:[{attributes:{POSITION:0}}]}],nodes:[{mesh:0,name:'fixture'}],scenes:[{nodes:[0]}],scene:0,animations:[{name:'Test clip',samplers:[{input:1,output:2,interpolation:'LINEAR'}],channels:[{sampler:0,target:{node:0,path:'translation'}}]}]};
    const raw=Buffer.from(JSON.stringify(j)),len=(raw.length+3)&~3;const b=Buffer.alloc(28+len+offset);b.write('glTF');b.writeUInt32LE(2,4);b.writeUInt32LE(b.length,8);b.writeUInt32LE(len,12);b.write('JSON',16);b.fill(32,20,20+len);raw.copy(b,20);b.writeUInt32LE(offset,20+len);b.writeUInt32LE(0x004e4942,24+len);let at=28+len;for(const a of arrays){Buffer.from(a.buffer).copy(b,at);at+=a.byteLength;}return b.toString('base64');
  })();
  await evaluate("(()=>{const b=Uint8Array.from(atob("+JSON.stringify(motionFixture)+"),c=>c.charCodeAt(0));const d=new DataTransfer();d.items.add(new File([b],'synthetic-animation.glb'));const i=document.querySelector('[data-slot=f2] input');i.files=d.files;i.dispatchEvent(new Event('change'));})()");
  await waitFor(async()=>await evaluate("!document.querySelector('#head-play').disabled&&document.querySelector('#head-clip').options.length===1"),'local animation fixture loaded');
  check('unverified animation fixture cannot activate IK',await evaluate("document.querySelector('#ik-mode').disabled"),null);
  check('unverified animation fixture cannot activate facial override',await evaluate("document.querySelector('#face-enable').disabled&&!document.querySelector('#face-enable').checked&&document.querySelector('#face-neutral').disabled&&document.querySelector('#r2-style').disabled&&document.querySelectorAll('#ik-mode option[data-r2]:disabled').length===16"),null);
  await click('#head-play');
  await waitFor(async()=>await evaluate("Number(document.querySelector('#head-time').value)>0.02"),'animation play progresses');
  await click('#face-panel summary');await click('#face-panel summary');
  check('collapse does not stop main playback',await evaluate("document.querySelector('#head-play').textContent==='暂停'"),null);
  await click('#head-play');
  const paused=await evaluate("document.querySelector('#head-time').value");await delay(200);
  check('animation pauses',paused===await evaluate("document.querySelector('#head-time').value"),null);
  await evaluate("(()=>{const t=document.querySelector('#head-time');t.value='.5';t.dispatchEvent(new Event('input'));})()");
  check('animation seek',await evaluate("Number(document.querySelector('#head-time').value)===.5"),null);
  await click('#head-rest');check('animation reset',await evaluate("Number(document.querySelector('#head-time').value)===0"),null);
  await click('#head-play');await click('[data-slot=f2] [data-clear]');
  check('animation clear releases controls',await evaluate("document.querySelector('#head-play').disabled&&document.querySelector('#head-clip').options.length===0&&document.querySelector('#face-enable').disabled"),null);
  await screenshot('head-motion-empty');
  await cdp('Page.navigate',{url:url+'mesh-probe.html'});
  await waitFor(async()=>{try{return await evaluate("document.querySelector('#probe-status')?.dataset.ready==='true'&&document.querySelector('#probe-status')?.textContent==='等待母版文件'&&document.querySelector('#generate')?.disabled");}catch{return false;}},'mesh probe ready');
  await evaluate("(()=>{const d=new DataTransfer();d.items.add(new File([new Uint8Array(24)],'invalid.glb'));const i=document.querySelector('#master');i.files=d.files;i.dispatchEvent(new Event('change'));})()");
  await waitFor(async()=>await evaluate("document.querySelector('#master').files.length===1&&!document.querySelector('#generate').disabled&&document.querySelector('#probe-status').textContent.includes('已选择文件')"),'mesh probe file selection handled');
  await click('#generate');
  await waitFor(async()=>await evaluate("document.querySelector('#probe-status').textContent.includes('文件大小与冻结母版不一致')"),'wrong master rejected');
  check('probe refuses wrong original',await evaluate("document.querySelector('#download').disabled"),null);
  await screenshot('mesh-probe-reject');
  await cdp('Page.navigate',{url:url+'fmc01.html'});
  await waitFor(async()=>{try{return await evaluate("document.querySelectorAll('#panel input[data-channel]').length===92");}catch{return false;}},'FMC diagnostic page ready');
  check('FMC controls locked before verified asset',await evaluate("Array.from(document.querySelectorAll('#panel input')).every(i=>i.disabled)&&document.querySelector('#scan-play').disabled&&document.querySelector('#gesture-play').disabled&&document.querySelector('#body-play').disabled&&document.querySelector('#unified-play').disabled"),null);
  await evaluate("(()=>{const d=new DataTransfer();d.items.add(new File([new Uint8Array(24)],'invalid.glb'));const i=document.querySelector('#asset');i.files=d.files;i.dispatchEvent(new Event('change'));})()");
  await waitFor(async()=> (await status())?.includes('拒绝加载'),'FMC rejects invalid file');
  check('FMC invalid file keeps controls locked',await evaluate("Array.from(document.querySelectorAll('#panel input')).every(i=>i.disabled)&&document.querySelector('#scan-play').disabled&&document.querySelector('#gesture-play').disabled&&document.querySelector('#body-play').disabled&&document.querySelector('#unified-play').disabled"),null);
  report.fmcPrivateProfiles=[];
  for(const [profileName,path,count] of [['base',process.env.FMC_BASE_GLB,78],['integrated',process.env.FMC_INTEGRATED_GLB,92],['bilateral',process.env.FMC_BILATERAL_GLB,92]]){
    if(!path){report.fmcPrivateProfiles.push({profile:profileName,status:'skipped: private asset path not supplied'});continue;}
    await access(resolve(path));
    await cdp('DOM.enable');
    const dom=await cdp('DOM.getDocument');
    const input=await cdp('DOM.querySelector',{nodeId:dom.root.nodeId,selector:'#asset'});
    await cdp('DOM.setFileInputFiles',{nodeId:input.nodeId,files:[resolve(path)]});
    await waitFor(async()=> (await status())?.includes('已绑定'),'FMC private '+profileName+' load',120000);
    check('FMC private '+profileName+' channel count',await evaluate("document.querySelectorAll('#panel input:not(:disabled)').length")==count,await status());
    const before=await state();
    await evaluate("(()=>{const i=document.querySelector('[data-channel=\"face.jaw\"]');i.value='.5';i.dispatchEvent(new Event('input'));const s=document.querySelector('#scan-channel');s.value='head.yaw';s.dispatchEvent(new Event('change'));const p=document.querySelector('#scan-phase');p.value='.75';p.dispatchEvent(new Event('input'));})()");
    check('FMC '+profileName+' scan preserves face',await evaluate("Number(document.querySelector('[data-channel=\"face.jaw\"]').value)===.5&&Number(document.querySelector('[data-channel=\"head.yaw\"]').value)===90"),null);
    check('FMC '+profileName+' real draw calls',(await state()).draws>before.draws,await state());
    await click('#scan-reset');
    check('FMC '+profileName+' reset isolates other channels',await evaluate("Number(document.querySelector('[data-channel=\"head.yaw\"]').value)===0&&Number(document.querySelector('[data-channel=\"face.jaw\"]').value)===.5"),null);
    if(profileName!=='base'){
      await evaluate("(()=>{const i=document.querySelector('[data-channel=\"extra.lip\"]');i.value='.5';i.dispatchEvent(new Event('input'));})()");
      check('FMC integrated supplemental control enabled',await evaluate("!document.querySelector('[data-channel=\"extra.lip\"]').disabled&&Number(document.querySelector('[data-channel=\"extra.lip\"]').value)===.5"),null);
    }
    check('FMC gesture exact candidate gate',await evaluate("document.querySelector('#gesture-play').disabled")===(profileName!=='bilateral'),null);
    check('FMC unified exact candidate gate',await evaluate("document.querySelector('#unified-play').disabled")===(profileName!=='bilateral'),null);
    if(profileName==='bilateral'){
      await evaluate("(()=>{const i=document.querySelector('[data-channel=\"R26H_posX_shoulder.x\"]');i.value='12';i.dispatchEvent(new Event('input'));const g=document.querySelector('#gesture-phase');g.value='.5';g.dispatchEvent(new Event('input'));})()");
      check('FMC gesture preserves manual face and owns only active arm',await evaluate("Number(document.querySelector('[data-channel=\"face.jaw\"]').value)===.5&&document.querySelector('[data-channel=\"R26H_posX_shoulder.x\"]').disabled&&!document.querySelector('[data-channel=\"R26H_negX_shoulder.x\"]').disabled&&document.querySelector('#psd-enable').disabled"),null);
      await evaluate("(()=>{const s=document.querySelector('#gesture-side');s.value='negX';s.dispatchEvent(new Event('change'));})()");
      check('FMC transition locks outgoing and incoming arms',await evaluate("document.querySelector('[data-channel=\\\"R26H_posX_shoulder.x\\\"]').disabled&&document.querySelector('[data-channel=\\\"R26H_negX_shoulder.x\\\"]').disabled"),null);
      await evaluate("(()=>{const p=document.querySelector('#body-phase');p.value='.5';p.dispatchEvent(new Event('input'));})()");
      check('FMC body owns leg but not face or inactive arm',await evaluate("document.querySelector('[data-channel=\\\"posX_hip.x\\\"]').disabled&&!document.querySelector('[data-channel=\\\"face.jaw\\\"]').disabled"),null);
      await click('#body-reset');
      check('FMC body releases leg after stop',await evaluate("!document.querySelector('[data-channel=\\\"posX_hip.x\\\"]').disabled"),null);
      await click('#gesture-stop');
      await evaluate("(()=>{const k=document.querySelector('#unified-kind');k.value='sit-breathe';k.dispatchEvent(new Event('change'));const p=document.querySelector('#unified-phase');p.value='.5';p.dispatchEvent(new Event('input'));})()");
      check('FMC unified scene owns independent time axes',await evaluate("document.querySelector('#body-play').disabled&&document.querySelector('#gesture-play').disabled&&document.querySelector('#unified-phase').value==='0.5'"),null);
      await click('#unified-stop');
      check('FMC unified stop restores independent time axes',await evaluate("!document.querySelector('#body-play').disabled&&!document.querySelector('#gesture-play').disabled"),null);
      await waitFor(async()=>await evaluate("!document.querySelector('[data-channel=\\\"R26H_posX_shoulder.x\\\"]').disabled"),'FMC gesture fade releases arm',5000);
      check('FMC gesture stop restores manual arm',await evaluate("!document.querySelector('[data-channel=\"R26H_posX_shoulder.x\"]').disabled&&Number(document.querySelector('[data-channel=\"R26H_posX_shoulder.x\"]').value)===12&&Number(document.querySelector('[data-channel=\"face.jaw\"]').value)===.5"),null);
    }
    await screenshot('fmc-'+profileName);
    report.fmcPrivateProfiles.push({profile:profileName,status:'pass'});
  }
  await cdp('Page.navigate',{url:url+'fmc152.html'});
  await waitFor(async()=>{try{return await evaluate("document.querySelector('#protocol')?.dataset.ready==='true'&&!!document.querySelector('#stage canvas')");}catch{return false;}},'FMC154 protocol handshake and canvas');
  check('FMC154 commands gated before verified model',await evaluate("document.querySelector('#state').dataset.ready==='false'&&[...document.querySelectorAll('#commands button')].every(b=>b.disabled)&&document.querySelector('#reset').disabled"),null);
  await click('#pause');check('FMC154 pause roundtrip',await evaluate("document.querySelector('#state').dataset.paused==='true'&&Number(document.querySelector('#protocol').dataset.sequence)>0"),null);
  await click('#resume');check('FMC154 resume roundtrip',await evaluate("document.querySelector('#state').dataset.paused==='false'"),null);
  await click('#auto');check('FMC154 autonomy roundtrip',await evaluate("document.querySelector('#state').dataset.autonomous==='false'&&!document.querySelector('#auto').checked"),null);
  await evaluate("(()=>{const d=new DataTransfer();d.items.add(new File([new Uint8Array(24)],'invalid.glb'));const i=document.querySelector('#file');i.files=d.files;i.dispatchEvent(new Event('change'));})()");
  await waitFor(async()=>await evaluate("document.querySelector('#status').textContent.includes('加载失败')&&document.querySelector('#state').dataset.loading==='false'"),'FMC154 invalid local asset rejected');
  check('FMC154 rejection preserves empty revision',await evaluate("document.querySelector('#state').dataset.ready==='false'&&document.querySelector('#state').dataset.revision==='0'"),null);
  report.fmc154Private= 'skipped: FMC144_GLB not supplied';
  if(process.env.FMC144_GLB){
    await access(resolve(process.env.FMC144_GLB));await cdp('DOM.enable');
    const dom=await cdp('DOM.getDocument');const input=await cdp('DOM.querySelector',{nodeId:dom.root.nodeId,selector:'#file'});
    await cdp('DOM.setFileInputFiles',{nodeId:input.nodeId,files:[resolve(process.env.FMC144_GLB)]});
    await waitFor(async()=>await evaluate("document.querySelector('#state').dataset.ready==='true'&&document.querySelector('#state').dataset.revision==='1'"),'FMC154 exact private model',120000);
    await advancing('FMC154 real model renders');
    await click('[data-event=tap]');await waitFor(async()=>await evaluate("document.querySelector('#state').textContent.includes('greet')"),'FMC154 greeting through protocol');
    await click('#reset');check('FMC154 reset through protocol',await evaluate("document.querySelector('#state').textContent.includes('idle')"),null);
    report.fmc154Private='pass';await screenshot('fmc154-private');
  }
  await click('#dispose');check('FMC154 dispose event and close',await evaluate("document.querySelector('#state').dataset.disposed==='true'&&document.querySelector('#protocol').dataset.ready==='false'&&!document.querySelector('#stage canvas')"),null);
  await stopped('FMC154 disposed frame callbacks');
  assert.deepEqual(report.errors,[],'uncaught browser errors');
  report.success=true;
}catch(e){
  report.success=false;report.errors.push(e.stack||String(e));console.error(e);
  if(ws?.readyState===1){try{await screenshot('failure');}catch{}}
  process.exitCode=1;
}finally{
  await writeFile(join(artifacts,'report.json'),JSON.stringify(report,null,2)+'\n');
  if(!report.success)await writeFile(join(artifacts,'chrome-stderr.txt'),stderr);
  if(ws)ws.close();if(chrome){chrome.kill();await delay(300);}
  if(server)await new Promise(res=>server.close(res));
  if(profile)await rm(profile,{recursive:true,force:true,maxRetries:3,retryDelay:200}).catch(()=>{});
}
