"""CPU orthographic base-color diagnostic, not PBR; renders neutral and gaze extremes."""
from prepare_eye_structure_v55 import *
from scipy.spatial.transform import Rotation
from PIL import Image,ImageDraw
import io
S=450; extent=.84; center=np.array([0,.21,.66]);scale=S/extent
parser=argparse.ArgumentParser();parser.add_argument('source',type=Path);parser.add_argument('candidate',type=Path);parser.add_argument('output',type=Path);args=parser.parse_args();src=args.source;dst=args.candidate;args.output.mkdir(parents=True,exist_ok=True)
j,b=parse(src.read_bytes());k,bb=parse(dst.read_bytes());im=j['bufferViews'][j['images'][0]['bufferView']];tex=np.asarray(Image.open(io.BytesIO(b[im.get('byteOffset',0):im.get('byteOffset',0)+im['byteLength']])).convert('RGB'));texH,texW=tex.shape[:2]
def prim(j,b,mesh,i):
 p=j['meshes'][mesh]['primitives'][i];a=p['attributes'];return get(j,b,a['POSITION']).astype(float),get(j,b,p['indices']).reshape(-1,3),get(j,b,a['TEXCOORD_0']) if 'TEXCOORD_0' in a else None
ib=get(j,b,j['skins'][0]['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1);hp=np.linalg.inv(ib[4])[:3,3];eye_centers=[np.linalg.inv(ib[i])[:3,3] for i in [25,26]]
def render(parts,view):
 rot=Rotation.from_euler('y',view,degrees=True);rgb=np.full((S,S,3),236,np.uint8);dep=np.full((S,S),-np.inf);label=np.zeros((S,S),np.uint8)
 for p,f,uv,kind in parts:
  q=rot.apply(p-center);q[:,:2]*=scale;q[:,0]+=S/2;q[:,1]=S/2-q[:,1];t=q[f];valid=(t[:,:,0].max(1)>=0)&(t[:,:,0].min(1)<S)&(t[:,:,1].max(1)>=0)&(t[:,:,1].min(1)<S)
  for tri in f[valid]:
   a,c,d=q[tri];minx,maxx=max(0,int(np.floor(min(a[0],c[0],d[0])))),min(S-1,int(np.ceil(max(a[0],c[0],d[0]))));miny,maxy=max(0,int(np.floor(min(a[1],c[1],d[1])))),min(S-1,int(np.ceil(max(a[1],c[1],d[1]))));u=c-a;v=d-a;den=u[0]*v[1]-u[1]*v[0]
   if abs(den)<1e-8:continue
   Y,X=np.mgrid[miny:maxy+1,minx:maxx+1];dx=X+.5-a[0];dy=Y+.5-a[1];r=(dx*v[1]-dy*v[0])/den;s=(u[0]*dy-u[1]*dx)/den;z=a[2]+r*u[2]+s*v[2];ok=(r>=-1e-7)&(s>=-1e-7)&(r+s<=1+1e-7)&(z>dep[Y,X]);
   if not ok.any():continue
   iy,ix=Y[ok],X[ok];dep[iy,ix]=z[ok];label[iy,ix]=kind
   if uv is not None:
    aa,cc,dd=uv[tri];t=aa+r[ok,None]*(cc-aa)+s[ok,None]*(dd-aa);rgb[iy,ix]=tex[np.clip((t[:,1]*texH).astype(int),0,texH-1),np.clip((t[:,0]*texW).astype(int),0,texW-1)]
   else:rgb[iy,ix]=[53,72,70]
 return rgb,label
base=[(*prim(j,b,0,0),1)]
new=[(*prim(k,bb,0,0),1)]
def parts(angle):
 r=Rotation.from_euler('y',angle,degrees=True);p=list(new)
 for n,c in zip([31,33],eye_centers):
  mesh=k['nodes'][n]['mesh']
  for i in [0,1]:
   pos,faces,uv=prim(k,bb,mesh,i);p.append((r.apply(pos)+c,faces,uv,2 if i==0 else 3))
 for n in [32,34]:
  pos,faces,uv=prim(k,bb,k['nodes'][n]['mesh'],0);p.append((pos+hp,faces,uv,4))
 return p
canvas=Image.new('RGB',(S*4,S*3+42),'white');d=ImageDraw.Draw(canvas);report=[]
for i,t in enumerate(['V5.4 neutral','V5.5 neutral','V5.5 gaze -10','V5.5 gaze +10']):d.text((i*S+8,12),t,fill='black')
for row,view in enumerate([0,-35,35]):
 a,la=render(base,view);canvas.paste(Image.fromarray(a),(0,row*S+42));
 for col,angle in enumerate([0,-10,10],1):
  q,l=render(parts(angle),view);canvas.paste(Image.fromarray(q),(col*S,row*S+42));report.append({'viewDegrees':view,'gazeDegrees':angle,'visibleRearCapPixels':int((l==3).sum()),'visibleSocketPixels':int((l==4).sum()),'neutralChangedPixels':int((np.max(abs(a.astype(int)-q.astype(int)),axis=2)>8).sum()) if angle==0 else None})
canvas.save(args.output/'eye-structure-projection.png');(args.output/'projection-report.json').write_text(json.dumps(report,indent=2));print(json.dumps(report,indent=2))
