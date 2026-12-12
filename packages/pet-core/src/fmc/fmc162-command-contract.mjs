// One semantic command catalog; native adapters generated from these definitions.
export const FMC162_EMOTIONS=Object.freeze(["neutral","happy","laugh","squintSmile","sad","aggrieved","disdain","angry","fierce","clingy","shy","enjoyment","thinking","confused","dizzy","sleepy","sleep","surprised"]);
export const FMC162_MOTIONS=Object.freeze({"idle":8,"walk":3,"wave":9,"jump":20,"jumpForward":21,"hop":22,"walkJump":23,"raise":24,"hold":25,"grasp":26,"paw":27,"chop":28,"strike":29});
export const FMC162_COMMANDS=Object.freeze([
  {
    "name": "motion.idle",
    "op": 8,
    "min": 0,
    "max": 0,
    "synthetic": false
  },
  {
    "name": "motion.walk",
    "op": 3,
    "min": 0,
    "max": 0,
    "synthetic": true
  },
  {
    "name": "motion.wave",
    "op": 9,
    "min": 0,
    "max": 0,
    "synthetic": false
  },
  {
    "name": "motion.jump",
    "op": 20,
    "min": 0,
    "max": 0,
    "synthetic": false
  },
  {
    "name": "motion.jumpForward",
    "op": 21,
    "min": 0,
    "max": 0,
    "synthetic": false
  },
  {
    "name": "motion.hop",
    "op": 22,
    "min": 0,
    "max": 0,
    "synthetic": false
  },
  {
    "name": "motion.walkJump",
    "op": 23,
    "min": 0,
    "max": 0,
    "synthetic": false
  },
  {
    "name": "motion.raise",
    "op": 24,
    "min": 0,
    "max": 0,
    "synthetic": false
  },
  {
    "name": "motion.hold",
    "op": 25,
    "min": 0,
    "max": 0,
    "synthetic": false
  },
  {
    "name": "motion.grasp",
    "op": 26,
    "min": 0,
    "max": 0,
    "synthetic": false
  },
  {
    "name": "motion.paw",
    "op": 27,
    "min": 0,
    "max": 0,
    "synthetic": false
  },
  {
    "name": "motion.chop",
    "op": 28,
    "min": 0,
    "max": 0,
    "synthetic": false
  },
  {
    "name": "motion.strike",
    "op": 29,
    "min": 0,
    "max": 0,
    "synthetic": false
  },
  {
    "name": "posture.sit",
    "op": 10,
    "min": 0,
    "max": 0,
    "synthetic": false
  },
  {
    "name": "posture.supine",
    "op": 11,
    "min": 0,
    "max": 0,
    "synthetic": false
  },
  {
    "name": "posture.sideLie",
    "op": 12,
    "min": 0,
    "max": 0,
    "synthetic": false
  },
  {
    "name": "posture.prone",
    "op": 13,
    "min": 0,
    "max": 0,
    "synthetic": false
  },
  {
    "name": "posture.exit",
    "op": 14,
    "min": 0,
    "max": 0,
    "synthetic": false
  },
  {
    "name": "emotion.neutral",
    "op": 100,
    "min": 0,
    "max": 1,
    "synthetic": false
  },
  {
    "name": "emotion.happy",
    "op": 101,
    "min": 0,
    "max": 1,
    "synthetic": false
  },
  {
    "name": "emotion.laugh",
    "op": 102,
    "min": 0,
    "max": 1,
    "synthetic": false
  },
  {
    "name": "emotion.squintSmile",
    "op": 103,
    "min": 0,
    "max": 1,
    "synthetic": false
  },
  {
    "name": "emotion.sad",
    "op": 104,
    "min": 0,
    "max": 1,
    "synthetic": false
  },
  {
    "name": "emotion.aggrieved",
    "op": 105,
    "min": 0,
    "max": 1,
    "synthetic": false
  },
  {
    "name": "emotion.disdain",
    "op": 106,
    "min": 0,
    "max": 1,
    "synthetic": false
  },
  {
    "name": "emotion.angry",
    "op": 107,
    "min": 0,
    "max": 1,
    "synthetic": false
  },
  {
    "name": "emotion.fierce",
    "op": 108,
    "min": 0,
    "max": 1,
    "synthetic": false
  },
  {
    "name": "emotion.clingy",
    "op": 109,
    "min": 0,
    "max": 1,
    "synthetic": true
  },
  {
    "name": "emotion.shy",
    "op": 110,
    "min": 0,
    "max": 1,
    "synthetic": false
  },
  {
    "name": "emotion.enjoyment",
    "op": 111,
    "min": 0,
    "max": 1,
    "synthetic": false
  },
  {
    "name": "emotion.thinking",
    "op": 112,
    "min": 0,
    "max": 1,
    "synthetic": false
  },
  {
    "name": "emotion.confused",
    "op": 113,
    "min": 0,
    "max": 1,
    "synthetic": false
  },
  {
    "name": "emotion.dizzy",
    "op": 114,
    "min": 0,
    "max": 1,
    "synthetic": false
  },
  {
    "name": "emotion.sleepy",
    "op": 115,
    "min": 0,
    "max": 1,
    "synthetic": false
  },
  {
    "name": "emotion.sleep",
    "op": 116,
    "min": 0,
    "max": 1,
    "synthetic": false
  },
  {
    "name": "emotion.surprised",
    "op": 117,
    "min": 0,
    "max": 1,
    "synthetic": false
  },
  {
    "name": "physics.tailImpulse",
    "op": 2,
    "min": -1,
    "max": 1,
    "synthetic": true
  },
  {
    "name": "expression.yawn",
    "op": 15,
    "min": 0,
    "max": 0,
    "synthetic": false
  },
  {
    "name": "runtime.pause",
    "op": 5,
    "min": 0,
    "max": 0,
    "synthetic": true
  },
  {
    "name": "runtime.resume",
    "op": 6,
    "min": 0,
    "max": 0,
    "synthetic": true
  },
  {
    "name": "runtime.reset",
    "op": 7,
    "min": 0,
    "max": 0,
    "synthetic": true
  }
].map(Object.freeze));
export function resolveFmc162Command(name,value,profile){
 if(!['fmc144','synthetic'].includes(profile)||typeof name!=='string'||typeof value!=='number'||!Number.isFinite(value))return null;
 const row=FMC162_COMMANDS.find(r=>r.name===name);
 return row&&value>=row.min&&value<=row.max&&(profile==='fmc144'||row.synthetic)?row.op:null;
}
