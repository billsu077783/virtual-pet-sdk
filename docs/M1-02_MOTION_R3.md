# M1-02 · Motion R3 跳跃候选与上肢诊断
用户确认 R2 下肢动作基本达到要求，后续长期测试再微调；当前补跳跃、行走/跑动跳跃，并提高上肢动作幅度和辨识度，挥手需抬手、掌心可见，补举手、抱腹靠拢、抓/扒/劈/打。暂停三线，保持 R2 原始 GLB/11种身体运动及三档步态不变。R3 为本轮诊断命名，不是新冻结资产。R2 [预检](https://github.com/billsu077783/virtual-pet-sdk/actions/runs/47977480031)、[部署](https://github.com/billsu077783/virtual-pet-sdk/actions/runs/47977599053)已成功。

## 跳跃候选
五种：单次原地、向前、连续两次原地、行走中、跑动中。原地/前跳以蓄力-起跳-腾空-着地-缓冲区间求解，实际 R2 刚性足底 hull 修正地面高度，尾部随动避免深蹲拖地。三档单跳骨盆峰值抬升 .13/.17/.21 模型单位；前跳 .20/.28/.36 模型单位，1.25 秒；连续跳 2.4 秒。行走跳和跑动跳保留整条原横向轨迹、速度及原动作时长 3.5/2.4s，在中段叠加腾空和落地缓冲，不先停步再重启。非物理弹道或任意时刻事件触发系统。原 R2 29关节 GLB 不需更换即可使用实时五种跳跃选项，旧模式使用旧求解器不变。原手部滑块在移动跳中叠加，原地跳使用预设摆臂。保留独立表情时间轴。
9015数学姿态无可达限制，误差1.11e-16；原身体11模式×3档×101样本3333完全一致；495实际跳跃CPU网格样本零面积0，最大地面穿入8.84e-9、刚性支撑足底高度误差3.80e-8（模型单位）。165个跳跃×面部动作组合足底差0，无零面积。

## 上肢诊断（未通过）
从固定角度改成肩肘腕目标及掌面方向求解，前臂承担部分旋转。20种手部轨迹（9种旧动作重新设计，11种新增举手及抓扒劈打）。新增双侧 paw_curl 末端屈曲骨骼，仅150顶点（79/71）从原腕权重中转移，保留4影响且不剪掉其他骨骼权重，权重和偏差0。手掌方向是实物近似估计，不等于实际掌面可见性通过。抓/扒/打可使整爪局部屈曲，非独立指骨或抓住物体。
大幅度举手、挥手及劈等仍有明显局部变形（最大短边拉伸6.371倍、最小比例.0215），手臂/腹部融合拓扑限制独立运动，抱腹手间距及掌心可见性未满足正式验收。试验扩大蒙皮区域导致最差拉伸进一步恶化；试验按真实表面分区将前肢分离并补内侧/躯干表面，出现明显接缝、粗糙纹理和形状伪影，拒绝两个候选。下阶段需局部专业级腋窝/臂内侧/掌爪/腹部接触拓扑重建及权重，再验证高举、掌面朝前、手间距、抓扒劈打动作。不要通过减小幅度掩盖问题。上肢未通过验收，不将新上肢实时入口或诊断资产纳入运行时 SHA 门禁。原R2保持可运行。
 
## 资产和回归
R2 source SHA 808bd0aa677b62c493427d1fc0acc382995366d24074e4fd29d734e87438038a，R3 诊断 GLB SHA 0aee0162f4d5e11ddd3b5b50182abc44f86c1a2327f32e9569a4ab8f4206c133，27,390,400 bytes / 31 joints / 49,482 triangles / 101 clips（76旧＋25新，3313帧）。两次独立生成一致。原网格位置/法线/UV/贴图/Morph/旧动画定义及数据不变；380组旧动画采样最大偏差2.14e-8，手爪区域外0。全部2475组网格样本无零面积，但上肢拉伸明确不达标。296259新轨道分量误差5.69e-8。11个本地R2/R3单测和strict solver/adapter typecheck通过。完整npm工程依赖本地不可安装，待远程CI。实际3D PBR及人工跳跃验收尚未完成。

## 复现
```sh
python tools/assets/motion-r2/r3_paws.py <r2.glb> <paw.glb>
node --experimental-strip-types tools/assets/motion-r2/r3_poses.mjs <r2.glb> <poses.json>
python tools/assets/motion-r2/r3_bake.py <paw.glb> <poses.json> <r3.glb>
OPENBLAS_NUM_THREADS=1 python tools/assets/motion-r2/r3_mesh_check.py <r3.glb> <poses.json> <mesh.json>
OPENBLAS_NUM_THREADS=1 python tools/assets/motion-r2/r3_regression.py <r2.glb> <r3.glb> <poses.json> <regression.json>
node --experimental-strip-types --test tests/motion-r2.test.mjs tests/motion-r3.test.mjs
```
不公开私有资产；不冻结R3、不合并PR、不启动三线。