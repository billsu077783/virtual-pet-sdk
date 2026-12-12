import { MeshoptSimplifier } from './vendor/meshopt_simplifier.mjs';
import {auditTopology} from './mesh-topology.mjs';
export const MASTER_HASH='2f3ee044c81967cfa911f8fe0164c290fe6f207db288efb65dc5821781ad794a';
export const TARGETS=[150000,80000,40000,20000];
const MAGIC=0x46546c67,JSON_CHUNK=0x4e4f534a,BIN_CHUNK=0x004e4942,MAX=100*1024*1024;
const align=n=>Math.ceil(n/4)*4;
const require=(condition,message)=>{if(!condition)throw Error(message);};
export async function sha256(buffer){const digest=await crypto.subtle.digest('SHA-256',buffer);return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');}
export function parseGlb(buffer){
 require(buffer instanceof ArrayBuffer&&buffer.byteLength>=28&&buffer.byteLength<=MAX,'GLB 长度不合法');const d=new DataView(buffer);
 require(d.getUint32(0,true)===MAGIC&&d.getUint32(4,true)===2&&d.getUint32(8,true)===buffer.byteLength,'GLB 文件头或长度不匹配');
 const len=d.getUint32(12,true),offset=20+len;
 require(len%4===0&&offset+8<=buffer.byteLength&&d.getUint32(16,true)===JSON_CHUNK,'JSON 块不合法');
 const json=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(new Uint8Array(buffer,20,len)));
 const binLen=d.getUint32(offset,true);
 require(binLen%4===0&&d.getUint32(offset+4,true)===BIN_CHUNK&&offset+8+binLen===buffer.byteLength,'BIN 块不合法');
 require(json.asset?.version==='2.0'&&json.buffers?.length===1&&json.buffers[0].uri===undefined&&json.buffers[0].byteLength<=binLen&&binLen-json.buffers[0].byteLength<=3,'仅支持内嵌 GLB 2.0');
 require(Array.isArray(json.bufferViews)&&Array.isArray(json.accessors)&&!(json.extensionsRequired?.length),'不支持扩展或压缩数据');
 const binary=new Uint8Array(buffer,offset+8,binLen);
 const getView=i=>{const v=json.bufferViews[i];require(v&&v.buffer===0&&Number.isSafeInteger(v.byteLength)&&v.byteLength>=0&&Number.isSafeInteger(v.byteOffset??0)&&(v.byteOffset??0)>=0&&(v.byteOffset??0)+v.byteLength<=json.buffers[0].byteLength,'bufferView 越界');return binary.subarray(v.byteOffset??0,(v.byteOffset??0)+v.byteLength);};
 for(let i=0;i<json.bufferViews.length;i++)getView(i);
 for(const im of json.images??[]){require(im.uri===undefined&&Number.isInteger(im.bufferView)&&['image/png','image/jpeg'].includes(im.mimeType),'只支持内嵌 PNG/JPEG');getView(im.bufferView);}
 return {json,getView};
}
export function packGlb(json,views){
 const padded=views.map(v=>align(v.byteLength));const total=padded.reduce((a,b)=>a+b,0);let at=0;
 json.buffers=[{byteLength:total}];json.bufferViews=json.bufferViews.map((v,i)=>{const next={...v,buffer:0,byteOffset:at,byteLength:views[i].byteLength};at+=padded[i];return next;});
 const raw=new TextEncoder().encode(JSON.stringify(json));const jlen=align(raw.byteLength),length=28+jlen+total;require(length<=MAX,'输出超过限制');
 const b=new ArrayBuffer(length),d=new DataView(b),bytes=new Uint8Array(b);d.setUint32(0,MAGIC,true);d.setUint32(4,2,true);d.setUint32(8,length,true);d.setUint32(12,jlen,true);d.setUint32(16,JSON_CHUNK,true);bytes.fill(32,20,20+jlen);bytes.set(raw,20);const start=20+jlen;d.setUint32(start,total,true);d.setUint32(start+4,BIN_CHUNK,true);at=start+8;for(let i=0;i<views.length;i++){bytes.set(views[i],at);at+=padded[i];}return b;
}
function accessor(parsed,i,type,componentType,components){
 const a=parsed.json.accessors[i],v=parsed.json.bufferViews[a?.bufferView];require(a&&v&&a.type===type&&a.componentType===componentType&&!a.sparse&&!a.normalized&&!v.byteStride&&Number.isSafeInteger(a.count)&&a.count>0,'不支持的 accessor');
 const source=parsed.getView(a.bufferView),offset=a.byteOffset??0,bytes=a.count*components*4;
 require(Number.isSafeInteger(offset)&&offset>=0&&offset%4===0&&offset+bytes<=source.byteLength,'accessor 越界');
 const Type=componentType===5125?Uint32Array:Float32Array;return new Type(source.slice(offset,offset+bytes).buffer);
}
function minmax(a,width){const min=Array(width).fill(Infinity),max=Array(width).fill(-Infinity);for(let i=0;i<a.length;i++){const c=i%width;min[c]=Math.min(min[c],a[i]);max[c]=Math.max(max[c],a[i]);}return {min,max};}
export async function reduceGlb(buffer,target,{verifyMaster=true,errorLimit=0.02}={}){
 require(Number.isSafeInteger(target)&&target>0,'目标面数不合法');
 const sourceHash=await sha256(buffer);if(verifyMaster)require(sourceHash===MASTER_HASH,'SHA-256 不匹配：请选择冻结的 Meshy 原始 GLB');
 const parsed=parseGlb(buffer),j=parsed.json,p=j.meshes?.[0]?.primitives?.[0],attrs=p?.attributes;
 require(j.meshes?.length===1&&j.meshes[0].primitives.length===1&&(p.mode??4)===4&&!p.targets&&!(j.skins?.length)&&!(j.animations?.length)&&attrs&&Object.keys(attrs).sort().join(',')==='NORMAL,POSITION,TEXCOORD_0','仅支持当前静态母版的单三角网格');
 const pos=accessor(parsed,attrs.POSITION,'VEC3',5126,3),normal=accessor(parsed,attrs.NORMAL,'VEC3',5126,3),uv=accessor(parsed,attrs.TEXCOORD_0,'VEC2',5126,2),idx=accessor(parsed,p.indices,'SCALAR',5125,1);
 const count=pos.length/3;require(normal.length===count*3&&uv.length===count*2&&idx.length%3===0&&target*3<idx.length,'网格属性或目标不合法');
 for(const index of idx)require(index<count,'索引越界');for(const a of [pos,normal,uv])for(const x of a)require(Number.isFinite(x),'顶点数据非有限数');
 const packed=new Float32Array(count*5);for(let i=0;i<count;i++){packed.set(normal.subarray(i*3,i*3+3),i*5);packed.set(uv.subarray(i*2,i*2+2),i*5+3);}
 require(MeshoptSimplifier.supported,'当前浏览器不支持 WebAssembly');await MeshoptSimplifier.ready;
 // Attribute-aware simplification, not retopology; do not use sloppy or force an error-limit breach.
 const [simplified,error]=MeshoptSimplifier.simplifyWithAttributes(idx,pos,3,packed,5,[0.5,0.5,0.5,2,2],null,target*3,errorLimit);
 require(simplified.length>0&&simplified.length%3===0&&simplified.length<=idx.length&&Number.isFinite(error),'减面输出不合法');
 const remap=new Int32Array(count).fill(-1);let used=0;const newIndex=new Uint32Array(simplified.length);
 for(let i=0;i<simplified.length;i++){const old=simplified[i];require(old<count,'输出索引越界');if(remap[old]===-1)remap[old]=used++;newIndex[i]=remap[old];}
 const np=new Float32Array(used*3),nn=new Float32Array(used*3),nu=new Float32Array(used*2);
 for(let old=0;old<count;old++){const ni=remap[old];if(ni<0)continue;np.set(pos.subarray(old*3,old*3+3),ni*3);nn.set(normal.subarray(old*3,old*3+3),ni*3);nu.set(uv.subarray(old*2,old*2+2),ni*2);}
 const out=structuredClone(j);const views=j.bufferViews.map((_,i)=>parsed.getView(i));const seen=new Set();
 for(const [ai,data,width] of [[attrs.POSITION,np,3],[attrs.NORMAL,nn,3],[attrs.TEXCOORD_0,nu,2],[p.indices,newIndex,1]]){
  const a=out.accessors[ai];require(!seen.has(a.bufferView)&&!j.images?.some(im=>im.bufferView===a.bufferView),'不支持共享属性 bufferView');seen.add(a.bufferView);
  views[a.bufferView]=new Uint8Array(data.buffer);a.byteOffset=0;a.count=data.length/width;delete a.min;delete a.max;
  if(ai===attrs.POSITION)Object.assign(a,minmax(data,width));
 }
 out.asset={...out.asset,generator:'Virtual Pet M1-02 / meshoptimizer 1.3'};out.extras={...out.extras,meshQualityProbe:{sourceHash,target,actualTriangles:newIndex.length/3,errorLimit,reportedError:error,tool:'meshoptimizer 1.3',normalWeight:0.5,uvWeight:2}};
 const output=packGlb(out,views),check=parseGlb(output);
 // Exact compressed texture bytes are kept. The mip/normal bake is deliberately deferred.
 for(const im of j.images??[]){const a=parsed.getView(im.bufferView),b=check.getView(im.bufferView);require(a.length===b.length&&a.every((v,i)=>v===b[i]),'贴图字节变化');}
 const topology=auditTopology(np,newIndex,nn,nu);
 return {buffer:output,report:{topology,sourceHash,outputHash:await sha256(output),target,triangles:newIndex.length/3,vertices:used,bytes:output.byteLength,error,errorLimit,targetReached:newIndex.length/3<=target,textureBytesPreserved:true,tool:'meshoptimizer 1.3',status:'visual_probe_only'}};
}
