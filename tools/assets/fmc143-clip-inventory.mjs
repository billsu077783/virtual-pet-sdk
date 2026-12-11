// Read-only inventory for the two pinned private GLBs, never a deletion policy.
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {verifyFmcAsset} from '../../packages/pet-core/src/fmc/fmc143-asset-profile.mjs';
import {createFmcActionCatalog} from '../../packages/pet-core/src/fmc/fmc140-action-catalog.mjs';
import {POSTURES,createPosturePlan} from '../../packages/pet-core/src/fmc/fmc141-posture.mjs';
import {CROSSFADE_CLIPS} from '../../packages/pet-core/src/fmc/fmc135-motion.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
export async function inventory(bytes,profile){
 const digest=await verifyFmcAsset(bytes,profile),n=bytes.readUInt32LE(12),j=JSON.parse(bytes.toString('utf8',20,20+n)),bin=28+n;
 if(j.extensionsUsed?.length||j.extensionsRequired?.length||j.buffers.length!==1)throw Error('unsupported resource graph');
 const anims=j.animations,clips=anims.map(a=>({name:a.name,duration:Math.max(...a.samplers.map(s=>j.accessors[s.input].max[0]))}));
 const named=new Map(),mark=(name,reason)=>{if(!clips.some(c=>c.name===name))throw Error('missing dependency '+name);if(!named.has(name))named.set(name,new Set());named.get(name).add(reason);};
 const catalog=createFmcActionCatalog(clips.map(c=>c.name));for(const a of catalog.actions)if(a.available)mark(a.clip,'semantic:'+a.id);
 for(const name of CROSSFADE_CLIPS)mark(name,'crossfade');
 for(const id of POSTURES){const p=createPosturePlan(id,clips);for(const s of p.segments)mark(s.clip,'posture:'+id);mark(p.at(p.duration).clip,'posture:'+id);}
 const viewBytes=i=>{const v=j.bufferViews[i];return bytes.subarray(bin+(v.byteOffset??0),bin+(v.byteOffset??0)+v.byteLength);};
 // Animation accessors here are dense float arrays; normalize by element bytes,
 // not bufferView identity or clip name. Do not equate different interpolation.
 const accessSig=i=>{const a=j.accessors[i];if(a.sparse||a.componentType!==5126||a.bufferView===undefined||!['SCALAR','VEC3','VEC4'].includes(a.type))throw Error('unsupported animation accessor '+i);const size={SCALAR:4,VEC3:12,VEC4:16}[a.type],v=j.bufferViews[a.bufferView],raw=viewBytes(a.bufferView),off=a.byteOffset??0,stride=v.byteStride??size;const h=createHash('sha256');for(let k=0;k<a.count;k++)h.update(raw.subarray(off+k*stride,off+k*stride+size));return [a.type,a.count,h.digest('hex')];};
 const cache=new Map(),sig=i=>{if(!cache.has(i))cache.set(i,accessSig(i));return cache.get(i);};
 const signatures=new Map(),clipRows=anims.map((a,i)=>{const channels=a.channels.map(c=>{const s=a.samplers[c.sampler];return JSON.stringify([c.target.node,c.target.path,s.interpolation??'LINEAR',sig(s.input),sig(s.output)]);}).sort();const hash=sha(JSON.stringify(channels));if(!signatures.has(hash))signatures.set(hash,[]);signatures.get(hash).push(a.name);return {name:a.name,duration:clips[i].duration,channels:a.channels.length,signature:hash,requiredBy:[...(named.get(a.name)??[])],status:named.has(a.name)?'named-runtime-dependency':'historical-raw-playback-retained'};});
 const base=new Set();for(const m of j.meshes)for(const p of m.primitives){for(const x of Object.values(p.attributes))base.add(x);if(p.indices!==undefined)base.add(p.indices);for(const t of p.targets??[])for(const x of Object.values(t))base.add(x);}for(const s of j.skins)if(s.inverseBindMatrices!==undefined)base.add(s.inverseBindMatrices);
 const refs=selected=>{const a=new Set(base);for(const clip of selected)for(const s of clip.samplers){a.add(s.input);a.add(s.output);}const views=new Set(j.images.map(i=>i.bufferView));for(const i of a){const x=j.accessors[i];if(x.bufferView!==undefined)views.add(x.bufferView);if(x.sparse){views.add(x.sparse.indices.bufferView);views.add(x.sparse.values.bufferView);}}return {a,views};};
 const all=refs(anims),minimum=refs(anims.filter(a=>named.has(a.name)));const exclusiveViews=[...all.views].filter(i=>!minimum.views.has(i));
 return {profile,digest,totalClips:anims.length,namedDependencies:named.size,otherClips:anims.length-named.size,exactTrackDuplicateGroups:[...signatures.values()].filter(g=>g.length>1),namedOnlyHypothesis:{exclusiveAccessors:all.a.size-minimum.a.size,exclusiveViews:exclusiveViews.length,exclusivePayloadBytes:exclusiveViews.reduce((sum,i)=>sum+j.bufferViews[i].byteLength,0),warning:'Not removable yet: raw clip playback, unique historical capability, visual and migration gates remain. Excludes JSON and alignment savings.'},clips:clipRows};
}
if(process.argv[2]){const result=await inventory(await readFile(process.argv[2]),process.argv[3]??'fmc140');await writeFile(process.argv[4],JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify({...result,clips:undefined},null,2));}
