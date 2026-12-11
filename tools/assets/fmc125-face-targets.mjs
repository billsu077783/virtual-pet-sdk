// FMC125 expression diagnostic; targets only, not a production binding.
export const SOURCE_SHA256 = "a13f2eae7fe7443a4722c0c4430ffcd50ae9fe0a8a4317c8f7b9049ffc904d0c";
export const FACE_PRESETS = Object.freeze({
  neutral: {},
  happy: {brow: .35, corner: .85, lift: .55, lid: .16, jaw: .22, lip: -.35},
  laugh: {brow: .25, corner: 1, lift: .85, lid: .70, jaw: .85, lip: -.60},
  squintSmile: {brow: .15, corner: 1, lift: .9, lid: .90, jaw: .10, lip: -.40},
  sad: {brow: .65, corner: -.80, lid: .35, jaw: .07, lip: .25},
  angry: {brow: -.85, corner: -.55, puff: .85, lid: .28, jaw: .04, nose: .38},
  disdain: {browNeg: -.45, browPos: .55, cornerNeg: -.55, cornerPos: .30, lidNeg: .64, lidPos: .24, jaw: .03},
  surprised: {brow: .95, lid: 0, jaw: .92, lip: .90, nose: -.10},
  sleepy: {brow: -.12, lid: .72, corner: -.18, jaw: .07},
  thinking: {browNeg: .62, browPos: -.45, lidNeg: .18, lidPos: .46, cornerNeg: .25, cornerPos: -.2, lip: .25, jaw: .05},
});
const clamp=(x,min=0,max=1)=>{if(!Number.isFinite(x))throw new TypeError("nonfinite face parameter");return Math.min(max,Math.max(min,x));};
const pair=(weights,idx,value)=>{weights[idx]=Math.max(0,value);weights[idx+1]=Math.max(0,-value);};
export function solveFace(name,intensity=1){
  if(!Object.hasOwn(FACE_PRESETS,name))throw new RangeError("unknown expression");
  const p=FACE_PRESETS[name],s=clamp(intensity);
  const v=(name,side="",signed=false)=>clamp((p[name+side]??p[name]??0)*s,signed?-1:0,1);
  const body={};
  // Owned facial indices only: existing body targets 5,6,21..41 are deliberately untouched.
  const jaw=v("jaw");
  body[0]=Math.min(1,jaw*2);body[1]=Math.max(0,jaw*2-1);
  const nose=v("nose","",true);body[2]=Math.max(0,nose);body[3]=0;body[4]=Math.max(0,-nose);
  for(const [side,i] of [["Neg",7],["Pos",13]]){
    pair(body,i,v("brow",side,true));pair(body,i+2,v("corner",side,true));
    body[i+4]=v("puff",side);body[i+5]=v("lift",side);
  }
  pair(body,19,v("lip","",true));
  // Absolute four-stage lid targets, interpolated between adjacent keys (not summed cumulatively).
  const lid=x=>{const r=[0,0,0,0],n=x*4,i=Math.floor(n),f=n-i;if(i>0)r[i-1]=1-f;if(i<4)r[i]=f;return r;};
  return {body,lidNeg:lid(v("lid","Neg")),lidPos:lid(v("lid","Pos")),jawDegrees:10*jaw};
}

export const CRESCENT_SHA256 = "026269ca7f3361c007c923f1f81e92bad64f69a33cb99b136c0ebfe71874f7ad";
export function solveCrescentFace(name,intensity=1){
  const r=solveFace(name,intensity),s=clamp(intensity);
  r.lidPos.push(0);r.lidNeg.push(0);
  if(name==="squintSmile"){
    const a=Math.min(s/.75,1),n=a*4,i=Math.floor(n),f=n-i;
    const w=[0,0,0,0,0];
    if(i>0)w[i-1]=1-f;if(i<4)w[i]=f;
    if(s>.75){w[3]=1-(s-.75)*4;w[4]=(s-.75)*4;}
    r.lidPos=w.slice();r.lidNeg=w.slice();
  }
  return r;
}
