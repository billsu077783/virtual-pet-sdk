# FMC72 资产整理及精简检查点

## 新开发基线候选
- 源：FMC50 SHA256 115ee35f78d3a9eb056996b115f8e3cfe41d33c5b5da16c9358fb1fba979c78c，已精确恢复。
- 整合原100段诊断动画、FMC59双坐姿、FMC66 F2、FMC69/70接触修形及FMC70 15秒97键回放；35骨、34身体Morph、101段动画。原15条体权重轨道仅补8个零；无历史动画删除。旧动作切换需统一重置诊断root及权重。正式运行资产不变。
- 整合未精简 151893000 bytes；精简 47782864 bytes（减少68.54%），SHA256 734956090fabbed55aa77539bca2a186c0853ffb1c0b3bcbfb7b512025598df8。
- 保留所有有效访问器数值和图片原始字节，不降低面数，不量化、不转换纹理。214个Morph accessor转为稀疏/隐式零（其中158全零），有效1,966 accessor解码数值全相同；18张有效图片字节相同。原2,552 accessor/2,508 bufferView精简至1,966/1,059；图片46→18，材质19→15，精确重复view节省1017925 bytes。未精简二进制中58989139 bytes未被有效访问器及当时所有图片引用（含对齐填充）。
- 本地 Blender 4.5.17 实际导入完整精简GLB，35骨、34体shape key、101个动作。为对照从两资产仅选最后诊断回放，241帧计算引用顶点世界坐标哈希和边界完全一致，9对320px Cycles材质图逐像素相同；旧100段未逐段动态回归，尚未准入正式运行时。稀疏编码体积不等于GPU内存或跨端性能改善。正式Meshopt/KTX2等后续按跨端兼容性验证。

## 独立恢复
资料库 /Virtual Pet SDK/Current/FMC72-independent-development-checkpoint.zip
- 88675055 bytes；SHA256 eb51b29f361fc83863df0a8bd047c835f159729d5f4f70a57e95b60ebfcf8ff3。
- 内含精确FMC50、选中8个Morph与焊组映射、最终97键、build.py、精简GLB、导入/渲染报告及对照图。CRC通过。
- 新目录仅用其中源模型、选中数据、最终键帧和脚本已实际重建精简及未精简GLB，哈希完全一致，不再需要串联历轮增量恢复。Python 3 + NumPy，执行 python build.py .。
- 独立可恢复开发GLB，不等同于最初完整作者BLEND或高模源工程；它们继续保留。原100段未裁剪，在FMC03确认重复或淘汰并回归后再删。

## 资料空间
- 23个 R26H ZIP（2573288214 bytes）已移动到 /Virtual Pet SDK/Archive/R26H，不是永久删除。
- 两个实际字节一致的 Blender 安装包 SHA256 b7d09d1aa7c346fed1e56390e815dbf1589d47324734fbad9e2007fe75ca0b8d：保留已用于环境恢复的 blender-4.5.17-linux-x64.tar(1).xz；无后缀副本移入回收站（377826816 bytes）。
- 根目录 fmc01-integrated-morph-diagnostic.glb 与 virtual-pet-fmc01-integrated-morph-glb.zip 中同名GLB实际字节一致 SHA256 c7a129b494205c64fccd0a03ff8d59fdfed72dfc27bc7884a95f2858c1ea1dcc。保留完整ZIP及其独有脚本数据；裸GLB移入回收站（117606508 bytes）。
- 回收站移入495433324 bytes；实际额度释放未验证。新独立包占88675055 bytes。其他历史源工程、阶段验收图及独有回归证据尚未逐个验证，暂不永久删除。
- 不上传私有二进制到Git。FMC72资产整理专项完成无损候选与独立恢复及首轮清理，进入02动态收尾与03。最终发布资产与完整旧动画回归保持FMC03门禁。
