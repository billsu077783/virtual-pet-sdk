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
        const canvas=document.querySelector(p.selector||'#stage canvas'),gl=canvas?.getContext('webgl2');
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
  profile=await mkdtemp(join(tmpdir(),'pet-chrome-'));
  const candidates=[process.env.CHROME_BIN,'/usr/bin/google-chrome','/usr/bin/google-chrome-stable','/usr/bin/chromium','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean);
  let executable;for(const candidate of candidates){try{await access(candidate);executable=candidate;break;}catch{}}
  assert.ok(executable,'Chrome/Chromium missing; set CHROME_BIN');
  chrome=spawn(executable,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+profile,'--window-size=1024,900','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','about:blank'],{stdio:['ignore','ignore','pipe']});
  chrome.stderr.on('data',x=>{stderr=(stderr+x).slice(-12000);});
  chrome.on('error',e=>report.errors.push(String(e)));
  const port=await waitFor(async()=>{try{return Number((await readFile(join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0]);}catch{return null;}},'Chrome DevTools');
  const targets=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
  const target=targets.find(t=>t.type==='page');assert.ok(target?.webSocketDebuggerUrl);
  ws=new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res,rej)=>{ws.addEventListener('open',res,{once:true});ws.addEventListener('error',rej,{once:true});});
  ws.addEventListener('message',event=>{
    const m=JSON.parse(event.data);
    if(m.id){const p=pending.get(m.id);if(!p)return;pending.delete(m.id);clearTimeout(p.timer);if(m.error)p.rej(Error(JSON.stringify(m.error)));else p.res(m.result);}
    else if(m.method==='Runtime.exceptionThrown')report.errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);
  });
  await cdp('Runtime.enable');await cdp('Page.enable');
  await cdp('Page.addScriptToEvaluateOnNewDocument',{source:probe});
  await cdp('Page.navigate',{url});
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
  await cdp('Emulation.clearDeviceMetricsOverride');
  await cdp('Page.navigate',{url:url+'comparison.html'});
  await waitFor(async()=>{try{return (await status())==='ready';}catch{return false;}},'comparison ready',30000);
  await waitFor(async()=>Number(await evaluate("document.querySelector('#status').dataset.frames||0"))>2,'comparison rendered');
  check('comparison two independent canvases',await evaluate("document.querySelectorAll('.view canvas').length===2"),null);
  const a=await sample();check('E1 baseline visible',a.opaque>8,a);
  await evaluate("__petProbe.selector='#stage-b canvas'");
  const b=await sample();check('E2 Blender GLB visible',b.opaque>8,b);
  check('comparison reports triangle counts',await evaluate("document.querySelector('#metrics-a').textContent.includes('triangles')&&document.querySelector('#metrics-b').textContent.includes('triangles')"),null);
  await click('[data-action="still"]');await delay(200);
  check('E2 comparison version',await evaluate("document.querySelector('h1').textContent.includes('E1/E2')"),null);
  check('E1 and E2 mesh files loaded',await evaluate("['dragon-e1.glb','dragon-e2.glb'].every(n=>performance.getEntriesByType('resource').some(r=>r.name.includes(n)))"),null);
  await click('#focus-d1');await delay(250);check('E2 focus mode',await evaluate("document.body.classList.contains('focus-d1')"),null);await screenshot('e2-focus');await click('#focus-d1');
  await screenshot('comparison-front');
  await click('[data-angle="1.571"]');await delay(400);await screenshot('comparison-side');
  await click('[data-angle="3.142"]');await delay(400);await screenshot('comparison-back');
  await click('[data-angle="0"]');await click('[data-action="jump"]');await delay(300);await screenshot('comparison-jump');
  await click('[data-action="idle"]');
  await evaluate("(()=>{const input=document.querySelector('#reference-file');const data=new DataTransfer();data.items.add(new File([Uint8Array.of(137,80,78,71,13,10,26,10)],'local.png',{type:'image/png'}));input.files=data.files;input.dispatchEvent(new Event('change'));})()");
  check('local reference uses browser blob URL',await evaluate("document.querySelector('#reference-image').src.startsWith('blob:')&&!document.querySelector('#reference-image').hidden"),null);
  await click('#clear-reference');check('local reference clears',await evaluate("document.querySelector('#reference-image').hidden&&!document.querySelector('#reference-image').hasAttribute('src')"),null);
  await cdp('Page.navigate',{url:url+'comparison-de1.html'});
  await waitFor(async()=>{try{return (await status())==='ready';}catch{return false;}},'archived D1/E1 ready',30000);
  check('archived D1/E1 available',await evaluate("document.querySelector('h1').textContent.includes('D1/E1')"),null);
  await cdp('Page.navigate',{url:url+'comparison-cd1.html'});
  await waitFor(async()=>{try{return (await status())==='ready';}catch{return false;}},'archived C1/D1 ready',30000);
  check('archived C1/D1 available',await evaluate("document.querySelector('h1').textContent.includes('C1/D1')"),null);
  await cdp('Page.navigate',{url:url+'comparison-bc1.html'});
  await waitFor(async()=>{try{return (await status())==='ready';}catch{return false;}},'archived B2/C1 ready',30000);
  check('archived B2/C1 available',await evaluate("document.querySelector('h1').textContent.includes('B2/C1')"),null);
  await cdp('Page.navigate',{url:url+'comparison-ab2.html'});
  await waitFor(async()=>{try{return (await status())==='ready';}catch{return false;}},'archived A2/B2 ready',30000);
  check('archived A2/B2 available',await evaluate("document.querySelector('h1').textContent.includes('A2/B2')"),null);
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
