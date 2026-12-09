// Diagnostic only: apply old identity-bind arm deltas in the new Idle-parent basis.
// Do not copy the old local quaternion onto a new shoulder/elbow/wrist.
const I=[0,0,0,1];
const mul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
const inv=q=>[-q[0],-q[1],-q[2],q[3]];
function unit(q){if(!q||q.length!==4||!q.every(Number.isFinite)||Math.abs(Math.hypot(...q)-1)>1e-6)throw Error('Invalid gait quaternion');return q.map(x=>x/Math.hypot(...q));}
export function retargetGaitArms(legacy,idle,manual){
 const out={};
 for(const side of ['posX','negX']){
  let parent=I;
  for(const joint of ['shoulder','elbow','wrist']){
   const key='R26H_'+side+'_'+joint,rest=unit(idle[key]),delta=unit(legacy[side+'_'+joint]),base=unit(manual[key]);
   out[key]=unit(mul(mul(mul(inv(parent),delta),parent),base));
   parent=unit(mul(parent,rest));
  }
 }
 return out;
}
