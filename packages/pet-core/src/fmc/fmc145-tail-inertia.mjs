// Physics: bounded lateral impulse on fresh local tail rotations, not a force solver.
export const TAIL_BONES=Object.freeze(['tail_base','tail_mid','tail_bend','tail_tip']);
export const TAIL_INERTIA_CLIPS=Object.freeze(['FMC119_Idle_D','R2 walk']);
const PEAK=.24, END=6*PEAK, DEGREES=[1,2,3,4];
export function tailInertiaEligible(state,contact){return contact===false&&!state?.transitioning&&!state?.posture&&TAIL_INERTIA_CLIPS.includes(state?.name);}
export function tailImpulseEnvelope(elapsed){
 if(!Number.isFinite(elapsed))throw new RangeError('invalid tail time');
 if(elapsed<=0||elapsed>=END)return 0;
 const x=elapsed/PEAK,t=Math.max(0,x-5),fade=1-t*t*(3-2*t);
 return x*Math.exp(1-x)*fade;
}
function apply(pose,value){
 if(value===0)return pose;
 const bones={...pose.bones};
 for(let i=0;i<TAIL_BONES.length;i++){
  const k=TAIL_BONES[i],q=Array.from(bones[k]??[]);
  if(q.length!==4||!q.every(Number.isFinite)||Math.hypot(...q)<1e-8)throw new RangeError('invalid tail bone '+k);
  const [x,y,z,w]=q,a=-value*DEGREES[i]*Math.PI/360,s=Math.sin(a),c=Math.cos(a);
  const out=[x*c-z*s,y*c+w*s,z*c+x*s,w*c-y*s],n=Math.hypot(...out);
  bones[k]=out.map(v=>v/n);
 }
 return {...pose,bones};
}
export function createTailInertia(){
 let event=null,eligible=false;
 return Object.freeze({
  request(strength,time,paused=false){
   if(!Number.isFinite(strength)||Math.abs(strength)>1||!Number.isFinite(time))throw new RangeError('invalid normalized tail impulse');
   if(!eligible||paused||event||strength===0)return false;
   event={strength,start:time};return true;
  },
  apply(pose,time,allowed){
   eligible=allowed===true;
   if(!eligible){event=null;return pose;}
   if(!event)return pose;
   const elapsed=time-event.start;
   if(elapsed>=END){event=null;return pose;}
   return apply(pose,event.strength*tailImpulseEnvelope(elapsed));
  },
  reset(){event=null;eligible=false;}
 });
}
