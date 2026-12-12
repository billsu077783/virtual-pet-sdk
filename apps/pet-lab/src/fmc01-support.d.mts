import type {resolvePose,ProbeValues} from '../../../packages/pet-core/src/fmc01-contract.mjs';
type Pose=ReturnType<typeof resolvePose>&{pelvisOffset:[number,number,number]};
export const SUPPORT_BONES:readonly string[];
export function verifySupportBind(nodes:Record<string,{translation:number[];rotation:number[];scale:number[];parent:string}>):void;
export function sampleBowPose(options:{amount:number;assetSha256:string}):{pose:Pose;controls:ProbeValues;targets:Record<string,number[]>;error:number};
export const REGIONAL_SCENES:Readonly<Record<string,{label:string;duration:number}>>;
export function sampleRegional(options:{id:string;phase:number;intensity?:number;side?:'posX'|'negX'|'both';assetSha256:string}):{pose:Pose;controls:ProbeValues};

export function sampleSeatedContact(options:{amount:number;assetSha256:string;intensity?:number}):{pose:Pose;controls:ProbeValues;targets:Record<string,number[]>;support:boolean[];error:number};

export type SeatType='crouch'|'straight';
export const SEAT_TYPES:Readonly<Record<SeatType,Readonly<{label:string;thighPitch:number;shinPitch:number;pelvisPitch:number;spread:number;solePitch:number}>>>;
export function sampleSeatEndpoint(options:{type:SeatType;assetSha256:string;pelvisOffset?:[number,number,number]}):{pose:Pose;directions:Record<'posX'|'negX',{thigh:number[];shin:number[];sole:number[]}>;type:SeatType;scope:string};
