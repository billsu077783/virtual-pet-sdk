// FMC133: single source of ownership/contact policy; not a physics simulation.
const CHANNELS=Object.freeze(["face","head","gaze","ear","breath"]);
export function resolveFmcOwnership(body={},physics){
 if(!body||typeof body!=="object"||Array.isArray(body))throw new TypeError("body ownership object required");
 if(!physics||typeof physics!=="object"||typeof physics.contact!=="boolean"||Object.keys(physics).some(k=>k!=="contact"))throw new TypeError("explicit physics contact required");
 for(const k of Object.keys(body))if(!CHANNELS.includes(k)||typeof body[k]!=="boolean")throw new TypeError("invalid body ownership "+k);
 return {contact:physics.contact,...Object.fromEntries(CHANNELS.map(k=>[k,body[k]??false]))};
}
// Legacy FMC132 input stays backward compatible. New runtime uses the strict resolver.
export function normalizeLegacyOwnership(o){
 if(!o||typeof o!=="object"||typeof o.contact!=="boolean")throw new TypeError("explicit contact ownership required");
 return resolveFmcOwnership(Object.fromEntries(CHANNELS.map(k=>[k,!!o[k]])),{contact:o.contact});
}
export function constrainExpression(r,o){
 if(o.contact||o.head){r.motion.head=[0,0,0];r.motion.neck=[0,0,0];}
 if(o.contact||o.ear)r.motion.ear=0;
 if(o.gaze)r.motion.gaze=[0,0];
 return r;
}
