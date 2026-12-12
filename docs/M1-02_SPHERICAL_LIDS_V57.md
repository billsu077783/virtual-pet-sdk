# M1-02 · V5.7 球面眼睑与独立眼球联动诊断

从 SHA-256 806fd9327317dd270b94389beeabef20af40d3e5030a37462214b61a1db4cce7 的真实 V5.6 本地 GLB 重建四片球面眼睑，保留左右眼原有独立四级 Morph 节点与 45 段动画定义、27 关节、主体/口腔/固定眼窝和所有纹理。上下眼睑使用有少量重叠的弧形闭合线，开合进度非线性插值，顶点颜色从旧眼睑采样。两眼球从各 3968 面降至各 2208 面，四片眼睑各 912 面；总面数 51754→48042（-3712，-7.17%），仍高于 40K 初始预算。GLB 20008796 字节，旧二进制保留，包体未缩小。两个独立生成的候选 SHA-256 相同 1d59dd9d26f72805f0939e760bd8bef25ae720a1ce3ca77d3da29842fb66767f。

眼球序列化闭合拓扑 0 开放边/0 非流形边；4×4 个眼睑相邻 Morph 区间，每区间 17 个几何采样，无零面积三角面。作者坐标下最小采样顶点球面净距 0.00118022 模型单位，不等同于三角面连续碰撞检测。真实 GLB CPU 投影正面/左右 35°，每视角 10 组姿态（开、25%、50%、75%、闭、+X wink、全闭加四个视线极值），全闭 15/15 组眼球可见像素为0，+X wink 3/3 闭合侧为0且另一眼仍可见，所有组眼窝后壁可见像素0。V5.6 正面全闭仍露出 2691/952 个眼球像素。投影直接驱动序列化 Morph 权重，不是浏览器实际动画播放器或全身 PBR。初版覆盖通过，改进版闭合曲线与颜色过渡后全量复核，首次慢速复核超时，Numba CPU 光栅复核完成。闭眼仍有覆盖片感，眼缘与原造型存在偏差，不通过最终视觉验收；未验证另一侧 wink 投影、三角面碰撞或所有 45 动作的渲染回归。

复现（Python/NumPy/SciPy/Pillow/Numba；真实私有资产）：

```sh
OPENBLAS_NUM_THREADS=1 python tools/assets/prepare_spherical_lids_v57.py <v56.glb> <output-dir>
OPENBLAS_NUM_THREADS=1 python tools/assets/verify_spherical_lids_v57.py <v56.glb> <v57.glb> <output-dir>
```

源脚本 Git blob 7d18a8945709ad7089f66fb7466848ac20b2c247 / dfdd91ef4d3cfcb2f3931a14d67c468b6ee37c15 与本地实际执行版本一致。V5.6 [预检](https://github.com/billsu077783/virtual-pet-sdk/actions/runs/47821676141) 和 [部署](https://github.com/billsu077783/virtual-pet-sdk/actions/runs/47821852966) 均成功。未改网页、未运行完整本地 npm precheck；不上传私有 GLB 或投影图、不进入实时 IK 白名单、不替换 V4.2 或冻结，不合并 PR，不要求人工验收。继续完成眼缘/口腔精修、牙舌、组合表情、统一实时驱动、资产清理和可编辑源工程，M1-02 尚未完成。
