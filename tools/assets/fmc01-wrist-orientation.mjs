// Diagnostic only: xyzw quaternions. Inputs are measured posed geometry normal and world frames.
// Only returns a local wrist rotation; no collision, morphology or safety certification.
export function wristOrientation({parentWorld,wristWorld,normal,target,twistDeg=0,strength=1}) {
  const unit=(a,n)=>{if(!Array.isArray(a)||a.length!==n||!a.every(Number.isFinite))throw Error("Invalid vector/quaternion");const l=Math.hypot(...a);if(l<1e-12||!Number.isFinite(l))throw Error("Degenerate vector/quaternion");return a.map(x=>x/l);};
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const mul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
  const inv=q=>[-q[0],-q[1],-q[2],q[3]];
  const axisAngle=(a,t)=>[...a.map(v=>v*Math.sin(t/2)),Math.cos(t/2)];
  if(!Number.isFinite(twistDeg)||Math.abs(twistDeg)>180||!Number.isFinite(strength)||strength<0||strength>1)throw Error("Invalid wrist orientation amount");
  const a=unit(normal,3),b=unit(target,3),p=unit(parentWorld,4),w=unit(wristWorld,4);
  const c=cross(a,b),sin=Math.hypot(...c),cos=Math.max(-1,Math.min(1,dot(a,b)));
  let swing=[0,0,0,1];
  if(sin>=1e-12)swing=axisAngle(c.map(v=>v/sin),Math.atan2(sin,cos)*strength);
  else if(cos<0){const k=a.map(Math.abs).reduce((best,v,i,arr)=>v<arr[best]?i:best,0);const basis=[0,0,0];basis[k]=1;swing=axisAngle(unit(cross(a,basis),3),Math.PI*strength);}
  const twist=axisAngle(b,twistDeg*Math.PI/180*strength);
  return unit(mul(inv(p),mul(twist,mul(swing,w))),4);
}
