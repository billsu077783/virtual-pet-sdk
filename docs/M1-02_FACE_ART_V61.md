# M1-02 · V6.1 面部美术精修候选

从精确 V6.0 私有真实 GLB（SHA-256 fc58ca8a888f5044335fb6765e7f64ca5d2ac9633b38683eb6857d3861cbf4d5）出发，保留既有 27 关节、51 段动画及实时控制契约。本次不扩大基础功能，集中改善造型：

- 四片眼睑重新分布边缘顶点，闭合线改为带两侧收尾的浅弧，上下睑保持小幅重叠。重算法线和四级位置/法线 Morph，保持原索引和顶点数。
- 使用原 2K 贴图的邻近皮肤颜色，以及经人工对照选择的鳞片细节采样区域，生成四张 512×128 眼睑纹理；加深移动闭合线，柔化下睑色彩。初次高频纹理条纹感明显，弃用，改用自然鳞片区域及低强度细节。固定眼缘按原相邻色重新混合，仍可见原眼区轮廓线。
- 仅在接近原眼白填充色的像素作奶油色渐变和边缘柔和处理，保留原虹膜主要颜色；眼材质粗糙度 .32。将四颗椭球牙改为圆钝渐尖的小牙形态，牙齿不扩大原包围范围；舌头增浅中沟，重算法线并细化牙釉、舌面材质。原口腔外壳保持完全不变。未增加三角面。
- 原主体网格、口腔壳、原三张图像、节点、skin 和 51 段动画定义保持不变；新资产 49482 面、20776668 字节。两次生成 SHA-256 均为 ecaa5ef07535f189851ff8befd1b6daa29b08a2e1d2bc71a83a71d69883b55d4。保留 V6.0 作为对照。

实际序列化 51 段×9 个姿态（459 个）全模型采样无零面积面；原主体和口腔壳位置逐分量偏差 0。四片眼睑×四区间×33 采样（528 个），最小采样顶点球面净距 .000660421496，最小双倍三角面积 1.2052849067e-5；不是连续三角面碰撞检测。24 组 CPU 投影：闭眼眼球无外露、左右各三视角 wink 通过、闭嘴牙舌不露、全张嘴四牙及舌可见、眼窝后壁可见像素0。六个组合表情仍通过原采样检查。两种精确资产各 9000 个序列化轨道与实时适配器对比，最大分量误差 2.98e-8。6 个本地 Node 测试及独立 strict TS 检查通过。实时面部门禁新增 V6.1 精确尺寸与 SHA，保留 V6.0，未改变 V4.2 全身 IK 门禁。

本地复现（Python NumPy/SciPy/Pillow/Numba；Node 22；私有资产）：

```sh
OPENBLAS_NUM_THREADS=1 python tools/assets/refine_face_v61.py <v60.glb> <v61-dir>
OPENBLAS_NUM_THREADS=1 python tools/assets/verify_face_v60.py <v60.glb> <v61-dir>/jade-dragon-01-face-v6.1.glb <v61-dir>
OPENBLAS_NUM_THREADS=1 python tools/assets/verify_art_v61.py <v60.glb> <v61-dir>/jade-dragon-01-face-v6.1.glb <v61-dir>
node --experimental-strip-types tools/assets/verify_face_runtime.mjs <v61-dir>/jade-dragon-01-face-v6.1.glb
```

生成/回归脚本 Git blob 7dbc46f12cce27f3618a6764406f42cf7d2e6159 / bc434d30bc417bc2519e488857d77088473ccd27 与本地实际运行版一致。原预检 [V6.0](https://github.com/billsu077783/virtual-pet-sdk/actions/runs/47842055151) 和 [部署](https://github.com/billsu077783/virtual-pet-sdk/actions/runs/47842202781) 成功。本轮改动实验室 SHA 门禁及版本说明；完整 npm precheck 未本地运行（无依赖联网安装），真实 PBR 和 GLTFLoader 私有模型实际播放未执行，新增法线、材质、纹理的最终效果需人工验收。未完成 Blender 工程、全身实时 IK 适配、40K/资产压缩。本轮是最终美术候选交付供验收，不声称美术最终验收通过，不冻结、不合并 PR。原始/生成 GLB 和图像不公开提交。