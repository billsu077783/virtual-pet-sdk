# FMC138 Physics — bounded elastic contact response, diagnostic only

FMC137 Precheck 48795093078 and Blender environment 48795092836 completed successfully. The exact private FMC128 GLB was recovered and verified: 38,378,908 bytes, SHA-256 fc6d8847a9ba63ec553038af373957839a8451478d20be288fa414b10ebee28a. Blender 4.5.17 LTS installer SHA-256 verified against existing manifest, extracted and version build 2f5ec98689b8 verified. Actual geometry evaluation exited 0 after correcting Node console number formatting in the test harness. No GLB edits, new Morphs or baked clips.

## Responsibilities and algorithm

Motion supplies the authored posture and existing regional contact envelope; Expression remains unchanged. Physics supplies a small normalized pressure-scale proposal, the FMC137 regional support height correction and a rejection/fallback policy. No extra presentation system or rig writer. The analytic critically damped impulse shape is x exp(1-x), x=elapsed/peakTime. Its peak occurs at peakTime and returns to the authored pressure without overshoot. It is an illustrative bounded response to an explicit event, not a calibrated force, spring simulation, collision or inertia solver. Diagnostic defaults amplitude .025, peak time .32 s; implementation rejects amplitude above .05 and invalid timing. Those bounds are implementation limits, not certified geometry limits.

Zero authored pressure gives scale 1 even with an active impulse; therefore the event cannot produce a new unsupported contact or leave a regional pressure value after the authored release. The scale is applied to the original authored contact weights once, not to previous-frame results. For changed candidates, evaluate actual matched reference/candidate support geometry and use the FMC137 diagnostic thresholds. Reject poor coverage, extra penetration or offset budget; rejected candidates restore authored weights and zero correction. Scale 1 bypasses the candidate comparison and is merely unchanged, not a new geometric acceptance. The fallback can introduce a discontinuity at a rejection boundary, and the authored floor proxy is not an absolute ground plane. This is intentionally not yet exported or connected to Three/player or a public pressure slider.

## Tests actually run

- Node 22.16.0: 4,820 analytic response samples at five peak times and four amplitudes, with zero-pressure, event boundary, peak, extreme-time, invalid input and fallback checks. Passed.
- Real Blender FMC70_regional_contact clip: three regions, thirteen samples per region (6 entry, 1 hold, 1 stress, 5 exit), total 39. A 2.5% maximum scale reduction pulse is evaluated in each phase (explicit entry/hold/exit events). Three additional half-pressure stress candidates are included in the 39. Fresh reference pose per sample, matched torso-region height geometry, independently evaluate actual world translation of the single character root, all 12 meshes. Twenty-seven changed candidates passed the finite FMC137 gates; nine unchanged; three intentionally overlarge reductions rejected and restored.
- All 39 final and candidate geometry samples: nonfinite/degenerate peaks zero. Maximum root translation verification error 6.022970691077489e-7 model units, max fallback reference error 3.5930155073415904e-7. No claim of continuous collision, complete surface contact, or absolute floor.
- Minimum modified scale .975. Worst observed across changed candidates: minimum regional coverage ratio .9674556213, additional minimum penetration .00237218725, max height correction .00310044382. Per-region results:

| Region | Modified candidates passed | Lowest coverage ratio | Max absolute root correction | Max extra minimum penetration |
|---|---:|---:|---:|---:|
| Supine | 9 | .9674556213 | .00146466593 | .00237218725 |
| Side | 9 | .9885356957 | .00310044382 | .00103896955 |
| Prone | 9 | .9951219512 | .00038455436 | .00041625061 |

All three half-pressure stress probes rejected; restored geometry compared against authored reference. At sampled entry/exit zero authored pressure, scale 1 and zero correction. No residual pressure after those releases. These are discrete samples of one historical clip, not certification of arbitrary contact orientations, force response, full inertia or continuous motion. Neither actual private Three browser preview nor full local npm precheck nor new visual rendering performed this round. Keep production baseline and approved posture appearance unchanged.

Private reproducible FMC138-elastic-contact-regression.zip: 15,733 bytes, SHA256 f1a94a6ddf29e7e88519001e1bbda0ec577f8cfc0df61ff4e13e84d2ad689119, ten entries CRC pass, script/code/actual logs/reports only, no GLB. Run node --test tests/fmc138-elastic-contact.test.mjs; for actual geometry extract private package and run dynamic.py with exact GLB and workdir using Blender --background --factory-startup --python-exit-code 1 --python dynamic.py -- workdir glb; adapt hard-coded Node path on other hosts. First attempted run failed at console formatting, corrected and rerun to ordinary exit 0.

Next: validate continuous contact motion and absolute ground calibration, preserve safe authored behavior, integrate a bounded response only after actual skinning/visual and host-runtime checks. No need for a new physical engine or arbitrary pressure adjustment.
