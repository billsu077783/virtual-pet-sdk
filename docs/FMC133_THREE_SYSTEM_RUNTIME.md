# FMC133 三系统运行时实验协调接口

用户确认核心架构为身体动作、情绪动态、物理特性三者组合。本轮实施 ADR-004，取消生理动作与接触保护作为平行顶层系统的划分。保留 FMC132 兼容入口和原始生产入口。

```js
import {createFmcRuntime,createFmcBinding} from "@virtual-pet/core/fmc-experimental";
const binding=await createFmcBinding(privateGlbBytes);
const runtime=createFmcRuntime({
 binding,
 body:{sample(time){return {pose:sampleFreshBodyPose(time),ownership:{breath:true}};}},
 physics:{sample({time,motion}){return {contact:hasSupportedContact(time,motion)};}},
});
runtime.setEmotion("happy",.8,.25);
const frame=runtime.advance(1/60);
// Only host adapter writes frame.pose to the actual rig.
```

示例中的身体采样和接触判定是宿主待实现回调，不是现有 SDK API。同步、只读 provider 使用统一时钟；身体提供新姿态和 body ownership，物理只提供显式 contact；情绪控制器包含原有生理节奏，协调器调用已有绑定一次。错误的 body.contact、未知权属或非布尔标记拒绝。暂停时身体采样时间也冻结，恢复及复位复用原时钟。不允许叠加后的 pose 再作为 body base。物理保护在表达和最终绑定均有防御检查；当前接触Morph仍由历史动作提供，不重复修改。当前策略只保护头颈、耳、额外呼吸和哈欠，不声称通用物理模拟或所有接触姿态连续过渡。输入回调/绑定失败应由宿主处理，不承诺所有绑定异常事务回滚。后续只在已验证需求下实现物理修正、IK及实际 Three mixer/rig adapter；不另起平行生理系统。

## 实际测试（Node 22.16.0，真实私有 GLB）

- FMC132 Precheck 48787425504、Blender CI 48787425609 均成功。当前 Blender 4.5.17 LTS build 2f5ec98689b8 实际版本启动0退出。
- 精确 FMC128 GLB 38378908 bytes SHA256 fc6d8847a9ba63ec553038af373957839a8451478d20be288fa414b10ebee28a 已核验；模型未修改。
- 新接口64种 body ownership/contact 组合、输入拒绝、共享时钟、暂停/恢复/复位、接触保护、真实GLB绑定测试通过。
- 旧 FMC132 9960控制样本、30/60fps时钟误差2.1034396446850678e-11、精确资产/篡改拒绝、旧FMC131 9205样本通过。
- 真实 GLB 105段起中末共315数据姿态，经新接口保护315、叠加315，7245非脸权重、13242非控制或保护骨骼逐项一致，位移轨道不变。
- 独立 TypeScript strict NodeNext API 检查通过。没有完整 workspace 本地依赖，未跑完整 npm precheck；未新渲染或实际 Three loader/mixer 测试。315姿态是轨道数据采样，不是蒙皮/碰撞/视觉验收。私有资产不公开，仍为 draft/未生产准入。

```sh
node --test tests/fmc132-runtime.test.mjs tests/fmc133-runtime.test.mjs
FMC_GLB=/private/FMC128-mouth-profile-linked-diagnostic.glb node --test tests/fmc132-runtime.test.mjs tests/fmc133-runtime.test.mjs
node tools/assets/fmc133-clip-smoke.mjs /private/FMC128-mouth-profile-linked-diagnostic.glb
node tools/assets/fmc131-physiology.test.mjs
```
