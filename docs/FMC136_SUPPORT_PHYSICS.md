# FMC136 Physics — regional support correctives (diagnostic)

Previous FMC135 Precheck 48791999998 and Blender CI 48792000044 successful. Exact FMC128 private GLB 38378908 bytes SHA-256 fc6d8847a9ba63ec553038af373957839a8451478d20be288fa414b10ebee28a; unchanged. Local Blender 4.5.17 LTS build 2f5ec98689b8 normal version exit and actual skin evaluation exit 0.

ADR-004 retained. Motion owns base pose, including supine base shape 28, and optionally declares supportRegion. Expression owns emotional and physiological intent. Physics supplies optional normalized pressure (NOT Newtons), linked regional correctives, and existing contact protection. The final coordinator validates contact intent before advancing the expression clock, applies Expression once and replaces only five Physics-owned weights afterwards. Omitted pressure preserves old clips exactly. No second rig writer or duplicate deformation. Existing contact policy resolver still accepts only the contact boolean. Do not infer arbitrary supports from clip names or apply a profile to a pose without an explicitly validated support region.

| Region | Physics weights |
|---|---|
| supine | 29 contact_supine + 32 supineLumbar |
| side | 30 contact_side + 33 sideHeadChest |
| prone | 31 contact_prone |

These paired relationships are exact in 97 source FMC70_regional_contact keys. No simultaneous nonzero regional pressure in source. Supine pressure cannot exceed independent Motion base weight 28. Conflict, missing support declaration, invalid pressure or mismatched linked weights rejected. Existing authored-support adapter is a diagnostic bridge, scaling existing pressure only, not a solver or universal posture classifier. No new clips, GLB targets or renderer layers. A host may use MotionSample.supportRegion and PhysicsConstraints.pressure through createFmcRuntime, but DO NOT enable arbitrary pressure in Three player/preview until actual support position correction and contact validation. Current Three caller remains unchanged.

## Actual tests

- Node 22.16.0: 303 profile strength samples, idempotence, conflict and input rejection, protection, prevalidation of bad pressure without advancing clock; previous 9960 controller tests and 64 ownership cases passed with exact private GLB.
- Real glTF track replay 97 keys + 96 midpoints × 5 scales = 965 poses, 47285 weight checks, 705 with nonzero authored support input before scaling. At scale 1 full pose exactly equal; all bones/translations and non-Physics weights unchanged; input immutable and no accumulation.
- Previous 105 clips start/mid/end compatibility replay: 315 poses, 7245 weight and 13242 bone comparisons passed. Independent strict NodeNext declaration check passed.
- Blender reimport, actual evaluated geometry for three plateaus (5, 8.75, 12.5 s) × five scales = 15 poses. Degenerate/nonfinite peaks 0, other mesh displacement max 1.0222658092251535e-7, bone local matrix error peak 1.7881393432617188e-7; at authored scale 1 maximum main world vertex deviation 4.0425838000553234e-7. No new visual render or continuous collision validation.
- Real evaluated body lowest-Z difference vs authored support at scale 0 / 0.5: supine -0.154668 / -0.076739, side -0.165580 / -0.082790, prone -0.032033 / -0.016017 model units. Lowest Z is a diagnostic, NOT a valid support-point solver. Simply varying pressure can penetrate the prior contact plane; do not promote reduced pressure as safe. Next use actual support-region vertices, not tail/global-min anchoring, and solve support position jointly with deformation; verify stance/contact and dynamics. No arbitrary pressure UI.
- No complete local npm precheck, private Three browser or full collision/visual certification; no production asset replacement. Draft PR.

Reproduce privately:
```sh
FMC_GLB=/private/FMC128-mouth-profile-linked-diagnostic.glb node --test tests/fmc132-runtime.test.mjs tests/fmc133-runtime.test.mjs tests/fmc136-support.test.mjs
node tools/assets/fmc136-contact-smoke.mjs /private/FMC128-mouth-profile-linked-diagnostic.glb /private/geometry-samples.json
```
