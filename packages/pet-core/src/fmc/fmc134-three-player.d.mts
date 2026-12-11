import type {Group} from "three";
import type {BodyOwnership,Controller,Pose,RuntimeFrame,PostureId,PostureOptions,FmcAssetProfile,FmcMotionInput,ContactElasticState} from "./index.mjs";
export interface ThreeMotionOptions {loop?:boolean;speed?:number;transition?:number;ownership?:BodyOwnership;contact:boolean;}
export interface ThreePose extends Pose {translations:Record<string,ArrayLike<number>>;scales:Record<string,ArrayLike<number>>;}
export interface FmcThreePlayer {
 scene:Group;clips:{name:string;duration:number}[];
 advance(dt?:number,input?:FmcMotionInput):RuntimeFrame<ThreePose>;play(name:string,options:ThreeMotionOptions):RuntimeFrame<ThreePose>;
 playPosture(id:PostureId,options?:PostureOptions):RuntimeFrame<ThreePose>;
 /** Returns true only if the authored exit was advanced; also cancels any queued posture. */
 exitPosture():boolean;
 /** Explicit normalized lateral impulse, allowed only on eligible stable motion. */
 requestTailImpulse(strength:number):boolean;
 /** Diagnostic: bounded elastic response during stable authored lying hold only. CPU-intensive. */
 requestContactElastic():boolean;
 getContactElasticState():ContactElasticState;
 switchPosture(id:PostureId,options?:PostureOptions):RuntimeFrame<ThreePose>;
 getMotionState():{name:string;transitioning:boolean;posture?:PostureId;phase?:'enter'|'hold'|'exit'|'done';queuedPosture?:PostureId;indefinite?:boolean};
 reset():RuntimeFrame<ThreePose>;dispose():void;
 setEmotion:Controller["setEmotion"];requestYawn:Controller["requestYawn"];
 pause():void;resume():void;getClock:Controller["getClock"];
}
export function createFmcThreePlayer(glb:Uint8Array|ArrayBuffer,options?:{assetProfile?:FmcAssetProfile;controllerOptions?:{seed?:number;autoBlink?:boolean;emotionPeriod?:number;breathPeriod?:number}}):Promise<FmcThreePlayer>;
