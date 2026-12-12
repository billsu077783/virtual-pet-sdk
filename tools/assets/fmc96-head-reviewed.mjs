// FMC96 bounded head/neck replay candidate. Only the tested single-axis paths; not a runtime safety guarantee.
import {sampleHeadNeckProbe} from './fmc91-head-neck.mjs';
export function sampleReviewedHeadNeck({time}){
 const r=sampleHeadNeckProbe({time});
 let angle=r.angle;
 if(r.bone==='head_probe'&&((r.axis==='x'&&angle<0)||r.axis==='z'))angle*=20/35;
 const q=Object.fromEntries(Object.entries(r.q).map(([b,v])=>[b,[...v]]));
 const h=angle*Math.PI/360;
 q[r.bone]=[0,0,0,Math.cos(h)];
 q[r.bone]['xyz'.indexOf(r.axis)]=Math.sin(h);
 return {...r,angle,q,admitted:false};
}
