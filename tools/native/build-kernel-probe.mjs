import {build} from 'vite';
import {resolve} from 'node:path';
import {mkdir,writeFile} from 'node:fs/promises';
import {dirname} from 'node:path';
const dest=resolve(process.argv[2]??'.local/fmc-kernel.js');
const result=await build({configFile:false,build:{write:false,minify:false,target:'es2022',lib:{entry:resolve(process.argv[3]==='--mobile'?'tools/native/fmc161-mobile-entry.mjs':'tools/native/fmc161-kernel-entry.mjs'),name:'FmcKernelDiagnostic',formats:['iife']},rollupOptions:{output:{inlineDynamicImports:true}}}});
const output=(Array.isArray(result)?result:[result]).flatMap(r=>r.output??[]);
if(output.length!==1||output[0].type!=='chunk')throw Error('expected standalone local script');
await mkdir(dirname(dest),{recursive:true});await writeFile(dest,output[0].code);
