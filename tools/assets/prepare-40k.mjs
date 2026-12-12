import {readFile,writeFile,mkdir} from 'node:fs/promises';import {resolve,join} from 'node:path';import {reduceGlb} from '../../apps/pet-lab/src/mesh-probe-core.mjs';
const [input,outputDir]=process.argv.slice(2);if(!input||!outputDir)throw Error('Usage: node tools/assets/prepare-40k.mjs <frozen-master.glb> <private-output-directory>');
const src=await readFile(input);const buffer=src.buffer.slice(src.byteOffset,src.byteOffset+src.byteLength);const {buffer:out,report}=await reduceGlb(buffer,40000);
const dir=resolve(outputDir);await mkdir(dir,{recursive:true});
const stem='jade-dragon-01-probe-40000-actual-'+report.triangles;
await writeFile(join(dir,stem+'.glb'),Buffer.from(out),{flag:'wx'});await writeFile(join(dir,stem+'.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify(report,null,2));
