# 预检和预览流程

## M0-01 当前范围

- 依赖由真实 npm 解析生成 package-lock.json，再提交并使用 npm ci；不能手工拼装锁文件。
- PR CI 在代码、配置及 workflow 发生变化时运行；纯 docs/README/AGENTS 变更不触发构建。若某 PR 不触发 CI，在验收记录中写明不涉及运行时代码，不能假造预检链接。
- 每次通过预检后上传按提交 SHA 命名的 Lab 静态产物。不同 PR 的产物独立、不会覆盖 main；这是可下载产物，不是在线预览地址。
- GitHub Pages 主线发布由单独工作流负责。仓库管理员已确认 Pages 配置；在 main 的运行时代码/构建配置更新时自动触发，并保留手动触发，构建通过后方可部署。

## 首次启用 Pages（仓库管理员）

1. 打开仓库 Settings -> Pages -> Build and deployment -> Source，选择 GitHub Actions。
2. M0-01 合并且 package-lock.json 已提交后自动触发 Deploy Lab (main)；若需重试可在 Actions 手动运行，分支选 main。
3. 构建、测试、部署均成功后使用部署 job 的 page_url 作为实际预览链接；未部署前不得宣称页面可访问。
4. 验证页面能加载 JS/CSS、3D WebGL 场景、角度控制、动作和生命周期；记录浏览器、截图、提交 SHA。部署成功不等于视觉及生命周期验收通过。

主线首次部署已成功：[Web Lab](https://billsu077783.github.io/virtual-pet-sdk/)；[部署记录](https://github.com/billsu077783/virtual-pet-sdk/actions/runs/47720413997)。M0-02 起部署前还要求 Chromium WebGL smoke 通过。

## PR 产物人工查看

在对应 CI run 的 Artifacts 下载 pet-lab-<sha>，解压并启动静态服务器（例如 python3 -m http.server 8080），打开 localhost:8080。不要直接 file:// 打开。尚未建立在线多 PR 预览；后续根据 Pages 部署条件实施隔离路径及清理策略，不让外部 PR 直接获得写入或部署权限。

## 安全边界

PR 预检使用只读 token；不使用 pull_request_target 执行 PR 代码。主线构建只读，部署 job 单独获得最小 Pages 权限。仅成功通过预检的 main 产物部署。正式 CI 严格使用 npm ci，不自动生成锁文件；依赖解析仅在显式更新依赖时进行。
