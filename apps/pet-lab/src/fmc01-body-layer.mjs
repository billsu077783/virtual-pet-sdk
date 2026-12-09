// Diagnostic composition only. Preserve the R2/R3 solver's pelvis-local offset;
// never substitute the old arm rotations for the R26H arm layer.
export const BODY_JOINTS=['pelvis_probe','spine_probe','chest_probe','neck_probe','posX_hip','posX_knee','posX_ankle','negX_hip','negX_knee','negX_ankle','tail_base','tail_mid','tail_bend','tail_tip'];
export const BODY_MODES=['shift','step','walk','run','walk-run','turn-pos','turn-neg','jump','jump-forward','hop','walk-jump','run-jump'];
export const BODY_STYLES=['gentle','natural','lively'];
export function bodyOwns(id){return BODY_JOINTS.some(n=>id.startsWith(n+'.'));}
export function bodyGeometry(nodes){
 const parents={spine_probe:'pelvis_probe',chest_probe:'spine_probe',neck_probe:'chest_probe',posX_hip:'pelvis_probe',posX_knee:'posX_hip',posX_ankle:'posX_knee',negX_hip:'pelvis_probe',negX_knee:'negX_hip',negX_ankle:'negX_knee',tail_base:'pelvis_probe',tail_mid:'tail_base',tail_bend:'tail_mid',tail_tip:'tail_bend'};
 for(const n of BODY_JOINTS){const b=nodes[n];if(!b||b.translation.length!==3||!b.translation.every(Number.isFinite)||b.rotation.length!==4||b.scale.length!==3||!b.rotation.every(Number.isFinite)||!b.scale.every(Number.isFinite)||Math.hypot(b.rotation[0],b.rotation[1],b.rotation[2],Math.abs(b.rotation[3])-1)>1e-7||Math.hypot(...b.scale.map(v=>v-1))>1e-7||(parents[n]&&b.parent!==parents[n]))throw Error('Incompatible body bind '+n);}
 const add=(a,b)=>a.map((x,i)=>x+b[i]),pivot=[...nodes.pelvis_probe.translation];
 const legs=['posX','negX'].map(s=>{const hip=add(pivot,nodes[s+'_hip'].translation),knee=add(hip,nodes[s+'_knee'].translation);return {hip,knee,ankle:add(knee,nodes[s+'_ankle'].translation)};});
 return {pivot,legs};
}
export function composeBody(base,sample){
 if(!sample)return {...base,rotations:{...base.rotations,neck_probe:[0,0,0,1]},pelvisOffset:[0,0,0]};
 const rotations={...base.rotations};
 for(const n of BODY_JOINTS){const q=sample.rotations[n];if(!q||q.length!==4||!q.every(Number.isFinite)||Math.abs(Math.hypot(...q)-1)>1e-6)throw Error('Invalid body rotation '+n);rotations[n]=[...q];}
 if(sample.offset.length!==3||!sample.offset.every(Number.isFinite))throw Error('Invalid body offset');
 return {...base,rotations,pelvisOffset:[...sample.offset]};
}
