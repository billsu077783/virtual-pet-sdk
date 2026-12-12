/** Experimental exact FMC128/FMC140/FMC144 diagnostic runtime. No production/renderer admission. */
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
export type FmcAssetProfile = 'fmc128'|'fmc140'|'fmc144';
export const FMC_ASSET_PROFILES:Readonly<Record<FmcAssetProfile,Readonly<{bytes:number;sha256:string}>>>;
export function createFmcBinding(glb:Uint8Array|ArrayBuffer,options?:{assetProfile?:FmcAssetProfile}):Promise<{readonly assetSHA256:string;apply<T extends Pose>(base:T,frame:Frame):Omit<T,"bones"|"morphs"> & Pose}>;

export type BodyOwnership = Omit<Ownership,"contact">;
export type SupportRegion = "supine"|"side"|"prone";
/** Optional per-frame normalized host lateral velocity; no device sensor dependency. */
export interface FmcMotionInput {lateralVelocity:number;}
export interface PhysicsConstraints {contact:boolean; pressure?:number;tailInertia?:boolean;elasticRegion?:SupportRegion;}
export interface MotionSample<T extends Pose=Pose> {pose:T;ownership?:BodyOwnership;supportRegion?:SupportRegion;}
export interface RuntimeFrame<T extends Pose=Pose> {
 time:number;motion:MotionSample<T>;expression:Frame;physics:PhysicsConstraints;
 pose:Omit<T,"bones"|"morphs"> & Pose;
}
export function resolveFmcOwnership(body:BodyOwnership|undefined,physics:Pick<PhysicsConstraints,"contact">):Required<Ownership>;
export interface ContactElasticState {active:boolean;applied:boolean;reason:string;scale?:number;offset?:number;coverage?:number;penetration?:number;}
export interface ContactGeometrySample {reference:number[];candidate:number[];referenceMinimum:number;candidateMinimum:number;}
export function createFmcRuntime<T extends Pose>(options:{
 binding:Awaited<ReturnType<typeof createFmcBinding>>;
 body:{sample(time:number):MotionSample<T>};
 physics:{sample(input:{time:number;motion:MotionSample<T>}):PhysicsConstraints};
 contactGeometry?:(reference:Omit<T,'bones'|'morphs'> & Pose,candidate:Omit<T,'bones'|'morphs'> & Pose)=>ContactGeometrySample;
 controllerOptions?:Parameters<typeof createFmcController>[0];
}):Omit<Controller,"advance"|"sample"> & {advance(dt?:number,input?:FmcMotionInput):RuntimeFrame<T>;sample():RuntimeFrame<T>;requestTailImpulse(strength:number):boolean;requestContactElastic():boolean;getContactElasticState():ContactElasticState};

/** Diagnostic only: explicit authored pose, not force or a contact solver. */
export const SUPPORT_REGIONS:readonly SupportRegion[];
export const CONTACT_INDICES:readonly number[];
export function resolveFmcSupport<T extends Pose>(motion:MotionSample<T>,physics:PhysicsConstraints):readonly number[]|null;
export function applyFmcSupport<T extends Pose>(pose:T,resolved:readonly number[]|null):Omit<T,"morphs"> & Pick<Pose,"morphs">;
/** Adapter for the known authored FMC70 contact sequence only. */
export function authoredSupport<T extends Pose>(motion:MotionSample<T>,scale:number):{motion:MotionSample<T>;physics:PhysicsConstraints};

/** Diagnostic semantic alias registry. Available means mapped clip exists, not visual/production admission. */
export type FmcActionId = "idle"|"walk"|"legacyRun"|"run"|"jump"|"jumpForward"|"hop"|"walkJump"|"legacyRunJump"|"wave"|"raise"|"hold"|"grasp"|"paw"|"chop"|"strike"|"contactSequence"|"sit"|"supine"|"sideLie"|"prone";
export interface FmcActionEntry {readonly id:FmcActionId;readonly clip:string|null;readonly available:boolean;readonly reason:string|null;}
export function createFmcActionCatalog(clips:readonly string[]):{
 readonly actions:readonly FmcActionEntry[];
 resolve(id:FmcActionId):{name:string;options:{loop:boolean;contact:boolean;ownership:Required<BodyOwnership>;speed:number;transition:number}};
};

/** Authored posture routes, not arbitrary contact transitions. */
export type PostureId="sit"|"supine"|"sideLie"|"prone";
/** null requests indefinite hold via the player; finite plans still take 1–30 cycles. */
export interface PostureOptions {holdCycles?:number|null;speed?:number;}
export const POSTURES:readonly PostureId[];
export function createPosturePlan(id:PostureId,clips:readonly {name:string;duration:number}[],options?:Omit<PostureOptions,'holdCycles'> & {holdCycles?:number}):{readonly id:PostureId;readonly duration:number;readonly segments:readonly {readonly clip:string;readonly from:number;readonly to:number;readonly duration:number;readonly phase:"enter"|"hold"|"exit"}[];at(elapsed:number):{clip:string;time:number;phase:"enter"|"hold"|"exit"|"done"}};

/** Opt-in behavior orchestration, not a fourth presentation system. Exclusive command owner while attached. */
export type FmcBehaviorEvent = {type:"tap"|"pet"|"rest"|"sleep"|"wake"|"stop"}|{type:"nudge";strength:number};
export type FmcBehaviorMode = "idle"|"greet"|"returning"|"pet"|"curious"|"nudge"|"rest"|"sleep"|"wake";
export interface FmcBehaviorState {time:number;paused:boolean;mode:FmcBehaviorMode;source:"system"|"user"|"auto";pending:FmcBehaviorMode|null;exiting:boolean;autonomous:boolean;nextAutonomousAt:number|null;}
export interface FmcBehaviorHost<T> {
 clips:readonly {name:string;duration:number}[];
 advance(dt?:number,input?:FmcMotionInput):T;
 getClock():{time:number;paused:boolean};
 getMotionState():{name:string;transitioning:boolean;posture?:PostureId};
 play(name:string,options:{contact:boolean;loop?:boolean;speed?:number;transition?:number;ownership?:BodyOwnership}):unknown;
 playPosture(id:PostureId,options?:PostureOptions):unknown;
 exitPosture():boolean;
 setEmotion:Controller["setEmotion"];
 requestTailImpulse(strength:number):boolean;
 pause():void;resume():void;reset():unknown;
}
export interface FmcBehavior<T> {
 dispatch(event:FmcBehaviorEvent):boolean;
 advance(dt?:number,input?:FmcMotionInput):T;
 reset():T;pause():void;resume():void;
 setAutonomous(enabled:boolean):void;getState():FmcBehaviorState;
}
/** Attach to a fresh/reset compatible player; host advances only through the returned facade until reset/detach. */
export function createFmcBehavior<T>(player:FmcBehaviorHost<T>,options?:{seed?:number;autonomous?:boolean;minIdle?:number;maxIdle?:number}):FmcBehavior<T>;

/** Host logical pixels and monotonic milliseconds; platform hit testing is supplied by the host. */
export interface FmcPointerSample {id:number;x:number;y:number;time:number;}
export interface FmcGestureUpdate {dx:number;dy:number;dragging:boolean;}
export function createFmcGesture():{
 begin(sample:FmcPointerSample,options:{hit:boolean;mode?:"pet"|"drag"}):boolean;
 move(sample:FmcPointerSample):FmcGestureUpdate|null;
 end(sample:FmcPointerSample):(FmcGestureUpdate & {event:FmcBehaviorEvent|null})|null;
 cancel():void;readonly active:boolean;
};

/** Host monotonic timestamps are milliseconds; returned dt is simulation seconds. */
export type FmcFrameMode="hidden"|"paused"|"empty"|"active"|"idle"|"rest"|"sleep";
export interface FmcFrameContext {
 visible?:boolean;ready?:boolean;paused?:boolean;interactive?:boolean;manual?:boolean;telemetry?:boolean;elastic?:boolean;
 behavior?:Pick<FmcBehaviorState,"mode"> & Partial<Pick<FmcBehaviorState,"pending"|"exiting">>;
 motion?:{name?:string;posture?:PostureId;phase?:'enter'|'hold'|'exit'|'done';transitioning?:boolean;queuedPosture?:PostureId};
}
export function selectFmcFrameMode(state?:FmcFrameContext):{mode:FmcFrameMode;targetFps:number;advancing:boolean};
export function createFmcFramePolicy():{
 sample(now:number,state?:FmcFrameContext):{mode:FmcFrameMode|"disposed";targetFps:number;render:boolean;dt:number;rebased:boolean};
 invalidate():void;reset():void;dispose():void;
};
/** Host requestFrame must schedule asynchronously and return a non-null cancellation handle. */
export function createFmcFrameLoop<H>(options:{requestFrame(callback:(now:number)=>void):H;cancelFrame(handle:H):void;canRun():boolean;step(now:number):void;onError?(error:unknown):void}):{start():boolean;stop():void;dispose():void;readonly running:boolean};

/** Experimental host session, renderer and scheduling remain host-owned. */
export interface FmcHostState {readonly version:1;readonly revision:number;readonly ready:boolean;readonly loading:boolean;readonly disposed:boolean;readonly visible:boolean;readonly paused:boolean;readonly autonomous:boolean;readonly profile:FmcAssetProfile|null;readonly time:number;readonly mode:FmcBehaviorMode|null;readonly pending:FmcBehaviorMode|null;readonly posture:PostureId|null;readonly phase:'enter'|'hold'|'exit'|'done'|null;}
export interface FmcHostEvent {readonly type:'loading'|'ready'|'error'|'state'|'disposed';readonly state:FmcHostState;readonly code?:'load-failed'|'dispose-failed';}
export type FmcHostLoadResult={status:'ready';revision:number}|{status:'failed'|'superseded'};
export interface FmcHostPlayer<T,S> extends FmcBehaviorHost<T> {scene:S;dispose():void;}
export function createFmcHost<T,S>(options:{createPlayer(bytes:Uint8Array|ArrayBuffer,options:{assetProfile:FmcAssetProfile}):Promise<FmcHostPlayer<T,S>>;behaviorOptions?:{seed?:number;autonomous?:boolean;minIdle?:number;maxIdle?:number}}):{
 load(bytes:Uint8Array|ArrayBuffer,options?:{assetProfile?:FmcAssetProfile}):Promise<FmcHostLoadResult>;
 tick(now:number,options?:{interactive?:boolean;input?:FmcMotionInput}):{mode:FmcFrameMode|'disposed';targetFps:number;render:boolean;dt:number;rebased:boolean;frame:T|null};
 getState():FmcHostState;getScene():S|null;
 subscribe(listener:(event:FmcHostEvent)=>void):()=>boolean;
 dispatch(event:FmcBehaviorEvent):boolean;setVisible(value:boolean):void;setAutonomous(value:boolean):void;
 pause():void;resume():void;reset():void;invalidate():void;dispose():void;
};

/** Experimental ordered JSON v1 transport; renderer and resource loading remain local. */
export interface FmcTransportHost {
 getState():FmcHostState;subscribe(listener:(event:FmcHostEvent)=>void):()=>boolean;
 dispatch(event:FmcBehaviorEvent):boolean;setVisible(value:boolean):void;setAutonomous(value:boolean):void;
 pause():void;resume():void;reset():void;dispose():void;
}
export function createFmcTransport(options:{host:FmcTransportHost;send(rawJson:string):void}):{receive(rawJson:string):string;close():void};

/** Experimental native-channel primitives. Session is correlation, not authentication; platform owns origin and lifetime. */
export type FmcNativeMethod='getState'|'dispatch'|'setVisible'|'setAutonomous'|'pause'|'resume'|'reset'|'dispose';
export interface FmcNativeEvent {readonly version:1;readonly id:null;readonly type:'event';readonly sequence:number;readonly event:FmcHostEvent['type'];readonly state:FmcHostState;readonly code?:FmcHostEvent['code'];}
export function createFmcNativeEndpoint(options:{host:FmcTransportHost;session:string;send(raw:string):void;onError?(code:string):void}):{receive(raw:string):boolean;close():void;readonly closed:boolean};
export function createFmcNativeClient(options:{session:string;send(raw:string):void;timeoutMs?:number;maxPending?:number;onEvent?(event:FmcNativeEvent):void;onError?(code:string):void}):{
 connect():Promise<{protocol:1;methods:FmcNativeMethod[];state:FmcHostState}>;
 request(method:'getState',params?:Record<string,never>):Promise<FmcHostState>;
 request(method:'dispatch',params:FmcBehaviorEvent):Promise<{accepted:boolean;state:FmcHostState}>;
 request(method:'setVisible'|'setAutonomous',params:{value:boolean}):Promise<{state:FmcHostState}>;
 request(method:'pause'|'resume'|'reset'|'dispose',params?:Record<string,never>):Promise<{state:FmcHostState}>;
 receive(raw:string):boolean;close():void;getState():FmcHostState|null;readonly status:'new'|'connecting'|'ready'|'closed';
};
