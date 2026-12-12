// Actual framework bundle smoke, no private assets, Chromium software WebGL.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createServer} from 'node:http';
import {mkdtemp,readFile,rm,access} from 'node:fs/promises';
import {resolve,join,extname,sep} from 'node:path';
import {tmpdir} from 'node:os';
import {setTimeout as sleep} from 'node:timers/promises';
const root=resolve(process.argv[2]),profile=await mkdtemp(join(tmpdir(),'fmc-web-host-'));
let browser,ws,server,diagnose;const errors=[],consoleErrors=[],httpErrors=[];
const mime={'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.css':'text/css','.wasm':'application/wasm','.json':'application/json','.png':'image/png','.ttf':'font/ttf','.woff2':'font/woff2'};
async function wait(fn,why,ms=60000){const end=Date.now()+ms;let last;while(Date.now()<end){try{last=await fn();if(last)return last;}catch(e){last=String(e);}await sleep(200);}throw Error(why+': '+JSON.stringify(last));}
try{
 server=createServer(async(req,res)=>{try{const u=new URL(req.url,'http://localhost'),p=resolve(root,'.'+(u.pathname==='/'?'/index.html':decodeURIComponent(u.pathname)));if(!p.startsWith(root+sep))return res.writeHead(403).end();res.writeHead(200,{'Content-Type':mime[extname(p)]??'application/octet-stream','Cache-Control':'no-store'}).end(await readFile(p));}catch{if(!res.headersSent)res.writeHead(404);res.end();}});
 await new Promise((ok,bad)=>{server.once('error',bad);server.listen(0,'127.0.0.1',ok);});
 let bin;for(const p of [process.env.CHROME_BIN,'/usr/bin/google-chrome','/usr/bin/google-chrome-stable','/usr/bin/chromium'].filter(Boolean)){try{await access(p);bin=p;break;}catch{}}
 assert.ok(bin,'Chromium unavailable');
 browser=spawn(bin,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--remote-debugging-port=0','--user-data-dir='+profile,'--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--window-size=1024,900','about:blank'],{stdio:'ignore'});
 const target=await wait(async()=>{const port=(await readFile(join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0];const list=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();return list.find(x=>x.type==='page');},'Chrome startup');
 ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((ok,bad)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',bad,{once:true});});
 let seq=0;const pending=new Map();
 ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){const p=pending.get(m.id);pending.delete(m.id);clearTimeout(p.timer);m.error?p.bad(Error(JSON.stringify(m.error))):p.ok(m.result);}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description??m.params.exceptionDetails.text);else if(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error')consoleErrors.push(m.params.args.map(a=>a.value??a.description).join(' '));else if(m.method==='Network.loadingFailed')httpErrors.push(m.params.errorText);else if(m.method==='Network.responseReceived'&&m.params.response.status>=400)httpErrors.push(m.params.response.status+' '+m.params.response.url);});
 const cdp=(method,params={})=>new Promise((ok,bad)=>{const id=++seq,timer=setTimeout(()=>{pending.delete(id);bad(Error('timeout '+method));},15000);pending.set(id,{ok,bad,timer});ws.send(JSON.stringify({id,method,params}));});
 const evaluate=async expression=>{const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.text);return r.result.value;};
 await cdp('Runtime.enable');await cdp('Page.enable');await cdp('Network.enable');
 diagnose=async()=>({page:await evaluate(`({url:location.href,title:document.title,text:document.body?.innerText?.slice(0,2000),canvases:window.__fmcCanvases?.().map(c=>({width:c.width,height:c.height,rect:c.getBoundingClientRect().toJSON()})),draws:window.__fmcDraws,iframes:document.querySelectorAll('iframe').length})`),errors,consoleErrors,httpErrors});
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:`window.__fmcDraws=0;for(const k of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){const old=WebGL2RenderingContext.prototype[k];WebGL2RenderingContext.prototype[k]=function(...a){if(this.canvas?.getAttribute?.('aria-label')==='Virtual pet')window.__fmcDraws++;return old.apply(this,a);};}window.__fmcCanvases=()=>{const result=[];function walk(root){for(const el of root.querySelectorAll('*')){if(el.matches('canvas[aria-label="Virtual pet"]'))result.push(el);if(el.shadowRoot)walk(el.shadowRoot);}}walk(document);return result;};`});
 await cdp('Page.navigate',{url:'http://127.0.0.1:'+server.address().port+'/'});
 const result=await wait(async()=>{const r=await evaluate('({canvases:__fmcCanvases().length,draws:__fmcDraws,iframes:document.querySelectorAll("iframe").length})');return r.canvases===1&&r.draws>0?r:null;},'framework canvas actual draw',90000);
 assert.equal(result.iframes,0);assert.equal(errors.length,0,errors.join('; '));console.log('PASS framework direct canvas',result);
 await evaluate("Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'))");
 await sleep(250);const before=await evaluate('__fmcDraws');await sleep(500);assert.equal(await evaluate('__fmcDraws'),before);console.log('PASS hidden stops canvas draws');
 await evaluate("delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))");
 await wait(async()=>await evaluate('__fmcDraws')>before,'visible resumes draws');console.log('PASS visible resumes canvas draws');
}catch(e){console.error(e);try{console.error('HOST DIAGNOSTICS',JSON.stringify(await diagnose?.()));}catch(error){console.error('Diagnostics unavailable',String(error));}process.exitCode=1;}finally{ws?.close();browser?.kill();server?.close();await sleep(300);await rm(profile,{recursive:true,force:true,maxRetries:3});}
