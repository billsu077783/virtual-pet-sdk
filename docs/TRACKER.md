# 任务状态

| 任务 | 当前状态 | 验收证据 |
|---|---|---|
| M0-01 初始目录、Web Lab、数学单测、文档、CI | 主线基础设施已验收 | PR #1 合并 8faa3dd；[主线 CI](https://github.com/billsu077783/virtual-pet-sdk/actions/runs/47720414017) 与 [Pages](https://github.com/billsu077783/virtual-pet-sdk/actions/runs/47720413997) 成功；独立在线 PR 预览见 M0-PREVIEW |
| M0-PREVIEW 独立在线 PR 预览 | 首次独立入口已上线 | [PR #3 线上验证](https://github.com/billsu077783/virtual-pet-sdk/actions/runs/47722873471)；关闭清理及多个真实 PR 并行部署尚待实际事件验证；新增子页面与静态资源校验 |
| M0-02 浏览器渲染与生命周期验证 | 自动化验收通过，PR #2 已合并 | 4 项数学测试、25 项真实 Chromium 检查及生产构建通过：[CI](https://github.com/billsu077783/virtual-pet-sdk/actions/runs/47720852819)，合并 f8f2163；本次无主观造型变化，不要求人工视觉验收，真机性能仍待测 |
| M0-TECH-01 多视角统一模型实验 | D1 人工未通过；历史 A2/B2/C1/D1 冻结；E1 Blender 实验待构建及验收 | 用户五角度反馈 D1 整体提升但细节差；手机显示 443972 triangles/1029ms 加载（单次，不是基准测试）；E1 可编辑控制网格及贴面图案 |
| M0-TECH-02 跨引擎/Native/WASM 嵌入筛选 | 待开展 | 不把造型 A/B 当作最终引擎选择 |
| M0-03 Flutter demo（iOS/Android/Web） | 未开始 | 无 |
| M0-04 RN demo（iOS/Android/Web） | 未开始 | 无 |
| M0-05 跨端性能、离线与验收 | 未开始 | 无 |
| M1-ACCESSORY-ANCHOR 头部锚点 | 计划新增，未开始 | 依赖 M0 完成及标准小龙造型 |
| M3-ACCESSORY-HEAD 单头饰插槽测试 | 计划新增，未开始 | 依赖 M1 锚点和 M3 头部运动；验收见 ACCESSORIES.md |
| M8/M9 头饰跨端接口与性能回归 | 计划新增，未开始 | 依赖头饰核心验收 |
| M1–M9 其他任务 | 未开始 | 无 |

远程仓库已初始化；初始及头饰需求提交 CI 已成功（runs/47719221828、runs/47719550633）；依赖锁文件已由 PR #1 CI 真实生成并通过 npm ci 安装（runs/47719797088）；已提交 lockfile 并移除临时生成逻辑，锁定依赖版本的 CI 已通过（runs/47719915584）；用户已确认 Pages 设置，自动部署首次成功（runs/47720413997），用户确认部署成功。核心语言不限，当前 Three.js 原型暂保留；M0 技术选型需完成验证。M0 未通过；不要更新为已验收。见 ROADMAP 与 DEVELOPMENT。
