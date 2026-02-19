/**
 * 讯飞语音转文字服务（通过 yudao 后端转发）
 */
import { config } from '@/src/config';
import { getToken, getTenantId } from '@/src/store/auth';
import { Platform } from 'react-native';

const SPEECH_RECOGNIZE_PATH = '/system/speech/recognize';

export interface SpeechRecognizeResult {
  text: string;
}

/**
 * 上传音频文件，调用讯飞语音识别
 *
 * @param fileUri 本地文件 URI（file:// 或 content://）
 * @param mimeType 如 'audio/m4a'
 * @param fileName 如 'audio.m4a'
 */
export async function recognizeSpeech(
  fileUri: string,
  mimeType: string = 'audio/m4a',
  fileName: string = 'audio.m4a'
): Promise<string> {
  const url = `${config.API_BASE_URL}${SPEECH_RECOGNIZE_PATH}`;

  const formData = new FormData();
  formData.append('file', {
    uri: fileUri,
    type: mimeType,
    name: fileName,
  } as unknown as Blob);

  const headers: Record<string, string> = {
    'X-Platform': Platform.OS,
  };
  const token = getToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const tid = getTenantId();
  if (tid) headers['tenant-id'] = tid;
  // FormData 不设置 Content-Type，让 fetch 自动带 boundary

  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: formData,
  });

  if (!res.ok) {
    throw new Error(`语音识别请求失败: HTTP ${res.status}`);
  }

  const json = (await res.json()) as { code?: number; data?: { text?: string } };
  const code = json?.code;
  if (code !== 0 && code !== 200) {
    throw new Error('语音识别失败');
  }

  const text = json?.data?.text ?? '';
  return text;
}

/**
 * 通过音频 URL 识别（用于聊天室语音消息，后端会拉取 URL 内容后识别）
 */
export async function recognizeSpeechByUrl(audioUrl: string): Promise<string> {
  const url = `${config.API_BASE_URL}/system/speech/recognize-by-url`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Platform': Platform.OS,
      ...(getToken() && { Authorization: `Bearer ${getToken()}` }),
      ...(getTenantId() && { 'tenant-id': getTenantId()! }),
    },
    body: JSON.stringify({ url: audioUrl }),
  });

  if (!res.ok) {
    throw new Error(`语音识别请求失败: HTTP ${res.status}`);
  }

  const json = (await res.json()) as { code?: number; data?: { text?: string } };
  const code = json?.code;
  if (code !== 0 && code !== 200) {
    throw new Error('语音识别失败');
  }

  return json?.data?.text ?? '';
}
