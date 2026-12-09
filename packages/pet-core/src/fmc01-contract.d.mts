export type Channel={id:string;group:string;label:string;probeRange:[number,number];safeRange:null;neutral:number;unit:string;available:boolean;binding:Record<string,string>};
export const CONTRACT:{schemaVersion:number;status:string;asset:{sha256:string;bytes:number;joints:number;clips:number;idleClipIndex:number;idleClipName:string};coordinates:Record<string,string>;controls:Channel[];idle:Record<string,[number,number,number,number]>;notes:string[]};
export type ProbeValues=Record<string,number>;
export function normalizeControls(p?:ProbeValues):ProbeValues;
export function resetGroup(p:ProbeValues,group:string):ProbeValues;
export function resolvePose(p?:ProbeValues):{rotations:Record<string,[number,number,number,number]>;translation:[number,number,number];rootYaw:number;tongue:[number,number,number];morphs:Record<string,number[]>};
