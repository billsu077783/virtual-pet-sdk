# FMC134 Three.js host adapter and private asset preview (diagnostic)

ADR-004 unchanged: Motion supplies body pose, Expression supplies emotional/physiological channels, Physics supplies constraints. The Three adapter is not a fourth presentation system.

New explicit export `@virtual-pet/core/fmc-three-experimental`: createFmcThreePlayer(bytes). Verifies exact FMC128 size and SHA before GLTFLoader parseAsync. Maps raw node names via parser node indices (rather than guessing Three sanitized names). SkeletonUtils.clone creates a hidden motion rig; AnimationMixer samples only that rig, at explicit local clip time. The FMC133 coordinator combines it with Expression/Physics once; bridge writes TRS and all corresponding Morph primitives on the visible rig. No prior visible pose is fed back. Base asset, old createPet and pure FMC experimental export unchanged. Player owns loaded model resources; dispose stops mixer and releases unique geometry/material/texture/skeleton resources; renderer/controls are host-owned. The code does not yet certify cleanup of a GLTFLoader parse failure or resource usage on real devices.

```js
const pet = await createFmcThreePlayer(privateBytes);
scene.add(pet.scene);
pet.play("R2 walk", {contact:false, ownership:{}, speed:1, loop:true});
pet.setEmotion("happy",.8);
pet.advance(1/60);
// render externally; no independent animation loop inside SDK
```

Contact is explicit at play; default ownership conservatively preserves baked facial/head/gaze/ear/breath channels. Supported contact uses existing policy. The adapter does not implement general IK, physical simulation, automatic clip classification, cross-clip blend, or full action semantics. Current asset contains historical R2 run, not the separately frozen FMC114 candidate; do not treat historical run as latest accepted runtime. Do not change geometry or add clips.

Lab page fmc134.html takes a local private GLB via File API; no model uploaded or bundled. Provides motion/loop/speed, preservation, 18 emotions/strength, yawn, contact policy, pause/resume/reset, orbit view. It is diagnostic and not yet verified deployed. Separate package subpath keeps the data-only core independent of Three imports.

## Actual local validation

- Previous FMC133 remote Precheck 48789173757 and Blender environment 48789173695 success. Current Blender 4.5.17 LTS build 2f5ec98689b8 version command exit 0; no new Blender geometry work.
- Exact private FMC128 bytes 38378908 SHA256 fc6d8847a9ba63ec553038af373957839a8451478d20be288fa414b10ebee28a verified. Raw JSON: 49 nodes, 105 clips, 7 body primitives all 49 targets, 2+2 lid primitives all 5, lower teeth 2/1, tongue 4. No GLB modification.
- Node 22.16.0 local structural bridge test: mock mixer, 1000 repeated samples, multi-primitive sync, separate shadow/visible data, switch, clamped/loop time, atomic input validation and idempotent disposal all passed.
- Actual private GLB used by unchanged FMC132/133 pure data tests: 9960 controller cases, 64 ownership combinations and exact gate/tamper rejection passed. FMC133 independent real animation accessor smoke repeated: 105 clips, 315 samples, 7245 weight/13242 bone checks unchanged. These are not actual Three rendering or skin validation.
- Local npm view three@0.180.0 failed EAI_AGAIN registry.npmjs.org. Workspace dependencies unavailable; full npm precheck, real Three synthetic mixer test, GLTFLoader private asset load, WebGL and browser preview were NOT run locally. Committed real Three synthetic mixer test in tests/ (mandatory in npm test; not skipped), to be run by CI. Actual private asset renderer test still requires local/authorized browser with the file; public CI must not receive private GLB. No new visual acceptance or production admission.
