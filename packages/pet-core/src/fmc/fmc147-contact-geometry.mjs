// Evaluates actual Three CPU skin/morph vertices in a detached scratch rig.
// Never writes visible or Motion rigs; root Y in asset-local model units.
export function createContactGeometry(root,body,apply){
 const torso=new Set(['pelvis_probe','spine_probe','chest_probe']),meshes=[],masks=new Map();
 root.traverse(m=>{if(m.isMesh)meshes.push(m);});
 body.traverse(m=>{
  if(!m.isSkinnedMesh)return;
  const a=m.geometry.attributes,indices=a.skinIndex,weights=a.skinWeight,mask=[];
  if(!indices||!weights)throw Error('missing skin data');
  const get=['getX','getY','getZ','getW'];
  for(let i=0;i<a.position.count;i++){
   let t=0,tail=0;for(const k of get){const name=m.skeleton.bones[indices[k](i)].name,w=weights[k](i);if(torso.has(name))t+=w;if(name.startsWith('tail_'))tail+=w;}
   if(t>=.75&&tail<.05)mask.push(i);
  }masks.set(m,mask);
 });
 if(!meshes.length||!masks.size)throw Error('no geometry');
 function heights(pose){
  apply(pose);root.updateMatrixWorld(true);const selected=[];let minimum=Infinity;
  for(const m of meshes){if(m.isSkinnedMesh)m.skeleton.update();const v=m.position.clone(),mask=masks.get(m)??[];let k=0;
   for(let i=0;i<m.geometry.attributes.position.count;i++){
    m.getVertexPosition(i,v).applyMatrix4(m.matrixWorld);if(!Number.isFinite(v.x)||!Number.isFinite(v.y)||!Number.isFinite(v.z))throw Error('invalid vertex');
    minimum=Math.min(minimum,v.y);if(mask[k]===i){selected.push(v.y);k++;}
   }
  }return {selected,minimum};
 }
 return (reference,candidate)=>{
  const a=heights(reference),b=heights(candidate);if(a.selected.length!==b.selected.length||a.selected.length<32)throw Error('support sample mismatch');
  const sorted=a.selected.slice().sort((x,y)=>x-y),p=(sorted.length-1)*.005,i=Math.floor(p),edge=sorted[i]+(sorted[Math.min(i+1,sorted.length-1)]-sorted[i])*(p-i)+.035;
  const ids=[];for(let i=0;i<a.selected.length;i++)if(a.selected[i]<=edge)ids.push(i);
  return {reference:ids.map(i=>a.selected[i]),candidate:ids.map(i=>b.selected[i]),referenceMinimum:a.minimum,candidateMinimum:b.minimum};
 };
}
