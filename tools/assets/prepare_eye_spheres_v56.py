"""V5.6 local-only full rigid eye sphere + head-fixed aperture experiment.
Original base-color iris projected to spherical UV; no external assets.
"""
from prepare_eye_structure_v55 import *
from PIL import Image
from scipy.ndimage import binary_fill_holes, binary_opening, binary_closing, label, gaussian_filter, distance_transform_edt
import io
RADII=[.15413591622206838,.16778487698674724]
MARGIN=.01
W,H=1024,512

def sphere(r,nu=64,nv=32):
    # Exact duplicate seam coordinates and poles, UV split only.
    pts=[];uv=[]
    for i in range(nv+1):
        lat=np.pi*(.5-i/nv)
        for k in range(nu+1):
            lon=2*np.pi*((k%nu)/nu-.5)
            q=np.array([np.sin(lon)*np.cos(lat),np.sin(lat),np.cos(lon)*np.cos(lat)])
            if i in (0,nv):q=np.array([0.,1. if i==0 else -1.,0.])
            pts.append(q*r);uv.append([k/nu,i/nv])
    f=[]
    for i in range(nv):
        for k in range(nu):
            a=i*(nu+1)+k;b=a+nu+1
            if i!=0:f.append([a,b,a+1])
            if i!=nv-1:f.append([a+1,b,b+1])
    p=np.array(pts,dtype='<f4');f=np.array(f,int);uv=np.array(uv,dtype='<f4')
    # Correct outward orientation independent of parameter order.
    n=np.cross(p[f[:,1]]-p[f[:,0]],p[f[:,2]]-p[f[:,0]])
    assert np.all(np.sum(n*p[f].mean(1),axis=1)>0)
    assert closed_metrics(p,f)=={'openEdges':0,'nonManifoldEdges':0}
    geometry_metrics(p,f)
    return p,f,uv

def remap(p,f,uv,c,tex,side):
    # Ray-project the original patch from the eye center. Fill beyond the iris with sclera.
    v=p-c;rad=np.linalg.norm(v,axis=1);t=np.column_stack([np.arctan2(v[:,0],v[:,2])/(2*np.pi)+.5,.5-np.arcsin(v[:,1]/rad)/np.pi])*[W,H]
    rgb=np.zeros((H,W,3),np.uint8);xyz=np.zeros((H,W,3));zbuf=np.full((H,W),np.inf)
    for tri in f:
        # A conservative expanded angular AABB; exact ray test, not a straight-line
        # approximation of curved spherical edges. Adjacent triangles may share a texel.
        a,b,d=t[tri];lo=np.maximum(np.floor(np.min([a,b,d],0)).astype(int)-4,0);hi=np.minimum(np.ceil(np.max([a,b,d],0)).astype(int)+4,[W-1,H-1]);Y,X0=np.mgrid[lo[1]:hi[1]+1,lo[0]:hi[0]+1]
        yy,xx=Y.ravel(),X0.ravel();lon=(xx+.5)/W*2*np.pi-np.pi;lat=np.pi*(.5-(yy+.5)/H);direction=np.stack([np.sin(lon)*np.cos(lat),np.sin(lat),np.cos(lon)*np.cos(lat)],-1)
        # Exact ray/triangle-plane intersection, barycentric coordinates for original UV.
        aa,bb,cc=v[tri];e1=bb-aa;e2=cc-aa;n=np.cross(e1,e2);dn=direction@n;ok=np.abs(dn)>1e-10;dist=np.divide(aa@n,dn,out=np.full(len(dn),np.inf),where=ok);hit=direction*dist[:,None];dd=hit-aa;G=np.array([[e1@e1,e1@e2],[e1@e2,e2@e2]]);bc=np.column_stack([dd@e1,dd@e2])@np.linalg.inv(G);ww=np.column_stack([1-bc.sum(1),bc]);ok &= (dist>0)&(dist<zbuf[yy,xx])&(ww.min(1)>=-1e-8)
        yy,xx,ww,dist,hit=yy[ok],xx[ok],ww[ok],dist[ok],hit[ok];st=ww@uv[tri];rgb[yy,xx]=tex[np.clip((st[:,1]*tex.shape[0]).astype(int),0,tex.shape[0]-1),np.clip((st[:,0]*tex.shape[1]).astype(int),0,tex.shape[1]-1)];xyz[yy,xx]=hit+c;zbuf[yy,xx]=dist
    covered=np.isfinite(zbuf);xx,yy,zz=xyz.transpose(2,0,1);R,G,B=rgb.astype(float).transpose(2,0,1)
    # Isolate iris pigment from green skin and red outer eyelid line; preserve bright highlights by filling holes.
    # Original portrait aperture is not spherical, so these bounds are explicit diagnostic choices.
    ellipse=((side*xx-.210)/.086)**2+((yy-.204)/.096)**2<1
    pigment=covered&ellipse&(R>G*1.12)&(R>B*1.18)&((G<155)|(R-G>65))
    clean=binary_opening(binary_closing(pigment,iterations=2),iterations=1)
    labs,n=label(clean);counts=np.bincount(labs.ravel());counts[0]=0;assert counts.max()>100
    iris=binary_fill_holes(labs==counts.argmax())
    # Restore isolated projection holes from nearest actual source texels, never across the iris outline.
    missing=iris&~covered
    if missing.any():
        _,nearest=distance_transform_edt(~covered,return_indices=True);rgb[missing]=rgb[nearest[0][missing],nearest[1][missing]]
    sclera=np.array([245,229,214],float);alpha=gaussian_filter(iris.astype(float),.7);out=(sclera*(1-alpha[...,None])+rgb*alpha[...,None]).round().astype(np.uint8)
    pic=Image.fromarray(out);bio=io.BytesIO();pic.save(bio,format='PNG',compress_level=9);return bio.getvalue(),{'projectedTexels':int(covered.sum()),'irisTexels':int(iris.sum())}

def run(src,out):
    raw=src.read_bytes();assert sha(raw)==SOURCE;j,b=parse(raw);k=copy.deepcopy(j);buf=bytearray(b);pr=j['meshes'][0]['primitives'][0];a=pr['attributes'];p=get(j,b,a['POSITION']);f=get(j,b,pr['indices']).reshape(-1,3);u,first,inv=np.unique(p,axis=0,return_index=True,return_inverse=True);fu=inv[f];ji=get(j,b,a['JOINTS_0']).copy();w=get(j,b,a['WEIGHTS_0']).copy();ids=j['skins'][0]['joints'];head=ids.index(5);eyeids=[ids.index(29),ids.index(30)];ib=get(j,b,j['skins'][0]['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1);hp=np.linalg.inv(ib[head])[:3,3];piv=[np.linalg.inv(ib[i])[:3,3] for i in eyeids];uv=get(j,b,a['TEXCOORD_0']);norm=get(j,b,a['NORMAL']);im=j['bufferViews'][j['images'][0]['bufferView']];tex=np.asarray(Image.open(io.BytesIO(b[im.get('byteOffset',0):im.get('byteOffset',0)+im['byteLength']])).convert('RGB'))
    def view(data,target=None):
        buf.extend(b'\0'*(-len(buf)%4));off=len(buf);buf.extend(data);v={'buffer':0,'byteOffset':off,'byteLength':len(data)}
        if target:v['target']=target
        vi=len(k['bufferViews']);k['bufferViews'].append(v);return vi
    def add(a,typ,ct,target=None,bounds=False):
        a=np.ascontiguousarray(a);vi=view(a.tobytes(),target);ac={'bufferView':vi,'componentType':ct,'count':len(a),'type':typ}
        if bounds:ac.update(min=a.min(0).reshape(-1).tolist(),max=a.max(0).reshape(-1).tolist())
        ix=len(k['accessors']);k['accessors'].append(ac);return ix
    def vec(a,bounds=False):return add(a.astype('<f4'),'VEC3',5126,34962,bounds)
    def idx(a):return add(a.reshape(-1).astype('<u4'),'SCALAR',5125,34963)
    def node(name,prims,parent):
        mi=len(k['meshes']);ni=len(k['nodes']);k['meshes'].append({'name':name,'primitives':prims});k['nodes'].append({'name':name,'mesh':mi});k['nodes'][parent].setdefault('children',[]).append(ni);return ni
    cavity=len(k['materials']);k['materials'].append({'name':'recess_back_probe','pbrMetallicRoughness':{'baseColorFactor':[.035,.065,.06,1],'metallicFactor':0,'roughnessFactor':.86},'doubleSided':True})
    q=u[fu].mean(1);x,y,z=q.T;remove=np.zeros(len(f),bool);rows=[];topology=[]
    for side,sign in enumerate([1,-1]):
        s=sign*x;top=np.interp(s,X,TOP);bottom=np.interp(s,X,BOTTOM);original=(s>X[0])&(s<X[-1])&(y>bottom)&(y<top)&(z>.52);sel=(s>X[0]+MARGIN)&(s<X[-1]-MARGIN)&(y>bottom+MARGIN)&(y<top-MARGIN)&(z>.52);assert not (remove&sel).any();remove|=sel
        loop=boundary(fu[sel]);rim=u[loop];m=len(rim);center=piv[side];r=RADII[side];assert np.all((w[f[sel]]==0)|np.isin(ji[f[sel]],[head,*eyeids]));assert all(not np.any(get(j,b,t['POSITION'])[f[sel]]) for t in pr['targets']);png,stats=remap(p,f[original],uv,center,tex,sign)
        image=len(k['images']);k['images'].append({'bufferView':view(png),'mimeType':'image/png','name':f'eye_{sign:+d}_reprojected_color'});texture=len(k['textures']);k['textures'].append({'source':image});mat=len(k['materials']);k['materials'].append({'name':f'eye_{sign:+d}_probe','pbrMetallicRoughness':{'baseColorTexture':{'index':texture},'metallicFactor':0,'roughnessFactor':.4},'doubleSided':False})
        ep,ef,et=sphere(r);eye=node(f'eye_sphere_{sign:+d}',[{'attributes':{'POSITION':vec(ep,True),'NORMAL':vec(ep/r),'TEXCOORD_0':add(et,'VEC2',5126,34962)},'indices':idx(ef),'material':mat,'mode':4}],ids[eyeids[side]])
        # Fixed annular aperture joins original cut to a slightly inset spherical rim; overlap is intentional.
        direction=(rim-center)/np.linalg.norm(rim-center,axis=1,keepdims=True);inner=(center+direction*(r*.975)).astype('<f4');back=inner.copy();back[:,2]=min(rim[:,2].min(),center[2])-r*.7;rear=back.mean(0);pos=np.vstack([rim,inner,back,rear]);collar=[];cap=[]
        for i in range(m):
            t=(i+1)%m;collar.extend([(i,t,i+m),(t,t+m,i+m)]);cap.extend([(i+m,t+m,i+2*m),(t+m,t+2*m,i+2*m),(i+2*m,t+2*m,3*m)])
        collar=np.array(collar);cap=np.array(cap);geometry_metrics(pos,collar);geometry_metrics(pos,cap);# opposite winding to removed-face loop for closure of remaining outer shell
        # boundary() follows the removed patch's boundary, so fill uses the same directed rim.
        # Collar copies rim UV along the short bridge; original face surface stays fixed.
        # Use UV from surviving face-side corners to keep texture continuity across seams.
        corner_map={}
        for tri in f[~sel]:
            for n in tri:
                vi=inv[n]
                if vi in loop:corner_map.setdefault(int(vi),int(n))
        rimuv=uv[[corner_map[int(i)] for i in loop]];cp=pos[collar].reshape(-1,3);cu=np.vstack([rimuv,rimuv])[collar].reshape(-1,2);cn=np.cross(pos[collar[:,1]]-pos[collar[:,0]],pos[collar[:,2]]-pos[collar[:,0]]);cn/=np.linalg.norm(cn,axis=1,keepdims=True)
        ca=pos[cap].reshape(-1,3);an=np.cross(pos[cap[:,1]]-pos[cap[:,0]],pos[cap[:,2]]-pos[cap[:,0]]);an/=np.linalg.norm(an,axis=1,keepdims=True)
        sock=node(f'eye_aperture_{sign:+d}',[{'attributes':{'POSITION':vec(cp-hp,True),'NORMAL':vec(np.repeat(cn,3,axis=0)),'TEXCOORD_0':add(cu,'VEC2',5126,34962)},'indices':idx(np.arange(len(cp))),'material':pr['material'],'mode':4},{'attributes':{'POSITION':vec(ca-hp,True),'NORMAL':vec(np.repeat(an,3,axis=0))},'indices':idx(np.arange(len(ca))),'material':cavity,'mode':4}],5)
        topology.append((pos,np.vstack([collar,cap])));rows.append(dict(side=sign,eyeNode=eye,socketNode=sock,radius=r,removedFaces=int(sel.sum()),rimEdges=m,sphereFaces=len(ef),apertureFaces=len(collar),backFaces=len(cap),**stats));out.mkdir(exist_ok=True,parents=True);(out/f'eye_{sign:+d}.png').write_bytes(png)
    active=((np.isin(ji,eyeids))&(w>0)).any(1);assert np.all((w[active]==0)|np.isin(ji[active],[head,*eyeids]));ji[active]=0;ji[active,0]=head;w[active]=0;w[active,0]=1
    outer=k['meshes'][0]['primitives'][0];outer['indices']=idx(f[~remove]);outer['attributes']['JOINTS_0']=add(ji,'VEC4',5123,34962);outer['attributes']['WEIGHTS_0']=add(w,'VEC4',5126,34962)
    pp=[p];ff=[f[~remove]];n=len(p)
    for pos,faces in topology:pp.append(pos);ff.append(faces+n);n+=len(pos)
    before=closed_metrics(p,f);after=closed_metrics(np.vstack(pp),np.vstack(ff));assert before==after
    k['buffers'][0]['byteLength']=len(buf);k['asset']['generator']='Virtual Pet M1-02 / V5.6 full eye sphere probe';k['extras']['eyeSpheresV56']={'sourceHash':SOURCE,'status':'diagnostic','margin':MARGIN,'radii':RADII};result=pack(k,bytes(buf));r,rb=parse(result);assert rb[:len(b)]==b and r['animations']==j['animations'] and r['meshes'][0]['primitives'][1]==j['meshes'][0]['primitives'][1] and r['meshes'][1:3]==j['meshes'][1:3]
    report=dict(sourceHash=SOURCE,assetHash=sha(result),bytes=len(result),joints=len(ids),clips=len(r['animations']),triangles=43878-int(remove.sum())+sum(a['sphereFaces']+a['apertureFaces']+a['backFaces'] for a in rows),eyes=rows,originalBodyTopology=before,newBodyAndApertureTopology=after,originalAnimationsIdentical=True,originalImagesUnchanged=r['images'][:len(j['images'])]==j['images'],headWeightResetVertices=int(active.sum()),limitations=['Aperture and eye sphere overlap intentionally; no collision/PBR validation.','New local iris textures derived from source; not original eye material.','Original lids unchanged; no combined blink certification.'])
    (out/'jade-dragon-01-eye-spheres-v5.6.glb').write_bytes(result);(out/'eye-spheres-report.json').write_text(json.dumps(report,indent=2));print(json.dumps(report,indent=2))
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('source',type=Path);p.add_argument('output',type=Path);a=p.parse_args();run(a.source,a.output)
