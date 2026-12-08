# Coding agent 开发要求

先读 README、docs/ROADMAP.md、docs/ARCHITECTURE.md、docs/DEVELOPMENT.md、docs/TRACKER.md。每次选择一个完整任务，明确当前边界和验收条件。优先使用成熟渲染、骨骼、动画设施，不自行重写通用引擎；标准小龙先于通用角色。SDK 核心语言、引擎及运行载体不限，不因宿主使用 Flutter/RN 或 Web 而强制 Dart/JS/TS 或 WebView。当前 Three.js/TypeScript 为待验证原型（保留 strict）；其他语言按其工程规范。尽量共享核心源码和资源，允许各端独立编译产物及必要的原生渲染适配；核心不依赖宿主 UI。技术变更需以可运行的最小验证和可比较指标为依据，遵循 docs/TECHNOLOGY_SELECTION.md，不无依据重写。

当前 Web 原型本地运行 `npm run precheck`（其他技术路线需提供等效预检），如失败先修复；未执行的检查明确标记。首次安装成功后提交 lockfile。技术选型与正式建模遵循最新 docs/CHARACTER_REFERENCE.md、docs/ASSET_PIPELINE.md；最新彩色参考为质量标杆，旧五视角线稿仅为灵感。禁止继续以旧轮廓堆叠、挤出、全身数值控制笼或增加面数作为主要美术路线。A–E 实验只读归档，不启动 E3/F 同类实验。先验收高品质资产，再冻结渲染器；不以概念图、静态渲染或自动化通过冒充真实 3D 视觉验收。没有真实资产或外部授权时明确阻塞。外部工具须先核验授权、费用、隐私与用户许可，不擅自上传参考或付费。每次视觉变更附角度对照和动作录屏，保持既有功能；未达到视觉验收不得标完成。更新对应文档及 tracker，PR 使用模板并给出真实预检/构建/预览链接。严禁伪造验收、虚构链接、提前完成后续里程碑或未经授权发布许可证。避免为未来需求建立空泛抽象。

V1 必须支持单一 `head` 饰品插槽（详见 docs/ACCESSORIES.md）。M1 预留头部局部坐标锚点，M3 完成头饰测试；不提前实现其他插槽、商城、编辑器或通用装扮系统。饰品不能重建宠物、重置运动/情绪或改变身体拓扑；切换时仅释放饰品独占资源。

## 持久化环境与检查点（Virtual Pet SDK）
每次新对话先读取 docs/ENVIRONMENT.md、docs/CHECKPOINT.md、docs/ASSET_MANIFEST.json；检查 Blender 4.5.17 并按 tools/env/bootstrap.sh 离线恢复/预检。先查 Library 恢复实际私有文件并核对 SHA-256，不重复要求用户上传已有资产；不把容器路径当永久存储。所有正式/诊断资产按状态存放在私有检查点，不公开上传 GLB、BLEND 或安装包。以用户认可的 B 几何为基础，五项接缝整改整体通过才交付，不用不合格实验替换运行资产或提前合并 PR。未执行验证和视觉失败必须明确标记。
