// FMC76: measured compact-asset upper-limb candidate endpoints.
// Absolute glTF-local quaternions, not anatomical-axis limits, IK, or production actions.
// No root, physics, facial, or unrelated limb mutations.
export const ARM_ASSET_SHA='734956090fabbed55aa77539bca2a186c0853ffb1c0b3bcbfb7b512025598df8';
const neutral=[[-.07131081767742407,-.1687766003271661,-.07086458750755402,.9805138635947813],[-.21268345033121344,-.3053186480929498,-.37631347098730883,.8484895076754854],[.020657151751203102,.39756941436829796,-.1090069105331893,.9108399070618204]];
const wave=[[-.24559222470474967,-.03049919171257606,.08026366261677714,.9655630496931785],[-.5355271258064027,-.4262326487612132,-.09633979817971594,.7226721732170303],[-.4821241204212961,.06542657158861553,.16494500732502315,.8579445441266583]];
const profiles={
 wave:{q:wave,bilateral:false,extreme:801},
 wavePalm30:{q:[wave[0],wave[1],[-.28453692363065775,-.02340735825892802,.3010313634712459,.9098741412287649]],bilateral:false,extreme:854},
 wavePalm60:{q:[wave[0],wave[1],[-.06755900588759363,-.11064611533788743,.4166029298583156,.899797319799066]],bilateral:false,extreme:999},
 raise:{q:[[-.29469114336707636,.0612652206280736,.08386378068835715,.9499318760053556],[-.6289293495646862,-.4787219881431963,-.3445621742653514,.5065076893689768],[-.5344604071976168,.07374269403282117,.07764615670826831,.8383824679484743]],bilateral:true,extreme:2490},
 hug:{q:[[-.15840911234573593,-.3614259385318783,-.22505241845450347,.8908587166492598],[-.25321428310353505,-.25374519677617485,-.3026329578889736,.8831246767839487],[-.08715347017810181,.31262961338976425,-.33490713674210876,.8845926787097459]],bilateral:true,extreme:1479},
 reach:{q:[[-.18529761390992938,-.3418365378461638,-.0580879095398036,.9194772267097923],[-.28786656282249157,-.15353291213795323,-.044736865041117624,.944224072879683],[-.1791635811763944,.2648241254842697,.027204690322687897,.9471158844439196]],bilateral:true,extreme:1366}
};
export const ARM_CANDIDATES=Object.freeze(Object.keys(profiles));
const unit=q=>q.map(x=>x/Math.hypot(...q));
function slerp(a,b,t){
 a=unit(a);b=unit(b);let dot=a.reduce((s,x,i)=>s+x*b[i],0);
 if(dot<0){b=b.map(x=>-x);dot=-dot;}
 if(t===0)return a;if(t===1)return b;
 if(dot>.999999)return unit(a.map((x,i)=>x+(b[i]-x)*t));
 const th=Math.acos(Math.min(1,dot)),s=Math.sin(th);
 return unit(a.map((x,i)=>(Math.sin((1-t)*th)*x+Math.sin(t*th)*b[i])/s));
}
export function sampleArmCandidate({assetSha256,kind,phase,side='posX'}){
 if(assetSha256!==ARM_ASSET_SHA||!Object.hasOwn(profiles,kind)||!Number.isFinite(phase)||phase<0||phase>1||!['posX','negX'].includes(side))throw Error('Invalid arm candidate binding');
 const p=profiles[kind],t=phase*phase*(3-2*phase),rotations={};
 for(const s of p.bilateral?['posX','negX']:[side]){
  const sign=s==='posX'?1:-1;
  for(const [i,k] of ['shoulder','elbow','wrist'].entries()){
   const q=slerp(neutral[i],p.q[i],t);rotations['R26H_'+s+'_'+k]=[q[0],sign*q[1],sign*q[2],q[3]];
  }
 }
 return {rotations,physicalRequests:{},endpointExtremeEdges:p.extreme,admitted:false,scope:'sampled pose candidate only; mirrored unilateral side not separately rendered; no palm collision or full gesture certification'};
}
