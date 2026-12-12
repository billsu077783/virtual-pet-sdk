# M1-02 · V6.0 面部集成任务包（诊断候选）

本轮集中完成牙舌集成、局部眼缘/眼睑/口腔材质精修、六个组合表情及统一实时面部接口。V5.4 按仓库生成脚本重新生成 V5.6、V5.7，两个 hash 均与原记录严格相同；实际在精确 V5.7 上运行 oral.py，V5.8 集成 hash 5a3441aee1f172d3ac37ff624b9e4065e411555af33e1c14ce85b2bc7fa2ab43。三视角×五开口比例，闭嘴牙舌零可见像素，完全张嘴四牙及舌均可见。已解除上一轮二进制恢复阻塞。

V6.0 改为使用原始邻近皮肤采样及稳健颜色过渡替代眼缘拉长的UV；细化上下眼睑颜色和闭合线色彩过渡，调整牙釉/舌头材质。没有重做眼球/眼睑几何和牙龈雕刻。闭眼仍有覆盖片感，眼白和原母版存在造型差异，不标记最终美术验收通过。

保留 27 关节、45 原动画定义、原主体网格及贴图，新增开心、惊讶、困倦、疑惑、兴奋、叫唤六段 2 秒动画。最终 51 clips、49482 面、20226916 bytes，两次生成 SHA-256 完全一致 fc58ca8a888f5044335fb6765e7f64ca5d2ac9633b38683eb6857d3861cbf4d5。共享 face-presets.json，离线烘焙及实时控制使用同一组规范化参数；9 项控制：下颌、双眼睑、水平/垂直视线、双耳、鬃毛、舌头。舌头位移受下颌开口限制；支持参数限幅、插值、半衰期平滑切换及复位。Three 适配器将修正 Morph 同步写到两个主体/口腔 primitive 及两侧上下眼睑，验证头部/下颌挂接和绑定轴。实验室精确 SHA-256 门禁，未验证资产不能启用面部覆盖；启用后每次在 baked mixer 之后写面部，不改头颈或身体轨道。手动控制直接应用，平滑过渡提供给 API；预设跟随当前播放进度。V4.1/V4.2 实时足底 IK 门禁不变；V6.0 不直接加入实时全身 IK。

自动验证：六个组合表情各17姿态共102全模型几何采样，无零面积三角面；最差外表面边长比约1.987，仍有局部拉伸。24组CPU全模型深度/颜色投影检查：双眼闭合12组及单眼眨眼6组通过、闭嘴牙舌不露、张嘴牙舌可见、无深色眼窝后壁像素；仅有限姿态与角度，不代表连续无碰撞。9,000 个真实序列化轨道关键帧对比、最大分量误差2.98e-8；节点层级映射为无依赖测试场景，非实际 Three 加载验证。6 个本地 Node 数学/门禁单测及独立 strict TS 检查成功；新增真实 Three GLTFLoader 多 primitive 合成测试及浏览器未验证资产门禁检查，远程 CI 结果以 Actions 为准。未运行本地完整 npm precheck（无法联网安装依赖）。V5.8 远程预检 [47838512239](https://github.com/billsu077783/virtual-pet-sdk/actions/runs/47838512239) 已成功，部署 [47838694406](https://github.com/billsu077783/virtual-pet-sdk/actions/runs/47838694406) 已成功。

本地复现（真实资产留在私有目录；Python NumPy/SciPy/Pillow/Numba；Node 22）：
```sh
OPENBLAS_NUM_THREADS=1 python tools/assets/prepare_eye_spheres_v56.py <v54.glb> <v56-dir>
OPENBLAS_NUM_THREADS=1 python tools/assets/prepare_spherical_lids_v57.py <v56.glb> <v57-dir>
OPENBLAS_NUM_THREADS=1 python tools/assets/oral.py <v57.glb> <v58-dir>
OPENBLAS_NUM_THREADS=1 python tools/assets/refine_face_v60.py <v58-dir>/oral-v58.glb packages/pet-core/src/face-presets.json <v60-dir>
OPENBLAS_NUM_THREADS=1 python tools/assets/verify_face_v60.py <v58-dir>/oral-v58.glb <v60-dir>/jade-dragon-01-face-v6.0.glb <v60-dir>
node --experimental-strip-types tools/assets/verify_face_runtime.mjs <v60-dir>/jade-dragon-01-face-v6.0.glb
```

原/生成 GLB 和纹理均不提交公开仓库。仍需真实 PBR、闭眼和眼窝造型/口腔精修、碰撞、全部动作视觉回归、可编辑源工程、历史数据清理和 40K 性能预算验证。不能将 V6.0 候选冻结、替换 V4.2 或合并 PR #5；M1-02 继续进行中。