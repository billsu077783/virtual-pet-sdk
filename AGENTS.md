# Coding agent 开发要求

先读 README、docs/ROADMAP.md、docs/ARCHITECTURE.md、docs/DEVELOPMENT.md、docs/TRACKER.md。每次选择一个完整任务，明确当前边界和验收条件。优先使用 Three.js 已有设施，不自行重写渲染、骨骼或通用生物引擎；标准小龙先于通用角色。TypeScript strict；core 不依赖 Flutter、React 或 Lab UI。跨端共享同一构建，适配层只处理宿主通信和生命周期。

本地运行 `npm run precheck`，如失败先修复；未执行的检查明确标记。首次安装成功后提交 lockfile。每次视觉变更附角度对照和动作录屏，保持既有功能；未达到视觉验收不得标完成。更新对应文档及 tracker，PR 使用模板并给出真实预检/构建/预览链接。严禁伪造验收、虚构链接、提前完成后续里程碑或未经授权发布许可证。避免为未来需求建立空泛抽象。
