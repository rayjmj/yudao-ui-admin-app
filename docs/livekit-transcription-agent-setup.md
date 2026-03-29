# LiveKit 转写 Agent 部署指南

本文档说明如何部署 LiveKit 转写 Agent，实现会议实时 STT 转写并回调至云效后端。

## 一、架构概览

```
会议房间 (meet-xxx) → LiveKit Server → 转写 Agent
                                          ↓
                                    STT 转写
                                          ↓
                              POST /system/meeting/transcription/callback?id={meetingId}
                                          ↓
                                    meeting_transcription 表
```

- Agent 加入会议房间后，调用 `GET /system/meeting/get-by-room?roomName=xxx` 解析 `meetingId`
- 每段转写完成后，调用 `POST /system/meeting/transcription/callback?id={meetingId}` 落库

## 二、前置条件

- LiveKit Server 已部署（见 `livekit-docker-compose.yml`）
- 云效后端已部署，且会议模块可用
- Agent 需能访问后端 API（同 VPC 或配置 baseUrl）

## 三、Agent 部署方式

### 方式 A：LiveKit Cloud Agents（推荐生产）

1. 在 [LiveKit Cloud](https://cloud.livekit.io) 创建 Agent 部署
2. 选择 Transcription 模板或自定义
3. 配置环境变量：
   - `YUDAO_API_BASE`：云效后端地址，如 `https://your-api.example.com`
   - `YUDAO_TOKEN`：服务账号 Token（用于调用需鉴权接口）

### 方式 B：自建 Python Agent（本地/自托管）

1. 安装依赖：

```bash
pip install livekit livekit-agents livekit-plugins-openai python-dotenv httpx
```

2. 创建 `transcriber_agent.py`：

```python
"""
LiveKit 转写 Agent — 将会议音频转写并回调至云效后端
"""
import asyncio
import logging
import os
from datetime import datetime

import httpx
from dotenv import load_dotenv
from livekit.agents import (
    Agent,
    AgentServer,
    AgentSession,
    AutoSubscribe,
    JobContext,
    cli,
    llm,
    room_io,
)
from livekit.plugins import openai, silero

load_dotenv()
logger = logging.getLogger("transcriber")

YUDAO_API_BASE = os.getenv("YUDAO_API_BASE", "http://localhost:48080")
YUDAO_TOKEN = os.getenv("YUDAO_TOKEN", "")
ROOM_NAME_PREFIX = "meet-"


class TranscriberWithCallback(Agent):
    def __init__(self, meeting_id: int):
        super().__init__(instructions="Transcribe only.", stt=openai.STT())
        self.meeting_id = meeting_id
        self._segment_index = 0

    async def on_user_turn_completed(self, chat_ctx: llm.ChatContext, new_message: llm.ChatMessage):
        text = new_message.text_content
        if not text or not text.strip():
            return
        self._segment_index += 1
        # 从 identity 解析 speakerId（格式 admin:123）
        identity = getattr(new_message, "participant_identity", "") or ""
        speaker_id = None
        if ":" in identity:
            try:
                speaker_id = int(identity.split(":")[-1])
            except ValueError:
                pass
        await self._callback(text, speaker_id, identity)
        raise llm.StopResponse()

    async def _callback(self, text_original: str, speaker_id: int | None, speaker_name: str):
        url = f"{YUDAO_API_BASE}/admin-api/system/meeting/transcription/callback?id={self.meeting_id}"
        now = datetime.utcnow()
        payload = {
            "speakerId": speaker_id or 0,
            "speakerName": speaker_name or "unknown",
            "language": "zh",
            "startTime": now.isoformat() + "Z",
            "endTime": now.isoformat() + "Z",
            "textOriginal": text_original,
            "textMainLang": None,
            "segmentIndex": self._segment_index,
            "extra": None,
        }
        headers = {"Content-Type": "application/json"}
        if YUDAO_TOKEN:
            headers["Authorization"] = f"Bearer {YUDAO_TOKEN}"
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                r = await client.post(url, json=payload, headers=headers)
                if r.status_code != 200:
                    logger.warning("callback failed: %s %s", r.status_code, r.text)
        except Exception as e:
            logger.exception("callback error: %s", e)


server = AgentServer()


async def fetch_meeting_id(room_name: str) -> int | None:
    if not room_name.startswith(ROOM_NAME_PREFIX):
        return None
    url = f"{YUDAO_API_BASE}/admin-api/system/meeting/get-by-room?roomName={room_name}"
    headers = {}
    if YUDAO_TOKEN:
        headers["Authorization"] = f"Bearer {YUDAO_TOKEN}"
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            r = await client.get(url, headers=headers)
            if r.status_code != 200:
                return None
            data = r.json()
            if data.get("code") == 0 and data.get("data"):
                return data["data"].get("id")
    except Exception as e:
        logger.warning("fetch meeting id failed: %s", e)
    return None


@server.rtc_session()
async def entrypoint(ctx: JobContext):
    room_name = ctx.room.name
    logger.info("transcriber joining room: %s", room_name)
    meeting_id = await fetch_meeting_id(room_name)
    if meeting_id is None:
        logger.warning("room %s is not a meeting room, skipping", room_name)
        return
    await ctx.connect(auto_subscribe=AutoSubscribe.AUDIO_ONLY)

    session = AgentSession(vad=silero.VAD.load(min_silence_duration=0.3))
    await session.start(
        agent=TranscriberWithCallback(meeting_id),
        room=ctx.room,
        room_options=room_io.RoomOptions(
            text_output=True,
            audio_output=False,
        ),
    )


if __name__ == "__main__":
    cli.run_app(server)
```

3. 配置环境变量（`.env`）：

```env
LIVEKIT_URL=ws://localhost:7880
LIVEKIT_API_KEY=your_dev_key
LIVEKIT_API_SECRET=your_dev_secret   # 请从环境变量或安全配置中注入真实值
OPENAI_API_KEY=sk-your_openai_key
YUDAO_API_BASE=http://localhost:48080
YUDAO_TOKEN=
```

4. 启动 Agent：

```bash
python transcriber_agent.py dev
```

## 四、Agent 调度配置

需让 Agent 在会议房间（`meet-*`）有参与者时自动加入。在 LiveKit Cloud 或自建 Agent 的调度配置中：

- 房间名匹配：`meet-*`
- 或通过 Job 配置仅对 `meet-` 前缀房间启用

## 五、回调接口说明

### GET /admin-api/system/meeting/get-by-room

- 参数：`roomName`（如 `meet-xxx`）
- 返回：会议详情（含 `id`）
- 鉴权：需登录 Token 或服务账号 Token

### POST /admin-api/system/meeting/transcription/callback

- 参数：`id`（meetingId）

- 请求体：`MeetingTranscriptionCallbackReqVO`

```json
{
  "speakerId": 123,
  "speakerName": "admin:123",
  "language": "zh",
  "startTime": "2026-03-12T10:00:00",
  "endTime": "2026-03-12T10:00:05",
  "textOriginal": "大家好，我们开始会议",
  "textMainLang": null,
  "segmentIndex": 1,
  "extra": null
}
```

- 鉴权：需登录 Token 或服务账号 Token

## 六、多语言 STT

- 使用支持多语言的 STT 插件（如 OpenAI Whisper、Deepgram、AssemblyAI）
- `language` 可由 STT 返回或按 `MeetingParticipant.language_pref` 指定
- 主语言翻译（`text_main_lang`）可选：Agent 内调用翻译 API 或由后端异步处理

## 七、故障排查

1. Agent 未加入房间：检查房间名是否为 `meet-` 前缀，调度规则是否正确
2. 回调 404：确认 `meetingId` 正确，会议已创建且未删除
3. 回调 401：检查 `YUDAO_TOKEN` 是否有效
4. 无转写：检查 STT 配置（如 `OPENAI_API_KEY`）、麦克风权限、VAD 参数
