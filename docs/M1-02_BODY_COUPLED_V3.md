# M1-02 · V3 躯干协同骨骼诊断
用户确认 V2 小幅动态测试通过（yaw ±15°、roll ±10°）；扩大到 yaw ±90°、roll ±45° 后观察到其他部位形变，认可骨骼蒙皮＋全身协同＋必要修正形变方向。冻结 V2 文件及用户验收，不覆盖 Clean v1 或 master。

## 实际制作与结果
先试空间坐标多级分配，固定脚掌时存在向胸腹及尾根转移的拉伸，未选用。改用精确位置焊接的真实连通图，仅用于计算权重（原始渲染拓扑不变），按逆边长正权重建立 Laplacian、硬约束头部/下身/尾部区域，带弱先验求解 harmonic scalar，分配到相邻关节。5 个关节 pelvis/spine/chest/neck/head 均有真实权重，每顶点最多 2 个非零权重；head_anchor 随 head。V3 是统一躯干骨架基础，尚未完成全身 Rig。GLB 原 BIN 前缀、原 accessor、PBR、纹理不变；两次本地生成字节一致。16 个 clips 包括 yaw ±15/30/60/90、roll ±10/45、pitch 抬45/低30、root-assisted yaw ±90。实际命令：`python tools/assets/prepare_body_v3.py <Clean-v1.glb> <V2.glb> <private-output-dir>`，NumPy 2.3.5/SciPy 1.17.0；每输出独占写出，输入严格 hash。复现校验值见 M1-02_BODY_COUPLED_V3.json，完整数值报告由脚本生成。

所有 69855 条有效原始索引边同口径比较，站定 yaw ±90 超20%边长变化双向较差 3141→470；roll ±45 为1349→72。最大拉伸仍有4.265倍（yaw）及1.985倍（roll），±15 yaw 异常边由16→29，不能声明 V3 无视觉回归或极限通过。9 点角度 sweep 检查实际网格三角面积和边长，指定 1273 脚掌、2502 尾部顶点在站定模式不动，非真实脚掌 IK。root assist 60° 整体转向+30°相对头部转向可进一步降低拉伸至125边，但脚掌位移约0.696模型单位，故只作无迈步 IK 的诊断，不作为站定或生产验收。实际自相交、法线、视觉及多轴组合尚未验证。

## 路线与门槛
先以该统一躯干骨架进行真实大幅视觉验证并排查局部极端压缩、拉伸；再扩展独立四肢、尾巴与头饰贴合，加入脚掌接触和迈步约束、必要时 corrective morph/局部重拓扑。眼部几何、烘焙、可编辑 .blend 及最终全身验收仍未完成；当前无 Blender。M3 正式动画未开始，不把 probe 当生产 rig，不合并 PR #5。现有已部署动态页面支持读取16段 clip，无网页修改；左侧可导入 Clean v1，右侧导入 V3。上一轮 [预检成功](https://github.com/billsu077783/virtual-pet-sdk/actions/runs/47787274559)、[部署成功](https://github.com/billsu077783/virtual-pet-sdk/actions/runs/47787432871)。不将私有 GLB 上传公开仓库。
