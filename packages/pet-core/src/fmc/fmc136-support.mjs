// FMC136: reusable, explicitly requested contact correctives, not a collision solver.
// Only 29..33 are Physics-owned. Base supine shape (28), body motion and breath remain independent.
export const SUPPORT_REGIONS=Object.freeze(["supine","side","prone"]);
export const CONTACT_INDICES=Object.freeze([29,30,31,32,33]);
const unit=(x,label)=>{if(!Number.isFinite(x)||x<0||x>1)throw new RangeError("invalid "+label);return x;};
function weights(pose){
 const w=pose?.morphs?.dragon_mesh;
 if(!w||w.length!==49)throw new TypeError("FMC128 body weights required");
 return w;
}
// Use only on a motion whose actual supported pose is declared by its author.
// Omitted pressure preserves legacy baked contact exactly, including old clips.
export function resolveFmcSupport(motion,physics){
 if(!physics||typeof physics!=="object"||Array.isArray(physics)||typeof physics.contact!=="boolean"||
    Object.keys(physics).some(k=>k!=="contact"&&k!=="pressure"))throw new TypeError("invalid physics constraints");
 if(!Object.hasOwn(physics,"pressure"))return null;
 const pressure=unit(physics.pressure,"contact pressure");
 if(!physics.contact||!SUPPORT_REGIONS.includes(motion.supportRegion))throw new RangeError("pressure requires an explicitly supported motion region");
 const w=weights(motion.pose);
 const existing=CONTACT_INDICES.map(i=>unit(w[i],"existing contact weight"));
 const active=[existing[0]||existing[3],existing[1]||existing[4],existing[2]];
 const region=SUPPORT_REGIONS.indexOf(motion.supportRegion);
 if(active.some((v,i)=>i!==region&&v>1e-7))throw new RangeError("conflicting authored support region");
 if(region===0&&pressure>unit(w[28],"supine base")+1e-7)throw new RangeError("supine pressure exceeds Motion base");
 const values=[0,0,0,0,0];values[region]=pressure;
 if(region===0)values[3]=pressure;
 if(region===1)values[4]=pressure;
 return Object.freeze(values);
}
export function applyFmcSupport(pose,resolved){
 if(resolved===null)return pose;
 if(!Array.isArray(resolved)||resolved.length!==5)throw new TypeError("resolved contact weights required");
 const w=Array.from(weights(pose));
 const v=resolved.map(x=>unit(x,"resolved contact weight"));
 if(v[0]!==v[3]||v[1]!==v[4]||v.slice(0,3).filter(x=>x>0).length>1||(v[0]>0&&v[0]>unit(w[28],"supine base")+1e-7))throw new RangeError("invalid linked contact weights");
 for(let i=0;i<5;i++)w[CONTACT_INDICES[i]]=v[i];
 return {...pose,morphs:{...pose.morphs,dragon_mesh:w}};
}
// Narrow adapter for the historical authored contact clip. No inference for arbitrary clips.
// Existing authored contact is the upper bound; zero pressure never changes body bones.
export function authoredSupport(motion,scale){
 unit(scale,"contact pressure scale");
 const w=weights(motion.pose);
 CONTACT_INDICES.forEach(i=>unit(w[i],"authored contact weight"));
 if(w[29]!==w[32]||w[30]!==w[33])throw new RangeError("unlinked authored contact");
 const active=[29,30,31].filter(i=>w[i]>0);
 if(active.length===0)return {motion,physics:{contact:true}};
 if(active.length!==1)throw new RangeError("mixed authored contact not admitted");
 const i=active[0],region=SUPPORT_REGIONS[i-29];
 return {motion:{...motion,supportRegion:region},physics:{contact:true,pressure:w[i]*scale}};
}
