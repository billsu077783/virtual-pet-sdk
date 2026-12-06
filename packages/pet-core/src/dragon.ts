import * as T from 'three';
export function createDragon() {
  const root=new T.Group(), body=new T.Group(); root.add(body);
  const green=new T.MeshStandardMaterial({color:0x92c9a8,roughness:.48});
  const cream=new T.MeshStandardMaterial({color:0xffe8bf,roughness:.65});
  const dark=new T.MeshStandardMaterial({color:0x253b36,roughness:.22});
  const white=new T.MeshStandardMaterial({color:0xffffff,roughness:.25});
  const pink=new T.MeshStandardMaterial({color:0xf0a39d,roughness:.8});
  const sphere=new T.SphereGeometry(1,32,24);
  const cone=new T.ConeGeometry(.13,.32,24);
  function ellipsoid(parent:T.Object3D,mat:T.Material,xyz:[number,number,number],scale:[number,number,number]) {
    const m=new T.Mesh(sphere,mat); m.position.set(...xyz);m.scale.set(...scale);parent.add(m);return m;
  }
  ellipsoid(body,green,[0,.64,0],[.61,.65,.52]);
  ellipsoid(body,cream,[0,.57,.35],[.43,.48,.22]);
  const head=new T.Group();head.position.set(0,1.43,.12);body.add(head);
  ellipsoid(head,green,[0,0,0],[.74,.63,.59]);
  ellipsoid(head,green,[0,-.15,.41],[.38,.25,.27]);
  const eyes:T.Group[]=[];
  for(const s of [-1,1]) {
    const horn=new T.Mesh(cone,cream);horn.position.set(s*.42,.61,-.07);horn.rotation.z=-s*.28;head.add(horn);
    const eye=new T.Group();eye.position.set(s*.29,.07,.51);head.add(eye);eyes.push(eye);
    ellipsoid(eye,dark,[0,0,0],[.105,.145,.065]);ellipsoid(eye,white,[-.026,.045,.057],[.028,.032,.014]);
    ellipsoid(head,pink,[s*.47,-.13,.42],[.105,.049,.035]);
  }
  const smile=new T.Mesh(new T.TorusGeometry(.105,.018,8,24,Math.PI),dark);smile.rotation.z=Math.PI;smile.position.set(0,-.17,.666);head.add(smile);
  const legs:T.Group[]=[],arms:T.Group[]=[],wings:T.Group[]=[];
  for(const s of [-1,1]) {
    const leg=new T.Group();leg.position.set(s*.31,.28,.12);body.add(leg);legs.push(leg);ellipsoid(leg,green,[0,-.13,.12],[.25,.17,.32]);
    const arm=new T.Group();arm.position.set(s*.48,.79,.1);body.add(arm);arms.push(arm);ellipsoid(arm,green,[s*.08,-.18,.04],[.17,.28,.19]);
    const wing=new T.Group();wing.position.set(s*.43,.98,-.36);body.add(wing);wings.push(wing);const blade=ellipsoid(wing,green,[s*.2,.1,-.04],[.3,.37,.09]);blade.rotation.z=-s*.43;
  }
  const tail=new T.Group();tail.position.set(0,.45,-.42);body.add(tail);
  for(let i=0;i<6;i++){const q=i/5,r=.23*(1-q)+.055*q;ellipsoid(tail,green,[.38*q,.12*q+.28*q*q,-.17-i*.105],[r,r,r*1.22]);}
  return {root,body,head,eyes,legs,arms,wings,tail,dispose(){sphere.dispose();cone.dispose();smile.geometry.dispose();for(const m of [green,cream,dark,white,pink])m.dispose();}};
}
