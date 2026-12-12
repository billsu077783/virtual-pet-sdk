// FMC137 diagnostic: support-only height proposal and independent whole-rig rejection gates.
// Heights are in the same world-space unit along a common support-plane normal.
// Caller MUST provide matched, explicitly identified torso support vertices and
// whole-character minima for the same reference/candidate pose. No tail anchoring.
const finite=(x)=>typeof x==="number"&&Number.isFinite(x);
function sorted(values){
 if(!Array.isArray(values)||values.length<32||!values.every(finite))throw new TypeError("at least 32 finite support heights required");
 return values.slice().sort((a,b)=>a-b);
}
function quantile(a,p){const x=(a.length-1)*p,i=Math.floor(x);return a[i]+(a[Math.min(i+1,a.length-1)]-a[i])*(x-i);}
export const REGIONAL_SUPPORT_DIAGNOSTIC=Object.freeze({quantile:.1,band:.035,minCoverageRatio:.9,maxExtraPenetration:.005,maxOffset:.2});
export function solveRegionalSupport({reference,candidate,referenceMinimum,candidateMinimum}={}){
 const a=sorted(reference),b=sorted(candidate),c=REGIONAL_SUPPORT_DIAGNOSTIC;
 if(a.length!==b.length||!finite(referenceMinimum)||!finite(candidateMinimum)||referenceMinimum>a[0]+1e-6||candidateMinimum>b[0]+1e-6)throw new RangeError("mismatched support samples or whole-rig minima");
 const plane=quantile(a,c.quantile);
 const raw=plane-quantile(b,c.quantile),offset=Math.abs(raw)<1e-6?0:raw;
 const count=(v,d)=>v.filter(z=>Math.abs(z+d-plane)<=c.band).length;
 const baselineCoverage=count(a,0),candidateCoverage=count(b,offset);
 if(baselineCoverage===0)throw new RangeError("empty reference contact band");
 const coverageRatio=candidateCoverage/baselineCoverage;
 // Global minimum is a REJECTION test only, never the body support anchor.
 const extraPenetration=Math.max(0,referenceMinimum-(candidateMinimum+offset));
 const reasons=[];
 if(Math.abs(offset)>c.maxOffset)reasons.push("offset budget");
 if(coverageRatio<c.minCoverageRatio)reasons.push("regional coverage loss");
 if(extraPenetration>c.maxExtraPenetration)reasons.push("additional whole-rig penetration");
 return Object.freeze({accepted:reasons.length===0,reasons,plane,offset,baselineCoverage,candidateCoverage,coverageRatio,extraPenetration});
}
