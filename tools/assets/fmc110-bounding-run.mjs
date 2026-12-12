// FMC110 finite alternating bounding-run diagnostic. Not a physics solver or runtime admission.
const events=[0,16,28,40,52,64,76,88,100],takeoff=[0,16,28,34,46,58,70,88,100];
const zs=[0,.08,.16,.29,.42,.55,.68,.76,.76],rootZ=[0,.04,.12,.225,.355,.485,.615,.72,.76],rootV=[0,.125,.205,.275,.275,.275,.205,.12,0];
const sides=['posX','negX'];
const bump=u=>u<=0||u>=1?0:Math.sin(Math.PI*u)**2;
const shaped=(u,p)=>u<=0||u>=1?0:Math.sin(Math.PI*.5*(u<=p?u/p:(1-u)/(1-p)))**2;
const vec=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
export function sampleBoundingRun({time,restAnkles}){
 if(!Number.isFinite(time)||time<0||time>4||!sides.every(s=>vec(restAnkles?.[s])))throw Error('Invalid bounding run input');
 const raw=time*25,f=Math.abs(raw-Math.round(raw))<1e-9?Math.round(raw):raw;
 let phase=0;while(phase<7&&f>=events[phase+1])phase++;
 const u=(f-events[phase])/(events[phase+1]-events[phase]),dur=(events[phase+1]-events[phase])/25,b=bump(u),sign=phase%2===0?-1:1;
 const forward=(2*u**3-3*u*u+1)*rootZ[phase]+(u**3-2*u*u+u)*rootV[phase]*dur+(-2*u**3+3*u*u)*rootZ[phase+1]+(u**3-u*u)*rootV[phase+1]*dur;
 const run=phase>=2&&phase<=5,release=run?takeoff[phase+1]:events[phase+1];
 const air=run&&f>release?bump((f-release)/(events[phase+1]-release)):0;
 const a=(f-events[phase])/(release-events[phase]);
 const height=run&&f>release?.082*air:run?-.018*shaped(a,.40):-.014*bump(a);
 const feet={},support=[];
 for(const [j,s] of sides.entries()){
  let prev=0,target=0,lift=0,on=true;
  for(let i=1;i<events.length;i++){
   if((i-1)%2!==j)continue;
   const start=i===1?0:takeoff[i-1],end=events[i];
   if(f>=end){prev=zs[i];target=prev;continue;}
   if(f<=start){target=prev;break;}
   const q=(f-start)/(end-start),e=q*q*(3-2*q);target=prev+(zs[i]-prev)*e;
   lift=i>=3&&i<=6?.070*shaped(q,.52):.060*bump(q);on=false;break;
  }
  if(on)support.push(s);
  lift+=.060*air;
  const r=restAnkles[s];feet[s]={world:[r[0],r[1]+lift,r[2]+target],yaw:0};
 }
 const ramp=f<=28||f>=76?0:Math.min(1,(f-28)/5,(76-f)/5),env=ramp*ramp*(3-2*ramp),swing=sign*Math.cos(Math.PI*u)*env,walk=sign*b*(1-env),liftcycle=b*env;
 const armDegrees={};for(const [s,k] of [['posX',1],['negX',-1]])armDegrees[s]={shoulderX:k*(4*walk+12*swing)-8*air,elbowX:-k*(2*walk+5*swing)+5*air,wristX:k*(walk+3*swing)};
 return {root:[sign*.008*b,height,forward],rootYaw:0,feet,support,flight:support.length===0,armDegrees,bodyDegrees:{spineRoll:sign*2*b,chestRoll:-sign*b,headRoll:-sign*1.5*b,spinePitch:8*env+2*liftcycle,chestPitch:3*env,headPitch:-5*env-liftcycle,tailBaseYaw:sign*4*b,tailMidYaw:sign*2*b,tailBendYaw:2*walk+2.5*swing+sign*3*air,tailTipYaw:walk+2*swing},physicalRequests:{},admitted:false};
}
