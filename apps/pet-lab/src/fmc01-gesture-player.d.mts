import type {ProbeValues} from '../../../packages/pet-core/src/fmc01-contract.mjs';
import type {resolvePose} from '../../../packages/pet-core/src/fmc01-contract.mjs';
import type {GestureSide} from './fmc01-gesture-bench.mjs';
export type GestureConfig={side:GestureSide;amplitude:number;assetSha256:string;faceOverlay:boolean};
export const TRANSITION_SECONDS:number;
export const GESTURE_SECONDS:number;
export function createGesturePlayer():{
 state():{active:boolean;playing:boolean;phase:number;transitioning:boolean;releasing:boolean;config:GestureConfig|null};
 clear():void;start(next:GestureConfig,values:ProbeValues):void;change(next:GestureConfig,values:ProbeValues):void;seek(next:GestureConfig,p:number):void;stop(values:ProbeValues):void;pause():void;resume():void;advance(dt:number,values:ProbeValues):void;owns(id:string):boolean;pose(values:ProbeValues):ReturnType<typeof resolvePose>;
};
