export type Motion = 'idle' | 'walk' | 'jump' | 'sleep';
export type Pose = { lift:number; squash:number; sway:number; tail:number; stride:number; eye:number };
export const clamp = (x:number, min:number, max:number) => Math.max(min,Math.min(max,x));
export function blend(a:Pose,b:Pose,t:number):Pose {
  const f=clamp(t,0,1), mix=(x:number,y:number)=>x+(y-x)*f;
  return {lift:mix(a.lift,b.lift),squash:mix(a.squash,b.squash),sway:mix(a.sway,b.sway),tail:mix(a.tail,b.tail),stride:mix(a.stride,b.stride),eye:mix(a.eye,b.eye)};
}
export function samplePose(motion:Motion,t:number):Pose {
  const time=Math.max(0,t), breathing=Math.sin(time*2.8)*.023;
  const idle:Pose={lift:0,squash:1+breathing,sway:Math.sin(time*1.4)*.025,tail:Math.sin(time*2.1)*.18,stride:0,eye:1-Math.pow(Math.max(0,Math.cos(time*1.4)),180)*.96};
  if(motion==='sleep') return {...idle,squash:.84+breathing*.5,eye:.06,tail:.02,sway:0};
  if(motion==='walk') return {...idle,lift:Math.abs(Math.sin(time*8))*.07,stride:Math.sin(time*8)*.38,sway:Math.sin(time*8)*.045,tail:Math.sin(time*8)*.28};
  if(motion==='jump') {
    const p=clamp(time/0.95,0,1);
    if(p<.2) return {...idle,squash:1-.17*Math.sin(p/.2*Math.PI)};
    if(p<.78) return {...idle,lift:.75*Math.sin((p-.2)/.58*Math.PI),squash:1+.12*Math.sin((p-.2)/.58*Math.PI)};
    return {...idle,squash:1-.19*Math.sin((p-.78)/.22*Math.PI)};
  }
  return idle;
}
export function springStep(value:number,velocity:number,target:number,dt:number):[number,number] {
  const total=clamp(dt,0,.05), steps=Math.max(1,Math.ceil(total*60)), h=total/steps;
  for(let i=0;i<steps;i++){velocity+=((target-value)*100-velocity*16)*h;value+=velocity*h;}
  return [value,velocity];
}
