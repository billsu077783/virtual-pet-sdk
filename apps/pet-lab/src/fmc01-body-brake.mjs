// Finite-track early brake: time-remap to a verified flat double-support frame.
// No new foot path, mesh contact or arbitrary stance retarget is implied.
export const RESUME_SECONDS=.2;
export function flatSupport(s){
 return !s.airborne&&s.support.length===2&&s.support.every(Boolean)&&
 s.footPitch.length===2&&s.footPitch.every(x=>Number.isFinite(x)&&Math.abs(x)<=1e-7)&&
 s.lift.length===2&&s.lift.every(x=>Number.isFinite(x)&&Math.abs(x)<=1e-7)&&
 s.solutions.length===2&&s.solutions.every(x=>!x.clamped&&Number.isFinite(x.error)&&x.error<=1e-7);
}
function contactPhases(mode){
 if(mode==='step'||mode==='hop')return [.5];
 if(mode.startsWith('turn-'))return [1/3,2/3];
 if(['walk','run','walk-jump','run-jump'].includes(mode))return Array.from({length:6},(_,i)=>(i+1)/7);
 if(mode==='walk-run')return [...Array.from({length:7},(_,i)=>(i+1)*.5/5.9),...Array.from({length:6},(_,i)=>(3.5+(i+1)*2.4/7)/5.9)];
 return [];
}
export function planBodyBrake(solve,config,phase,speed=1){
 if(!Number.isFinite(phase)||phase<0||phase>1||!Number.isFinite(speed)||speed<=0||speed>1)return null;
 const duration=solve(config.mode,phase,config.style).duration,remaining=(1-phase)*duration;
 if(!(duration>0&&Number.isFinite(duration)))throw Error('Invalid duration');
 for(const target of contactPhases(config.mode)){
  const distance=(target-phase)*duration,time=2*distance/speed;
  // At least 80 ms to contact at normal speed; only use if faster than segment end.
  if(distance<.08||time>=remaining-1e-9||!flatSupport(solve(config.mode,target,config.style)))continue;
  return {start:phase,target,seconds:time,elapsed:0,speed,duration};
 }
 return null;
}
export function brakePhase(b,elapsed){
 const t=Math.min(1,Math.max(0,elapsed/b.seconds));
 return t===1?b.target:b.start+(b.target-b.start)*(2*t-t*t);
}
