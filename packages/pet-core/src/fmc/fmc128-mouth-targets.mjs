// FMC128 sampled diagnostic only. No production binding or attachment certification.
import {solveFmc127Mouth} from "./fmc127-mouth-targets.mjs";
export const FMC128_SHA256="fc6d8847a9ba63ec553038af373957839a8451478d20be288fa414b10ebee28a";
export const TARGETS=Object.freeze({line:46,invertedV:47,round:48});
export function solveFmc128Mouth(weights,jawDegrees){
 if(!weights||typeof weights!=="object"||Array.isArray(weights))throw new TypeError("weights required");
 for(const k of Object.keys(weights))if(!Object.hasOwn(TARGETS,k))throw new RangeError("unknown mouth target");
 const w=Object.fromEntries(Object.keys(TARGETS).map(k=>[k,weights[k]??0]));
 for(const x of Object.values(w))if(!Number.isFinite(x)||x<0||x>1)throw new RangeError("invalid mouth weight");
 if(Object.values(w).reduce((a,b)=>a+b,0)>1+1e-9)throw new RangeError("mouth shapes must not sum above one");
 if(!Number.isFinite(jawDegrees)||jawDegrees<0||jawDegrees>18)throw new RangeError("invalid jaw range");
 if(w.round>0&&jawDegrees>14)throw new RangeError("round tooth attachment not verified above 14 degrees");
 if(w.round===0&&(w.line>0||w.invertedV>0)&&jawDegrees>3)throw new RangeError("closed profiles only sampled through 3 degrees");
 const r=solveFmc127Mouth("neutral",jawDegrees);
 for(const k of Object.keys(TARGETS))r.body[TARGETS[k]]=w[k];
 return {...r,roundToothL:{target:"FMC128_roundTooth",weight:w.round},roundToothR:{target:"FMC128_roundTooth",weight:w.round}};
}
