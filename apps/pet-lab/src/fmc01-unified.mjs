// FMC diagnostic integration, not production behavior or certified safe ranges.
import {CONTRACT,resolvePose,normalizeControls} from '../../../packages/pet-core/src/fmc01-contract.mjs';
import {sampleGesture,GESTURE_ASSET_SHA} from '../../../tools/assets/fmc01-gesture-sequence.mjs';
import {composeBody} from './fmc01-body-layer.mjs';
import {retargetGaitArms} from './fmc01-gait-arms.mjs';
import {solveLeg} from './foot-ik.ts';
import {mulQ} from './motion-r2.ts';
import {sampleBowPose,sampleRegional,REGIONAL_SCENES,sampleSeatedContact} from './fmc01-support.mjs';
const measured={"front":[[-0.2925273594,-0.4955589725,0.0286122286,0.8173312603],[0.1369112241,0.0881479221,0.0950016688,-0.9820692152],[0.3836148547,0.2721299415,0.055601564,0.8807345822],[-0.2925273594,0.4955589725,-0.0286122286,0.8173312603],[-0.1369112241,0.0881479221,0.0950016688,0.9820692152],[0.378643422,-0.2772994824,-0.049739243,0.8816235953]],"side":[[-0.0383157685,0.0661567367,0.2164166752,0.9733031443],[-0.1369112241,-0.0881479221,-0.0950016688,0.9820692152],[-0.4770054104,0.4709552129,-0.1940983014,0.7162352095],[-0.0383157685,-0.0661567367,-0.2164166752,0.9733031443],[-0.1369112241,0.0881479221,0.0950016688,0.9820692152],[-0.4842077484,-0.465791076,0.197322847,0.7138944068]],"raise":[[-0.2309373338,-0.1784083351,0.3679013894,0.8828855993],[-0.1369112241,-0.0881479221,-0.0950016688,0.9820692152],[-0.3529669341,0.4815755206,0.1078784173,0.7948972314],[-0.2309373338,0.1784083351,-0.3679013894,0.8828855993],[-0.1369112241,0.0881479221,0.0950016688,0.9820692152],[-0.3598748478,-0.4752537319,-0.1041702461,0.7960983256]],"belly":[[-0.1323559317,-0.3246277927,-0.149978713,0.9244485325],[-0.3107902288,-0.3333700197,-0.2732927754,0.847103844],[-0.136601261,0.4454074864,0.0257644451,0.884470723],[-0.1323559317,0.3246277927,0.149978713,0.9244485325],[-0.3107902288,0.3333700197,0.2732927754,0.847103844],[-0.143506776,-0.443039031,-0.0198904437,0.884718369]],"clasp":[[[-0.0713108177,-0.1687766003,-0.0708645875,0.9805138636],[-0.2126834503,-0.3053186481,-0.376313471,0.8484895077],[0.0206571518,0.3975694144,-0.1090069105,0.9108399071],[0.0206571518,-0.3975694144,0.1090069105,0.9108399071]],[[-0.0797290122,-0.1754014338,-0.0576507906,0.9795682763],[-0.2520215512,-0.3284649617,-0.3566235326,0.8375055598],[0.0206571518,0.3975694144,-0.1090069105,0.9108399071],[0.0206571518,-0.3975694144,0.1090069105,0.9108399071]],[[-0.1076652545,-0.2079324168,-0.030912305,0.9717081519],[-0.3125206278,-0.3462099046,-0.2936366157,0.8344142239],[0.0206571518,0.3975694144,-0.1090069105,0.9108399071],[0.0206571518,-0.3975694144,0.1090069105,0.9108399071]],[[-0.1519963069,-0.2626721687,0.0064596376,0.9528162087],[-0.3182885432,-0.3142599482,-0.2267360977,0.865172717],[0.0206571518,0.3975694144,-0.1090069105,0.9108399071],[0.0206571518,-0.3975694144,0.1090069105,0.9108399071]],[[-0.1766392039,-0.2942155095,0.0254258105,0.9389298982],[-0.3006010112,-0.2810480714,-0.1942091912,0.8904683058],[0.0206571518,0.3975694144,-0.1090069105,0.9108399071],[0.0206571518,-0.3975694144,0.1090069105,0.9108399071]],[[-0.179046494,-0.2961865204,0.0290802449,0.9377474273],[-0.3666777005,-0.3713049266,-0.2527004296,0.8147530965],[0.0164359875,-0.4085025553,0.102203187,-0.9068682535],[-0.0175565965,-0.4081547026,0.1030953219,0.9069028941]],[[-0.2136197478,-0.3771251672,-0.0038350691,0.9011817263],[-0.4429594794,-0.4621081232,-0.2917553071,0.7107192293],[0.0680211172,-0.4299847677,-0.0376707123,-0.8994815977],[-0.0713832056,-0.4277943537,-0.0349445205,0.9003750937]],[[-0.2682273511,-0.5130911241,-0.0690082867,0.8124219611],[-0.4649016965,-0.4622400416,-0.2567296421,0.7101341053],[-0.0396083706,0.4191266372,0.2574514279,0.8697601975],[-0.0446535118,-0.4155575882,-0.2526299504,0.8726374178]]]};
const keys=['posX','negX'].flatMap(s=>['shoulder','elbow','wrist'].map(j=>'R26H_'+s+'_'+j));
const sides=['posX','negX','both'],clamp=t=>Math.min(1,Math.max(0,t)),ease=t=>{t=clamp(t);return t*t*(3-2*t);};
const unit=q=>q.map(x=>x/Math.hypot(...q));
function mix(a,b,t){if(t===0)return [...a];if(t===1)return unit(b);a=unit(a);b=unit(b);let d=a.reduce((s,x,i)=>s+x*b[i],0);if(d<0){b=b.map(x=>-x);d=-d;}if(d>.999999)return unit(a.map((x,i)=>x+(b[i]-x)*t));const q=Math.acos(clamp(d));return unit(a.map((x,i)=>(x*Math.sin((1-t)*q)+b[i]*Math.sin(t*q))/Math.sin(q)));}
const amountOk=x=>Number.isFinite(x)&&x>=0&&x<=1;
function gate(sha){if(sha!==GESTURE_ASSET_SHA)throw Error('Unverified unified asset');}
export const UNIFIED_SCENES=Object.freeze({
 'reach-front':{label:'整臂前伸',duration:3},'reach-side':{label:'整臂侧伸',duration:3},'reach-high':{label:'整臂高举',duration:3},
 grasp:{label:'前伸抓取（无对象物理）',duration:3},rake:{label:'扒拉候选',duration:3},strike:{label:'拍打候选',duration:3},
 'near-clasp':{label:'双手靠拢（非接触）',duration:3},'belly-laugh':{label:'抱腹＋笑',duration:3},
 'run-happy-blink':{label:'跑步＋开心＋眨眼',duration:2.4,body:'run'},
 'walk-look-talk':{label:'行走＋转头＋说话',duration:3.5,body:'walk'},
 'idle-wave-smile':{label:'Idle＋挥手＋微笑',duration:3},
 'jump-surprise':{label:'跳跃＋惊讶',duration:1.25,body:'jump'},
 'sleepy-yawn':{label:'困倦＋哈欠',duration:3},
 'reach-look':{label:'伸手＋视线跟随',duration:3},'sit-breathe':{label:'近地坐姿＋呼吸（候选）',duration:3,body:'seat'},'sit-contact':{label:'迈步坐下 / 起身（接地候选）',duration:5},'bow-support':{label:'弯身双掌着地（候选）',duration:4},...REGIONAL_SCENES
});
// Independent shoulder/elbow/wrist amplitudes. Unmeasured cross-products are probes only.
export function sampleArmPose({direction,side,shoulder,elbow,wrist,assetSha256}){
 gate(assetSha256);if(!['front','side','raise'].includes(direction)||!sides.includes(side)||![shoulder,elbow,wrist].every(amountOk))throw Error('Invalid arm pose');
 const amounts=[shoulder,elbow,wrist],out={};
 keys.forEach((key,i)=>{if(side==='both'||key.includes(side))out[key]=mix(CONTRACT.idle[key],measured[direction][i],amounts[i%3]);});
 return out;
}
function extension(direction,side,a){return sampleArmPose({direction,side,shoulder:ease(a/.6),elbow:ease((a-.3)/.7),wrist:ease((a-.3)/.7),assetSha256:GESTURE_ASSET_SHA});}
function blend(a,b,t){return Object.fromEntries(Object.keys(a).map(k=>[k,mix(a[k],b[k],t)]));}
const full=Object.fromEntries(keys.map(k=>[k,CONTRACT.idle[k]]));
const mirror=q=>[q[0],-q[1],-q[2],q[3]];
const claspKeys=measured.clasp.map(([s,e,w,nw])=>[s,e,w,mirror(s),mirror(e),nw]);
function nearClasp(a){const at=clamp(a)*(claspKeys.length-1),i=Math.min(claspKeys.length-2,Math.floor(at));return Object.fromEntries(keys.map((k,j)=>[k,mix(claspKeys[i][j],claspKeys[i+1][j],at-i)]));}
function nearBelly(a){const t=ease(a);return Object.fromEntries(keys.map((k,j)=>[k,mix(CONTRACT.idle[k],measured.belly[j],t)]));}
function pulse(p,edge=.35){return clamp(Math.min(p/edge,(1-p)/edge));}
const smile=(v,a)=>{v['extra.posX.corner']=a;v['extra.negX.corner']=a;};
// Near-floor seated candidate. Feet remain at bind ankle targets; no rigid-body contact simulation.
export function sampleSeatPose(solve,geometry,phase,intensity=1,style='natural'){
 if(!geometry||!amountOk(phase)||!amountOk(intensity))throw Error('Invalid seated geometry or phase');
 const a=ease(pulse(phase)*intensity),offset=[0,-.059*a,-.05*a],base=solve('shift',0,style),rotations={...base.rotations};
 const solutions=geometry.legs.map(l=>solveLeg(l,offset,l.ankle)),inv=q=>[-q[0],-q[1],-q[2],q[3]];
 for(let i=0;i<2;i++){const n=i?'negX':'posX',s=solutions[i];rotations[n+'_hip']=s.hipRotation;rotations[n+'_knee']=mulQ(inv(s.hipRotation),s.kneeRotation);rotations[n+'_ankle']=inv(s.kneeRotation);}
 rotations.tail_base=[Math.sin(14*a*Math.PI/360),0,0,Math.cos(14*a*Math.PI/360)];
 return {...base,rotations,solutions,offset,center:geometry.pivot.map((v,i)=>v+offset[i]),targets:geometry.legs.map(l=>[...l.ankle]),support:[true,true],lift:[0,0],footPitch:[0,0],airborne:false,duration:3};
}
export function sampleUnifiedScene({id,phase,intensity=1,side='posX',style='natural',assetSha256},solve,geometry){
 gate(assetSha256);if(!Object.hasOwn(UNIFIED_SCENES,id)||!amountOk(phase)||![.5,.75,1].includes(intensity)||!sides.includes(side)||!['gentle','natural','lively'].includes(style))throw Error('Invalid unified scene');
 const meta=UNIFIED_SCENES[id],p=phase,t=p*meta.duration,I=intensity,a=pulse(p)*I,env=Math.sin(Math.PI*p)**2,sign=side==='negX'?-1:1;
 let rotations={},values={},body;
 if(id==='sit-contact'){const r=sampleSeatedContact({amount:pulse(p,.4),intensity:I,assetSha256});return {...r,body:undefined,duration:meta.duration};}
 if(id==='bow-support'){const r=sampleBowPose({amount:ease(a),assetSha256});return {...r,body:undefined,duration:meta.duration};}
 if(Object.hasOwn(REGIONAL_SCENES,id)){const r=sampleRegional({id,phase:p,intensity:I,side,assetSha256});return {...r,body:undefined,duration:meta.duration};}
 const one=side==='both'?'posX':side;
 if(meta.body){if(typeof solve!=='function')throw Error('Missing body solver');body=meta.body==='seat'?sampleSeatPose(solve,geometry,p,I,style):solve(meta.body,p,style);}
 if(id.startsWith('reach-')&&id!=='reach-look')rotations=extension(id==='reach-high'?'raise':id.slice(6),side,a);
 else if(id==='grasp'){rotations=extension('front',side,a);for(const s of ['posX','negX'])if(side==='both'||side===s)values['extra.'+s+'_paw']=I*Math.sin(Math.PI*clamp((p-.35)/.3))**2;}
 else if(id==='rake'){const amount=(p<.4?p/.4:(1-p)/.6)*I;rotations=extension('front',side,amount);for(const s of ['posX','negX'])if(side==='both'||side===s)values['extra.'+s+'_paw']=p<.4?0:I*Math.sin(Math.PI*(p-.4)/.6);}
 else if(id==='strike'){rotations=p<.35?extension('raise',side,p/.35*I):p<.65?blend(extension('raise',side,I),extension('front',side,I),ease((p-.35)/.3)):extension('front',side,(1-p)/.35*I);}
 else if(id==='near-clasp'){rotations=nearClasp(a);smile(values,.35*ease(a));values['face.jaw']=.2625*ease(a);values['extra.breath']=.175*ease(a);}
 else if(id==='belly-laugh'){rotations=nearBelly(a);values['chest_probe.x']=10*ease(a);smile(values,.4*ease(a));values['face.jaw']=.3*ease(a);values['extra.breath']=.2*ease(a);}
 else if(id==='run-happy-blink'){smile(values,.55*I*env);values['face.jaw']=.22*I*env;const blink=Math.exp(-(((t-.8)/.075)**2))*I*env;values['face.blinkPlus']=blink;values['face.blinkMinus']=blink;values['extra.breath']=.2*I*env;}
 else if(id==='walk-look-talk'){values['head.yaw']=sign*25*I*env;values['face.gazePlusX']=values['face.gazeMinusX']=sign*.5*I*env;values['face.jaw']=.45*I*env*(.5+.5*Math.sin(2*Math.PI*2.3*t));values['extra.lip']=.25*I*env*Math.sin(2*Math.PI*1.7*t);}
 else if(id==='idle-wave-smile'){rotations=sampleGesture({side:one,phase:p,kind:'raised',assetSha256,amplitude:30}).rotations;rotations=blend(Object.fromEntries(Object.keys(rotations).map(k=>[k,full[k]])),rotations,I);smile(values,.5*I*env);values['extra.breath']=.3*I*env;}
 else if(id==='jump-surprise'){rotations=extension('raise','both',a);values['face.jaw']=.65*I*env;values['extra.posX.brow']=values['extra.negX.brow']=.6*I*env;}
 else if(id==='sleepy-yawn'){values['head.pitch']=12*I*env;values['face.blinkPlus']=values['face.blinkMinus']=.65*I*env;values['face.jaw']=.8*I*env;values['extra.breath']=.4*I*env;values['extra.lip']=-.35*I*env;}
 else if(id==='sit-breathe'){values['extra.breath']=.35*I*env;}
 else if(id==='reach-look'){rotations=extension('front',one,a);values['head.yaw']=sign*10*I*env;values['face.gazePlusX']=values['face.gazeMinusX']=sign*.5*I*env;}
 const controls=normalizeControls(values,'integrated'),manual=resolvePose(controls,'integrated',{psd:false});
 const gait=meta.body==='run'?retargetGaitArms(body.rotations,CONTRACT.idle,manual.rotations):{};
 const pose=composeBody({...manual,rotations:{...manual.rotations,...gait,...rotations}},body);
 return {pose,controls,body,duration:meta.duration};
}
