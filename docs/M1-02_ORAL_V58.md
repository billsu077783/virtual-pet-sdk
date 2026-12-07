# M1-02 · V5.8 牙齿及舌头独立口腔模块

V5.7 远程预检及部署均成功，但本轮本地可恢复真实二进制为 V5.4（SHA-256 638f8c4477f7895ef1fb7f19548c3c71fc00b4e7193ed54db5fe4c7caa79d250），V5.7 仅有对照图与仓库生成代码，未恢复其 GLB。故本轮从 V5.4 的实际口腔、下颌节点验证独立模块，不标记 V5.7 集成完成。生成入口接受两种精确源 hash；V5.7 尚未实跑，必须恢复资产后独立复核。

两颗上牙连接 head_probe，两颗下牙及舌头连接 jaw_probe，每个为封闭椭球诊断网格、独立材质，新增 1440 三角面，27 关节、45 原动画定义及既有网格、贴图、蒙皮和二进制前缀保留。序列化后各新增网格边关联均为2、无零面积面。两次最终生成 hash 一致 3363c43dab6b5c569135faba980db01d40be3bf737e73c3a6e7b01c79599ca3e。初版舌头被遮挡、全开下牙不显，调整下牙与舌头位置后，3 视角×5 开口比例的 CPU 深度投影显示闭嘴 3/3 牙舌可见像素为0；完全张嘴时四牙及舌头均有可见像素。这里只计算头部静止、下颌旋转及对应修正 Morph/LBS，不是实际动画播放器、PBR 或碰撞验证。椭球为诊断造型，尚未精修牙龈、舌头独立运动或口腔碰撞。

复现（本地私有资产；Python/NumPy/SciPy/Pillow/Numba）：
```sh
OPENBLAS_NUM_THREADS=1 python tools/assets/oral.py <v54-or-v57.glb> <output-dir>
OPENBLAS_NUM_THREADS=1 python tools/assets/verify_oral.py <output-dir>/oral-v58.glb <output-dir>
```
生成脚本及投影脚本 Git blob e8095b0c780d1eaba824a59ab5fcafaf48be9c39 / 5e9b005f5ff9b539b40dc7a34a6dad7486568e2d 与本地实跑版本一致。未执行本地完整 npm precheck，未改网页，不公开提交私有 GLB。V5.7 [预检](https://github.com/billsu077783/virtual-pet-sdk/actions/runs/47823663580)和[部署](https://github.com/billsu077783/virtual-pet-sdk/actions/runs/47823791719)成功。下一步恢复或按仓库脚本复现 V5.7，完成牙舌集成及组合表情验证；保持 V4.2 实时基线，不冻结、不合并 PR。M1-02 未完成，不要求人工验收。