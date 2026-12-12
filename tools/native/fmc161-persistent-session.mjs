// Native-session qualification only; synthetic provider reused from previous parity fixture.
// Layout is sent once. A frame is a contiguous float32 array: clock, matrices, morph weights.
import {createDiagnosticRuntime} from './fmc161-kernel-scenario.mjs';
import {encodeNativePose} from '../../packages/pet-core/src/fmc/fmc161-native-pose.mjs';
export function createDiagnosticSession(){
 const {nodes,counts,rt,timeline,setContact}=createDiagnosticRuntime();
 const morphs=Object.entries(counts).map(([name,count])=>({name,count}));
 const layout={version:1,nodes:nodes.slice(),morphs};
 const width=1+16*nodes.length+morphs.reduce((a,m)=>a+m.count,0);
 const layoutJSON=JSON.stringify(layout);
 timeline.play('FMC119_Idle_D',{ownership:{},contact:false},0);
 function command(op,value=0){
  switch(op){
   case 1:return rt.setEmotion('clingy');
   case 109:return Number.isFinite(value)&&value>=0&&value<=1&&rt.setEmotion('clingy',value);
   case 2:return rt.requestTailImpulse(value);
   case 3:timeline.play('R2 walk',{ownership:{},contact:false,transition:.4},rt.getClock().time);return true;
   case 4:if(value!==0&&value!==1)throw RangeError('invalid contact flag');setContact(value===1);return true;
   case 5:rt.pause();return true;
   case 6:rt.resume();return true;
   case 7:rt.reset();timeline.reset();setContact(false);return true;
   default:throw RangeError('unknown diagnostic command');
  }
 }
 function step(dt){
  const r=rt.advance(dt),p=encodeNativePose(r.pose,nodes,counts),out=new Float32Array(width);
  out[0]=r.time;let offset=1;
  for(const t of p.transforms){out.set(t.matrix,offset);offset+=16;}
  for(const m of p.morphs){out.set(m.weights,offset);offset+=m.weights.length;}
  if(offset!==width||out.some(x=>!Number.isFinite(x)))throw Error('invalid frame');
  return out;
 }
 return Object.freeze({width,layoutJSON,command,step});
}
export function runPersistentReference(){
 const a=createDiagnosticSession(),b=createDiagnosticSession(),frames=[];
 const cmd=(op,v=0)=>{if(!a.command(op,v))throw Error('command rejected');};
 const frame=dt=>frames.push(Array.from(a.step(dt)));
 cmd(1);frame(.25);cmd(2,.8);frame(.24);cmd(3);frame(.2);frame(.3);
 cmd(4,1);frame(.1);cmd(5);frame(1);cmd(6);cmd(4,0);frame(.2);cmd(7);frame(0);
 return {layout:JSON.parse(a.layoutJSON),frames,isolated:Array.from(b.step(0))};
}
