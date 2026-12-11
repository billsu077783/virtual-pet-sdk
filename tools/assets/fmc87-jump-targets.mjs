// FMC87 finite jump targets + contact-gated landing request. Not a physics solver.
const sides=['posX','negX'];
const configs={stationary:[0,.105,.40],short:[.20,.12,.55],long:[.36,.145,.70]};
const bump=u=>u<=0||u>=1?0:Math.sin(Math.PI*u)**2;
const vec=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
export function sampleLandingFeedback({elapsed,duration,impact,contact}){
 if(!Number.isFinite(elapsed)||elapsed<0||!Number.isFinite(duration)||duration<=0||!Number.isFinite(impact)||impact<0||impact>1||typeof contact!=='boolean')throw Error('Invalid landing input');
 const weight=contact?impact*bump(elapsed/duration):0;
 return {weight,rootCompression:.06*weight,active:weight>0,admitted:false};
}
export function sampleJump({mode,time,restAnkles,offset=0}){
 if(!Object.hasOwn(configs,mode)||!Number.isFinite(time)||time<0||time>1.6||!Number.isFinite(offset)||!sides.every(s=>vec(restAnkles?.[s])))throw Error('Invalid jump input');
 const raw=time*25,t=Math.abs(raw-Math.round(raw))<1e-9?Math.round(raw):raw;
 const [D,H,impact]=configs[mode],vel=D/1.08,pre=.2*vel,flight=.56*vel;
 let z,y,lift,dz,env,sign,support,landing;
 if(t<=10){
  const u=t/10;z=pre*u*u;y=-.033*bump(u);lift=dz=0;support=[...sides];env=bump(u);sign=1;
 }else if(t<24){
  const u=(t-10)/14;z=pre+flight*u;y=H*bump(u);lift=y+.028*bump(u);dz=D*(u*u*(3-2*u));support=[];env=bump(u);sign=1;
 }else{
  const u=(t-24)/16;z=pre+flight+.64*vel*(u-u*u/2);landing=sampleLandingFeedback({elapsed:(t-24)/25,duration:.64,impact,contact:true});y=-landing.rootCompression;lift=0;dz=D;support=[...sides];env=bump(u);sign=-1;
 }
 const feet=Object.fromEntries(sides.map(s=>[s,{world:[restAnkles[s][0],restAnkles[s][1]+lift,restAnkles[s][2]+offset+dz],yaw:0}]));
 return {root:[0,y,offset+z],rootYaw:0,feet,support,flight:support.length===0,bodyDegrees:{spinePitch:sign*3*env,chestPitch:sign*2*env,headPitch:-sign*2*env,tailBasePitch:-sign*6*env,tailMidPitch:-sign*3*env,shoulderPosX:-sign*6*env,shoulderNegX:-sign*6*env},physicalRequests:landing?.active?{landing}: {},admitted:false};
}
