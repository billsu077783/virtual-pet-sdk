# FMC137 Physics regional support height and pressure diagnostic (not production-admitted)

FMC136 was committed at 7790eb8ce90bf9aab9bd51e0194c79111e69ec44 despite the interrupted response. Precheck 48793650922 and Blender CI 48793650766 succeeded. Exact private FMC128 GLB 38378908 bytes SHA256 fc6d8847a9ba63ec553038af373957839a8451478d20be288fa414b10ebee28a verified unchanged. Blender 4.5.17 LTS build 2f5ec98689b8 version and two real Blender geometry processes exited 0.

## Method and limits

FMC136 replaces five regional pressure weights, but changing those weights changes the surface height. Physics now has a diagnostic height proposal for an explicitly identified torso support region. Motion still owns authored pose; Expression unchanged. No new rig writer, no new targets or clips. Select actual imported vertices with combined pelvis/spine/chest skin weight >= .75 and tail weight < .05 (48824 torso render vertices); for each authored stable plateau, select the fixed reference support subset below the torso 0.5th height percentile + .035 model units. This defines 858 supine, 15356 side, 6617 prone samples (render vertices, not surface area). Corresponding candidate sample IDs remain fixed. Compute offset from the 10th height percentile of reference and candidate subsets. Whole-character minimum is only an independent rejection check and cannot determine the offset; a tail or horn is not the support point. The reference height is an authored pose proxy, not an independently calibrated physical floor.

Diagnostic thresholds chosen for this experiment: band +/- .035, minimum 90% of authored support-band vertex count, <= .005 additional whole-character penetration relative to authored minimum, |offset| <= .2 in existing model units. These are not material forces, universal thresholds, or actual contact area. Failure is a rejected candidate; offset must not be applied in production. The solver is intentionally not connected to Three player or public SDK exports pending dynamic support geometry, contact-plane calibration and visualization.

15 preliminary actual Blender samples confirmed support loss despite height correction. Additional 3 plateaus x 11 pressure scales = 33 real evaluated geometry candidates passed through the actual Node solver; apply proposed translation to single Blender root for diagnosis (including rejected candidates), then independently re-evaluate all 12 character meshes. 17 met the finite diagnostic thresholds, 16 rejected. All 33 sampled poses: nonfinite and degenerate count zero, whole-character world translation error <= 2.4615342919531713e-7, coverage count mismatch 0, penetration metric difference <= 6.110592121189029e-8. No continuous collision or dynamic contact certification.

| Plateau | Sampled scales meeting diagnostic thresholds | Lowest sampled passing scale |
|---|---|---|
| Supine 5s | .95, .975, .99, 1 | .95 |
| Side 8.75s | .9, .95, .975, .99, 1 | .9 |
| Prone 12.5s | .75, .8, .85, .9, .95, .975, .99, 1 | .75 |

At half pressure, despite regional height correction, supine retained 37.8% and side 52.4% of authored support-band vertex count; prone 99.5% but extra minimum penetration .00833 exceeds .005. Do not extrapolate the discrete passed values into continuous ranges or arbitrary poses; do not weaken approved support shapes merely to expose adjustable pressure. Original scale 1 remains unchanged. Next: evaluate support motion across entry/hold/exit, contact orientation and regional contact response, then bind approved corrections in actual Three rig and visual regression. No new Blender renders, no private browser preview, no complete local npm precheck, no production admission.

Node unit test: 201 uniform displacement samples plus tail independence, coverage/offset/rejection and invalid input checks passed. Added under tests/ for CI. Private FMC137-regional-support-regression.zip 21011 bytes SHA256 757d50677b5541c085499e85f3b9240ce1f839283eedad09346f86d86d9b0e4c, 12 entries CRC checked, scripts, real reports and logs, not GLB. Previous FMC136 private pack verified 13686 bytes SHA256 0bc27cba2f275ff2246ea9f30b8e3b56404b21dbef5bcfc34c6ef7b1e4f96bef, 12 entries CRC pass.

Reproduce: node --test tests/fmc137-regional-support.test.mjs; privately extract the regression ZIP, run regional.py and root-verify.py via Blender with -- workdir exact-FMC128-GLB, root-verify invokes bundled solver with Node v22.16.0 path from the original environment (adapt path on other hosts). Never publish private asset.
