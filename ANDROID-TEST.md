# Liquid Glass: Android 真机测试

真机测试使用手机上的 Chrome 和 GPU。桌面 Chromium 的手机尺寸模拟、关闭 WebGL 的回退测试、云电脑的 SwiftShader 数据都不是这项验收的替代品。

## 接上手机就可以跑

1. 在**能通过 USB 接到手机的电脑**上准备项目和 Node.js 22.12 或更新版，运行 `npm ci`。安装官方 [SDK Platform-Tools](https://developer.android.com/tools/releases/platform-tools)，把 `adb` 放到 PATH，也可传 `--adb` 指定路径。不必安装整个 Android Studio 或 Android 模拟器。
2. 用能传数据的 USB 线连接安卓手机。解锁、开启 USB 调试，只在手机上确认你信任的测试电脑；打开安卓版 Chrome，完成首次启动页面。见 [Chrome 真机远程调试](https://developer.chrome.com/docs/devtools/remote-debugging/)。
3. 电脑上运行：

   ```sh
   npm run build
   npm run test:android:preflight
   npm run test:android
   npm run check:android
   ```

   如果有多台设备，用 `npm run test:android -- --serial <本地 ADB 设备标识>` 明确选择；不需要把标识发给任何人。如果 USB 权限不足，先按系统或硬件厂商的官方说明设置驱动，再运行 `adb devices -l`。如果设备显示未授权，先看解锁的手机，确认提示；不要关闭电脑防火墙或打开公网端口。

## 记录哪些数据

- 同一生产构建运行基础触控流程，并分别测试 30 张卡片、动态背景下的默认模式和全折射模式。报告区分两种模式，不能把轻量模式的帧率当成全折射数据。
- 记录手机型号、Android/Chrome 版本、实际 WebGL 渲染器、视口/DPR、冷加载、帧间隔、应用错误及生产构建指纹。不写设备序列号。冷加载反映 USB 本机服务的情况，不代表线上访问速度。
- 为减少测量偏差，保持手机前台亮屏，关闭省电模式和 DevTools 投屏，在同一方向和刷新率重复测试；对比两版时保持这些条件一致，不同时运行其他浏览器性能测试。Chrome 的 [远程调试文档](https://developer.chrome.com/docs/devtools/remote-debugging/#screencast) 说明了投屏会影响帧率。
- 页面和调试连接走本机环回与 USB 转发，不需要部署网站，也不需要在同一 Wi-Fi；测试结束会移除本次创建的转发。报告默认留在本地被 Git 忽略的 `.visual/android/` 中。USB 调试用完可在手机上关闭。

## 电脑端自检与仍需真机的步骤

`npm run test:android:dry` 用于检查本机测试入口，`npm run test:android:gate` 检查结果判定。Linux 上也可以运行 `npm run test:android:runner -- --browser`，用桌面 Chromium 在手机尺寸下测试页面和触控脚本。以上都不代表硬件已通过。云电脑没有可透传的 USB 真机；如果在这里运行预检，将明确停在设备连接这一步。性能门槛通过也不等于视觉、组件 API 或全部交互与 React 原版都已对齐。

若预检能发现手机但 Chrome 调试连接失败，用电脑 Chrome 打开 `chrome://inspect/#devices`，查看手机上的普通 Chrome 标签页是否可见。也可按 [Chrome 的 USB 端口转发指引](https://developer.chrome.com/docs/devtools/remote-debugging/local-server) 对本机预览做手动排查；手动截图不会生成或替代验收报告。
