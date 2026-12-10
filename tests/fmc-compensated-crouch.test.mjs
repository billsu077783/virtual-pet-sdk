import test from 'node:test';
import assert from 'node:assert/strict';
import {FMC50_SEAT_ASSET_SHA,CHIBI_SEAT_RIG,sampleCompensatedCrouchProbe,sampleSharedSeatPath} from '../tools/assets/fmc-chibi-pose-probe.mjs';
const assetSha256=FMC50_SEAT_ASSET_SHA,pelvisOffset=[0,-.08789313255910658,0];
const mul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
const rot=(q,v)=>mul(mul(q,[...v,0]),[-q[0],-q[1],-q[2],q[3]]).slice(0,3);
const close=(a,b)=>assert.ok(Math.hypot(...a.map((v,i)=>v-b[i]))<1e-9);
test('compensated crouch preserves rig and world-space leg directions',()=>{
 for(const thighPitch of [9.5,10]){
 const p=sampleCompensatedCrouchProbe({assetSha256,pelvisOffset,thighPitch}),r=p.pose.rotations;
 assert.equal(p.rig,CHIBI_SEAT_RIG);assert.equal(p.admitted,false);
 close(mul(r.pelvis_probe,r.spine_probe),[Math.sin(5*Math.PI/180),0,0,Math.cos(5*Math.PI/180)]);
 for(const [s,sign] of [['posX',1],['negX',-1]]){
 const h=mul(r.pelvis_probe,r[s+'_hip']),k=mul(h,r[s+'_knee']),f=mul(k,r[s+'_ankle']);
 const a=[sign*CHIBI_SEAT_RIG.thigh[0],...CHIBI_SEAT_RIG.thigh.slice(1)],b=CHIBI_SEAT_RIG.shin;
 const d=[sign*.1,Math.sin(thighPitch*Math.PI/180),Math.cos(thighPitch*Math.PI/180)];
 close(rot(h,a),d.map(x=>x*Math.hypot(...a)/Math.hypot(...d)));
 close(rot(k,b),[0,-Math.hypot(...b),0]);close(f,[0,0,0,1]);
 }
 const end=sampleSharedSeatPath({assetSha256,pelvisOffset,from:'stand',to:'crouch',phase:1,crouchPitch:thighPitch});
 for(const [key,q] of Object.entries(r))close(end.pose.rotations[key],q);
 }
 assert.throws(()=>sampleCompensatedCrouchProbe({assetSha256:'wrong',pelvisOffset}));
 assert.throws(()=>sampleCompensatedCrouchProbe({assetSha256,pelvisOffset,thighPitch:12}));
});
