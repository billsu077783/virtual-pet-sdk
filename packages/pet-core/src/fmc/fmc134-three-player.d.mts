import type {Group} from "three";
import type {BodyOwnership,Controller,Pose,RuntimeFrame} from "./index.mjs";
export interface ThreeMotionOptions {loop?:boolean;speed?:number;transition?:number;ownership?:BodyOwnership;contact:boolean;}
export interface ThreePose extends Pose {translations:Record<string,ArrayLike<number>>;scales:Record<string,ArrayLike<number>>;}
export interface FmcThreePlayer {
 scene:Group;clips:{name:string;duration:number}[];
 advance(dt?:number):RuntimeFrame<ThreePose>;play(name:string,options:ThreeMotionOptions):RuntimeFrame<ThreePose>;
 getMotionState():{name:string;transitioning:boolean};
 reset():RuntimeFrame<ThreePose>;dispose():void;
 setEmotion:Controller["setEmotion"];requestYawn:Controller["requestYawn"];
 pause():void;resume():void;getClock:Controller["getClock"];
}
export function createFmcThreePlayer(glb:Uint8Array|ArrayBuffer,options?:{controllerOptions?:{seed?:number;autoBlink?:boolean;emotionPeriod?:number;breathPeriod?:number}}):Promise<FmcThreePlayer>;
