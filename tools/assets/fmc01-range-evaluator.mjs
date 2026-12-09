function identity(){return [1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];}

function multiply(a,b){const r=new Float64Array(16);for(let c=0;c<4;c++)for(let row=0;row<4;row++)for(let k=0;k<4;k++)r[4*c+row]+=a[4*k+row]*b[4*c+k];return r;}

function trs(t=[0,0,0],q=[0,0,0,1],s=[1,1,1]){const n=Math.hypot(...q);if(!n||!Number.isFinite(n))throw Error('Invalid rotation');const [x,y,z,w]=q.map(v=>v/n);return [(1-2*(y*y+z*z))*s[0],2*(x*y+z*w)*s[0],2*(x*z-y*w)*s[0],0,2*(x*y-z*w)*s[1],(1-2*(x*x+z*z))*s[1],2*(y*z+x*w)*s[1],0,2*(x*z+y*w)*s[2],2*(y*z-x*w)*s[2],(1-2*(x*x+y*y))*s[2],0,...t,1];}

function point(m,x,y,z){return [m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],m[2]*x+m[6]*y+m[10]*z+m[14]];}

export function decodeAccessor(doc,bin,index){
 const a=doc.accessors[index],dims={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16}[a.type],methods={5120:['getInt8',1,127],5121:['getUint8',1,255],5122:['getInt16',2,32767],5123:['getUint16',2,65535],5125:['getUint32',4,4294967295],5126:['getFloat32',4,1]};
 if(!dims||!methods[a.componentType])throw Error('Unsupported accessor '+index);
 const out=new Float64Array(a.count*dims),view=new DataView(bin.buffer,bin.byteOffset,bin.byteLength);
 function read(bv,offset,count,components,ct,normalized=false){const v=doc.bufferViews[bv],m=methods[ct];if(!v||v.buffer!==0||!m||v.extensions)throw Error('Unsupported buffer view');const [method,size,max]=m,stride=v.byteStride??size*components,start=(v.byteOffset??0)+(offset??0),end=start+(count?((count-1)*stride+size*components):0);if(start<(v.byteOffset??0)||end>(v.byteOffset??0)+v.byteLength||end>bin.byteLength)throw Error('Accessor exceeds view');const r=new Float64Array(count*components);for(let i=0;i<count;i++)for(let k=0;k<components;k++){let x=view[method](start+i*stride+k*size,true);if(normalized)x=Math.max(-1,x/max);if(!Number.isFinite(x))throw Error('Nonfinite accessor');r[i*components+k]=x;}return r;}
 if(a.bufferView!==undefined)out.set(read(a.bufferView,a.byteOffset,a.count,dims,a.componentType,a.normalized));
 if(a.sparse){const s=a.sparse,ids=read(s.indices.bufferView,s.indices.byteOffset,s.count,1,s.indices.componentType),v=read(s.values.bufferView,s.values.byteOffset,s.count,dims,a.componentType,a.normalized);let previous=-1;for(let i=0;i<s.count;i++){if(!Number.isInteger(ids[i])||ids[i]<=previous||ids[i]>=a.count)throw Error('Invalid sparse index');previous=ids[i];out.set(v.subarray(i*dims,(i+1)*dims),ids[i]*dims);}}
 return out;
}

export function createEvaluator(doc,bin){
 const nodes=doc.nodes,parents=nodes.map(()=>-1),active=new Set();
 for(let i=0;i<nodes.length;i++)for(const c of nodes[i].children??[]){if(parents[c]!==-1)throw Error('Multiple parents');parents[c]=i;}
 function visit(i){if(active.has(i))throw Error('Repeated scene node');active.add(i);for(const c of nodes[i].children??[])visit(c);}
 for(const i of doc.scenes[doc.scene??0].nodes)visit(i);
 const skins=(doc.skins??[]).map(s=>({joints:s.joints,ibm:s.inverseBindMatrices===undefined?s.joints.map(()=>identity()):Array.from({length:s.joints.length},(_,i)=>i)}));
 for(let i=0;i<skins.length;i++){const ai=doc.skins[i].inverseBindMatrices;if(ai!==undefined){const a=decodeAccessor(doc,bin,ai);if(a.length!==skins[i].joints.length*16)throw Error('IBM count mismatch');skins[i].ibm=skins[i].joints.map((_,j)=>a.subarray(j*16,j*16+16));}}
 const primitives=[];
 for(const i of active){const node=nodes[i];if(node.mesh===undefined)continue;const mesh=doc.meshes[node.mesh],names=mesh.extras?.targetNames??[];for(const [pi,pr] of mesh.primitives.entries()){
  if((pr.mode??4)!==4||pr.extensions||pr.attributes.JOINTS_1!==undefined||pr.attributes.WEIGHTS_1!==undefined)throw Error('Unsupported primitive '+node.name);
  const p=decodeAccessor(doc,bin,pr.attributes.POSITION),count=p.length/3;
  const idx=pr.indices===undefined?Array.from({length:count},(_,j)=>j):decodeAccessor(doc,bin,pr.indices);
  if(idx.length%3||Array.from(idx).some(x=>!Number.isInteger(x)||x<0||x>=count))throw Error('Invalid triangle indices');
  const referenced=Array.from(new Set(idx)),edges=[],seen=new Set();
  for(let k=0;k<idx.length;k+=3)for(const [a,b] of [[idx[k],idx[k+1]],[idx[k+1],idx[k+2]],[idx[k+2],idx[k]]]){if(a===b)continue;const lo=Math.min(a,b),hi=Math.max(a,b),key=lo*count+hi;if(!seen.has(key)){seen.add(key);edges.push(lo,hi);}}
  const deltas=(pr.targets??[]).map(t=>t.POSITION===undefined?null:decodeAccessor(doc,bin,t.POSITION));if(deltas.some(d=>d&&d.length!==p.length)||deltas.length!==names.length)throw Error('Morph target mismatch '+node.name);
  const skin=node.skin===undefined?null:skins[node.skin],joints=skin?decodeAccessor(doc,bin,pr.attributes.JOINTS_0):null,weights=skin?decodeAccessor(doc,bin,pr.attributes.WEIGHTS_0):null;
  if(skin){if(joints.length!==count*4||weights.length!==count*4)throw Error('Skin count mismatch');for(const v of referenced){let sum=0;for(let k=0;k<4;k++){const j=joints[v*4+k],w=weights[v*4+k];if(j<0||j>=skin.joints.length||!Number.isInteger(j)||w<0)throw Error('Invalid skin binding');sum+=w;}if(Math.abs(sum-1)>1e-3)throw Error('Unnormalized skin weights');}}
  primitives.push({node:i,name:node.name??String(i),primitive:pi,p,idx,referenced,edges,deltas,names,defaultWeights:node.weights??mesh.weights??names.map(()=>0),skin,joints,weights});
 }}
 function evaluate(pose,morphNames){
  const root=trs(pose.translation,[0,Math.sin(pose.rootYaw/2),0,Math.cos(pose.rootYaw/2)]),world=new Map();
  function matrix(i){if(world.has(i))return world.get(i);const node=nodes[i],q=pose.rotations[node.name],tongue=node.name==='tongue'?pose.tongue:null;if(node.matrix&&(q||tongue))throw Error('Cannot override matrix node');let t=node.translation??[0,0,0];if(tongue)t=t.map((x,j)=>x+tongue[j]);if(node.name==='pelvis_probe'&&pose.pelvisOffset!==undefined){const a=pose.pelvisOffset;if(node.matrix||a.length!==3||!a.every(Number.isFinite))throw Error('Invalid pelvis offset');t=t.map((x,j)=>x+a[j]);}const local=node.matrix??trs(t,q??node.rotation,node.scale);const m=multiply(parents[i]<0?root:matrix(parents[i]),local);world.set(i,m);return m;}
  for(const i of active)matrix(i);
  const skinMatrices=new Map(skins.map(s=>[s,s.joints.map((j,k)=>multiply(matrix(j),s.ibm[k]))]));
  const surfaces=primitives.map(pr=>{
   let w=pr.defaultWeights;if(pose.morphs[pr.name]){const keys=morphNames[pr.name],values=pose.morphs[pr.name];if(!keys||keys.length!==values.length||pr.names.length!==keys.length||new Set(pr.names).size!==keys.length||keys.some(k=>!pr.names.includes(k)))throw Error('Named morph mapping mismatch '+pr.name);w=pr.names.map(k=>values[keys.indexOf(k)]);}
   if(w.length!==pr.deltas.length)throw Error('Morph weight count mismatch');
   const used=pr.deltas.map((d,k)=>[d,w[k]]).filter(([d,x])=>d&&x!==0),out=new Float64Array(pr.p.length),m=matrix(pr.node),palette=pr.skin?skinMatrices.get(pr.skin):null;
   for(const v of pr.referenced){const i=v*3;let x=pr.p[i],y=pr.p[i+1],z=pr.p[i+2];for(const [d,a] of used){x+=d[i]*a;y+=d[i+1]*a;z+=d[i+2]*a;}let r;if(palette){r=[0,0,0];for(let k=0;k<4;k++){const b=pr.weights[v*4+k];if(!b)continue;const a=point(palette[pr.joints[v*4+k]],x,y,z);for(let h=0;h<3;h++)r[h]+=a[h]*b;}}else r=point(m,x,y,z);if(!r.every(Number.isFinite))throw Error('Nonfinite evaluated vertex');out.set(r,i);}
   return out;
  });
  return {surfaces,joints:Object.fromEntries([...active].filter(i=>nodes[i].name&&skins.some(s=>s.joints.includes(i))).map(i=>[nodes[i].name,Array.from(matrix(i).slice(12,15))]))};
 }
 return {primitives,evaluate};
}

function edgeLength(p,a,b){a*=3;b*=3;return Math.hypot(p[a]-p[b],p[a+1]-p[b+1],p[a+2]-p[b+2]);}

function degenerate(p,a,b,c){a*=3;b*=3;c*=3;const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2],u=p[c]-p[a],v=p[c+1]-p[a+1],w=p[c+2]-p[a+2];return (y*w-z*v)**2+(z*u-x*w)**2+(x*v-y*u)**2<=1e-24;}

export function compareSurfaces(primitives,base,current){
 let totalExtreme=0,totalNewDegenerate=0,maxDisplacement=0;
 const rows=primitives.map((pr,k)=>{const a=base.surfaces[k],b=current.surfaces[k];let compressed=0,extended=0,newDegenerate=0,baselineDegenerate=0,skippedEdges=0,minRatio=Infinity,maxRatio=0,displacement=0;for(let i=0;i<pr.edges.length;i+=2){const l=edgeLength(a,pr.edges[i],pr.edges[i+1]);if(l<=1e-12){skippedEdges++;continue;}const ratio=edgeLength(b,pr.edges[i],pr.edges[i+1])/l;minRatio=Math.min(minRatio,ratio);maxRatio=Math.max(maxRatio,ratio);if(ratio<.5)compressed++;if(ratio>2)extended++;}for(let i=0;i<pr.idx.length;i+=3){const [x,y,z]=[pr.idx[i],pr.idx[i+1],pr.idx[i+2]],was=degenerate(a,x,y,z);if(was)baselineDegenerate++;else if(degenerate(b,x,y,z))newDegenerate++;}for(const v of pr.referenced){const i=v*3;displacement=Math.max(displacement,Math.hypot(b[i]-a[i],b[i+1]-a[i+1],b[i+2]-a[i+2]));}totalExtreme+=compressed+extended;totalNewDegenerate+=newDegenerate;maxDisplacement=Math.max(maxDisplacement,displacement);return {node:pr.name,primitive:pr.primitive,compressed,extended,minRatio:Number.isFinite(minRatio)?minRatio:null,maxRatio,baselineDegenerate,newDegenerate,skippedEdges,maxDisplacement:displacement};});
 const jointDisplacements=Object.fromEntries(Object.entries(current.joints).map(([n,v])=>[n,Math.hypot(...v.map((x,i)=>x-base.joints[n][i]))]));
 return {totalExtreme,totalNewDegenerate,maxDisplacement,jointDisplacements,primitives:rows};
}

export function probeValues(c){const v=new Set([c.neutral]);for(const t of [.25,.5,.75,1])for(const bound of c.probeRange)v.add(c.neutral+(bound-c.neutral)*t);return [...v].sort((a,b)=>a-b);}
