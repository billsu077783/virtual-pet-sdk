import * as T from 'three';
import { createSculptDragon } from './sculpt-dragon';
import { loadOfflineDragon } from './offline-dragon';
import { MarchingCubes } from 'three/addons/objects/MarchingCubes.js';
type Vec = [number,number,number];
type Blob = { center:Vec; radii:Vec };
type Method = 'parts'|'fusion';
// Common approximate volume from five supplied views. Units and palette are provisional.
const blobs:Blob[]=[
 {center:[0,1.74,.045],radii:[.88,.68,.65]},
 {center:[0,1.49,.13],radii:[.79,.41,.57]},
 {center:[0,.58,-.07],radii:[.62,.55,.51]},
 {center:[0,1.06,-.035],radii:[.46,.34,.40]},
 ...[-1,1].flatMap(s=>[
 {center:[s*.40,.40,.33] as Vec,radii:[.235,.34,.25] as Vec},
 {center:[s*.39,.18,.43] as Vec,radii:[.245,.16,.285] as Vec},
 {center:[s*.49,.32,-.18] as Vec,radii:[.31,.30,.35] as Vec},
 {center:[s*.54,.12,-.15] as Vec,radii:[.28,.12,.31] as Vec}
 ])
];
function smin(a:number,b:number,k:number){const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25;}
function field(x:number,y:number,z:number,method:Method){
 let d=10;
 for(const [i,{center:c,radii:r}] of blobs.entries()){
   const q=Math.hypot((x-c[0])/r[0],(y-c[1])/r[1],(z-c[2])/r[2]);
   const v=(q-1)*Math.min(...r);
   // Preserve paw/haunch separation, but gently join the head and torso.
   d=method==='parts'?Math.min(d,v):smin(d,v,i<4?.075:.035);
 }
 return -d;
}
function frontZ(x:number,y:number,method:Method){
 let previous=1.5;
 for(let z=1.5;z>-.7;z-=.01){
   if(field(x,y,z,method)>=0){
     let lo=z,hi=previous;
     for(let i=0;i<12;i++){const m=(lo+hi)*.5;if(field(x,y,m,method)>=0)lo=m;else hi=m;}
     return (lo+hi)*.5;
   }
   previous=z;
 }
 return null;
}
function model(method:Method){
 const root=new T.Group(),body=new T.Group();root.add(body);
 const skin=new T.MeshStandardMaterial({color:0xb8c9bc,roughness:.66});
 const accent=new T.MeshStandardMaterial({color:0x627b6b,roughness:.64});
 const horn=new T.MeshStandardMaterial({color:0xd7bc91,roughness:.7});
 const belly=new T.MeshStandardMaterial({color:0xe9e4d2,roughness:.78});
 const ink=new T.MeshStandardMaterial({color:0x263931,roughness:.38});
 const white=new T.MeshStandardMaterial({color:0xffffff,roughness:.3});
 const sphere=new T.SphereGeometry(1,32,24);
 const geometries=new Set<T.BufferGeometry>([sphere]);const materials=[skin,accent,horn,belly,ink,white];
 const started=performance.now();
 function mesh(parent:T.Object3D,geo:T.BufferGeometry,mat:T.Material){const m=new T.Mesh(geo,mat);parent.add(m);return m;}
 function ball(parent:T.Object3D,c:Vec,r:Vec,mat=skin){const m=mesh(parent,sphere,mat);m.position.set(...c);m.scale.set(...r);return m;}
 function tube(parent:T.Object3D,points:Vec[],radius:number,mat:T.Material,taper=1){
   const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
   const steps=36,radial=12,geo=new T.TubeGeometry(curve,steps,radius,radial,false);
   if(taper!==1){const attr=geo.attributes.position;const v=new T.Vector3();
    for(let i=0;i<=steps;i++){const c=curve.getPointAt(i/steps),k=1+(taper-1)*i/steps;
     for(let j=0;j<=radial;j++){const idx=i*(radial+1)+j;v.fromBufferAttribute(attr,idx).sub(c).multiplyScalar(k).add(c);attr.setXYZ(idx,v.x,v.y,v.z);}}
    geo.computeVertexNormals();
   }
   geometries.add(geo);return mesh(parent,geo,mat);
 }
 let triangles=0;
 if(method==='parts'){for(const b of blobs)ball(body,b.center,b.radii);}
 else{
   const n=72,scale=1.55,cy=1.35;
   const mc=new MarchingCubes(n,skin,false,false,60000);
   mc.isolation=0;
   for(let z=0;z<n;z++)for(let y=0;y<n;y++)for(let x=0;x<n;x++){
     mc.field[x+y*n+z*n*n]=field((x/n*2-1)*scale,(y/n*2-1)*scale+cy,(z/n*2-1)*scale,method);
   }
   mc.update();
   const count=mc.geometry.drawRange.count;
   if(!Number.isFinite(count)||count<3||count>=180000){mc.geometry.dispose();throw Error('Invalid fused mesh vertex count '+count);}
   const g=new T.BufferGeometry();
   for(const key of ['position','normal']){const a=mc.geometry.getAttribute(key);g.setAttribute(key,new T.BufferAttribute(new Float32Array(a.array.slice(0,count*3)),3));}
   mc.geometry.dispose();g.scale(scale,scale,scale);g.translate(0,cy,0);g.computeBoundingSphere();geometries.add(g);mesh(body,g,skin);
 }
 // Surface-conforming face and chest details for both variants.
 function front(x:number,y:number,offset=.018):Vec{
   const z=frontZ(x,y,method);
   if(z===null)throw Error('Facial detail is outside body volume: '+x+','+y);
   return [x,y,z+offset];
 }
 function line(points:[number,number][],radius:number,mat:T.Material,offset=.021){
   return tube(body,points.map(([x,y])=>front(x,y,offset)),radius,mat);
 }
 const eyes:T.Group[]=[], whiskers:T.Group[]=[];
 for(const sign of [-1,1]){
   const s=sign;
   // Thick rounded ears with a visible inset; no detached wing-like silhouette.
   const ear=ball(body,[s*.80,2.13,-.015],[.265,.19,.14]);ear.rotation.z=s*.52;
   const inner=ball(body,[s*.85,2.15,.092],[.17,.105,.055],belly);inner.rotation.z=s*.52;
   const stem:Vec[]=[[s*.43,2.20,0],[s*.53,2.40,-.005],[s*.60,2.62,-.015],[s*.60,2.85,-.025]];
   tube(body,stem,.155,horn,.78);ball(body,stem[3],[.14,.17,.125],horn);
   for(const [side,height] of [[-1,2.56],[1,2.64]]){
     const end:Vec=[s*.59+side*.23,height+.12,-.025];
     tube(body,[[s*.56,height-.17,0],[s*.59+side*.10,height+.015,-.01],end],.128,horn,.86);ball(body,end,[.108,.135,.105],horn);
   }
   // Large eyes lie in front of the actual A/B surface, not inside the muzzle.
   const eye=new T.Group();eye.position.set(...front(s*.35,1.73,.070));eye.rotation.y=s*.10;body.add(eye);eyes.push(eye);
   ball(eye,[0,0,0],[.155,.168,.056],ink);ball(eye,[-.043,.054,.052],[.031,.035,.012],white);
   const w=new T.Group();w.position.set(...front(s*.61,1.52,.03));body.add(w);whiskers.push(w);
   tube(w,[[0,0,0],[s*.11,-.035,.025],[s*.22,.005,.018],[s*.38,.07,-.12],[s*.38,.14,-.14],[s*.29,.155,-.09]],.032,accent,.94);
   ball(body,front(s*.55,1.55,.026),[.055,.024,.022],accent).rotation.z=-s*.45;
   for(const [x,y,rx,ry] of [[.12,2.02,.037,.052],[.225,2.065,.032,.044]]){
     const m=ball(body,front(s*x,y,.022),[rx,ry,.024],accent);m.rotation.z=s*.45;
   }
   // Three incised-looking toe lines conform to front paw, rather than floating.
   for(const x of [.31,.39,.47])line([[s*x,.18],[s*(x+.012),.115]],.014,accent,.010);
 }
 line([[-.095,1.48],[-.063,1.433],[-.032,1.47],[0,1.44],[.032,1.47],[.063,1.433],[.095,1.48]],.023,ink,.032);
 line([[-.27,2.16],[-.21,2.11],[-.15,2.15],[-.09,2.19],[0,2.12],[.09,2.19],[.15,2.15],[.21,2.11],[.27,2.16]],.019,accent);
 ball(body,front(0,2.01,.022),[.042,.049,.025],accent).rotation.z=Math.PI/4;
 ball(body,front(0,1.91,.023),[.035,.052,.021],accent);
 // Rounded, swept mane tuft and continuous-looking back ridge.
 for(let i=0;i<3;i++){const x=(i-1)*.15;ball(body,[x,2.38,-.08],[.12,.21,.15],accent).rotation.z=-.55;}
 for(let i=0;i<8;i++){const t=i/7;const y=2.24-t*1.86;const z=-.49-.13*Math.sin(t*Math.PI);const crest=ball(body,[0,y,z],[.135,.18,.19],accent);crest.rotation.x=-.27;}
 for(const [y,width] of [[.83,.26],[.68,.29],[.53,.26],[.38,.18]]){
   line([[-width,y],[-width*.5,y-.045],[0,y-.06],[width*.5,y-.045],[width,y]],.020,accent,.022);
 }
 const tail=new T.Group();tail.position.set(.19,.34,-.38);body.add(tail);
 const tailPoints:Vec[]=[[0,0,0],[.32,-.08,-.16],[.68,-.04,-.20],[1.00,.13,-.13],[1.19,.44,-.08],[1.28,.73,-.035]];
 tube(tail,tailPoints,.205,skin,.40);ball(tail,tailPoints[0],[.20,.19,.18],skin);ball(tail,[1.28,.73,-.035],[.085,.095,.083],skin);
 for(let i=0;i<7;i++){const curve=new T.CatmullRomCurve3(tailPoints.map(p=>new T.Vector3(...p)));const q=curve.getPoint(.18+i*.105);const m=ball(tail,[q.x,q.y+.14-i*.009,q.z],[.10-i*.005,.11-i*.005,.09-i*.005],accent);m.rotation.z=-.38;}
 const tip=ball(tail,[1.31,.90,-.035],[.125,.255,.091],accent);tip.rotation.z=-.43;
 const tip2=ball(tail,[1.18,.82,-.035],[.095,.17,.075],accent);tip2.rotation.z=.55;
 const anchor=new T.Group();anchor.name='head';anchor.position.set(0,2.49,.10);body.add(anchor);
 root.traverse(o=>{if(o instanceof T.Mesh){const g=o.geometry;triangles+=(g.index?.count??g.attributes.position.count)/3;}});
 return {root,body,eyes,whiskers,tail,triangles,buildMs:performance.now()-started,dispose(){for(const g of geometries)g.dispose();for(const m of materials)m.dispose();}};
}
export async function createDragonComparison(stages:[HTMLElement,HTMLElement], round:'ab2'|'bc1'|'cd1'|'de1'|'ee2'='ab2'){
 const models=round==='ee2'?await Promise.all([loadOfflineDragon(new URL('models/dragon-e1.glb',document.baseURI).href),loadOfflineDragon(new URL('models/dragon-e2.glb',document.baseURI).href)]):round==='de1'?await Promise.all([loadOfflineDragon(new URL('models/dragon-d1.glb',document.baseURI).href),loadOfflineDragon(new URL('models/dragon-e1.glb',document.baseURI).href)]):round==='cd1'?[createSculptDragon(),await loadOfflineDragon(new URL('models/dragon-d1.glb',document.baseURI).href)]:round==='bc1'?[model('fusion'),createSculptDragon()]:[model('parts'),model('fusion')];
 const views=stages.map((container,i)=>{
   const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
   renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.setClearColor(0xffffff,0);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;
   container.append(renderer.domElement);renderer.domElement.style.cssText='display:block;width:100%;height:100%';
   const scene=new T.Scene();scene.add(models[i].root);scene.add(new T.HemisphereLight(0xffffff,0x9caea3,(round==='de1'||round==='ee2')?1.65:2.3));
   const key=new T.DirectionalLight(0xfff2df,(round==='de1'||round==='ee2')?2.4:3);key.position.set(-3,5,4);scene.add(key);
   const rim=new T.DirectionalLight(0xcce7ff,1.3);rim.position.set(4,2,-3);scene.add(rim);
   if(round==='de1'||round==='ee2'){const fill=new T.DirectionalLight(0xdfeeff,.85);fill.position.set(3,3,5);scene.add(fill);}
   const camera=new T.OrthographicCamera(-1,1,1,-1,.1,30);camera.position.set(0,1.66,7);camera.lookAt(0,round==='cd1'||round==='de1'||round==='ee2'?1.59:1.52,0);
   function resize(){const w=container.clientWidth,h=container.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);const aspect=w/h,half=Math.max(round==='cd1'||round==='de1'||round==='ee2'?1.90:1.85,(round==='cd1'||round==='de1'||round==='ee2'?2.19:1.96)/aspect);camera.left=-half*aspect;camera.right=half*aspect;camera.top=half;camera.bottom=-half;camera.updateProjectionMatrix();}
   const ro=new ResizeObserver(resize);ro.observe(container);resize();return {renderer,scene,camera,ro};
 });
 let yaw=0,action:'idle'|'jump'|'still'='still',time=0,raf=0,last=0,disposed=false,frames=0;
 function draw(now:number){raf=0;if(disposed||document.hidden)return;const dt=last?Math.min(.05,(now-last)/1000):0;last=now;time+=dt;
   const p=Math.min(time/.95,1);const jump=action==='jump'?Math.max(0,Math.sin(p*Math.PI))*.55:0;
   const squash=action==='still'?1:action==='jump'?1+.12*Math.sin(p*2*Math.PI):1+.017*Math.sin(time*3);
   models.forEach((m,i)=>{m.root.rotation.y=yaw;m.root.position.y=jump;m.body.scale.set(1/Math.sqrt(squash),squash,1/Math.sqrt(squash));
     m.tail.rotation.y=action==='still'?0:Math.sin(time*2.8)*.13;
     m.whiskers.forEach((w,j)=>{w.rotation.z=action==='still'?0:Math.sin(time*4+j)*.05;});
     m.eyes.forEach(e=>{e.scale.y=action==='still'?1:1-.96*Math.pow(Math.max(0,Math.cos(time*1.4)),180);});
     views[i].renderer.render(views[i].scene,views[i].camera);
   });frames++;if(action==='jump'&&p===1){action='idle';time=0;}raf=requestAnimationFrame(draw);
 }
 function visibility(){if(raf)cancelAnimationFrame(raf);raf=0;last=0;if(!disposed&&!document.hidden)raf=requestAnimationFrame(draw);}
 document.addEventListener('visibilitychange',visibility);visibility();
 return {rotate(r:number){yaw=r;},play(a:'idle'|'jump'|'still'){action=a;time=0;},stats(){return {frames,models:models.map(m=>({triangles:Math.round(m.triangles),buildMs:Math.round(m.buildMs)}))};},dispose(){if(disposed)return;disposed=true;visibility();document.removeEventListener('visibilitychange',visibility);for(const v of views){v.ro.disconnect();v.renderer.dispose();v.renderer.forceContextLoss();v.renderer.domElement.remove();}for(const m of models)m.dispose();}};
}
