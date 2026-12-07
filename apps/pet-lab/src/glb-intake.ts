// Only local, self-contained GLB 2.0. Not a full Khronos validator.
export function inspectGlb(buffer:ArrayBuffer){
 if(buffer.byteLength<20||buffer.byteLength>100*1024*1024)throw Error('GLB 大小不合法（上限 100 MiB）');
 const d=new DataView(buffer);
 if(d.getUint32(0,true)!==0x46546c67||d.getUint32(4,true)!==2||d.getUint32(8,true)!==buffer.byteLength)throw Error('需要有效 GLB 2.0');
 const size=d.getUint32(12,true);
 if(d.getUint32(16,true)!==0x4e4f534a||size%4!==0||size>buffer.byteLength-20)throw Error('GLB JSON chunk 不合法');
 const json=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(new Uint8Array(buffer,20,size)));
 if(!json||json.asset?.version!=='2.0'||!Array.isArray(json.meshes)||!json.meshes.length)throw Error('缺少真实网格');
 for(const list of [json.buffers??[],json.images??[]]){
   if(!Array.isArray(list)||list.some((x:{uri?:unknown})=>!x||x.uri!==undefined))throw Error('仅接受嵌入式 buffer/image，不加载外部 URI');
 }
 if((json.extensionsRequired??[]).some((e:string)=>['KHR_draco_mesh_compression','EXT_meshopt_compression','KHR_texture_basisu'].includes(e)))throw Error('首轮验收请导出未压缩 GLB');
 return {bytes:buffer.byteLength,meshes:json.meshes.length,materials:json.materials?.length??0,textures:json.textures?.length??0,skins:json.skins?.length??0,animations:json.animations?.length??0};
}
