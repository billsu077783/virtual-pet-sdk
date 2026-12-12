// Private local diagnostic: no GLB or full pose data is uploaded to CI.
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createGlbPoseSampler} from '../../packages/pet-core/src/fmc/fmc161-glb-sampler.mjs';
const bytes=await readFile(process.argv[2]);
if(bytes.length!==36344340||createHash('sha256').update(bytes).digest('hex')!=='9594e7441cbb18b3009eb3f887cec020e205f3d991436d811ecb09ade4ccaf16')throw Error('asset mismatch');
if(!process.argv[3])throw Error('private output path required');
const t=performance.now(),s=createGlbPoseSampler(bytes),loadMs=performance.now()-t;
if(s.clips.length!==40||s.nodes.length!==49)throw Error('asset layout mismatch');
const frames=[];const start=performance.now();for(const c of s.clips){for(let i=0;i<=16;i++){const time=c.duration*i/16;frames.push({clip:c.name,time,pose:s.sample(c.name,time,false)});}}
const elapsed=performance.now()-start;
const one=s.sample(s.clips[0].name,.2,false);s.sample(s.clips[39].name,1,false);if(JSON.stringify(one)!==JSON.stringify(s.sample(s.clips[0].name,.2,false)))throw Error('clip contamination');
console.log(JSON.stringify({clips:s.clips.length,nodes:s.nodes.length,morphCounts:s.morphCounts,frames:frames.length,loadMs,elapsed},null,2));
await writeFile(process.argv[3],JSON.stringify(frames));s.dispose();
