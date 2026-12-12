from model import *
import sys
m=Model(sys.argv[1]);data=json.loads(Path(sys.argv[2]).read_text());p,f,_=m.pose()[0][0];edges=np.unique(np.sort(np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]),axis=1),axis=0);L=np.linalg.norm(p[edges[:,1]]-p[edges[:,0]],axis=1);ok=L>1e-5;edges,L=edges[ok],L[ok];part=m.parts[0];ji,w=part[4:6];ank=[m.joints.index(m.names[s+'_ankle']) for s in ['posX','negX']];sole=[np.sum(w*(ji==k),1)>.999999 for k in ank];low=[float(p[s,1].min()) for s in sole];arms=[5,6,10,11,27,28];arm=np.sum(w*np.isin(ji,arms),axis=1)>.01;ae=np.any(arm[edges],axis=1);stats={}
for row in data['samples']:
 r,mats=m.pose(m.frame(row));v=r[0][0];ratio=np.linalg.norm(v[edges[:,1]]-v[edges[:,0]],axis=1)/L;s=stats.setdefault(row['mode'],dict(n=0,zero=0,maxRatio=0.,minRatio=1.,armMax=0.,armMin=1.,penetration=0.,supportErr=0.,air=0,apex=0.));s['n']+=1;s['maxRatio']=max(s['maxRatio'],float(ratio.max()));s['minRatio']=min(s['minRatio'],float(ratio.min()));s['armMax']=max(s['armMax'],float(ratio[ae].max()));s['armMin']=min(s['armMin'],float(ratio[ae].min()));s['penetration']=max(s['penetration'],min(low)-float(v[:,1].min()));s['air']+=int(row['airborne']);s['apex']=max(s['apex'],float(row['translation'][1]+.7));
 for i,mask in enumerate(sole):
  if row['support'][i]:s['supportErr']=max(s['supportErr'],abs(float(v[mask,1].min())-low[i]));
 for pp,ff,_ in r:
  ar=np.linalg.norm(np.cross(pp[ff[:,1]]-pp[ff[:,0]],pp[ff[:,2]]-pp[ff[:,0]]),axis=1);s['zero']+=int((ar<=1e-12).sum());assert np.isfinite(pp).all()
print(json.dumps(stats,indent=2));Path(sys.argv[3]).write_text(json.dumps(stats,indent=2))
