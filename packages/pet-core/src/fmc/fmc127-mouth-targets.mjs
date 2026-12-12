// FMC127 diagnostics only: a sampled mouth clearance candidate, not production admission.
export const FMC127_SHA256 = "0f9ca256f05dbdd22205c004abb2180847f4dc6ce1eb52b1bf02dbec7a62da79";
export const MOUTH_PROFILES = Object.freeze(["neutral","surprised","round","wide","frown"]);
export const TOOTH_TARGET = "FMC127_lowerToothClearance";
export function lowerToothClearance(jawDegrees) {
  if (!Number.isFinite(jawDegrees) || jawDegrees < 0 || jawDegrees > 18) throw new RangeError("outside FMC127 diagnostic range");
  return Math.min(1, Math.max(0, (jawDegrees - 10.5) / 7.5));
}
export function solveFmc127Mouth(profile, jawDegrees) {
  if (!MOUTH_PROFILES.includes(profile)) throw new RangeError("unknown mouth profile");
  const toothWeight = lowerToothClearance(jawDegrees);
  const body = Object.fromEntries([0,1,2,3,4,7,8,9,10,11,12,13,14,15,16,17,18,19,20,42,43,44,45].map(i=>[i,0]));
  body[0] = Math.min(1, jawDegrees / 5);
  body[1] = Math.min(1, Math.max(0, (jawDegrees - 5) / 5));
  if (profile === "round") body[19] = .9;
  if (profile === "wide") body[20] = .9;
  if (profile === "frown") body[44] = body[45] = .8;
  if (profile === "surprised") { body[19] = .9; body[7] = body[13] = .95; body[4] = .1; }
  return { jawDegrees, body, lidNeg: [0,0,0,0,0], lidPos: [0,0,0,0,0], lowerToothL: { target: TOOTH_TARGET, weight: toothWeight } };
}
