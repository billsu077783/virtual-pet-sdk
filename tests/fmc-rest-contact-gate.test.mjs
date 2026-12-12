import test from 'node:test';
import assert from 'node:assert/strict';
import {auditRestContact,auditRelaxedRestContact} from '../tools/assets/fmc-rest-contact-gate.mjs';
const near=[0,.005,.01,.2],off=[.2,.3],regions={
 abdomen:near,frontHead:near,sideTorso:near,sideHead:near,backTorso:near,backHead:near,
 foot_posX:near,foot_negX:near,hand_posX:off,hand_negX:near,tail:off,horns:off
};
const sample=(kind,extra={})=>auditRestContact({kind,regions,fullHeights:near,minCoverage:.5,...extra});
test('prone requires head abdomen both feet but not either hand',()=>{
 assert.equal(sample('prone').pass,true);
 assert.deepEqual(sample('prone',{regions:{...regions,frontHead:off}}).missing,['frontHead']);
 assert.deepEqual(sample('prone',{regions:{...regions,foot_posX:off}}).missing,['foot_posX']);
});
test('side requires head, side torso and the corresponding lower limb pair',()=>{
 assert.equal(sample('side',{lowerSide:'negX'}).pass,true);
 assert.deepEqual(sample('side',{lowerSide:'posX'}).missing,['hand_posX']);
 assert.throws(()=>sample('side'));
});
test('supine rejects tail-supported torso and unverified compression; rigid tail lift is not compression',()=>{
 const a=sample('supine',{regions:{...regions,tail:[-.1,.2]},fullHeights:[-.1,0,.01]});
 assert.equal(a.ground,0);assert.equal(a.penetration,.1);assert.equal(a.pass,false);
 assert.ok(a.missing.includes('tailCompression'));
 assert.equal(sample('supine',{tailCompression:{before:[-.1,.1],after:[0,.2]}}).pass,false);
 const b=sample('supine',{regions:{...regions,tail:[0,.1]},tailCompression:{before:[-.1,.1],after:[0,.1]}});
 assert.equal(b.compression.ratio,.5);assert.equal(b.pass,true);assert.equal(b.admitted,false);
});
test('horn or any other mesh penetration blocks even if all semantic contacts pass',()=>{
 assert.equal(sample('prone',{regions:{...regions,horns:[-.01,.2]}}).pass,false);
 assert.equal(sample('prone',{fullHeights:[-.01,.2]}).pass,false);
});


test('Q-style relaxation makes non-contact of head and feet advisory, not a geometric failure',()=>{
 const a=auditRelaxedRestContact({kind:'prone',regions:{...regions,frontHead:off,foot_posX:off},fullHeights:near});
 assert.equal(a.geometricClearance,true);
 assert.deepEqual(a.advisoryContacts,['frontHead','foot_posX']);
 assert.equal(a.visualReviewRequired,true);assert.equal(a.admitted,false);
});
test('relaxed supine supports head and torso but never adjusts floor to tail; compression is conditional',()=>{
 const a=auditRelaxedRestContact({kind:'supine',regions:{...regions,backHead:[-.02,.04],tail:[-.1,.2]},fullHeights:[-.1,-.02,0]});
 assert.equal(a.ground,-.02);assert.ok(a.blockers.includes('tailBelowIndependentSupport'));
 assert.equal(a.geometricClearance,false);
 const b=auditRelaxedRestContact({kind:'supine',regions:{...regions,tail:[.08,.2]},fullHeights:near});
 assert.equal(b.geometricClearance,true);assert.equal(b.admitted,false);
 const c=auditRelaxedRestContact({kind:'supine',regions:{...regions,backTorso:[.1,.2],tail:[.03,.1]},fullHeights:near});
 assert.ok(c.warnings.includes('reviewTorsoSupport'));
});
test('relaxed geometry still rejects horns penetrating and side contact is advisory',()=>{
 const a=auditRelaxedRestContact({kind:'side',lowerSide:'posX',regions,fullHeights:near});
 assert.ok(a.advisoryContacts.includes('hand_posX'));assert.equal(a.geometricClearance,true);
 const b=auditRelaxedRestContact({kind:'prone',regions:{...regions,horns:[-.04,.2]},fullHeights:[-.04,0]});
 assert.ok(b.blockers.includes('hornPenetration'));assert.equal(b.geometricClearance,false);
});
