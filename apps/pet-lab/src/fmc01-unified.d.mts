import type {createR3Solver} from './motion-r3.ts';
import type {resolvePose,ProbeValues} from '../../../packages/pet-core/src/fmc01-contract.mjs';
import type {bodyGeometry,composeBody} from './fmc01-body-layer.mjs';
type Solve=ReturnType<typeof createR3Solver>;
type Geometry=ReturnType<typeof bodyGeometry>;
export function sampleSeatPose(solve:Solve,geometry:Geometry,phase:number,intensity?:number,style?:'gentle'|'natural'|'lively'):ReturnType<Solve>;
export const UNIFIED_SCENES:Readonly<Record<string,{label:string;duration:number;body?:string}>>;
export function sampleArmPose(options:{direction:'front'|'side'|'raise';side:'posX'|'negX'|'both';shoulder:number;elbow:number;wrist:number;assetSha256:string}):ReturnType<typeof resolvePose>['rotations'];
export function sampleUnifiedScene(options:{id:string;phase:number;intensity?:number;side?:'posX'|'negX'|'both';style?:'gentle'|'natural'|'lively';assetSha256:string},solve?:Solve,geometry?:Geometry):{pose:ReturnType<typeof composeBody>;controls:ProbeValues;body:ReturnType<Solve>|undefined;support?:boolean[];duration:number};
