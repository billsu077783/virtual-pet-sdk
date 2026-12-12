# 技术选型（2026-12-07 重置）
SDK 核心语言不限。Flutter/RN iOS/Android/Web 与普通 Web 均须实际嵌入；透明合成、输入、生命周期、离线、功耗是硬门槛。优先成熟工具，不自研通用引擎。
## 资产路线先于渲染器选型
- A–E 的自动建模已多次未通过视觉验收；冻结，不继续 E3/F。五视角线稿仅供灵感。最新彩色图片为质量标杆。
- 首选 AI 辅助 3D 初稿 + Blender 精修/重拓扑/贴图/绑定，或专业原创人工雕刻。可使用许可明确的资产作渲染验证，不把其他 IP 当最终宠物。AI 输出需真实下载和人工验收；无访问、额度或授权时明确阻塞，不虚报生成。
- 同一合格 GLB、同相机、背景、灯光意图、动画和设备比较渲染后端；不以不同模型比较引擎优劣。
## 运行时
| 方案 | 优先级与门槛 |
|---|---|
| Three.js + WebGL2 | 已有可运行基线，保留为普通 Web 的 PBR、IBL、蒙皮、Morph、透明背景对照；不再作为移动端 WebView 候选。不是永久选型。 |
| C++ Filament + Native / WASM | 若 Web 基线质量、功耗、嵌入不满足，做同资产 POC；有原生/WASM 与 gltfio，不等于 Flutter/RN 已可无缝嵌入。 |
| Godot / Unity | 仅在确有更高收益且嵌入/授权满足时比较，不先引入完整游戏引擎。 |
| Rust/C++ 或混合核心 | 仅在测量证明运动/逻辑热点或跨端维护收益时迁移；不为换语言重写。 |
官方资料：https://threejs.org/docs/pages/MeshPhysicalMaterial.html ; https://google.github.io/filament/dup/intro.html ; https://google.github.io/filament/dup/gltfio.html
## 决策验收
M1/M2 优先完成资产及 Web 质量验证；M0-03/04 可并行做最小宿主通信验证，但最终必须使用真实标准资产。记录帧时间 P50/P95、CPU/GPU、内存、包体、启动、温升/功耗、资源释放和视觉差异；按实测冻结 ADR。没有真机证据不得声称跨端成功。

## 2026-12-12 用户决策：禁止移动端 WebView
Flutter/RN App 必须真实原生渲染，不使用 WebView、HTML 封装、本地 HTTP 服务或 JS 注入作为正式移动端接入。Filament 原生 Android/iOS 为首个候选，Web 暂保留 Three.js 对照，评估 Filament WASM 后再统一后端。运行逻辑保持 Motion/Expression/Physics 单一语义；先从实际 Rig/pose 接口拆出引擎依赖，选择可复用的原生核心实现或无 DOM 的嵌入式计算运行时，实测后冻结，禁止双份长期独立动画逻辑。FMC156/157 WebView 候选停止，保留历史代码供诊断，不计为移动端验收。详见 FMC158_NATIVE_PIVOT.md。
