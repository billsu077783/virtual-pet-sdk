import assert from 'node:assert/strict';
import {createFmcGesture} from '../packages/pet-core/src/fmc/fmc150-gesture.mjs';
const p=(id,x,y,time)=>({id,x,y,time});
let cases=0;
for(const mode of ['pet','drag'])for(const direction of [-1,1])for(const scale of [1,2,4])for(const id of [0,1,9]){
 const g=createFmcGesture();assert.equal(g.begin(p(id,0,0,0),{hit:false,mode}),false);
 assert.equal(g.begin(p(id,0,0,0),{hit:true,mode}),true);assert.equal(g.begin(p(id+100,0,0,0),{hit:true,mode}),false);
 assert.equal(g.move(p(id+100,100,0,100)),null);assert.equal(g.end(p(id+100,100,0,100)),null);
 assert.deepEqual(g.end(p(id,direction*scale,0,100)).event,{type:'tap'});assert.equal(g.active,false);
 assert.equal(g.end(p(id,0,0,100)),null);
 g.begin(p(id,0,0,100),{hit:true,mode});g.move(p(id,direction*40*scale,0,200));assert.equal(g.move(p(id,0,0,199)),null);
 const result=g.end(p(id,direction*80*scale,0,300));assert.equal(result.dragging,mode==='drag');
 assert.deepEqual(result.event,mode==='pet'?{type:'pet'}:{type:'nudge',strength:direction*Math.min(1,80*scale/120)});
 g.begin(p(id,0,0,0),{hit:true,mode});g.move(p(id,100,0,50));g.cancel();assert.equal(g.end(p(id,100,0,100)),null);cases++;
}
const g=createFmcGesture();
for(const [mode,x,y,time,event] of [['pet',0,0,501,null],['pet',9,0,500,null],['pet',40,0,100,null],['drag',0,80,300,null],['drag',-12,0,180,{type:'nudge',strength:-.1}]]){
 g.begin(p(1,0,0,0),{hit:true,mode});assert.deepEqual(g.end(p(1,x,y,time)).event,event);cases++;
}
g.begin(p(1,0,0,0),{hit:true,mode:'pet'});g.move(p(1,20,0,100));assert.deepEqual(g.end(p(1,0,0,200)).event,{type:'pet'});
g.begin(p(1,0,0,0),{hit:true,mode:'drag'});assert.equal(g.move(p(1,12,0,10)).dragging,true);assert.equal(g.end(p(1,0,0,20)).event,null);
assert.throws(()=>g.begin(p(1,NaN,0,0),{hit:true}));assert.throws(()=>g.begin(p(1,0,0,0),{hit:true,mode:'bad'}));
console.log(JSON.stringify({cases,returnStroke:true,verticalDrag:true,secondaryPointer:true,cancel:true,staleTimestamp:true,invalid:true}));
