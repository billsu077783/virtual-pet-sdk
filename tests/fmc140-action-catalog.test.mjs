import assert from 'node:assert/strict';
import {createFmcActionCatalog} from '../packages/pet-core/src/fmc/fmc140-action-catalog.mjs';
import {readFile} from 'node:fs/promises';
const clips=['FMC119_Idle_D','R2 walk','R2 run','R3 jump','R3 jump-forward','R3 hop','R3 walk-jump','R3 run-jump','R26H Idle to wave','R26H Idle to raise','R26H Idle to hold','R26H grasp gesture','R26H paw gesture','R26H chop gesture','R26H strike gesture','FMC70_regional_contact'];
const c=createFmcActionCatalog(clips);
assert.equal(c.actions.filter(a=>a.available).length,16);assert.equal(c.actions.filter(a=>!a.available).length,5);
assert.equal(c.resolve('idle').name,'FMC119_Idle_D');assert.equal(c.resolve('legacyRun').name,'R2 run');assert.throws(()=>c.resolve('run'),/FMC114/);
assert.equal(c.resolve('contactSequence').options.contact,true);assert.equal(c.resolve('jump').options.loop,false);
for(const a of c.actions.filter(a=>a.available)){const r=c.resolve(a.id);assert.ok(clips.includes(r.name));assert.ok(Object.values(r.options.ownership).every(Boolean));r.options.ownership.face=false;assert.equal(c.resolve(a.id).options.ownership.face,true);}
assert.throws(()=>c.resolve('toString'));assert.throws(()=>createFmcActionCatalog(['a','a']));assert.throws(()=>createFmcActionCatalog([]).resolve('idle'),/missing/);
if(process.env.FMC_GLB){const b=await readFile(process.env.FMC_GLB),j=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));const a=createFmcActionCatalog(j.animations.map(x=>x.name));assert.deepEqual(a.actions,c.actions);console.log('actual',j.animations.length,'clips; all 16 diagnostic aliases resolved, 5 explicit unavailable');}
console.log('FMC140 action catalog passed');
