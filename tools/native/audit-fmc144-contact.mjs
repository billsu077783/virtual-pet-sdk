// Private workspace only. Derived pose/vertex evidence must not be published.
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createPortableContactGeometry} from '../../packages/pet-core/src/fmc/fmc161-contact-geometry.mjs';
import {createGlbPoseSampler} from '../../packages/pet-core/src/fmc/fmc161-glb-sampler.mjs';
import {solveRegionalSupport} from '../../packages/pet-core/src/fmc/fmc137-regional-support.mjs';
const bytes=await readFile(process.argv[2]);if(bytes.length!==36344340||createHash('sha256').update(bytes).digest('hex')!=='9594e7441cbb18b3009eb3f887cec020e205f3d991436d811ecb09ade4ccaf16')throw Error('asset mismatch');
if(!process.argv[3])throw Error('private output path required');
const s=createGlbPoseSampler(bytes),t=performance.now(),measure=createPortableContactGeometry(bytes);
console.log('init',performance.now()-t,measure.stats());const output=[];
for(const time of [4.5,8,11.5]){const p=s.sample('FMC70_regional_contact',time,false),q=structuredClone(p);for(const i of [29,30,31,32,33])q.morphs.dragon_mesh[i]*=.975;const start=performance.now(),r=measure(p,q),decision=solveRegionalSupport(r);console.log(time,'ms',performance.now()-start,'min',r.referenceMinimum,r.candidateMinimum,'support',r.reference.length,'decision',decision);if(!decision.accepted)throw Error('support rejected');output.push({time,p,q,r});}
await writeFile(process.argv[3],JSON.stringify(output));
