import type {BodyConfig} from './fmc01-body-player.mjs';
import type {createR3Solver} from './motion-r3.ts';
type Solve=ReturnType<typeof createR3Solver>;
type Brake={start:number;target:number;seconds:number;elapsed:number;speed:number;duration:number};
export const RESUME_SECONDS:number;
export function flatSupport(s:ReturnType<Solve>):boolean;
export function planBodyBrake(solve:Solve,config:BodyConfig,phase:number,speed?:number):Brake|null;
export function brakePhase(b:Brake,elapsed:number):number;
