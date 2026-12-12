// Character admission only: no renderer, no second motion/expression/physics engine.
// Trust comes from the host-approved manifest digest and exact GLB digest, not a self-asserted hash.
import {createGlbPoseSampler} from '../fmc/fmc161-glb-sampler.mjs';
import {FMC162_COMMANDS} from '../fmc/fmc162-command-contract.mjs';
const LIMITS=Object.freeze({bytes:128*1024*1024,nodes:256,morphs:512,clips:128,frameWidth:8192});
export const PET_CONTRACT_VERSION=1;
const safeName=x=>typeof x==='string'&&x.length>0&&x.length<=128&&!['__proto__','constructor','prototype'].includes(x);
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
function need(ok,message){if(!ok)throw Error('pet contract: '+message);}
function exactKeys(obj,allowed,label){need(record(obj)&&Object.keys(obj).every(k=>allowed.includes(k)),label);}
const sha=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const own=(o,k)=>Object.hasOwn(o,k);
const immutable=x=>{if(x&&typeof x==='object'){for(const v of Object.values(x))immutable(v);Object.freeze(x);}return x;};
const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
export async function admitPetAsset(manifestBytes,glbBytes,{trustedManifestSHA256}={}){
 need(manifestBytes instanceof Uint8Array&&manifestBytes.byteLength>0&&manifestBytes.byteLength<=65536,'manifest bytes');
 need(glbBytes instanceof Uint8Array&&glbBytes.byteLength>=28&&glbBytes.byteLength<=LIMITS.bytes,'GLB bytes');
 need(sha(trustedManifestSHA256),'trusted manifest digest required');
 // Snapshot before asynchronous verification; no caller mutation after hash.
 const manifestCopy=manifestBytes.slice(),bytes=glbBytes.slice();
 need(await digest(manifestCopy)===trustedManifestSHA256,'manifest SHA mismatch');
 const manifest=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(manifestCopy));
 exactKeys(manifest,['schemaVersion','id','revision','archetype','asset','rig','motions','channels','emotions','physics','sockets'],'manifest fields');
 need(manifest.schemaVersion===PET_CONTRACT_VERSION&&safeName(manifest.id)&&safeName(manifest.revision)&&['biped','quadruped','winged','other'].includes(manifest.archetype),'manifest identity');
 exactKeys(manifest.asset,['bytes','sha256'],'asset fields');
 need(manifest.asset.bytes===bytes.length&&sha(manifest.asset.sha256),'asset declaration');
 need(await digest(bytes)===manifest.asset.sha256,'GLB SHA mismatch');
 const d=new DataView(bytes.buffer),n=d.getUint32(12,true);
 need(d.getUint32(0,true)===0x46546c67&&d.getUint32(4,true)===2&&d.getUint32(8,true)===bytes.length&&n<=bytes.length-28&&n%4===0&&d.getUint32(16,true)===0x4e4f534a,'GLB header');
 const gltf=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(20,20+n)));
 need(Array.isArray(gltf.nodes)&&gltf.nodes.length>0&&gltf.nodes.length<=LIMITS.nodes&&(gltf.animations??[]).length<=LIMITS.clips,'asset budget');
 need((gltf.images??[]).every(i=>Number.isSafeInteger(i.bufferView)&&i.bufferView>=0&&i.bufferView<(gltf.bufferViews??[]).length&&i.uri===undefined),'embedded images only');
 // Validate the node forest before binding; reject cycles and multiple parents.
 const parents=new Map();
 for(let i=0;i<gltf.nodes.length;i++)for(const k of gltf.nodes[i].children??[]){need(Number.isSafeInteger(k)&&k>=0&&k<gltf.nodes.length&&k!==i&&!parents.has(k),'invalid hierarchy');parents.set(k,i);}
 for(let i=0;i<gltf.nodes.length;i++){const seen=new Set();let p=i;while(parents.has(p)){need(!seen.has(p),'hierarchy cycle');seen.add(p);p=parents.get(p);}}
 const scene=gltf.scenes?.[gltf.scene??0],reachable=new Set();
 need(Array.isArray(scene?.nodes)&&scene.nodes.length>0,'default scene');
 function visit(i){need(Number.isSafeInteger(i)&&i>=0&&i<gltf.nodes.length&&!reachable.has(i),'invalid scene traversal');reachable.add(i);for(const k of gltf.nodes[i].children??[])visit(k);}
 for(const i of scene.nodes){need(!parents.has(i),'scene root parent');visit(i);}
 need(reachable.size===gltf.nodes.length,'all nodes must belong to default scene');
 const sampler=createGlbPoseSampler(bytes);
 try{
  const nodeNames=new Set(sampler.nodes),clipNames=new Set(sampler.clips.map(c=>c.name));
  exactKeys(manifest.rig,['roles'],'rig fields');need(record(manifest.rig.roles)&&own(manifest.rig.roles,'root'),'root role required');
  for(const [role,node] of Object.entries(manifest.rig.roles))need(safeName(role)&&nodeNames.has(node),'unknown rig role '+role);
  const morphs=Object.entries(sampler.morphCounts).map(([name,count])=>{
   const mesh=gltf.meshes[gltf.nodes.find(n=>n.name===name).mesh],names=mesh.extras?.targetNames;
   need(Array.isArray(names)&&names.length===count&&names.every(safeName)&&new Set(names).size===count,'named morph targets '+name);
   return {name,count,primitives:mesh.primitives.length,targets:names.slice()};
  });
  const total=morphs.reduce((s,m)=>s+m.count,0),width=1+16*sampler.nodes.length+total;
  need(total<=LIMITS.morphs&&width<=LIMITS.frameWidth,'frame budget');
  need(record(manifest.motions)&&own(manifest.motions,'idle'),'idle motion required');
  const supported=new Set(['runtime.pause','runtime.resume','runtime.reset']);
  const known=new Set(FMC162_COMMANDS.map(r=>r.name));
  for(const [id,m] of Object.entries(manifest.motions)){
   need(known.has('motion.'+id),'unknown motion '+id);exactKeys(m,['clip','loop'],'motion fields');
   need(clipNames.has(m.clip)&&typeof m.loop==='boolean','motion clip '+id);
   supported.add('motion.'+id);
  }
  need(manifest.motions.idle.loop===true,'idle must loop');
  need(record(manifest.channels),'channels');
  const channels={};
  for(const [id,c] of Object.entries(manifest.channels)){
   need(safeName(id),'channel name');exactKeys(c,['node','target','min','max'],'channel fields');
   const m=morphs.find(x=>x.name===c.node),index=m?.targets.indexOf(c.target)??-1;
   need(index>=0&&finite(c.min)&&finite(c.max)&&c.min>=0&&c.max<=1&&c.min<=c.max,'channel mapping '+id);
   channels[id]={node:c.node,index,min:c.min,max:c.max};
  }
  need(record(manifest.emotions),'emotions');
  for(const [id,e] of Object.entries(manifest.emotions)){
   need(known.has('emotion.'+id)&&record(e),'unknown emotion '+id);
   need(id==='neutral'||Object.keys(e).length>0,'empty emotion '+id);
   for(const [ch,v] of Object.entries(e))need(own(channels,ch)&&finite(v)&&v>=channels[ch].min&&v<=channels[ch].max,'emotion channel '+ch);
   supported.add('emotion.'+id);
  }
  exactKeys(manifest.physics,['tail'],'physics fields');
  if(manifest.physics.tail!==undefined){
   const p=manifest.physics.tail;exactKeys(p,['roles','maxDegrees'],'tail fields');
   need(Array.isArray(p.roles)&&p.roles.length>0&&new Set(p.roles).size===p.roles.length&&p.roles.every(r=>own(manifest.rig.roles,r))&&finite(p.maxDegrees)&&p.maxDegrees>0&&p.maxDegrees<=90,'tail mapping');
   supported.add('physics.tailImpulse');
  }
  need(record(manifest.sockets),'sockets');for(const [id,node] of Object.entries(manifest.sockets))need(safeName(id)&&nodeNames.has(node),'socket mapping '+id);
  // These describe data availability, NOT an assertion of a working generic runtime.
  const layout={version:1,nodes:[...sampler.nodes],morphs:morphs.map(({name,count,primitives})=>({name,count,primitives})),width};
  return immutable({manifest,manifestSHA256:trustedManifestSHA256,assetSHA256:manifest.asset.sha256,layout,channels,declaredCommands:[...supported].sort(),runtimeIntegrated:false});
 }finally{sampler.dispose();}
}
