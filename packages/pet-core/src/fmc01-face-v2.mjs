// Exact-asset diagnostic only. Source body baseline remains unchanged.
import {CONTRACT,INTEGRATED_BODY_KEYS} from './fmc01-contract.mjs';
import {sampleExpression,composeExpression,mixFaceControls,VISEMES} from './fmc01-expression.mjs';
export const FACE_V2_ASSET=Object.freeze({...CONTRACT.asset,bytes:187934628,sha256:'98e4a2a9f58e59f210f05bce5b4f1703ea68f100640a853d8c9959d01c51fc9b'});
export const FACE_V2_BODY_KEYS=Object.freeze(['FMC2_cheek_posX','FMC2_cheek_negX','FMC2_mouthLine','FMC2_mouthFrown','FMC2_mouthRound','FMC2_brow_angry_posX','FMC2_brow_sad_posX','FMC2_brow_angry_negX','FMC2_brow_sad_negX']);
export const FACE_V2_LID_KEY='FMC2_moonEye';
export function isFaceV2Asset(bytes,sha){return bytes===FACE_V2_ASSET.bytes&&sha===FACE_V2_ASSET.sha256;}
const modes=['auto','neutral','line','frown','round','wide'],clip=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),ease=t=>{t=clip(t);return t*t*(3-2*t);};
const keys=[...FACE_V2_BODY_KEYS,'moonPlus','moonMinus','jawDegrees'];
const zero=()=>Object.fromEntries(keys.map(k=>[k,0]));
function normalizeGeometry(g){
 if(Object.keys(g).some(k=>!keys.includes(k)))throw Error('Unknown geometry channel');
 const out=zero();
 for(const k of keys){const v=g[k]??0;if(!Number.isFinite(v)||v<0||v>(k==='jawDegrees'?32:1))throw Error('Invalid geometry '+k);out[k]=v;}
 const groups=[['FMC2_mouthLine','FMC2_mouthFrown','FMC2_mouthRound'],...['posX','negX'].map(s=>['FMC2_brow_angry_'+s,'FMC2_brow_sad_'+s])];
 for(const a of groups){const sum=a.reduce((s,k)=>s+out[k],0);if(sum>1)for(const k of a)out[k]/=sum;}
 return out;
}
export function sampleFaceV2(config){
 const {id,time=0,intensity=1,side='posX',speech=0,viseme='neutral',blink=0,mouth='auto',jawDegrees}=config;
 if(!modes.includes(mouth)||jawDegrees!==undefined&&(!Number.isFinite(jawDegrees)||jawDegrees<0||jawDegrees>32))throw Error('Invalid mouth geometry');
 const c=sampleExpression(config),g=zero(),s=id==='sleep'?0:speech,I=intensity;
 // Derive the expression-only jaw before arbitration; sampleExpression already blends speech.
 const emotionJaw=s?sampleExpression({...config,speech:0})['face.jaw']:c['face.jaw'];
 const face=(kind,a=1)=>{for(const p of ['posX','negX'])g['FMC2_brow_'+kind+'_'+p]=a*I;};
 const puff=a=>{for(const p of ['posX','negX'])g['FMC2_cheek_'+p]=a*I;};
 const mouthSet=(kind,a=1)=>{g.FMC2_mouthLine=g.FMC2_mouthFrown=g.FMC2_mouthRound=0;if(['line','frown','round'].includes(kind))g['FMC2_mouth'+kind[0].toUpperCase()+kind.slice(1)]=a;};
 g.jawDegrees=22*emotionJaw;
 if(id==='squint-laugh'){g.moonPlus=g.moonMinus=I*(1-blink);g.jawDegrees=(16+3*Math.sin(2*Math.PI*3.2*time))*I;}
 if(id==='laugh'||id==='excited')g.jawDegrees=clip((20+6*Math.sin(2*Math.PI*3.2*time))*I,0,32);
 if(id==='puff'){puff(1);mouthSet('line',I);g.jawDegrees=0;}
 if(id==='angry'){puff(1);face('angry');mouthSet('frown',I);g.jawDegrees=0;}
 if(id==='rage'){puff(.6);face('angry');mouthSet('frown',.5*I);g.jawDegrees=(21+4*Math.sin(2*Math.PI*4*time))*I;}
 if(['sad','wronged','cry','disappointed','worry'].includes(id)){face('sad',id==='worry'?.65:1);mouthSet('frown',(id==='wronged'?.6:.9)*I);}
 if(id==='wronged'){puff(.6);g.jawDegrees=0;}
 if(id==='sad')g.jawDegrees=0;
 if(id==='thinking'||id==='focused'||id==='skeptical'){mouthSet('line',I);g['FMC2_brow_angry_'+side]=.6*I;g.jawDegrees=0;}
 if(id==='confused'){mouthSet('round',.5*I);g['FMC2_brow_sad_'+side]=.8*I;g['FMC2_brow_angry_'+(side==='posX'?'negX':'posX')]=.55*I;g.jawDegrees=8*I;}
 if(['surprised','yawn','fear'].includes(id)){mouthSet('round',I);g.jawDegrees=Math.min(25,29*emotionJaw);}
 if(id==='coy'){puff(.55);mouthSet('round',.4*I);}
 if(id==='dislike')mouthSet('frown',.7*I);
 // Speech overrides the expression mouth, never reopens sleeping eyes or mouth.
 for(const k of ['FMC2_mouthLine','FMC2_mouthFrown','FMC2_mouthRound'])g[k]*=1-s;
 if(['O','U'].includes(viseme))g.FMC2_mouthRound+=s;
 if(viseme==='M')g.FMC2_mouthLine+=s;
 g.jawDegrees=g.jawDegrees*(1-s)+25*VISEMES[viseme][0]*s;
 if(mouth!=='auto')mouthSet(mouth,I);
 if(mouth==='line'||mouth==='frown'||mouth==='neutral')g.jawDegrees=0;
 if(mouth==='round'&&jawDegrees===undefined)g.jawDegrees=25*I;
 if(mouth==='wide'&&jawDegrees===undefined)g.jawDegrees=32*I;
 if(jawDegrees!==undefined)g.jawDegrees=jawDegrees;
 // Sleep owns the closed oral pose even when manual diagnostic mouth settings linger.
 // Use a non-sleep expression to probe explicit mouth/jaw overrides.
 if(id==='sleep'){mouthSet('neutral');g.jawDegrees=0;}
 const geo=normalizeGeometry(g);
 // New cheek, brow, and mouth targets replace rather than double the old deformation.
 for(const p of ['posX','negX']){
  c['extra.'+p+'.cheekPuff']*=1-geo['FMC2_cheek_'+p];
  c['extra.'+p+'.brow']*=1-clip(geo['FMC2_brow_angry_'+p]+geo['FMC2_brow_sad_'+p]);
  c['extra.'+p+'.corner']*=1-clip(geo.FMC2_mouthLine+geo.FMC2_mouthFrown+geo.FMC2_mouthRound);
 }
 c['extra.lip']*=1-clip(geo.FMC2_mouthLine+geo.FMC2_mouthFrown+geo.FMC2_mouthRound);
 c['face.jaw']=clip(geo.jawDegrees/10);
 // Smoothly inhibit tongue articulation around closed jaw instead of a discontinuous cutoff.
 // This is a control envelope, not measured oral collision clearance.
 const tongueGate=ease((geo.jawDegrees-2)/4);
 for(const k of ['face.tongue','extra.tongue_lateral','extra.tongue_vertical'])c[k]*=tongueGate;
 return {controls:c,geometry:geo};
}
function qmix(a,b,t){let d=a.reduce((s,x,i)=>s+x*b[i],0);if(d<0){b=b.map(x=>-x);d=-d;}d=Math.min(1,d);let q;if(d>.999999)q=a.map((x,i)=>x*(1-t)+b[i]*t);else{const h=Math.acos(d);q=a.map((x,i)=>(x*Math.sin((1-t)*h)+b[i]*Math.sin(t*h))/Math.sin(h));}const n=Math.hypot(...q);return q.map(x=>x/n);}
export function composeFaceV2(base,controls,geometry,weight=1){
 if(!Number.isFinite(weight)||weight<0||weight>1)throw Error('Invalid V2 blend');
 const g=normalizeGeometry(geometry),p=composeExpression(base,controls,weight);
 const morphs={...p.morphs,dragon_mesh:[...p.morphs.dragon_mesh,...FACE_V2_BODY_KEYS.map(k=>g[k]*weight)]};
 for(const [n,k] of [['lid_overlay_+1','moonPlus'],['lid_overlay_-1','moonMinus']]){
  const a=g[k]*weight;
  morphs[n]=[...p.morphs[n].map(v=>v*(1-a)),a];
 }
 const r=g.jawDegrees*Math.PI/360;
 const rotations={...p.rotations,jaw_probe:weight?qmix(base.rotations.jaw_probe,[Math.sin(r),0,0,Math.cos(r)],weight):base.rotations.jaw_probe};
 return {...p,rotations,morphs};
}
function blendGeometry(a,b,t){return Object.fromEntries(keys.map(k=>[k,(a[k]??0)*(1-t)+(b[k]??0)*t]));}
export function createFaceV2Player(){
 let cfg=null,time=0,elapsed=0,from={controls:{},geometry:zero()},fromWeight=0,targetWeight=0,active=false,paused=false;
 const frame=()=>{if(!active)return {controls:{},geometry:zero(),weight:0};const u=ease(elapsed/.25),target=cfg?sampleFaceV2({...cfg,time}):from;return {controls:mixFaceControls(from.controls,target.controls,u),geometry:blendGeometry(from.geometry,target.geometry,u),weight:fromWeight+(targetWeight-fromWeight)*u};};
 function set(next){sampleFaceV2({...next,time:0});const f=frame();from={controls:f.controls,geometry:f.geometry};fromWeight=f.weight;targetWeight=1;cfg={...next};time=elapsed=0;active=true;paused=false;}
 function stop(){if(!active)return;const f=frame();from={controls:f.controls,geometry:f.geometry};fromWeight=f.weight;targetWeight=0;elapsed=0;cfg=null;paused=false;}
 function clear(){cfg=null;time=elapsed=fromWeight=targetWeight=0;from={controls:{},geometry:zero()};active=paused=false;}
 function advance(dt){if(!Number.isFinite(dt)||dt<0)throw Error('Invalid V2 dt');if(!active||paused)return;time+=dt;elapsed=Math.min(.25,elapsed+dt);if(elapsed===.25&&targetWeight===0)clear();}
 return {set,stop,clear,advance,frame,pause:()=>{paused=true;},resume:()=>{paused=false;},state:()=>({active,paused,time,config:cfg?{...cfg}:null})};
}
