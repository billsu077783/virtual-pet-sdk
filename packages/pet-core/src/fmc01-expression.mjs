// Diagnostic expression library. These are semantic recipes, not approved safe ranges.
// All channels are existing RigContract controls; no private model bytes.
import {CONTRACT,INTEGRATED_BODY_KEYS,normalizeControls,resolvePose} from './fmc01-contract.mjs';
const rows=[["neutral","中立","基础",[0,0,0,0,0,0,0,0,0,0,0],"steady"],["happy","开心","正向",[0.35,0.65,0.1,0.12,0.25,0.45,0,0.3,0,0,0.1],"breathe"],["smile","微笑","正向",[0.12,0.48,0.08,0,0.18,0.35,0,0.1,0,0,0],"steady"],["laugh","笑","正向",[0.24,0.85,0.26,0.65,0.35,0.75,0,0.3,0,0,0],"laugh"],["squint-laugh","眯眼笑","正向",[0.2,0.8,0.85,0.42,0.3,0.8,0,0.25,0,0,0],"laugh"],["excited","兴奋","正向",[0.8,0.85,0.02,0.58,0.35,0.6,0,0.65,0.1,0,0.2],"excite"],["proud","得意","正向",[0.35,0.6,0.35,0.04,0.15,0.35,0,0.25,0,0.2,0.2],"asym"],["enjoy","享受","正向",[0.12,0.48,0.92,0.06,-0.12,0.4,0,0.1,0,0,0],"breathe"],["relaxed","放松","正向",[0,0.22,0.35,0.02,0,0.15,0,0,0,0,0],"breathe"],["relieved","如释重负","正向",[0.16,0.36,0.72,0.24,-0.2,0.2,0,-0.1,0,0,0],"sigh"],["sad","难过","负向",[0.4,-0.65,0.48,0.12,-0.1,0,0,-0.55,0,0,-0.55],"breathe"],["wronged","委屈","负向",[0.65,-0.72,0.24,0.08,-0.3,0,0.2,-0.5,0,0,-0.2],"quiver"],["cry","哭泣（无泪滴）","负向",[0.65,-0.85,0.82,0.55,-0.25,0,0,-0.6,0.15,0,-0.35],"cry"],["dislike","嫌弃","负向",[-0.22,-0.38,0.58,0.07,-0.2,0,0.15,-0.1,0.55,0.65,0.15],"asym"],["angry","生气","负向",[-0.75,-0.55,0.3,0.18,-0.1,0,0.2,-0.25,0.48,0,0],"steady"],["rage","暴躁","负向",[-0.92,-0.65,0.2,0.72,0.15,0,0.35,-0.45,0.85,0,0],"rage"],["annoyed","烦躁","负向",[-0.48,-0.33,0.53,0.08,0,0,0.12,-0.15,0.25,0.3,0],"quiver"],["fear","害怕","负向",[0.8,-0.3,0.03,0.48,-0.45,0,0,-0.65,0.12,0,0.15],"quiver"],["worry","担忧","负向",[0.5,-0.35,0.25,0.12,-0.25,0,0,-0.3,0,0.2,-0.15],"breathe"],["disappointed","失望","负向",[0.14,-0.45,0.65,0.06,-0.12,0,0,-0.45,0,0,-0.45],"sigh"],["embarrassed","尴尬","社交",[0.35,0.1,0.3,0.08,-0.15,0.1,0,-0.3,0,0.6,-0.35],"asym"],["coy","撒娇","社交",[0.48,0.4,0.4,0.18,-0.4,0.32,0.55,-0.2,0.05,0.15,0.2],"pout"],["shy","害羞","社交",[0.25,0.35,0.56,0.04,-0.15,0.38,0.1,-0.32,0,0.65,-0.55],"breathe"],["affection","亲昵","社交",[0.1,0.48,0.65,0.08,-0.22,0.45,0,0.16,0,0,0.1],"breathe"],["playful","调皮","社交",[0.22,0.62,0.18,0.4,0.1,0.38,0,0.25,0.05,0.25,0.1],"tongue"],["wink","眨单眼","社交",[0.15,0.55,0.04,0.08,0.12,0.4,0,0.15,0,0,0],"wink"],["thinking","思考","认知",[-0.24,0.02,0.38,0.02,-0.12,0,0.12,0.04,0,0.55,0.65],"asym"],["confused","疑惑","认知",[0.52,-0.1,0.16,0.16,-0.3,0,0,0.02,0,0.45,0.2],"asym"],["curious","好奇","认知",[0.68,0.25,0.04,0.12,-0.18,0.12,0,0.4,0,0.25,0.35],"look"],["surprised","惊讶","认知",[0.9,0.05,0.01,0.75,-0.65,0,0,0.55,0.1,0,0.1],"steady"],["focused","专注","认知",[-0.42,0,0.24,0.03,0.08,0,0,0.12,0,0,0.03],"steady"],["skeptical","怀疑","认知",[-0.28,-0.18,0.42,0.04,0,0,0,-0.05,0,0.45,0],"asym"],["dizzy","晕头转向","认知",[0.5,-0.12,0.3,0.26,-0.35,0,0,-0.15,0,0,0],"dizzy"],["sleepy","困乏","生理",[0.05,-0.08,0.78,0.08,-0.12,0,0,-0.4,0,0,-0.5],"drowsy"],["sleep","睡眠","生理",[0,0.12,1,0,0,0.1,0,-0.45,0,0,0],"steady"],["yawn","哈欠","生理",[0.2,-0.05,0.75,0.88,-0.6,0,0,-0.3,0,0,0],"yawn"],["sniff","嗅闻","生理",[0.1,0,0.16,0.03,0,0,0,0.22,0.42,0,0.1],"sniff"],["sneeze","喷嚏","生理",[-0.22,-0.2,0.7,0.6,-0.3,0,0,-0.2,0.75,0,0],"sneeze"],["puff","鼓腮","生理",[0.05,-0.18,0.15,0,-0.55,0,0.8,0,0,0,0],"steady"],["lick","舔嘴（舌部候选）","生理",[0.05,0.15,0.2,0.55,-0.1,0.12,0,0,0,0,0],"tongue"]];
export const EXPRESSIONS=Object.freeze(Object.fromEntries(rows.map(([id,label,group])=>[id,Object.freeze({label,group})])));
const defs=Object.fromEntries(rows.map(r=>[r[0],r]));
const clamp=x=>Math.max(0,Math.min(1,x)),ease=x=>{x=clamp(x);return x*x*(3-2*x);};
const check=x=>Number.isFinite(x)&&x>=0&&x<=1;
export const FACE_CONTROLS=Object.freeze(CONTRACT.controls.filter(c=>c.id.startsWith('face.')||/^extra\.(posX|negX)\./.test(c.id)||['extra.lip','extra.tongue_vertical','extra.tongue_lateral'].includes(c.id)).map(c=>c.id));
export const FACE_BONES=Object.freeze(['jaw_probe','posX_eye_probe','negX_eye_probe','posX_ear','negX_ear','posX_mane','negX_mane','rear_mane']);
const morphIndices=INTEGRATED_BODY_KEYS.map((n,i)=>[n,i]).filter(([n])=>!n.startsWith('FMC01_corrective_')&&!n.includes('_paw_')&&n!=='FMC_breath').map(([,i])=>i);
export const VISEMES=Object.freeze({neutral:[0,0],M:[0,0],A:[.65,.05],IE:[.26,.65],O:[.48,-.65],U:[.24,-.82]});
export function sampleExpression({id,intensity=1,time=0,side='posX',blink=0,viseme='neutral',speech=0}){
 if(!Object.hasOwn(defs,id)||!check(intensity)||!Number.isFinite(time)||time<0||!['posX','negX'].includes(side)||!check(blink)||!Object.hasOwn(VISEMES,viseme)||!check(speech))throw Error('Invalid expression input');
 const [, , ,r,d]=defs[id];let [b,c,l,j,m,k,p,e,n,x,y]=r;
 const wave=(f)=>.5+.5*Math.sin(2*Math.PI*f*time),s=Math.sin(2*Math.PI*time),sign=side==='negX'?-1:1;
 let asym=0,blinkAsym=0,tongue=0,lat=0,nose=n,nostril=0;
 if(d==='laugh'){j*=.62+.38*wave(3.2);l=clamp(l+.10*wave(3.2));}
 if(d==='excite')j*=.65+.35*wave(2.1);
 if(d==='asym')asym=.33;
 if(d==='sigh'){j*=wave(.5);l=clamp(l+.1*wave(.5));}
 if(d==='quiver'||d==='cry'){j*=.65+.35*wave(3.8);c-=.08*wave(3.8);}
 if(d==='rage'){j*=.7+.3*wave(4);nose=clamp(n+.1*wave(4));}
 if(d==='pout'){p*=.7+.3*wave(1.2);c*=.85+.15*wave(1.2);}
 if(d==='wink')blinkAsym=.94*wave(.7);
 if(d==='look'){x=.5*Math.sin(1.5*time);y=.25+.15*Math.cos(1.5*time);}
 if(d==='dizzy'){x=.72*Math.sin(2*Math.PI*.85*time);y=.65*Math.cos(2*Math.PI*.85*time);l=clamp(l+.12*wave(1.7));}
 if(d==='drowsy')l=clamp(l+.16*wave(.35));
 if(d==='yawn'){j*=.35+.65*wave(.45);l=clamp(l+.2*wave(.45));}
 if(d==='sniff'){nose*=.45+.55*wave(3);nostril=.42*wave(3);}
 if(d==='sneeze'){j*=wave(1.2);nose*=wave(1.2);l=clamp(l+.25*wave(1.2));}
 if(d==='tongue'){tongue=.55*wave(.8);lat=.45*s;}
 const v={};
 for(const [name,z] of [['posX',1],['negX',-1]]){
  const suffix=z===1?'Plus':'Minus',active=z===sign;
  v['extra.'+name+'.brow']=(b+(active?asym:-asym*.35))*intensity;
  v['extra.'+name+'.corner']=(c+(active?asym*.45:0))*intensity;
  v['extra.'+name+'.cheekLift']=k*intensity;v['extra.'+name+'.cheekPuff']=p*intensity;
  // Overlay blink closes remaining aperture; it cannot reopen a closed eye.
  const lid=clamp((l+(active?blinkAsym:0))*intensity);
  v['face.blink'+suffix]=lid+(1-lid)*blink;
  v['face.gaze'+suffix+'X']=x*sign*intensity;v['face.gaze'+suffix+'Y']=y*intensity;
  v['face.ear'+suffix]=e*intensity;
 }
 v['face.noseScrunch']=nose*intensity;v['face.nostrilPlus']=v['face.nostrilMinus']=nostril*intensity;
 const mouth=VISEMES[viseme],speechWeight=id==='sleep'?0:speech;
 v['face.jaw']=j*intensity*(1-speechWeight)+mouth[0]*speechWeight;
 v['extra.lip']=m*intensity*(1-speechWeight)+mouth[1]*speechWeight;
 // Closed jaw and active speech inhibit tongue articulation.
 const tongueGain=clamp((v['face.jaw']-.15)/.35)*(1-speechWeight);
 v['face.tongue']=tongue*intensity*tongueGain;v['extra.tongue_lateral']=lat*intensity*tongueGain;v['extra.tongue_vertical']=0;
 v['face.mane']=0;
 return normalizeControls(v,'integrated');
}
export function mixFaceControls(a,b,t){if(!check(t))throw Error('Invalid face blend');return Object.fromEntries(FACE_CONTROLS.map(k=>[k,(a[k]??0)*(1-t)+(b[k]??0)*t]));}
function quatBlend(a,b,t){let d=a.reduce((s,x,i)=>s+x*b[i],0);if(d<0){b=b.map(x=>-x);d=-d;}d=Math.min(1,d);let q;if(d>.999999)q=a.map((x,i)=>x*(1-t)+b[i]*t);else{const h=Math.acos(d);q=a.map((x,i)=>(x*Math.sin((1-t)*h)+b[i]*Math.sin(t*h))/Math.sin(h));}const n=Math.hypot(...q);return q.map(x=>x/n);}
export function composeExpression(base,controls,weight=1){
 if(!check(weight))throw Error('Invalid face weight');if(weight===0)return base;
 if(Object.keys(controls).some(k=>!FACE_CONTROLS.includes(k)))throw Error('Non-face control');
 const p=resolvePose(controls,'integrated',{psd:false}),rotations={...base.rotations},morphs={...base.morphs,dragon_mesh:[...base.morphs.dragon_mesh]};
 for(const k of FACE_BONES)rotations[k]=quatBlend(base.rotations[k],p.rotations[k],weight);
 for(const i of morphIndices)morphs.dragon_mesh[i]=base.morphs.dragon_mesh[i]*(1-weight)+p.morphs.dragon_mesh[i]*weight;
 for(const n of ['lid_overlay_+1','lid_overlay_-1','tongue'])morphs[n]=base.morphs[n].map((v,i)=>v*(1-weight)+p.morphs[n][i]*weight);
 return {...base,rotations,morphs,tongue:base.tongue.map((v,i)=>v*(1-weight)+p.tongue[i]*weight)};
}
// Independent face clock. Retarget from currently evaluated controls and fade in/out;
// body, head, tail, root, paw and breath are not owned.
export function createExpressionPlayer(){
 let cfg=null,time=0,elapsed=0,from={},fromWeight=0,targetWeight=0,active=false,paused=false;
 const duration=.25;
 function frame(){if(!active)return {controls:{},weight:0};const u=ease(elapsed/duration),target=cfg?sampleExpression({...cfg,time}):from;return {controls:mixFaceControls(from,target,u),weight:fromWeight+(targetWeight-fromWeight)*u};}
 function set(next){sampleExpression({...next,time:0});const f=frame();from=f.controls;fromWeight=f.weight;targetWeight=1;cfg={...next};time=0;elapsed=0;active=true;paused=false;}
 function stop(){if(!active)return;const f=frame();from=f.controls;fromWeight=f.weight;targetWeight=0;elapsed=0;cfg=null;paused=false;}
 function advance(dt){if(!Number.isFinite(dt)||dt<0)throw Error('Invalid face dt');if(!active||paused)return;time+=dt;elapsed=Math.min(duration,elapsed+dt);if(elapsed===duration&&targetWeight===0)clear();}
 function clear(){cfg=null;time=0;elapsed=0;from={};fromWeight=targetWeight=0;active=false;paused=false;}
 return {set,stop,advance,clear,frame,pause:()=>{paused=true;},resume:()=>{paused=false;},state:()=>({active,paused,time,config:cfg?{...cfg}:null})};
}
