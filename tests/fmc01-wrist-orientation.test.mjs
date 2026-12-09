import test from 'node:test';
import assert from 'node:assert/strict';
import {wristOrientation} from '../tools/assets/fmc01-wrist-orientation.mjs';
const fixtures=[
  {
    "parentWorld": [
      -0.5009253674472045,
      -0.5187256772544269,
      -0.1739889262878301,
      0.6706156138459851
    ],
    "wristWorld": [
      -0.31669244760601434,
      -0.2640582331644962,
      -0.42001500361638155,
      0.8084346231232847
    ],
    "normal": [
      -0.9277027251215049,
      -0.34562832836473945,
      0.14109823682076797
    ],
    "target": [
      0,
      0,
      1
    ],
    "expected": [
      -0.1739098213177838,
      0.41057992502857754,
      0.5344889939196956,
      0.717983993269666
    ]
  },
  {
    "parentWorld": [
      -0.5009253674472045,
      0.5187256772544269,
      0.1739889262878301,
      0.6706156138459851
    ],
    "wristWorld": [
      -0.31669244760601434,
      0.2640582331644962,
      0.42001500361638155,
      0.8084346231232847
    ],
    "normal": [
      0.9207548023342152,
      -0.3603895645776434,
      0.14943211074604054
    ],
    "target": [
      0,
      0,
      1
    ],
    "expected": [
      -0.17736595225533627,
      -0.40222506668264274,
      -0.5311327190779752,
      0.7243302764882454
    ]
  }
];
const identity={"parentWorld":[0,0,0,1],"wristWorld":[0,0,0,1],"normal":[0,1,0],"target":[0,-1,0]};
test('both real bilateral forward palm fixtures match independent Python solve',()=>{for(const f of fixtures){const q=wristOrientation(f);const e=Math.min(Math.hypot(...q.map((v,i)=>v-f.expected[i])),Math.hypot(...q.map((v,i)=>v+f.expected[i])));assert.ok(e<1e-12);}});
test('antiparallel and interpolation endpoints are finite and normalized',()=>{for(const strength of [0,.25,.5,.75,1]){const q=wristOrientation({...identity,strength});assert.ok(Math.abs(Math.hypot(...q)-1)<1e-12);assert.ok(Math.abs(q[3]-Math.cos(Math.PI*strength/2))<1e-12);}});
test('reject invalid orientation data',()=>{for(const v of [{normal:[0,0,0]},{strength:1.1},{parentWorld:[0,0,0,0]},{twistDeg:Infinity}])assert.throws(()=>wristOrientation({...identity,...v}));});
