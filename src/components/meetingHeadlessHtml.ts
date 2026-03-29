/**
 * Headless 会议 H5 模板 — 仅处理 LiveKit WebRTC 连接 + 视频渲染
 * 不渲染控制按钮、顶栏等 UI，由 RN 原生组件叠加
 * 所有操作通过 postMessage 桥接 RN 端
 */

export type HeadlessHtmlStrings = {
  self: string;
  waitingCamera: string;
};

const DEFAULT_STRINGS: HeadlessHtmlStrings = {
  self: '我',
  waitingCamera: '等待摄像头…',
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

export function getHeadlessMeetingHtml(
  roomName: string,
  token: string,
  serverUrl: string,
  mode: 'audio' | 'video',
  strings?: Partial<HeadlessHtmlStrings>,
): string {
  const s = { ...DEFAULT_STRINGS, ...strings };
  const rn = esc(roomName);
  const tk = esc(token);
  const url = esc(serverUrl);
  const md = esc(mode);
  const selfL = esc(s.self);
  const waitCam = esc(s.waitingCamera);

  return `<!DOCTYPE html>
<html><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'unsafe-inline' https://unpkg.com; style-src 'unsafe-inline'; connect-src *; media-src *;">
<style>
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:100%;height:100%;background:#111;overflow:hidden}
#videos{position:fixed;top:0;left:0;right:0;bottom:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:4px;padding:4px;align-content:start;overflow:hidden}
.video-wrap{position:relative;background:#222;border-radius:8px;overflow:hidden;aspect-ratio:4/3;min-width:0;max-width:100%}
.video-wrap video{width:100%;height:100%;object-fit:cover}
.video-wrap .label{position:absolute;bottom:0;left:0;right:0;padding:4px 6px;background:linear-gradient(transparent,rgba(0,0,0,0.7));font-size:11px;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.video-wrap.placeholder{display:flex;align-items:center;justify-content:center}
.video-wrap .avatar-placeholder{width:48px;height:48px;border-radius:24px;display:flex;align-items:center;justify-content:center;font-size:20px;font-weight:600;color:#fff;flex-shrink:0}
.video-wrap.screen-share{grid-column:1/-1;aspect-ratio:16/9;border:2px solid rgba(74,222,128,0.5)}
.video-wrap.screen-share video{object-fit:contain;background:#000}
</style>
</head><body>
<div id="videos"></div>
<script src="https://unpkg.com/livekit-client@2.17.2/dist/livekit-client.umd.js"></script>
<script>
(function(){
  var roomName='${rn}';
  var token='${tk}';
  var wsUrl='${url}';
  var mode='${md}';
  if(wsUrl.indexOf('ws')!==0){
    if(wsUrl.indexOf('https')===0)wsUrl='wss'+wsUrl.slice(5);
    else if(wsUrl.indexOf('http')===0)wsUrl='ws'+wsUrl.slice(4);
  }
  var LK=window.LivekitClient||window.livekitClient;
  if(!LK||!LK.Room){
    post({type:'error',message:'LiveKit SDK load failed'});
    return;
  }
  var room=new LK.Room({adaptiveStream:true});
  window.room=room;
  var MAX_VIDEO_RENDERS=6;
  var ScreenShareSource=(LK.Track&&LK.Track.Source&&LK.Track.Source.ScreenShare)||'screen_share';
  var trackMap={};
  var syncTracksTimer=null;
  var videosEl=document.getElementById('videos');

  function post(msg){
    try{
      if(window.ReactNativeWebView&&window.ReactNativeWebView.postMessage){
        window.ReactNativeWebView.postMessage(JSON.stringify(msg));
      }
    }catch(e){}
  }
  function hashColor(s){
    var h=0;for(var i=0;i<(s||'').length;i++)h=((h<<5)-h)+s.charCodeAt(i)|0;
    var colors=['#4ade80','#22c55e','#f59e0b','#ef4444','#8b5cf6','#ec4899','#06b6d4'];
    return colors[Math.abs(h)%colors.length];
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
    if(mode==='video'){
      localPart.videoTrackPublications.forEach(function(pub){
        if(pub.source!==ScreenShareSource&&pub.track&&pub.track.mediaStreamTrack){out.push({p:localPart,pub:pub,track:pub.track,isLocal:true,isScreenShare:false});}
      });
      var hasLocalCam=out.some(function(i){return i.isLocal&&!i.isScreenShare;});
      if(!hasLocalCam){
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
      var sa=a.p.isSpeaking?1:0;var sb=b.p.isSpeaking?1:0;
      if(sb!==sa)return sb-sa;return 0;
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
      rp.videoTrackPublications.forEach(function(pub){if(pub.track&&pub.track.mediaStreamTrack)hasVideo=true;});
      var inTop=false;
      rp.videoTrackPublications.forEach(function(pub){if(pub.trackSid&&videoSids.has(pub.trackSid))inTop=true;});
      if(inTop)return;
      var hasAudio=false;
      rp.audioTrackPublications.forEach(function(pub){if(pub.track&&pub.track.mediaStreamTrack)hasAudio=true;});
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
      for(var k in trackMap){if(!wanted.has(k)){toRemove.push(k);}}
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
        var icon=item.audioOnly?'<span style="font-size:24px">&#127908;</span>':null;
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
  function syncParticipants(){
    try{
      var lp=room.localParticipant;
      if(!lp)return;
      var pList=[];
      room.remoteParticipants.forEach(function(p){
        var isRaised=false;
        if(p.attributes&&p.attributes.raisedHand==='true'){isRaised=true;}
        else if(p.metadata){try{var meta=JSON.parse(p.metadata);isRaised=!!meta.raisedHand;}catch(e){}}
        pList.push({
          identity:p.identity,sid:p.sid,name:p.name||p.identity,
          isMicrophoneEnabled:p.isMicrophoneEnabled,isCameraEnabled:p.isCameraEnabled,
          handRaised:isRaised
        });
      });
      var localRaised=false;
      if(lp.attributes&&lp.attributes.raisedHand==='true')localRaised=true;
      else if(lp.metadata){try{var m=JSON.parse(lp.metadata);localRaised=!!m.raisedHand;}catch(e){}}
      pList.unshift({
        identity:lp.identity,sid:lp.sid,name:lp.name||lp.identity,
        isMicrophoneEnabled:lp.isMicrophoneEnabled,isCameraEnabled:lp.isCameraEnabled,
        handRaised:localRaised
      });
      post({type:'participants-update',participants:pList});
    }catch(e){}
  }
  window.syncParticipants=syncParticipants;
  function scheduleSync(){syncTracks();updateVideoSubscriptions();}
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
    room.on(LK.RoomEvent.ParticipantConnected,function(){scheduleSync();syncParticipants();});
    room.on(LK.RoomEvent.ParticipantDisconnected,function(){scheduleSync();syncParticipants();});
    try{if(LK.RoomEvent.ParticipantMetadataChanged)room.on(LK.RoomEvent.ParticipantMetadataChanged,function(){syncParticipants();});}catch(e){}
    try{if(LK.RoomEvent.ParticipantAttributesChanged)room.on(LK.RoomEvent.ParticipantAttributesChanged,function(){syncParticipants();});}catch(e){}
    try{if(LK.RoomEvent.ActiveSpeakersChanged)room.on(LK.RoomEvent.ActiveSpeakersChanged,scheduleSync);}catch(e){}
  }
  var pageHidden=false;
  if(typeof document!=='undefined'&&document.visibilityState!==undefined){
    pageHidden=document.hidden;
    document.addEventListener('visibilitychange',function(){pageHidden=document.hidden;});
  }
  var userHangup=false;
  var reconnecting=false;
  var TOKEN_REFRESH_INTERVAL=45*60*1000;

  /* === RN command bridge === */
  window.__meetingCmd=function(cmd,args){
    try{
      switch(cmd){
        case 'toggleMic':
          room.localParticipant.setMicrophoneEnabled(!!args.enabled);
          break;
        case 'toggleCam':
          room.localParticipant.setCameraEnabled(!!args.enabled);
          scheduleSync();
          break;
        case 'flipCam':
          var pub=room.localParticipant.getTrackPublication(
            LK.Track&&LK.Track.Source&&LK.Track.Source.Camera?LK.Track.Source.Camera:'camera'
          );
          if(pub&&pub.track&&typeof pub.track.switchCamera==='function')pub.track.switchCamera();
          break;
        case 'hangup':
          userHangup=true;
          room.disconnect(true);
          post({type:'call-ended',reason:'hangup'});
          break;
        case 'updateToken':
          if(room&&room.engine&&room.engine.client&&typeof room.engine.client.sendUpdateToken==='function'){
            room.engine.client.sendUpdateToken(args.token);
          }
          break;
        case 'reconnect':
          if(reconnecting)return;
          reconnecting=true;
          var u=args.serverUrl||wsUrl;
          room.connect(u,args.token,{autoSubscribe:false}).then(function(){
            reconnecting=false;
            post({type:'state-change',state:'connected'});
            room.localParticipant.setMicrophoneEnabled(args.micEnabled!==false);
            if(mode==='video')room.localParticipant.setCameraEnabled(args.camEnabled!==false);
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
            post({type:'call-ended',reason:'reconnect_failed'});
          });
          break;
        case 'raiseHand':
          var lp=room.localParticipant;
          var raisePromise;
          if(typeof lp.setAttributes==='function'){
            raisePromise=lp.setAttributes({raisedHand:args.raised?'true':''});
          }else if(typeof lp.setMetadata==='function'){
            var meta={};
            try{meta=lp.metadata?JSON.parse(lp.metadata):{};}catch(e){}
            meta.raisedHand=!!args.raised;
            raisePromise=lp.setMetadata(JSON.stringify(meta));
          }
          if(raisePromise&&typeof raisePromise.then==='function'){
            raisePromise.then(function(){syncParticipants();post({type:'raise-hand-result',success:true,raised:!!args.raised});}).catch(function(e){post({type:'raise-hand-result',success:false,error:e&&e.message?e.message:String(e)});syncParticipants();});
          }else{
            syncParticipants();
            post({type:'raise-hand-result',success:true,raised:!!args.raised});
          }
          break;
        case 'screenShare':
          room.localParticipant.setScreenShareEnabled(!!args.enabled).then(function(){
            post({type:'screen-share-changed',active:!!args.enabled});
            scheduleSync();
          }).catch(function(e){
            var msg=e&&e.message?e.message:'';
            if(msg.indexOf('cancel')>=0||msg.indexOf('denied')>=0||msg.indexOf('abort')>=0)return;
            post({type:'screen-share-changed',active:false,error:msg});
          });
          break;
        case 'setLayout':
          post({type:'layout-changed',mode:args.mode||'speaker'});
          break;
      }
    }catch(e){
      post({type:'cmd-error',cmd:cmd,error:e&&e.message?e.message:String(e)});
    }
  };

  if(LK.RoomEvent){
    room.on(LK.RoomEvent.Disconnected,function(reason){
      var clientInitiated=1;
      if(LK.DisconnectReason&&typeof LK.DisconnectReason.CLIENT_INITIATED==='number')clientInitiated=LK.DisconnectReason.CLIENT_INITIATED;
      var r=typeof reason==='object'&&reason!==null&&'reason' in reason?reason.reason:reason;
      if(userHangup){
        post({type:'call-ended',reason:'hangup'});
      }else if(r===clientInitiated){
        if(!pageHidden)post({type:'call-ended',reason:'disconnected'});
      }else{
        post({type:'state-change',state:'disconnected'});
        post({type:'token-refresh-request',reason:'disconnected'});
      }
    });
    room.on(LK.RoomEvent.Reconnecting,function(){post({type:'state-change',state:'reconnecting'});});
    room.on(LK.RoomEvent.Reconnected,function(){post({type:'state-change',state:'connected'});});
  }

  room.connect(wsUrl,token,{autoSubscribe:false}).then(function(){
    var startTime=Date.now();
    post({type:'call-connected',startTime:startTime});
    post({type:'state-change',state:'connected'});
    if(mode==='video'){room.localParticipant.setCameraEnabled(true);}
    room.localParticipant.setMicrophoneEnabled(true);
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
    syncParticipants();
    setInterval(syncParticipants,3000);
    var heartbeatTimer=setInterval(function(){
      try{
        if(room.state==='disconnected'){clearInterval(heartbeatTimer);return;}
        if(room.engine&&typeof room.engine.sendPing==='function'){room.engine.sendPing();}
        post({type:'heartbeat',ts:Date.now()});
      }catch(e){}
    },75000);
    var tokenRefreshTimer=setInterval(function(){
      try{post({type:'token-refresh-request',reason:'scheduled'});}catch(e){}
    },TOKEN_REFRESH_INTERVAL);
    room.on(LK.RoomEvent.Disconnected,function(){clearInterval(heartbeatTimer);clearInterval(tokenRefreshTimer);});
  }).catch(function(err){
    post({type:'call-ended',reason:'connect_failed',error:err&&err.message?err.message:''});
  });
})();
</script>
</body></html>`;
}
