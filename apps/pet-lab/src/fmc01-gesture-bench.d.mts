import type {ProbeProfile,ProbeValues} from '../../../packages/pet-core/src/fmc01-contract.mjs';
import {CONTRACT,resolvePose} from '../../../packages/pet-core/src/fmc01-contract.mjs';
export type GestureSide='posX'|'negX';
export const BILATERAL_ASSET:typeof CONTRACT.asset;
export function benchAsset(bytes:number,sha:string):{profile:ProbeProfile;gesture:boolean;asset:typeof CONTRACT.asset}|null;
export function gestureOwns(id:string,side:GestureSide):boolean;
export function composeGesture(values:ProbeValues,side:GestureSide,phase:number,amplitude:number,assetSha256:string,faceOverlay?:boolean):ReturnType<typeof resolvePose>;
