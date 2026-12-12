// Diagnostic only: exact-coordinate welding for topology counts, never changes the GLB.
export function auditTopology(positions, indices, normals, uv) {
  const n=positions.length/3;
  if(!Number.isInteger(n)||!n||indices.length%3||normals.length!==n*3||uv.length!==n*2)throw Error('Invalid geometry lengths');
  const ids=new Uint32Array(n), lookup=new Map();let welded=0,uvOutside=0,zeroNormals=0;
  for(let i=0;i<n;i++){
    const x=positions[i*3],y=positions[i*3+1],z=positions[i*3+2],nx=normals[i*3],ny=normals[i*3+1],nz=normals[i*3+2],u=uv[i*2],v=uv[i*2+1];
    if(![x,y,z,nx,ny,nz,u,v].every(Number.isFinite))throw Error('Non-finite attribute');
    const key=x+','+y+','+z;let id=lookup.get(key);if(id===undefined){id=welded++;lookup.set(key,id);}ids[i]=id;
    if(u<0||u>1||v<0||v>1)uvOutside++;if(nx===0&&ny===0&&nz===0)zeroNormals++;
  }
  const edges=new Map(),parent=new Int32Array(welded).fill(-1),rank=new Uint8Array(welded),faces=new Set();
  const root=a=>{let r=a;while(parent[r]!==r)r=parent[r];while(parent[a]!==a){const next=parent[a];parent[a]=r;a=next;}return r;};
  function union(a,b){if(parent[a]<0)parent[a]=a;if(parent[b]<0)parent[b]=b;a=root(a);b=root(b);if(a===b)return;if(rank[a]<rank[b])[a,b]=[b,a];parent[b]=a;if(rank[a]===rank[b])rank[a]++;}
  function edge(a,b){union(a,b);const key=Math.min(a,b)*welded+Math.max(a,b);let e=edges.get(key);if(!e){e=[0,0];edges.set(key,e);}e[0]++;e[1]+=a<b?1:-1;}
  let repeatedVertexTriangles=0,zeroAreaTriangles=0,duplicateTriangles=0;
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i],b=indices[i+1],c=indices[i+2];if(![a,b,c].every(v=>Number.isInteger(v)&&v>=0&&v<n))throw Error('Index out of bounds');
    const x=ids[a],y=ids[b],z=ids[c];if(x===y||y===z||z===x)repeatedVertexTriangles++;
    const abx=positions[b*3]-positions[a*3],aby=positions[b*3+1]-positions[a*3+1],abz=positions[b*3+2]-positions[a*3+2],acx=positions[c*3]-positions[a*3],acy=positions[c*3+1]-positions[a*3+1],acz=positions[c*3+2]-positions[a*3+2];
    if(aby*acz-abz*acy===0&&abz*acx-abx*acz===0&&abx*acy-aby*acx===0)zeroAreaTriangles++;
    const key=[x,y,z].sort((a,b)=>a-b).join(',');if(faces.has(key))duplicateTriangles++;else faces.add(key);
    if(x!==y)edge(x,y);if(y!==z)edge(y,z);if(z!==x)edge(z,x);
  }
  let boundaryEdges=0,nonmanifoldEdges=0,inconsistentWindingEdges=0;
  for(const [count,direction] of edges.values()){if(count===1)boundaryEdges++;else if(count>2)nonmanifoldEdges++;else if(direction!==0)inconsistentWindingEdges++;}
  const sizes=new Map();for(let i=0;i<welded;i++)if(parent[i]>=0){const r=root(i);sizes.set(r,(sizes.get(r)??0)+1);}
  let largest=0;for(const size of sizes.values())largest=Math.max(largest,size);
  return {method:'exact_position_weld_diagnostic_only',vertices:n,weldedVertices:welded,triangles:indices.length/3,connectedComponents:sizes.size,largestComponentVertices:largest,boundaryEdges,nonmanifoldEdges,inconsistentWindingEdges,repeatedVertexTriangles,zeroAreaTriangles,duplicateTriangles,uvOutsideUnit:uvOutside,zeroNormals,limitations:'Does not detect self-intersections, near-coincident vertices, UV overlaps or animation suitability; no mesh edits.'};
}
