// FMC-01 diagnostic contract, never production admission.
export const CONTRACT={
  "schemaVersion": 1,
  "status": "diagnostic-only",
  "asset": {
    "sha256": "e973ad9145d9127efed1af2a0da8232cd407b4621bf7325740eaf33e73a40703",
    "bytes": 116121552,
    "joints": 35,
    "clips": 100,
    "idleClipIndex": 82,
    "idleClipName": "R26H Idle hold"
  },
  "coordinates": {
    "quaternion": "xyzw",
    "up": "+Y",
    "front": "+Z",
    "rotation": "local neutral * qZ*qY*qX; head-only allocation; raw axes, not anatomical labels"
  },
  "controls": [
    {
      "id": "head.pitch",
      "group": "头颈",
      "label": "点头",
      "probeRange": [
        -45,
        45
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "head_probe",
        "axis": "x"
      }
    },
    {
      "id": "head.yaw",
      "group": "头颈",
      "label": "摇头",
      "probeRange": [
        -90,
        90
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "head_probe",
        "axis": "y"
      }
    },
    {
      "id": "head.roll",
      "group": "头颈",
      "label": "歪头",
      "probeRange": [
        -45,
        45
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "head_probe",
        "axis": "z"
      }
    },
    {
      "id": "pelvis_probe.x",
      "group": "骨盆与胸腰",
      "label": "pelvis_probe X",
      "probeRange": [
        -90,
        90
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "pelvis_probe",
        "axis": "x"
      }
    },
    {
      "id": "pelvis_probe.y",
      "group": "骨盆与胸腰",
      "label": "pelvis_probe Y",
      "probeRange": [
        -90,
        90
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "pelvis_probe",
        "axis": "y"
      }
    },
    {
      "id": "pelvis_probe.z",
      "group": "骨盆与胸腰",
      "label": "pelvis_probe Z",
      "probeRange": [
        -90,
        90
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "pelvis_probe",
        "axis": "z"
      }
    },
    {
      "id": "spine_probe.x",
      "group": "骨盆与胸腰",
      "label": "spine_probe X",
      "probeRange": [
        -30,
        30
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "spine_probe",
        "axis": "x"
      }
    },
    {
      "id": "spine_probe.y",
      "group": "骨盆与胸腰",
      "label": "spine_probe Y",
      "probeRange": [
        -30,
        30
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "spine_probe",
        "axis": "y"
      }
    },
    {
      "id": "spine_probe.z",
      "group": "骨盆与胸腰",
      "label": "spine_probe Z",
      "probeRange": [
        -30,
        30
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "spine_probe",
        "axis": "z"
      }
    },
    {
      "id": "chest_probe.x",
      "group": "骨盆与胸腰",
      "label": "chest_probe X",
      "probeRange": [
        -30,
        30
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "chest_probe",
        "axis": "x"
      }
    },
    {
      "id": "chest_probe.y",
      "group": "骨盆与胸腰",
      "label": "chest_probe Y",
      "probeRange": [
        -30,
        30
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "chest_probe",
        "axis": "y"
      }
    },
    {
      "id": "chest_probe.z",
      "group": "骨盆与胸腰",
      "label": "chest_probe Z",
      "probeRange": [
        -30,
        30
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "chest_probe",
        "axis": "z"
      }
    },
    {
      "id": "posX_hip.x",
      "group": "下肢",
      "label": "posX_hip X",
      "probeRange": [
        -90,
        90
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "posX_hip",
        "axis": "x"
      }
    },
    {
      "id": "posX_hip.y",
      "group": "下肢",
      "label": "posX_hip Y",
      "probeRange": [
        -90,
        90
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "posX_hip",
        "axis": "y"
      }
    },
    {
      "id": "posX_hip.z",
      "group": "下肢",
      "label": "posX_hip Z",
      "probeRange": [
        -90,
        90
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "posX_hip",
        "axis": "z"
      }
    },
    {
      "id": "posX_knee.x",
      "group": "下肢",
      "label": "posX_knee X",
      "probeRange": [
        -90,
        90
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "posX_knee",
        "axis": "x"
      }
    },
    {
      "id": "posX_knee.y",
      "group": "下肢",
      "label": "posX_knee Y",
      "probeRange": [
        -90,
        90
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "posX_knee",
        "axis": "y"
      }
    },
    {
      "id": "posX_knee.z",
      "group": "下肢",
      "label": "posX_knee Z",
      "probeRange": [
        -90,
        90
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "posX_knee",
        "axis": "z"
      }
    },
    {
      "id": "posX_ankle.x",
      "group": "下肢",
      "label": "posX_ankle X",
      "probeRange": [
        -90,
        90
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "posX_ankle",
        "axis": "x"
      }
    },
    {
      "id": "posX_ankle.y",
      "group": "下肢",
      "label": "posX_ankle Y",
      "probeRange": [
        -90,
        90
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "posX_ankle",
        "axis": "y"
      }
    },
    {
      "id": "posX_ankle.z",
      "group": "下肢",
      "label": "posX_ankle Z",
      "probeRange": [
        -90,
        90
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "posX_ankle",
        "axis": "z"
      }
    },
    {
      "id": "negX_hip.x",
      "group": "下肢",
      "label": "negX_hip X",
      "probeRange": [
        -90,
        90
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "negX_hip",
        "axis": "x"
      }
    },
    {
      "id": "negX_hip.y",
      "group": "下肢",
      "label": "negX_hip Y",
      "probeRange": [
        -90,
        90
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "negX_hip",
        "axis": "y"
      }
    },
    {
      "id": "negX_hip.z",
      "group": "下肢",
      "label": "negX_hip Z",
      "probeRange": [
        -90,
        90
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "negX_hip",
        "axis": "z"
      }
    },
    {
      "id": "negX_knee.x",
      "group": "下肢",
      "label": "negX_knee X",
      "probeRange": [
        -90,
        90
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "negX_knee",
        "axis": "x"
      }
    },
    {
      "id": "negX_knee.y",
      "group": "下肢",
      "label": "negX_knee Y",
      "probeRange": [
        -90,
        90
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "negX_knee",
        "axis": "y"
      }
    },
    {
      "id": "negX_knee.z",
      "group": "下肢",
      "label": "negX_knee Z",
      "probeRange": [
        -90,
        90
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "negX_knee",
        "axis": "z"
      }
    },
    {
      "id": "negX_ankle.x",
      "group": "下肢",
      "label": "negX_ankle X",
      "probeRange": [
        -90,
        90
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "negX_ankle",
        "axis": "x"
      }
    },
    {
      "id": "negX_ankle.y",
      "group": "下肢",
      "label": "negX_ankle Y",
      "probeRange": [
        -90,
        90
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "negX_ankle",
        "axis": "y"
      }
    },
    {
      "id": "negX_ankle.z",
      "group": "下肢",
      "label": "negX_ankle Z",
      "probeRange": [
        -90,
        90
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "negX_ankle",
        "axis": "z"
      }
    },
    {
      "id": "tail_base.x",
      "group": "尾巴",
      "label": "tail_base X",
      "probeRange": [
        -90,
        90
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "tail_base",
        "axis": "x"
      }
    },
    {
      "id": "tail_base.y",
      "group": "尾巴",
      "label": "tail_base Y",
      "probeRange": [
        -90,
        90
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "tail_base",
        "axis": "y"
      }
    },
    {
      "id": "tail_base.z",
      "group": "尾巴",
      "label": "tail_base Z",
      "probeRange": [
        -90,
        90
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "tail_base",
        "axis": "z"
      }
    },
    {
      "id": "tail_mid.x",
      "group": "尾巴",
      "label": "tail_mid X",
      "probeRange": [
        -90,
        90
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "tail_mid",
        "axis": "x"
      }
    },
    {
      "id": "tail_mid.y",
      "group": "尾巴",
      "label": "tail_mid Y",
      "probeRange": [
        -90,
        90
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "tail_mid",
        "axis": "y"
      }
    },
    {
      "id": "tail_mid.z",
      "group": "尾巴",
      "label": "tail_mid Z",
      "probeRange": [
        -90,
        90
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "tail_mid",
        "axis": "z"
      }
    },
    {
      "id": "tail_bend.x",
      "group": "尾巴",
      "label": "tail_bend X",
      "probeRange": [
        -90,
        90
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "tail_bend",
        "axis": "x"
      }
    },
    {
      "id": "tail_bend.y",
      "group": "尾巴",
      "label": "tail_bend Y",
      "probeRange": [
        -90,
        90
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "tail_bend",
        "axis": "y"
      }
    },
    {
      "id": "tail_bend.z",
      "group": "尾巴",
      "label": "tail_bend Z",
      "probeRange": [
        -90,
        90
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "tail_bend",
        "axis": "z"
      }
    },
    {
      "id": "tail_tip.x",
      "group": "尾巴",
      "label": "tail_tip X",
      "probeRange": [
        -90,
        90
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "tail_tip",
        "axis": "x"
      }
    },
    {
      "id": "tail_tip.y",
      "group": "尾巴",
      "label": "tail_tip Y",
      "probeRange": [
        -90,
        90
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "tail_tip",
        "axis": "y"
      }
    },
    {
      "id": "tail_tip.z",
      "group": "尾巴",
      "label": "tail_tip Z",
      "probeRange": [
        -90,
        90
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "tail_tip",
        "axis": "z"
      }
    },
    {
      "id": "R26H_posX_shoulder.x",
      "group": "肩肘腕",
      "label": "R26H_posX_shoulder X",
      "probeRange": [
        -90,
        90
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "R26H_posX_shoulder",
        "axis": "x"
      }
    },
    {
      "id": "R26H_posX_shoulder.y",
      "group": "肩肘腕",
      "label": "R26H_posX_shoulder Y",
      "probeRange": [
        -90,
        90
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "R26H_posX_shoulder",
        "axis": "y"
      }
    },
    {
      "id": "R26H_posX_shoulder.z",
      "group": "肩肘腕",
      "label": "R26H_posX_shoulder Z",
      "probeRange": [
        -90,
        90
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "R26H_posX_shoulder",
        "axis": "z"
      }
    },
    {
      "id": "R26H_posX_elbow.x",
      "group": "肩肘腕",
      "label": "R26H_posX_elbow X",
      "probeRange": [
        -90,
        90
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "R26H_posX_elbow",
        "axis": "x"
      }
    },
    {
      "id": "R26H_posX_elbow.y",
      "group": "肩肘腕",
      "label": "R26H_posX_elbow Y",
      "probeRange": [
        -90,
        90
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "R26H_posX_elbow",
        "axis": "y"
      }
    },
    {
      "id": "R26H_posX_elbow.z",
      "group": "肩肘腕",
      "label": "R26H_posX_elbow Z",
      "probeRange": [
        -90,
        90
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "R26H_posX_elbow",
        "axis": "z"
      }
    },
    {
      "id": "R26H_posX_wrist.x",
      "group": "肩肘腕",
      "label": "R26H_posX_wrist X",
      "probeRange": [
        -90,
        90
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "R26H_posX_wrist",
        "axis": "x"
      }
    },
    {
      "id": "R26H_posX_wrist.y",
      "group": "肩肘腕",
      "label": "R26H_posX_wrist Y",
      "probeRange": [
        -90,
        90
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "R26H_posX_wrist",
        "axis": "y"
      }
    },
    {
      "id": "R26H_posX_wrist.z",
      "group": "肩肘腕",
      "label": "R26H_posX_wrist Z",
      "probeRange": [
        -90,
        90
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "R26H_posX_wrist",
        "axis": "z"
      }
    },
    {
      "id": "R26H_negX_shoulder.x",
      "group": "肩肘腕",
      "label": "R26H_negX_shoulder X",
      "probeRange": [
        -90,
        90
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "R26H_negX_shoulder",
        "axis": "x"
      }
    },
    {
      "id": "R26H_negX_shoulder.y",
      "group": "肩肘腕",
      "label": "R26H_negX_shoulder Y",
      "probeRange": [
        -90,
        90
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "R26H_negX_shoulder",
        "axis": "y"
      }
    },
    {
      "id": "R26H_negX_shoulder.z",
      "group": "肩肘腕",
      "label": "R26H_negX_shoulder Z",
      "probeRange": [
        -90,
        90
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "R26H_negX_shoulder",
        "axis": "z"
      }
    },
    {
      "id": "R26H_negX_elbow.x",
      "group": "肩肘腕",
      "label": "R26H_negX_elbow X",
      "probeRange": [
        -90,
        90
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "R26H_negX_elbow",
        "axis": "x"
      }
    },
    {
      "id": "R26H_negX_elbow.y",
      "group": "肩肘腕",
      "label": "R26H_negX_elbow Y",
      "probeRange": [
        -90,
        90
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "R26H_negX_elbow",
        "axis": "y"
      }
    },
    {
      "id": "R26H_negX_elbow.z",
      "group": "肩肘腕",
      "label": "R26H_negX_elbow Z",
      "probeRange": [
        -90,
        90
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "R26H_negX_elbow",
        "axis": "z"
      }
    },
    {
      "id": "R26H_negX_wrist.x",
      "group": "肩肘腕",
      "label": "R26H_negX_wrist X",
      "probeRange": [
        -90,
        90
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "R26H_negX_wrist",
        "axis": "x"
      }
    },
    {
      "id": "R26H_negX_wrist.y",
      "group": "肩肘腕",
      "label": "R26H_negX_wrist Y",
      "probeRange": [
        -90,
        90
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "R26H_negX_wrist",
        "axis": "y"
      }
    },
    {
      "id": "R26H_negX_wrist.z",
      "group": "肩肘腕",
      "label": "R26H_negX_wrist Z",
      "probeRange": [
        -90,
        90
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "R26H_negX_wrist",
        "axis": "z"
      }
    },
    {
      "id": "root.x",
      "group": "整体位姿",
      "label": "整体平移 X",
      "probeRange": [
        -0.5,
        0.5
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "model",
      "available": true,
      "binding": {
        "node": "outerRoot",
        "axis": "x"
      }
    },
    {
      "id": "root.y",
      "group": "整体位姿",
      "label": "整体平移 Y",
      "probeRange": [
        -0.5,
        0.5
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "model",
      "available": true,
      "binding": {
        "node": "outerRoot",
        "axis": "y"
      }
    },
    {
      "id": "root.z",
      "group": "整体位姿",
      "label": "整体平移 Z",
      "probeRange": [
        -0.5,
        0.5
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "model",
      "available": true,
      "binding": {
        "node": "outerRoot",
        "axis": "z"
      }
    },
    {
      "id": "root.yaw",
      "group": "整体位姿",
      "label": "整体航向",
      "probeRange": [
        -180,
        180
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "deg",
      "available": true,
      "binding": {
        "node": "outerRoot",
        "axis": "y"
      }
    },
    {
      "id": "face.jaw",
      "group": "现有面部",
      "label": "下颌",
      "probeRange": [
        0,
        1
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "unit",
      "available": true,
      "binding": {
        "recipe": "jaw"
      }
    },
    {
      "id": "face.blinkPlus",
      "group": "现有面部",
      "label": "+X眼睑",
      "probeRange": [
        0,
        1
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "unit",
      "available": true,
      "binding": {
        "recipe": "blinkPlus"
      }
    },
    {
      "id": "face.blinkMinus",
      "group": "现有面部",
      "label": "−X眼睑",
      "probeRange": [
        0,
        1
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "unit",
      "available": true,
      "binding": {
        "recipe": "blinkMinus"
      }
    },
    {
      "id": "face.gazePlusX",
      "group": "现有面部",
      "label": "+X眼水平",
      "probeRange": [
        -1,
        1
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "unit",
      "available": true,
      "binding": {
        "recipe": "gazePlusX"
      }
    },
    {
      "id": "face.gazePlusY",
      "group": "现有面部",
      "label": "+X眼垂直",
      "probeRange": [
        -1,
        1
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "unit",
      "available": true,
      "binding": {
        "recipe": "gazePlusY"
      }
    },
    {
      "id": "face.gazeMinusX",
      "group": "现有面部",
      "label": "−X眼水平",
      "probeRange": [
        -1,
        1
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "unit",
      "available": true,
      "binding": {
        "recipe": "gazeMinusX"
      }
    },
    {
      "id": "face.gazeMinusY",
      "group": "现有面部",
      "label": "−X眼垂直",
      "probeRange": [
        -1,
        1
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "unit",
      "available": true,
      "binding": {
        "recipe": "gazeMinusY"
      }
    },
    {
      "id": "face.earPlus",
      "group": "现有面部",
      "label": "+X耳",
      "probeRange": [
        -1,
        1
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "unit",
      "available": true,
      "binding": {
        "recipe": "earPlus"
      }
    },
    {
      "id": "face.earMinus",
      "group": "现有面部",
      "label": "−X耳",
      "probeRange": [
        -1,
        1
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "unit",
      "available": true,
      "binding": {
        "recipe": "earMinus"
      }
    },
    {
      "id": "face.mane",
      "group": "现有面部",
      "label": "鬃毛",
      "probeRange": [
        -1,
        1
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "unit",
      "available": true,
      "binding": {
        "recipe": "mane"
      }
    },
    {
      "id": "face.tongue",
      "group": "现有面部",
      "label": "舌伸缩",
      "probeRange": [
        0,
        1
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "unit",
      "available": true,
      "binding": {
        "recipe": "tongue"
      }
    },
    {
      "id": "face.noseScrunch",
      "group": "现有面部",
      "label": "耸鼻",
      "probeRange": [
        0,
        1
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "unit",
      "available": true,
      "binding": {
        "recipe": "noseScrunch"
      }
    },
    {
      "id": "face.nostrilPlus",
      "group": "现有面部",
      "label": "+X鼻翼",
      "probeRange": [
        0,
        1
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "unit",
      "available": true,
      "binding": {
        "recipe": "nostrilPlus"
      }
    },
    {
      "id": "face.nostrilMinus",
      "group": "现有面部",
      "label": "−X鼻翼",
      "probeRange": [
        0,
        1
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "unit",
      "available": true,
      "binding": {
        "recipe": "nostrilMinus"
      }
    },
    {
      "id": "extra.posX.brow",
      "group": "新增 Morph 候选",
      "label": "posX brow",
      "probeRange": [
        -1,
        1
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "unit",
      "available": false,
      "binding": {
        "unavailable": "not exported in pinned GLB"
      }
    },
    {
      "id": "extra.posX.corner",
      "group": "新增 Morph 候选",
      "label": "posX corner",
      "probeRange": [
        -1,
        1
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "unit",
      "available": false,
      "binding": {
        "unavailable": "not exported in pinned GLB"
      }
    },
    {
      "id": "extra.posX.cheekPuff",
      "group": "新增 Morph 候选",
      "label": "posX cheekPuff",
      "probeRange": [
        0,
        1
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "unit",
      "available": false,
      "binding": {
        "unavailable": "not exported in pinned GLB"
      }
    },
    {
      "id": "extra.posX.cheekLift",
      "group": "新增 Morph 候选",
      "label": "posX cheekLift",
      "probeRange": [
        0,
        1
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "unit",
      "available": false,
      "binding": {
        "unavailable": "not exported in pinned GLB"
      }
    },
    {
      "id": "extra.negX.brow",
      "group": "新增 Morph 候选",
      "label": "negX brow",
      "probeRange": [
        -1,
        1
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "unit",
      "available": false,
      "binding": {
        "unavailable": "not exported in pinned GLB"
      }
    },
    {
      "id": "extra.negX.corner",
      "group": "新增 Morph 候选",
      "label": "negX corner",
      "probeRange": [
        -1,
        1
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "unit",
      "available": false,
      "binding": {
        "unavailable": "not exported in pinned GLB"
      }
    },
    {
      "id": "extra.negX.cheekPuff",
      "group": "新增 Morph 候选",
      "label": "negX cheekPuff",
      "probeRange": [
        0,
        1
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "unit",
      "available": false,
      "binding": {
        "unavailable": "not exported in pinned GLB"
      }
    },
    {
      "id": "extra.negX.cheekLift",
      "group": "新增 Morph 候选",
      "label": "negX cheekLift",
      "probeRange": [
        0,
        1
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "unit",
      "available": false,
      "binding": {
        "unavailable": "not exported in pinned GLB"
      }
    },
    {
      "id": "extra.lip",
      "group": "新增 Morph 候选",
      "label": "lip",
      "probeRange": [
        -1,
        1
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "unit",
      "available": false,
      "binding": {
        "unavailable": "not exported in pinned GLB"
      }
    },
    {
      "id": "extra.posX_paw",
      "group": "新增 Morph 候选",
      "label": "posX_paw",
      "probeRange": [
        -1,
        1
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "unit",
      "available": false,
      "binding": {
        "unavailable": "not exported in pinned GLB"
      }
    },
    {
      "id": "extra.negX_paw",
      "group": "新增 Morph 候选",
      "label": "negX_paw",
      "probeRange": [
        -1,
        1
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "unit",
      "available": false,
      "binding": {
        "unavailable": "not exported in pinned GLB"
      }
    },
    {
      "id": "extra.breath",
      "group": "新增 Morph 候选",
      "label": "breath",
      "probeRange": [
        0,
        1
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "unit",
      "available": false,
      "binding": {
        "unavailable": "not exported in pinned GLB"
      }
    },
    {
      "id": "extra.tongue_vertical",
      "group": "新增 Morph 候选",
      "label": "tongue_vertical",
      "probeRange": [
        -1,
        1
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "unit",
      "available": false,
      "binding": {
        "unavailable": "not exported in pinned GLB"
      }
    },
    {
      "id": "extra.tongue_lateral",
      "group": "新增 Morph 候选",
      "label": "tongue_lateral",
      "probeRange": [
        -1,
        1
      ],
      "safeRange": null,
      "neutral": 0,
      "unit": "unit",
      "available": false,
      "binding": {
        "unavailable": "not exported in pinned GLB"
      }
    }
  ],
  "idle": {
    "R26H_posX_shoulder": [
      -0.07131081767742407,
      -0.1687766003271661,
      -0.07086458750755402,
      0.9805138635947813
    ],
    "R26H_posX_elbow": [
      -0.21268345033121344,
      -0.3053186480929498,
      -0.37631347098730883,
      0.8484895076754854
    ],
    "R26H_posX_wrist": [
      0.020657151751203102,
      0.39756941436829796,
      -0.1090069105331893,
      0.9108399070618204
    ],
    "R26H_negX_shoulder": [
      -0.07131081767742407,
      0.1687766003271661,
      0.07086458750755402,
      0.9805138635947813
    ],
    "R26H_negX_elbow": [
      -0.21268345033121344,
      0.3053186480929498,
      0.37631347098730883,
      0.8484895076754854
    ],
    "R26H_negX_wrist": [
      0.020657151751203102,
      -0.39756941436829796,
      0.1090069105331893,
      0.9108399070618204
    ]
  },
  "notes": [
    "No safe ranges certified; probe limits are not safety limits.",
    "No runtime IK, contact protection or animation mixing in this isolated diagnostic view; PSD is opt-in for the integrated profile only.",
    "Fourteen supplemental controls are disabled on base and enabled only on integrated diagnostic profile.",
    "Old arm chain remains at serialized rest; new R26H arms use clip 82 at t=0."
  ]
};
export const INTEGRATED_ASSET={sha256:"c7a129b494205c64fccd0a03ff8d59fdfed72dfc27bc7884a95f2858c1ea1dcc",bytes:117606508,joints:35,clips:100,idleClipIndex:82,idleClipName:"R26H Idle hold"};
export const INTEGRATED_BODY_KEYS=["jawCorrectHalf","jawCorrectFull","noseScrunch","nostrilPlus","nostrilMinus","FMC01_corrective_92","FMC01_corrective_95","FMC_negX_browUp","FMC_negX_browDown","FMC_negX_cornerUp","FMC_negX_cornerDown","FMC_negX_cheekPuff","FMC_negX_cheekLift","FMC_posX_browUp","FMC_posX_browDown","FMC_posX_cornerUp","FMC_posX_cornerDown","FMC_posX_cheekPuff","FMC_posX_cheekLift","FMC_lipRound","FMC_lipWide","FMC_posX_paw_curl","FMC_posX_paw_extend","FMC_negX_paw_curl","FMC_negX_paw_extend","FMC_breath"];
export const INTEGRATED_TONGUE_KEYS=["FMC_tongue_up","FMC_tongue_down","FMC_tongue_left","FMC_tongue_right"];
export function isChannelAvailable(c,profile="base"){return c.available||profile==="integrated";}
export function matchProfile(bytes,sha){if(bytes===CONTRACT.asset.bytes&&sha===CONTRACT.asset.sha256)return "base";if(bytes===INTEGRATED_ASSET.bytes&&sha===INTEGRATED_ASSET.sha256)return "integrated";return null;}
const JOINTS=["pelvis_probe","spine_probe","chest_probe","posX_hip","posX_knee","posX_ankle","negX_hip","negX_knee","negX_ankle","tail_base","tail_mid","tail_bend","tail_tip","R26H_posX_shoulder","R26H_posX_elbow","R26H_posX_wrist","R26H_negX_shoulder","R26H_negX_elbow","R26H_negX_wrist"];
function mul(a,b){return [a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];}
function axis(i,degrees){const a=degrees*Math.PI/360,q=[0,0,0,Math.cos(a)];q[i]=Math.sin(a);return q;}
function xyz(x,y,z){return mul(mul(axis(2,z),axis(1,y)),axis(0,x));}
function corrective(amount,count){const t=amount*count,i=Math.min(count-1,Math.floor(t)),u=t-i,w=Array(count).fill(0);if(i)w[i-1]=1-u;w[i]+=u;return w;}
export function normalizeControls(p={},profile="base"){const v={};for(const [id,value] of Object.entries(p)){const c=CONTRACT.controls.find(c=>c.id===id);if(!c)throw Error("Unknown FMC channel "+id);if(!isChannelAvailable(c,profile))throw Error("Channel not exported: "+id);if(typeof value!=="number"||!Number.isFinite(value))throw Error("Nonfinite FMC channel "+id);v[id]=Math.max(c.probeRange[0],Math.min(c.probeRange[1],value));}return v;}
export function resetGroup(p,group,profile="base"){const v=normalizeControls(p,profile);for(const c of CONTRACT.controls)if(c.group===group)delete v[c.id];return v;}
export function resolvePose(p={},profile="base",options={}){const v=normalizeControls(p,profile),get=id=>v[id]??0,rotations={};
for(const n of JOINTS)rotations[n]=mul(CONTRACT.idle[n]??[0,0,0,1],xyz(get(n+".x"),get(n+".y"),get(n+".z")));
rotations.head_probe=xyz(get("head.pitch"),get("head.yaw"),get("head.roll"));
const f=n=>get("face."+n),jaw=f("jaw");rotations.jaw_probe=axis(0,10*jaw);
for(const [side,s,sign] of [["posX","Plus",1],["negX","Minus",-1]]){rotations[side+"_eye_probe"]=mul(axis(0,-7*f("gaze"+s+"Y")),axis(1,10*f("gaze"+s+"X")));const e=f("ear"+s);rotations[side+"_ear"]=axis(2,sign*(e>=0?8:12)*e);rotations[side+"_mane"]=axis(1,8*f("mane"));}
rotations.rear_mane=axis(1,10*f("mane"));const z=.004*f("tongue")*jaw;
const morphs={dragon_mesh:[...corrective(jaw,2),f("noseScrunch"),f("nostrilPlus"),f("nostrilMinus")],"lid_overlay_+1":corrective(f("blinkPlus"),4),"lid_overlay_-1":corrective(f("blinkMinus"),4)};
if(profile==="integrated"){
 const w=new Map(); const pair=(key,positive,negative)=>{const v=get(key);w.set(positive,Math.max(0,v));w.set(negative,Math.max(0,-v));};
 for(const side of ["negX","posX"]){pair("extra."+side+".brow","FMC_"+side+"_browUp","FMC_"+side+"_browDown");pair("extra."+side+".corner","FMC_"+side+"_cornerUp","FMC_"+side+"_cornerDown");for(const k of ["cheekPuff","cheekLift"])w.set("FMC_"+side+"_"+k,get("extra."+side+"."+k));pair("extra."+side+"_paw","FMC_"+side+"_paw_curl","FMC_"+side+"_paw_extend");}
 pair("extra.lip","FMC_lipWide","FMC_lipRound");w.set("FMC_breath",get("extra.breath"));
 pair("extra.tongue_vertical","FMC_tongue_up","FMC_tongue_down");pair("extra.tongue_lateral","FMC_tongue_right","FMC_tongue_left");
 morphs.dragon_mesh.push(...INTEGRATED_BODY_KEYS.slice(5).map(k=>w.get(k)??0));
 morphs.tongue=INTEGRATED_TONGUE_KEYS.map(k=>w.get(k)??0);
 if(options.psd===true){const weights=poseCorrectiveWeights(poseCorrectiveFeature(rotations));for(let i=0;i<2;i++)morphs.dragon_mesh[INTEGRATED_BODY_KEYS.indexOf(PSD_KEYS[i])]=weights[i];}
}
return {rotations,translation:[get("root.x"),get("root.y"),get("root.z")],rootYaw:get("root.yaw")*Math.PI/180,tongue:[0,.35*z,z],morphs};}

export function sampleProbeSweep(channel,start,phase){
 if(!Number.isFinite(start)||!Number.isFinite(phase))throw Error("Invalid sweep input");
 const [lo,hi]=channel.probeRange,clamp=v=>Math.max(lo,Math.min(hi,v)),initial=clamp(start);
 const points=[initial,lo,channel.neutral,hi,initial],t=Math.max(0,Math.min(1,phase))*4,i=Math.min(3,Math.floor(t)),u=t-i,s=u*u*(3-2*u);
 return points[i]+(points[i+1]-points[i])*s;
}

export const PSD_KEYS=["FMC01_corrective_92","FMC01_corrective_95"];
const PSD_ARMS=["R26H_posX_shoulder","R26H_posX_elbow","R26H_posX_wrist","R26H_negX_shoulder","R26H_negX_elbow","R26H_negX_wrist"];
const PSD_ANCHORS=[[0.29925941716041754,0.15345526852253663,0.7426357799769744,0.42859265589163614,0.547590471558604,1.017213873379927,-0.1409214490911903,-0.8309584270888715,0.18167571210205666,0.29925941716041754,-0.15345526852253663,-0.7426357799769744,0.42859265589163614,-0.547590471558604,-1.017213873379927,-0.1409214490911903,0.8309584270888715,-0.18167571210205666],[-0.08762238070540573,-0.21732389492428486,-0.036948547873006665,-0.06168072439136876,-0.06905119171345275,0.04436125313860526,0.12229551630456853,-0.8780548469591282,-0.04856815665336244,-0.08762238070540573,0.21732389492428486,0.036948547873006665,-0.06168072439136876,0.06905119171345275,0.04436125313860526,0.12229551630456853,0.8780548469591282,0.04856815665336244]];
const PSD_WIDTH=0.45;
function unitQuat(q){if(!Array.isArray(q)||q.length!==4||!q.every(Number.isFinite))throw Error("Invalid diagnostic quaternion");const n=Math.hypot(...q);if(n<1e-12||!Number.isFinite(n))throw Error("Invalid diagnostic quaternion norm");return q.map(x=>x/n);}
export function poseCorrectiveFeature(rotations){const f=[];for(const n of PSD_ARMS){const [x,y,z,w]=unitQuat(CONTRACT.idle[n]);let q=unitQuat(mul([-x,-y,-z,w],unitQuat(rotations[n])));if(q[3]<0)q=q.map(x=>-x);const m=Math.hypot(q[0],q[1],q[2]);const scale=m>1e-12?2*Math.atan2(m,q[3])/m:2;f.push(q[0]*scale,q[1]*scale,q[2]*scale);}return f;}
export function poseCorrectiveWeights(f){if(!Array.isArray(f)||f.length!==18||!f.every(Number.isFinite)||f.some(x=>Math.abs(x)>Math.PI+1e-9))throw Error("Invalid diagnostic rotation vector");const clamp=x=>Math.max(0,Math.min(1,x));const smooth=x=>x*x*(3-2*x);const out=PSD_ANCHORS.map(a=>{const norm=a.reduce((s,x)=>s+x*x,0),s=f.reduce((r,x,i)=>r+x*a[i],0)/norm;const residual=Math.sqrt(f.reduce((r,x,i)=>r+(x-s*a[i])**2,0)/norm);return smooth(clamp(s))*smooth(clamp(1-residual/PSD_WIDTH))*clamp(1-Math.max(0,s-1)/.25);});const total=Math.max(1,out[0]+out[1]);return out.map(x=>x/total);}
