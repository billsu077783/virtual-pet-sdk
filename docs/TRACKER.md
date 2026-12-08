# 任务状态

| 任务 | 当前状态 | 验收证据 |
|---|---|---|
| M0-01 初始目录、Web Lab、数学单测、文档、CI | 主线基础设施已验收 | PR #1 合并 8faa3dd；[主线 CI](https://github.com/billsu077783/virtual-pet-sdk/actions/runs/47720414017) 与 [Pages](https://github.com/billsu077783/virtual-pet-sdk/actions/runs/47720413997) 成功；独立在线 PR 预览见 M0-PREVIEW |
| M0-PREVIEW 独立在线 PR 预览 | 首次独立入口已上线 | [PR #3 线上验证](https://github.com/billsu077783/virtual-pet-sdk/actions/runs/47722873471)；关闭清理及多个真实 PR 并行部署尚待实际事件验证；新增子页面与静态资源校验 |
| M0-02 浏览器渲染与生命周期验证 | 自动化验收通过，PR #2 已合并 | 4 项数学测试、25 项真实 Chromium 检查及生产构建通过：[CI](https://github.com/billsu077783/virtual-pet-sdk/actions/runs/47720852819)，合并 f8f2163；本次无主观造型变化，不要求人工视觉验收，真机性能仍待测 |
| M0-TECH-LEGACY A–E 建模实验 | 停止迭代，未通过视觉验收 | PR #3 head b40f917；用户 E2 反馈更差，历史代码和预览保留，不合并为正式资产 |
| M1-01 新标准角色概念及资产获取 | 用户视觉验收通过，Meshy master-v1 冻结（仅开发用途） | M1-01_MASTER_FREEZE.md；M1-01_MASTER.json；Tripo 双尾淘汰；发行授权待核验 |
| M1-02 高模精修、拓扑、贴图与 360°验收 | 进行中；V3冻结，V4.2实时运动，V5.4 视线诊断；V6.2 完整面部 Rig 用户验收通过、冻结为面部基线；旧全身足底 IK 步态未通过用户自然度验收；Motion R2 下肢运动用户确认基本达到要求（保留长期测试微调）；新增五种跳跃候选，上肢大幅动作仍未验收 | M1-02_MOTION_R3.md/json；五种跳跃本地数值回归通过并适配原R2实时入口；上肢诊断资产有显著拉伸；R4 闭合分段重建及补面边界权重修复候选保留；R5 连续上肢曲面、7段挥手/举手/抱腹重定向诊断版已生成；422组CPU姿态，未替换网格303组回归0，抱腹双掌顶点间距约0.0094。仍有极端肘部压缩、掌爪美术及实时驱动/辅助骨骼预算问题，R5仅烘焙实验，不纳入门禁。见 M1-02_ARM_SWEEP_PROBE.md/json。预览三档范围、默认随主动作的面部时钟与折叠面板已提交，预检/部署成功。三线暂停；资产精简及可编辑源工程未开始 |
| M2-01 同一资产实时渲染验证 | 未开始 | Three.js 基线；必要时 Filament 对比 |
| M0-TECH 新资产跨端选型 | 未冻结 | 现有工程验证保留，待 M1/M2 资产实测及 M0-03/04 真机验证 |
| M0-03 Flutter demo（iOS/Android/Web） | 未开始 | 无 |
| M0-04 RN demo（iOS/Android/Web） | 未开始 | 无 |
| M0-05 跨端性能、离线与验收 | 未开始 | 无 |
| M1-ACCESSORY-ANCHOR 头部锚点 | 实际 GLB 静态锚点候选已生成，待贴合及 animatedHead 验收 | M1-02_HEAD_PROBE.md；不代表 M3 饰品实现 |
| M3-ACCESSORY-HEAD 单头饰插槽测试 | 计划新增，未开始 | 依赖 M1 锚点和 M3 头部运动；验收见 ACCESSORIES.md |
| M8/M9 头饰跨端接口与性能回归 | 计划新增，未开始 | 依赖头饰核心验收 |
| M1–M9 其他任务 | 未开始 | 无 |

远程仓库已初始化；初始及头饰需求提交 CI 已成功（runs/47719221828、runs/47719550633）；依赖锁文件已由 PR #1 CI 真实生成并通过 npm ci 安装（runs/47719797088）；已提交 lockfile 并移除临时生成逻辑，锁定依赖版本的 CI 已通过（runs/47719915584）；用户已确认 Pages 设置，自动部署首次成功（runs/47720413997），用户确认部署成功。核心语言不限，当前 Three.js 原型暂保留；M0 技术选型需完成验证。M0 跨端仍未通过；资产生产 M1 现允许优先推进，不等于 M0 完成。2026-12-07 路线重置，见 ROADMAP、CHARACTER_REFERENCE、ASSET_PIPELINE。
