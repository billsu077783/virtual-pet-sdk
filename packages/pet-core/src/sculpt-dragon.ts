import * as T from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
type V = [number,number,number];
// y, horizontal radius, depth radius, center z, center x; calibrated artistic
// blockout from the supplied sitting views, not a metrically reconstructed scan.
type Ring = [number,number,number,number,number];
const silhouette:Ring[]=[
 [0,.008,.008,-.04,0],[.045,.49,.34,-.04,0],[.16,.68,.48,-.055,0],
 [.39,.72,.51,-.07,0],[.65,.66,.50,-.08,0],[.89,.55,.43,-.08,0],
 [1.03,.47,.36,-.055,0],[1.12,.48,.37,-.03,0],
 [1.20,.72,.47,.045,0],[1.32,.95,.57,.075,0],[1.52,1.045,.65,.07,0],
 [1.76,1.025,.66,.035,0],[1.98,.93,.625,-.015,0],
 [2.19,.77,.52,-.045,0],[2.36,.50,.36,-.065,0],
 [2.45,.23,.20,-.075,0],[2.49,.006,.006,-.075,0]
];
function slope(x0:number,x1:number,x2:number,y0:number,y1:number,y2:number){
 const a=(y1-y0)/(x1-x0),b=(y2-y1)/(x2-x1);
 return a*b<=0?0:2*a*b/(a+b);
}
function section(rings:Ring[],y:number):Ring {
 const n=rings.length;let i=0;while(i<n-2&&y>rings[i+1][0])i++;
 const a=rings[i],b=rings[i+1],h=b[0]-a[0],t=T.MathUtils.clamp((y-a[0])/h,0,1);
 const vals=[y];
 for(let j=1;j<5;j++){
   const m0=i? slope(rings[i-1][0],a[0],b[0],rings[i-1][j],a[j],b[j]):(b[j]-a[j])/h;
   const m1=i+2<n?slope(a[0],b[0],rings[i+2][0],a[j],b[j],rings[i+2][j]):(b[j]-a[j])/h;
   vals.push((2*t*t*t-3*t*t+1)*a[j]+(t*t*t-2*t*t+t)*h*m0+(-2*t*t*t+3*t*t)*b[j]+(t*t*t-t*t)*h*m1);
 }
 return vals as Ring;
}
const spow=(x:number,p:number)=>Math.sign(x)*Math.pow(Math.abs(x),p);
function exponent(y:number){return 2+.55*Math.exp(-Math.pow((y-1.51)/.4,2));}
function loft(rings:Ring[],steps=96,sides=64,headShape=false){
 const pos:number[]=[],idx:number[]=[];
 for(let i=0;i<=steps;i++){
   const y=T.MathUtils.lerp(rings[0][0],rings[rings.length-1][0],i/steps),r=section(rings,y);
   const p=2/(headShape?exponent(y):2.25);
   for(let j=0;j<sides;j++){const a=j/sides*Math.PI*2;pos.push(r[4]+r[1]*spow(Math.cos(a),p),y,r[3]+r[2]*spow(Math.sin(a),p));}
 }
 for(let i=0;i<steps;i++)for(let j=0;j<sides;j++){const a=i*sides+j,b=i*sides+(j+1)%sides,c=a+sides,d=b+sides;idx.push(a,c,b,b,c,d);}
 for(const [row,rev] of [[0,true],[steps,false]] as const){
   const r=rings[row===0?0:rings.length-1],center=pos.length/3;pos.push(r[4],r[0],r[3]);
   for(let j=0;j<sides;j++){const a=row*sides+j,b=row*sides+(j+1)%sides;if(rev)idx.push(center,a,b);else idx.push(center,b,a);}
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();return g;
}
function surface(rings:Ring[],x:number,y:number,headShape=false){
 const r=section(rings,y),n=headShape?exponent(y):2.25;
 const q=Math.pow(Math.abs((x-r[4])/Math.max(.0001,r[1])),n);
 return r[3]+r[2]*Math.pow(Math.max(0,1-q),1/n);
}
function swept(points:V[],radius:(t:number)=>[number,number],steps=72,sides=18){
 const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
 const frames=curve.computeFrenetFrames(steps,false),pos:number[]=[],idx:number[]=[];
 for(let i=0;i<=steps;i++){
   const t=i/steps,c=curve.getPointAt(t),r=radius(t),n=frames.normals[i],b=frames.binormals[i];
   for(let j=0;j<sides;j++){const a=j/sides*Math.PI*2,v=c.clone().addScaledVector(n,Math.cos(a)*r[0]).addScaledVector(b,Math.sin(a)*r[1]);pos.push(v.x,v.y,v.z);}
 }
 for(let i=0;i<steps;i++)for(let j=0;j<sides;j++){const a=i*sides+j,b=i*sides+(j+1)%sides,c=a+sides,d=b+sides;idx.push(a,b,c,b,d,c);}
 for(const [row,rev] of [[0,true],[steps,false]] as const){const c=curve.getPointAt(row/steps),k=pos.length/3;pos.push(c.x,c.y,c.z);for(let j=0;j<sides;j++){const a=row*sides+j,b=row*sides+(j+1)%sides;if(rev)idx.push(k,b,a);else idx.push(k,a,b);}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();return g;
}
// Beveled outline solids: deliberate silhouettes, not overlapping spheres.
function roundedShape(shape:T.Shape,depth:number,bevel:number){
 const raw=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelSize:bevel,bevelThickness:bevel,bevelSegments:5,curveSegments:16,steps:1});
 raw.translate(0,0,-depth/2);raw.deleteAttribute('normal');raw.deleteAttribute('uv');
 const smooth=mergeVertices(raw,1e-5);raw.dispose();smooth.computeVertexNormals();return smooth;
}
function antler(){
 const s=new T.Shape();s.moveTo(-.105,0);
 s.bezierCurveTo(-.17,.13,-.22,.21,-.32,.29);s.bezierCurveTo(-.47,.40,-.43,.56,-.30,.57);
 s.bezierCurveTo(-.25,.57,-.21,.54,-.19,.49);s.bezierCurveTo(-.23,.67,-.16,.81,-.035,.83);
 s.bezierCurveTo(.105,.86,.18,.74,.16,.60);s.bezierCurveTo(.24,.70,.36,.68,.40,.58);
 s.bezierCurveTo(.45,.48,.34,.39,.24,.30);s.bezierCurveTo(.15,.20,.13,.08,.105,0);
 s.bezierCurveTo(.045,-.055,-.055,-.055,-.105,0);s.closePath();return s;
}
function earShape(){const s=new T.Shape();s.moveTo(0,-.13);s.bezierCurveTo(.03,.10,.21,.29,.44,.25);s.bezierCurveTo(.61,.22,.47,-.02,.25,-.16);s.bezierCurveTo(.13,-.23,.04,-.22,0,-.13);s.closePath();return s;}
function leafShape(){const s=new T.Shape();s.moveTo(-.10,0);s.bezierCurveTo(-.26,.13,-.19,.32,.00,.45);s.bezierCurveTo(.19,.62,.30,.72,.37,.72);s.bezierCurveTo(.40,.53,.34,.35,.21,.25);s.bezierCurveTo(.31,.31,.36,.20,.27,.10);s.bezierCurveTo(.17,-.01,.01,-.05,-.10,0);s.closePath();return s;}
function diamond(){const s=new T.Shape();s.moveTo(0,.067);s.quadraticCurveTo(.055,.02,.042,-.005);s.quadraticCurveTo(.02,-.045,0,-.072);s.quadraticCurveTo(-.03,-.035,-.045,-.004);s.quadraticCurveTo(-.055,.023,0,.067);s.closePath();return s;}
export function createSculptDragon(){
 const started=performance.now(),root=new T.Group(),body=new T.Group();root.add(body);
 const skin=new T.MeshStandardMaterial({color:0xb8c9bc,roughness:.66});
 const accent=new T.MeshStandardMaterial({color:0x627b6b,roughness:.64});
 const horn=new T.MeshStandardMaterial({color:0xd7bc91,roughness:.7});
 const inner=new T.MeshStandardMaterial({color:0xe9e4d2,roughness:.78});
 const ink=new T.MeshStandardMaterial({color:0x263931,roughness:.38});
 const white=new T.MeshStandardMaterial({color:0xffffff,roughness:.3});
 const mats=[skin,accent,horn,inner,ink,white],geos=new Set<T.BufferGeometry>();
 const sphere=new T.SphereGeometry(1,24,16);
 function add(parent:T.Object3D,g:T.BufferGeometry,m:T.Material){geos.add(g);const o=new T.Mesh(g,m);parent.add(o);return o;}
 function ball(parent:T.Object3D,p:V,r:V,m:T.Material){const o=add(parent,sphere,m);o.position.set(...p);o.scale.set(...r);return o;}
 function stroke(parent:T.Object3D,p:V[],r:number,m:T.Material){return add(parent,swept(p,t=>{const k=.25+.75*Math.sin(Math.PI*Math.pow(t,.65));return [r*k,r*k];},32,10),m);}
 function front(x:number,y:number,offset=.012):V{return [x,y,surface(silhouette,x,y,true)+offset];}
 function mark(p:[number,number][],r:number,m:T.Material){return stroke(body,p.map(([x,y])=>front(x,y,.018)),r,m);}
 add(body,loft(silhouette,120,80,true),skin);
 const eyes:T.Group[]=[],whiskers:T.Group[]=[];
 for(const sign of [-1,1]){
   const s=sign;
   const arm:Ring[]=[
    [.035,.018,.025,.48,s*.60],[.075,.20,.19,.48,s*.60],[.16,.255,.245,.48,s*.56],
    [.30,.245,.23,.41,s*.49],[.49,.20,.20,.34,s*.47],[.68,.16,.17,.27,s*.49],
    [.87,.115,.12,.18,s*.43],[.99,.008,.008,.10,s*.38]];
   const haunch:Ring[]=[[.035,.01,.015,-.19,s*.58],[.075,.21,.28,-.19,s*.58],[.20,.29,.35,-.18,s*.56],[.39,.28,.32,-.19,s*.50],[.60,.18,.21,-.20,s*.45],[.74,.008,.008,-.18,s*.40]];
   add(body,loft(haunch,44,32),skin);add(body,loft(arm,56,40),skin);
   for(const x of [.43,.55,.67]){
     const p:[number,number][]=[[s*x,.09],[s*(x-.015),.145],[s*(x-.025),.19]];
     stroke(body,p.map(([x,y])=>[x,y,surface(arm,x,y)+.009] as V),.018,accent);
   }
   // Ears have a broad triangular outline and an inset inner face.
   const ear=add(body,roundedShape(earShape(),.13,.045),skin);ear.position.set(s*.67,2.15,-.045);ear.scale.x=s;ear.rotation.y=s*.10;
   const inset=add(body,roundedShape(earShape(),.045,.018),inner);inset.position.set(s*.75,2.16,.055);inset.scale.set(s*.64,.62,1);inset.rotation.y=s*.10;
   const a=add(body,roundedShape(antler(),.18,.055),horn);a.position.set(s*.45,2.27,-.025);a.scale.x=s;a.rotation.z=-s*.12;
   const e=new T.Group();e.position.set(...front(s*.405,1.78,.018));e.rotation.y=s*.22;body.add(e);eyes.push(e);
   ball(e,[0,0,0],[.151,.158,.040],ink);ball(e,[-.044,.048,.038],[.020,.021,.009],white);
   const w=new T.Group();w.position.set(...front(s*.66,1.57,.025));body.add(w);whiskers.push(w);
   stroke(w,[[0,0,0],[s*.14,-.06,.015],[s*.25,-.02,-.035],[s*.38,.065,-.12],[s*.52,.105,-.24],[s*.53,.20,-.32],[s*.44,.245,-.35],[s*.35,.19,-.28]],.034,accent);
   mark([[s*.56,1.60],[s*.61,1.57],[s*.65,1.56]],.019,accent);
   for(const [x,y,angle] of [[.11,2.14,.35],[.22,2.20,.50]]){
     const m=add(body,roundedShape(diamond(),.012,.012),accent);m.position.set(...front(s*x,y,.017));m.rotation.z=-s*angle;m.scale.set(.72,.75,1);
   }
 }
 // Reference forehead: curved arch, paired curved strokes and pointed central mark.
 mark([[-.30,2.29],[-.24,2.22],[-.18,2.20],[-.11,2.28],[-.04,2.21],[0,2.18],[.04,2.21],[.11,2.28],[.18,2.20],[.24,2.22],[.30,2.29]],.024,accent);
 for(const y of [2.08,1.98]){const m=add(body,roundedShape(diamond(),.012,.009),accent);m.position.set(...front(0,y,.017));m.scale.set(y===2.08?.8:.64,y===2.08?.8:.70,1);}
 mark([[-.10,1.56],[-.065,1.51],[-.033,1.55],[0,1.52],[.033,1.55],[.065,1.51],[.10,1.56]],.026,ink);
 for(const [y,w] of [[.96,.30],[.79,.34],[.62,.31],[.45,.25]])mark([[-w,y],[-w*.48,y-.055],[0,y-.071],[w*.48,y-.055],[w,y]],.025,accent);
 // Connected scalloped dorsal fin, not a string of balls. A bevelled side-profile
 // crest follows the same depth profile as the body, with a break at the neck.
 function crest(y0:number,y1:number,lobes:number,height:number){
   const sh=new T.Shape();
   const back=(y:number)=>{const r=section(silhouette,y);return -(r[3]-r[2])-.028;};
   sh.moveTo(back(y0),y0);
   for(let i=1;i<=36;i++){const y=T.MathUtils.lerp(y0,y1,i/36);sh.lineTo(back(y),y);}
   for(let i=1;i<=lobes*14;i++){const t=i/(lobes*14),y=T.MathUtils.lerp(y1,y0,t),h=height*(.24+.76*Math.pow(Math.sin(t*lobes*Math.PI)**2,.6))*Math.sin(Math.PI*t)**.34;sh.lineTo(back(y)+h,y);}
   sh.closePath();const m=add(body,roundedShape(sh,.095,.034),accent);m.rotation.y=Math.PI/2;
 }
 crest(1.27,2.44,5,.18);crest(.15,1.12,4,.15);
 // Three swept, connected tufts at crown.
 const tuft=new T.Shape();tuft.moveTo(-.38,-.06);tuft.bezierCurveTo(-.25,.10,-.18,.25,-.02,.25);tuft.quadraticCurveTo(.02,.23,-.05,.12);tuft.bezierCurveTo(.06,.26,.22,.31,.27,.26);tuft.quadraticCurveTo(.28,.20,.16,.10);tuft.quadraticCurveTo(.40,.17,.36,.06);tuft.quadraticCurveTo(.29,-.09,-.38,-.06);tuft.closePath();
 const tuftMesh=add(body,roundedShape(tuft,.22,.04),accent);tuftMesh.position.set(0,2.43,-.10);
 // Wide rear-rooted, tapered tail. Its curve sweeps around the body in 3D.
 const tail=new T.Group();tail.position.set(.12,.25,-.43);body.add(tail);
 const points:V[]=[[0,0,0],[.36,-.06,-.12],[.71,-.035,-.20],[1.05,.09,-.12],[1.34,.39,-.03],[1.49,.77,.025]];
 add(tail,swept(points,t=>[.22*(1-t)+.055*t,.18*(1-t)+.045*t],72,24),skin);
 const tailCurve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
 const crestPoints:V[]=[];for(let i=0;i<=14;i++){const t=.04+.84*i/14,p=tailCurve.getPointAt(t);crestPoints.push([p.x,p.y+.145*(1-t)+.055*t,p.z]);}
 add(tail,swept(crestPoints,t=>[.055*(1-.5*t),(.055+.045*Math.pow(Math.sin(t*6*Math.PI),2))*(1-.6*t)],84,12),accent);
 const leaf=add(tail,roundedShape(leafShape(),.11,.045),accent);leaf.position.set(1.46,.68,.025);leaf.rotation.z=-.12;leaf.scale.set(.68,.68,.9);
 const anchor=new T.Group();anchor.name='head';anchor.position.set(0,2.53,.12);body.add(anchor);
 let triangles=0;root.traverse(o=>{if(o instanceof T.Mesh)triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;});
 return {root,body,eyes,whiskers,tail,triangles,buildMs:performance.now()-started,dispose(){for(const g of geos)g.dispose();for(const m of mats)m.dispose();}};
}
