# M1-02 · V6.2 鼻部 Rig 完整集成候选

用户人工验收 V6.1：效果不错、基本符合要求，补充耸鼻、嗅闻等鼻部动作。V6.1 为已验收面部造型基线，不重新调整原造型。V6.2 从精确 V6.1 私有 GLB 生成鼻部位置/法线 Morph（noseScrunch、nostrilPlus、nostrilMinus），仅作用于鼻区 239 个渲染顶点；限制为完全头部蒙皮且无旧下颌位置修正的区域，同位置接缝一致。口腔 primitive 同步追加三个零位移目标以保持权重轨道兼容。125 组参数组合无局部翻面或零面积面，局部边长比 0.7914–1.5609，幅度仍需人工动态评估。独立鼻部诊断 hash 90143f90f4c7330a54157d20bb2e83c40ebcc596438c26a3aaca1fcbc667506e；不将其作为最终集成资产。

共享 nose-presets.json 定义原六种表情的鼻部补充及五种专项动作（耸鼻、鼻翼张合、嗅闻、轻颤、喷嚏）。将原六段 Face 表情的鼻部权重轨道升级，其余轨道保留；新增五段完整专项动画，含耳、鬃毛、视线、下颌、眼睑、舌头与头部俯仰轨道。12 项面部控制支持限幅、平滑、混合、复位；V6.2 两个主体 primitive 的五目标（2下颌+3鼻部）同步控制。V6.0/V6.1 两目标模式仍兼容且不启用鼻部 UI。头部俯仰属于烘焙动作轨道，不强制覆盖已有身体轨道；实验室选择鼻部专项预设自动选中对应动作，并使用该动画进度同步面部。V4.2 全身实时 IK 门禁未变。

集成资产 23,196,056 bytes、49,482 面、27 关节、56 clips；两次实际生成 hash 一致 59b3051161bc2addb86adab746d200d5f965d519c72735c8cb7a2f1291f84f27。322 个序列化全模型姿态检查：45 基础动作135样本顶点偏差0；6升级表情102样本鼻部位置支持区域之外偏差0；5专项85样本，所有采样零面积面0。注意位置支持外回归不等同法线/PBR回归。实际 GLB 层级映射到无依赖运行时，16,464 轨道键值最大误差2.98e-8；旧 V6.0/V6.1 各9,000项保持兼容；另检查622个头部烘焙轨道键值最大误差2.94e-8。7个本地数学/门禁测试、核心独立 strict TS 检查通过。新增 Three GLTFLoader 五目标合成回归及浏览器门禁测试，待远程工程预检。真实私有 GLB 未上传公开仓库；CPU颜色/深度投影、离散采样不是实际PBR、连续碰撞或最终美术验收。本地完整npm依赖不可联网安装，未运行完整本地预检。

复现（真实私有输入，Python NumPy/SciPy/Pillow/Numba，Node22）：

```sh
OPENBLAS_NUM_THREADS=1 python tools/assets/prepare_nose_v62.py <v61.glb> <probe-dir>
OPENBLAS_NUM_THREADS=1 python tools/assets/integrate_nose.py <probe-dir>/jade-dragon-01-nose-probe-v6.2.glb packages/pet-core/src/face-presets.json packages/pet-core/src/nose-presets.json <v62-dir>
OPENBLAS_NUM_THREADS=1 python tools/assets/verify_integrated_nose.py <probe-dir>/jade-dragon-01-nose-probe-v6.2.glb <v62-dir>/jade-dragon-01-face-v6.2.glb <v62-dir>
node --experimental-strip-types tools/assets/verify_face_runtime.mjs <v62-dir>/jade-dragon-01-face-v6.2.glb
```

V6.1 [预检](https://github.com/billsu077783/virtual-pet-sdk/actions/runs/47844981917)及[部署](https://github.com/billsu077783/virtual-pet-sdk/actions/runs/47845121694)均成功。V6.2 待工程预检/部署及人工动态验收，不冻结新鼻部资产、不合并 PR #5。M1-02 仍未完成：全身实时 IK 适配、资产精简、40K预算及可编辑源工程待推进。