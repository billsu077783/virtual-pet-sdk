import test from 'node:test';
import assert from 'node:assert/strict';
import {FMC89_ASSET_SHA,FMC89_TARGET,bindLandingCorrective,sampleLandingCorrective} from '../tools/assets/fmc89-landing-corrective.mjs';
const names=Array.from({length:34},(_,i)=>'existing'+i).concat(FMC89_TARGET);
test('binding is exact-asset, exact-layout, non-admitted',()=>{
 assert.deepEqual(bindLandingCorrective({assetSha:FMC89_ASSET_SHA,targetNames:names}),{target:FMC89_TARGET,index:34,admitted:false});
 for(const [assetSha,targetNames] of [['bad',names],[FMC89_ASSET_SHA,names.slice(0,34)],[FMC89_ASSET_SHA,[FMC89_TARGET,...names.slice(1)]]])assert.throws(()=>bindLandingCorrective({assetSha,targetNames}));
});
test('feedback is bounded, contact gated and settles without modifying other channels',()=>{
 for(const impact of [0,.55,.7,1])for(let i=0;i<=120;i++){
  const elapsed=i/100;
  for(const contact of [true,false]){
   const r=sampleLandingCorrective({elapsed,duration:1,impact,contact});
   assert.ok(r.weight>=0&&r.weight<=impact);
   assert.equal(r.admitted,false);assert.equal(r.target,FMC89_TARGET);
   if(!contact||elapsed===0||elapsed>=1)assert.equal(r.weight,0);
  }
 }
});
test('matches the two finite landing windows and all other 129 frames remain zero',()=>{
 let active=0;
 for(let f=0;f<149;f++){
  const [start,end,impact]=f<80?[42,54,.55]:[116,126,.7];
  const contact=f>start&&f<end;
  const r=sampleLandingCorrective({elapsed:Math.max(0,f-start)/25,duration:(end-start)/25,impact,contact});
  const expected=contact?impact*Math.sin(Math.PI*(f-start)/(end-start))**2:0;
  assert.ok(Math.abs(r.weight-expected)<1e-12);
  if(r.active)active++;
 }
 assert.equal(active,20);
});
test('invalid landing data fails closed',()=>{
 for(const input of [{elapsed:0,duration:0,impact:.5,contact:true},{elapsed:0,duration:1,impact:1.5,contact:true},{elapsed:0,duration:1,impact:.5,contact:1}])assert.throws(()=>sampleLandingCorrective(input));
});
