import {solveWalk,createWalkRoute} from '../../apps/pet-lab/src/walk-ik.ts';
import {createHash} from 'node:crypto';import fs from 'node:fs';
const b=fs.readFileSync(process.argv[2]);if(createHash('sha256').update(b).digest('hex')!=='121952b88fa806ca9de5abc57f44d079208f4abe89254fdff2e0e5521d993a50')throw Error('V4.2 hash mismatch');const j=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)));
function pos(i){let p=j.nodes[i].translation??[0,0,0],k=j.nodes.findIndex(n=>n.children?.includes(i));return k<0?p:p.map((v,d)=>v+pos(k)[d])}function joint(n){return pos(j.nodes.findIndex(x=>x.name===n))}
const legs=['posX','negX'].map(s=>Object.fromEntries(['hip','knee','ankle'].map(k=>[k,joint(s+'_'+k)]))),pivot=joint('pelvis_probe');
const modes=[['walk',0,t=>solveWalk(legs,pivot,t)],...[-1,1].map(dir=>['route',dir,createWalkRoute(legs,pivot,dir)])];console.log(JSON.stringify({legs,pivot,modes:modes.map(([mode,dir,solve])=>({mode,dir,samples:Array.from({length:449},(_,i)=>solve(i/448))}))}));
