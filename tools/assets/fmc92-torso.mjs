// FMC92 isolated torso and same-axis counter-rotation diagnostic. No runtime admission.
const axes='xyz', groups=[['spine_probe',[10,5,5]],['chest_probe',[10,10,10]],['combined',[15,10,10]]];
const motions=groups.flatMap(([bone,amps])=>amps.flatMap((amp,i)=>[-1,1].map(sign=>({bone,axis:axes[i],angle:sign*amp}))));
const quat=(axis,angle)=>{
 const a=[0,0,0,1]; if(angle===0)return a;
 const half=angle*Math.PI/360;a[axes.indexOf(axis)]=Math.sin(half);a[3]=Math.cos(half);return a;
};
export function sampleTorsoProbe({time}){
 if(!Number.isFinite(time)||time<0||time>144/25)throw Error('Invalid torso probe time');
 const raw=time*25,f=Math.abs(raw-Math.round(raw))<1e-9?Math.round(raw):raw,i=Math.min(17,Math.floor(f/8)),u=(f-i*8)/8;
 const {bone,axis,angle}=motions[i],amount=u===0||u===1?0:angle*Math.sin(Math.PI*u)**2;
 const q={spine_probe:quat(axis,0),chest_probe:quat(axis,0),head_probe:quat(axis,0)};
 if(bone==='combined'){
  q.spine_probe=quat(axis,amount*2/3);q.chest_probe=quat(axis,amount/3);q.head_probe=quat(axis,-amount);
 }else q[bone]=quat(axis,amount);
 return {bone,axis,angle:amount,q,physicalRequests:{},admitted:false};
}
