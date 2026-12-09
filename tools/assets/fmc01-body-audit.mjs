// Local/private diagnostic only. Uses the live R2/R3 solver; no upload, no safety admission.
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {CONTRACT,INTEGRATED_BODY_KEYS,INTEGRATED_TONGUE_KEYS,resolvePose} from '../../packages/pet-core/src/fmc01-contract.mjs';
import {createR3Solver} from '../../apps/pet-lab/src/motion-r3.ts';
import {BODY_MODES,BODY_STYLES,bodyGeometry,composeBody} from '../../apps/pet-lab/src/fmc01-body-layer.mjs';
import {BILATERAL_ASSET,composeGesture} from '../../apps/pet-lab/src/fmc01-gesture-bench.mjs';
import {createEvaluator,compareSurfaces} from './fmc01-range-evaluator.mjs';
import {auditGesturePhases,matchedFootDelta} from './fmc01-body-audit-phases.mjs';
const [source,destination,modeFilter,styleFilter,countArg,phaseMode='synchronized']=process.argv.slice(2);
if(!source||!destination)throw Error('Usage: node --experimental-strip-types tools/assets/fmc01-body-audit.mjs INPUT.glb OUTPUT.json [mode|all] [style|all] [intervals=32] [synchronized|independent]');
if(!['synchronized','independent'].includes(phaseMode))throw Error('Invalid phase mode');
const count=countArg===undefined?32:Number(countArg);
if(!Number.isInteger(count)||count<1||count>600)throw Error('Invalid intervals');
const modes=modeFilter&&modeFilter!=='all'?[modeFilter]:BODY_MODES;
const styles=styleFilter&&styleFilter!=='all'?[styleFilter]:BODY_STYLES;
if(modes.some(m=>!BODY_MODES.includes(m))||styles.some(s=>!BODY_STYLES.includes(s)))throw Error('Unknown mode/style');
const raw=await readFile(source),sha=createHash('sha256').update(raw).digest('hex');
if(raw.length!==BILATERAL_ASSET.bytes||sha!==BILATERAL_ASSET.sha256)throw Error('Unverified bilateral candidate');
if(raw.toString('ascii',0,4)!=='glTF'||raw.readUInt32LE(4)!==2||raw.readUInt32LE(8)!==raw.length||raw.toString('ascii',16,20)!=='JSON')throw Error('Invalid GLB header');
const n=raw.readUInt32LE(12),at=20+n;if(raw.readUInt32LE(at+4)!==0x004e4942||at+8+raw.readUInt32LE(at)!==raw.length)throw Error('Invalid binary chunk');
const doc=JSON.parse(raw.toString('utf8',20,at)),bin=raw.subarray(at+8),parents={};
for(const node of doc.nodes)for(const child of node.children??[])parents[child]=node.name;
const geometry=bodyGeometry(Object.fromEntries(doc.nodes.map((node,i)=>[node.name,{parent:parents[i]??'',translation:node.translation??[0,0,0],rotation:node.rotation??[0,0,0,1],scale:node.scale??[1,1,1]}])));
const solve=createR3Solver(geometry.legs,geometry.pivot),e=createEvaluator(doc,bin);
const names={dragon_mesh:INTEGRATED_BODY_KEYS,'lid_overlay_+1':['blink25','blink50','blink75','blink100'],'lid_overlay_-1':['blink25','blink50','blink75','blink100'],tongue:INTEGRATED_TONGUE_KEYS};
const manual=resolvePose({},'integrated',{psd:false}),neutral=e.evaluate(composeBody(manual),names);
const feet={};
for(const side of ['posX','negX']){
 const joint=doc.nodes.findIndex(n=>n.name===side+'_ankle'),refs=[];
 for(const [k,pr] of e.primitives.entries()){
  if(pr.name!=='dragon_mesh'||!pr.skin)continue;
  const local=pr.skin.joints.indexOf(joint);if(local<0)continue;
  for(const i of pr.referenced){let w=0;for(let j=0;j<4;j++)if(pr.joints[4*i+j]===local)w+=pr.weights[4*i+j];if(w>.999)refs.push([k,i]);}
 }
 if(!refs.length)throw Error('Missing rigid foot region');
 feet[side]={refs,floor:Math.min(...refs.map(([k,i])=>neutral.surfaces[k][3*i+1]))};
}
const measure=current=>Object.fromEntries(Object.entries(feet).map(([side,{refs,floor}])=>[side,Math.min(...refs.map(([k,i])=>current.surfaces[k][3*i+1]))-floor]));
const report={schemaVersion:1,assetSha256:sha,status:'diagnostic-only',safeRange:null,phaseMode,scope:'live R2/R3 solver and composed local rotations, rigid ankle-weight >.999 referenced vertices; relative to neutral minimum, no full ground surface, collision, visual or safety proof',feet:Object.fromEntries(Object.entries(feet).map(([k,v])=>[k,{vertices:v.refs.length,neutralFloor:v.floor}])),modes:[]};
for(const mode of modes)for(const style of styles){
 const rows=[];
 for(let i=0;i<=count;i++){
  const phase=i/count,s=solve(mode,phase,style),base=e.evaluate(composeBody(manual,s),names);
  const a=measure(base),m=compareSurfaces(e.primitives,neutral,base);
  for(const g of auditGesturePhases(phase,s.duration,phaseMode)){
   const control=composeGesture({'face.jaw':.5,'face.blinkPlus':.25,'extra.breath':.6},g.side,g.phase,30,sha,false);
   const overlay=e.evaluate(composeBody(control,s),names),b=measure(overlay),o=compareSurfaces(e.primitives,neutral,overlay);
   rows.push({phase,gesturePhase:g.phase,gestureSide:g.side,support:s.support,airborne:s.airborne,solverMaxError:Math.max(...s.solutions.map(x=>x.error)),solverClamps:s.solutions.filter(x=>x.clamped).length,footRelativeY:a,overlayFootRelativeY:b,maxOverlayFootFloorDelta:Math.max(...Object.keys(a).map(k=>Math.abs(a[k]-b[k]))),maxOverlayFootVertexDelta:matchedFootDelta(feet,base.surfaces,overlay.surfaces),baseExtreme:m.totalExtreme,overlayExtreme:o.totalExtreme,baseNewDegenerate:m.totalNewDegenerate,overlayNewDegenerate:o.totalNewDegenerate});
  }
 }
 report.modes.push({mode,style,rows});await writeFile(destination,JSON.stringify(report,null,2)+'\n');console.log(mode,style,rows.length);
}
