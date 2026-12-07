# V1 饰品需求：单头饰插槽（设计，未实现）

## 目标与边界
标准小龙能佩戴饰品；V1 仅开放 `head` 插槽，默认空，最多一件。以两件轻量、纯代码生成的 3D 测试头饰（建议小帽子 `test-hat`、小头冠 `test-crown`）验证佩戴与替换，而非建设通用装扮引擎。其他插槽、商城、库存、服装蒙皮、任意用户上传及在线素材加载均不在 V1 范围。

## 挂载契约
`pet.root -> animatedHead -> headAnchor -> accessoryRoot`
- 锚点由标准角色提供，采用头部局部坐标；可由骨骼或等效场景节点（例如 Three.js Group）承载，不能绑定世界坐标或屏幕坐标。
- 锚点位置、旋转及尺寸以最终角色为准；饰品有自身局部偏移/比例。刚性饰品跟随头部位姿，并根据实际局部形变补偿锚点，不直接复制身体蒙皮或任意非均匀压缩；以跳跃、歪头、睡眠等姿态验证贴合。
- 饰品与角色网格、动作及状态解耦，不重建角色，不中断动画，不替换身体材质。优先保持宠物既有点击行为，饰品命中可映射到宠物；不新增独立手势。
- 两个内置饰品 ID 对应本地生成工厂；不接受任意 URL 或脚本。未来根据实际需求决定 GLB 与配置扩展。

## 计划公共 API（TypeScript 示例仅描述语义，不限定核心语言）
```ts
type AccessorySlot = 'head';
type HeadAccessoryId = 'test-hat' | 'test-crown';
// 方法返回结构化成功或错误；实际类型在 M3 冻结
pet.equipAccessory('head', 'test-hat');
pet.equipAccessory('head', 'test-crown');
pet.unequipAccessory('head');
pet.getAccessories(); // { head: null | HeadAccessoryId }
```

佩戴/替换应先校验并成功创建新实例，再原子替换旧实例；异常保留原实例与状态。卸下为空时、重复佩戴同 ID 时均幂等。错误包括 unsupported_slot、unknown_accessory、creation_failed、disposed。成功发生真实变更才触发 `accessoryChanged`（slot、previousId、accessoryId），错误经统一结果契约返回。核心状态快照包含当前装备 ID；生命周期暂停/恢复、GPU 上下文或渲染设备恢复不应清空装备。新实例可由宿主在 ready 后传回已保存 ID；V1 不要求自建持久化数据库。

## 资源与跨端
饰品实例独占资源在替换、卸下、dispose 时释放；共享材质/几何不得误释放。禁止额外渲染循环或逐帧桥接。Lab 提供选择器和当前 ID，使用同一个核心 API；Flutter、RN、Web 的宿主适配只转发白名单 ID 和事件（WebView/Native/WASM 均可），所有资源本地可用。

## 任务和验收
- M1：确定头部锚点和坐标、比例、头部形变规则，保留无饰品默认视觉。
- M3：实现单槽和两件示例、Lab 控制、核心自动化测试；至少测试 100 次切换、非法参数、重复操作、动作不中断、资源释放。正侧背和运动过程人工验收，不能出现明显穿插、漂移或身体形变断裂。
- M8：全部目标宿主的装备、卸下、状态/事件与错误语义一致，离线加载。
- M9：长时间运行、后台恢复、上下文恢复及性能回归，记录设备实测。

当前为需求冻结，不宣称任何饰品功能已实现；M0 优先级不变。具体两件测试饰品的造型可在 M1/M3 调整。
