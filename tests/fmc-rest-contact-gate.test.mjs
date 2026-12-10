import test from 'node:test';
import assert from 'node:assert/strict';
import {auditRestContact} from '../tools/assets/fmc-rest-contact-gate.mjs';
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
