// FMC91 independent head/neck axis diagnostic, not a safe range or runtime rig.
const limits={head_probe:{x:35,y:60,z:35},neck_probe:{x:5,y:5,z:5}};
const motions=Object.entries(limits).flatMap(([bone,axes])=>Object.entries(axes).flatMap(([axis,amp])=>[-1,1].map(sign=>({bone,axis,angle:sign*amp}))));
const identity=()=>[0,0,0,1];
export function sampleHeadNeckProbe({time}){
 if(!Number.isFinite(time)||time<0||time>96/25)throw Error('Invalid probe time');
 const raw=time*25,f=Math.abs(raw-Math.round(raw))<1e-9?Math.round(raw):raw;
 const i=Math.min(11,Math.floor(f/8)),u=(f-i*8)/8;
 const {bone,axis,angle}=motions[i],amount=u===0||u===1?0:angle*Math.sin(Math.PI*u)**2;
 const q={head_probe:identity(),neck_probe:identity()},half=amount*Math.PI/360;
 q[bone]['xyz'.indexOf(axis)]=Math.sin(half);q[bone][3]=Math.cos(half);
 return {bone,axis,angle:amount,q,physicalRequests:{},admitted:false};
}
