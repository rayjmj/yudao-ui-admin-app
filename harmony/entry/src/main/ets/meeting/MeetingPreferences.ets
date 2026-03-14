/**
 * 会议 Preferences — 跨运行时传递 meetingHtml（SubWindow 可能独立运行时）
 * 优先使用文件路径：HTML 较大，Preferences 有容量限制，文件更可靠
 */
import { preferences } from '@kit.ArkData';
import type { Context } from '@kit.AbilityKit';
import fs from '@ohos.file.fs';

const PREF_NAME = 'meeting_temp';
const KEY_HTML = 'meetingHtml';
const KEY_HTML_FILE = 'meetingHtmlFile';
const MEETING_HTML_FILENAME = 'meeting_temp.html';

/**
 * 将 HTML 写入临时文件，并保存路径到 Preferences（SubWindow 通过路径加载）
 */
export function saveMeetingHtmlToFile(context: Context, html: string): string {
  let filePath = '';
  try {
    const dir = context.filesDir;
    filePath = dir + '/' + MEETING_HTML_FILENAME;
    const file = fs.openSync(filePath, fs.OpenMode.READ_WRITE | fs.OpenMode.CREATE | fs.OpenMode.TRUNC);
    fs.writeSync(file.fd, html, { encoding: 'utf-8' });
    fs.closeSync(file);
    const pref = preferences.getPreferencesSync(context, { name: PREF_NAME });
    pref.putSync(KEY_HTML_FILE, filePath);
    pref.flush();
  } catch (e) {
    console.error('[MeetingPreferences] saveMeetingHtmlToFile failed:', e);
  }
  return filePath;
}

/**
 * 从 Preferences 读取 HTML 文件路径（供 SubWindow 用 loadUrl(file://...) 加载）
 */
export function loadMeetingHtmlFilePath(context: Context): string {
  try {
    const pref = preferences.getPreferencesSync(context, { name: PREF_NAME });
    const val = pref.getSync(KEY_HTML_FILE, '');
    return (val !== undefined && val !== null) ? String(val) : '';
  } catch (e) {
    console.error('[MeetingPreferences] loadMeetingHtmlFilePath failed:', e);
    return '';
  }
}

export function saveMeetingHtml(context: Context, html: string): void {
  try {
    const pref = preferences.getPreferencesSync(context, { name: PREF_NAME });
    pref.putSync(KEY_HTML, html);
    pref.flush();
  } catch (e) {
    console.error('[MeetingPreferences] saveMeetingHtml failed:', e);
  }
}

export function loadMeetingHtml(context: Context): string {
  try {
    const pref = preferences.getPreferencesSync(context, { name: PREF_NAME });
    const val = pref.getSync(KEY_HTML, '');
    return (val !== undefined && val !== null) ? String(val) : '';
  } catch (e) {
    console.error('[MeetingPreferences] loadMeetingHtml failed:', e);
    return '';
  }
}

export function clearMeetingHtml(context: Context): void {
  try {
    const pref = preferences.getPreferencesSync(context, { name: PREF_NAME });
    pref.deleteSync(KEY_HTML);
    pref.deleteSync(KEY_HTML_FILE);
    pref.flush();
  } catch (e) {
    console.error('[MeetingPreferences] clearMeetingHtml failed:', e);
  }
}
