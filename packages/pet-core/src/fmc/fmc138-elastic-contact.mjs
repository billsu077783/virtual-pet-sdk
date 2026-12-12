// FMC138: time-continuous normalized contact response, diagnostic only.
// Not Newtons, a collision solver, or an independent animation layer.
import {solveRegionalSupport} from "./fmc137-regional-support.mjs";
export const ELASTIC_LIMITS=Object.freeze({maxAmplitude:.05,minPeakTime:.05,maxPeakTime:2});
const unit=(x,name)=>{if(!Number.isFinite(x)||x<0||x>1)throw new RangeError("invalid "+name);return x;};
// Analytic critically-damped impulse envelope. At elapsed=peakTime it peaks;
// the response returns to the authored pressure without overshoot.
export function contactElasticScale({elapsed,amplitude=.025,peakTime=.32,authoredPressure}){
 if(!Number.isFinite(elapsed)||!Number.isFinite(amplitude)||amplitude<0||amplitude>ELASTIC_LIMITS.maxAmplitude||
    !Number.isFinite(peakTime)||peakTime<ELASTIC_LIMITS.minPeakTime||peakTime>ELASTIC_LIMITS.maxPeakTime)throw new RangeError("invalid elastic impulse");
 unit(authoredPressure,"authored pressure");
 if(elapsed<=0||authoredPressure===0||amplitude===0)return 1;
 const x=elapsed/peakTime;
 // Avoid infinity*zero for extreme finite time inputs.
 const envelope=x>100?0:x*Math.exp(1-x);
 return 1-amplitude*envelope;
}
// Each candidate must be evaluated from the SAME fresh authored base.
// A rejected candidate returns authored scale/zero offset, never stale correction.
// The fallback is not a guarantee of derivative continuity.
export function resolveElasticSupport({requestedScale,geometry}){
 unit(requestedScale,"requested scale");
 if(requestedScale===1)return Object.freeze({accepted:true,appliedScale:1,offset:0,reasons:[]});
 const diagnostic=solveRegionalSupport(geometry);
 return Object.freeze({accepted:diagnostic.accepted,appliedScale:diagnostic.accepted?requestedScale:1,
   offset:diagnostic.accepted?diagnostic.offset:0,reasons:diagnostic.reasons,diagnostic});
}
