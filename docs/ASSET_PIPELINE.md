# 高品质角色资产生产与运行时路线
## 1. 设计与获取
最新彩色图只作为质量/风格目标，制作原创角色概念；生成一致的正、斜前、侧、背图作为新的设计参考，不能仅靠图像验收。先尝试成熟 Image/Multi-image-to-3D（如 Meshy、Tripo；外部访问、额度、输入授权待确认），筛选真实可旋转初稿；若不达标直接专业数字雕刻。可在 Blender 清模、局部雕刻、重拓扑、UV、烘焙、分区贴图及绑定。禁止继续自动几何堆叠或以旧线稿硬拟合。不要上传外部图片、创建付费任务或发布未经授权资产；记录来源、许可、生成模型/版本及允许使用范围。
## 2. 源资产与运行资产
保留 .blend、高模、贴图源、授权说明、导出配置；版本化管理，必要时 Git LFS/独立资产仓库，避免公开未授权素材。高模仅生产使用。低模需变形友好拓扑、UV、眼/腹甲/角/鬃/皮肤材质分区；法线/AO 烘焙鳞片、角纹等微细节，轮廓细节用真实网格。GLB/glTF2.0 交付，含 skin、morph targets、clips、head 锚点及独立 manifest；首期仅一个 head 插槽。可用 KTX2/meshopt 等压缩，但需各后端兼容实测。禁止把参考图片贴在面上伪造 3D。
## 3. 渲染
Three.js 现有 Web Lab 优先，PBR+IBL、柔和主光/补光/轮廓光、色调映射；皮肤近似柔和散射（烘焙或轻量 shader），眼白/虹膜/瞳孔/角膜层分离，鬃毛彩色渐变与局部半透/虹彩近似，腹甲与角分别设粗糙度。透明合成单独验收；不依赖全场景 bloom 或高成本传输。高/标准/省电档按真机实测。若达不到目标，同 GLB 试 Filament 原生/WASM；不要重做角色。
## 4. 动画与 SDK
骨骼权重、关节校正形变，基础动画片段+运行时混合，IK 着地，弹簧尾/耳/鬃，独立眼睛、眨眼及表情 Morph，状态机、点击/拖拽、自主行为。头饰跟随头部 socket；切换不重置状态。平台适配 Flutter、RN、Web 仅管理嵌入、输入、生命周期与通信；核心语言不受限制。
## 5. 初始工程预算（建议，不是已实测）
标准档 30k–80k triangles，低档 15k–35k；纹理 1K–2K，骨骼约 25–50，按造型与变形需要调整；活跃目标 60fps，低端至少 30fps，待机约 30fps 或更低，不可见停止渲染。记录资源体积/加载/内存/帧时/温升，真机后调整。不是以面数判定美术质量。
## 6. 关卡与实施次序
G1 原创概念+真实 3D 初稿；G2 灰模/完整彩色资产 360°；G3 移动端实时画质；G4 骨骼与动作/饰品；G5 所有宿主与长时实测。每一关独立记录自动化和人工验收，不以截图假装实时结果。CI 验证真实 GLB 节点、贴图、蒙皮/Morph、尺寸/预算、浏览器加载；每个视觉 PR 提供独立预览及版本 SHA。任何外部生成工具未获得许可或不可调用均明确说明，不提交虚假资源。
## 7. 工具文档
- Blender glTF 导出：https://docs.blender.org/manual/en/latest/addons/import_export/scene_gltf2.html
- Meshy 多图 3D：https://docs.meshy.ai/en/api/v2/multi-image-to-3d
- Three.js PBR：https://threejs.org/docs/pages/MeshPhysicalMaterial.html
- Filament：https://google.github.io/filament/dup/intro.html

## 8. Jade Dragon 01 选型冻结
M1-01 已选择 Meshy F1 母版，停止继续生成；从 [冻结清单](M1-01_MASTER.json) 校验原档，按 [冻结记录](M1-01_MASTER_FREEZE.md) 推进 M1-02。原始高模和参考图不公开发布；发行许可另行核验。
