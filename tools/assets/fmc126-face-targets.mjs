// FMC126 diagnostic target layout, not admitted to the production runtime.
import { solveCrescentFace } from "./fmc125-face-targets.mjs";
export const DIAGNOSTIC_SHA256 = "109a583b1c8e04446ef05411ca741455a6064e962b7cd0d993cb7944b151fbf0";
export const DIAGNOSTIC_NAMES = Object.freeze(["neutral","squintSmile","angry","sad","puffNew","sadNew","jaw14","jaw18","puffOnly"]);
export function solveFmc126Face(name,intensity=1){
  if(!DIAGNOSTIC_NAMES.includes(name))throw new RangeError("unknown diagnostic expression");
  if(!Number.isFinite(intensity))throw new TypeError("nonfinite intensity");
  const s=Math.min(1,Math.max(0,intensity));
  const old=({puffNew:"angry",sadNew:"sad",puffOnly:"neutral",jaw14:"surprised",jaw18:"surprised"})[name]??name;
  const r=solveCrescentFace(old,s);
  for(let i=42;i<46;i++)r.body[i]=0;
  if(name==="puffNew"||name==="puffOnly"){
    r.body[11]=r.body[17]=0;r.body[42]=r.body[43]=s;
  }
  if(name==="puffNew"||name==="sadNew"){
    r.body[10]=r.body[16]=0;r.body[44]=r.body[45]=(name==="puffNew"?.4:1)*s;
  }
  // Extended openings are REJECTED diagnostics: tooth-to-skin overlap was observed.
  // Never route these through the production controller.
  if(name==="jaw14"||name==="jaw18"){
    r.jawDegrees=(name==="jaw14"?14:18)*s;
    r.body[0]=Math.min(1,r.jawDegrees/5);
    r.body[1]=Math.min(1,Math.max(0,(r.jawDegrees-5)/5));
  }
  return r;
}
