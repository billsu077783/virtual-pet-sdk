// Portable CPU contact reference for frozen FMC144; exact glTF morph then skin then world Y.
// Full scan only, deliberately not a per-frame production optimization.
import {localMatrix} from './fmc161-native-pose.mjs';
export function createPortableContactGeometry(bytes,{optimized=false}={}){
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),n=d.getUint32(12,true),bin=28+n;
 if(d.getUint32(0,true)!==0x46546c67||d.getUint32(4,true)!==2||d.getUint32(8,true)!==bytes.length||d.getUint32(16,true)!==0x4e4f534a||d.getUint32(bin-4,true)!==0x004e4942||bin+d.getUint32(bin-8,true)!==bytes.length)throw Error('invalid geometry GLB');
 const raw=bytes.subarray(20,20+n),j=JSON.parse(typeof TextDecoder==='function'?new TextDecoder('utf-8',{fatal:true}).decode(raw):decodeURIComponent(Array.from(raw,x=>'%'+x.toString(16).padStart(2,'0')).join('')));
 const limit=j.buffers[0].byteLength,types={5121:Uint8Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array},widths={SCALAR:1,VEC3:3,VEC4:4,MAT4:16},cache=new Map();
 function view(id,offset,count,type,width){
  const v=j.bufferViews[id],T=types[type],size=T?.BYTES_PER_ELEMENT,base=v?.byteOffset??0,start=base+offset;
  if(!v||!size||v.buffer!==0||v.extensions||!Number.isSafeInteger(count)||count<0||![base,offset,v.byteLength].every(x=>Number.isSafeInteger(x)&&x>=0)||start%size||v.byteStride!==undefined&&v.byteStride!==size*width||offset+count*width*size>v.byteLength||base+v.byteLength>limit)throw Error('unsupported geometry accessor view');
  return new T(bytes.buffer,bytes.byteOffset+bin+start,count*width);
 }
 function read(id,type,shape){
  const a=j.accessors[id],w=widths[shape];if(!a||a.componentType!==type||a.type!==shape||a.normalized||!Number.isSafeInteger(a.count)||a.count<1)throw Error('unsupported geometry accessor');
  if(cache.has(id))return cache.get(id);
  const data=a.bufferView===undefined?null:view(a.bufferView,a.byteOffset??0,a.count,type,w);let sparse=null;
  if(a.sparse){const s=a.sparse;if(!Number.isSafeInteger(s.count)||s.count<1||s.count>a.count||![5121,5123,5125].includes(s.indices.componentType))throw Error('invalid sparse count');
   const ids=view(s.indices.bufferView,s.indices.byteOffset??0,s.count,s.indices.componentType,1),values=view(s.values.bufferView,s.values.byteOffset??0,s.count,type,w);
   for(let i=0;i<ids.length;i++)if(ids[i]>=a.count||i&&ids[i]<=ids[i-1])throw Error('invalid sparse indices');
   sparse={ids,values};
  }
  // Missing bufferView and sparse denotes a zero-initialized accessor.
  const out={data,sparse,count:a.count,width:w};cache.set(id,out);return out;
 }
 function dense(id,type,shape){const a=read(id,type,shape);if(!a.data||a.sparse)throw Error('expected dense accessor');return a.data;}
 const nodes=j.nodes,names=nodes.map(n=>n.name),parents=new Int32Array(nodes.length).fill(-1);
 if(new Set(names).size!==names.length||names.some(n=>typeof n!=='string'||!n))throw Error('invalid geometry nodes');
 for(let i=0;i<nodes.length;i++)for(const child of nodes[i].children??[]){if(!Number.isInteger(child)||child<0||child>=nodes.length||parents[child]!==-1)throw Error('invalid hierarchy');parents[child]=i;}
 const order=[],visit=new Uint8Array(nodes.length);function dfs(i){if(visit[i]===1)throw Error('cyclic hierarchy');if(visit[i]===2)return;visit[i]=1;const p=parents[i];if(p>=0)dfs(p);visit[i]=2;order.push(i);}nodes.forEach((_,i)=>dfs(i));
 const skins=(j.skins??[]).map(s=>{const inv=dense(s.inverseBindMatrices,5126,'MAT4');if(inv.length!==s.joints.length*16||s.joints.some(i=>!Number.isInteger(i)||i<0||i>=nodes.length))throw Error('invalid skin');return {joints:s.joints,inv};});
 const torso=new Set(['pelvis_probe','spine_probe','chest_probe']),primitives=[];let selectedCount=0,vertexCount=0;
 for(let ni=0;ni<nodes.length;ni++){const node=nodes[ni];if(node.mesh===undefined)continue;const mesh=j.meshes[node.mesh],skin=node.skin===undefined?null:skins[node.skin];
  for(const p of mesh.primitives){const pos=dense(p.attributes.POSITION,5126,'VEC3'),count=pos.length/3,targets=(p.targets??[]).map(t=>read(t.POSITION,5126,'VEC3'));
   if(targets.some(t=>t.count!==count))throw Error('morph count mismatch');
   const joints=skin?dense(p.attributes.JOINTS_0,5123,'VEC4'):null,weights=skin?dense(p.attributes.WEIGHTS_0,5126,'VEC4'):null;
   if(skin&&(joints.length!==count*4||weights.length!==count*4||p.attributes.JOINTS_1!==undefined))throw Error('unsupported skin attributes');
   const selected=new Int32Array(count).fill(-1);
   if(skin)for(let i=0;i<count;i++){let t=0,tail=0,sum=0;for(let k=0;k<4;k++){const q=4*i+k,w=weights[q],name=names[skin.joints[joints[q]]];if(!name||!Number.isFinite(w)||w<0)throw Error('invalid skin weight');sum+=w;if(torso.has(name))t+=w;if(name.startsWith('tail_'))tail+=w;}if(Math.abs(sum-1)>1e-5)throw Error('unnormalized skin');if(node.name==='dragon_mesh'&&t>=.75&&tail<.05)selected[i]=selectedCount++;}
   primitives.push({ni,pos,count,targets,skin,joints,weights,selected});vertexCount+=count;
  }
 }
 if(!primitives.length||selectedCount<32)throw Error('no support geometry');
 function mul(a,b){const out=new Float64Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)out[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return out;}
 function scan(pose,retain=false){
  const world=[];for(const i of order){const n=names[i],m=localMatrix(pose.bones[n],pose.translations[n],pose.scales[n]),p=parents[i];world[i]=p<0?m:mul(world[p],m);}
  const skinMatrices=skins.map(s=>s.joints.map((i,k)=>mul(world[i],s.inv.subarray(k*16,k*16+16))));
  const selected=new Float64Array(selectedCount),entries=[];let minimum=Infinity;
  for(const e of primitives){const w=pose.morphs[names[e.ni]]??[];if(w.length!==e.targets.length||Array.from(w).some(v=>!Number.isFinite(v)))throw Error('invalid morph pose');
   const xyz=new Float64Array(e.pos);
   for(let k=0;k<w.length;k++){const weight=w[k];if(!weight)continue;const {data,sparse}=e.targets[k];
    if(data)for(let z=0;z<xyz.length;z++)xyz[z]+=weight*data[z];
    if(sparse)for(let z=0;z<sparse.ids.length;z++){const dst=sparse.ids[z]*3,src=z*3;for(let axis=0;axis<3;axis++)xyz[dst+axis]+=weight*(sparse.values[src+axis]-(data?.[dst+axis]??0));}
   }
   const mat=world[e.ni],sm=e.skin?skinMatrices[nodes[e.ni].skin]:null;
   const heights=retain?new Float64Array(e.count):null;
   for(let i=0;i<e.count;i++){const x=xyz[i*3],y=xyz[i*3+1],z=xyz[i*3+2];let wy=0;
    if(sm){for(let k=0;k<4;k++){const q=i*4+k,w=e.weights[q];if(!w)continue;const m=sm[e.joints[q]];wy+=w*(m[1]*x+m[5]*y+m[9]*z+m[13]);}}
    else wy=mat[1]*x+mat[5]*y+mat[9]*z+mat[13];
    if(!Number.isFinite(wy))throw Error('invalid vertex');minimum=Math.min(minimum,wy);const id=e.selected[i];if(id>=0)selected[id]=wy;if(heights)heights[i]=wy;
   }
   if(retain)entries.push({e,heights,mat,sm});
  }
  return {minimum,selected,entries};
 }
 // The candidate changes only the five contact weights. Linear morph-before-skin
 // permits exact height deltas from the same reference skin matrices.
 const CONTACT=[29,30,31,32,33],KEYS=['bones','translations','scales','morphs'];
 const eq=(a,b)=>!!a&&!!b&&a.length===b.length&&Array.from(a).every((v,i)=>Number.isFinite(v)&&v===b[i]);
 const sameMap=(a,b,skip)=>!!a&&!!b&&Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&(k===skip||eq(a[k],b[k])));
 const samePose=(a,b)=>KEYS.every(k=>sameMap(a[k],b[k]));
 const snapshot=p=>Object.fromEntries(KEYS.map(k=>[k,Object.fromEntries(Object.entries(p[k]).map(([n,v])=>[n,Array.from(v)]))]));
 function delta(a,b){
  if(!KEYS.every(k=>sameMap(a[k],b[k],k==='morphs'?'dragon_mesh':undefined)))return null;
  const x=a.morphs.dragon_mesh,y=b.morphs.dragon_mesh;
  if(x?.length!==49||y?.length!==49)return null;
  const changes=[];for(let i=0;i<49;i++){if(!Number.isFinite(x[i])||!Number.isFinite(y[i]))return null;if(x[i]!==y[i]){if(!CONTACT.includes(i))return null;changes.push([i,y[i]-x[i]]);}}
  return changes;
 }
 let cached=null,last={referenceReads:0,candidateReads:0,cacheHit:false,fullFallback:false};
 function band(a){const sorted=Array.from(a.selected).sort((x,y)=>x-y),p=(sorted.length-1)*.005,i=Math.floor(p),edge=sorted[i]+(sorted[Math.min(i+1,sorted.length-1)]-sorted[i])*(p-i)+.035;
  const ids=[];for(let k=0;k<a.selected.length;k++)if(a.selected[k]<=edge)ids.push(k);return ids;}
 function changed(a,changes){
  const selected=new Float64Array(a.selected);let minimum=Infinity,reads=0;
  for(const {e,heights,mat,sm} of a.entries){
   if(names[e.ni]!=='dragon_mesh'||!changes.length){for(const h of heights)minimum=Math.min(minimum,h);continue;}
   const dy=new Float64Array(e.count),touched=new Uint8Array(e.count);
   function add(i,x,y,z,weight){if(x===0&&y===0&&z===0)return;let v=0;
    if(sm){for(let k=0;k<4;k++){const q=i*4+k,w=e.weights[q];if(w){const m=sm[e.joints[q]];v+=w*(m[1]*x+m[5]*y+m[9]*z);}}}
    else v=mat[1]*x+mat[5]*y+mat[9]*z;
    dy[i]+=weight*v;touched[i]=1;
   }
   for(const [k,w] of changes){const {data,sparse}=e.targets[k];
    if(data)for(let i=0;i<e.count;i++)add(i,data[3*i],data[3*i+1],data[3*i+2],w);
    if(sparse)for(let z=0;z<sparse.ids.length;z++){const i=sparse.ids[z],d=3*i,s=3*z;add(i,sparse.values[s]-(data?.[d]??0),sparse.values[s+1]-(data?.[d+1]??0),sparse.values[s+2]-(data?.[d+2]??0),w);}
   }
   for(let i=0;i<e.count;i++){const h=heights[i]+dy[i];if(!Number.isFinite(h))throw Error('invalid candidate height');minimum=Math.min(minimum,h);if(touched[i]){reads++;if(e.selected[i]>=0)selected[e.selected[i]]=h;}}
  }
  last.candidateReads=reads;return {minimum,selected};
 }
 function measure(reference,candidate){
  const changes=optimized?delta(reference,candidate):null;
  last={referenceReads:0,candidateReads:0,cacheHit:false,fullFallback:optimized&&changes===null};
  let a,ids,b;
  if(changes!==null){
   if(cached&&samePose(reference,cached.pose)){a=cached.a;ids=cached.ids;last.cacheHit=true;}
   else{a=scan(reference,true);ids=band(a);last.referenceReads=vertexCount;cached={pose:snapshot(reference),a,ids};}
   b=changed(a,changes);
  }else{cached=null;a=scan(reference);b=scan(candidate);ids=band(a);last.referenceReads=last.candidateReads=vertexCount;}
  return {reference:ids.map(k=>a.selected[k]),candidate:ids.map(k=>b.selected[k]),referenceMinimum:a.minimum,candidateMinimum:b.minimum};
 }
 measure.stats=()=>({vertexCount,selectedCount,primitiveCount:primitives.length,...last});return measure;
}
