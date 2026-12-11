// FMC83 finite +30 degree forward turn target sampler. Diagnostic only.
const arc=k=>{
 const yaw=k*Math.PI/18, radius=.09/(Math.PI/18);
 return {translation:[radius*(1-Math.cos(yaw)),0,radius*Math.sin(yaw)],yaw};
};
const rotate=(v,y)=>[Math.cos(y)*v[0]+Math.sin(y)*v[2],v[1],-Math.sin(y)*v[0]+Math.cos(y)*v[2]];
const add=(a,b)=>a.map((x,i)=>x+b[i]);
const mix=(a,b,e)=>a.map((x,i)=>x+(b[i]-x)*e);
export function sampleForwardTurn({time,restAnkles}){
 if(!Number.isFinite(time)||time<0||time>2.56)throw Error('Invalid turn time');
 for(const side of ['posX','negX'])if(!Array.isArray(restAnkles?.[side])||restAnkles[side].length!==3||!restAnkles[side].every(Number.isFinite))throw Error('Invalid ankle anchor');
 const t=time/.64,phase=Math.min(3,Math.floor(t)),u=t-phase,e=u*u*(3-2*u),b=u===0||u===1?0:Math.sin(Math.PI*u)**2;
 const knots=[0,.5,1.5,2.5,3],slopes=[0,1,1,1,0];
 const k=(2*u**3-3*u*u+1)*knots[phase]+(u**3-2*u*u+u)*slopes[phase]+(-2*u**3+3*u*u)*knots[phase+1]+(u**3-u*u)*slopes[phase+1];
 const a=arc(k),sign=phase%2===0?-1:1,swing=phase%2===0?'posX':'negX',support=phase%2===0?'negX':'posX';
 const root=add(a.translation,rotate([sign*.012*b,-.012*b,0],a.yaw)),feet={};
 for(const s of ['posX','negX']){
  const p=arc(s===support?phase:Math.max(0,phase-1)),q=arc(s===support?phase:Math.min(3,phase+1));
  const anchor=restAnkles[s];
  const world=mix(add(rotate(anchor,p.yaw),p.translation),add(rotate(anchor,q.yaw),q.translation),e);
  if(s===swing)world[1]+=.045*b;
  feet[s]={world,yaw:p.yaw+(q.yaw-p.yaw)*e};
 }
 return {root,rootYaw:a.yaw,feet,support,swing,bodyDegrees:{spineRoll:sign*2*b,chestRoll:-sign*b,headRoll:-sign*1.5*b,tailBaseYaw:sign*4*b,tailMidYaw:sign*2*b},physicalRequests:{},admitted:false};
}
