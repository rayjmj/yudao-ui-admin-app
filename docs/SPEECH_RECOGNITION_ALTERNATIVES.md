# 语音转文字 SDK 替代方案

主流 IM 软件（微信、企业微信等）普遍采用 **端云协同**：App 端录音 → 云端 ASR 识别 → 返回文字。当前已实现 **讯飞语音听写** 方案。

## 已实现：讯飞语音听写

- **后端**：`/system/speech/recognize`（上传文件）、`/system/speech/recognize-by-url`（通过 URL）
- **配置**：`yudao.xfyun.enabled`、`app-id`、`api-key`、`api-secret`（控制台 https://console.xfyun.cn/services/iat）
- **转发页**：按住麦克风录音，松开后上传调用讯飞转文字
- **聊天室**：长按语音消息 → 转文字 / 取消转文字

---

## 方案对比

| 方案 | 优点 | 缺点 | 适用场景 |
|------|------|------|----------|
| **腾讯云 ASR** | 微信同源、中文识别好、有免费额度 | 需后端鉴权、接入工作量较大 | 企业 IM、国内用户为主 |
| **讯飞开放平台** | 老牌、中文方言支持好、有 RN 封装 | 需 AppID 鉴权、部分能力收费 | 国内产品、需要方言 |
| **阿里云 智能语音** | 与阿里云生态整合好 | RN 需自己封装或走后端 | 已用阿里云的项目 |
| **百度 ASR** | 有 `react-native-baidu-asr` | 集成复杂度中等 | 可选 |
| **后端转发（通用）** | 可随时更换云厂商、密钥安全 | 需后端开发 | 推荐作为基础架构 |

---

## 推荐实施路径：后端转发 + 腾讯云/讯飞

### 架构

```
App (expo-audio 录音) 
  → 上传音频到后端/OSS 
  → 后端调用 腾讯云/讯飞 ASR API 
  → 返回识别文字 
  → App 插入输入框
```

### 一、腾讯云 语音识别

- **文档**: https://cloud.tencent.com/document/product/1093/48982（实时识别 WebSocket）
- **录音文件识别**: https://cloud.tencent.com/document/product/1093/37823（更适合：录完上传）
- **特点**: 微信同源，中文识别准确率 95%+，有免费额度
- **鉴权**: SecretId/SecretKey，必须由后端保管并签发临时凭证或代为调用

### 二、讯飞 语音听写

- **WebAPI 流式版**: https://www.xfyun.cn/doc/asr/voicedictation/API.html
- **RN 封装库**: https://github.com/zhoumeitong/react-native-xunfei-speechrecognizer（需集成原生 SDK）
- **特点**: 中文、方言支持好，有 500 次/日免费
- **鉴权**: AppID + APIKey + APISecret，WebAPI 需签名，建议后端代为调用

### 三、阿里云 智能语音交互

- **录音文件识别**: https://help.aliyun.com/zh/isi/
- **特点**: 与阿里云生态集成方便
- **鉴权**: AccessKey，必须后端调用

---

## 实施步骤（推荐：腾讯云录音文件识别）

### 1. 后端（yudao-cloud）新增接口

**接口**: `POST /system/speech/recognize`

**请求**: `multipart/form-data`，字段 `file` 为音频文件（wav/mp3/m4a，≤ 60s）

**响应**: `{ "text": "识别出的文字" }`

**后端逻辑**:
- 接收音频文件
- 调用腾讯云 [录音文件识别 API](https://cloud.tencent.com/document/product/1093/37823)
- 或调用讯飞 [语音听写 WebAPI](https://www.xfyun.cn/doc/asr/voicedictation/API.html)
- 返回识别文本

### 2. App 端改造（forward.tsx）

- 移除 `expo-speech-recognition`
- 使用 `expo-audio` 录音（与聊天室语音消息一致）
- 录完后：上传音频 → 调用新接口 → 将返回的 `text` 追加到输入框

### 3. 依赖

- 已有：`expo-audio`
- 需新增：无（沿用现有 `request`/上传逻辑）

---

## 快速选型建议

| 需求 | 推荐 |
|------|------|
| 最小改动、尽快上线 | 腾讯云 录音文件识别（后端一个接口 + App 改录音上传） |
| 已有讯飞账号/能力 | 讯飞 WebAPI，后端转发 |
| 需要方言识别 | 讯飞 |
| 已有阿里云 | 阿里云 智能语音交互 |

---

## 参考

- 微信语音转文字技术解析: 端云协同，终端录音 + 腾讯云 ASR
- 腾讯云 ASR: https://cloud.tencent.com/product/asr
- 讯飞开放平台: https://www.xfyun.cn/
