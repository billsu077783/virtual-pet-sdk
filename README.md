# Virtual Pet SDK

面向 App 与 Web 的跨平台 3D 虚拟桌宠 SDK（交付跨平台，核心语言与技术栈不受宿主框架限制）。第一目标是完成一只可爱、自然、有生命感的标准小龙，再基于实际成果提炼多种角色的定制与生成能力。**不是自研渲染引擎。**

当前版本：`0.0.1`，M0 初始框架。Three.js 程序化几何占位原型，不是最终小龙造型。Flutter 与 React Native 真机适配尚未实现；尚未发布正式 SDK。[主线 Web Lab](https://billsu077783.github.io/virtual-pet-sdk/) 已完成初始部署。

## 技术路线

2026-12-07 路线重置：最新彩色高品质 Q 版东方幼龙效果图为视觉质量标杆；原五视角线稿仅供灵感，不约束比例、轮廓或姿态。停止 A–E 自动几何堆叠/融合实验；先获得真正三维、可编辑、高品质角色资产，再进行实时渲染与动画集成。允许 AI 3D 初稿、专业人工/半人工雕刻或合法授权资产，代码负责可重复生产、检查及运行时行为，不要求纯代码生成最终美术造型。详见 [角色质量标准](docs/CHARACTER_REFERENCE.md) 与 [新生产路线](docs/ASSET_PIPELINE.md)。

当前 TypeScript + Three.js + Vite 是可替换的验证原型，不是最终 SDK 的强制选型。允许 C++、Rust、C#、其他合适语言及成熟引擎；可通过 Native/FFI、WASM、WebView 或其他可行方式交付。优先以角色质量、开发效率、实际嵌入可行性、性能与维护成本决策，使用新高质量资产完成移动端渲染、动画及嵌入验证后再冻结。详见 [技术选型原则](docs/TECHNOLOGY_SELECTION.md)。

## 本地运行（当前 Web 原型）

需要 Node.js 22.16+、npm 10+，支持 WebGL 2 的浏览器。

```sh
npm ci
npm run dev
npm run test
npm run precheck
npm run test:browser # 需已构建及本地 Chrome/Chromium
npm run preview
```

依赖锁文件由 GitHub Actions 实际生成并纳入版本管理。使用 `npm ci`；修改依赖时更新并提交锁文件。M0 尚未通过跨端验收。

Lab 提供 3D 占位角色、角度滑杆、待机/步态/跳跃/睡眠、点击反馈、暂停/恢复和实例重建。步态仅原地演示，不是完整导航或 IK。

## 目录

```text
packages/pet-core/   # Three.js 角色、运动与运行时 API
apps/pet-lab/        # Vite 浏览器实验室
tests/              # 无 GPU 的运动数学测试
docs/               # 开发规范、里程碑、跨端契约和验收
.github/            # CI 与 PR 模板
```

## 核心 API（初始实现）

```ts
import { createPet } from '@virtual-pet/core';
const pet = createPet(container, { transparent: true, fps: 60 });
pet.play('jump');
pet.setRotation(Math.PI / 2);
pet.pause();
pet.resume();
pet.dispose();
```

## 饰品（V1 计划，尚未实现）

标准小龙支持可选的 `head` 头饰插槽，运行时佩戴、替换、卸下，不重建宠物或重置动作。首期仅一个插槽、同时一件头饰；采用本地程序化 3D 测试饰品，Web、Flutter、RN 共享同一逻辑。详见 [饰品需求与验收](docs/ACCESSORIES.md)。

## 文档

- [角色资产生产与验收](docs/ASSET_PIPELINE.md)
- [项目范围与路线图](docs/ROADMAP.md)
- [技术架构](docs/ARCHITECTURE.md)
- [技术选型原则](docs/TECHNOLOGY_SELECTION.md)
- [跨平台嵌入契约](docs/INTEGRATION.md)
- [开发与验收规范](docs/DEVELOPMENT.md)
- [任务跟踪](docs/TRACKER.md)
- [预检与预览流程](docs/PREVIEW.md)
- [Coding agent 约束](AGENTS.md)

## 授权

项目授权暂未确定，不默认声明开源许可。Three.js 等第三方依赖遵守各自许可；公开发布前完成依赖许可证核查。
