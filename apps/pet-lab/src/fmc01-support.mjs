// Asset-specific grounded bow diagnostic: analytic FK/IK, not baked clips.
import {CONTRACT,resolvePose} from '../../../packages/pet-core/src/fmc01-contract.mjs';
import {GESTURE_ASSET_SHA} from '../../../tools/assets/fmc01-gesture-sequence.mjs';
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),scale=(a,s)=>a.map(v=>v*s),dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0),norm=a=>Math.hypot(...a),unit=a=>{const l=norm(a);if(l<1e-10)throw Error('Singular chain');return scale(a,1/l);},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],inv=q=>[-q[0],-q[1],-q[2],q[3]];
const mul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
const rotate=(q,v)=>mul(mul(q,[...v,0]),inv(q)).slice(0,3);
const axis=(i,d)=>{const q=[0,0,0,Math.cos(d*Math.PI/360)];q[i]=Math.sin(d*Math.PI/360);return q;};
function align(a,b){a=unit(a);b=unit(b);const c=cross(a,b),d=Math.max(-1,Math.min(1,dot(a,b)));if(d>1-1e-14)return [0,0,0,1];if(d<-1+1e-12){const i=a.map(Math.abs).indexOf(Math.min(...a.map(Math.abs))),v=[0,0,0];v[i]=1;return [...unit(cross(a,v)),0];}return unit([...c,1+d]);}
const skeleton={pelvis_probe:[null,[0,-.7,.32]],spine_probe:['pelvis_probe',[0,.05,.04]],chest_probe:['spine_probe',[0,.23,-.01]],neck_probe:['chest_probe',[0,.18,-.005]],head_probe:['neck_probe',[0,.13,0]]};
for(const [s,z] of [['posX',1],['negX',-1]]){skeleton[s+'_hip']=['pelvis_probe',[z*.24,.11,-.04]];skeleton[s+'_knee']=[s+'_hip',[z*.02,-.15,.11]];skeleton[s+'_ankle']=[s+'_knee',[0,-.14,-.07]];skeleton['R26H_'+s+'_shoulder']=['chest_probe',[z*.205,.215,.035]];skeleton['R26H_'+s+'_elbow']=['R26H_'+s+'_shoulder',[z*.2,-.095,.025]];skeleton['R26H_'+s+'_wrist']=['R26H_'+s+'_elbow',[z*.14,-.07,0]];}
export const SUPPORT_BONES=Object.freeze(Object.keys(skeleton));
export function verifySupportBind(nodes){for(const n of SUPPORT_BONES){const x=nodes[n],[p,t]=skeleton[n];if(!x||norm(sub(x.translation,t))>1e-9||norm(x.rotation.slice(0,3))>1e-9||Math.abs(Math.abs(x.rotation[3])-1)>1e-9||norm(sub(x.scale,[1,1,1]))>1e-9||(p&&x.parent!==p))throw Error('Support bind mismatch '+n);}}
function fk(rot,offset){const w={};for(const [n,[p,t]] of Object.entries(skeleton)){const q=rot[n]??[0,0,0,1];w[n]=p?{p:add(w[p].p,rotate(w[p].q,t)),q:unit(mul(w[p].q,q))}:{p:add(t,offset),q};}return w;}
const idle=resolvePose({},'integrated',{psd:false}),w0=fk(idle.rotations,[0,0,0]);
const wrists={posX:[.34,-.835250457599044,.803407980457246],negX:[-.34,-.8338740927498459,.8034079804572459]};
function chain(w,n,target,end){const [a,b,c]=n.map(k=>w[k]),u=unit(sub(target,a.p)),d=norm(sub(target,a.p)),l1=norm(sub(b.p,a.p)),l2=norm(sub(c.p,b.p));if(d<=Math.abs(l1-l2)+1e-5||d>=l1+l2-1e-5)throw Error('Unreachable support target');const along=(l1*l1-l2*l2+d*d)/(2*d),pole=unit(sub(sub(b.p,a.p),scale(u,dot(u,sub(b.p,a.p))))),elbow=add(a.p,add(scale(u,along),scale(pole,Math.sqrt(Math.max(0,l1*l1-along*along))))),qa=unit(mul(align(sub(b.p,a.p),sub(elbow,a.p)),a.q)),eb=mul(mul(qa,inv(a.q)),b.q),qb=unit(mul(align(rotate(eb,rotate(inv(b.q),sub(c.p,b.p))),sub(target,elbow)),eb)),par=w[skeleton[n[0]][0]].q;return {[n[0]]:unit(mul(inv(par),qa)),[n[1]]:unit(mul(inv(qa),qb)),[n[2]]:unit(mul(inv(qb),end))};}
const amountOk=a=>Number.isFinite(a)&&a>=0&&a<=1;
function gate(sha){if(sha!==GESTURE_ASSET_SHA)throw Error('Unverified support asset');}
export function sampleBowPose({amount:a,assetSha256}){
 gate(assetSha256);if(!amountOk(a))throw Error('Invalid bow amount');
 const controls={'pelvis_probe.x':30*a,'spine_probe.x':20*a,'chest_probe.x':20*a,'head.pitch':-45*a},pelvisOffset=[0,-.045*a,-.04*a],base=resolvePose(controls,'integrated',{psd:false}),rotations={...base.rotations,neck_probe:[0,0,0,1]},w=fk(rotations,pelvisOffset),targets={};
 for(const s of ['posX','negX']){
  const leg=['hip','knee','ankle'].map(k=>s+'_'+k),arm=['shoulder','elbow','wrist'].map(k=>'R26H_'+s+'_'+k);
  targets[leg[2]]=w0[leg[2]].p;targets[arm[2]]=add(scale(w0[arm[2]].p,1-a),scale(wrists[s],a));
  Object.assign(rotations,chain(w,leg,targets[leg[2]],w0[leg[2]].q),chain(w,arm,targets[arm[2]],w0[arm[2]].q));
 }
 const actual=fk(rotations,pelvisOffset);const error=Math.max(...Object.entries(targets).map(([k,v])=>norm(sub(actual[k].p,v))));
 return {pose:{...base,rotations,pelvisOffset},controls,targets,error};
}
export const REGIONAL_SCENES=Object.freeze({'head-nod':{label:'头颈点头',duration:3},'head-shake':{label:'头颈摇头',duration:3},'head-tilt':{label:'头颈侧倾',duration:3},'head-look':{label:'头颈环视',duration:3},'tail-wag':{label:'尾巴分段摆动',duration:3},'tail-lift':{label:'尾巴抬降',duration:3},'tail-curl':{label:'尾巴卷曲',duration:3},'tail-tip':{label:'尾尖独立摆动',duration:3}});
export function sampleRegional({id,phase:p,intensity:I=1,side='posX',assetSha256}){
 gate(assetSha256);if(!Object.hasOwn(REGIONAL_SCENES,id)||!amountOk(p)||!amountOk(I)||!['posX','negX','both'].includes(side))throw Error('Invalid regional motion');
 const env=Math.sin(Math.PI*p)**2*I,sign=side==='negX'?-1:1,w=Math.sin(4*Math.PI*p),v={},n=[0,0,0];
 if(id==='head-nod'){v['head.pitch']=24*w*env;n[0]=8*w*env;}
 if(id==='head-shake'){v['head.yaw']=45*w*env;n[1]=15*w*env;}
 if(id==='head-tilt'){v['head.roll']=28*sign*env;n[2]=9*sign*env;}
 if(id==='head-look'){v['head.yaw']=32*Math.sin(2*Math.PI*p)*env;v['head.pitch']=18*Math.cos(2*Math.PI*p)*env;n[1]=10*Math.sin(2*Math.PI*p)*env;}
 if(id==='tail-wag')for(const [i,k] of ['base','mid','bend','tip'].entries())v['tail_'+k+'.y']=(22-3*i)*Math.sin(4*Math.PI*p-i*.55)*env;
 if(id==='tail-lift')for(const [i,k] of ['base','mid','bend','tip'].entries())v['tail_'+k+'.x']=(16-3*i)*w*env;
 if(id==='tail-curl')for(const [i,k] of ['base','mid','bend','tip'].entries())v['tail_'+k+'.y']=(10+4*i)*sign*env;
 if(id==='tail-tip')v['tail_tip.y']=28*w*env;
 const base=resolvePose(v,'integrated',{psd:false}),neck=mul(mul(axis(2,n[2]),axis(1,n[1])),axis(0,n[0]));
 return {pose:{...base,rotations:{...base.rotations,neck_probe:neck},pelvisOffset:[0,0,0]},controls:v};
}

const seatSoles={posX:[[-.07051801681518555,.14102301001548767],[-.07043898105621338,-.0007729828357696533],[-.07036900520324707,-.07678699493408203],[-.07020998001098633,-.10297799110412598]],negX:[[-.07056200504302979,.1619040071964264],[-.07046401500701904,-.037108004093170166],[-.07039499282836914,-.10027199983596802],[-.07014298439025879,-.10592399537563324]]};
const seatFloor=-.9505620050430298;
const seatClamp=x=>Math.max(0,Math.min(1,x)),seatEase=x=>{x=seatClamp(x);return x*x*(3-2*x);};
// Exact-asset measured rigid sole support envelope for pitch 0 to -15 degrees.
// Two forward steps then descend; reverse retraces this kinematic path, not physical balance.
export function sampleSeatedContact({amount:t,assetSha256,intensity:I=1}){
 gate(assetSha256);if(!amountOk(t)||!amountOk(I))throw Error('Invalid seat amount');
 const sit=seatEase((t-.5)/.5)*I;
 const controls={'pelvis_probe.x':-5*sit,'head.pitch':3.5*sit,'tail_base.x':14*sit,'tail_mid.x':-5*sit};
 const pelvisOffset=[0,-.02832969935572094*sit,-.08*sit],base=resolvePose(controls,'integrated',{psd:false}),rotations={...base.rotations,neck_probe:[0,0,0,1]},w=fk(rotations,pelvisOffset),targets={},support=[];
 for(const [s,start,end] of [['posX',0,.25],['negX',.25,.5]]){
  const u=seatClamp((t-start)/(end-start)),a=seatEase(u)*I,leg=['hip','knee','ankle'].map(k=>s+'_'+k),origin=w0[leg[2]].p;
  const q=axis(0,-15*a),r=-15*a*Math.PI/180;
  const minY=Math.min(...seatSoles[s].map(([y,z])=>Math.cos(r)*y-Math.sin(r)*z));
  const neutralGap=origin[1]+Math.min(...seatSoles[s].map(([y])=>y))-seatFloor;
  const lift=.035*I*Math.sin(Math.PI*u)**2;
  const target=[origin[0],seatFloor-minY+lift+(1-a)*neutralGap,origin[2]+.10*a];
  targets[leg[2]]=target;support.push(I===0||!(u>0&&u<1));
  Object.assign(rotations,chain(w,leg,target,q));
 }
 const actual=fk(rotations,pelvisOffset),error=Math.max(...Object.entries(targets).map(([k,v])=>norm(sub(actual[k].p,v))));
 return {pose:{...base,rotations,pelvisOffset},controls,targets,support,error};
}

// Separate semantic seat endpoint probes. A bone direction is not a mesh contact.
// No automatic grounding, production admission or claimed transition path.
export const SEAT_TYPES=Object.freeze({
 crouch:Object.freeze({label:'蹲坐',thighPitch:15,shinPitch:-90,pelvisPitch:20,spread:.1,solePitch:0}),
 straight:Object.freeze({label:'正坐',thighPitch:-10,shinPitch:-10,pelvisPitch:20,spread:.3,solePitch:-90})
});
export function sampleSeatEndpoint({type,assetSha256,pelvisOffset=[0,0,0]}){
 gate(assetSha256);
 if(!Object.hasOwn(SEAT_TYPES,type)||!Array.isArray(pelvisOffset)||pelvisOffset.length!==3||!pelvisOffset.every(Number.isFinite))throw Error('Invalid directional seat endpoint');
 const cfg=SEAT_TYPES[type],rad=Math.PI/180,base=resolvePose({},'integrated',{psd:false}),rotations={...base.rotations,neck_probe:[0,0,0,1]};
 const p=axis(0,cfg.pelvisPitch);rotations.pelvis_probe=p;rotations.head_probe=axis(0,-.6*cfg.pelvisPitch);
 for(const [s,sign] of [['posX',1],['negX',-1]]){
  const [hip,knee,ankle]=['hip','knee','ankle'].map(n=>s+'_'+n);
  const a=skeleton[knee][1],b=skeleton[ankle][1];
  const d1=[sign*cfg.spread,Math.sin(cfg.thighPitch*rad),Math.cos(cfg.thighPitch*rad)],d2=[0,Math.sin(cfg.shinPitch*rad),Math.cos(cfg.shinPitch*rad)];
  const h=align(a,d1),k=unit(mul(align(rotate(h,b),d2),h)),foot=axis(0,cfg.solePitch);
  rotations[hip]=unit(mul(inv(p),h));rotations[knee]=unit(mul(inv(h),k));rotations[ankle]=unit(mul(inv(k),foot));
 }
 const offset=[...pelvisOffset],actual=fk(rotations,offset);
 const directions=Object.fromEntries(['posX','negX'].map(s=>{
  const [h,k,a]=['hip','knee','ankle'].map(n=>actual[s+'_'+n]);
  return [s,{thigh:unit(sub(k.p,h.p)),shin:unit(sub(a.p,k.p)),sole:rotate(a.q,[0,-1,0])}];
 }));
 return {pose:{...base,rotations,pelvisOffset:offset},directions,type,scope:'directional endpoint probe only; mesh contact and transition not certified'};
}
