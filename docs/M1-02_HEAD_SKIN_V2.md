# M1-02 · 头部局部蒙皮诊断 v2
真实 Clean v1 输入，冻结原有 39,998 tris / 30,835 vertices；原始 BIN 前缀、所有原 accessor、PBR 材质与贴图字节不变。固定上一轮 pivot，筛选扩大颈部至上胸过渡的权重场，保持指定下身、尾部区域固定，头部刚性权重 1。按新旧过渡区域并集 6,364 条非零索引边统一比较；四方向超过20%长度变化边数由 206/224/73/68 降为 13/16/9/6。P95 同口径下降；仍有最大 1.674 倍局部拉伸，不能声称已解决全部形变。两轮过渡区分别 3640、6315 条边；扩大范围可能影响上胸外观。实际精确同坐标接缝权重一致、无零面积面、指定尾部区域不动、解析模型 Jacobian 正值（不代表无自相交）。
实际生成头部双关节蒙皮 GLB：1 skin、2 joints、4 clips（左右转头±15°、歪头±10°），head_anchor 挂到 head_probe_joint；序列化权重、逆绑定矩阵、动画中点四元数已复核，静止绑定为单位变换。两次实际运行 SHA-256 一致。命令 `python tools/assets/prepare_neck_v2.py <clean-v1.glb> <private-output-dir>`；NumPy，严格 hash 门槛、独占写出。诊断摘要见 M1-02_HEAD_SKIN_V2.json，完整报告由脚本生成。

预览 `asset-compare.html?headprobe=1` 左侧导入 Clean v1，右侧导入诊断 GLB，选动画、循环播放/暂停、进度定位及复位。仅在播放时运行帧循环，后台/清除/离开页面停止。浏览器合成动画 fixture 用于工程验证，不代替真实模型渲染。原始资产及输出不提交公开仓库。未进行真实 PBR 动态视觉、自相交、正式骨骼法线质量测试，也未完成眼部独立结构、专业重拓扑、烘焙、全身骨骼或 .blend 文件；当前只做 M1-02 可变形性验证，M3 未开始。上轮预检 [成功](https://github.com/billsu077783/virtual-pet-sdk/actions/runs/47784964094)。

## CI 启动故障修复
[失败日志](https://github.com/billsu077783/virtual-pet-sdk/actions/runs/47786200737)：15 项 Node 单测、类型检查、生产构建已通过；Chromium 启动阶段在 DevToolsActivePort 15 秒门槛超时，尚未进入页面测试。提高启动等待上限至 45 秒，实际等待 DevTools page target 可用，允许最多两次启动（独立 profile、清理旧进程），记录每次失败 stderr；CDP 握手有明确超时。仅启动阶段重试，不跳过或重试失败的渲染断言。根因尚未由 stderr 证实，不宣称应用已验收；需新 CI 验证。