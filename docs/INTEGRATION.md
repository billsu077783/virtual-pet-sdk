# 跨平台嵌入契约（设计，适配器尚未实现）

| 宿主 | 方案 | 验证重点 |
|---|---|---|
| 浏览器 | DOM 容器 / JS SDK | WebGL2、resize、透明、命中 |
| Flutter Web | HtmlElementView + JS interop | platform view 合成、层级、销毁 |
| Flutter iOS/Android | webview_flutter + 本地打包资源 | WKWebView/Android WebView、离线加载、透明、生命周期 |
| RN Web | React DOM wrapper | mount/unmount、输入、SSR 时仅客户端加载 |
| RN iOS/Android | react-native-webview + 本地资源 | 同上，验证双向通信 |

WebView 资源必须随 App 打包；不要假定 file:// 子资源或 ES module 在所有宿主可加载。按平台使用受控本地 origin/asset handler 或打包成适用脚本，离线真机测试。限制导航、禁止非必要外部 URL、远程脚本与任意 JS 执行。不要暴露高权限 native bridge。Vite Lab 的产物不是已完成的移动端嵌入包。

## 计划消息协议 v1

JSON 对象，`version:1`、`id` 请求关联、`type` 为 command/result/event；命令包含 `method` 和 `params`。方法按白名单检查；拒绝不支持版本、非法参数、超长消息和重复请求 ID。事件示例：

```json
{"version":1,"id":"req-1","type":"command","method":"play","params":{"motion":"jump"}}
```

```json
{"version":1,"id":"req-1","type":"result","ok":true}
```

初始核心 API 已实现 play、setRotation、pause、resume、getState、dispose；ready、motion、tap、contextlost/contextrestored 事件。未来再增加 walkTo、lookAt、setEmotion、setAppearance、setBounds、setAutonomous、setContext 和错误契约。不要承诺目前支持这些预留接口。

消息仅传指令和低频事件，不逐帧传坐标、顶点或图像。明确 readiness 握手、超时、错误响应、协议版本和 dispose 后行为。统一 CSS 像素坐标与原点。渲染区域内的透明像素可能仍占据 WebView 的矩形手势区域；需要宿主约定占位、覆盖层或命中策略，不保证跨端原生点击穿透。

## 头饰 API（计划，M3 实现核心，M8 验证全部宿主）

`equipAccessory('head', accessoryId)`、`unequipAccessory('head')`、`getAccessories()`、`accessoryChanged` 事件；初期仅 `head` 与内置 ID 白名单。佩戴/替换为原子操作，失败保留原饰品，重复操作幂等；事件携带 slot、previousId、accessoryId（卸下为 null）。通过 v1 bridge 转发统一命令及结果/错误；宿主可保存并在新实例 ready 后恢复 ID，暂停/恢复和 context restore 保持当前头饰。严禁传任意 URL、脚本或原生对象。详见 ACCESSORIES.md。

## 官方文档入口

- https://threejs.org/docs/
- https://pub.dev/packages/webview_flutter
- https://api.flutter.dev/flutter/widgets/HtmlElementView-class.html
- https://github.com/react-native-webview/react-native-webview

M0 验收需记录实际 OS、设备、WebView/浏览器版本和宿主框架版本。
