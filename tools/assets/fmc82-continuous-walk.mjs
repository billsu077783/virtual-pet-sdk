// FMC82 finite four-step diagnostic target sampler, glTF +Y up/+Z forward.
// Geometry and phase data only; not runtime admission, balance or collision.
export function sampleFourStepTargets({time}){
 if(!Number.isFinite(time)||time<0||time>4)throw Error('Invalid four-step time');
 const phase=Math.min(3,Math.floor(time)),u=time-phase;
 const e=u*u*(3-2*u),b=(u===0||u===1)?0:Math.sin(Math.PI*u)**2;
 const step=.12,knots=[0,.5,1.5,2.5,3].map(x=>x*step),slopes=[0,1,1,1,0].map(x=>x*step);
 const z=(2*u**3-3*u*u+1)*knots[phase]+(u**3-2*u*u+u)*slopes[phase]+(-2*u**3+3*u*u)*knots[phase+1]+(u**3-u*u)*slopes[phase+1];
 const sign=phase%2===0?-1:1,swing=phase%2===0?'posX':'negX',support=phase%2===0?'negX':'posX';
 const footOffsets={posX:[0,0,step*(phase===0?e:phase<2?1:phase===2?1+2*e:3)],negX:[0,0,step*(phase<1?0:phase===1?2*e:phase===2?2:2+e)]};
 footOffsets[swing][1]=.055*b;
 return {root:[sign*.018*b,-.010*b,z],footOffsets,support,swing,bodyDegrees:{spineRoll:sign*2*b,chestRoll:-sign*b,headRoll:-sign*1.5*b,tailBaseYaw:sign*4*b,tailMidYaw:sign*2*b},physicalRequests:{},admitted:false};
}
