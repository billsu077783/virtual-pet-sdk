// FMC81: geometry-only diagnostic targets; not a collision or runtime IK solver.
// Model units, glTF +Y up, +Z forward. Fixed-length knee target in rest bend plane.
const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]), mul=(a,s)=>a.map(x=>x*s);
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0), norm=a=>Math.hypot(...a);
const vec=a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite);
const unit=a=>{const l=norm(a);if(l<1e-10)throw Error('Degenerate bend plane');return mul(a,1/l);};
export function solveFixedLengthKnee({hip,knee,ankle,target}){
 if(![hip,knee,ankle,target].every(vec))throw Error('Invalid leg geometry');
 const a=sub(knee,hip),b=sub(ankle,knee),v=sub(target,hip),l1=norm(a),l2=norm(b),d=norm(v);
 if(l1<1e-7||l2<1e-7||d>=l1+l2-1e-7||d<=Math.abs(l1-l2)+1e-7)throw Error('Unreachable fixed-length target');
 const direction=unit(v),old=unit(sub(ankle,hip));
 let bend=sub(a,mul(old,dot(a,old)));bend=unit(sub(bend,mul(direction,dot(bend,direction))));
 const projection=(d*d+l1*l1-l2*l2)/(2*d);
 return {knee:add(hip,add(mul(direction,projection),mul(bend,Math.sqrt(Math.max(0,l1*l1-projection*projection))))),lengths:[l1,l2],admitted:false};
}
// Measured 2-second start/stop short-step diagnostic, not a cyclic gait.
export function sampleTwoStepTargets({time}){
 if(!Number.isFinite(time)||time<0||time>2)throw Error('Invalid short-step time');
 const phase=Math.min(1,Math.floor(time)),u=time-phase,e=u*u*(3-2*u),s=u===0||u===1?0:Math.sin(Math.PI*u)**2;
 const root=[(phase===0?-1:1)*.018*s,-.012*s,.05*(phase+e)];
 const posX=[0,phase===0?.045*s:0,.1*(phase===0?e:1)];
 const negX=[0,phase===1?.045*s:0,.1*(phase===0?0:e)];
 return {root,footOffsets:{posX,negX},support:phase===0?'negX':'posX',swing:phase===0?'posX':'negX',physicalRequests:{},admitted:false};
}
