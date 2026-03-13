/**
 * 会议/通话 H5 内联 HTML 模板
 * 供鸿蒙 WebView 加载，使用 LiveKit Web SDK 实现音视频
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
};

function esc(s: string): string {
  return String(s)
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/</g, '\\x3c')
    .replace(/>/g, '\\x3e')
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n');
}

export function getMeetingCallHtml(
  roomName: string,
  token: string,
  serverUrl: string,
  mode: 'audio' | 'video',
  title?: string,
  isHarmony?: boolean,
  strings?: Partial<MeetingCallHtmlStrings>
): string {
  const s = { ...DEFAULT_STRINGS_ZH, ...strings };
  const rn = esc(roomName);
  const tk = esc(token);
  const url = esc(serverUrl);
  const md = esc(mode);
  const tt = esc(title ?? '');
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
  return `<!DOCTYPE html>
<html><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<style>
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:100%;height:100%;background:#0d1117;color:#fff;font-family:system-ui,-apple-system,sans-serif;overflow:hidden}
#root{position:fixed;top:0;left:0;right:0;bottom:0;display:flex;flex-direction:column}
#videos{flex:1;display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:8px;padding:12px;overflow:auto;align-content:start}
.video-wrap{position:relative;background:#161b22;border-radius:12px;overflow:hidden;aspect-ratio:4/3}
.video-wrap video{width:100%;height:100%;object-fit:cover}
.video-wrap .label{position:absolute;bottom:0;left:0;right:0;padding:6px 8px;background:linear-gradient(transparent,rgba(0,0,0,0.8));font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#status{text-align:center;padding:12px;font-size:14px;color:#8b949e}
#controls{display:flex;justify-content:center;gap:16px;padding:20px;background:rgba(0,0,0,0.4)}
.ctrl{width:56px;height:56px;border-radius:28px;border:none;background:rgba(255,255,255,0.15);color:#fff;cursor:pointer;display:flex;align-items:center;justify-content:center;font-size:24px}
.ctrl:active{opacity:0.8}
.ctrl.on{background:#fff;color:#333}
.ctrl.danger{background:#e74c3c}
#hangup{width:64px;height:64px;border-radius:32px;background:#e74c3c;color:#fff;border:none;cursor:pointer;display:flex;align-items:center;justify-content:center;font-size:28px;transform:rotate(135deg)}
#hangup:active{opacity:0.9}
</style>
</head><body>
<div id="root">
  <div id="status">${conn}</div>
  <div id="videos"></div>
  <div id="controls">
    <button class="ctrl" id="mic" title="${micT}">🎤</button>
    <button class="ctrl" id="speaker" title="${spkT}">🔊</button>
    <button class="ctrl" id="cam" title="${camT}" style="display:${md==='video'?'flex':'none'}">📷</button>
    <button class="ctrl" id="minimize" title="${minT}" style="display:${showMinimize}">⬇</button>
    <button class="ctrl danger" id="hangup" title="${hangT}">📞</button>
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
    document.getElementById('status').textContent='${sdkFail}';
    return;
  }
  var room=new LK.Room({adaptiveStream:true});
  var statusEl=document.getElementById('status');
  var videosEl=document.getElementById('videos');
  var micEl=document.getElementById('mic');
  var speakerEl=document.getElementById('speaker');
  var camEl=document.getElementById('cam');
  var hangupEl=document.getElementById('hangup');
  var muted=false;
  var camOn=mode==='video';
  var speakerOn=true;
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
  function renderVideo(participant, track, isLocal){
    var vid=document.createElement('video');
    vid.autoplay=true;
    vid.muted=isLocal;
    vid.playsInline=true;
    try{
      if(track.attach){track.attach(vid);}
      else if(track.mediaStreamTrack){vid.srcObject=new MediaStream([track.mediaStreamTrack]);}
    }catch(e){}
    var wrap=document.createElement('div');
    wrap.className='video-wrap';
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
  function renderTracks(){
    videosEl.innerHTML='';
    var localPart=room.localParticipant;
    if(localPart){
      localPart.videoTrackPublications.forEach(function(pub){
        if(pub.track&&pub.track.mediaStreamTrack){
          videosEl.appendChild(renderVideo(localPart,pub.track,true));
        }
      });
      if(mode==='video'&&!localPart.videoTrackPublications.length&&camOn){
        var v=document.createElement('div');
        v.className='video-wrap';
        v.innerHTML='<div style="display:flex;align-items:center;justify-content:center;height:100%;font-size:14px;color:#8b949e">${waitCam}</div>';
        var l=document.createElement('div');
        l.className='label';
        l.textContent=localPart.identity||'${selfL}';
        v.appendChild(l);
        videosEl.appendChild(v);
      }
      localPart.audioTrackPublications.forEach(function(pub){
        if(pub.track&&pub.track.mediaStreamTrack){
          var wrap=document.createElement('div');
          wrap.className='video-wrap';
          wrap.innerHTML='<div style="display:flex;align-items:center;justify-content:center;height:100%;font-size:14px">🎤</div>';
          var label=document.createElement('div');
          label.className='label';
          label.textContent=localPart.identity||'${selfL}';
          wrap.appendChild(label);
          videosEl.appendChild(wrap);
        }
      });
    }
    room.remoteParticipants.forEach(function(p){
      p.videoTrackPublications.forEach(function(pub){
        if(pub.track&&pub.track.mediaStreamTrack){
          videosEl.appendChild(renderVideo(p,pub.track,false));
        }
      });
      p.audioTrackPublications.forEach(function(pub){
        if(pub.track&&pub.track.mediaStreamTrack){
          var wrap=document.createElement('div');
          wrap.className='video-wrap';
          wrap.innerHTML='<div style="display:flex;align-items:center;justify-content:center;height:100%;font-size:14px">🎤</div>';
          var label=document.createElement('div');
          label.className='label';
          label.textContent=p.identity||'';
          wrap.appendChild(label);
          videosEl.appendChild(wrap);
        }
      });
    });
  }
  if(LK.RoomEvent){
    room.on(LK.RoomEvent.TrackSubscribed,renderTracks);
    room.on(LK.RoomEvent.TrackUnsubscribed,renderTracks);
    room.on(LK.RoomEvent.LocalTrackPublished,renderTracks);
    room.on(LK.RoomEvent.LocalTrackUnpublished,renderTracks);
    room.on(LK.RoomEvent.ParticipantConnected,renderTracks);
    room.on(LK.RoomEvent.ParticipantDisconnected,renderTracks);
  }
  if(LK.RoomEvent){
    room.on(LK.RoomEvent.Disconnected,function(reason){
      var clientInitiated=1;
      if(LK.DisconnectReason&&typeof LK.DisconnectReason.CLIENT_INITIATED==='number')clientInitiated=LK.DisconnectReason.CLIENT_INITIATED;
      var r=typeof reason==='object'&&reason!==null&&'reason' in reason?reason.reason:reason;
      if(r===clientInitiated){post({type:'call-ended',reason:'disconnected'});}
      else{statusEl.textContent='${discReconn}';}
    });
    room.on(LK.RoomEvent.Reconnecting,function(){statusEl.textContent='${reconn}';});
    room.on(LK.RoomEvent.Reconnected,function(){statusEl.textContent='${conned}';});
  }
  room.connect(wsUrl,token).then(function(){
    statusEl.textContent='${conned}';
    if(mode==='video'){
      room.localParticipant.setCameraEnabled(camOn);
    }
    room.localParticipant.setMicrophoneEnabled(!muted);
    renderTracks();
    var heartbeatInterval=75000;
    var heartbeatTimer=setInterval(function(){
      try{
        if(room.state==='disconnected'){clearInterval(heartbeatTimer);return;}
        if(room.engine&&typeof room.engine.sendPing==='function'){room.engine.sendPing();}
        post({type:'heartbeat',ts:Date.now()});
      }catch(e){}
    },heartbeatInterval);
    room.on(LK.RoomEvent.Disconnected,function(){clearInterval(heartbeatTimer);});
  }).catch(function(err){
    statusEl.textContent='${connFail}: '+(err&&err.message?err.message:'');
    post({type:'call-ended',reason:'connect_failed',error:err&&err.message?err.message:''});
  });
  micEl.onclick=function(){
    muted=!muted;
    room.localParticipant.setMicrophoneEnabled(!muted);
    micEl.classList.toggle('on',muted);
    micEl.textContent=muted?'🔇':'🎤';
  };
  micEl.classList.toggle('on',muted);
  speakerEl.onclick=function(){
    speakerOn=!speakerOn;
    var videos=document.querySelectorAll('#videos video');
    videos.forEach(function(v){v.muted=!speakerOn&&v.muted;});
    speakerEl.classList.toggle('on',!speakerOn);
  };
  camEl.onclick=function(){
    camOn=!camOn;
    room.localParticipant.setCameraEnabled(camOn);
    camEl.classList.toggle('on',!camOn);
    camEl.textContent=camOn?'📷':'📵';
    renderTracks();
  };
  camEl.classList.toggle('on',!camOn);
  hangupEl.onclick=function(){
    room.disconnect(true);
    post({type:'call-ended',reason:'hangup'});
  };
  var minimizeEl=document.getElementById('minimize');
  if(minimizeEl){
    minimizeEl.onclick=function(){
      if(window.HarmonyMeetingBridge&&typeof window.HarmonyMeetingBridge.onMinimize==='function'){
        window.HarmonyMeetingBridge.onMinimize();
      }
    };
  }
})();
</script>
</body></html>`;
}
