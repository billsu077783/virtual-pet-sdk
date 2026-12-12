import test from 'node:test';
import assert from 'node:assert/strict';
import {CONTACT_KEYS} from '../tools/assets/fmc-rest-contact-compression.mjs';
import {REGIONAL_CONTACT_KEYS,REGIONAL_SQUASH,sampleRegionalSquash,sampleLumbarSag,applyRegionalContactOverlay} from '../tools/assets/fmc-regional-contact.mjs';
test('regional squash stays above the target plane and tapers smoothly',()=>{
 const p=REGIONAL_SQUASH.side;
 for(let i=0;i<=100;i++){
  const h=i*.005,r=sampleRegionalSquash({height:h,...p,mask:1});
  assert.ok(r.expectedHeight>=-1e-12);assert.ok(r.baseHeightGradient>0);
  assert.ok(r.expectedHeight<=h+1e-12);
 }
 assert.throws(()=>sampleRegionalSquash({height:0,depth:.2,band:.2,regional:.5,mask:1}));
});
test('lumbar sag is bounded and leaves tail-only and high vertices alone',()=>{
 const a={height:.08,z:.39,torsoWeight:1,hipWeight:0,tailWeight:0};
 const m=sampleLumbarSag(a);
 assert.ok(m.expectedHeight<.02&&m.expectedHeight>=.005);
 assert.ok(Math.abs(m.offset)<=.095);
 assert.ok(sampleLumbarSag({...a,torsoWeight:0,tailWeight:1}).offset===0);
 assert.ok(sampleLumbarSag({...a,height:.4}).offset===0);
 assert.throws(()=>sampleLumbarSag({...a,height:-1}));
});
test('regional channels follow base contact and preserve all other channels',()=>{
 const names=Array.from({length:34},(_,i)=>'key'+i);names[25]='FMC_breath';names.splice(26,8,'FMC_crouchSupport','FMC_straightRound','FMC65_supine_F2',...CONTACT_KEYS,...REGIONAL_CONTACT_KEYS);
 const body=Array(34).fill(0);body[25]=.3;body[28]=1;body[29]=.8;
 const pose={translation:[0,0,0],morphs:{dragon_mesh:body,'lid_overlay_+1':[0,0,0,1]}};
 const saved=JSON.stringify(pose),a=applyRegionalContactOverlay({pose,bodyMorphNames:names,strengths:[.5,1]});
 assert.deepEqual(a.weights,[.4,0]);assert.deepEqual(a.pose.morphs.dragon_mesh.slice(0,32),body.slice(0,32));assert.equal(a.admitted,false);assert.equal(JSON.stringify(pose),saved);
 const prone=[...body];prone[29]=0;prone[31]=1;
 assert.deepEqual(applyRegionalContactOverlay({pose:{...pose,morphs:{...pose.morphs,dragon_mesh:prone}},bodyMorphNames:names}).weights,[0,0]);
 assert.throws(()=>applyRegionalContactOverlay({pose:a.pose,bodyMorphNames:names}));
});
