# 鸿蒙端深度链接（Deep Link）

与主应用一致使用 scheme **yudaouiadminapp**（见 app.json）。

## 已配置

- **App.harmony.tsx** 中 `NavigationContainer` 已设置 `linking`：
  - `prefixes: ['yudaouiadminapp://']`
  - 路由与 Main/(tabs)/各栈对应，可按 path 跳转。

## 鸿蒙侧

- 若需由系统或其它应用调起本应用并打开指定页，在鸿蒙工程中配置对应 URL 的 intent 或路由参数，并确保启动时将 URL 传入 JS（具体方式以 RNOH 文档为准）。
- 与 expo-linking 的替代：使用 React Navigation 的 `linking` + 鸿蒙系统 URL 能力即可，无需 expo-linking。
