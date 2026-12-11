// Exact changed-vertex evaluation for the bounded contact release. Full reference
// scan and all original support gates remain; unexpected pose changes use full scan.
const CONTACT=[29,30,31,32,33];
function sameArray(a,b){return a===b||!!a&&!!b&&a.length===b.length&&Array.from(a).every((v,i)=>v===b[i]);}
function sameMap(a,b,skip){return !!a&&!!b&&Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&(k===skip||sameArray(a[k],b[k])));}
const KEYS=['bones','translations','scales','morphs'];
function samePose(a,b){return KEYS.every(k=>sameMap(a[k],b[k]));}
function snapshot(p){return Object.fromEntries(KEYS.map(k=>[k,Object.fromEntries(Object.entries(p[k]).map(([n,v])=>[n,Array.from(v)]))]));}
function changeMask(a,b){
 if(!sameMap(a.bones,b.bones)||!sameMap(a.translations,b.translations)||!sameMap(a.scales,b.scales)||!sameMap(a.morphs,b.morphs,'dragon_mesh'))return null;
 const x=a.morphs.dragon_mesh,y=b.morphs.dragon_mesh;if(x?.length!==49||y?.length!==49)return null;
 let bits=0;for(let i=0;i<49;i++){if(!Number.isFinite(x[i])||!Number.isFinite(y[i]))return null;if(x[i]===y[i])continue;const k=CONTACT.indexOf(i);if(k<0)return null;bits|=1<<k;}return bits;
}
export function createContactGeometry(root,body,apply){
 const torso=new Set(['pelvis_probe','spine_probe','chest_probe']),meshes=[],bodyMeshes=new Set();
 body.traverse(m=>{if(m.isMesh)bodyMeshes.add(m);});
 let selectedCount=0;
 root.traverse(m=>{if(!m.isMesh)return;
  const a=m.geometry.attributes,count=a.position.count,selected=new Int32Array(count).fill(-1),affected=new Uint8Array(count);
  if(bodyMeshes.has(m)){
   if(m.isSkinnedMesh){const indices=a.skinIndex,weights=a.skinWeight;if(!indices||!weights)throw Error('missing skin data');
    const get=['getX','getY','getZ','getW'];for(let i=0;i<count;i++){
     let t=0,tail=0;for(const k of get){const name=m.skeleton.bones[indices[k](i)].name,w=weights[k](i);if(torso.has(name))t+=w;if(name.startsWith('tail_'))tail+=w;}
     if(t>=.75&&tail<.05)selected[i]=selectedCount++;
    }
   }
   const attrs=m.geometry.morphAttributes.position;
   for(const [k,id] of CONTACT.entries()){
    const target=attrs?.[id],bit=1<<k;
    // Absolute morphs, missing/unexpected layout: conservatively rescan the whole primitive.
    if(!m.geometry.morphTargetsRelative||!target||target.count!==count){for(let i=0;i<count;i++)affected[i]|=bit;continue;}
    for(let i=0;i<count;i++)if(target.getX(i)!==0||target.getY(i)!==0||target.getZ(i)!==0)affected[i]|=bit;
   }
  }
  meshes.push({m,count,selected,affected,v:m.position.clone()});
 });
 if(!meshes.length||selectedCount<32)throw Error('no support geometry');
 let stats={referenceReads:0,candidateReads:0,fullFallback:false,cacheHit:false},cache=null;
 function setup(pose){apply(pose);root.updateMatrixWorld(true);for(const {m} of meshes)if(m.isSkinnedMesh)m.skeleton.update();}
 function read(entry,i){const {m,v}=entry;m.getVertexPosition(i,v).applyMatrix4(m.matrixWorld);if(!Number.isFinite(v.x)||!Number.isFinite(v.y)||!Number.isFinite(v.z))throw Error('invalid vertex');return v.y;}
 function measure(reference,candidate){
  const bits=changeMask(reference,candidate),a=new Array(selectedCount),b=new Array(selectedCount);
  stats={referenceReads:0,candidateReads:0,fullFallback:bits===null,cacheHit:false};
  // Paused/same-frame repeats: reuse only a numerically identical pair, not a
  // previous time, approximate pose, or different expression. Snapshot inputs.
  if(bits!==null&&cache&&samePose(reference,cache.reference)&&samePose(candidate,cache.candidate)){stats.cacheHit=true;return cache.result;}
  cache=null;
  setup(reference);let minimum=Infinity,unchangedMinimum=Infinity;
  for(const e of meshes)for(let i=0;i<e.count;i++){
   const y=read(e,i);stats.referenceReads++;minimum=Math.min(minimum,y);const id=e.selected[i];if(id>=0)a[id]=y;
   if(bits!==null&&!(e.affected[i]&bits)){unchangedMinimum=Math.min(unchangedMinimum,y);if(id>=0)b[id]=y;}
  }
  let candidateMinimum=unchangedMinimum;
  if(bits!==0){setup(candidate);for(const e of meshes)for(let i=0;i<e.count;i++){
   if(bits!==null&&!(e.affected[i]&bits))continue;
   const y=read(e,i);stats.candidateReads++;candidateMinimum=Math.min(candidateMinimum,y);const id=e.selected[i];if(id>=0)b[id]=y;
  }}
  const sorted=a.slice().sort((x,y)=>x-y),p=(sorted.length-1)*.005,i=Math.floor(p),edge=sorted[i]+(sorted[Math.min(i+1,sorted.length-1)]-sorted[i])*(p-i)+.035;
  const ids=[];for(let i=0;i<a.length;i++)if(a[i]<=edge)ids.push(i);
  const result=Object.freeze({reference:Object.freeze(ids.map(i=>a[i])),candidate:Object.freeze(ids.map(i=>b[i])),referenceMinimum:minimum,candidateMinimum});
  if(bits!==null)cache={reference:snapshot(reference),candidate:snapshot(candidate),result};
  return result;
 }
 // Diagnostic counters only, not a frame budget or performance promise.
 measure.stats=()=>({...stats});return measure;
}
