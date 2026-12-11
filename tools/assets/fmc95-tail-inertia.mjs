// FMC95 bounded event-driven damped tail overlay and finite combined-pose diagnostic.
// Angles in degrees, time in seconds. A prescribed impulse response, not a rigid/soft-body solver.
const bones=['tail_base','tail_mid','tail_bend','tail_tip'];
const amps=[6,9,12,15], duration=.96, delay=.04;
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const smooth=u=>u*u*(3-2*u);
const envelope=u=>u<=0||u>=1?0:Math.sin(Math.PI*u)**2;
// Normalize the first peak of exp(-5t) sin(11t).
const peakTime=Math.atan(11/5)/11, peak=Math.exp(-5*peakTime)*Math.sin(11*peakTime);
export function sampleTailImpulse({time,events,enabled=true}){
 if(!Number.isFinite(time)||time<0||!Array.isArray(events)||events.length>64||typeof enabled!=='boolean')throw Error('Invalid impulse input');
 for(const e of events)if(!e||!Number.isFinite(e.time)||e.time<0||!Number.isFinite(e.strength)||Math.abs(e.strength)>1)throw Error('Invalid impulse event');
 const angles=amps.map((amp,i)=>{
  if(!enabled)return 0;
  const sum=events.reduce((s,e)=>{
   const t=time-e.time-i*delay;
   if(t<=1e-12||t>=duration-1e-12)return s;
   const fade=t<=.72?1:1-smooth((t-.72)/(.96-.72));
   return s+e.strength*Math.exp(-5*t)*Math.sin(11*t)*fade/peak;
  },0);
  return clamp(sum,-1,1)*amp;
 });
 const q=Object.fromEntries(bones.map((b,i)=>[b,[0,Math.sin(angles[i]*Math.PI/360),0,Math.cos(angles[i]*Math.PI/360)]]));
 return {angles,q,active:angles.some(a=>a!==0),admitted:false};
}
export function sampleCombinedBody({time}){
 if(!Number.isFinite(time)||time<0||time>96/25)throw Error('Invalid combined time');
 const raw=time*25,f=Math.abs(raw-Math.round(raw))<1e-9?Math.round(raw):raw;
 const phase=Math.min(1,Math.floor(f/48)),local=f-phase*48,sign=phase===0?1:-1,e=envelope(local/16);
 const root=[sign*.008*e,0,0],pelvis=[0,sign*4*e,0],spine=[5*e,0,0],chest=[0,sign*3*e,0],headWorld=[0,sign*20*e,sign*8*e];
 const events=[{time:(phase*48+4)/25,strength:sign*.7},{time:(phase*48+12)/25,strength:-sign*.6}];
 return {root,pelvis,spine,chest,headWorld,tail:sampleTailImpulse({time:f/25,events}),support:['posX','negX'],admitted:false};
}
