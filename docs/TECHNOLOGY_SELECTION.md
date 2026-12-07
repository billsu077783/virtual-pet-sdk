# 技术选型原则（M0 待验证）

## 不可变产品要求
- SDK 核心语言、引擎与运行载体不限；Flutter/RN/普通 Web 是交付目标，不是实现语言约束。
- iOS、Android、Web 页面内嵌入；实际透明合成、触摸、离线、生命周期和状态控制必须验证。
- 真 3D、圆润可爱造型、自然程序化运动、情绪与互动、单头饰插槽。
- 先完成标准角色；优先成熟第三方引擎/组件，避免先自研通用引擎、为多物种设计不必要抽象。
- Web Lab 是可访问的开发验收工具，不限定核心后端。

## 候选路线（未定案，非已验证能力）
| 路线 | 主要验证点 |
|---|---|
| 当前 Three.js/TS + WebView/Web | 开发速度、移动 WebView 合成与性能、透明与触摸 |
| C++/Rust 等核心 + 成熟渲染设施 + Native/WASM | 是否有实际可用的跨端图形后端、编译产物、FFI/原生纹理/视图、Web 兼容与维护成本 |
| 成熟跨平台游戏/3D 引擎（如 Godot、Unity 等） | 是否真正支持作为可嵌入组件而非独立全屏 App；Web 输出与移动宿主互操作、包体、许可证、生命周期 |
| 混合方案 | 是否能复用成熟渲染、仅将必要运动/形变热点移至 Native/WASM；避免重复维护角色和状态逻辑 |

不把候选引擎的独立 App 或 Web 导出能力等同于可嵌入 SDK。先查阅官方文档与许可证，再用实际 demo 验证，不假设所有目标均已支持。

## M0-TECH-01 第一轮：造型方法对照（非最终引擎选择）

A = 组合椭球网格，B = 隐式平滑融合场经 Three.js MarchingCubes 提取静态三角网格。相同体块、细节、尺寸、颜色、光照和姿态；两个方案均使用同一渲染器，用于隔离造型方法差异，不声称是跨语言或跨引擎对比。融合在初始化时执行一次，不每帧重新网格化。第一轮仅全身压缩/跳跃、眼睛和尾须运动，不是完整骨骼或站立动作。后续按轮廓人工反馈再筛选 Native/WASM 候选。

候选初筛资料（官方）：
- Filament: https://github.com/google/filament — 支持 C++/Android/iOS/WASM 等；重点验证透明宿主视图、原生桥、浏览器资源与形变，不假定已支持完整 SDK。
- Godot Android library: https://docs.godotengine.org/en/stable/tutorials/platform/android/android_library.html — 有 Android View 嵌入示例；iOS 局部透明视图及 Web 嵌入仍须验证。
- Unity as a Library: https://docs.unity.com/en-us/engine/6000.3/manual/platform-specific/cross-platform-features/unityasa-library — 官方列出全屏限制，暂不优先投入局部桌宠验证。
- Three.js MarchingCubes: https://threejs.org/docs/pages/MarchingCubes.html — 现有依赖的隐式曲面提取能力。

## M0 决策步骤
1. 保留现有原型作为工程回归基准，避免无理由重写；旧绿色占位模型不再作为造型比较基准。
2. 对候选进行轻量可行性筛选：目标平台、嵌入接口、构建与授权、模型与运动能力。淘汰明显不满足约束的方案。
3. 用用户指定的黑色透明线稿小龙作为统一造型参考（见 CHARACTER_REFERENCE.md），构建同一近似三维角色；统一可见面积、光照、相机与待机/跳跃动作，在同一设备上比较有希望的方案；先验证最难的宿主嵌入（iOS/Android 透明合成、触摸、后台暂停、离线）及普通 Web。
4. 记录实际工程耗时、增量包体、内存、CPU/GPU、帧时间 P50/P95、帧率、温升/功耗、启动耗时、资源释放、动作与形变品质。性能目标与测试条件在 M0 基线后确定，不虚构数值。
5. 对开发速度、可爱与自然程度、跨端嵌入、性能和长期维护做取舍；用 ADR 记录选择和未选理由。若现有方案满足要求，不为换语言而重写；如不能满足，选择更适合的技术或混合实现。
6. M0-03/04 以实际 Flutter 与 RN iOS/Android/Web demo 验证；M0 完成前冻结核心方案，再进入正式 M1。

公共控制接口、事件、姿态/饰品语义及资源格式应尽量与具体语言和引擎解耦；仅建立当前需求所需的边界，不预先自研跨后端通用引擎。
