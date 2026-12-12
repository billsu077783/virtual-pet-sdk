import test from 'node:test';
import assert from 'node:assert/strict';
import {retargetGaitArms} from '../apps/pet-lab/src/fmc01-gait-arms.mjs';
import {createGesturePlayer} from '../apps/pet-lab/src/fmc01-gesture-player.mjs';
import {CONTRACT,resolvePose} from '../packages/pet-core/src/fmc01-contract.mjs';
import {GESTURE_ASSET_SHA} from '../tools/assets/fmc01-gesture-sequence.mjs';
const fixture={"input":{"posX_shoulder":[-0.14924909287315927,-0.007299498244445111,0.048301317163024986,0.987592227775328],"posX_elbow":[-0.10864665071902935,-0.0031865995000150927,0.029143634412763002,0.9936480259349278],"posX_wrist":[-0.037686415030115564,0.0005328146509867152,-0.01412665192542531,0.9991896156066193],"negX_shoulder":[0.14924909287315927,-0.007299498244445111,-0.048301317163024986,0.987592227775328],"negX_elbow":[-0.10864665071902935,0.0031865995000150927,-0.029143634412763002,0.9936480259349278],"negX_wrist":[0.037686415030115564,-0.0005328146509867152,-0.01412665192542531,0.9991896156066193]},"output":{"R26H_posX_shoulder":[-0.20809740595140097,-0.18786059976354127,0.002044016569868586,0.9598956644808031],"R26H_posX_elbow":[-0.2606980231603689,-0.37127719183156727,-0.2990665451121354,0.8394932930885347],"R26H_posX_wrist":[0.0016633808821160645,0.36513197632645605,-0.10588320178812391,0.9249133043734817],"R26H_negX_shoulder":[0.08354965156654509,0.15239313050694678,0.0472944260473294,0.9836457831771839],"R26H_negX_elbow":[-0.2606980231603689,0.37127719183156727,0.2990665451121354,0.8394932930885347],"R26H_negX_wrist":[0.038810972478902805,-0.4298157350329886,0.11143833816290141,0.8951724074840468]}};
const dist=(a,b)=>Math.min(Math.hypot(...a.map((x,i)=>x-b[i])),Math.hypot(...a.map((x,i)=>x+b[i])));
test('retarget matches six actual preserved-run quaternion fixtures',()=>{
 const q=retargetGaitArms(fixture.input,CONTRACT.idle,CONTRACT.idle);
 for(const [k,v] of Object.entries(fixture.output))assert.ok(dist(q[k],v)<1e-12,k);
 const zero=Object.fromEntries(Object.keys(fixture.input).map(k=>[k,[0,0,0,1]])),manual=resolvePose({'R26H_posX_shoulder.x':12},'integrated').rotations;
 const p=retargetGaitArms(zero,CONTRACT.idle,manual);
 for(const k of Object.keys(p))assert.ok(dist(p[k],manual[k])<1e-12);
 assert.throws(()=>retargetGaitArms({},CONTRACT.idle,manual));
});
test('gesture takes priority over gait and returns smoothly to changing gait base',()=>{
 const p=createGesturePlayer(),manual={'face.jaw':.4},a=retargetGaitArms(fixture.input,CONTRACT.idle,CONTRACT.idle),b=Object.fromEntries(Object.keys(a).map(k=>[k,CONTRACT.idle[k]]));
 const c={side:'posX',phase:0,amplitude:30,assetSha256:GESTURE_ASSET_SHA,faceOverlay:false};
 p.start(c,manual,a);let pose=p.pose(manual,a);for(const k of Object.keys(a))assert.ok(dist(pose.rotations[k],a[k])<1e-12);
 p.advance(.9,manual,a);pose=p.pose(manual,a);assert.ok(dist(pose.rotations.R26H_posX_wrist,a.R26H_posX_wrist)>.01);
 assert.ok(dist(pose.rotations.R26H_negX_wrist,a.R26H_negX_wrist)<1e-12);
 p.stop(manual,a);assert.ok(dist(p.pose(manual,a).rotations.R26H_posX_wrist,pose.rotations.R26H_posX_wrist)<1e-12);
 p.advance(.125,manual,b);assert.ok(p.state().active);
 p.advance(.125,manual,b);assert.equal(p.state().active,false);
 for(const k of Object.keys(b))assert.ok(dist(p.pose(manual,b).rotations[k],b[k])<1e-12);
});
