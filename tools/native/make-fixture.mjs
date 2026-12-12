import {mkdir,writeFile} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
export function createFixture(){
 const binary=[],views=[],accessors=[];
 function add(values,type,count,componentType=5126,extra={}){
  while(binary.length%4)binary.push(0);
  const start=binary.length,step=componentType===5123?2:4;
  const buffer=new ArrayBuffer(step*values.length),dv=new DataView(buffer);
  values.forEach((v,i)=>componentType===5123?dv.setUint16(i*2,v,true):dv.setFloat32(i*4,v,true));
  for(const b of new Uint8Array(buffer))binary.push(b);
  const view=views.length;views.push({buffer:0,byteOffset:start,byteLength:buffer.byteLength});
  const index=accessors.length;accessors.push({bufferView:view,componentType,count,type,...extra});return index;
 }
 const p=add([-.6,-.5,0,.6,-.5,0,0,.6,0],"VEC3",3,5126,{min:[-.6,-.5,0],max:[.6,.6,0]});
 const normals=add([0,0,1,0,0,1,0,0,1],"VEC3",3);
 const joints=add(Array(12).fill(0),"VEC4",3,5123);
 const weights=add([1,0,0,0,1,0,0,0,1,0,0,0],"VEC4",3);
 const morph=add([0,0,0,0,0,0,0,.35,0],"VEC3",3,5126,{min:[0,0,0],max:[0,.35,0]});
 const indices=add([0,1,2],"SCALAR",3,5123);
 const ibm=add([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],"MAT4",1);
 const times=add([0,.5,1],"SCALAR",3,5126,{min:[0],max:[1]});
 const move=add([0,0,0,.18,0,0,0,0,0],"VEC3",3);
 const mw=add([0,1,0],"SCALAR",3);
 while(binary.length%4)binary.push(0);
 const json={asset:{version:"2.0",generator:"Virtual Pet native synthetic qualification"},scene:0,scenes:[{nodes:[0,1]}],nodes:[{name:"ProbeMesh",mesh:0,skin:0},{name:"ProbeJoint"}],skins:[{joints:[1],inverseBindMatrices:ibm,skeleton:1}],meshes:[{weights:[0],extras:{targetNames:["ProbeMorph"]},primitives:[{attributes:{POSITION:p,NORMAL:normals,JOINTS_0:joints,WEIGHTS_0:weights},indices,material:0,targets:[{POSITION:morph}]}]}],materials:[{doubleSided:true,pbrMetallicRoughness:{baseColorFactor:[.1,.8,.4,1],metallicFactor:0,roughnessFactor:.7}}],animations:[{name:"NativeProbe",samplers:[{input:times,output:move,interpolation:"LINEAR"},{input:times,output:mw,interpolation:"LINEAR"}],channels:[{sampler:0,target:{node:1,path:"translation"}},{sampler:1,target:{node:0,path:"weights"}}]}],buffers:[{byteLength:binary.length}],bufferViews:views,accessors};
 const text=JSON.stringify(json),raw=Array.from(text,c=>c.charCodeAt(0));
 while(raw.length%4)raw.push(32);
 const out=new Uint8Array(28+raw.length+binary.length),d=new DataView(out.buffer);
 [0x46546c67,2,out.length,raw.length,0x4e4f534a].forEach((v,i)=>d.setUint32(i*4,v,true));
 out.set(raw,20);d.setUint32(20+raw.length,binary.length,true);d.setUint32(24+raw.length,0x004e4942,true);out.set(binary,28+raw.length);
 return out;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const target=process.argv[2];if(!target)throw Error('output path required');await mkdir(dirname(target),{recursive:true});await writeFile(target,createFixture());
}
