export const PAGE_HTML_HEAD = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <style>
    * { box-sizing: border-box; }
    body { font-size: 16px; line-height: 1.6; color: #333; margin: 0; padding: 12px 0; word-wrap: break-word; background: #fff; }
    .title { font-size: 22px; font-weight: 600; color: #191919; margin-bottom: 8px; padding: 0 12px; }
    .meta { font-size: 14px; color: #888; margin-bottom: 16px; padding: 0 12px; }
    .body { background: #fff; padding: 0 12px; }
    .body img { max-width: 100% !important; height: auto !important; display: block; }
    .body video { max-width: 100% !important; height: auto !important; display: block; min-height: 120px; }
    .body p { margin: 0.5em 0; }
    .body h1, .body h2, .body h3 { margin: 0.8em 0 0.4em; font-weight: 600; }
    .body h1 { font-size: 1.25em; }
    .body h2 { font-size: 1.1em; }
    .body h3 { font-size: 1em; }
    .body ul, .body ol { margin: 0.5em 0; padding-left: 1.5em; }
    .body li { margin: 0.25em 0; }
    .body blockquote { margin: 0.5em 0; padding: 0.5em 1em; border-left: 4px solid #ddd; background: #f8f8f8; color: #555; }
    .body a { color: #409eff; text-decoration: none; }
    .body table { border-collapse: collapse; width: 100% !important; margin: 0.5em 0; font-size: 14px; }
    .body table td, .body table th { border: 1px solid #ddd; padding: 8px 10px; text-align: left; }
    .body table th { background: #f5f5f5; font-weight: 600; }
    .body hr { border: none; border-top: 1px solid #eee; margin: 1em 0; }
    .body pre, .body code { background: #f5f5f5; padding: 2px 6px; border-radius: 4px; font-size: 14px; }
    .body pre { padding: 10px; overflow-x: auto; }
    .empty-hint { color: #999; }
  </style>
</head>
<body>
`;

export const PAGE_HTML_TAIL = `
</body>
</html>
`;

/** 鸿蒙端：移除视频 muted 以恢复声音 */
export const INJECT_VIDEO_UNMUTE = `
(function(){
  function fix(){
    var vids = document.querySelectorAll('video');
    vids.forEach(function(v){ v.removeAttribute('muted'); });
  }
  function run(){ fix(); setTimeout(fix,200); setTimeout(fix,600); }
  if(document.readyState==='loading'){ document.addEventListener('DOMContentLoaded',run); }else{run();}
})();
true;
`;

/** iOS WebView 视频需 playsinline + controls；阻止链接跳转，在页内尝试播放 */
export const INJECT_VIDEO_FIX = `
(function(){
  function fix(){
    var vids = document.querySelectorAll('video');
    vids.forEach(function(v){
      v.removeAttribute('muted');
      v.setAttribute('playsinline','');
      v.setAttribute('webkit-playsinline','');
      v.setAttribute('x5-playsinline','');
      v.setAttribute('controls','');
      v.setAttribute('preload','auto');
      v.style.pointerEvents='auto';
      v.style.cursor='pointer';
    });
  }
  function run(){
    fix();
    setTimeout(fix,200);
    setTimeout(fix,600);
  }
  if(document.readyState==='loading'){
    document.addEventListener('DOMContentLoaded',run);
  }else{run();}
  document.body.addEventListener('click',function(e){
    var t=e.target;
    var v=t.closest('video');
    if(!v){var w=t.closest('[class*="video"]');v=w?w.querySelector('video'):null;}
    if(v){
      e.preventDefault();
      e.stopPropagation();
      if(v.play){try{v.play();}catch(x){}}
    }
  },true);
})();
true;
`;
