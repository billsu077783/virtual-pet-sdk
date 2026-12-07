# Virtual Pet SDK

Web First 的跨平台 3D 虚拟桌宠组件。第一目标是完成一只可爱、自然、有生命感的标准小龙，再基于实际成果提炼多种角色的定制与生成能力。**不是自研渲染引擎。**

当前版本：`0.0.1`，M0 初始框架。Three.js 程序化几何占位原型，不是最终小龙造型。Flutter 与 React Native 真机适配尚未实现；没有发布 SDK 或 Pages 预览。

## 本地运行

需要 Node.js 22.16+、npm 10+，支持 WebGL 2 的浏览器。

```sh
npm install
npm run dev
npm run test
npm run precheck
npm run preview
```

首次成功安装后提交 `package-lock.json`；后续使用 `npm ci`。初始包因构建环境无法连接 npm registry 而未生成锁文件，不应将此状态视为 M0 验收通过。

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

- [项目范围与路线图](docs/ROADMAP.md)
- [技术架构](docs/ARCHITECTURE.md)
- [跨平台嵌入契约](docs/INTEGRATION.md)
- [开发与验收规范](docs/DEVELOPMENT.md)
- [任务跟踪](docs/TRACKER.md)
- [预检与预览流程](docs/PREVIEW.md)
- [Coding agent 约束](AGENTS.md)

## 授权

项目授权暂未确定，不默认声明开源许可。Three.js 等第三方依赖遵守各自许可；公开发布前完成依赖许可证核查。
