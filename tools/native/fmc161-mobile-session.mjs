// Synthetic-only projection of actual shared Runtime output onto the native skin/morph fixture.
import {createDiagnosticSession} from './fmc161-persistent-session.mjs';
export function createMobileProbeSession(){
 const inner=createDiagnosticSession(),layout=JSON.parse(inner.layoutJSON);
 const at=name=>{const i=layout.nodes.indexOf(name);if(i<0)throw Error('missing node '+name);return 1+16*i;};
 const tail=at('tail_tip'),root=at('FMC67_DiagnosticRoot');
 let breath=1+16*layout.nodes.length,found=false;
 for(const m of layout.morphs){if(m.name==='dragon_mesh'){if(m.count!==49)throw Error('body morph mismatch');breath+=25;found=true;break;}breath+=m.count;}
 if(!found)throw Error('missing body morph');
 const layoutJSON=JSON.stringify({version:1,nodes:['ProbeJoint'],morphs:[{name:'ProbeMesh',count:1}]});
 return Object.freeze({width:18,layoutJSON,command(op,value=0){
  // Internal probes keep legacy op 1; unsupported public commands must not poison VM.
  if(![1,2,3,5,6,7,109].includes(op)||!Number.isFinite(value)||op===2&&Math.abs(value)>1)return false;
  return inner.command(op,value);
 },step(dt){
  const frame=inner.step(dt),out=new Float32Array(18);
  out[0]=frame[0];out.set(frame.subarray(tail,tail+16),1);
  // One synthetic joint displays both root lateral movement and tail rotation.
  out[13]=frame[root+12]*.18;
  // One synthetic morph displays the real breathing control channel.
  out[17]=frame[breath];
  return out;
 }});
}
