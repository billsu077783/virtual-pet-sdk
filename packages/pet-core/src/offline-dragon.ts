import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
export async function loadOfflineDragon(url:string){
 const started=performance.now();
 const {scene}=await new GLTFLoader().loadAsync(url);
 const root=new T.Group(),body=new T.Group();root.add(body);body.add(scene);
 root.updateMatrixWorld(true);
 const groups=(names:string[],pivot?:T.Vector3)=>{
   const objects=names.map(name=>{const o=scene.getObjectByName(name);if(!o)throw Error('D1 missing '+name);return o;});
   const g=new T.Group();
   const bounds=new T.Box3();for(const o of objects)bounds.union(new T.Box3().setFromObject(o));
   g.position.copy(pivot??bounds.getCenter(new T.Vector3()));body.add(g);g.updateMatrixWorld(true);
   for(const o of objects)g.attach(o);
   return g;
 };
 const eyes=['L','R'].map(s=>groups(['eye_'+s,'eye_glint_'+s]));
 const whiskers=['L','R'].map(s=>groups(['whisker_'+s]));
 const tail=groups(['tail_skin','tail_crest','tail_tip'],/dragon-e[12]\.glb/.test(url)?new T.Vector3(.23,.28,-.63):new T.Vector3(.24,.32,-.68));
 const anchor=new T.Group();anchor.name='head';anchor.position.set(0,/dragon-e[12]\.glb/.test(url)?2.53:2.57,.12);body.add(anchor);
 const geos=new Set<T.BufferGeometry>(),materials=new Set<T.Material>();let triangles=0;
 root.traverse(o=>{if(o instanceof T.Mesh){geos.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m);triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;}});
 return {root,body,eyes,whiskers,tail,triangles,buildMs:performance.now()-started,dispose(){for(const g of geos)g.dispose();for(const m of materials)m.dispose();}};
}
