# 星落 · 互动直播工作台

用模拟观众排练一场直播。把弹幕、礼物和点赞变成画面里的事件，观察连击、动画遮挡和 OBS 输出。不需要登录或开播。

![星落的本机排练界面](preview.webp)

## 启动体验版 0.9.2

使用 Node.js 22 或 24，在根目录运行 `node live-studio/server.mjs`。用桌面 Chrome 或 Edge 打开 [本地工作台](http://127.0.0.1:31962/?welcome)。

1. 在首页选择「星云守卫」，点击「播放演示」。
2. 切换到「自己玩」，从模拟观众面板发送口令、礼物或点赞，观察不同事件的响应。
3. 试完再保存项目。OBS 可以用 [浏览器源](http://127.0.0.1:31962/source) 预览。按 Ctrl+C 停止本机服务。

工作台和素材保存在本地，默认目录为 `.live-studio`。仅建议本机演示。没有附带平台账号、商用接入密钥、真实观众记录或 Node 运行环境。当前范围是离线排练，真实直播间和长时间开播仍待验证。

## 模块与许可

- [事件引擎](live-studio/engine.mjs) 处理触发条件和回放，[场景渲染](live-studio/stage.mjs) 将结果显示到浏览器。运行 `node --test live-studio/engine.test.mjs` 可检查核心行为。
- 原创代码使用 [MIT](LICENSE)。Tabler 图标遵循 [原许可](live-studio/Tabler-LICENSE.txt)。
- 人脸追踪使用 Google MediaPipe 的 [Face Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker/web_js)。运行库及模型单独保留在 face-studio/vendor，参阅[第三方许可](face-studio/vendor/LICENSE.txt)。示例视频改自 Msahique 的 [Raw Video.webm](https://commons.wikimedia.org/wiki/File:Raw_Video.webm)，CC0，已移除原音轨。
