import {mkdir,writeFile} from 'node:fs/promises';
import {dirname} from 'node:path';
import {encodeNativePose} from '../../packages/pet-core/src/fmc/fmc161-native-pose.mjs';
const dest=process.argv[2];if(!dest)throw Error('output required');
const names=['ProbeJoint','ProbeMesh'],p={bones:{ProbeJoint:[0,0,Math.sin(Math.PI/12),Math.cos(Math.PI/12)],ProbeMesh:[0,0,0,1]},translations:{ProbeJoint:[.18,0,0],ProbeMesh:[0,0,0]},scales:{ProbeJoint:[1,1,1],ProbeMesh:[1,1,1]},morphs:{ProbeMesh:[.75]}};
const packet=encodeNativePose(p,names,{ProbeMesh:1});
await mkdir(dirname(dest),{recursive:true});await writeFile(dest,JSON.stringify(packet)+'\n');
