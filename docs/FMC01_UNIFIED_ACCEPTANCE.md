# FMC unified acceptance checkpoint

**Decision: diagnostic regression passed for the specified samples; final FMC-01/02 acceptance NOT passed.** The original bilateral candidate remains the only admitted diagnostic baseline. The seam-weight alternative is not promoted. No official asset or public baked clip changed.

## Executed
- Independent shoulder, elbow and wrist normalized primitives, measured full extension with 15° residual elbow bend, bilateral poses, grasp/rake/strike and near-belly/near-clasp paths.
- Rejected old full clasp endpoint after added head-region checks (191 selected triangle overlaps); shorter approach passes the sampled combined scenes, not contact.
- 15 unified scene recipes, 13,365 actual numerical test samples (15 × 3 × 3 × 3 × 33), exact-SHA gate; Precheck 48318870858 passed.
- Actual CI export 255 poses, first 238 byte-equivalent values to prior build, new seated 17 exactly match independent compiled solver outputs; 255 actual CPU positional Morph/LBS, 135 selected ten-pair BVH checks, zero added degenerate/selected overlap; rigid foot overlay delta 0; sampled support height absolute error <=3.776e-8.
- Two private diagnostic animation copies, 238+17 keys with 35 channels each (29 rotations, pelvis/tongue translation, four Morph weight tracks), 75 actual Cycles frames; bone-head residual <=2.641e-7, 1050 measured selected shape weights residual <=2.385e-8; ordinary Blender exit 0.

## Remaining gates

| Gate | Decision |
|---|---|
| A07–A11 upper limbs | Candidate independent/combined poses established; rear/positive axial directions, full contact, full safe envelope, transitions need visual/range validation |
| C01 basic postures | Near-ground seated breathing candidate; gap .000857, visibly subtle; prone support/get-up not established (12 exploratory samples) |
| C02–04 locomotion/turn/jump | Existing player/solver and representative unified scenes; arbitrary mid-stride transition, full support slip and motion variety not certified |
| C05 gestures | Measured extension/kinematic grasp/rake/strike and near-belly/clasp; not object physics, no true palm contact |
| C06–07 interactions and facial library | Representative look/smile/blink/talk/yawn; full emotion/viseme, oral/lid/tail and complete independent ranges not certified |
| C08 representative combinations | All 8 requested families have a diagnostic representative including near-ground seated breathing; actual 15 scene full-strength natural sample regressions passed; not all style/side/amplitude meshes |
| E04 real private Web + Blender | Blender actual sampled playback done; local private Chromium blocked (ERR_BLOCKED_BY_ADMINISTRATOR) even with verified CI artifact, public CI browser smoke passed only |
| E05 integrated stress | Numerical grid done, previous independent player stress available; full private runtime lifecycle/performance and continuous scene transitions not certified |
| E06–07 / admission | Not started; no safeRange approval or final user acceptance |

Evidence: virtual-pet-fmc01-unified-acceptance-evidence.zip, SHA-256 35d814cdd9192176e56c1c56ca67b516690414825bfdc31b27c3c01b96471259. Evidence excludes all private GLBs.
