# FMC149 — behavior orchestration on the existing three-system runtime (diagnostic)

FMC148 remote Precheck 48825286851 and Blender environment 48825286764 succeeded. Local Blender 4.5.17 LTS actual version command succeeded. FMC144 exact 36,344,340 bytes SHA256 9594e7441cbb18b3009eb3f887cec020e205f3d991436d811ecb09ade4ccaf16 verified unchanged. No new clips, geometry, Morph, animation mixer or visible pose writer.

## Contract

createFmcBehavior is an optional renderer-independent host facade over the existing player commands. It is the exclusive command/advance owner while attached to a fresh/reset compatible player. Do not simultaneously call low-level play, posture, expression, reset or advance on the player. The host retains renderer/scene and disposal ownership. It uses the existing simulation clock only; no timer or render loop. Each advancing call first considers a queued event or current completion, then forwards dt and optional existing telemetry to the player. Existing command methods may perform their normal zero-delta pose evaluations. Zero dt and pause do not consume pending events. Reset clears queue, resets original seed and autonomy setting. Autonomy can be disabled without interrupting an in-flight behavior. All durations are authored/diagnostic choices, not visual certification.

| Event | Motion | Expression | Physics |
|---|---|---|---|
| tap | existing wave, .4s transition in/out | happy | existing safeguards |
| pet | Idle | enjoyment 2.5s | no invented force |
| nudge | Idle | surprised 1.5s | request existing bounded signed tail impulse; may reject busy/ineligible |
| rest | sit, indefinite user hold | sleepy | authored contact |
| sleep | prone, indefinite user hold | sleep | authored contact |
| wake | graceful exit if needed, Idle | happy 1.5s | preserve contact until exit |
| stop | graceful return Idle | neutral | existing safeguards |

User events replace the single pending slot when priority is >= previous (stop 50, wake 40, tap/pet/nudge 30, rest/sleep 20); otherwise reject. Active gesture finishes and returns with admitted crossfade before pending behavior; active posture receives one graceful release request and returns through D Idle. No arbitrary interruption of a contact/gesture pose. Lower-priority event rejection is about pending priority, not immediate active interruption. Autonomous actions only start when no user pending and idle delay elapsed; seeded RNG selects curious (thinking 2s), wave, or one finite sit cycle. Default delay 8–16s, configurable 1–120s. No automatic sleep, real sensors, pointer hit testing, drag/locomotion pathfinding, speech, learning, wall-clock scheduling, or autonomous contact elasticity. Behavior ownership deliberately frees face/gaze while preserving head/ear/breath for existing posture routes and consistent transition ownership, so behavior mode does not expose all Expression micro-motions. The manual low-level API remains unchanged. Existing optional normalized velocity still forwarded. A rejected emotion request is retried on advancing frames until replaced or accepted; no motion restart.

```js
import {createFmcBehavior} from '@virtual-pet/core/fmc-experimental';
const behavior = createFmcBehavior(player, {seed:42, autonomous:true});
behavior.dispatch({type:'tap'});
// use facade instead of direct player advance
const frame = behavior.advance(dt);
behavior.dispatch({type:'sleep'});
behavior.dispatch({type:'wake'});
```
Lab adds separate behavior mode and event controls, manual motion/expression/physics commands guarded while active; switching modes explicitly resets, not an animated transition. The new UI was not browser-tested here.

## Actual tests

- Node 22.16.0 local mock-player orchestration test: 108,000 deterministic simulated frames (three 1,200s traces at 30Hz), same seed identical, different seed different; 473 vs 506 mode transitions for seeds 42/43. Priority replacement/rejection, pause/zero-delta queue preservation, single graceful release, reset, rejected emotion retry, invalid event/telemetry and autonomy toggle passed. This is logic simulation, not device wall-clock performance.
- Actual private Three CPU: tested the exact new behavior source over prior local FMC148 adapted player, then independently downloaded successful FMC148 CI Lab artifact 16545210017 (merge SHA da276b225a552d07876eb557e02c0716b10a3a90, fmc134-HgVaXRff.js). Local extraction removes only modulepreload/UI bootstrap and exports existing bn player function; internal player/loader/mixer/physics unchanged. Both 2,951-frame JSON reports byte-identical. 551 manual frames, 2,400 autonomous frames (two repeated 120s simulations), 144,599 actual visible quaternion comparisons exact, 835,133 sampled world vertex reads finite, 684 contact frames preserve original contact Morphs/head/breath, 56 frames show tail response. Sleep→wake and sit→greet wait for authored exit; wave→sleep waits for gesture and Idle crossfade; pet/nudge pause-resume and host telemetry tested. Same seed actual autonomous trace identical (17 mode transitions each). No contact elasticity active in any sample. Texture bitmap placeholders remain; no GPU, PBR, collision, physical drag or visual acceptance.
- Full unmodified 40-clip previous regression directly on newly downloaded CI player: 120 historical samples, 2055 channel checks, 149569 Rig checks, 90 emotion poses, 640 transitions, 525030 vertex reads, sampled hash 09f259fd7fe6cf275c92f8f5f409a92353fcd796fe9100b2476c295ff27cfa11 unchanged; zero loader warnings. New wrapper is opt-in, does not change old runtime.
- Private FMC149-behavior-regression.zip 12,572 bytes SHA256 25c08ead5440e80ace4d4c33a2e9b41c5ef3217b4919adf090d0952de4e83339, CRC clean, 13 files, no GLB; contains tested source, mock test, actual harness, reports/logs and reproduction instructions. Local imports adjacent; repo paths adapted. New source workspace full npm precheck and Lab browser controls not executed locally; current CI pending. Reproduce private actual test: node tools/assets/fmc149-behavior-private-smoke.mjs /private/FMC144.glb file:///absolute/player-module.mjs /private/report.json. No production admission. Frozen FMC114 still missing. Next product-level host validation, direct interaction mapping and cross-platform integration, not additional standalone physics or animation experiments. PR Draft.
