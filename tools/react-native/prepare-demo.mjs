import {cp,mkdir,readFile,writeFile,stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve,join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {build} from 'vite';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const out=resolve(process.argv[2]??join(root,'.local/rn-demo')),model=process.argv[3];
if(!model)throw Error('usage: prepare-demo.mjs OUT_DIR PRIVATE_GLB | --no-model');
try{await stat(out);throw Error('output must not exist');}catch(e){if(e.code!=='ENOENT')throw e;}
let bytes=null;
if(model!=='--no-model'){
 bytes=await readFile(model);
 if(bytes.length!==36344340||createHash('sha256').update(bytes).digest('hex')!=='9594e7441cbb18b3009eb3f887cec020e205f3d991436d811ecb09ade4ccaf16')throw Error('FMC144 model mismatch');
}
const dist=join(root,'apps/pet-lab/dist');await stat(join(dist,'fmc156.html'));
await cp(join(root,'examples/react-native-host'),out,{recursive:true});
const protocol=join(out,'protocol');await mkdir(protocol,{recursive:true});
for(const name of ['fmc153-transport.mjs','fmc155-native-channel.mjs'])await cp(join(root,'packages/pet-core/src/fmc',name),join(protocol,name));
const pet=join(out,'public/pet');await mkdir(join(pet,'private'),{recursive:true});
await cp(join(dist,'fmc156.html'),join(pet,'fmc156.html'));await cp(join(dist,'assets'),join(pet,'assets'),{recursive:true});
if(bytes)await writeFile(join(pet,'private/fmc144.glb'),bytes);
const result=await build({configFile:false,root:join(root,'apps/pet-lab'),build:{write:false,minify:true,target:'es2022',lib:{entry:join(root,'apps/pet-lab/src/fmc156-embedded.mjs'),name:'FmcEmbedded',formats:['iife']},rollupOptions:{output:{inlineDynamicImports:true}}}});
const chunks=(Array.isArray(result)?result:[result]).flatMap(x=>x.output??[]);
if(chunks.length!==1||chunks[0].type!=='chunk')throw Error('expected one self-contained script');
const script=chunks[0].code.replace(/<\/script/gi,'<\\/script');
const digest=createHash('sha256').update(script).digest('base64');
const csp="default-src 'none'; script-src 'sha256-"+digest+"'; style-src 'unsafe-inline'; img-src blob: data:; worker-src blob:; connect-src blob:; base-uri 'none'; form-action 'none'; frame-src 'none'";
const html='<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="'+csp+'"><style>html,body,#stage{width:100%;height:100%;margin:0;overflow:hidden;background:transparent}canvas{display:block}#status{position:absolute;bottom:8px;left:8px;font:14px system-ui}</style></head><body><div id="stage"></div><div id="status">Initializing</div><script id="fmc-private-model" type="application/octet-stream">'+(bytes?bytes.toString('base64'):'')+'</script><script>'+script+'</script></body></html>';
await mkdir(join(out,'assets'),{recursive:true});await writeFile(join(out,'assets/pet.html'),html);
console.log('Generated RN demo:',out,bytes?'private model included':'compile only');
