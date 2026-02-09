# 打卡页腾讯地图 Key 配置说明

打卡页使用腾讯位置服务 **JavaScript API GL** 在 WebView 中展示地图。若地图区域为**空白**，多半是 Key 的校验方式不正确。

## 原因说明

- **签名校验**：用于服务端 WebService API，请求时需携带根据 SK 计算的签名。
- **JavaScript API GL** 是在**浏览器/WebView** 里通过 `<script src="https://map.qq.com/api/gljs?key=xxx">` 加载的，前端无法安全携带签名，因此若 Key 启用了「签名校验」，腾讯会拒绝加载，地图空白。

## 正确配置步骤

1. 打开 [腾讯位置服务 - 应用管理](https://lbs.qq.com/dev/console/application/mine)，进入你的应用，编辑用于打卡地图的 Key。
2. 在 **「编辑 Key」** 弹窗中：
   - **启用产品**：保持勾选 **Javascript API** / **Javascript API GL**（创建 Key 时已包含即可）。
   - **校验方式**：选择 **「域名白名单」**，不要选择「签名校验」。
   - **域名白名单**：
     - 开发/测试：可**留空**（部分账号允许留空即不限制来源）；
     - 或填写 `*`（若控制台支持）；
     - 或按控制台提示填写你的 H5 域名（App 内 WebView 若为本地 HTML，可能需留空或咨询腾讯文档）。
3. **保存** Key 后，重新打开 App 打卡页，地图应能正常显示。

## 环境变量（仅 App 端）

在 **App 项目**根目录（`yudao-ui-admin-app`）下新建或编辑 `.env`，配置：

```bash
EXPO_PUBLIC_TENCENT_MAP_KEY=你的Key
```

注意：`EXPO_PUBLIC_*` 是 Expo/React Native App 的环境变量，不要写在 Web 端（Vue 项目）的 `.env` 里。未配置时 App 将使用代码中的默认示例 Key（仅适合开发体验，正式环境请申请自己的 Key）。

## 已改成域名白名单仍空白

- App 内 WebView 加载的是**本地 HTML**（无真实域名），请求地图脚本时 Referer 可能为 `null`，部分环境下仍会被拒。
- 代码已做**优化**：WebView 使用 `baseUrl: 'https://map.qq.com/'`，脚本用相对路径 `/api/gljs?...` 加载，使请求变为同源，便于通过校验。请重新运行 App 再试。
- 若**依然空白**：
  1. 在腾讯控制台该 Key 的域名白名单里，尝试添加一行：`map.qq.com`（允许同源请求）。
  2. 或改用**系统地图**：删除或清空 `EXPO_PUBLIC_TENCENT_MAP_KEY`，重启 App，打卡页会自动使用苹果/谷歌地图。

## 加载失败时的表现

- 若腾讯地图因 Key 等原因加载失败，打卡页会**自动回退到系统地图**（iOS 为苹果地图，Android 为谷歌地图），保证至少能看到地图与定位。
