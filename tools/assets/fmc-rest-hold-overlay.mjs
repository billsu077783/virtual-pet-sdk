// FMC68 diagnostic overlay for the exact 29-body-morph playback layout.
// Only the breath and two eyelid channels are owned by this overlay.
// Neutral inputs are required; do not override active expression ownership.
const BODY_COUNT=29,BREATH_INDEX=25;
const lids=['lid_overlay_+1','lid_overlay_-1'];
function requireWeights(v,n){if(!Array.isArray(v)||v.length!==n||v.some(x=>!Number.isFinite(x)||x<0||x>1))throw Error('Invalid rest overlay morph layout');}
export function sampleRestHoldEnvelope({phase,breathAmplitude=.3}){
 if(!Number.isFinite(phase)||phase<0||phase>1||!Number.isFinite(breathAmplitude)||breathAmplitude<0||breathAmplitude>.3)throw Error('Invalid rest hold envelope');
 const breath=phase===0||phase===1?0:breathAmplitude*Math.sin(Math.PI*phase)**2;
 const blink=Math.max(0,1-Math.abs(phase-.5)/.125),t=blink*4,i=Math.min(3,Math.floor(t)),u=t-i,weights=[0,0,0,0];
 if(i)weights[i-1]=1-u;weights[i]+=u;
 return {breath,blink,lids:weights};
}
export function applyRestHoldOverlay({pose,bodyMorphNames,phase,breathAmplitude=.3}){
 if(!Array.isArray(bodyMorphNames)||bodyMorphNames.length!==BODY_COUNT||bodyMorphNames[BREATH_INDEX]!=='FMC_breath'||bodyMorphNames.slice(-3).join(',')!=='FMC_crouchSupport,FMC_straightRound,FMC65_supine_F2')throw Error('Wrong private playback layout');
 if(!pose?.morphs)throw Error('Missing morph map');
 const m=pose.morphs;requireWeights(m.dragon_mesh,BODY_COUNT);
 if(m.dragon_mesh[BREATH_INDEX]!==0)throw Error('Breath ownership conflict');
 for(const k of lids){requireWeights(m[k],4);if(m[k].some(v=>v!==0))throw Error('Eyelid ownership conflict');}
 const e=sampleRestHoldEnvelope({phase,breathAmplitude}),body=[...m.dragon_mesh];body[BREATH_INDEX]=e.breath;
 return {pose:{...pose,morphs:{...m,dragon_mesh:body,[lids[0]]:[...e.lids],[lids[1]]:[...e.lids]}},envelope:e,admitted:false,scope:'diagnostic hold overlay; no production mixing or collision admission'};
}
