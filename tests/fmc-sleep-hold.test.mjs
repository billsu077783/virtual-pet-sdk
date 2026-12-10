import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleSleepHold,applySleepHold} from '../tools/assets/fmc-sleep-hold.mjs';
const names=Array.from({length:34},(_,i)=>'m'+i);names.splice(25,9,'FMC_breath','FMC_crouchSupport','FMC_straightRound','FMC65_supine_F2','FMC69_contact_supine','FMC69_contact_side','FMC69_contact_prone','FMC70_supineLumbar','FMC70_sideHeadChest');
const slots={supine:[28,29,32],side:[30,33],prone:[31]};
function pose(kind){const body=Array(34).fill(0);for(const i of slots[kind])body[i]=1;return {rotations:{tail_base:[0,0,0,1]},translation:[0,1,0],morphs:{dragon_mesh:body,'lid_overlay_+1':[0,0,0,0],'lid_overlay_-1':[0,0,0,0],tongue:[0,0,0,0]}};}
test('six second hold closes progressively, sustains sleep, wakes, and has no fabricated physical trigger',()=>{
 for(const kind of Object.keys(slots)){
  for(let i=0;i<=96;i++){const e=sampleSleepHold({kind,time:i/16});assert.ok(e.closure>=0&&e.closure<=1);assert.ok(e.breath>=0&&e.breath<=.22);assert.ok(e.lids.reduce((a,b)=>a+b,0)<=1+1e-12);assert.deepEqual(e.physicalRequests,{});}
  assert.equal(sampleSleepHold({kind,time:.8}).closure,.65);
  assert.equal(sampleSleepHold({kind,time:2}).closure,1);
  assert.equal(sampleSleepHold({kind,time:4.5}).closure,1);
  assert.equal(sampleSleepHold({kind,time:6}).closure,0);
 }
});
test('all three contact poses preserve corrective ownership and exact hold endpoints',()=>{
 for(const kind of Object.keys(slots)){
  const p=pose(kind),saved=JSON.stringify(p);
  for(const time of [0,6])assert.deepEqual(applySleepHold({pose:p,bodyMorphNames:names,kind,time}).pose,p);
  const a=applySleepHold({pose:p,bodyMorphNames:names,kind,time:1.5});
  assert.deepEqual(a.pose.morphs.dragon_mesh.slice(26),p.morphs.dragon_mesh.slice(26));
  assert.deepEqual(a.pose.rotations,p.rotations);assert.deepEqual(a.pose.translation,p.translation);
  assert.deepEqual(a.pose.morphs['lid_overlay_+1'],[0,0,0,1]);assert.equal(a.admitted,false);
  assert.equal(JSON.stringify(p),saved);
 }
});
test('wrong pose, active channel, layout and invalid time fail closed',()=>{
 const p=pose('side');assert.throws(()=>applySleepHold({pose:p,bodyMorphNames:names,kind:'prone',time:1}));
 assert.throws(()=>applySleepHold({pose:p,bodyMorphNames:[],kind:'side',time:1}));
 p.morphs['lid_overlay_+1'][0]=1;assert.throws(()=>applySleepHold({pose:p,bodyMorphNames:names,kind:'side',time:1}));
 for(const time of [-1,7,NaN])assert.throws(()=>sampleSleepHold({kind:'side',time}));
});
