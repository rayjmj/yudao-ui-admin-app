/**
 * 会议/通话 H5 内联 HTML 模板
 * 供鸿蒙 WebView 加载，使用 LiveKit Web SDK 实现音视频
 * 布局、样式、图标与 iOS/Android ImCallRoomContent 保持一致
 */

export type MeetingCallHtmlStrings = {
  connecting: string;
  mic: string;
  speaker: string;
  camera: string;
  minimize: string;
  hangup: string;
  sdkLoadFailed: string;
  self: string;
  waitingCamera: string;
  disconnectReconnecting: string;
  reconnecting: string;
  connected: string;
  connectFailed: string;
  mute: string;
  unmute: string;
  speakerOn: string;
  speakerOff: string;
  cameraOn: string;
  cameraOff: string;
  flipCamera: string;
  endCall: string;
  participantCount: string;
  screenShare: string;
  stopShare: string;
  more: string;
  participants: string;
};

const DEFAULT_STRINGS_ZH: MeetingCallHtmlStrings = {
  connecting: '连接中…',
  mic: '麦克风',
  speaker: '扬声器',
  camera: '摄像头',
  minimize: '最小化',
  hangup: '挂断',
  sdkLoadFailed: 'LiveKit SDK 加载失败',
  self: '我',
  waitingCamera: '等待摄像头…',
  disconnectReconnecting: '连接断开，重连中…',
  reconnecting: '重连中…',
  connected: '已连接',
  connectFailed: '连接失败',
  mute: '静音',
  unmute: '取消静音',
  speakerOn: '扬声器开',
  speakerOff: '扬声器关',
  cameraOn: '开启摄像头',
  cameraOff: '关闭摄像头',
  flipCamera: '翻转摄像头',
  endCall: '挂断',
  participantCount: '{{n}}人',
  screenShare: '共享屏幕',
  stopShare: '停止共享',
  more: '更多',
  participants: '参与者',
};

function esc(s: string): string {
  return String(s)
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/"/g, '\\"')
    .replace(/</g, '\\x3c')
    .replace(/>/g, '\\x3e')
    .replace(/&/g, '\\x26')
    .replace(/\//g, '\\x2f')
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n');
}

/** Ionicons SVG paths (与 RN @expo/vector-icons Ionicons 一致) */
const ICONS = {
  mic: '<path d="M192 448h128M384 208v32c0 70.4-57.6 128-128 128h0c-70.4 0-128-57.6-128-128v-32M256 368v80" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="32"/><path d="M256 320a78.83 78.83 0 0 1-56.55-24.1A80.9 80.9 0 0 1 176 239V128a79.69 79.69 0 0 1 80-80c44.86 0 80 35.14 80 80v111c0 44.66-35.89 81-80 81"/>',
  'mic-off': '<path d="M432 400 96 64" fill="none" stroke="currentColor" stroke-linecap="round" stroke-miterlimit="10" stroke-width="32"/><path d="M400 240v-31.55c0-8.61-6.62-16-15.23-16.43A16 16 0 0 0 368 208v32a111.7 111.7 0 0 1-2.68 24.38 2 2 0 0 0 .53 1.84l22.59 22.59a2 2 0 0 0 3.29-.72A143.3 143.3 0 0 0 400 240M256 352a112.36 112.36 0 0 1-112-112v-31.55c0-8.61-6.62-16-15.23-16.43A16 16 0 0 0 112 208v32c0 74 56.1 135.12 128 143.11V432h-47.55c-8.61 0-16 6.62-16.43 15.23A16 16 0 0 0 192 464h127.55c8.61 0 16-6.62 16.43-15.23A16 16 0 0 0 320 432h-48v-48.89a143.1 143.1 0 0 0 52-16.22 4 4 0 0 0 .91-6.35l-18.4-18.39a3 3 0 0 0-3.41-.58A111 111 0 0 1 256 352M257.14 48a79.66 79.66 0 0 0-68.47 36.57 4 4 0 0 0 .54 5L332.59 233a2 2 0 0 0 3.41-1.42V128.91C336 85 301 48.6 257.14 48"/><path d="M179.41 215a2 2 0 0 0-3.41 1.42V239a80.9 80.9 0 0 0 23.45 56.9 78.55 78.55 0 0 0 77.8 21.19 2 2 0 0 0 .86-3.35Z"/>',
  'volume-high': '<path d="M232 416a23.88 23.88 0 0 1-14.2-4.68 8 8 0 0 1-.66-.51L125.76 336H56a24 24 0 0 1-24-24V200a24 24 0 0 1 24-24h69.75l91.37-74.81a8 8 0 0 1 .66-.51A24 24 0 0 1 256 120v272a24 24 0 0 1-24 24M320 336a16 16 0 0 1-14.29-23.19c9.49-18.87 14.3-38 14.3-56.81 0-19.38-4.66-37.94-14.25-56.73a16 16 0 0 1 28.5-14.54C346.19 208.12 352 231.44 352 256c0 23.86-6 47.81-17.7 71.19A16 16 0 0 1 320 336"/><path d="M368 384a16 16 0 0 1-13.86-24C373.05 327.09 384 299.51 384 256c0-44.17-10.93-71.56-29.82-103.94a16 16 0 0 1 27.64-16.12C402.92 172.11 416 204.81 416 256c0 50.43-13.06 83.29-34.13 120a16 16 0 0 1-13.87 8"/><path d="M416 432a16 16 0 0 1-13.39-24.74C429.85 365.47 448 323.76 448 256c0-66.5-18.18-108.62-45.49-151.39a16 16 0 1 1 27-17.22C459.81 134.89 480 181.74 480 256c0 64.75-14.66 113.63-50.6 168.74A16 16 0 0 1 416 432"/>',
  'volume-low': '<path d="M296 416.19a23.92 23.92 0 0 1-14.21-4.69l-.66-.51-91.46-75H120a24 24 0 0 1-24-24V200a24 24 0 0 1 24-24h69.65l91.46-75 .66-.51A24 24 0 0 1 320 119.83v272.34a24 24 0 0 1-24 24ZM384 336a16 16 0 0 1-14.29-23.18c9.49-18.9 14.3-38 14.3-56.82 0-19.36-4.66-37.92-14.25-56.73a16 16 0 0 1 28.5-14.54C410.2 208.16 416 231.47 416 256c0 23.83-6 47.78-17.7 71.18A16 16 0 0 1 384 336"/>',
  videocam: '<path d="M464 384.39a32 32 0 0 1-13-2.77 15.8 15.8 0 0 1-2.71-1.54l-82.71-58.22A32 32 0 0 1 352 295.7v-79.4a32 32 0 0 1 13.58-26.16l82.71-58.22a15.8 15.8 0 0 1 2.71-1.54 32 32 0 0 1 45 29.24v192.76a32 32 0 0 1-32 32ZM268 400H84a68.07 68.07 0 0 1-68-68V180a68.07 68.07 0 0 1 68-68h184.48A67.6 67.6 0 0 1 336 179.52V332a68.07 68.07 0 0 1-68 68"/>',
  'videocam-off': '<path d="M336 179.52A67.52 67.52 0 0 0 268.48 112h-79.2a4 4 0 0 0-2.82 6.83l142.71 142.71a4 4 0 0 0 6.83-2.82ZM16 180v152a68 68 0 0 0 68 68h184a67.66 67.66 0 0 0 42.84-15.24 4 4 0 0 0 .33-6L54.41 122a4 4 0 0 0-4.87-.62A68 68 0 0 0 16 180M464 384.39a32 32 0 0 1-13-2.77 15.8 15.8 0 0 1-2.71-1.54l-82.71-58.22A32 32 0 0 1 352 295.7v-79.4a32 32 0 0 1 13.58-26.16l82.71-58.22a15.8 15.8 0 0 1 2.71-1.54 32 32 0 0 1 45 29.24v192.76a32 32 0 0 1-32 32Z"/><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-miterlimit="10" stroke-width="32" d="M416 416 80 80"/>',
  'camera-reverse': '<path d="M432 144h-59c-3 0-6.72-1.94-9.62-5l-25.94-40.94a15.5 15.5 0 0 0-1.37-1.85C327.11 85.76 315 80 302 80h-92c-13 0-25.11 5.76-34.07 16.21a15.5 15.5 0 0 0-1.37 1.85l-25.94 41c-2.22 2.42-5.34 5-8.62 5v-8a16 16 0 0 0-16-16h-24a16 16 0 0 0-16 16v8h-4a48.05 48.05 0 0 0-48 48V384a48.05 48.05 0 0 0 48 48h352a48.05 48.05 0 0 0 48-48V192a48.05 48.05 0 0 0-48-48M316.84 346.3a96.06 96.06 0 0 1-155.66-59.18 16 16 0 0 1-16.49-26.43l20-20a16 16 0 0 1 22.62 0l20 20A16 16 0 0 1 196 288a17 17 0 0 1-2-.14 64.07 64.07 0 0 0 102.66 33.63 16 16 0 1 1 20.21 24.81Zm50.47-63-20 20a16 16 0 0 1-22.62 0l-20-20a16 16 0 0 1 13.09-27.2A64 64 0 0 0 215 222.64 16 16 0 1 1 194.61 198a96 96 0 0 1 156 59 16 16 0 0 1 16.72 26.35Z"/>',
  call: '<path d="M391 480c-19.52 0-46.94-7.06-88-30-49.93-28-88.55-53.85-138.21-103.38C116.91 298.77 93.61 267.79 61 208.45c-36.84-67-30.56-102.12-23.54-117.13C45.82 73.38 58.16 62.65 74.11 52a176.3 176.3 0 0 1 28.64-15.2c1-.43 1.93-.84 2.76-1.21 4.95-2.23 12.45-5.6 21.95-2 6.34 2.38 12 7.25 20.86 16 18.17 17.92 43 57.83 52.16 77.43 6.15 13.21 10.22 21.93 10.23 31.71 0 11.45-5.76 20.28-12.75 29.81-1.31 1.79-2.61 3.5-3.87 5.16-7.61 10-9.28 12.89-8.18 18.05 2.23 10.37 18.86 41.24 46.19 68.51s57.31 42.85 67.72 45.07c5.38 1.15 8.33-.59 18.65-8.47 1.48-1.13 3-2.3 4.59-3.47 10.66-7.93 19.08-13.54 30.26-13.54h.06c9.73 0 18.06 4.22 31.86 11.18 18 9.08 59.11 33.59 77.14 51.78 8.77 8.84 13.66 14.48 16.05 20.81 3.6 9.53.21 17-2 22-.37.83-.78 1.74-1.21 2.75a176.5 176.5 0 0 1-15.29 28.58c-10.63 15.9-21.4 28.21-39.38 36.58A67.4 67.4 0 0 1 391 480"/>',
  'chevron-down': '<path d="m112 184 144 144 144-144" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="48"/>',
  desktop: '<path d="M16 352h480M48 368V144a16 16 0 0 1 16-16h384a16 16 0 0 1 16 16v224" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="32"/><path d="M304 448l-8-64h-80l-8 64" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="32"/>',
  'stop-circle': '<path d="M256 48C141.31 48 48 141.31 48 256s93.31 208 208 208 208-93.31 208-208S370.69 48 256 48Zm56 264H200V200h112Z"/>',
  'ellipsis-horizontal': '<circle cx="256" cy="256" r="32"/><circle cx="416" cy="256" r="32"/><circle cx="96" cy="256" r="32"/>',
  people: '<path d="M336 256c-20.56 0-40.44-9.18-56-25.84-15.13-16.25-24.37-37.92-26-61-1.74-24.62 5.77-47.26 21.14-63.76S312 80 336 80c23.83 0 45.38 9.06 60.7 25.52 15.47 16.62 23 39.22 21.26 63.63-1.67 23.11-10.9 44.77-26 61C376.44 246.82 356.57 256 336 256Zm66-88h-4c-5.1 0-10 3.44-10 8.44v15.12c0 5 4.9 8.44 10 8.44h4c5.1 0 10-3.44 10-8.44v-15.12c0-5-4.9-8.44-10-8.44ZM467.83 432H204.18a27.71 27.71 0 0 1-22-10.67 30.22 30.22 0 0 1-5.26-25.79c8.42-33.81 29.28-61.85 60.32-81.08C264.79 297.4 299.86 288 336 288c36.85 0 71 9.08 98.71 26.27 31.11 19.27 52 47.33 60.38 81.55a30.27 30.27 0 0 1-5.32 25.78A27.68 27.68 0 0 1 467.83 432ZM147 260c-35.19 0-66.13-32.72-69-72.93-1.42-20.6 5-39.65 18-53.62 12.86-13.83 31-21.45 51-21.45s38 7.66 50.93 21.57c13.1 14.08 19.5 33.09 18 53.52-2.87 40.2-33.8 72.91-68.93 72.91ZM212.66 291.45c-17.59-8.6-40.42-12.9-65.65-12.9-29.46 0-58.07 7.68-80.57 21.62-25.51 15.83-42.67 38.88-49.6 66.71a27.39 27.39 0 0 0 4.79 23.36A25.32 25.32 0 0 0 41.72 400h111a8 8 0 0 0 7.87-6.57c.11-.63.25-1.26.41-1.88 8.48-34.06 28.35-62.84 57.71-83.82a8 8 0 0 0-.63-13.39c-1.57-.92-3.37-1.89-5.42-2.89Z"/>',
  'share-outline': '<path d="M336 192h40a40 40 0 0 1 40 40v192a40 40 0 0 1-40 40H136a40 40 0 0 1-40-40V232a40 40 0 0 1 40-40h40M336 128l-80-80-80 80M256 321V48" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="32"/>',
};

function svgIcon(name: keyof typeof ICONS, size = 24): string {
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="' + size + '" height="' + size + '" style="display:block;margin:auto" fill="currentColor">' + ICONS[name] + '</svg>';
}

/** 预加载壳：仅加载 livekit-client，用于预热 WebView 缓存，减少进入通话时的等待 */
export function getMeetingCallHtmlPreloadShell(): string {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body>
<script src="https://unpkg.com/livekit-client@2.17.2/dist/livekit-client.umd.js"></script>
<script>if(window.LivekitClient||window.livekitClient)document.body.innerHTML='<span style="color:#4ade80">OK</span>';</script>
</body></html>`;
}

export function getMeetingCallHtml(
  roomName: string,
  token: string,
  serverUrl: string,
  mode: 'audio' | 'video',
  title?: string,
  isHarmony?: boolean,
  strings?: Partial<MeetingCallHtmlStrings>,
  otherName?: string,
  /** 安全区顶部距离，避免刘海遮挡顶部栏 */
  safeAreaTop?: number
): string {
  const s = { ...DEFAULT_STRINGS_ZH, ...strings };
  const rn = esc(roomName);
  const tk = esc(token);
  const url = esc(serverUrl);
  const md = esc(mode);
  const tt = esc(title ?? '');
  const displayName = esc((otherName || title) ?? '');
  const showMinimize = isHarmony ? 'flex' : 'none';
  const conn = esc(s.connecting);
  const micT = esc(s.mic);
  const spkT = esc(s.speaker);
  const camT = esc(s.camera);
  const minT = esc(s.minimize);
  const hangT = esc(s.hangup);
  const sdkFail = esc(s.sdkLoadFailed);
  const selfL = esc(s.self);
  const waitCam = esc(s.waitingCamera);
  const discReconn = esc(s.disconnectReconnecting);
  const reconn = esc(s.reconnecting);
  const conned = esc(s.connected);
  const connFail = esc(s.connectFailed);
  const muteL = esc(s.mute);
  const unmuteL = esc(s.unmute);
  const spkOnL = esc(s.speakerOn);
  const spkOffL = esc(s.speakerOff);
  const camOnL = esc(s.cameraOn);
  const camOffL = esc(s.cameraOff);
  const flipL = esc(s.flipCamera);
  const endL = esc(s.endCall);
  const screenShareL = esc(s.screenShare);
  const stopShareL = esc(s.stopShare);
  const moreL = esc(s.more);
  const participantsL = esc(s.participants);
  const pCountFmt = esc(s.participantCount.replace(/\{\{\s*n\s*\}\}/g, '%d'));
  const safeTop = Math.max(56, safeAreaTop ?? 56);
  const topBarPaddingTop = safeTop + 16;
  const iconMic = esc(svgIcon('mic'));
  const iconMicOff = esc(svgIcon('mic-off'));
  const iconVolHigh = esc(svgIcon('volume-high'));
  const iconVolLow = esc(svgIcon('volume-low'));
  const iconVideocam = esc(svgIcon('videocam'));
  const iconVideocamOff = esc(svgIcon('videocam-off'));
  const iconDesktop = esc(svgIcon('desktop'));
  const iconStopCircle = esc(svgIcon('stop-circle'));
  return `<!DOCTYPE html>
<html><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'unsafe-inline' https://unpkg.com; style-src 'unsafe-inline'; connect-src *; media-src *;">
<style>
*{margin:0;padding:0;box-sizing:border-box}
*:focus,*:active,button:focus,button:active,button:focus-visible{outline:none;border:none;-webkit-tap-highlight-color:transparent}
html,body{width:100%;height:100%;background:#111;color:#fff;font-family:system-ui,-apple-system,sans-serif;overflow:hidden;-webkit-tap-highlight-color:transparent}
#root{position:fixed;top:0;left:0;right:0;bottom:0;width:100%;height:100%;display:flex;flex-direction:column;overflow:hidden;padding-top:${topBarPaddingTop}px;padding-left:max(16px,env(safe-area-inset-left,0));padding-right:max(16px,env(safe-area-inset-right,0));box-sizing:border-box}
.top-bar{flex-shrink:0;align-items:center;padding:10px 16px;background:rgba(0,0,0,0.35);display:flex;flex-direction:column;gap:2px;max-width:100%;overflow:hidden}
.top-bar-row{display:flex;flex-direction:row;align-items:center;justify-content:center;gap:6px;max-width:100%;flex-wrap:nowrap}
.top-bar-time{font-size:15px;font-weight:600;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:120px}
.top-bar-duration{font-size:15px;font-weight:600;color:rgba(255,255,255,0.9);margin-left:6px;font-variant-numeric:tabular-nums}
.top-bar-sub{font-size:12px;color:rgba(255,255,255,0.7);margin-left:6px}
.quality-dot{width:8px;height:8px;border-radius:4px;background:#4ade80}
#minimize-btn{background:none;border:none;color:#fff;cursor:pointer;padding:4px;display:${showMinimize};align-items:center;justify-content:center;outline:none;-webkit-tap-highlight-color:transparent}
#minimize-btn:focus,#minimize-btn:active,#minimize-btn:focus-visible{outline:none;border:none}
#minimize-btn svg{width:22px;height:22px}
.participants-btn{background:none;border:none;color:#fff;cursor:pointer;padding:4px;display:flex;align-items:center;justify-content:center;outline:none;-webkit-tap-highlight-color:transparent}
.participants-btn:focus,.participants-btn:active,.participants-btn:focus-visible{outline:none;border:none}
.participants-btn svg{width:20px;height:20px}
.content{flex:1;min-width:0;min-height:0;display:flex;flex-direction:column;justify-content:center;align-items:center;position:relative;overflow:hidden;max-width:100%;margin-top:4px}
.audio-center{flex:1;display:flex;flex-direction:column;justify-content:center;align-items:center}
.ring-wrap{width:120px;height:120px;display:flex;justify-content:center;align-items:center;margin-bottom:20px;position:relative}
.avatar-lg{width:100px;height:100px;border-radius:50px;display:flex;justify-content:center;align-items:center;font-size:44px;font-weight:700;color:#fff}
.callee-name{font-size:24px;font-weight:600;color:#fff;margin-bottom:6px}
.duration{font-size:15px;color:rgba(255,255,255,0.6);margin-top:4px;font-variant-numeric:tabular-nums}
.sub-status{font-size:14px;color:rgba(255,255,255,0.5);margin-top:8px}
#videos{flex:1;min-width:0;max-width:100%;display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:8px;padding:12px 8px;overflow:auto;align-content:start;box-sizing:border-box}
.video-wrap{position:relative;background:#222;border-radius:12px;overflow:hidden;aspect-ratio:4/3;border:2px solid rgba(255,255,255,0.15);min-width:0;max-width:100%}
.video-wrap video{width:100%;height:100%;object-fit:cover}
.video-wrap .label{position:absolute;bottom:0;left:0;right:0;padding:6px 8px;background:linear-gradient(transparent,rgba(0,0,0,0.8));font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.video-wrap.placeholder{display:flex;flex-direction:column;align-items:center;justify-content:center}
.video-wrap .avatar-placeholder{width:48px;height:48px;border-radius:24px;display:flex;align-items:center;justify-content:center;font-size:20px;font-weight:600;color:#fff;flex-shrink:0}
.video-wrap.screen-share{grid-column:1/-1;aspect-ratio:16/9;border-color:rgba(74,222,128,0.5)}
.video-wrap.screen-share video{object-fit:contain;background:#000}
#status{text-align:center;padding:12px;font-size:14px;color:rgba(255,255,255,0.7)}
.control-bar{flex-shrink:0;padding-top:16px;align-items:center;display:flex;flex-direction:column;padding-bottom:max(20px,env(safe-area-inset-bottom,0px));max-width:100%}
.control-row{display:flex;flex-direction:row;justify-content:center;flex-wrap:wrap;gap:28px;margin-bottom:28px;max-width:100%}
.ctrl-btn{display:flex;flex-direction:column;align-items:center;width:64px;cursor:pointer;background:none;border:none;padding:0;outline:none;-webkit-tap-highlight-color:transparent}
.ctrl-btn:focus,.ctrl-btn:active,.ctrl-btn:focus-visible{outline:none;border:none}
.ctrl-circle{width:52px;height:52px;border-radius:26px;background:rgba(255,255,255,0.15);display:flex;align-items:center;justify-content:center;color:#fff}
.ctrl-circle.active{background:#fff;color:#333}
.ctrl-circle.danger{background:#e74c3c;color:#fff}
.ctrl-label{font-size:11px;color:rgba(255,255,255,0.8);margin-top:6px;text-align:center;white-space:nowrap}
.ctrl-label.active{color:#fff}
.hangup-row{display:flex;flex-direction:column;align-items:center}
.hangup-btn{width:64px;height:64px;border-radius:32px;background:#e74c3c;display:flex;align-items:center;justify-content:center;color:#fff;cursor:pointer;border:none;transform:rotate(135deg);outline:none;-webkit-tap-highlight-color:transparent}
.hangup-btn:focus,.hangup-btn:active,.hangup-btn:focus-visible{outline:none;border:none}
.hangup-btn:active{opacity:0.9}
.hangup-label{font-size:11px;color:rgba(255,255,255,0.8);margin-top:6px;white-space:nowrap}
.remote-area{flex:1;position:relative;background:#111}
.remote-area video{width:100%;height:100%;object-fit:cover}
.pip{position:absolute;right:16px;width:110px;height:155px;border-radius:12px;overflow:hidden;background:#222;border:2px solid rgba(255,255,255,0.15)}
.pip video{width:100%;height:100%;object-fit:cover}
</style>
</head><body>
<div id="root">
  <div class="top-bar" id="top-bar">
    <div class="top-bar-row">
      <button id="minimize-btn" class="minimize-btn" title="${minT}" aria-label="${minT}" role="button">${svgIcon('chevron-down', 22)}</button>
      <span class="quality-dot" id="quality-dot"></span>
      <span class="top-bar-time" id="top-time">${conn}</span>
      <span class="top-bar-duration" id="top-duration" style="display:none"></span>
      <span class="top-bar-sub" id="top-sub" style="display:none"></span>
      <button id="participants-btn" class="participants-btn" title="${participantsL}" aria-label="${participantsL}" role="button" style="display:none">${svgIcon('people', 20)}</button>
    </div>
  </div>
  <div class="content" id="content">
    <div class="audio-center" id="audio-center" style="display:${md === 'video' ? 'none' : 'flex'}">
      <div class="ring-wrap"><div class="avatar-lg" id="avatar-lg"></div></div>
      <span class="callee-name" id="callee-name">${displayName}</span>
      <span class="sub-status" id="sub-status">${conn}</span>
    </div>
    <div id="videos" style="display:${md === 'video' ? 'grid' : 'none'};flex:1;min-height:0;width:100%"></div>
  </div>
  <div class="control-bar" role="toolbar" aria-label="Call controls">
    <div class="control-row">
      <button class="ctrl-btn" id="mic" title="${micT}" aria-label="${muteL}" role="button"><div class="ctrl-circle" id="mic-circle"><span class="icon-wrap">${svgIcon('mic')}</span></div><span class="ctrl-label" id="mic-label">${muteL}</span></button>
      <button class="ctrl-btn" id="speaker" title="${spkT}" aria-label="${spkOnL}" role="button"><div class="ctrl-circle" id="speaker-circle"><span class="icon-wrap">${svgIcon('volume-high')}</span></div><span class="ctrl-label" id="speaker-label">${spkOnL}</span></button>
      <button class="ctrl-btn" id="cam" title="${camT}" aria-label="${camOffL}" role="button" style="display:${md === 'video' ? 'flex' : 'none'}"><div class="ctrl-circle" id="cam-circle"><span class="icon-wrap">${svgIcon('videocam')}</span></div><span class="ctrl-label" id="cam-label">${camOffL}</span></button>
      <button class="ctrl-btn" id="screenshare" title="${screenShareL}" aria-label="${screenShareL}" role="button" style="display:none"><div class="ctrl-circle" id="screenshare-circle"><span class="icon-wrap">${svgIcon('desktop')}</span></div><span class="ctrl-label" id="screenshare-label">${screenShareL}</span></button>
      <button class="ctrl-btn" id="flip" title="${flipL}" aria-label="${flipL}" role="button" style="display:${md === 'video' ? 'flex' : 'none'}"><div class="ctrl-circle"><span class="icon-wrap">${svgIcon('camera-reverse')}</span></div><span class="ctrl-label">${flipL}</span></button>
      <button class="ctrl-btn" id="more" title="${moreL}" aria-label="${moreL}" role="button"><div class="ctrl-circle"><span class="icon-wrap">${svgIcon('ellipsis-horizontal')}</span></div><span class="ctrl-label">${moreL}</span></button>
    </div>
    <div class="hangup-row"><button class="hangup-btn" id="hangup" title="${hangT}" aria-label="${endL}" role="button"><span class="icon-wrap">${svgIcon('call', 30)}</span></button><span class="hangup-label">${endL}</span></div>
  </div>
</div>
<script src="https://unpkg.com/livekit-client@2.17.2/dist/livekit-client.umd.js"></script>
<script>
(function(){
  var roomName='${rn}';
  var token='${tk}';
  var wsUrl='${url}';
  var mode='${md}';
  var title='${tt}';
  if(wsUrl.indexOf('ws')!==0){
    if(wsUrl.indexOf('https')===0)wsUrl='wss'+wsUrl.slice(5);
    else if(wsUrl.indexOf('http')===0)wsUrl='ws'+wsUrl.slice(4);
  }
  var LK=window.LivekitClient||window.livekitClient;
  if(!LK||!LK.Room){
    var el=document.getElementById('top-time');if(el)el.textContent='${sdkFail}';
    return;
  }
  var room=new LK.Room({adaptiveStream:true});
  if(typeof window!=='undefined'){window.room=room;}
  var MAX_VIDEO_RENDERS=6;
  var ScreenShareSource=(LK.Track&&LK.Track.Source&&LK.Track.Source.ScreenShare)||'screen_share';
  var screenSharing=false;
  var canScreenShare=!!(typeof navigator!=='undefined'&&navigator.mediaDevices&&navigator.mediaDevices.getDisplayMedia);
  var trackMap={};
  var syncTracksTimer=null;
  var topTime=document.getElementById('top-time');
  var topDuration=document.getElementById('top-duration');
  var subStatus=document.getElementById('sub-status');
  var topSub=document.getElementById('top-sub');
  var videosEl=document.getElementById('videos');
  var micEl=document.getElementById('mic');
  var micCircle=document.getElementById('mic-circle');
  var micLabel=document.getElementById('mic-label');
  var speakerEl=document.getElementById('speaker');
  var speakerCircle=document.getElementById('speaker-circle');
  var speakerLabel=document.getElementById('speaker-label');
  var camEl=document.getElementById('cam');
  var camCircle=document.getElementById('cam-circle');
  var camLabel=document.getElementById('cam-label');
  var hangupEl=document.getElementById('hangup');
  var screenShareEl=document.getElementById('screenshare');
  var screenShareCircle=document.getElementById('screenshare-circle');
  var screenShareLabel=document.getElementById('screenshare-label');
  var participantsBtn=document.getElementById('participants-btn');
  var moreBtn=document.getElementById('more');
  var muted=false;
  var camOn=mode==='video';
  var speakerOn=true;
  var startTime=null;
  var durationTimer=null;
  var iconMic='${iconMic}';
  var iconMicOff='${iconMicOff}';
  var iconVolHigh='${iconVolHigh}';
  var iconVolLow='${iconVolLow}';
  var iconVideocam='${iconVideocam}';
  var iconVideocamOff='${iconVideocamOff}';
  var iconDesktop='${iconDesktop}';
  var iconStopCircle='${iconStopCircle}';
  var screenShareL='${screenShareL}';
  var stopShareL='${stopShareL}';
  var displayName='${displayName}';
  var muteL='${muteL}';
  var unmuteL='${unmuteL}';
  var spkOnL='${spkOnL}';
  var spkOffL='${spkOffL}';
  var spkOnL='${spkOnL}';
  var spkOffL='${spkOffL}';
  var camOnL='${camOnL}';
  var camOffL='${camOffL}';
  function setStatus(t){
    if(topTime)topTime.textContent=t;
    if(subStatus)subStatus.textContent=t;
  }
  function fmtDur(s){
    var m=Math.floor(s/60);var sec=s%60;
    if(m>=60){var h=Math.floor(m/60);m=m%60;return h+':'+(m<10?'0':'')+m+':'+(sec<10?'0':'')+sec;}
    return m+':'+(sec<10?'0':'')+sec;
  }
  function updateDuration(){
    if(!startTime)return;
    var sec=Math.floor((Date.now()-startTime)/1000);
    var text=fmtDur(sec);
    if(topDuration){topDuration.textContent=text;topDuration.style.display='';}
    if(subStatus)subStatus.style.display='none';
  }
  function hashColor(s){
    var h=0;for(var i=0;i<(s||'').length;i++)h=((h<<5)-h)+s.charCodeAt(i)|0;
    var colors=['#4ade80','#22c55e','#f59e0b','#ef4444','#8b5cf6','#ec4899','#06b6d4'];
    return colors[Math.abs(h)%colors.length];
  }
  function post(msg){
    try{
      if(msg&&msg.type==='call-ended'&&window.HarmonyMeetingBridge&&typeof window.HarmonyMeetingBridge.onCallEnded==='function'){
        window.HarmonyMeetingBridge.onCallEnded();
      }
      if(window.ReactNativeWebView&&window.ReactNativeWebView.postMessage){
        window.ReactNativeWebView.postMessage(JSON.stringify(msg));
      }
    }catch(e){}
  }
  function createVideoWrap(participant,track,isLocal,isScreenShare){
    var vid=document.createElement('video');
    vid.autoplay=true;
    vid.muted=isLocal;
    vid.playsInline=true;
    if(isScreenShare)vid.style.objectFit='contain';
    try{
      if(track.attach){track.attach(vid);}
      else if(track.mediaStreamTrack){vid.srcObject=new MediaStream([track.mediaStreamTrack]);}
    }catch(e){}
    var wrap=document.createElement('div');
    wrap.className='video-wrap'+(isScreenShare?' screen-share':'');
    wrap.setAttribute('data-track-sid',track.sid);
    wrap.appendChild(vid);
    var label=document.createElement('div');
    label.className='label';
    label.textContent=participant.identity||(isLocal?'${selfL}':'');
    wrap.appendChild(label);
    if(track.on&&LK.TrackEvent){
      track.on(LK.TrackEvent.Muted,function(){vid.style.opacity='0.5';});
      track.on(LK.TrackEvent.Unmuted,function(){vid.style.opacity='1';});
    }
    return wrap;
  }
  function createPlaceholderWrap(participant,isLocal,icon){
    var name=participant.identity||(isLocal?'${selfL}':'');
    var wrap=document.createElement('div');
    wrap.className='video-wrap placeholder';
    wrap.setAttribute('data-participant-sid',participant.sid);
    var inner=document.createElement('div');
    inner.style.cssText='display:flex;align-items:center;justify-content:center;height:100%;font-size:14px';
    if(icon){inner.innerHTML=icon;}
    else{
      var avatar=document.createElement('div');
      avatar.className='avatar-placeholder';
      avatar.style.backgroundColor=hashColor(name);
      avatar.textContent=(name.charAt(0)||'').toUpperCase();
      inner.appendChild(avatar);
    }
    wrap.appendChild(inner);
    var label=document.createElement('div');
    label.className='label';
    label.textContent=name;
    wrap.appendChild(label);
    return wrap;
  }
  function selectVideoTracksToRender(){
    var out=[];
    var localPart=room.localParticipant;
    if(!localPart)return out;
    // 1. ScreenShare tracks first (always shown, highest priority)
    room.remoteParticipants.forEach(function(rp){
      rp.videoTrackPublications.forEach(function(pub){
        if(pub.source===ScreenShareSource&&pub.track&&pub.track.mediaStreamTrack){
          out.push({p:rp,pub:pub,track:pub.track,isLocal:false,isScreenShare:true});
        }
      });
    });
    localPart.videoTrackPublications.forEach(function(pub){
      if(pub.source===ScreenShareSource&&pub.track&&pub.track.mediaStreamTrack){
        out.push({p:localPart,pub:pub,track:pub.track,isLocal:true,isScreenShare:true});
      }
    });
    // 2. Camera tracks (original logic)
    if(mode==='video'){
      localPart.videoTrackPublications.forEach(function(pub){
        if(pub.source!==ScreenShareSource&&pub.track&&pub.track.mediaStreamTrack){out.push({p:localPart,pub:pub,track:pub.track,isLocal:true,isScreenShare:false});}
      });
      var hasLocalCam=out.some(function(i){return i.isLocal&&!i.isScreenShare;});
      if(!hasLocalCam&&camOn){
        out.push({p:localPart,pub:null,track:null,isLocal:true,placeholder:true,isScreenShare:false});
      }
    }
    var remotes=[];
    room.remoteParticipants.forEach(function(rp){
      rp.videoTrackPublications.forEach(function(pub){
        if(pub.source===ScreenShareSource)return;
        if(pub.track&&pub.track.mediaStreamTrack){remotes.push({p:rp,pub:pub,track:pub.track,isLocal:false,isScreenShare:false});}
        else if(pub.trackSid){remotes.push({p:rp,pub:pub,track:null,isLocal:false,isScreenShare:false});}
      });
    });
    remotes.sort(function(a,b){
      var sa=a.p.isSpeaking?1:0;
      var sb=b.p.isSpeaking?1:0;
      if(sb!==sa)return sb-sa;
      return 0;
    });
    var screenCount=out.filter(function(i){return i.isScreenShare;}).length;
    var need=MAX_VIDEO_RENDERS-out.length+screenCount;
    for(var i=0;i<need&&i<remotes.length;i++){out.push(remotes[i]);}
    return out;
  }
  function selectPlaceholders(){
    var videoSids=new Set();
    selectVideoTracksToRender().forEach(function(item){
      if(item.track)videoSids.add(item.track.sid);
      else if(item.pub&&item.pub.trackSid)videoSids.add(item.pub.trackSid);
    });
    var out=[];
    var maxPlaceholders=18;
    room.remoteParticipants.forEach(function(rp){
      if(out.length>=maxPlaceholders)return;
      var hasVideo=false;
      rp.videoTrackPublications.forEach(function(pub){
        if(pub.track&&pub.track.mediaStreamTrack)hasVideo=true;
      });
      var inTop6=false;
      rp.videoTrackPublications.forEach(function(pub){
        if(pub.trackSid&&videoSids.has(pub.trackSid))inTop6=true;
      });
      if(inTop6)return;
      var hasAudio=false;
      rp.audioTrackPublications.forEach(function(pub){
        if(pub.track&&pub.track.mediaStreamTrack)hasAudio=true;
      });
      if(hasAudio||hasVideo){out.push({p:rp,audioOnly:!hasVideo});}
    });
    return out;
  }
  function syncTracks(){
    if(syncTracksTimer){clearTimeout(syncTracksTimer);syncTracksTimer=null;}
    syncTracksTimer=setTimeout(function(){
      syncTracksTimer=null;
      var toRender=selectVideoTracksToRender();
      var placeholders=selectPlaceholders();
      var wanted=new Set();
      toRender.forEach(function(item){
        if(item.track)wanted.add('v:'+item.track.sid);
        else if(item.placeholder)wanted.add('p:local');
      });
      placeholders.forEach(function(item){wanted.add('p:'+item.p.sid);});
      var toRemove=[];
      for(var k in trackMap){
        if(!wanted.has(k)){toRemove.push(k);}
      }
      toRemove.forEach(function(k){
        var entry=trackMap[k];
        if(entry&&entry.wrap&&entry.wrap.parentNode){
          if(entry.track&&entry.track.detach){try{entry.track.detach(entry.wrap.querySelector('video'));}catch(e){}}
          entry.wrap.parentNode.removeChild(entry.wrap);
        }
        delete trackMap[k];
      });
      toRender.forEach(function(item){
        var key=item.track?'v:'+item.track.sid:'p:local';
        if(trackMap[key])return;
        var wrap;
        if(item.placeholder){
          wrap=createPlaceholderWrap(item.p,true,'<div style="display:flex;align-items:center;justify-content:center;height:100%;font-size:14px;color:#8b949e">${waitCam}</div>');
        }else if(item.track){
          wrap=createVideoWrap(item.p,item.track,item.isLocal,item.isScreenShare);
        }
        if(wrap){videosEl.appendChild(wrap);trackMap[key]={wrap:wrap,track:item.track};}
      });
      placeholders.forEach(function(item){
        var key='p:'+item.p.sid;
        if(trackMap[key])return;
        var icon=item.audioOnly?'<span style="font-size:24px">🎤</span>':null;
        var wrap=createPlaceholderWrap(item.p,false,icon);
        videosEl.appendChild(wrap);
        trackMap[key]={wrap:wrap,track:null};
      });
    },50);
  }
  function updateVideoSubscriptions(){
    var toShow=selectVideoTracksToRender();
    var videoSidsToSub=new Set();
    toShow.forEach(function(item){
      if(item.track)videoSidsToSub.add(item.track.sid);
      else if(item.pub&&item.pub.trackSid)videoSidsToSub.add(item.pub.trackSid);
    });
    room.remoteParticipants.forEach(function(rp){
      rp.videoTrackPublications.forEach(function(pub){
        try{
          if(pub.setSubscribed&&pub.trackSid){
            var isScreen=pub.source===ScreenShareSource;
            pub.setSubscribed(isScreen||videoSidsToSub.has(pub.trackSid));
          }
        }catch(e){}
      });
    });
  }
  function scheduleSync(){
    syncTracks();
    updateVideoSubscriptions();
  }
  function onTrackPublished(publication,participant){
    try{
      if(!publication||!participant)return;
      var isRemote=participant!==room.localParticipant;
      if(!isRemote)return;
      var isVideo=publication.kind==='video'||(publication.track&&publication.track.kind==='video');
      var isScreen=publication.source===ScreenShareSource;
      if(isVideo){
        if(isScreen&&publication.setSubscribed)publication.setSubscribed(true);
        scheduleSync();
      }else{
        if(publication.setSubscribed)publication.setSubscribed(true);
        scheduleSync();
      }
    }catch(e){}
  }
  if(LK.RoomEvent){
    room.on(LK.RoomEvent.TrackPublished,onTrackPublished);
    room.on(LK.RoomEvent.TrackSubscribed,scheduleSync);
    room.on(LK.RoomEvent.TrackUnsubscribed,scheduleSync);
    room.on(LK.RoomEvent.LocalTrackPublished,scheduleSync);
    room.on(LK.RoomEvent.LocalTrackUnpublished,scheduleSync);
    room.on(LK.RoomEvent.ParticipantConnected,scheduleSync);
    room.on(LK.RoomEvent.ParticipantDisconnected,scheduleSync);
    try{if(LK.RoomEvent.ActiveSpeakersChanged)room.on(LK.RoomEvent.ActiveSpeakersChanged,scheduleSync);}catch(e){}
  }
  var pageHidden=false;
  if(typeof document!=='undefined'&&document.visibilityState!==undefined){
    pageHidden=document.hidden;
    document.addEventListener('visibilitychange',function(){
      pageHidden=document.hidden;
      if(!document.hidden&&startTime){
        updateDuration();
        if(durationTimer)clearInterval(durationTimer);
        durationTimer=setInterval(updateDuration,1000);
      }
    });
  }
  var userHangup=false;
  var reconnecting=false;
  var tokenRefreshTimer=null;
  var TOKEN_REFRESH_INTERVAL=45*60*1000;
  window.__meetingUpdateToken=function(newToken){
    try{
      if(room&&room.engine&&room.engine.client&&typeof room.engine.client.sendUpdateToken==='function'){
        room.engine.client.sendUpdateToken(newToken);
      }
    }catch(e){}
  };
  window.__meetingReconnect=function(newToken,newServerUrl){
    if(reconnecting)return;
    reconnecting=true;
    var u=newServerUrl||wsUrl;
    try{
      room.connect(u,newToken,{autoSubscribe:false}).then(function(){
        reconnecting=false;
        setStatus('${conned}');
        if(durationTimer)clearInterval(durationTimer);
        durationTimer=setInterval(updateDuration,1000);
        room.localParticipant.setMicrophoneEnabled(!muted);
        if(mode==='video')room.localParticipant.setCameraEnabled(camOn);
        room.remoteParticipants.forEach(function(rp){
          rp.trackPublications.forEach(function(pub){
            try{
              var isVideo=pub.kind==='video';
              var isScreen=pub.source===ScreenShareSource;
              if(!isVideo||isScreen){if(pub.setSubscribed)pub.setSubscribed(true);}
            }catch(e){}
          });
        });
        scheduleSync();
      }).catch(function(){
        reconnecting=false;
        post({type:'call-ended',reason:'disconnected'});
      });
    }catch(e){reconnecting=false;post({type:'call-ended',reason:'disconnected'});}
  };
  if(LK.RoomEvent){
    room.on(LK.RoomEvent.Disconnected,function(reason){
      var clientInitiated=1;
      if(LK.DisconnectReason&&typeof LK.DisconnectReason.CLIENT_INITIATED==='number')clientInitiated=LK.DisconnectReason.CLIENT_INITIATED;
      var r=typeof reason==='object'&&reason!==null&&'reason' in reason?reason.reason:reason;
      if(r===clientInitiated||userHangup){
        if(!pageHidden)post({type:'call-ended',reason:'disconnected'});
      }else{
        setStatus('${discReconn}');
        post({type:'token-refresh-request',reason:'disconnected'});
      }
    });
    room.on(LK.RoomEvent.Reconnecting,function(){setStatus('${reconn}');});
    room.on(LK.RoomEvent.Reconnected,function(){setStatus('${conned}');});
  }
  room.connect(wsUrl,token,{autoSubscribe:false}).then(function(){
    setStatus('${conned}');
    startTime=Date.now();
    if(durationTimer)clearInterval(durationTimer);
    durationTimer=setInterval(updateDuration,1000);
    try{
      window.__meetingRefreshDuration=function(){updateDuration();if(durationTimer)clearInterval(durationTimer);durationTimer=setInterval(updateDuration,1000);};
      window.__meetingSyncDuration=function(elapsedSec){startTime=Date.now()-elapsedSec*1000;updateDuration();if(durationTimer)clearInterval(durationTimer);durationTimer=setInterval(updateDuration,1000);};
      if(window.HarmonyMeetingBridge&&typeof window.HarmonyMeetingBridge.onCallConnected==='function')window.HarmonyMeetingBridge.onCallConnected(startTime);
      post({type:'call-connected',startTime:startTime});
    }catch(e){}
    if(mode==='video'){
      room.localParticipant.setCameraEnabled(camOn);
    }
    room.localParticipant.setMicrophoneEnabled(!muted);
    room.remoteParticipants.forEach(function(rp){
      rp.trackPublications.forEach(function(pub){
        try{
          var isVideo=pub.kind==='video';
          var isScreen=pub.source===ScreenShareSource;
          if(!isVideo||isScreen){if(pub.setSubscribed)pub.setSubscribed(true);}
        }catch(e){}
      });
    });
    if(canScreenShare&&screenShareEl)screenShareEl.style.display='flex';
    scheduleSync();
    var heartbeatInterval=75000;
    var heartbeatTimer=setInterval(function(){
      try{
        if(room.state==='disconnected'){clearInterval(heartbeatTimer);return;}
        if(room.engine&&typeof room.engine.sendPing==='function'){room.engine.sendPing();}
        post({type:'heartbeat',ts:Date.now()});
      }catch(e){}
    },heartbeatInterval);
    tokenRefreshTimer=setInterval(function(){
      try{post({type:'token-refresh-request',reason:'scheduled'});}catch(e){}
    },TOKEN_REFRESH_INTERVAL);
    room.on(LK.RoomEvent.Disconnected,function(){clearInterval(heartbeatTimer);if(durationTimer)clearInterval(durationTimer);if(tokenRefreshTimer)clearInterval(tokenRefreshTimer);});
  }).catch(function(err){
    setStatus('${connFail}: '+(err&&err.message?err.message:''));
    post({type:'call-ended',reason:'connect_failed',error:err&&err.message?err.message:''});
  });
  var avatarEl=document.getElementById('avatar-lg');
  if(avatarEl&&displayName){
    avatarEl.style.backgroundColor=hashColor(displayName);
    avatarEl.textContent=(displayName.charAt(0)||'').toUpperCase();
  }
  micEl.onclick=function(){
    muted=!muted;
    room.localParticipant.setMicrophoneEnabled(!muted);
    micCircle.classList.toggle('active',muted);
    micCircle.querySelector('.icon-wrap').innerHTML=muted?iconMicOff:iconMic;
    if(micLabel)micLabel.textContent=muted?unmuteL:muteL;
    micLabel.classList.toggle('active',muted);
  };
  micCircle.classList.toggle('active',muted);
  if(micLabel)micLabel.classList.toggle('active',muted);
  speakerEl.onclick=function(){
    speakerOn=!speakerOn;
    var videos=document.querySelectorAll('#videos video');
    videos.forEach(function(v){v.muted=!speakerOn;});
    speakerCircle.classList.toggle('active',!speakerOn);
    speakerCircle.querySelector('.icon-wrap').innerHTML=speakerOn?iconVolHigh:iconVolLow;
    if(speakerLabel)speakerLabel.textContent=speakerOn?spkOnL:spkOffL;
    speakerLabel.classList.toggle('active',!speakerOn);
  };
  speakerCircle.classList.toggle('active',!speakerOn);
  if(speakerLabel)speakerLabel.classList.toggle('active',!speakerOn);
  camEl.onclick=function(){
    camOn=!camOn;
    room.localParticipant.setCameraEnabled(camOn);
    camCircle.classList.toggle('active',!camOn);
    camCircle.querySelector('.icon-wrap').innerHTML=camOn?iconVideocam:iconVideocamOff;
    if(camLabel)camLabel.textContent=camOn?camOffL:camOnL;
    camLabel.classList.toggle('active',!camOn);
    scheduleSync();
  };
  camCircle.classList.toggle('active',!camOn);
  if(camLabel)camLabel.classList.toggle('active',!camOn);
  var flipEl=document.getElementById('flip');
  if(flipEl&&mode==='video'){
    flipEl.onclick=function(){
      try{
        var pub=room.localParticipant.getTrackPublication(LK.TrackSource&&LK.TrackSource.Camera?LK.TrackSource.Camera:'camera');
        if(pub&&pub.track&&typeof pub.track.switchCamera==='function'){pub.track.switchCamera();}
      }catch(e){}
    };
  }
  function updateScreenShareUI(active){
    screenSharing=active;
    if(screenShareCircle)screenShareCircle.classList.toggle('active',active);
    if(screenShareCircle){
      var iw=screenShareCircle.querySelector('.icon-wrap');
      if(iw)iw.innerHTML=active?iconStopCircle:iconDesktop;
    }
    if(screenShareLabel){
      screenShareLabel.textContent=active?stopShareL:screenShareL;
      screenShareLabel.classList.toggle('active',active);
    }
  }
  if(screenShareEl){
    screenShareEl.onclick=function(){
      if(!canScreenShare)return;
      room.localParticipant.setScreenShareEnabled(!screenSharing).then(function(){
        /* state sync handled by LocalTrackPublished/Unpublished */
      }).catch(function(e){
        var msg=e&&e.message?e.message:'';
        if(msg.indexOf('cancel')>=0||msg.indexOf('denied')>=0||msg.indexOf('abort')>=0)return;
      });
    };
  }
  if(LK.RoomEvent){
    room.on(LK.RoomEvent.LocalTrackPublished,function(publication){
      if(publication&&publication.source===ScreenShareSource){
        updateScreenShareUI(true);
        scheduleSync();
      }
    });
    room.on(LK.RoomEvent.LocalTrackUnpublished,function(publication){
      if(publication&&publication.source===ScreenShareSource){
        updateScreenShareUI(false);
        scheduleSync();
      }
    });
  }
  hangupEl.onclick=function(){
    userHangup=true;
    room.disconnect(true);
    post({type:'call-ended',reason:'hangup'});
  };
  var minimizeBtn=document.getElementById('minimize-btn');
  function doMinimize(){
    if(window.HarmonyMeetingBridge&&typeof window.HarmonyMeetingBridge.onMinimize==='function'){
      window.HarmonyMeetingBridge.onMinimize();
    }else if(window.ReactNativeWebView&&typeof window.ReactNativeWebView.postMessage==='function'){
      post({type:'request-minimize'});
    }
  }
  if(minimizeBtn){minimizeBtn.onclick=doMinimize;}
  if(moreBtn){moreBtn.onclick=function(){post({type:'open-more-menu'});};}
  if(participantsBtn){participantsBtn.onclick=function(){post({type:'open-participants'});};}
  var pCountFmt='${pCountFmt}';
  function updateParticipantCount(){
    var n=room?room.numParticipants+1:0;
    if(topSub&&n>1){topSub.textContent=pCountFmt.replace('%d',n);topSub.style.display='';}
    if(participantsBtn){participantsBtn.style.display=n>1?'flex':'none';}
  }
  if(LK.RoomEvent){
    room.on(LK.RoomEvent.ParticipantConnected,updateParticipantCount);
    room.on(LK.RoomEvent.ParticipantDisconnected,updateParticipantCount);
  }
})();
</script>
</body></html>`;
}
