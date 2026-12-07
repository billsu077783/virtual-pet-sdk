import * as T from 'three';
import { MarchingCubes } from 'three/addons/objects/MarchingCubes.js';
type Vec = [number,number,number];
type Blob = { center:Vec; radii:Vec };
type Method = 'parts'|'fusion';
// Common approximate volume from five supplied views. Units and palette are provisional.
const blobs:Blob[]=[
 {center:[0,1.67,.04],radii:[.89,.61,.63]},
 {center:[0,1.48,.22],radii:[.83,.40,.56]},
 {center:[0,.59,-.07],radii:[.57,.56,.48]},
 {center:[0,1.04,-.02],radii:[.40,.35,.39]},
 ...[-1,1].flatMap(s=>[
 {center:[s*.41,.39,.28] as Vec,radii:[.23,.35,.25] as Vec},
 {center:[s*.43,.17,.39] as Vec,radii:[.25,.15,.29] as Vec},
 {center:[s*.43,.35,-.21] as Vec,radii:[.29,.29,.37] as Vec},
 {center:[s*.48,.13,-.17] as Vec,radii:[.28,.12,.32] as Vec}
 ])
];
function smin(a:number,b:number,k:number){const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25;}
function field(x:number,y:number,z:number){
 let d=10;
 for(const {center:c,radii:r} of blobs){
   const q=Math.hypot((x-c[0])/r[0],(y-c[1])/r[1],(z-c[2])/r[2]);
   d=smin(d,(q-1)*Math.min(...r),.14);
 }
 return -d;
}
function model(method:Method){
 const root=new T.Group(),body=new T.Group();root.add(body);
 const skin=new T.MeshStandardMaterial({color:0xc6d3c7,roughness:.72});
 const accent=new T.MeshStandardMaterial({color:0x6d8475,roughness:.6});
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
   const n=56,scale=1.40,cy=1.20;
   const mc=new MarchingCubes(n,skin,false,false,60000);
   mc.isolation=0;
   for(let z=0;z<n;z++)for(let y=0;y<n;y++)for(let x=0;x<n;x++){
     mc.field[x+y*n+z*n*n]=field((x/n*2-1)*scale,(y/n*2-1)*scale+cy,(z/n*2-1)*scale);
   }
   mc.update();
   const count=mc.geometry.drawRange.count;
   if(!Number.isFinite(count)||count<3||count>=180000){mc.geometry.dispose();throw Error('Invalid fused mesh vertex count '+count);}
   const g=new T.BufferGeometry();
   for(const key of ['position','normal']){const a=mc.geometry.getAttribute(key);g.setAttribute(key,new T.BufferAttribute(new Float32Array(a.array.slice(0,count*3)),3));}
   mc.geometry.dispose();g.scale(scale,scale,scale);g.translate(0,cy,0);g.computeBoundingSphere();geometries.add(g);mesh(body,g,skin);
 }
 // Face, antlers, ears and dorsal ridges are identical for both surface methods.
 const eyes:T.Group[]=[], whiskers:T.Group[]=[];
 for(const s of [-1,1]){
   const ear=ball(body,[s*.80,1.99,-.02],[.24,.16,.12]);ear.rotation.z=s*.58;
   const inner=ball(body,[s*.85,2.00,.07],[.15,.09,.055],belly);inner.rotation.z=s*.58;
   const stem:Vec[]=[[s*.49,2.06,0],[s*.59,2.28,0],[s*.62,2.53,-.015],[s*.60,2.70,-.02]];
   tube(body,stem,.12,horn,.82);ball(body,stem[3],[.105,.125,.105],horn);
   for(const [side,height] of [[-1,2.43],[1,2.48]]){
     const end:Vec=[s*.62+side*.21,height+.12,-.025];tube(body,[[s*.61,height-.17,0],[s*.62+side*.11,height+.015,-.01],end],.105,horn,.85);ball(body,end,[.09,.11,.09],horn);
   }
   const eye=new T.Group();eye.position.set(s*.33,1.61,.585);body.add(eye);eyes.push(eye);
   ball(eye,[0,0,0],[.125,.138,.065],ink);ball(eye,[-.032,.042,.056],[.027,.027,.015],white);
   const w=new T.Group();w.position.set(s*.52,1.42,.59);body.add(w);whiskers.push(w);
   tube(w,[[0,0,0],[s*.16,-.025,.01],[s*.32,.055,-.03],[s*.49,.12,-.09],[s*.45,.25,-.12],[s*.31,.20,-.06]],.035,accent,.85);
   ball(body,[s*.53,1.48,.59],[.060,.027,.022],accent);
   for(let i=0;i<2;i++)ball(body,[s*(.13+i*.075),1.99-i*.075,.60],[.035,.046,.022],accent);
   for(let i=0;i<2;i++)tube(body,[[s*(.37+i*.09),.17,.62],[s*(.37+i*.09),.095,.64]],.017,accent);
 }
 for(const s of [-1,1])tube(body,[[0,1.43,.795],[s*.05,1.37,.78],[s*.10,1.43,.77]],.023,ink);
 ball(body,[0,1.86,.646],[.038,.058,.021],accent);
 for(let i=0;i<3;i++){const x=(i-1)*.14;ball(body,[x,2.22,-.12],[.12,.18,.15],accent).rotation.z=-.3;}
 for(let i=0;i<7;i++){const t=i/6;ball(body,[0,2.10-t*1.55,-.48+.08*t],[.13,.13,.16],accent);}
 for(let i=0;i<3;i++){const y=.75-i*.14;const z=.37-i*.018;tube(body,[[-.24,y,z],[-.13,y-.045,z+.035],[0,y-.06,z+.045],[.13,y-.045,z+.035],[.24,y,z]],.025,accent);}
 const tail=new T.Group();tail.position.set(.18,.36,-.40);body.add(tail);
 const tailPoints:Vec[]=[[0,0,0],[.34,-.02,-.15],[.70,.02,-.19],[.98,.19,-.12],[1.15,.48,-.10],[1.20,.69,-.05]];
 tube(tail,tailPoints,.16,skin,.37);ball(tail,[1.20,.73,-.05],[.072,.10,.07],skin);
 for(let i=1;i<5;i++){const p=tailPoints[i];ball(tail,[p[0],p[1]+.14,p[2]],[.075,.10,.065],accent);}
 const tip=ball(tail,[1.23,.84,-.05],[.11,.24,.075],accent);tip.rotation.z=-.43;
 const tip2=ball(tail,[1.13,.76,-.05],[.085,.14,.065],accent);tip2.rotation.z=.55;
 const anchor=new T.Group();anchor.name='head';anchor.position.set(0,2.34,.10);body.add(anchor);
 root.traverse(o=>{if(o instanceof T.Mesh){const g=o.geometry;triangles+=(g.index?.count??g.attributes.position.count)/3;}});
 return {root,body,eyes,whiskers,tail,triangles,buildMs:performance.now()-started,dispose(){for(const g of geometries)g.dispose();for(const m of materials)m.dispose();}};
}
export function createDragonComparison(stages:[HTMLElement,HTMLElement]){
 const models=[model('parts'),model('fusion')];
 const views=stages.map((container,i)=>{
   const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
   renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.setClearColor(0xffffff,0);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;
   container.append(renderer.domElement);renderer.domElement.style.cssText='display:block;width:100%;height:100%';
   const scene=new T.Scene();scene.add(models[i].root);scene.add(new T.HemisphereLight(0xffffff,0x798e86,2.3));
   const key=new T.DirectionalLight(0xfff2df,3);key.position.set(-3,5,4);scene.add(key);
   const rim=new T.DirectionalLight(0xcce7ff,1.3);rim.position.set(4,2,-3);scene.add(rim);
   const camera=new T.OrthographicCamera(-1,1,1,-1,.1,30);camera.position.set(.02,1.8,7);camera.lookAt(.12,1.35,0);
   function resize(){const w=container.clientWidth,h=container.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);const aspect=w/h,half=Math.max(1.65,1.7/aspect);camera.left=-half*aspect;camera.right=half*aspect;camera.top=half;camera.bottom=-half;camera.updateProjectionMatrix();}
   const ro=new ResizeObserver(resize);ro.observe(container);resize();return {renderer,scene,camera,ro};
 });
 let yaw=0,action:'idle'|'jump'|'still'='idle',time=0,raf=0,last=0,disposed=false,frames=0;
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
