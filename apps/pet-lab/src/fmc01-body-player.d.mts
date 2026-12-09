import type {createR3Solver} from './motion-r3.ts';
import type {Vec3,Leg} from './foot-ik.ts';
import type {BODY_MODES,BODY_STYLES} from './fmc01-body-layer.mjs';
export type BodyConfig={mode:typeof BODY_MODES[number];style:typeof BODY_STYLES[number]};
type Solve=ReturnType<typeof createR3Solver>;
type Sample=ReturnType<Solve>;
export const SEAM_TOLERANCE:number;
export function placeBodySegment(sample:Sample,pivot:Vec3,origin:Vec3,yaw:number):Sample;
export function bodySeam(a:Sample,b:Sample):{ok:boolean;error:number};
export function createBodyPlayer(solve:Solve,pivot:Vec3,geometry?:{pivot:Vec3;legs:[Leg,Leg]}):{
 state():{active:boolean;config:BodyConfig|null;queued:BodyConfig|null;phase:number;playing:boolean;blocked:number|null;stopping:boolean;braking:boolean;heldEarly:boolean;brakeTarget:number|null;landingEnabled:boolean;landingActive:boolean;landed:boolean};
 enableLanding(enabled:boolean):void;sample():Sample|undefined;clear():void;request(next:BodyConfig):void;stop():void;pause():void;resume():void;seek(next:BodyConfig,p:number):void;advance(dt:number):void;
};
