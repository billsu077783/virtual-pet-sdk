# Virtual Pet SDK — offline environment recovery

Scope: asset work (M1-02/R26H), Linux x86_64. The execution container is disposable; private source and checkpoint files must live outside it. Do not commit GLB, BLEND, installer, textures or private render evidence to this public repository.

## Every new session

1. Read AGENTS.md, TRACKER.md, CHECKPOINT.md and ASSET_MANIFEST.json. Check existing Blender before reinstalling. Recover exact named files through the user's ChatGPT file library (list metadata if title search fails); never assume a missing container path means deletion. Restore into an isolated work directory. Verify SHA-256 against the manifest before use. The bootstrap is local; an agent must first materialize the installer and private files from Library. It does not itself access ChatGPT accounts.
2. Extract the checkpoint ZIP into a new private directory; verify assets against ASSET_HASHES.json and ASSET_MANIFEST.json. Select the approved B geometry / material V2 reference; never promote rejected diagnostics.
3. Run:

```sh
bash tools/env/bootstrap.sh /path/to/blender-4.5.17-linux-x64.tar.xz /path/to/jade-dragon-01-restored-jump.glb /private/work /path/to/jade-dragon-import-check.blend
```

The script checks the recorded archive digest and Blender build hash, uses existing exact-version installation if healthy or extracts to a staging directory, isolates LD_PRELOAD/MALLOC_CONF/PYTHONMALLOC (observed startup crash with inherited allocator environment), and performs seven real smoke tests including optional existing BLEND import. For new modeling commands use the same env isolation. No root, APT, pip or network needed. Output lives under work/preflight and is diagnostic, not a runtime replacement. Recorded archive hash is a reproducibility pin, not independently verified official checksum.

4. If the environment changes, rerun preflight; do not claim it persists across conversations. For Web changes still run npm run precheck; Blender preflight is not a substitute. Additional Python tools (NumPy/SciPy/VTK/etc.) used by historic diagnostics are not installed or pinned by this bootstrap; only Blender bundled tools are covered.
5. At the end of a complete task, preserve editable source, GLB, logs, scripts and hashes privately, verify restoration paths, update checkpoint/tracker in the current Draft PR. Intermediate experiments remain rejected or diagnostic; only after visual and numerical gates mark accepted. No public upload of assets, no premature merge.

## Actual local smoke evidence

Blender 4.5.17 LTS build 2f5ec98689b8: archive extracted, version command after allocator isolation passed; existing BLEND opened (16 objects); restored GLB imported (81 actions, 1 armature, 49,562 polygons), exported and reimported successfully; BMesh edit, synthetic Cycles color bake, CPU render and packed BLEND save passed. Bootstrap reuse run exit 0. Roundtrip only verifies readability, exporter issued material warnings, no geometry/animation equivalence claim. GPU and target-device performance untested. Full npm precheck not run for this Blender-only task.


## Blender normal-exit recovery (FMC-01)
Reproduced on existing 4.5.17 LTS build 2f5ec98689b8 and exact private bilateral candidate SHA 6feebf06000a13724a2827511884b00ced5bbb17a03b072fbbc30b8bfa623d5d (117606508 bytes). Identical full import, wrist edit, jawCorrectHalf .35, evaluated mesh BVH and 256px eight-sample CPU Cycles script: inherited allocator environment completed render but returned -11 on teardown; removing LD_PRELOAD/MALLOC_CONF/PYTHONMALLOC returned 0 with ordinary Blender quit. Repeated full test through new tools/env/blender_clean.py returned 0; intentional Python error with --python-exit-code 7 propagated 7. Further 13 snapshot imports/renders in one process also quit normally, 0. Existing bootstrap already isolates these variables; use the reusable launcher for every later asset invocation, e.g. `python3 tools/env/blender_clean.py /private/work/tools/blender-4.5.17-linux-x64/blender --background --factory-startup --python-exit-code 1 --python /private/script.py`. Do not use os._exit(0) to mask failures. This fixes the reproduced environment conflict in this session, not arbitrary future host failures; check ordinary exit status after each new session. No reinstall/system-level changes. Private evidence zip SHA 0795499fb32c25e24b50b366197022e9e8be2192cfdf3263d3c5590ca8e5762b.
