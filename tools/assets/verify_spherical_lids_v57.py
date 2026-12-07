"""CPU exterior + aperture + eyes + morph lid depth projection; not PBR or exhaustive collision."""
from prepare_spherical_lids_v57 import *
from scipy.spatial.transform import Rotation
from PIL import Image,ImageDraw
import io
S=320; extent=.84; center=np.array([0,.21,.66]);scale=S/extent

def load(path):
 j,b=parse(path.read_bytes());ids=j['skins'][0]['joints'];ib=get(j,b,j['skins'][0]['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1);hp=np.linalg.inv(ib[ids.index(5)])[:3,3];eyes=[np.linalg.inv(ib[ids.index(n)])[:3,3] for n in (29,30)]
 def prim(mi,i,shift,kind,amount=0):
  pr=j['meshes'][mi]['primitives'][i];a=pr['attributes'];p=get(j,b,a['POSITION']).astype(float);f=get(j,b,pr['indices']).reshape(-1,3);uv=get(j,b,a['TEXCOORD_0']) if 'TEXCOORD_0' in a else None;tex=None;color=None
  mat=j['materials'][pr['material']]['pbrMetallicRoughness'];t=mat.get('baseColorTexture');
  if t is not None:
   im=j['bufferViews'][j['images'][j['textures'][t['index']]['source']]['bufferView']];tex=np.asarray(Image.open(io.BytesIO(b[im.get('byteOffset',0):im.get('byteOffset',0)+im['byteLength']])).convert('RGB'))
  if 'COLOR_0' in a:color=get(j,b,a['COLOR_0']);
  if amount:
   t=amount*4;ix=min(3,int(t));alpha=t-ix
   if ix:p+=(1-alpha)*get(j,b,pr['targets'][ix-1]['POSITION'])
   p+=alpha*get(j,b,pr['targets'][ix]['POSITION'])
  return p+shift,f,uv,tex,color,kind
 fixed=[prim(0,0,0,1)]+[prim(mi,i,hp,3+i) for mi in (4,6) for i in (0,1)]
 def moving(yaw,pitch,amounts):
  R=Rotation.from_euler('yx',[yaw,pitch],degrees=True);out=[]
  for si,mi in enumerate((3,5)):
   p,*rest=prim(mi,0,0,5+si);out.append((R.apply(p)+eyes[si],*rest))
  for si,mi in enumerate((1,2)):
   for i in (0,1):out.append(prim(mi,i,hp,7+si,amounts[si]))
  return out
 return fixed,moving

from numba import njit
@njit(cache=True)
def raster(q,f,uv,tex,col,mode,kind,rgb,dep,label):
 for tri in f:
  a,c,d=q[tri[0]],q[tri[1]],q[tri[2]]
  minx=max(0,int(np.floor(min(a[0],c[0],d[0]))));maxx=min(S-1,int(np.ceil(max(a[0],c[0],d[0]))));miny=max(0,int(np.floor(min(a[1],c[1],d[1]))));maxy=min(S-1,int(np.ceil(max(a[1],c[1],d[1]))));u=c-a;v=d-a;den=u[0]*v[1]-u[1]*v[0]
  if abs(den)<1e-8:continue
  for iy in range(miny,maxy+1):
   for ix in range(minx,maxx+1):
    dx=ix+.5-a[0];dy=iy+.5-a[1];r=(dx*v[1]-dy*v[0])/den;s=(u[0]*dy-u[1]*dx)/den;z=a[2]+r*u[2]+s*v[2]
    if r< -1e-7 or s< -1e-7 or r+s>1+1e-7 or z<=dep[iy,ix]:continue
    dep[iy,ix]=z;label[iy,ix]=kind
    if mode==1:
     aa,cc,dd=uv[tri[0]],uv[tri[1]],uv[tri[2]];t=aa+r*(cc-aa)+s*(dd-aa);h,w=tex.shape[:2];rgb[iy,ix]=tex[min(h-1,max(0,int(t[1]*h))),min(w-1,max(0,int(t[0]*w)))]
    elif mode==2:
     for k in range(3):
      aa,cc,dd=col[tri[0],k],col[tri[1],k],col[tri[2],k];t=min(1.,max(0.,aa+r*(cc-aa)+s*(dd-aa)));t=12.92*t if t<=.0031308 else 1.055*t**(1/2.4)-.055;rgb[iy,ix,k]=round(t*255)
    else:rgb[iy,ix,0]=53;rgb[iy,ix,1]=72;rgb[iy,ix,2]=70

def render(parts,view,initial=None):
 R=Rotation.from_euler('y',view,degrees=True)
 if initial is None:rgb=np.full((S,S,3),236,np.uint8);dep=np.full((S,S),-np.inf);label=np.zeros((S,S),np.uint8)
 else:rgb,dep,label=(a.copy() for a in initial)
 for p,f,uv,tex,col,kind in parts:
  q=R.apply(p-center);q[:,:2]*=scale;q[:,0]+=S/2;q[:,1]=S/2-q[:,1]
  mode=1 if uv is not None else 2 if col is not None else 0
  raster(q,f.astype(np.int64),np.asarray(uv if uv is not None else np.zeros((1,2)),dtype=np.float64),tex if tex is not None else np.zeros((1,1,3),np.uint8),np.asarray(col if col is not None else np.zeros((1,3)),dtype=np.float64),mode,kind,rgb,dep,label)
 return rgb,dep,label

def run(src,dst,out):
 out.mkdir(exist_ok=True,parents=True);f0,m0=load(src);f1,m1=load(dst);poses=[('open',0,0,(0,0)),('half',0,0,(.5,.5)),('closed',0,0,(1,1)),('wink',0,0,(1,0)),('closed gaze +X',10,0,(1,1)),('closed gaze up',0,-7,(1,1)),('closed gaze -X',-10,0,(1,1)),('closed gaze down',0,7,(1,1)),('blink 25%',0,0,(.25,.25)),('blink 75%',0,0,(.75,.75))];rows=[];canvas=Image.new('RGB',(S*6,S*3+24),'white');d=ImageDraw.Draw(canvas)
 for i,n in enumerate(['V5.6 open','V5.6 closed','V5.7 open','V5.7 half','V5.7 closed','V5.7 wink']):d.text((i*S+5,5),n,fill='black')
 for r,view in enumerate([0,-35,35]):
  old=render(f0,view);new=render(f1,view);prior=[]
  for i,amount in enumerate([0,1]):
   a,_,l=render(m0(0,0,(amount,amount)),view,old);canvas.paste(Image.fromarray(a),(i*S,r*S+24));prior.append([int((l==k).sum()) for k in (5,6)])
  for i,(name,yaw,pitch,amounts) in enumerate(poses):
   a,_,l=render(m1(yaw,pitch,amounts),view,new)
   if i<4:canvas.paste(Image.fromarray(a),((i+2)*S,r*S+24))
   row=dict(view=view,pose=name,amounts=list(amounts),eyePixels=[int((l==k).sum()) for k in (5,6)],lidPixels=[int((l==k).sum()) for k in (7,8)],socketPixels=int((l==4).sum()))
   if i in (0,2):row['V56EyePixels']=prior[i//2]
   rows.append(row)
 canvas.save(out/'spherical-lids-projection.png');(out/'lid-coverage-report.json').write_text(json.dumps(rows,indent=2));print(json.dumps(rows,indent=2))
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('source',type=Path);p.add_argument('candidate',type=Path);p.add_argument('output',type=Path);a=p.parse_args();run(a.source,a.candidate,a.output)
