// FMC77: asset-bound, two-second upper-limb diagnostic gestures.
// Absolute local rotations; caller owns all six arm joints and both paw slots.
// The frozen standing neutral is the reference. No collision/impact solver.
export const ARM_ASSET_SHA='734956090fabbed55aa77539bca2a186c0853ffb1c0b3bcbfb7b512025598df8';
const N=[[-.07131081767742407,-.1687766003271661,-.07086458750755402,.9805138635947813],[-.21268345033121344,-.3053186480929498,-.37631347098730883,.8484895076754854],[.020657151751203102,.39756941436829796,-.1090069105331893,.9108399070618204]];
const W=[[-.24559222470474967,-.03049919171257606,.08026366261677714,.9655630496931785],[-.5355271258064027,-.4262326487612132,-.09633979817971594,.7226721732170303],[-.06755900588759363,-.11064611533788743,.4166029298583156,.899797319799066]];
const WI=[W[0],[-.5610391045594506,-.37572379139233125,-.11870194911002517,.7279949196350087],[-.07471900273887816,-.01683418020202701,.45990517991601537,.8846586383984789]];
const WO=[W[0],[-.5080174149729805,-.4751514865118525,-.07361826096220307,.7146535682431373],[-.059658818430173725,-.20324578847991767,.36873629092132015,.9050776334692398]];
const R=[[-.2564754080852658,.01957369120044082,.05623307055430118,.964715023950763],[-.5656881091048216,-.45783139498417313,-.3592667856837264,.5842214936894575],[-.4459815682752973,.13940126214781964,.04417785012320033,.8830153149457791]];
const H=[[-.16704089008872816,-.3758148415826638,-.24481457651494934,.8780241278065022],[-.2416050818783742,-.241826349613302,-.29866150387205714,.8910377697651938],[-.08728281740221891,.3124007078395644,-.3206990818477535,.8899098866906008]];
const G=[[-.18529761390992938,-.3418365378461638,-.0580879095398036,.9194772267097923],[-.28786656282249157,-.15353291213795323,-.044736865041117624,.944224072879683],[-.1791635811763944,.2648241254842697,.027204690322687897,.9471158844439196]];
const K=[G[0],[-.3704515826560485,-.21177491608442375,.04235198975059826,.9033954387693296],[-.2643978121417113,.1716483799196852,.0613173951668322,.9470326328356264]];
const C=[G[0],[-.1826574096865098,-.08058521464432003,-.14688707185695393,.9687964089470159],G[2]];
const T=[G[0],[-.28989179814085597,-.21956848658279274,-.09880823535448369,.926277149505771],G[2]];
const norm=q=>q.map(v=>v/Math.hypot(...q));
function slerp(a,b,t){
 a=norm(a);b=norm(b);let d=a.reduce((s,v,i)=>s+v*b[i],0);
 if(d<0){b=b.map(v=>-v);d=-d;}
 if(t===0)return a;if(t===1)return b;
 if(d>1-1e-12)return norm(a.map((v,i)=>v+(b[i]-v)*t));
 const th=Math.acos(Math.min(1,d));return norm(a.map((v,i)=>(Math.sin((1-t)*th)*v+Math.sin(t*th)*b[i])/Math.sin(th)));
}
const pose=(a,both=false,paw=[0,0])=>({a,b:both?a:N,paw});
const n=pose(N,true),w=pose(W),h=pose(H,true),g=pose(G,true),g1=pose(G);
const sequences={
 wave:[n,w,pose(WI),pose(WO),pose(WI),pose(WO),w,n],
 raise:[n,pose(R,true),pose(R,true),n],
 hug:[n,h,pose(H,true,[.35,.35]),h,n],
 grab:[n,pose(G,true,[-.8,-.8]),pose(G,true,[1,1]),pose(G,true,[1,1]),n],
 rake:[n,pose(G,false,[-.8,0]),pose(K,false,[1,0]),n],
 chop:[n,w,pose(C,false,[.4,0]),n],
 tap:[n,pose(N.map((q,i)=>slerp(q,G[i],.5))),pose(T,false,[.65,0]),n]
};
export const GESTURES=Object.freeze(Object.keys(sequences));
export function sampleUpperGesture({assetSha256,kind,time}){
 if(assetSha256!==ARM_ASSET_SHA||!Object.hasOwn(sequences,kind)||!Number.isFinite(time)||time<0||time>2)throw Error('Invalid gesture binding');
 const seq=sequences[kind],x=time/2*(seq.length-1),i=Math.min(seq.length-2,Math.floor(x)),u=x-i,t=u*u*(3-2*u),a=seq[i],b=seq[i+1],rotations={};
 for(const [j,k] of ['shoulder','elbow','wrist'].entries()){
  rotations['R26H_posX_'+k]=slerp(a.a[j],b.a[j],t);
  const q=slerp(a.b[j],b.b[j],t);rotations['R26H_negX_'+k]=[q[0],-q[1],-q[2],q[3]];
 }
 const paw=a.paw.map((v,j)=>v+(b.paw[j]-v)*t);
 return {rotations,paw:{posX:paw[0],negX:paw[1]},physicalRequests:{},admitted:false,scope:'standing diagnostic gesture only; signed paw weights require exclusive morph ownership, no real contact or impact'};
}
