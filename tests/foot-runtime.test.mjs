import test from 'node:test';import assert from 'node:assert/strict';import * as T from 'three';
import {createFootRuntime} from '../apps/pet-lab/src/foot-runtime.ts';
import {solveTurn} from '../apps/pet-lab/src/turn-ik.ts';
const legs=[{hip:[.24,-.59,.28],knee:[.26,-.74,.39],ankle:[.26,-.88,.32]},{hip:[-.24,-.59,.28],knee:[-.26,-.74,.39],ankle:[-.26,-.88,.32]}],pivot=[0,-.7,.32];
function fixture(){
 const root=new T.Group(),v=x=>new T.Vector3(...x);
 function bone(name,pos,parent,base=[0,0,0]){const b=new T.Bone();b.name=name;b.position.copy(v(pos).sub(v(base)));parent.add(b);return b;}
 const pelvis=bone('pelvis_probe',pivot,root);
 const ankles=legs.map((l,i)=>{const n=i?'negX':'posX',h=bone(n+'_hip',l.hip,pelvis,pivot),k=bone(n+'_knee',l.knee,h,l.hip);return bone(n+'_ankle',l.ankle,k,l.knee);});
 let par=pelvis,base=pivot;for(const [n,pos] of [['base',[0,-.7,.04]],['mid',[0,-.73,-.26]],['bend',[-.015,-.61,-.49]],['tip',[-.025,-.37,-.62]]]){par=bone('tail_'+n,pos,par,base);base=pos;}
 return {root,pelvis,ankles,runtime:createFootRuntime(root)};
}
test('Three bone adapter preserves scene ankle targets and yaw; reset restores all driven joints',()=>{const {root,pelvis,ankles,runtime}=fixture();for(const dir of [-1,1]){for(let i=0;i<=112;i++){const p=solveTurn(legs,pivot,dir,i/112);runtime.apply(dir<0?'turn-neg':'turn-pos',i/112);for(let k=0;k<2;k++){assert.ok(ankles[k].getWorldPosition(new T.Vector3()).distanceTo(new T.Vector3(...p.targets[k]))<1e-7);const expected=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),p.footYaw[k]);assert.ok(ankles[k].getWorldQuaternion(new T.Quaternion()).angleTo(expected)<1e-6);}}runtime.reset();assert.ok(pelvis.position.distanceTo(new T.Vector3(...pivot))<1e-9);root.traverse(n=>{if(n instanceof T.Bone)assert.ok(n.quaternion.angleTo(new T.Quaternion())<1e-9);});}runtime.apply('shift',.5);runtime.reset();runtime.apply('step',.25);runtime.reset();});

import {createTurnSequence} from '../apps/pet-lab/src/turn-sequence.ts';
test('Three adapter chained turns preserve world targets and reset spring pose',()=>{const {root,pelvis,ankles,runtime}=fixture();for(const dir of [-1,1]){const solve=createTurnSequence(legs,pivot,dir);for(let i=0;i<=112;i++){const p=solve(i/112);runtime.apply(dir<0?'sequence-neg':'sequence-pos',i/112);for(let k=0;k<2;k++){assert.ok(ankles[k].getWorldPosition(new T.Vector3()).distanceTo(new T.Vector3(...p.targets[k]))<1e-7);const expected=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),p.footYaw[k]);assert.ok(ankles[k].getWorldQuaternion(new T.Quaternion()).angleTo(expected)<1e-6);}}runtime.reset();assert.ok(pelvis.position.distanceTo(new T.Vector3(...pivot))<1e-9);root.traverse(n=>{if(n instanceof T.Bone)assert.ok(n.quaternion.angleTo(new T.Quaternion())<1e-9);});}});

import {solveWalk,createWalkRoute} from '../apps/pet-lab/src/walk-ik.ts';
test('Three adapter walk and turn-walk preserve scene targets and reset translation',()=>{const {root,pelvis,ankles,runtime}=fixture();const modes=[['walk',t=>solveWalk(legs,pivot,t)],['route-neg',createWalkRoute(legs,pivot,-1)],['route-pos',createWalkRoute(legs,pivot,1)]];for(const [mode,solve] of modes){for(let i=0;i<=224;i++){const p=solve(i/224);runtime.apply(mode,i/224);for(let k=0;k<2;k++){assert.ok(ankles[k].getWorldPosition(new T.Vector3()).distanceTo(new T.Vector3(...p.targets[k]))<1e-7);const expected=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),p.footYaw[k]);assert.ok(ankles[k].getWorldQuaternion(new T.Quaternion()).angleTo(expected)<1e-6);}}runtime.reset();assert.ok(pelvis.position.distanceTo(new T.Vector3(...pivot))<1e-9);root.traverse(n=>{if(n instanceof T.Bone)assert.ok(n.quaternion.angleTo(new T.Quaternion())<1e-9);});}});
