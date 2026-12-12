"""Sample actual serialized jaw morph/LBS and attached parts in CPU depth projection."""
from oral import *
from PIL import Image,ImageDraw
import io
from numba import njit
S=360
@njit
def raster(q,f,uv,tex,color,kind,rgb,dep,lab):
 for tri in f:
  a,c,d=q[tri[0]],q[tri[1]],q[tri[2]];u=c-a;v=d-a;den=u[0]*v[1]-u[1]*v[0]
  if abs(den)<1e-10:continue
  for iy in range(max(0,int(np.floor(min(a[1],c[1],d[1])))),min(S-1,int(np.ceil(max(a[1],c[1],d[1]))))+1):
   for ix in range(max(0,int(np.floor(min(a[0],c[0],d[0])))),min(S-1,int(np.ceil(max(a[0],c[0],d[0]))))+1):
    dx=ix+.5-a[0];dy=iy+.5-a[1];r=(dx*v[1]-dy*v[0])/den;s=(u[0]*dy-u[1]*dx)/den;z=a[2]+r*u[2]+s*v[2]
    if r<0 or s<0 or r+s>1 or z<=dep[iy,ix]:continue
    dep[iy,ix]=z;lab[iy,ix]=kind
    if kind==1:
     aa,cc,dd=uv[tri[0]],uv[tri[1]],uv[tri[2]];t=aa+r*(cc-aa)+s*(dd-aa);h,w=tex.shape[:2];rgb[iy,ix]=tex[min(h-1,max(0,int(t[1]*h))),min(w-1,max(0,int(t[0]*w)))]
    else:rgb[iy,ix]=color

def run(src,out):
 j,b=parse(src.read_bytes());ids=j['skins'][0]['joints'];node={n['name']:i for i,n in enumerate(j['nodes'])};jaw=node['jaw_probe'];head=node['head_probe'];ib=get(j,b,j['skins'][0]['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1);piv=np.linalg.inv(ib[ids.index(jaw)])[:3,3];hp=np.linalg.inv(ib[ids.index(head)])[:3,3];im=j['bufferViews'][j['images'][0]['bufferView']];tex=np.asarray(Image.open(io.BytesIO(b[im.get('byteOffset',0):im.get('byteOffset',0)+im['byteLength']])).convert('RGB'));dummy=np.zeros((1,2));c0=np.zeros(3,np.uint8)
 def parts(t):
  R=Rotation.from_rotvec([np.deg2rad(t*10),0,0]);wctrl=[2*t,0] if t<=.5 else [2*(1-t),2*t-1]
  for i,pr in enumerate(j['meshes'][0]['primitives']):
   a=pr['attributes'];p=get(j,b,a['POSITION']).astype(float);f=get(j,b,pr['indices']).reshape(-1,3).astype(np.int64);p+=sum(w*get(j,b,ta['POSITION']) for w,ta in zip(wctrl,pr['targets']));jw=np.sum(get(j,b,a['WEIGHTS_0'])*(get(j,b,a['JOINTS_0'])==ids.index(jaw)),axis=1);p+=jw[:,None]*(R.apply(p-piv)+piv-p);uv=get(j,b,a['TEXCOORD_0']).astype(float) if i==0 else dummy;yield p,f,uv,np.array([100,40,45],np.uint8),i+1
  for i,name in enumerate(['upper_tooth_L','upper_tooth_R','lower_tooth_L','lower_tooth_R','tongue']):
   pr=j['meshes'][j['nodes'][node[name]]['mesh']]['primitives'][0];p=get(j,b,pr['attributes']['POSITION']).astype(float);f=get(j,b,pr['indices']).reshape(-1,3).astype(np.int64);p=p+hp if i<2 else R.apply(p)+piv;yield p,f,dummy,np.array([244,227,200] if i<4 else [221,110,132],np.uint8),3+i
 canvas=Image.new('RGB',(S*5,S*3+22),'white');d=ImageDraw.Draw(canvas);rows=[]
 for col,t in enumerate([0,.25,.5,.75,1]):d.text((col*S+8,4),f'Open {t*100:.0f}%',fill='black')
 for row,view in enumerate([0,-35,35]):
  R=Rotation.from_euler('y',view,degrees=True)
  for col,t in enumerate([0,.25,.5,.75,1]):
   rgb=np.full((S,S,3),236,np.uint8);dep=np.full((S,S),-np.inf);lab=np.zeros((S,S),np.uint8)
   for p,f,uv,color,kind in parts(t):
    q=R.apply(p-np.array([0,.02,.78]));q[:,:2]*=S/.34;q[:,0]+=S/2;q[:,1]=S/2-q[:,1];raster(q,f,uv,tex,color,kind,rgb,dep,lab)
   canvas.paste(Image.fromarray(rgb),(col*S,row*S+22));rows.append(dict(view=view,open=t,teeth=[int((lab==i).sum()) for i in range(3,7)],tongue=int((lab==7).sum()),cavity=int((lab==2).sum())))
 out.mkdir(exist_ok=True,parents=True);canvas.save(out/'oral-projection.png');(out/'projection-report.json').write_text(json.dumps(rows,indent=2));print(json.dumps(rows))
if __name__=='__main__':run(*map(Path,sys.argv[1:]))
