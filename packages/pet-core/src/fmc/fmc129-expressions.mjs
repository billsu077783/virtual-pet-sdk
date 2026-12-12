// FMC129 expression diagnostic on exact FMC128 asset; not production-admitted.
import {solveFmc128Mouth,FMC128_SHA256} from "./fmc128-mouth-targets.mjs";
export const SOURCE_SHA256=FMC128_SHA256;
// All values are bounded authoring proposals, not new baked animation clips.
const presets={
 neutral:{},
 happy:{jaw:2.5,corner:.8,lift:.55,lid:.15,brow:.25},
 laugh:{jaw:15,corner:.8,lift:.8,lid:.8,brow:.2,wide:.6},
 squintSmile:{jaw:1,corner:.75,lift:.7,crescent:1},
 sad:{jaw:1,shape:"invertedV",shapeWeight:.9,brow:.6,frown:.35,lid:.35},
 aggrieved:{jaw:2,shape:"invertedV",shapeWeight:.75,brow:.8,puff:.3,lid:.22},
 disdain:{jaw:.5,shape:"line",shapeWeight:.8,browL:-.65,browR:.45,lidL:.7,lidR:.25},
 angry:{jaw:1,shape:"invertedV",shapeWeight:.55,brow:-.85,puff:.85,nose:.35,lid:.28},
 fierce:{jaw:10,wide:.7,brow:-1,puff:.45,nose:.7,lid:.45},
 clingy:{jaw:3,corner:.6,lift:.65,brow:.7,lid:.25},
 shy:{jaw:.8,shape:"line",shapeWeight:.45,corner:.3,lidL:.5,lidR:.65,brow:.4},
 enjoyment:{jaw:1,corner:.6,crescent:.85,lift:.5},
 thinking:{jaw:.5,shape:"line",shapeWeight:.65,browL:.65,browR:-.5,lidL:.12,lidR:.48},
 confused:{jaw:5,shape:"round",shapeWeight:.6,browL:.8,browR:-.25,lidL:.1,lidR:.35},
 dizzy:{jaw:5,shape:"round",shapeWeight:.55,browL:-.35,browR:.5,lidL:.65,lidR:.18},
 sleepy:{jaw:2.5,shape:"line",shapeWeight:.4,lid:.75,brow:-.1},
 sleep:{jaw:0,shape:"line",shapeWeight:.55,lid:1},
 surprised:{jaw:12,shape:"round",shapeWeight:.85,brow:.9},
};
export const EXPRESSIONS=Object.freeze(Object.keys(presets));
function unit(x){if(!Number.isFinite(x)||x<0||x>1)throw new RangeError("intensity must be finite in [0,1]");return x;}
function lid(x,c){if(c>0){const t=c*5,i=Math.floor(t),f=t-i,r=[0,0,0,0,0];if(i>0)r[i-1]=1-f;if(i<5)r[i]=f;return r;}const t=x*4,i=Math.floor(t),f=t-i,r=[0,0,0,0,0];if(i>0)r[i-1]=1-f;if(i<4)r[i]=f;return r;}
function signedPair(b,i,x){b[i]=Math.max(0,x);b[i+1]=Math.max(0,-x);}
export function solveExpression(name,intensity=1){
 if(!Object.hasOwn(presets,name))throw new RangeError("unknown expression");
 const s=unit(intensity),p=presets[name];
 const shape=p.shape?{[p.shape]:p.shapeWeight*s}:{};
 const r=solveFmc128Mouth(shape,(p.jaw??0)*s),b=r.body;
 for(const [side,i,pi,fi] of [["L",7,42,44],["R",13,43,45]]){
   signedPair(b,i,(p["brow"+side]??p.brow??0)*s);
   signedPair(b,i+2,(p.corner??0)*s);
   b[i+4]=0;b[i+5]=(p.lift??0)*s;b[pi]=(p.puff??0)*s;b[fi]=(p.frown??0)*s;
 }
 b[2]=(p.nose??0)*s;b[20]=(p.wide??0)*s;
 r.lidNeg=lid((p.lidL??p.lid??0)*s,(p.crescent??0)*s);
 r.lidPos=lid((p.lidR??p.lid??0)*s,(p.crescent??0)*s);
 return r;
}
