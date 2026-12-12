// FMC84 bounded reverse turn and accelerating walk targets, not running or runtime IK.
const vec=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
const rotate=(v,y)=>[Math.cos(y)*v[0]+Math.sin(y)*v[2],v[1],-Math.sin(y)*v[0]+Math.cos(y)*v[2]];
const add=(a,b)=>a.map((x,i)=>x+b[i]),mix=(a,b,e)=>a.map((x,i)=>x+(b[i]-x)*e);
export function sampleFmc84({mode,time,restAnkles}){
 const reverse=mode==='reverse';
 if(!reverse&&mode!=='pace')throw Error('Invalid gait mode');
 const frames=reverse?[16,16,16,16]:[20,16,12,10],total=frames.reduce((a,b)=>a+b,0);
 if(!Number.isFinite(time)||time<0||time>total/25)throw Error('Invalid gait time');
 if(!vec(restAnkles?.posX)||!vec(restAnkles?.negX))throw Error('Invalid ankle anchors');
 const f=time*25;let phase=0,start=0;
 while(phase<3&&f>=start+frames[phase]){start+=frames[phase++];}
 const u=Math.max(0,Math.min(1,(f-start)/frames[phase])),e=u*u*(3-2*u),b=(u===0||u===1)?0:Math.sin(Math.PI*u)**2;
 const knots=[0,.5,1.5,2.5,3],slopes=reverse?[0,1,1,1,0]:[0,1.5,2,2,0].map(x=>x*frames[phase]/25);
 const k=(2*u**3-3*u*u+1)*knots[phase]+(u**3-2*u*u+u)*slopes[phase]+(-2*u**3+3*u*u)*knots[phase+1]+(u**3-u*u)*slopes[phase+1];
 const arc=k=>{
  if(!reverse)return {translation:[0,0,.12*k],yaw:0};
  const yaw=-k*Math.PI/18,rad=-.09/(Math.PI/18);
  return {translation:[rad*(1-Math.cos(yaw)),0,rad*Math.sin(yaw)],yaw};
 };
 const a=arc(k),sign=(phase%2===0?-1:1)*(reverse?-1:1),swing=sign<0?'posX':'negX',support=sign<0?'negX':'posX';
 const root=add(a.translation,rotate([sign*.012*b,-.012*b,0],a.yaw)),feet={};
 for(const s of ['posX','negX']){
  const p=arc(s===support?phase:Math.max(0,phase-1)),q=arc(s===support?phase:Math.min(3,phase+1));
  const anchor=restAnkles[s],world=mix(add(rotate(anchor,p.yaw),p.translation),add(rotate(anchor,q.yaw),q.translation),e);
  if(s===swing)world[1]+=.045*b;
  feet[s]={world,yaw:p.yaw+(q.yaw-p.yaw)*e};
 }
 return {root,rootYaw:a.yaw,feet,support,swing,bodyDegrees:{spineRoll:sign*2*b,chestRoll:-sign*b,headRoll:-sign*1.5*b,tailBaseYaw:sign*4*b,tailMidYaw:sign*2*b},physicalRequests:{},admitted:false};
}
