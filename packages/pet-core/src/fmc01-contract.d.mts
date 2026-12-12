export type Channel={id:string;group:string;label:string;probeRange:[number,number];safeRange:null;neutral:number;unit:string;available:boolean;binding:Record<string,string>};
export const CONTRACT:{schemaVersion:number;status:string;asset:{sha256:string;bytes:number;joints:number;clips:number;idleClipIndex:number;idleClipName:string};coordinates:Record<string,string>;controls:Channel[];idle:Record<string,[number,number,number,number]>;notes:string[]};
export type ProbeValues=Record<string,number>;
export type ProbeProfile='base'|'integrated';
export const INTEGRATED_ASSET:typeof CONTRACT.asset;
export const INTEGRATED_BODY_KEYS:string[];
export const INTEGRATED_TONGUE_KEYS:string[];
export function matchProfile(bytes:number,sha:string):ProbeProfile|null;
export function isChannelAvailable(c:Channel,profile?:ProbeProfile):boolean;
export function normalizeControls(p?:ProbeValues,profile?:ProbeProfile):ProbeValues;
export function resetGroup(p:ProbeValues,group:string,profile?:ProbeProfile):ProbeValues;
export function resolvePose(p?:ProbeValues,profile?:ProbeProfile,options?:{psd?:boolean}):{rotations:Record<string,[number,number,number,number]>;translation:[number,number,number];rootYaw:number;tongue:[number,number,number];morphs:Record<string,number[]>};

export function sampleProbeSweep(channel:Channel,start:number,phase:number):number;

export const PSD_KEYS:string[];
export function poseCorrectiveFeature(rotations:Record<string,[number,number,number,number]>):number[];
export function poseCorrectiveWeights(feature:number[]):number[];
