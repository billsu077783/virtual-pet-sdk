// FMC133: body motion + emotion dynamics + physics constraints; one final pose.
// The body provider evaluates a fresh pose; Physics may resolve explicit
// regional pressure correctives. No full physics solver or second rig writer.
import {createFmcController} from "./fmc132-controller.mjs";
import {isFmcAssetSHA256} from "./fmc143-asset-profile.mjs";
import {resolveFmcSupport,applyFmcSupport} from "./fmc136-support.mjs";
import {resolveFmcOwnership} from "./fmc133-physics-policy.mjs";
import {createTailInertia} from "./fmc145-tail-inertia.mjs";
import {createTailMotionInput,validateMotionInput} from "./fmc146-motion-input.mjs";
export function createFmcRuntime({binding,body,physics,controllerOptions}={}){
 if(!isFmcAssetSHA256(binding?.assetSHA256)||typeof binding.apply!=="function")throw new TypeError("exact diagnostic binding required");
 if(typeof body?.sample!=="function"||typeof physics?.sample!=="function")throw new TypeError("body and physics providers required");
 const expression=createFmcController(controllerOptions),tail=createTailInertia(),motionInput=createTailMotionInput();
 function advance(dt=0,input){
  const velocity=validateMotionInput(input);
  if(!Number.isFinite(dt)||dt<0||dt>60)throw new RangeError("dt in seconds must be in [0,60]");
  const clock=expression.getClock(),time=clock.time+(clock.paused?0:dt);
  const motion=body.sample(time);
  if(!motion?.pose?.bones||!motion.pose.morphs)throw new TypeError("fresh body pose required");
  // Providers are read-only synchronous functions. Physics sees the body's actual
  // candidate and explicit contact metadata, not an emotion-specific clip name.
  const constraints=physics.sample({time,motion});
  const {tailInertia:allowed,...supportConstraints}=constraints;
  const support=resolveFmcSupport(motion,supportConstraints);
  const ownership=resolveFmcOwnership(motion.ownership??{},{contact:constraints.contact});
  const frame=expression.advance(dt,ownership);
  const eligible=allowed===true&&!constraints.contact;
  const pose=tail.apply(applyFmcSupport(binding.apply(motion.pose,frame),support),frame.time,eligible);
  motionInput.observe({time:frame.time,velocity,allowed:eligible,paused:clock.paused,advanced:!clock.paused&&dt>0},strength=>tail.request(strength,frame.time,clock.paused));
  return {time:frame.time,motion,expression:frame,physics:constraints,pose};
 }
 return Object.freeze({advance,sample:()=>advance(0),setEmotion:expression.setEmotion,
   requestYawn:expression.requestYawn,pause(){expression.pause();motionInput.reset();},resume:expression.resume,
   reset(){expression.reset();tail.reset();motionInput.reset();},requestTailImpulse(strength){const c=expression.getClock();return tail.request(strength,c.time,c.paused);},getClock:expression.getClock});
}
