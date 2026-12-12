import assert from "node:assert/strict";
import {blendMotionPose,createMotionTimeline,CROSSFADE_CLIPS} from "../packages/pet-core/src/fmc/fmc135-motion.mjs";
const pose=(v)=>({bones:{head:[0,0,Math.sin(v/2),Math.cos(v/2)]},morphs:{body:[v/10]},translations:{root:[v,0,0]},scales:{root:[1,1,1]}});
const names=[...CROSSFADE_CLIPS,"FMC70_regional_contact"];
const bridge={clips:names.map(name=>({name,duration:2})),sample(name,time){return pose(names.indexOf(name)+time);}};
const motion=createMotionTimeline(bridge),o={contact:false};
motion.play(names[1],{...o,transition:.5},.1);
assert.deepEqual(motion.sample(.1).pose,pose(.1));
const mid=motion.sample(.3).pose;
motion.play(names[2],{...o,transition:.5},.3);
assert.deepEqual(motion.sample(.3).pose,mid);
assert.equal(motion.state(.3).transitioning,true);
assert.deepEqual(motion.sample(.8).pose,pose(2+.5));
assert.equal(motion.state(.8).transitioning,false);
assert.throws(()=>motion.play(names[4],{contact:true,transition:.3},.8));
assert.equal(motion.state(.8).name,names[2]);
assert.throws(()=>motion.play(names[0],{contact:false,ownership:{},transition:.3},.8));
motion.play(names[4],{contact:true},.8);assert.equal(motion.contact(),true);
assert.throws(()=>motion.play(names[0],{contact:false,transition:.3},.8));
motion.reset();assert.equal(motion.contact(),false);assert.equal(motion.state(0).name,names[0]);
const a=pose(0),b=pose(0);b.bones.head=[0,0,0,-1];
assert.deepEqual(blendMotionPose(a,b,.5).bones.head,[0,0,0,1]);
assert.throws(()=>blendMotionPose(a,b,NaN));
let n=0;
for(const from of CROSSFADE_CLIPS)for(const to of CROSSFADE_CLIPS){
 motion.reset();motion.play(from,o,0);motion.play(to,{...o,transition:.4},.25);
 for(let i=0;i<=40;i++){const s=motion.sample(.25+i*.01).pose;assert.ok(Math.abs(Math.hypot(...s.bones.head)-1)<1e-12);n++;}
}
console.log("FMC135 motion",n,"transition samples, retarget and guard checks passed");
