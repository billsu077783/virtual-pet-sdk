import assert from 'node:assert/strict';
import {createContactGeometry} from '../packages/pet-core/src/fmc/fmc147-contact-geometry.mjs';
// Structural mock of Three's relative/absolute morph vertex API. Private actual
// Three CPU comparison is separate; this test runs without private assets.
function scene(relative=true){
 let pose,reads=0;const count=40;
 const delta=(id,i)=>id===29&&i<4?-.02:id===30&&i>=4&&i<8?.01:id===2&&i===12?-.03:0;
 const attr=id=>({count,getX:()=>0,getY:i=>delta(id,i),getZ:()=>0});
 const mesh={isMesh:true,isSkinnedMesh:true,position:{clone:()=>({applyMatrix4(){return this;}})},
  geometry:{attributes:{position:{count},skinIndex:{getX:()=>0,getY:()=>0,getZ:()=>0,getW:()=>0},skinWeight:{getX:()=>1,getY:()=>0,getZ:()=>0,getW:()=>0}},morphTargetsRelative:relative,morphAttributes:{position:Array.from({length:49},(_,i)=>attr(i))}},skeleton:{bones:[{name:'pelvis_probe'}],update(){}},
  getVertexPosition(i,v){reads++;let y=i*.0005;for(let k=0;k<49;k++){const w=pose.morphs.dragon_mesh[k];if(w)y+=w*(relative?delta(k,i):delta(k,i)-i*.0005);}v.x=0;v.y=y+pose.translations.root[1];v.z=0;return v;}};
 const other={isMesh:true,position:mesh.position,geometry:{attributes:{position:{count:2}}},getVertexPosition(i,v){reads++;v.x=0;v.y=-.01+i*.03+pose.translations.root[1]+pose.morphs.other[0];v.z=0;return v;}};
 const root={traverse(fn){fn(mesh);fn(other);},updateMatrixWorld(){}},body={traverse(fn){fn(mesh);}};
 const apply=p=>{pose=p;};const measure=createContactGeometry(root,body,apply);
 const heights=p=>{apply(p);const values=Array.from({length:count},(_,i)=>mesh.getVertexPosition(i,{}).y),minimum=Math.min(...values,other.getVertexPosition(0,{}).y,other.getVertexPosition(1,{}).y);return {values,minimum};};
 function full(a,b){const x=heights(a),y=heights(b),sorted=x.values.slice().sort((a,b)=>a-b),p=(sorted.length-1)*.005,i=Math.floor(p),edge=sorted[i]+(sorted[Math.min(i+1,sorted.length-1)]-sorted[i])*(p-i)+.035;const ids=x.values.map((v,i)=>v<=edge?i:-1).filter(i=>i>=0);return {reference:ids.map(i=>x.values[i]),candidate:ids.map(i=>y.values[i]),referenceMinimum:x.minimum,candidateMinimum:y.minimum};}
 return {measure,full,reads:()=>reads};
}
const base={bones:{pelvis:[0,0,0,1]},translations:{root:[0,0,0]},scales:{root:[1,1,1]},morphs:{dragon_mesh:Array(49).fill(0),other:[0]}};
const {measure,full,reads}=scene();let count=0;
for(let j=0;j<80;j++){
 const a=structuredClone(base);a.translations.root[1]=j*.001;a.morphs.dragon_mesh[29]=j/80;a.morphs.dragon_mesh[2]=.2;
 const b=structuredClone(a);b.morphs.dragon_mesh[29]=.975*a.morphs.dragon_mesh[29];b.morphs.dragon_mesh[30]=.01;
 const old=structuredClone(a),before=reads(),f=measure(a,b),stats=measure.stats();assert.equal(reads()-before,stats.referenceReads+stats.candidateReads);assert.deepEqual(f,full(a,b));assert.deepEqual(a,old);assert.equal(stats.referenceReads,42);assert.equal(stats.candidateReads,j===0?4:8);assert.equal(stats.fullFallback,false);count++;
 for(const change of [p=>p.translations.root[1]+=.001,p=>p.morphs.dragon_mesh[2]=.1,p=>p.morphs.other[0]=.1,p=>p.bones.pelvis[0]=.1,p=>p.scales.root[0]=2]){
  const c=structuredClone(b);change(c);assert.deepEqual(measure(a,c),full(a,c));assert.deepEqual(measure.stats(),{referenceReads:42,candidateReads:42,fullFallback:true,cacheHit:false});count++;
 }
 assert.deepEqual(measure(a,a),full(a,a));assert.deepEqual(measure.stats(),{referenceReads:42,candidateReads:0,fullFallback:false,cacheHit:false});count++;
}
const abs=scene(false),b=structuredClone(base);b.morphs.dragon_mesh[29]=.975;assert.deepEqual(abs.measure(base,b),abs.full(base,b));assert.deepEqual(abs.measure.stats(),{referenceReads:42,candidateReads:40,fullFallback:false,cacheHit:false});
const cached=scene(),a=structuredClone(base),c=structuredClone(a);c.morphs.dragon_mesh[29]=.975;
const first=cached.measure(a,c);assert.ok(Object.isFrozen(first.reference));assert.deepEqual(cached.measure(structuredClone(a),structuredClone(c)),first);assert.deepEqual(cached.measure.stats(),{referenceReads:0,candidateReads:0,fullFallback:false,cacheHit:true});
c.morphs.dragon_mesh[29]=.96;assert.deepEqual(cached.measure(a,c),cached.full(a,c));assert.equal(cached.measure.stats().cacheHit,false);
console.log('FMC148',count,'relative morph reuse/fallback cases and absolute morph conservative scan passed');
