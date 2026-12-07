// Asset-local two-link IK. No renderer dependency, no per-vertex CPU skinning.
export type Vec3=[number,number,number];
export type Quat=[number,number,number,number];
export type Leg={hip:Vec3,knee:Vec3,ankle:Vec3};
export type Mode='shift'|'step';
const add=(a:Vec3,b:Vec3):Vec3=>a.map((v,i)=>v+b[i]) as Vec3;
const sub=(a:Vec3,b:Vec3):Vec3=>a.map((v,i)=>v-b[i]) as Vec3;
const mul=(a:Vec3,s:number):Vec3=>a.map(v=>v*s) as Vec3;
const dot=(a:Vec3,b:Vec3)=>a.reduce((s,v,i)=>s+v*b[i],0);
const norm=(v:Vec3)=>Math.hypot(...v);
const unit=(v:Vec3):Vec3=>mul(v,1/norm(v));
const cross=(a:Vec3,b:Vec3):Vec3=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x));
const smooth=(t:number)=>{t=clamp(t,0,1);return t*t*(3-2*t)};
const orthogonal=(a:Vec3):Vec3=>unit(cross(a,Math.abs(a[0])<.8?[1,0,0]:[0,1,0]));
export function fromTo(a:Vec3,b:Vec3):Quat{
 const u=unit(a),v=unit(b),d=clamp(dot(u,v),-1,1);
 if(d<-1+1e-10)return [...orthogonal(u),0];
 const q:Quat=[...cross(u,v),1+d];const n=Math.hypot(...q);return q.map(x=>x/n) as Quat;
}
export function solveLeg(leg:Leg,offset:Vec3,target:Vec3){
 if(![...leg.hip,...leg.knee,...leg.ankle,...offset,...target].every(Number.isFinite))throw Error('Non-finite IK input');
 const upper=sub(leg.knee,leg.hip),lower=sub(leg.ankle,leg.knee),a=norm(upper),b=norm(lower);
 if(Math.min(a,b)<1e-6)throw Error('Degenerate IK link');
 const h=add(leg.hip,offset),d=sub(target,h),dist=norm(d),restAxis=unit(sub(leg.ankle,leg.hip));
 if(!restAxis.every(Number.isFinite))throw Error('Degenerate rest axis');
 const axis=dist>1e-9?unit(d):restAxis;
 const reach=clamp(dist,Math.abs(a-b)+1e-7,a+b-1e-7);
 const restPole=sub(upper,mul(restAxis,dot(upper,restAxis)));
 const projected=sub(restPole,mul(axis,dot(restPole,axis)));
 const pole=norm(projected)>1e-9?unit(projected):orthogonal(axis);
 const along=(a*a-b*b+reach*reach)/(2*reach);
 const k=add(h,add(mul(axis,along),mul(pole,Math.sqrt(Math.max(0,a*a-along*along)))));
 const ankle=add(h,mul(axis,reach));
 return {hip:h,knee:k,ankle,hipRotation:fromTo(upper,sub(k,h)),kneeRotation:fromTo(lower,sub(ankle,k)),error:norm(sub(ankle,target)),clamped:Math.abs(dist-reach)>1e-8};
}
// One in-place cycle. Feet remain at their rest locations outside swing.
// Support-side shift precedes lift; this is a kinematic heuristic, not physics/COM estimation.
export function motionTargets(mode:Mode,phase:number){
 if(!Number.isFinite(phase))throw Error('Invalid phase');
 const t=clamp(phase,0,1),offset:Vec3=[0,0,0],feet:[Vec3,Vec3]=[[0,0,0],[0,0,0]],support:[boolean,boolean]=[true,true];
 if(mode==='shift'){
  const envelope=Math.sin(Math.PI*t)**2;
  offset[0]=.025*Math.sin(2*Math.PI*t)*envelope;offset[1]=-.035*envelope;
 }else if(mode==='step'){
  const half=t<.5?0:1,u=t*2-half,side=half===0?-1:1;
  const shift=smooth(u/.22)*(1-smooth((u-.78)/.22));
  const lift=u>.25&&u<.75?Math.sin(Math.PI*(u-.25)/.5)**2:0;
  offset[0]=side*.035*shift;offset[1]=-.035*shift;
  feet[half]=[0,.025*lift,.018*lift];support[half]=lift===0;
 }else throw Error('Unknown IK mode');
 return {offset,feet,support};
}
export function solveMotion(legs:[Leg,Leg],mode:Mode,phase:number){
 const t=motionTargets(mode,phase),solutions=legs.map((leg,i)=>solveLeg(leg,t.offset,add(leg.ankle,t.feet[i])));
 return {...t,solutions};
}
