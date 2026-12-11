# FMC132: SDK experimental runtime (not production-admitted)

Exact private FMC128 GLB: 38,378,908 bytes, SHA-256 `fc6d8847a9ba63ec553038af373957839a8451478d20be288fa414b10ebee28a`. No GLB or baked animation changes. Existing createPet and default asset remain unchanged. Experimental export: `@virtual-pet/core/fmc-experimental` (ESM, TypeScript declaration). Existing FMC127–131 tools re-export the same source from the SDK, no second authoritative implementation.

## Frame contract

```js
import { createFmcController, createFmcBinding } from "@virtual-pet/core/fmc-experimental";
const binding = await createFmcBinding(privateGlbBytes);
const control = createFmcController({ seed: 42 });
control.setEmotion("happy", 0.8, 0.25);
// The host evaluates its own body mixer first; the next call takes the fresh base each frame.
const frame = control.advance(deltaSeconds, {
  contact: false, face: false, head: false, gaze: false, ear: false, breath: false
});
const pose = binding.apply(freshBodyPose, frame);
```

Host pose uses exact glTF node names; bones are local XYZW quaternions, morphs are the named mesh weight arrays in RIG_LAYOUT order. Additional base properties (e.g. translations) pass through. Never feed the previous applied output as the next base. Output retains unmodified base array references; callers must not mutate those arrays. Binding is exact-byte-gated by size/SHA, not a license or proof of safe geometry. Web Crypto, structuredClone, ES modules are required; native Flutter/RN adapters and actual Three loader/mixer/skin binding are not implemented here.

Explicit host ownership: contact is mandatory. Contact takes priority over head/neck/ear and extra breath. Face ownership preserves baked jaw, face/eyelid, teeth and tongue. Head, gaze, ear and breath flags independently suppress their respective overlays. Contact metadata and per-animation ownership are the responsibility of the host; no automatic clip classifier or whole-body IK solver. Body/root translations and non-owned rotations/weights pass through. The active face overlay replaces its owned weights rather than adding a second face.

A seeded clock supplies blink intervals 2.8–5.2 s; explicit requestYawn schedules a 2.4 s envelope. Pause freezes simulation time; reset resets controller and seed, not the host body mixer. Emotion retargeting uses current raw expression; compatible shapes interpolate directly, others bridge via neutral. A new emotion request during active yawn is rejected; a contact/face-ownership conflict cancels yawn immediately. Ownership changes are safety overrides, not proven continuous fades. Breath is bounded additive up to 0.22, suppressed on contact or explicit ownership. Speech, general action playback/control, gaze target IK, event/behavior state machine and renderer adapters are still open.

## Actual validation

- Previous FMC131 remote Precheck 48785215190 and Blender CI 48785215205 both succeeded.
- Local Blender 4.5.17 LTS build 2f5ec98689b8 version launch verified, no new Blender deformation or PBR renders in FMC132.
- Node v22.16.0 local tests: 9,960 controller samples (18x18 transitions and yawn), plus reset, pause, retarget, rejection, exact GLB gate/tamper rejection and pose binding. 120 s 30/60fps comparison at equal seconds: max eyelid/breath absolute difference 2.1034396446850678e-11.
- Real GLB decoded in independent Node sampler: all 105 clips at start/mid/end (315 base samples); explicit preserve-all mode 315 unchanged, overlay mode 315 samples; 7,245 non-face weight comparisons and 13,242 unowned/protected bone comparisons exact, translations unchanged, no accumulation when repeated from fresh base. LINEAR float animation accessors only; this is channel-level smoke, not full animation playback, skin deformation or collision verification.
- Previous FMC131 Node test through compatibility re-exports: 9,205 passed. Independent TypeScript strict NodeNext subpath declaration check passed.
- Full local npm precheck not run: full workspace dependencies not installed in local isolated environment. CI must verify existing tests/build. No new user visual acceptance, no production admission or merge. Next: actual Three host adapter and private asset preview, all P0 body/action semantics, transition ownership edges, full-motion and resource tests, user acceptance before asset compaction.

Reproduce with private source only:
```sh
node --test tests/fmc132-runtime.test.mjs
FMC_GLB=/private/FMC128-mouth-profile-linked-diagnostic.glb node --test tests/fmc132-runtime.test.mjs
node tools/assets/fmc132-clip-smoke.mjs /private/FMC128-mouth-profile-linked-diagnostic.glb
node tools/assets/fmc131-physiology.test.mjs
```
