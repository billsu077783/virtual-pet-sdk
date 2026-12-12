// One actual posed-mesh ray test on pointer down; no bounding-box-only hit.
// Recompute skinned bounds because cached Three bounds may describe an old pose.
export function hitFmcPet(root,camera,raycaster,ndc){
 if(!root||!Number.isFinite(ndc.x)||!Number.isFinite(ndc.y)||Math.abs(ndc.x)>1||Math.abs(ndc.y)>1)return false;
 root.updateWorldMatrix(true,true);camera.updateMatrixWorld(true);
 const meshes=[];
 root.traverse(m=>{
  if(!m.isMesh)return;
  for(let o=m;o;o=o.parent)if(!o.visible)return;
  if(m.isSkinnedMesh){m.skeleton.update();m.computeBoundingSphere();if(m.boundingBox)m.computeBoundingBox();}
  meshes.push(m);
 });
 raycaster.setFromCamera(ndc,camera);
 return raycaster.intersectObjects(meshes,false).length>0;
}

// Keep the host placement anchor in the camera plane. This bounds its center,
// not the whole silhouette, and does not modify Motion root transforms.
export function createDragProjection(camera,center,origin,width,height){
 if(![width,height].every(v=>Number.isFinite(v)&&v>0))throw new RangeError('invalid viewport');
 camera.updateMatrixWorld(true);
 const ndc=center.clone().project(camera);
 if(![ndc.x,ndc.y,ndc.z].every(Number.isFinite)||ndc.z< -1||ndc.z>1)throw new RangeError('placement outside camera depth');
 const base=ndc.clone().unproject(camera),start=origin.clone();
 const clamp=(v,initial)=>Math.max(Math.min(-.8,initial),Math.min(Math.max(.8,initial),v));
 return (dx,dy)=>{
  if(!Number.isFinite(dx)||!Number.isFinite(dy))throw new RangeError('invalid drag displacement');
  const target=ndc.clone();target.x=clamp(ndc.x+2*dx/width,ndc.x);target.y=clamp(ndc.y-2*dy/height,ndc.y);
  return start.clone().add(target.unproject(camera).sub(base));
 };
}
