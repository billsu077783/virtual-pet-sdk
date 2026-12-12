# 跨平台嵌入契约（原生路线）

核心语言不限；下表是当前 Web 原型的候选接入方式，不是最终绑定方案。Native 可采用 C ABI/FFI、原生视图或纹理桥接；Web 可采用 JS 包装 WASM 或其他可行运行时。无需所有平台使用同一二进制；统一控制语义与资源版本。技术选型及实际可嵌入性验证见 TECHNOLOGY_SELECTION.md。

| 宿主 | 当前 Web 原型候选方案 | 验证重点 |
|---|---|---|
| 浏览器 | DOM 容器 / JS SDK | WebGL2、resize、透明、命中 |
| Flutter Web | HtmlElementView + JS interop | platform view 合成、层级、销毁 |
| Flutter iOS/Android | Native Texture / Platform View | 原生GPU、离线、透明、生命周期 |
| RN Web | React DOM wrapper | mount/unmount、输入、SSR 时仅客户端加载 |
| RN iOS/Android | Native View / Fabric component | 同上，原生状态与事件 |

移动端禁止 WebView。原生资源随 App 打包，原生后端管理渲染线程及 GPU 资源；直接类型化接口优先。Vite Lab 不作为移动端正式运行包。FMC156/157 下列历史记录仅供诊断，不再是交付路径。

## 计划公共语义与消息协议 v1

下面 JSON 是消息型适配器（例如 WebView）的候选传输表示，不强制 Native 通过 JSON 调用；FFI、JSI、WASM 等可采用类型化接口，但命令、事件、错误、实例生命周期和状态语义必须一致。

JSON 对象，`version:1`、`id` 请求关联、`type` 为 command/result/event；命令包含 `method` 和 `params`。方法按白名单检查；拒绝不支持版本、非法参数、超长消息和重复请求 ID。事件示例：

```json
{"version":1,"id":"req-1","type":"command","method":"play","params":{"motion":"jump"}}
```

```json
{"version":1,"id":"req-1","type":"result","ok":true}
```

初始核心 API 已实现 play、setRotation、pause、resume、getState、dispose；ready、motion、tap、contextlost/contextrestored 事件。未来再增加 walkTo、lookAt、setEmotion、setAppearance、setBounds、setAutonomous、setContext 和错误契约。不要承诺目前支持这些预留接口。

消息仅传指令和低频事件，不逐帧传坐标、顶点或图像。明确 readiness 握手、超时、错误响应、协议版本和 dispose 后行为。统一逻辑像素坐标与原点，宿主负责与物理像素转换。渲染区域内的透明像素可能仍占据 WebView 的矩形手势区域；需要宿主约定占位、覆盖层或命中策略，不保证跨端原生点击穿透。

## 头饰 API（计划，M3 实现核心，M8 验证全部宿主）

`equipAccessory('head', accessoryId)`、`unequipAccessory('head')`、`getAccessories()`、`accessoryChanged` 事件；初期仅 `head` 与内置 ID 白名单。佩戴/替换为原子操作，失败保留原饰品，重复操作幂等；事件携带 slot、previousId、accessoryId（卸下为 null）。通过宿主适配器转发统一命令及结果/错误；宿主可保存并在新实例 ready 后恢复 ID，暂停/恢复和 context restore 保持当前头饰。严禁传任意 URL、脚本或原生对象。详见 ACCESSORIES.md。

## 官方文档入口

- https://threejs.org/docs/
- https://pub.dev/packages/webview_flutter
- https://api.flutter.dev/flutter/widgets/HtmlElementView-class.html
- https://github.com/react-native-webview/react-native-webview

M0 验收需记录实际 OS、设备、WebView/浏览器版本和宿主框架版本。

## FMC152 已实现的实验宿主本地契约
`createFmcHost({createPlayer:createFmcThreePlayer})` / `load(bytes,{assetProfile:'fmc144'})` / `dispatch(event)` / `tick(monotonicMs)` / `getState()` / `subscribe(fn)` / `setVisible` / `setAutonomous` / `pause` / `resume` / `reset` / `dispose`。低频状态事件可序列化，getScene 和 frame 仅本地渲染，不逐帧跨桥。宿主提供可信资产工厂、命中及渲染、生命周期调度；文件读取由宿主负责。加载失败保留当前、成功替换旧实例、过期实例释放。Web 示例 fmc152.html 仅待验证候选；Flutter/RN 包装及实际 version/id 白名单消息传输尚未实现，不冻结技术选型。详见 FMC152_HOST_SESSION.md。

## FMC153 experimental transport implementation
`createFmcTransport` provides ordered local JSON v1 hello/getState/dispatch/lifecycle commands over FMC152. IDs are strictly increasing req-N; unsolicited events use id:null and sequence. Resource loading and frame rendering remain local; no URL/script/scene bridge. See [protocol and limits](FMC153_TRANSPORT.md). Actual native channel and device verification pending.

## FMC154 local Web loopback
Existing fmc152.html demonstrates actual JSON command roundtrip using FMC153, with renderer and resources local. This is an in-process ordered channel, not a native WebView transport. Chromium regression includes optional exact private `FMC144_GLB`. See FMC154_WEB_CHANNEL.md.

## FMC155 asynchronous native-channel primitives
`createFmcNativeEndpoint` and `createFmcNativeClient` wrap FMC153 with session-correlated envelopes, ordered async requests, bounded queue and fail-closed timeout/response checks. Host platform must bind trusted local origin/instance and own navigation, native callbacks, loading and disposal. No native adapter is shipped yet. See FMC155_NATIVE_CHANNEL.md.

## FMC156 Flutter host candidate
Generated isolated local runner: Android/iOS WebView loopback, Flutter Web same-origin iframe, shared FMC155 endpoint and Dart client. Fixed offline asset path and exact model hash. Compile-only mode does not contain private assets. See FMC156_FLUTTER_HOST.md. Device acceptance pending.

## FMC157 React Native candidate
Expo RN mobile/Web candidate using exact FMC155 JS client and FMC156 renderer. Native self-contained local HTML and named WebView channel; Web same-origin iframe. Separate compile-only export CI; physical native file-origin and private model acceptance pending. See FMC157_RN_HOST.md.

## FMC158 native qualification
Native Android Filament standalone compile probe added, no Flutter/RN native adapter yet. Legacy WebView workflow triggers disabled; see FMC158_NATIVE_PIVOT.md. Native view/texture bridge follows after actual backend qualification.

## FMC159 native iOS candidate
UIKit MTKView / Filament Metal standalone qualification, same native renderer version and diagnostic GLB as Android. No Flutter/RN native adapter, no WebView, no acceptance until build and device results. See FMC159_IOS_NATIVE.md.
