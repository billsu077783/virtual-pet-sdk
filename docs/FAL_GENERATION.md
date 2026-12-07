# M1-01: 独立 fal API 实验（2026-12-07）
目的：在 OAuth 插件持续返回 balance_exhausted 的情况下，通过用户合法创建的 FAL_KEY 使用官方 API，区分连接问题与实际服务端计费限制；不是绕过服务端计费。
- GitHub Actions Secret: FAL_KEY，绝不写入代码、日志或公开预览。
- 手动运行 main 上的 M1-01 fal asset generation。默认 probe 仅 GET 不存在的请求状态，无推理；404 不能证明余额或权限正常。generate 必须勾选 confirm_paid，且仅首次 workflow attempt 提交一次 POST，不自动重试。失败、超时或中断先核对 fal dashboard；若有 ID，用 resume，不重新付费。状态轮询上限 20 分钟。
- 参考图私下由仓库管理员通过 gh secret set 上传四视角 JPEG 的 Base64 片段（每个视角四槽 FAL_REF_{FRONT,SIDE,BACK,THREE_QUARTER}_{1..4}，不足填空），不提交原图。Meshy 接受 data URI；脚本校验 JPEG、SHA256。只向 fal 发送这四张输入。原始图片不进入 Actions artifacts。
- 2k geometry, PBR, meshy-7 texture, remesh off, rig/animation off; 单次服务报价需按实际 fal 账单确认。
- 成功后仅上传 GLB、报告及请求 ID 收据为 Actions artifact，30 天。公开仓库的 Actions artifact 可能被其他 GitHub 用户获取；不得用于私人或无发布权模型。生成模型尚未自动部署到 Pages；需独立资产验收和明确的发布步骤。原始参考和 FAL_KEY 不公开。
- 当前 GitHub connector 没有 workflow_dispatch 写接口；用户可在 Actions 点击 Run workflow 或使用 gh workflow run fal-m1-01.yml --ref main -f mode=generate -f confirm_paid=true（先配置私有参考输入）。probe 也可直接从 UI 执行。 
- Official: https://fal.ai/models/meshy/v7.1/multi-image-to-3d/api ; https://fal.ai/docs/documentation/model-apis/inference/queue
