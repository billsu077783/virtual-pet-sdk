// FMC54: exact FMC50 asset, measured 9.5-degree compensated crouch and
// 60/15 locked-knee/ankle straight seat. Diagnostic world/root trajectory.
// Samples fitted from near-ground vertex motion; not an IK or physics solver.
import {FMC50_SEAT_ASSET_SHA,sampleSharedSeatPath} from './fmc-chibi-pose-probe.mjs';

const tracks={
 'stand:crouch':{
 y:[0,-.000402392,-.001629133,-.003793710,-.007057562,-.011560571,-.017360533,-.024415620,-.032577663,-.041545916,-.050905866,-.060201773,-.068922796,-.076546557,-.082563437,-.086492834,-.087893133],
 z:[0,-.002208710,-.007865672,-.016543066,-.027590052,-.040320961,-.054046115,-.068100602,-.081875935,-.094848197,-.106600518,-.116832128,-.125353441,-.132066247,-.136929593,-.139911308,-.141]},
 'crouch:straight':{
 y:[-.087893133,-.086876653,-.083623477,-.078583560,-.072550147,-.066212022,-.060217771,-.055130377,-.050897959,-.048003420,-.046733822,-.046931419,-.048250371,-.049680847,-.051259457,-.052330408,-.051871047],
 z:[-.141,-.142826263,-.147964373,-.156405793,-.167730109,-.181638803,-.197743163,-.215529314,-.234354277,-.253501617,-.272171385,-.289608526,-.305125638,-.318089738,-.327814508,-.333150654,-.335]},
 'stand:straight':{
 y:[0,.001224173,.004904533,.009901430,.015133823,.019303110,.021345900,.020604347,.016816905,.010225062,.000791874,-.010664485,-.023013177,-.034433242,-.044034042,-.050606296,-.051871047],
 z:[0,-.004125323,-.014975899,-.032049839,-.054512582,-.081379571,-.111594731,-.143907734,-.176941391,-.209294120,-.239674363,-.267001375,-.290441441,-.309362206,-.323311289,-.331942885,-.335]}
};
const anchors={stand:[0,0,0],crouch:[0,-.087893133,-.141],straight:[0,-.051871047,-.335]};
function slope(a,i){
 if(i===0||i===a.length-1)return 0;
 const l=a[i]-a[i-1],r=a[i+1]-a[i];
 return l*r>0?2*l*r/(l+r):0;
}
function interpolate(a,t){
 if(t===0)return a[0];if(t===1)return a.at(-1);
 const x=t*(a.length-1),i=Math.min(a.length-2,Math.floor(x)),u=x-i,u2=u*u,u3=u2*u;
 return (2*u3-3*u2+1)*a[i]+(u3-2*u2+u)*slope(a,i)+(-2*u3+3*u2)*a[i+1]+(u3-u2)*slope(a,i+1);
}
export function sampleGroundedSeatPathProbe({assetSha256,from,to,phase,origin=[0,0,0]}){
 if(assetSha256!==FMC50_SEAT_ASSET_SHA||!Object.hasOwn(anchors,from)||!Object.hasOwn(anchors,to)||
 !Number.isFinite(phase)||phase<0||phase>1||!Array.isArray(origin)||origin.length!==3||!origin.every(Number.isFinite))throw Error('Invalid grounded seat diagnostic');
 const forward=tracks[from+':'+to],track=forward??tracks[to+':'+from],t=forward?phase:1-phase;
 const root=from===to?[...anchors[from]]:[0,interpolate(track.y,t),interpolate(track.z,t)];
 const sample=sampleSharedSeatPath({assetSha256,from,to,phase,pelvisOffset:[0,0,0],crouchPitch:9.5,ankleCorrection:0});
 // Root, not pelvis: all independently attached meshes must receive the
 // same translation. The origin is the standing anchor, not the current position.
 return {...sample,pose:{...sample.pose,translation:root.map((x,i)=>x+origin[i])},
  rootOffset:root,admitted:false,scope:'sampled contact-aware root motion; not certified support, no-slip IK or production animation'};
}
