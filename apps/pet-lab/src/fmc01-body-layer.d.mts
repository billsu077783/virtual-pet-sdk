import type {resolvePose} from '../../../packages/pet-core/src/fmc01-contract.mjs';
import type {Leg,Vec3,Quat} from './foot-ik.ts';
export const BODY_JOINTS:string[];
export const BODY_MODES:readonly ['shift','step','walk','run','walk-run','turn-pos','turn-neg','jump','jump-forward','hop','walk-jump','run-jump'];
export const BODY_STYLES:readonly ['gentle','natural','lively'];
export function bodyOwns(id:string):boolean;
export function bodyGeometry(nodes:Record<string,{parent:string;translation:number[];rotation:number[];scale:number[]}>):{pivot:Vec3;legs:[Leg,Leg]};
export function composeBody(base:ReturnType<typeof resolvePose>,sample?:{rotations:Record<string,Quat>;offset:Vec3}):ReturnType<typeof resolvePose>&{pelvisOffset:Vec3};
