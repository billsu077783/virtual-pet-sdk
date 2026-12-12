# FMC139 actual Three.js CPU rig integration regression

FMC138 remote Precheck 48808374089 and Blender environment 48808374342 both succeeded. Exact private FMC128 GLB 38,378,908 bytes SHA256 fc6d8847a9ba63ec553038af373957839a8451478d20be288fa414b10ebee28a verified. Blender 4.5.17 LTS version launch verified, no geometry edits. No new animation clips, asset replacement, renderer layer or physics policy in this stage.

## Execution scope

The previous CI Lab artifact 16535057721 (fmc138-ci-lab.zip, bundle fmc134-DPRfcWMJ.js, Three/GLTFLoader chunks) was downloaded from the successful FMC138 workflow. Chromium 144 launched; five attempted WebGL2 configurations all failed context creation (BindToCurrentSequence failed); local HTTP navigation returned ERR_BLOCKED_BY_ADMINISTRATOR. No browser restriction bypass, no texture/GPU/render/visual claim. Instead run actual built Three modules in Node 22.16.0 with a **texture decode stub** (18 image bitmap placeholders, 1x1; never render). Local diagnostic adapter copy strips modulepreload/UI bootstrap and exports the existing minified player function yt; player, loader, mixer, skinning and runtime code remain the same. No simulated animation mixer. The new source harness defaults to SDK source player import; optional import override was used with that exact extracted bundle in the executed run. Source import with installed workspace dependencies was not separately run here. Public CI never receives private GLB. Warnings from real GLTFLoader: missing POSITION accessor min/max (Morph bounds metadata); fix with later asset compaction, not suppress or change asset in this stage.

## Actual results

- GLTFLoader loaded all 105 historical animation clips, 49 rig nodes, 22 render meshes including 7 SkinnedMesh primitives. Exact asset binding succeeded.
- 315 actual clip samples (start/mid/end) in preserve-all mode. Independent raw GLB interpolation checked 4725 channel arrays; max component error 3.3459984553896316e-7 (quaternion sign invariant). Not exhaustive playback or collision.
- 60 actual Three frames of Idle to walk plus happy; all 60 had sampled vertex changes.
- 90 actual emotion poses (18 emotions × 5 strength levels), 16 ordered supported action transitions × 40 = 640 frames with happy overlay; start sampled vertex continuity <1e-7 and transition completion checked.
- Three supported plateau frames with sleep overlay (FMC70 5/8.75/12.5 seconds). Head/neck and breath protected; contact weight vectors [1,0,0,1,0], [0,1,0,0,1], [0,0,1,0,0] unchanged from authored motion. This exercises existing support protection, not the optional FMC138 elasticity candidate or a collision solver.
- All tests combined: 180964 visible rig channel-array comparisons, max difference 0; 633255 CPU getVertexPosition reads (sampled, repeated across frames, not unique vertices), finite world coordinates. This is actual Three CPU Morph/skin evaluation, not GPU parity, full mesh validation, collision, texture fidelity or visual acceptance.
- Pause/resume and idempotent dispose; disposed advance rejects. No long-term resource measurement. Timing is diagnostic, not a performance benchmark.
- Local full npm precheck not run; previous remote CI passed. New private script does not require publishing model; no claim of current remote CI until queried. The known latest run candidate FMC114 is separate, not included in historical R2 run.

Reproduce with the exact private asset in a normal workspace:
```sh
npm ci
node tools/assets/fmc139-three-private-smoke.mjs /private/FMC128-mouth-profile-linked-diagnostic.glb
```
A local adapter module URL may be passed as the third argument (relative to the script or absolute file URL). Do not upload private model or diagnostic images. Next: actual WebGL/browser visual review in an authorized host, consolidate P0 action semantics, preserve accepted motion and physics, then asset compaction with valid accessor bounds and exact runtime asset contract. No production admission.
