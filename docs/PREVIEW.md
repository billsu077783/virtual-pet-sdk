# 主线与独立 PR 在线预览

## 地址
- 主线：https://billsu077783.github.io/virtual-pet-sdk/
- 预览目录：https://billsu077783.github.io/virtual-pet-sdk/previews/
- PR #N：https://billsu077783.github.io/virtual-pet-sdk/previews/pr-N/
- 版本清单：previews/index.json（当前部署 run、main SHA、每个 PR 的实际预览 SHA、CI run、状态）
- 实验页等子页面使用相对路径，例如 previews/pr-3/comparison.html。只有成功部署并核实后才在 PR 中写成已可访问的链接。

## 部署流程
Precheck 在代码/构建配置变更时运行，纯文档修改不触发；通过数学、类型、生产构建和真实 Chromium 检查后上传独立 Lab 产物（保留 90 天；旧产物仍遵循生成时的期限）。Pages 工作流在 Precheck 成功、PR 关闭、预览设施修改及手动触发时运行。每次从可信 main 构建并测试根站点，再下载当前开放的同仓库 PR 已成功预检的产物，放入 previews/pr-N/，一次上传整个站点。所有 Pages 部署共享串行 concurrency group，不让单 PR 覆盖主线或其他 PR。新提交未通过时可保留该 PR 上次成功的未过期产物，清单标 previous；没有有效产物标 unavailable。关闭或合并后不再包含对应目录，下次快照清理；未过期但关闭的产物仅留在 Actions 中。若预览产物过期，需重新运行该 PR CI 后恢复预览。主线构建/组合失败时不部署，不覆盖已上线站点。

## 权限与安全
仅同仓库、base main、已完成且成功的 pull_request CI 产物，校验 PR 编号、head branch、head repository。外部 fork 不公开部署。PR 内容只作为静态文件读取；不 checkout/执行 PR 代码于特权工作流，不用 pull_request_target 执行 PR 代码（仅关闭事件刷新站点，checkout 固定 main）。组合 job 只有读取权限，Pages 部署 job 单独有 pages:write/id-token:write。ZIP 限制大小/数量，拒绝路径穿越、链接、重复项及缺失 index。预览与主线同源且公开，仅用于受信任仓库开发代码，不得存放秘密或私密数据，不适合不受信任任意贡献者。部署后校验线上版本清单、主线及已发布预览入口的 HTTP 访问，并对构建产物中的 HTML、JS、CSS、WASM 逐文件核对 SHA-256，避免入口正常但子页面或资源损坏。

## 维护与验收
PR 模板填写实际预检、构建、独立预览链接。最新提交未成功时不得把 previous 当作最新版本。首次安装锁文件已纳入版本管理，CI 使用 npm ci。若需刷新，Actions 中运行 Deploy Lab (main + PR previews) / main；预览仍可从独立 CI artifact 下载并以 HTTP 服务器查看。人工验收造型、材质和动态效果，工程自动化无需每次人工验收。
