// Deterministic diagnostic phase schedules, not a continuous runtime playback test.
export function auditGesturePhases(bodyPhase,duration,mode='synchronized'){
 if(!Number.isFinite(bodyPhase)||bodyPhase<0||bodyPhase>1||!Number.isFinite(duration)||duration<=0)throw Error('Invalid body phase or duration');
 if(mode==='synchronized')return [{side:'posX',phase:bodyPhase}];
 if(mode!=='independent')throw Error('Invalid phase mode');
 return ['posX','negX'].map((side,i)=>({side,phase:((bodyPhase*duration+.37+i*.83)/3)%1}));
}
export function matchedFootDelta(feet,base,overlay){
 let max=0;
 for(const {refs} of Object.values(feet)){
  for(const [k,i] of refs){
   const a=base[k],b=overlay[k],j=3*i;
   const d=Math.hypot(a[j]-b[j],a[j+1]-b[j+1],a[j+2]-b[j+2]);
   if(!Number.isFinite(d))throw Error('Invalid foot vertex');
   max=Math.max(max,d);
  }
 }
 return max;
}
