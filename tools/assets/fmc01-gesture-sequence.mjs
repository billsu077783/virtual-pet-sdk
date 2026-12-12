// Diagnostic only. Bound to the bilateral private candidate, not a production asset.
// xyzw local quaternions; side labels correspond to glTF x coordinates.
import {CONTRACT} from '../../packages/pet-core/src/fmc01-contract.mjs';
export const GESTURE_ASSET_SHA='6feebf06000a13724a2827511884b00ced5bbb17a03b072fbbc30b8bfa623d5d';
const endpoints={
 posX:{shoulder:[-.1509949156347927,-.29803822805298213,-.0537762753937516,.9410004581700563],elbow:[-.3940716686585954,-.28891846797100607,-.056690480393711856,.8706433415920937],wrist:[-.17390982131778376,.41057992502857754,.5344889939196957,.7179839932696661],axis:[-.2129759495563297,-.9770573362918399,.0004544324737778437]},
 negX:{shoulder:[-.1509949156347927,.29803822805298213,.0537762753937516,.9410004581700563],elbow:[-.3940716686585954,.28891846797100607,.056690480393711856,.8706433415920937],wrist:[-.1773659522553362,-.4022250666826427,-.5311327190779752,.7243302764882454],axis:[.1899410830633504,-.9817548015857747,-.008938373901283707]}
};
const unit=q=>{const l=Math.hypot(...q);return q.map(v=>v/l);};
const mul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
function slerp(a,b,t){a=unit(a);b=unit(b);let dot=a.reduce((s,x,i)=>s+x*b[i],0);if(dot<0){b=b.map(x=>-x);dot=-dot;}dot=Math.min(1,dot);if(dot>.999999)return unit(a.map((x,i)=>x+(b[i]-x)*t));const theta=Math.acos(dot),den=Math.sin(theta);return unit(a.map((x,i)=>(x*Math.sin((1-t)*theta)+b[i]*Math.sin(t*theta))/den));}
const ease=t=>t*t*(3-2*t);
// Measured shoulder/elbow/wrist targets for a broader single-side raised wave.
// Fixed diagnostic path; amplitude is not extrapolated beyond sampled targets.
const raised={"posX":[[[-0.102242083050951,-0.108255544655849,0.115386785112157,0.982096320798601],[-0.575486728619688,-0.351215989715324,0.134214952931649,0.726256635192031],[0.060113124068428,0.388796291284409,0.291062819810882,0.872070118237038]],[[-0.045107605905479,0.006080294329272,0.138269720032599,0.989348178566298],[-0.575440432627163,-0.210737705191718,0.415187219995731,0.672367087579849],[0.006183663806319,-0.407419613871832,0.081700637482904,-0.909558148976384]],[[-0.144716543618296,-0.179074011404771,0.121384240742033,0.965533783221518],[-0.519468348586399,-0.382274150742206,-0.021531472271014,0.763908046948772],[0.030533662061646,0.376147783032875,0.464513346288433,0.801129135608287]]],"negX":[[[-0.102242083050951,0.108255544655849,-0.115386785112157,0.982096320798601],[-0.575486728619688,0.351215989715324,-0.134214952931649,0.726256635192031],[0.054109406791067,-0.386773281396944,-0.28484405330895,0.875409884676137]],[[-0.045107605905479,-0.006080294329272,-0.138269720032599,0.989348178566298],[-0.575440432627163,0.210737705191718,-0.415187219995731,0.672367087579849],[0.012570169631453,0.407950283787321,-0.0881922140857,-0.908647726111689]],[[-0.144716543618296,0.179074011404771,-0.121384240742033,0.965533783221518],[-0.519468348586399,0.382274150742206,0.021531472271014,0.763908046948772],[0.025720856623834,-0.37181460169523,-0.4589506067222,0.806508946069465]]]};
const raisedPhases=[0,.2,.35,.5,.65,.8,1];
// Whole-arm raise: move only the shoulder, retaining the measured Idle elbow and wrist.
// Endpoint upper-arm elevation +25 degrees, azimuth 30 degrees toward front.
const shoulderRaise={
 posX:[-.23093733384048437,-.17840833509727833,.36790138940989303,.8828855993143938],
 negX:[-.23093733384048437,.17840833509727833,-.36790138940989303,.8828855993143938]
};
// Independent normalized shoulder primitives; exact asset gate. No extrapolation or
// simultaneous direction blending: these are measured paths, not certified safe limits.
const shoulderDirections={"front":[-0.29252735936852203,-0.49555897254355,0.028612228583224875,0.8173312603393815],"side":[-0.03831576851552814,0.06615673669136747,0.21641667524742358,0.9733031443226026],"twist":[-0.38386759227417383,0.025326949398382103,-0.17717687097041643,0.9058766878714415]};
export function sampleShoulderPose({side,direction,amount,assetSha256}){
 if(assetSha256!==GESTURE_ASSET_SHA)throw Error('Unverified shoulder asset');
 if(!['posX','negX'].includes(side)||!['raise','front','side','twist'].includes(direction)||!Number.isFinite(amount)||amount<0||amount>1)throw Error('Invalid shoulder input');
 const key='R26H_'+side+'_',goal=direction==='raise'?shoulderRaise[side]:shoulderDirections[direction].map((x,i)=>side==='negX'&&(i===1||i===2)?-x:x);
 return {[key+'shoulder']:slerp(CONTRACT.idle[key+'shoulder'],goal,amount),[key+'elbow']:[...CONTRACT.idle[key+'elbow']],[key+'wrist']:[...CONTRACT.idle[key+'wrist']]};
}
function shoulderWave(side,p,direction){
 return sampleShoulderPose({side,direction,amount:ease(Math.min(1,p/.4,(1-p)/.4)),assetSha256:GESTURE_ASSET_SHA});
}
function raisedWave(side,p){
 const names=['shoulder','elbow','wrist'].map(n=>'R26H_'+side+'_'+n),idle=names.map(k=>CONTRACT.idle[k]),[c,d,b]=raised[side];
 const qs=[idle,c,d,b,d,c,idle];const i=Math.min(5,raisedPhases.findIndex((x,j)=>j>0&&p<=x)-1);
 const t=ease(Math.max(0,Math.min(1,(p-raisedPhases[i])/(raisedPhases[i+1]-raisedPhases[i]))));
 return Object.fromEntries(names.map((n,j)=>[n,slerp(qs[i][j],qs[i+1][j],t)]));
}
// Absolute local rotations of the active arm only; other side is not owned.
// Output controls are a diagnostic overlay, not a runtime mixer or safety clamp.
export function sampleGesture({side,phase,amplitude=30,assetSha256,kind='forward'}){
 if(assetSha256!==GESTURE_ASSET_SHA)throw Error('Unverified gesture asset');
 if(!Object.hasOwn(endpoints,side)||!Number.isFinite(phase)||phase<0||phase>1||![15,30,45].includes(amplitude)||!['forward','raised','shoulder','shoulder-front','shoulder-side','shoulder-twist'].includes(kind))throw Error('Invalid gesture input');
 const p=phase,e=endpoints[side],rotations={},controls={'extra.breath':.3*(1-Math.cos(2*Math.PI*p)),'face.jaw':.25*Math.sin(Math.PI*p)**2};
 if(kind.startsWith('shoulder')){controls['extra.'+side+'_paw']=0;return {rotations:shoulderWave(side,p,kind==='shoulder'?'raise':kind.slice(9)),controls};}
 if(kind==='raised'){controls['extra.'+side+'_paw']=0;return {rotations:raisedWave(side,p),controls};}
 let amount=1,twist=0,paw=0;
 if(p<=.2)amount=ease(p/.2);
 else if(p<=.6){const t=(p-.2)/.4;twist=amplitude*Math.sin(2*Math.PI*t)*Math.sin(Math.PI*t)**2;}
 else if(p<=.8)paw=Math.sin(Math.PI*(p-.6)/.2)**2;
 else amount=ease((1-p)/.2);
 for(const name of ['shoulder','elbow','wrist']){const key='R26H_'+side+'_'+name;rotations[key]=slerp(CONTRACT.idle[key],e[name],amount);}
 const angle=twist*Math.PI/360;
 const wrist='R26H_'+side+'_wrist';rotations[wrist]=unit(mul(rotations[wrist],[...unit(e.axis).map(v=>v*Math.sin(angle)),Math.cos(angle)]));
 controls['extra.'+side+'_paw']=paw;
 return {rotations,controls};
}
