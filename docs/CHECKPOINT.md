# M1-02 checkpoint — R26H, Blender recovery

PR #5 remains Draft. Current geometry direction: user-approved local shoulder/arm fusion B. Keep original torso, abdomen, hip/thigh, tail, head and face assets; new master shoulder and arm structure; old Idle is a pose reference only. Do not restart complete-new-master animation optimization or whole torso replacement.

Use docs/ASSET_MANIFEST.json to recover actual private assets. Exact checkpoint ZIP (181,118,667 bytes) uploaded to the ChatGPT Library Virtual Pet SDK folder. It includes B, material V2, prior integrated diagnostic, Blender projection diagnostic GLB, packed editable diagnostic BLEND, remesh/render scripts and numeric/render evidence. Existing installer and original masters remain in Library. Do not publish private models.

## Status and next work

- Runtime stays restored-jump (81 clips), not fused; B geometry accepted as static direction, V2 seam and sheen not accepted.
- Blender 4.5.17 installed and seven capabilities tested; see ENVIRONMENT.md. Actual six Cycles render views (0/45/90 degrees for B material V2 and Blender diagnostic) show dark folds. Blender voxel remesh reference at 0.006/0.0035 units, four projection variants per side; selected 0.0035/0.5 bounded projection preserves seam boundary coordinates and old/donor retained geometry from rejected integrated source. Non-shared cross-part seam contacts 2015 -> 2013 (same tessellation); zero-area count zero for sampled seam faces. Not an improvement sufficient for acceptance. Prior direct donor/old contacts zero in integrated input, not complete whole-mesh self-intersection proof. Old face mesh definitions and 81 animation JSON tracks preserved, not validated in motion. Packed BLEND is rest-pose diagnostic, with actions muted.
- Five-stage gate remains NOT PASSED. Next: Blender localized outer-envelope reconstruction with protected old torso, boundary loop remapping/retopology, curvature and scale continuity, actual Cycles/PBR baking, multi-angle review and static collision gate; only after all five passed proceed to rig and animation. Do not use entire voxel-remeshed body as replacement.
