# M1-02 Motion R2
Status: implementation candidate, pending CI and actual user visual acceptance. Three development lines paused. V6.2 facial baseline retained; prior body gait failed visual naturalness. Do not freeze M1 or merge PR until acceptance.

## R2-01–08
- R2-01/02: coupled hip/knee/ankle/sole IK; toe-off, swing, heel contact, flat stance. Real rigid sole hull used for ground-height correction. Flat support fixed; rolling no-slip not proven.
- R2-03: gentle/natural/lively stride .075/.09/.105 (old .05), lift .034/.049/.065 (old .012); adaptive reach cap, Hermite root trajectory.
- R2-04: two wrist bones, localized wrist skin redistribution; eight independent arm/wrist sliders, nine hand gesture modes; limited combined amplitude. No exact reach/contact or digit rig.
- R2-05: counter-swing, torso/neck coordination, deterministic 120Hz critically damped tail.
- R2-06: 30/90 degree turns and turn-walk routes; 15-degree increments, 1.8/4.2 sec turns, continuity at boundaries.
- R2-07: separate running gait with overlapping swing/flight intervals, walk-run transition; natural walk 3.5s, run 2.4s, transition 5.9s.
- R2-08: independent face timeline preserved, 12 face controls, 11 expressions; arm reset does not reset face. 11 body and 9 hand modes. Exact SHA gating retains legacy assets and runtime.

## Asset
V6.2 source SHA 59b3051161bc2addb86adab746d200d5f965d519c72735c8cb7a2f1291f84f27. R2 SHA 808bd0aa677b62c493427d1fc0acc382995366d24074e4fd29d734e87438038a, 25,314,776 bytes; 29 joints, 76 clips (56 original, 20 newly baked, 3800 frames), 49,482 triangles unchanged. Two independent builds byte-identical. Original face mesh, morph, material, image, animation definitions/data retained. Wrist region 654 vertices reweighted, 441 small influence merges for four-weight limit. Original leg weights retained after unsuccessful reweighting trial.

## Local checks
36,060 solver samples, 0 reach clamps; 6 unit tests and strict standalone typecheck of solver/adapter. 1,996 actual mesh CPU skin samples, no zero-area triangles, rigid sole max support height error 3.80e-8 model units, max ground penetration 8.84e-9. 280 legacy animation samples max wrist-region delta .0014983; outside wrist zero; 99 face samples unchanged. 363 body-face combinations, no zero-area triangles and no face-induced sole displacement. 315,400 baked scalar values vs solver max delta 5.92e-8; same number runtime adapter comparisons exact. See JSON.

## Reproduce
```sh
python tools/assets/motion-r2/prepare_motion_r2.py <v62.glb> <work>
node --experimental-strip-types tools/assets/motion-r2/poses.mjs <work>/wrist.glb <work>/poses.json
python tools/assets/motion-r2/bake_r2.py <work>/wrist.glb <work>/poses.json <work>/jade-dragon-01-motion-r2.glb
OPENBLAS_NUM_THREADS=1 python tools/assets/motion-r2/check_mesh.py <v62.glb> <work>/wrist.glb <work>/poses.json <work>/mesh-report.json
OPENBLAS_NUM_THREADS=1 python tools/assets/motion-r2/check_combined.py <v62.glb> <work>/jade-dragon-01-motion-r2.glb <work>/poses.json <work>/combined-report.json
node --experimental-strip-types --test tests/motion-r2.test.mjs
```

## Acceptance limits
Full npm precheck cannot run locally (dependencies/DNS unavailable); remote CI and deployed real Three.js preview must be checked. CPU sampled skin/ground checks do not establish collision-free or natural appearance. Worst local edge ratio .0342–2.734; inspect leg root compression. Hand mesh partly joins abdomen, gestures are not exact physical interaction. No Blender authoring source, asset slimming, physics balance or autonomous navigation. Keep previous source asset unchanged. No three-line development.
