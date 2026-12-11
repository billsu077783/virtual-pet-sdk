// FMC93 finite pelvis pose targets and double-support knee geometry; not a balance solver.
import {solveFixedLengthKnee} from './fmc81-lower-support.mjs';
const zero=[0,0,0], motions=[
 [[-.025,0,0],zero],[[.025,0,0],zero],[[0,0,-.025],zero],[[0,0,.025],zero],[[0,-.025,0],zero],
 [zero,[-5,0,0]],[zero,[5,0,0]],[zero,[0,-5,0]],[zero,[0,5,0]],[zero,[0,0,-5]],[zero,[0,0,5]],
 [[.015,-.02,.015],[3,3,-3]]
];
const vec=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]);
const rotate=(v,angles)=>{
 const [x,y,z]=angles.map(a=>a*Math.PI/180),[cx,cy,cz]=[x,y,z].map(Math.cos),[sx,sy,sz]=[x,y,z].map(Math.sin);
 const a=[v[0],cx*v[1]-sx*v[2],sx*v[1]+cx*v[2]],b=[cy*a[0]+sy*a[2],a[1],-sy*a[0]+cy*a[2]];
 return [cz*b[0]-sz*b[1],sz*b[0]+cz*b[1],b[2]];
};
export function samplePelvisSupport({time,pelvis,legs}){
 if(!Number.isFinite(time)||time<0||time>96/25||!vec(pelvis))throw Error('Invalid pelvis input');
 const raw=time*25,f=Math.abs(raw-Math.round(raw))<1e-9?Math.round(raw):raw,i=Math.min(11,Math.floor(f/8)),u=(f-i*8)/8,e=u===0||u===1?0:Math.sin(Math.PI*u)**2;
 const [offset,angles]=motions[i].map(v=>v.map(x=>x*e));
 const transform=v=>add(add(pelvis,offset),rotate(sub(v,pelvis),angles));
 const targets={};
 for(const s of ['posX','negX']){
  const leg=legs?.[s];
  if(!leg||![leg.hip,leg.knee,leg.ankle].every(vec))throw Error('Invalid leg geometry');
  const hip=transform(leg.hip),knee=transform(leg.knee),ankle=transform(leg.ankle);
  const result=solveFixedLengthKnee({hip,knee,ankle,target:leg.ankle});
  targets[s]={hip,knee:result.knee,ankle:[...leg.ankle],lengths:result.lengths};
 }
 return {offset,angles,targets,support:['posX','negX'],physicalRequests:{},admitted:false};
}
