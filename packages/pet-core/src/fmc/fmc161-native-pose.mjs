// Native renderer diagnostic packet. Local glTF TRS -> column-major matrix.
// Not a host message, not a new motion system. Generated locally from final pose.
export function localMatrix(rotation,translation,scale){
 const valid=(a,n)=>a?.length===n&&Array.from(a).every(Number.isFinite);
 if(!valid(rotation,4)||!valid(translation,3)||!valid(scale,3))throw Error('invalid local TRS');
 const len=Math.hypot(...rotation);if(len<1e-8)throw Error('invalid quaternion');
 const [x,y,z,w]=Array.from(rotation,v=>v/len),[sx,sy,sz]=scale;
 const m=[(1-2*(y*y+z*z))*sx,2*(x*y+z*w)*sx,2*(x*z-y*w)*sx,0,
 2*(x*y-z*w)*sy,(1-2*(x*x+z*z))*sy,2*(y*z+x*w)*sy,0,
 2*(x*z+y*w)*sz,2*(y*z-x*w)*sz,(1-2*(x*x+y*y))*sz,0,
 ...translation,1];
 if(m.some(v=>!Number.isFinite(Math.fround(v))))throw Error('float32 overflow');
 return m.map(Math.fround);
}
export function encodeNativePose(pose,nodes,morphCounts){
 if(!Array.isArray(nodes)||new Set(nodes).size!==nodes.length||nodes.some(n=>typeof n!=='string'||!n))throw Error('invalid nodes');
 const transforms=nodes.map(name=>({name,matrix:localMatrix(pose.bones[name],pose.translations[name],pose.scales[name])}));
 const morphs=Object.entries(morphCounts).map(([name,count])=>{
  const a=pose.morphs[name];
  if(!nodes.includes(name)||!Number.isSafeInteger(count)||count<1||a?.length!==count||Array.from(a).some(v=>!Number.isFinite(v)||!Number.isFinite(Math.fround(v))))throw Error('invalid morph layout');
  return {name,weights:Array.from(a,Math.fround)};
 });
 return {version:1,transforms,morphs};
}
