/** Experimental FMC128-only runtime. No production/renderer admission. */
export type Emotion = 'neutral'|'happy'|'laugh'|'squintSmile'|'sad'|'aggrieved'|'disdain'|'angry'|'fierce'|'clingy'|'shy'|'enjoyment'|'thinking'|'confused'|'dizzy'|'sleepy'|'sleep'|'surprised';
export interface Ownership { contact:boolean; face?:boolean; head?:boolean; gaze?:boolean; ear?:boolean; breath?:boolean; }
export interface Frame {
  time:number; emotion:Emotion; strength:number; paused:boolean; transitioning:boolean;
  ownership:Required<Ownership>; suppressed:string[];
  control:{body:Record<number,number>; lidPos:number[]; lidNeg:number[]; jawDegrees:number;
    lowerToothL:{target:string;weight:number}; roundToothL:{target:string;weight:number}; roundToothR:{target:string;weight:number};
    motion:{head:number[];neck:number[];gaze:number[];ear:number;tongue:number};
    physiology:{breath:number;tongue:number[]}};
}
export interface Controller {
  setEmotion(name:Emotion,intensity?:number,duration?:number):boolean;
  requestYawn():boolean; advance(dt:number,ownership:Ownership):Frame; sample(ownership:Ownership):Frame;
  pause():void; resume():void; reset():void; getClock():{time:number;paused:boolean};
}
export interface Pose {
  bones:Record<string,ArrayLike<number>>;
  morphs:Record<string,ArrayLike<number>>;
}
export const EXPRESSIONS:readonly Emotion[];
export const FMC128_SHA256:string;
export const RIG_LAYOUT:Readonly<Record<string,readonly string[]>>;
export const OWNED_BONES:readonly string[];
export function createFmcController(options?:{seed?:number;autoBlink?:boolean;emotionPeriod?:number;breathPeriod?:number}):Controller;
export function createFmcBinding(glb:Uint8Array|ArrayBuffer):Promise<{readonly assetSHA256:string;apply<T extends Pose>(base:T,frame:Frame):Omit<T,"bones"|"morphs"> & Pose}>;

export type BodyOwnership = Omit<Ownership,"contact">;
export interface PhysicsConstraints {contact:boolean;}
export interface MotionSample<T extends Pose=Pose> {pose:T;ownership?:BodyOwnership;}
export interface RuntimeFrame<T extends Pose=Pose> {
 time:number;motion:MotionSample<T>;expression:Frame;physics:PhysicsConstraints;
 pose:Omit<T,"bones"|"morphs"> & Pose;
}
export function resolveFmcOwnership(body:BodyOwnership|undefined,physics:PhysicsConstraints):Required<Ownership>;
export function createFmcRuntime<T extends Pose>(options:{
 binding:Awaited<ReturnType<typeof createFmcBinding>>;
 body:{sample(time:number):MotionSample<T>};
 physics:{sample(input:{time:number;motion:MotionSample<T>}):PhysicsConstraints};
 controllerOptions?:Parameters<typeof createFmcController>[0];
}):Omit<Controller,"advance"|"sample"> & {advance(dt?:number):RuntimeFrame<T>;sample():RuntimeFrame<T>};
