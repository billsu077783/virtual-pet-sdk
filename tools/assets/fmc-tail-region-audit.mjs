// Regional tail strain diagnostic over evaluated glTF positions. Fixed masks
// from skin weights, not reclassified by each pose; no collision or visual admission.
export const TAIL_REGIONS=Object.freeze(['tail_base','tail_mid','tail_bend','tail_tip','junction','other']);
const segments=TAIL_REGIONS.slice(0,4);
export function buildTailRegions(primitives,nodes){
 if(!Array.isArray(primitives)||!Array.isArray(nodes))throw Error('Missing geometry');
 return primitives.map(pr=>{
  const labels=new Map(),coverage=Object.fromEntries(TAIL_REGIONS.map(n=>[n,0]));
  for(const v of pr.referenced){
   const w=Object.fromEntries(segments.map(n=>[n,0]));
   if(pr.skin)for(let k=0;k<4;k++){
    const node=nodes[pr.skin.joints[pr.joints[v*4+k]]],weight=pr.weights[v*4+k];
    if(!node||!Number.isFinite(weight)||weight<0)throw Error('Invalid skin region input');
    if(segments.includes(node.name))w[node.name]+=weight;
   }
   const sum=segments.reduce((a,n)=>a+w[n],0),dominant=segments.reduce((a,b)=>w[a]>=w[b]?a:b);
   const label=sum<=1e-6?'other':sum>=.85&&w[dominant]>=.85?dominant:'junction';
   labels.set(v,label);coverage[label]++;
  }
  const edgeGroups=Object.fromEntries(TAIL_REGIONS.map(n=>[n,[]]));
  for(let i=0;i<pr.edges.length;i+=2){
   const a=pr.edges[i],b=pr.edges[i+1],x=labels.get(a),y=labels.get(b);
   if(!x||!y)throw Error('Unreferenced edge');
   edgeGroups[x===y?x:'junction'].push(a,b);
  }
  return {labels,coverage,edgeGroups};
 });
}
const len=(p,a,b)=>Math.hypot(p[a*3]-p[b*3],p[a*3+1]-p[b*3+1],p[a*3+2]-p[b*3+2]);
export function compareTailRegions(regions,base,current){
 if(base.surfaces.length!==regions.length||current.surfaces.length!==regions.length)throw Error('Surface count mismatch');
 const report=Object.fromEntries(TAIL_REGIONS.map(n=>[n,{vertices:0,edges:0,skipped:0,compressed:0,extended:0,minRatio:null,maxRatio:null,maxDisplacement:0,minHeight:null}]));
 for(const [k,r] of regions.entries()){
  const a=base.surfaces[k],b=current.surfaces[k];
  if(a.length!==b.length)throw Error('Surface size mismatch');
  for(const [v,n] of r.labels){
   const m=report[n],i=v*3,d=Math.hypot(b[i]-a[i],b[i+1]-a[i+1],b[i+2]-a[i+2]);
   if(!Number.isFinite(d)||!Number.isFinite(b[i+1]))throw Error('Invalid evaluated vertex');
   m.vertices++;m.maxDisplacement=Math.max(m.maxDisplacement,d);m.minHeight=m.minHeight===null?b[i+1]:Math.min(m.minHeight,b[i+1]);
  }
  for(const n of TAIL_REGIONS){
   const m=report[n],e=r.edgeGroups[n];
   for(let i=0;i<e.length;i+=2){
    const l=len(a,e[i],e[i+1]),r=len(b,e[i],e[i+1]);
    if(!Number.isFinite(l)||!Number.isFinite(r))throw Error('Invalid evaluated edge');
    if(l<=1e-12){m.skipped++;continue;}
    const q=r/l;m.edges++;if(q<.5)m.compressed++;if(q>2)m.extended++;
    m.minRatio=m.minRatio===null?q:Math.min(m.minRatio,q);m.maxRatio=m.maxRatio===null?q:Math.max(m.maxRatio,q);
   }
  }
 }
 return report;
}
