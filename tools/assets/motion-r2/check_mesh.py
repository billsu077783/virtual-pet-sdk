from model import *
import sys,time
base=Model(sys.argv[1]);model=Model(sys.argv[2]);out=Path(sys.argv[4]);data=json.loads(Path(sys.argv[3]).read_text());p,f,c=model.pose()[0][0];orig=base.pose()[0][0][0];print('rest',np.max(abs(p-orig)),flush=True)
j=model.j;part=model.parts[0];ji,w=part[4:6];rawp=part[1];ank=[model.joints.index(model.names[s+'_ankle']) for s in ('posX','negX')];rigid=[np.sum(w*(ji==k),1)>.999999 for k in ank];low=[float(p[m,1].min()) for m in rigid];print('rigid foot',[(int(m.sum()),z) for m,z in zip(rigid,low)],flush=True)
edges=np.unique(np.sort(np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]),axis=1),axis=0);L=np.linalg.norm(p[edges[:,1]]-p[edges[:,0]],axis=1);valid=L>1e-5;edges,L=edges[valid],L[valid];wrist=np.any((ji>=27)&(w>0),axis=1);wrEdges=np.any(wrist[edges],axis=1);zero=0;minarea=1;stats={};worst=[]
for row in data['samples']:
 r,mats=model.pose(model.frame(row));v=r[0][0];ratio=np.linalg.norm(v[edges[:,1]]-v[edges[:,0]],axis=1)/L;key=(row['mode'],row['style']);s=stats.setdefault(key,{'samples':0,'maxRatio':0.,'minRatio':1.,'wristMax':0.,'wristMin':1.,'maxPenetration':0.,'maxRigidPenetration':0.,'maxContactError':0.,'maxAnkleError':0.,'zero':0,'air':0,'minY':0.});s['samples']+=1;s['maxRatio']=max(s['maxRatio'],float(ratio.max()));s['minRatio']=min(s['minRatio'],float(ratio.min()));s['wristMax']=max(s['wristMax'],float(ratio[wrEdges].max()));s['wristMin']=min(s['wristMin'],float(ratio[wrEdges].min()));s['minY']=min(s['minY'],float(v[:,1].min()));s['maxPenetration']=max(s['maxPenetration'],float(low[1]-v[:,1].min()));
 for i,m in enumerate(rigid):
  y=float(v[m,1].min());s['maxRigidPenetration']=max(s['maxRigidPenetration'],low[i]-y)
  if row['support'][i]:s['maxContactError']=max(s['maxContactError'],abs(y-low[i]));
  s['maxAnkleError']=max(s['maxAnkleError'],float(np.linalg.norm(mats[model.names[('posX','negX')[i]+'_ankle']][:3,3]-row['targets'][i])))
 for vv,ff,_ in r:
  ar=np.linalg.norm(np.cross(vv[ff[:,1]]-vv[ff[:,0]],vv[ff[:,2]]-vv[ff[:,0]]),axis=1);z=int((ar<=1e-12).sum());s['zero']+=z;zero+=z;minarea=min(minarea,float(ar.min()))
 s['air']+=int(row['airborne']);
 if ratio.max()>3 or low[1]-v[:,1].min()>.002:worst.append((row['mode'],row['style'],row['t'],float(ratio.max()),float(v[:,1].min())))
reg=0;outside=0;worstold='';samples=0
for i,a in enumerate(base.tracks):
 dur=max(ts[-1] for _,_,ts,_ in a)
 for t in np.linspace(0,dur,5):
  va=base.pose(base.anim(i,t))[0];vb=model.pose(model.anim(i,t))[0];d=abs(va[0][0]-vb[0][0]);m=float(d.max());
  if m>reg:reg=m;worstold=base.j['animations'][i]['name']
  outside=max(outside,float(d[~wrist].max()),max(float(abs(u[0]-v[0]).max()) for u,v in zip(va[1:],vb[1:])));samples+=1
report={'samples':len(data['samples']),'legacySamples':samples,'legacyMaxComponentDelta':reg,'legacyOutsideWristDelta':outside,'worstLegacyClip':worstold,'zeroArea':zero,'minDoubleArea':minarea,'rigidSoles':[int(m.sum()) for m in rigid],'stats':[{"mode":k[0],"style":k[1],**v} for k,v in stats.items()],'worst':sorted(worst,key=lambda v:v[3],reverse=True)[:20]};out.write_text(json.dumps(report,indent=2));print({k:v for k,v in report.items() if k!='stats'});print('worst stats');print(*sorted(report['stats'],key=lambda s:s['maxRatio'],reverse=True)[:12],sep='\n');print('ground',*sorted(report['stats'],key=lambda s:s['maxPenetration'],reverse=True)[:10],sep='\n')
