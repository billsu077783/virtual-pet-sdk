// Lab-only policy: style selection is not a global animation multiplier.
const STYLED=['step','turn-neg','turn-pos','sequence-neg','sequence-pos','walk','route-neg','route-pos','run','walk-run','jump','jump-forward','hop','walk-jump','run-jump'] as const;
export function usesMotionStyle(mode:string):boolean{return STYLED.some(x=>x===mode);}
export function createPreviewFaceClock<Name extends string>(duration:(name:Name)=>number){
 let name:Name|undefined,phase=0,playing=false,follow=true;
 const unit=(x:number)=>Math.min(1,Math.max(0,Number.isFinite(x)?x:0));
 const seconds=(x:number)=>Math.max(0,Number.isFinite(x)?x:0);
 const period=()=>name?Math.max(.001,duration(name)):1;
 return {
  getState:()=>({name,phase,playing,follow}),
  select(next?:Name){name=next;phase=0;playing=false;},
  setFollow(next:boolean,bodyPlaying=false){if(follow===next)return;follow=next;playing=!!name&&follow&&bodyPlaying;},
  syncBody(bodyPlaying:boolean,elapsed?:number){if(!follow)return;if(elapsed!==undefined)phase=name?(seconds(elapsed)%period())/period():0;playing=!!name&&bodyPlaying;},
  seek(t:number){phase=unit(t);playing=false;},
  play(){if(follow||!name)return false;if(phase>=1)phase=0;playing=true;return true;},
  pause(){playing=false;},
  advance(dt:number){if(playing&&name){const next=phase+seconds(dt)/period();if(follow)phase=next%1;else{phase=unit(next);if(phase>=1-1e-12){phase=1;playing=false;}}}return phase;}
 };
}
