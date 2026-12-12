# 多角色平台优先路线（2026-12-12）
用户明确：小龙为试验角色，最高优先级改为可批量生成不同桌宠、同一SDK调用。冻结 FMC144、原三系统、六种宿主，不继续以小龙局部精修作为主线。此前 Q0/Q1 仅保留必要工程/站点/基线回归；小龙非阻塞的视觉性能优化不阻塞抽象。不得将其49节点/35关节/66Morph/40clip/851float或专有命名当通用标准。

## 实际耦合审查
fmc143 固定3个资产hash；fmc132 固定RIG_LAYOUT、面部索引、特定骨骼及角度；fmc133 runtime 固定资产白名单、FMC表情/支撑/尾/接触求解；fmc140 clip名称、fmc141姿态anchor固定；fmc161-real-session 固定36344340B/49/40/6/851/14、FMC119_Idle_D；C/JNI/Swift/Kotlin/Web有固定profile/尺寸/布局；fmc162 command按fmc144/synthetic二分；产品站相同。保留已有数学及 native pose encoder/通用 sampler、渲染器和生命周期机制作为共享底座，不复制每只角色Runtime。

## 目标架构
PetDefinition=私有GLB+版本化JSON manifest+可信发布记录。GLB提供实际网格、蒙皮、局部骨骼、Morph和必要基础片段；manifest定义archetype、语义role、动作clip/循环/过渡/事件、姿态路径、可调表情通道及组合、物理区域/参数、socket、能力与降级策略；SDK只接受可信manifest摘要与对应GLB摘要，校验边界、预算与映射。每只宠物的数据/配置独立、同一公共API与每帧编排。角色源资产 .blend/高模/纹理和生产报告不随 SDK；禁止未经授权公开。能力是声明与实际验收的交集，不支持明确 unsupported，禁止假动作、硬套人体骨架或静默回退。核心无逐角色if；形态差异由有限可复用archetype rig模板和数据映射处理，插件仅作验证后必要扩展。Motion/Expression/Physics仍为唯一表现系统；行为编排不是第四个系统。App原生GPU，Web direct canvas。

## P0 角色契约与去硬编码
本PR第一步：PetContract v1 admission读取可信manifest字节和GLB字节，双SHA、GLB命名/场景树/预算/动作/形变/情绪/尾部/socket映射；实际读取不同GLB布局生成动态width，输出声明的命令列表。现在仅admission，不调用新角色runtime或GPU，不宣称完整schema/安全审计（完整几何accessor、skin、材质、压缩扩展、资源解码安全等后续加固）。使用两个不同合成GLB测试无小龙常量，非艺术资产。下一步把共享Runtime注入经验证的binding/expression/support/tail策略，legacy FMC144 adapter封装保持原数值回归；抽离原固定clip/posture/ownership，以映射配置代替；C ABI/JNI/ObjC++和Three按动态layout分配缓冲并验证边界，保留同一ABI版本的兼容路径。公共 createPet({asset,definition})、getCapabilities()、play/setEmotion/requestPhysics/status/dispose 语义一致。新契约版本向后兼容，先同一Web运行时再原生，不另建平行引擎。

## P1 可重复角色工厂
生产工序：角色规范（风格、体型、关节语义、目标动作、配件）→授权的图生3D/现成3D高模→筛选一致造型→Blender脚本化拓扑/尺度/轴向/根节点/材质与UV检查→匹配形态模板/生成骨骼→自动蒙皮及局部修正→复用动作库retarget+接触校正→提取/生成标准语义表情Morph与限制→自动生成manifest→GLB导出→数值、可视、性能及授权报告。自动化不能保证任意AI网格的嘴/眼拓扑、完美权重、表达质量；失败进入有限人工整改，不无限迭代。保留Blender4.5.17及可重现输入哈希、脚本、模板版本、质量预算。Meshy/Tripo可选，不锁服务商、不默认新付费调用。生成工具独立于SDK运行时。角色资产生产按形态复用模板，而非为每只写脚本。比较第一只与第二/第三只的真实人工用时、重做次数、自动完成比例、验收成功率与产物大小；先记录基线再定量承诺，不承诺分钟级或全自动。

## P2 第二与第三角色（建议，尚未生成或锁定美术）
B四足Q版猫：独立前后腿、脊柱、耳、尾、头眼嘴，四足walk/run/sit/prone，开心/困倦/生气、眨眼/呼吸、尾惯性、head socket；验证不要求小龙上肢/手指。
C直立短翼Q版企鹅：左右翼、短腿、头、喙、眼，摇摆walk、hop、wave（翼）、sit/休息、开心/困倦、眨眼/呼吸、head socket；无主动长尾惯性，正确报告不支持；不强求鼓腮、抓取或全小龙动作。两者为建议的形态差异样本，设计、预算与授权尚未确认；优先快速合格而非追求完全相同的表现能力。
共同最小验收（拟）：同一SDK接口加载三只，真实可视且不同布局，idle/walk/happy/blink/pause/resume/reset，独立状态、组合动作+情绪、同屏切换/并行、明确unsupported。视觉质量满足原创Q版标准，非仅占位几何；实际录屏并人工验收。三角色全部Web端通过后，同一Android/iOS模块加载、Flutter/RN端共用调用，无新增角色专用宿主。角色3不能依赖改SDK源码才可加载；若仍需通用archetype能力扩展，单独记录，验证后冻结。再做第四只同模板变体验证真正批量化。

## P3 产品站与发布
同一产品站增加角色选择、导入可信manifest+GLB、角色能力表、同一示例代码切换、并排展示、生成报告/模板文档。公开资产必须有授权，私有文件仍本地选择。三角色真实视觉/动态/设备/性能门槛前不声称通用SDK完成。旧计划Q2–Q5按通用角色优先重排；运行引擎性能和多实例资源复用并行但不得硬编码角色。单独PR自main创建，每个任务完整验收再合并；冻结main alpha及FMC144不动。当前分支只新增契约/测试/计划，不改资产、旧Runtime或产品站。
