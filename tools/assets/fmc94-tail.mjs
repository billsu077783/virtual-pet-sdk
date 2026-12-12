// FMC94 bounded tail axis and delayed four-link wave diagnostic. Not a runtime safety range.
const bones=['tail_base','tail_mid','tail_bend','tail_tip'];
const motions=[['y',[-12,-15,-12,-8]],['y',[12,15,12,8]],['x',[-8,-10,-8,-5]],['x',[8,10,8,5]],['x',[-5,-12,-16,-18]],['x',[5,12,16,18]]];
export function sampleTailProbe({time}){
 if(!Number.isFinite(time)||time<0||time>80/25)throw Error('Invalid tail probe time');
 const raw=time*25,f=Math.abs(raw-Math.round(raw))<1e-9?Math.round(raw):raw;
 let axis,angles;
 if(f<48){
  const phase=Math.floor(f/8),u=(f-phase*8)/8;
  const [a,amp]=motions[phase];axis=a;const e=u===0?0:Math.sin(Math.PI*u)**2;
  angles=amp.map(x=>x*e);
 }else{
  axis='y';angles=[12,15,12,8].map((a,i)=>{
   const u=(f-48-i*2)/26;
   return u>0&&u<1?a*Math.sin(2*Math.PI*u)*Math.sin(Math.PI*u)**2:0;
  });
 }
 const q={};
 for(let i=0;i<4;i++){
  const h=angles[i]*Math.PI/360,v=[0,0,0,1];v[axis==='x'?0:1]=Math.sin(h);v[3]=Math.cos(h);q[bones[i]]=v;
 }
 return {axis,angles,q,physicalRequests:{},admitted:false};
}

// Independent local-axis probe. Intermediate angles are diagnostics, not certified safe.
// Negative base X at -15 degrees failed the ground-clearance probe; reject that direction here.
export function sampleIndependentTailAxis({bone,axis,degrees}){
 if(!bones.includes(bone)||!['x','y','z'].includes(axis)||!Number.isFinite(degrees)||Math.abs(degrees)>15||(bone==='tail_base'&&axis==='x'&&degrees<0))throw Error('Invalid or excluded tail axis probe');
 const q=Object.fromEntries(bones.map(b=>[b,[0,0,0,1]]));
 const h=degrees*Math.PI/360;q[bone]['xyz'.indexOf(axis)]=Math.sin(h);q[bone][3]=Math.cos(h);
 return {bone,axis,degrees,q,physicalRequests:{},admitted:false};
}
