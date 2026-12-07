# 任务状态

| 任务 | 当前状态 | 验收证据 |
|---|---|---|
| M0-01 初始目录、Web Lab、数学单测、文档、CI | 主线基础设施已验收 | PR #1 合并 8faa3dd；[主线 CI](https://github.com/billsu077783/virtual-pet-sdk/actions/runs/47720414017) 与 [Pages](https://github.com/billsu077783/virtual-pet-sdk/actions/runs/47720413997) 成功；独立在线 PR 预览仍是后续工程任务 |
| M0-02 浏览器渲染与生命周期验证 | 已编写自动化及修复，待远程测试/人工验收 | 生产构建 Chromium WebGL smoke、截图及测试报告（本分支 CI） |
| M0-03 Flutter demo（iOS/Android/Web） | 未开始 | 无 |
| M0-04 RN demo（iOS/Android/Web） | 未开始 | 无 |
| M0-05 跨端性能、离线与验收 | 未开始 | 无 |
| M1-ACCESSORY-ANCHOR 头部锚点 | 计划新增，未开始 | 依赖 M0 完成及标准小龙造型 |
| M3-ACCESSORY-HEAD 单头饰插槽测试 | 计划新增，未开始 | 依赖 M1 锚点和 M3 头部运动；验收见 ACCESSORIES.md |
| M8/M9 头饰跨端接口与性能回归 | 计划新增，未开始 | 依赖头饰核心验收 |
| M1–M9 其他任务 | 未开始 | 无 |

远程仓库已初始化；初始及头饰需求提交 CI 已成功（runs/47719221828、runs/47719550633）；依赖锁文件已由 PR #1 CI 真实生成并通过 npm ci 安装（runs/47719797088）；已提交 lockfile 并移除临时生成逻辑，锁定依赖版本的 CI 已通过（runs/47719915584）；用户已确认 Pages 设置，自动部署首次成功（runs/47720413997），用户确认部署成功。核心语言不限，当前 Three.js 原型暂保留；M0 技术选型需完成验证。M0 未通过；不要更新为已验收。见 ROADMAP 与 DEVELOPMENT。
