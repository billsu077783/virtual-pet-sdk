import assert from "node:assert/strict";
import {createThreePoseBridge} from "../packages/pet-core/src/fmc/fmc134-three-bridge.mjs";
import {RIG_LAYOUT} from "../packages/pet-core/src/fmc/fmc132-binding.mjs";
const vector=a=>({value:a.slice(),toArray(){return this.value.slice();},fromArray(v){this.value=Array.from(v);}});
function nodes(){
 const map={};
 for(const [name,layout] of Object.entries(RIG_LAYOUT)){
  const child=()=>({morphTargetInfluences:layout.map(()=>0),morphTargetDictionary:Object.fromEntries(layout.map((n,i)=>[n,i]))});
  const children=[child(),child()];
  map[name]={children,position:vector([0,0,0]),quaternion:vector([0,0,0,1]),scale:vector([1,1,1]),traverse(cb){cb(this);children.forEach(cb);}};
 }
 return map;
}
const visible=nodes(),shadow=nodes(),clips=[{name:"walk",duration:2},{name:"idle",duration:1}];
let current,stops=0,uncaches=0,active;
const mixer={getRoot:()=>shadow,stopAllAction(){stops++;},uncacheRoot(){uncaches++;},clipAction(clip){current=clip.name;return {time:0,reset(){return this;},play(){active=this;return this;}};},update(dt){
 assert.equal(dt,0);shadow.dragon_mesh.position.fromArray([active.time,0,0]);
 for(const o of shadow.dragon_mesh.children)o.morphTargetInfluences[30]=current==="walk"?active.time/2:0;
}};
const b=createThreePoseBridge({visible,shadow,mixer,clips});
const p=b.sample("walk",1);assert.equal(p.translations.dragon_mesh[0],1);assert.equal(p.morphs.dragon_mesh[30],.5);
p.morphs.dragon_mesh[30]=.8;b.apply(p);
for(const o of visible.dragon_mesh.children)assert.equal(o.morphTargetInfluences[30],.8);
for(const o of shadow.dragon_mesh.children)assert.equal(o.morphTargetInfluences[30],.5);
for(let i=0;i<1000;i++)assert.equal(b.sample("walk",1).morphs.dragon_mesh[30],.5);
assert.equal(stops,1);
assert.equal(b.sample("walk",5).translations.dragon_mesh[0],1);
assert.equal(b.sample("walk",5,false).translations.dragon_mesh[0],2);
const q=b.sample("idle",.2);assert.equal(q.morphs.dragon_mesh[30],0);
q.scales.dragon_mesh=[NaN,1,1];assert.throws(()=>b.apply(q));assert.equal(visible.dragon_mesh.children[0].morphTargetInfluences[30],.8);
assert.throws(()=>b.sample("bad",0));b.dispose();b.dispose();assert.equal(uncaches,1);assert.throws(()=>b.sample("walk",0));
console.log("FMC134 structural bridge: 1000 fresh samples, multi-primitive sync, switch, limits, validation and dispose passed (mock mixer)");
