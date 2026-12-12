// Experimental portable GLB authored-pose sampler. No DOM, renderer or animation clock.
// Local named TRS nodes only; unsupported encodings fail closed, not approximated.
export function createGlbPoseSampler(input){
 const bytes=input instanceof Uint8Array?input:input instanceof ArrayBuffer?new Uint8Array(input):null;
 if(!bytes||bytes.length<28)throw Error('invalid GLB');
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 if(d.getUint32(0,true)!==0x46546c67||d.getUint32(4,true)!==2||d.getUint32(8,true)!==bytes.length)throw Error('invalid GLB header');
 const n=d.getUint32(12,true),binHeader=20+n;
 if(n%4||n===0||binHeader+8>bytes.length||d.getUint32(16,true)!==0x4e4f534a||d.getUint32(binHeader+4,true)!==0x004e4942)throw Error('invalid GLB chunks');
 const binSize=d.getUint32(binHeader,true),bin=binHeader+8;
 if(binSize%4||bin+binSize!==bytes.length)throw Error('invalid BIN length');
 const jsonBytes=bytes.subarray(20,binHeader);
 const decode=typeof TextDecoder==='function'?new TextDecoder('utf-8',{fatal:true}).decode(jsonBytes):decodeURIComponent(Array.from(jsonBytes,x=>'%'+x.toString(16).padStart(2,'0')).join(''));
 const j=JSON.parse(decode);
 const integer=x=>Number.isSafeInteger(x)&&x>=0;
 if(j.asset?.version!=='2.0'||j.buffers?.length!==1||j.buffers[0].uri!==undefined||!integer(j.buffers[0].byteLength)||j.buffers[0].byteLength>binSize||binSize-j.buffers[0].byteLength>3||!Array.isArray(j.nodes))throw Error('unsupported GLB layout');
 const limit=j.buffers[0].byteLength;
 const vec=(v,len,label)=>{if(!Array.isArray(v)||v.length!==len||v.some(x=>!Number.isFinite(x)))throw Error('invalid '+label);return v.slice();};
 const norm=q=>{const len=Math.hypot(...q);if(!Number.isFinite(len)||len<1e-8)throw Error('invalid quaternion');return q.map(x=>x/len);};
 const names=[],defaults={bones:{},translations:{},scales:{},morphs:{}},morphCounts={};
 for(const node of j.nodes){
  const name=node.name;
  if(typeof name!=='string'||!name||['__proto__','constructor','prototype'].includes(name)||names.includes(name))throw Error('unsupported named TRS node '+name);
  // FMC144 body uses an explicit identity matrix. Admit only exact identity,
  // never approximate arbitrary affine transforms or allow matrix+TRS.
  if(node.matrix!==undefined&&(!Array.isArray(node.matrix)||node.matrix.length!==16||node.matrix.some((x,i)=>x!==(i%5===0?1:0))||['translation','rotation','scale'].some(k=>node[k]!==undefined)))throw Error('unsupported matrix node '+name);
  names.push(name);defaults.bones[name]=norm(vec(node.rotation??[0,0,0,1],4,name));
  defaults.translations[name]=vec(node.translation??[0,0,0],3,name);defaults.scales[name]=vec(node.scale??[1,1,1],3,name);
  if(node.mesh!==undefined){
   const mesh=j.meshes?.[node.mesh];if(!mesh||!mesh.primitives?.length)throw Error('invalid mesh '+name);
   const count=mesh.primitives[0].targets?.length??0;
   if(mesh.primitives.some(p=>(p.targets?.length??0)!==count))throw Error('inconsistent primitive morph layout '+name);
   if(count){morphCounts[name]=count;defaults.morphs[name]=vec(node.weights??mesh.weights??Array(count).fill(0),count,name);}
   else if(node.weights!==undefined||mesh.weights!==undefined)throw Error('unexpected morph defaults '+name);
  }
 }
 function accessor(index,type){
  const a=j.accessors?.[index],v=j.bufferViews?.[a?.bufferView],width={SCALAR:1,VEC3:3,VEC4:4}[type];
  if(!integer(index)||!a||!v||a.type!==type||a.componentType!==5126||a.normalized===true||a.sparse!==undefined||!integer(a.count)||!a.count||v.buffer!==0||v.extensions!==undefined)throw Error('unsupported animation accessor');
  const vo=v.byteOffset??0,ao=a.byteOffset??0,stride=v.byteStride??width*4;
  if(![vo,ao,v.byteLength,stride].every(integer)||vo%4||ao%4||stride%4||stride<width*4||vo+v.byteLength>limit||ao+(a.count-1)*stride+width*4>v.byteLength)throw Error('animation accessor bounds');
  const out=new Float32Array(a.count*width);
  for(let k=0;k<a.count;k++)for(let z=0;z<width;z++){const x=d.getFloat32(bin+vo+ao+k*stride+z*4,true);if(!Number.isFinite(x))throw Error('nonfinite animation data');out[k*width+z]=x;}
  return out;
 }
 const catalog=new Map();
 for(const anim of j.animations??[]){
  if(typeof anim.name!=='string'||!anim.name||catalog.has(anim.name)||!anim.channels?.length)throw Error('invalid animation name/channels');
  const tracks=[],seen=new Set();let duration=0;
  for(const ch of anim.channels){
   const target=ch.target,name=names[target?.node],path=target?.path,s=anim.samplers?.[ch.sampler];
   if(!integer(target?.node)||!name||!s||!['translation','rotation','scale','weights'].includes(path)||target.extensions!==undefined)throw Error('unsupported animation channel');
   if(j.nodes[target.node].matrix!==undefined&&path!=='weights')throw Error('matrix TRS animation unsupported');
   const key=target.node+':'+path;if(seen.has(key))throw Error('duplicate animation channel');seen.add(key);
   const method=s.interpolation??'LINEAR',count=path==='weights'?morphCounts[name]:path==='rotation'?4:3;
   if(!count||!['LINEAR','STEP','CUBICSPLINE'].includes(method))throw Error('unsupported interpolation');
   const times=accessor(s.input,'SCALAR'),values=accessor(s.output,path==='weights'?'SCALAR':path==='rotation'?'VEC4':'VEC3');
   if(times[0]<0||times.some((t,k)=>k>0&&t<=times[k-1])||values.length!==times.length*count*(method==='CUBICSPLINE'?3:1))throw Error('invalid animation samples');
   duration=Math.max(duration,times[times.length-1]);tracks.push({name,path,method,count,times,values});
  }
  if(!(duration>0))throw Error('invalid animation duration');
  catalog.set(anim.name,{name:anim.name,duration,tracks});
 }
 function slerp(a,b,t){
  a=norm(a);b=norm(b);let dot=a.reduce((sum,x,k)=>sum+x*b[k],0);
  if(dot<0){b=b.map(x=>-x);dot=-dot;}
  if(dot>.9995)return norm(a.map((x,k)=>x+(b[k]-x)*t));
  const theta=Math.acos(Math.min(1,dot)),s=Math.sin(theta);
  return norm(a.map((x,k)=>(Math.sin((1-t)*theta)*x+Math.sin(t*theta)*b[k])/s));
 }
 function evaluate(tr,time){
  const {times,values,count,method,path}=tr,cubic=method==='CUBICSPLINE',stride=count*(cubic?3:1);
  const read=(k,part=cubic?1:0)=>Array.from(values.subarray(k*stride+part*count,k*stride+(part+1)*count));
  const finish=a=>path==='rotation'?norm(a):a;
  const end=times.length-1;
  if(time<=times[0])return finish(read(0));
  if(time>=times[end])return finish(read(end));
  let lo=0,hi=end;while(hi-lo>1){const mid=(lo+hi)>>1;if(times[mid]<=time)lo=mid;else hi=mid;}
  const a=read(lo);if(method==='STEP')return finish(a);
  const b=read(hi),dt=times[hi]-times[lo],t=(time-times[lo])/dt;
  if(!cubic)return path==='rotation'?slerp(a,b,t):a.map((x,k)=>x+(b[k]-x)*t);
  const out=read(lo,2),incoming=read(hi,0),t2=t*t,t3=t2*t;
  return finish(a.map((x,k)=>(2*t3-3*t2+1)*x+(t3-2*t2+t)*dt*out[k]+(-2*t3+3*t2)*b[k]+(t3-t2)*dt*incoming[k]));
 }
 const clone=()=>Object.fromEntries(Object.entries(defaults).map(([k,v])=>[k,Object.fromEntries(Object.entries(v).map(([n,a])=>[n,a.slice()]))]));
 const clips=Object.freeze([...catalog.values()].map(({name,duration})=>Object.freeze({name,duration})));
 let disposed=false;
 return Object.freeze({nodes:Object.freeze(names),morphCounts:Object.freeze(morphCounts),clips,
  sample(name,seconds,loop=true){
   if(disposed)throw Error('sampler disposed');
   const c=catalog.get(name);if(!c||!Number.isFinite(seconds)||seconds<0||typeof loop!=='boolean')throw Error('invalid clip/time');
   const time=loop?seconds%c.duration:Math.min(seconds,c.duration),p=clone();
   const keys={translation:'translations',rotation:'bones',scale:'scales',weights:'morphs'};
   for(const tr of c.tracks)p[keys[tr.path]][tr.name]=evaluate(tr,time);
   return p;
  },dispose(){disposed=true;catalog.clear();}
 });
}
