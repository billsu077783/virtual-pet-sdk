import test from 'node:test';
import assert from 'node:assert/strict';
import {createFmcPosePort} from '../packages/pet-core/src/fmc/fmc160-pose-port.mjs';
function exercise(port,assert){
 const calls=[],p={rotation:[0,0,0,1],translation:[0,0,0],scale:[1,1,1]},weights=[.2,.4];
 let t=0,release=0;
 const driver={sampleClip(n,s){t=s;calls.push(['sample',n,s]);},readLocal(){return p;},readMorph(){return weights;},writeLocal(n,v){calls.push(['trs',n,v]);},writeMorph(n,v){calls.push(['morph',n,v]);},dispose(){release++;}};
 const c=port({nodes:['root','mesh'],morphLayout:{mesh:['a','b']},driver,clips:[{name:'idle',duration:2}]});
 const frame=c.sample('idle',2.5);assert(t===.5,'loop time');assert(frame.morphs.mesh[1]===.4,'morph order');
 frame.bones.root[0]=.1;assert(p.rotation[0]===0,'read copy');frame.morphs.mesh[0]=.8;assert(weights[0]===.2,'weights copy');
 c.apply(frame);assert(calls.filter(x=>x[0]==='trs').length===2&&calls.at(-1)[0]==='morph','single visible pass');
 const before=calls.length;frame.morphs.mesh[1]=NaN;let bad=false;try{c.apply(frame);}catch{bad=true;}assert(bad&&calls.length===before,'prevalidate before mutation');
 c.sample('idle',3,false);assert(t===2,'clamp');c.dispose();c.dispose();assert(release===1,'dispose once');
 bad=false;try{c.sample('idle',0);}catch{bad=true;}assert(bad,'closed');
 const scratch=port({nodes:['root'],morphLayout:{},driver,clips:[]});scratch.apply({bones:{root:[0,0,0,1]},translations:{root:[0,0,0]},scales:{root:[1,1,1]},morphs:{}});assert(calls.at(-1)[0]==='trs','apply-only contact scratch');scratch.dispose();
}
test('FMC160 renderer neutral pose IO',()=>exercise(createFmcPosePort,assert.ok));
