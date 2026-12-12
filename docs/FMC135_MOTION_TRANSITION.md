# FMC135 — Motion base-pose transition diagnostic

FMC134 Precheck 48790895372 and Blender CI 48790894928 completed successfully. Actual precheck job 150003369111 log: locked dependencies installed, 356 tests, zero failures, typecheck/build including fmc134.html, existing Chromium WebGL/lifecycle smoke passed. Public CI did not load the private GLB. Current local Blender 4.5.17 LTS build 2f5ec98689b8 version verified; exact FMC128 source SHA256 fc6d8847a9ba63ec553038af373957839a8451478d20be288fa414b10ebee28a unchanged.

Motion owns new base-pose transition timeline. Capture current unoverlaid Motion base (including an in-progress transition); interpolate quaternion shortest arc, TRS/morph linear with cubic ease to the incoming advancing action. Expression and Physics still coordinated once on the resulting pose. No new top-level system or baked clips. This is pose-continuous, not velocity-continuous or contact-certified. Allowed diagnostic set: FMC119_Idle_D, R26H Idle hold, R26H Idle to wave, historical R2 walk. Both contact false and identical ownership required. Other clips/contacts/ownership changes reject positive transition before replacing current motion; explicit zero cut is legacy behavior, not a safe contact transition. Transition duration 0..2 seconds, default 0 for backward compatibility. No locomotion phase matching, root alignment, IK or ground correction implemented. UI provides explicit transition selector; prior default direct cut preserved. Actual latest FMC114 run remains separate.

Local Node 22.16.0: 656 synthetic samples plus retarget, quaternion sign, reset and rejection tests passed. Real exact GLB channel decoder: 16 ordered clip pairs x40 samples (640), 40960 noncontrolled channel checks, finite/unit quaternions, start pose identity and transition completion passed while happy is active. Not actual Three mixer/skin or PBR verification. New test under tests/ runs in normal CI; private smoke script uses local GLB only. No new Blender renders or full local npm precheck. Actual private browser rendering/transition visualization remains a blocking gate. No model changes, no production admission.

```sh
node --test tests/fmc135-motion.test.mjs
node tools/assets/fmc135-motion-smoke.mjs /private/FMC128-mouth-profile-linked-diagnostic.glb
```
