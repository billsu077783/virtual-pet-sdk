# E1 模型生产与人工验收
原五张参考优先；正面坐姿、偏侧坐姿、斜前、背面约束同一模型；站姿单列为运动验收。图是透明黑线稿，颜色和光照未指定。未上传原图至公开仓库。
## 参考比例与优先级
正面近似目测比值（以头宽为 1）：角最大跨度约 0.75–0.85，单眼直径约 0.14–0.16，两眼中心距约 0.39–0.42，含四肢的躯干宽约 0.80–0.88。非严格像素拟合和相机标定；先验收头、躯干、尾的外轮廓，再验收局部细节。额纹、嘴形、趾线优先做薄曲面图案而非粗凸起；保留圆头分叉角、三角圆润耳、坐姿爪/后腿、连续鬃脊和上扬叶状尾端。
## 实际工具
Python3.11 + bpy==4.3.0，见 requirements-blender.txt。运行：
```sh
python3.11 -m venv .venv-blender
.venv-blender/bin/pip install -r tools/modeling/requirements-blender.txt
.venv-blender/bin/python tools/modeling/generate_e1.py --output apps/pet-lab/public/models/dragon-e1.glb --blend artifacts/modeling/dragon-e1.blend
```
D1 仍用 Python3.12 requirements.txt 和 npm run generate:d1。两套依赖分离，npm run dev 前生成两份资产，npm run precheck 自动生成 D1；E1 先执行上述生成。CI 生成并测试两种资产，单独上传 .blend；未通过 CI 不更新预览。若人工修改 .blend，后续应将源文件纳入受控资源版本管理，不能重新运行脚本覆盖人工成果。
## 验收门槛
1. 实际 Blender 成功生成 .blend 与 GLB，GLB 节点名、三角面预算、有限坐标和头/躯干厚度检查通过；浏览器加载真实资产并显示正侧背及动作。
2. 正侧背对照原图：角根与分叉清晰，面部图案贴合、嘴形清楚，身体四肢不臃肿或脱节，尾部无波纹和裁切。
3. 网格面数上限为 E1 实验预算，不是终版移动预算。实际移动端性能、LOD、蒙皮/拓扑、表情形变、站立、头饰和最终材质均另行验证。
4. 不将自动化通过视为视觉验收。若本轮仍不达标，停止几何算法轮番替换，优先人工编辑 Blender 文件/数字雕刻或专业资产制作。

## E2 修形
`generate_e2.py` 保留 E1 脚本作为不可覆盖的对照，派生局部控制笼修改；仍使用同一 bpy 环境。`npm run generate:e2` 生成 E2 GLB 与可编辑 .blend。CI 同时生成 E1/E2，上传两份源文件；原始参考不上传，Web Lab 可使用本地文件选择器对照。E2 单独校验侧鬃、背部三条纹样与颈宽，自动化并不等于视觉通过。若进入人工美术阶段，优先直接编辑 .blend 并独立版本管理，而非反复重生成。
