// FMC86 enhanced kinematic walk/run/stop diagnostic. No runtime admission or dynamics.
const events=[0,16,28,38,48,58,68,80,92],zs=[0,.08,.16,.27,.38,.49,.60,.68,.68];
const takeoff=[0,16,28,35,45,55,65,80,92],rootZ=[0,.04,.12,.215,.325,.435,.545,.64,.68],rootV=[0,.125,.205,.275,.275,.275,.205,.12,0];
const sides=['posX','negX'],vec=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
const bump=u=>u<=0||u>=1?0:Math.sin(Math.PI*u)**2;
export function sampleRunTransition({time,restAnkles}){
 if(!Number.isFinite(time)||time<0||time>92/25)throw Error('Invalid transition time');
 if(!sides.every(s=>vec(restAnkles?.[s])))throw Error('Invalid ankle anchors');
 const raw=time*25,f=Math.abs(raw-Math.round(raw))<1e-9?Math.round(raw):raw;let phase=0;
 while(phase<7&&f>=events[phase+1])phase++;
 const u=Math.max(0,Math.min(1,(f-events[phase])/(events[phase+1]-events[phase]))),dur=(events[phase+1]-events[phase])/25;
 const z=(2*u**3-3*u*u+1)*rootZ[phase]+(u**3-2*u*u+u)*rootV[phase]*dur+(-2*u**3+3*u*u)*rootZ[phase+1]+(u**3-u*u)*rootV[phase+1]*dur;
 const flight=phase>=2&&phase<=5,release=flight?takeoff[phase+1]:events[phase+1];
 const h=flight&&f>release?.056*bump((f-release)/(events[phase+1]-release)):-.014*bump((f-events[phase])/(release-events[phase]));
 const sign=phase%2===0?-1:1,b=bump(u),root=[sign*.008*b,h,z],feet={},support=[];
 for(const s of sides){
  let prev=0,target=0,lift=0,on=true;
  for(let i=1;i<events.length;i++){
   if(sides[(i-1)%2]!==s)continue;
   const start=i===1?0:takeoff[i-1],end=events[i];
   if(f>=end){prev=zs[i];target=prev;continue}
   if(f<=start){target=prev;break}
   const q=(f-start)/(end-start),e=q*q*(3-2*q);
   target=prev+(zs[i]-prev)*e;lift=(i>=3&&i<=6?.076:.060)*bump(q);on=false;break;
  }
  if(on)support.push(s);
  if(flight&&f>release)lift+=.031*bump((f-release)/(events[phase+1]-release));
  feet[s]={world:[restAnkles[s][0],restAnkles[s][1]+lift,restAnkles[s][2]+target],yaw:0};
 }
 const ramp=f<=28||f>=68?0:Math.min(1,(f-28)/5,(68-f)/5),env=ramp*ramp*(3-2*ramp);
 return {root,rootYaw:0,feet,support,flight:support.length===0,bodyDegrees:{spinePitch:6*env,chestPitch:3*env,headPitch:-4*env,shoulderPosX:sign*8*b*env,shoulderNegX:-sign*8*b*env,spineRoll:sign*2*b,chestRoll:-sign*b,headRoll:-sign*1.5*b,tailBaseYaw:sign*4*b,tailMidYaw:sign*2*b},physicalRequests:{},admitted:false};
}
