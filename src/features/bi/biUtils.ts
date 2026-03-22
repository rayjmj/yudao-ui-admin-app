/**
 * BI Tab 工具函数
 */

/** 手动 UTF-8 编码（兼容鸿蒙等无 TextEncoder 的运行时） */
export function stringToUtf8Bytes(str: string): number[] {
  const bytes: number[] = [];
  for (let i = 0; i < str.length; i++) {
    let code = str.charCodeAt(i);
    if (code < 0x80) bytes.push(code);
    else if (code < 0x800) {
      bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else if (code < 0xd800 || code >= 0xe000) {
      bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    } else {
      i++;
      const high = code;
      const low = str.charCodeAt(i);
      code = 0x10000 + ((high & 0x3ff) << 10) + (low & 0x3ff);
      bytes.push(
        0xf0 | (code >> 18),
        0x80 | ((code >> 12) & 0x3f),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f)
      );
    }
  }
  return bytes;
}

/** 将字符串转为 base64（不依赖 TextEncoder/Buffer，兼容鸿蒙等环境） */
export function toBase64(str: string): string {
  const bytes = stringToUtf8Bytes(str);
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let result = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i];
    const b = bytes[i + 1];
    const c = bytes[i + 2];
    result += chars[a! >> 2];
    result += chars[((a! & 3) << 4) | ((b ?? 0) >> 4)];
    result += b !== undefined ? chars[((b & 15) << 2) | ((c ?? 0) >> 6)] : '=';
    result += c !== undefined ? chars[c & 63] : '=';
  }
  return result;
}

/** 转义后注入到 JS 单引号字符串中 */
export function escJsSingle(s: string): string {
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

export type BiEmbedErrors = {
  paramFailed: string;
  initFailed: string;
  scriptFailed: string;
  scriptFailedDetail: string;
  tryLoad: string;
};

/** DIV 模式 HTML 包装页（与 Web 端 div 嵌入一致，避免 iframe 域名匹配错误） */
export function buildDivModeHtml(paramsB64: string, errors: BiEmbedErrors): string {
  // Validate base64 input to prevent injection
  if (!/^[A-Za-z0-9+/=]+$/.test(paramsB64)) {
    return `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body><div style="color:#fff;padding:20px;">${escJsSingle(errors.paramFailed)}</div></body></html>`;
  }
  const safeB64 = paramsB64.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  const p = escJsSingle(errors.paramFailed);
  const i = escJsSingle(errors.initFailed);
  const s = escJsSingle(errors.scriptFailed);
  const d = escJsSingle(errors.scriptFailedDetail);
  const tryLoad = escJsSingle(errors.tryLoad);
  return `<!DOCTYPE html>
<html><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<meta http-equiv="Content-Security-Policy" content="default-src 'self' * data: blob:; script-src 'self' 'unsafe-inline' 'unsafe-eval' blob: http: https:; style-src 'self' 'unsafe-inline' http: https:; connect-src *; img-src * data: blob:; font-src * data:;">
<style>
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:100%;height:100%;min-height:500px;background:#0d1b2a;overflow:hidden}
/* 必须显式定义容器尺寸，否则 DataEase 渲染空白。WebView 内 vh/vw 可能失效，用 100%+min 兜底 */
#dataease-embed-container{
  position:fixed;top:0;left:0;right:0;bottom:0;
  width:100%;height:100%;min-width:375px;min-height:500px;
  overflow:auto;
}
/* 禁用选中/长按菜单，仅对可编辑元素禁用点击；保持滚动和图表点击正常 */
#dataease-embed-container,#dataease-embed-container *{user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;outline:none!important;-webkit-tap-highlight-color:transparent}
#dataease-embed-container input,#dataease-embed-container textarea,#dataease-embed-container [contenteditable],
#dataease-embed-container [data-de-readonly]{pointer-events:none!important;caret-color:transparent}
#dataease-embed-container *:focus,#dataease-embed-container *:active{box-shadow:none!important;outline:none!important}
</style>
</head><body>
<div id="dataease-embed-container"></div>
<script>
(function(){
  var b64="${safeB64}";
  var params;
  try{params=JSON.parse(atob(b64));}catch(e){document.body.innerHTML='<div style="color:#fff;padding:20px;">${p}</div>';return;}
  var baseUrl=params.baseUrl;
  var script=document.createElement('script');
  script.src=baseUrl+'js/div_import_0.0.0-dataease.js';
  // Use classic script instead of module to avoid iOS WebView CORS restrictions on module scripts.
  script.type='text/javascript';
  /* 移除 crossOrigin 避免 WebView 下 CORS 预检失败导致脚本加载失败 */
  function disableEditing(){
    var c=document.getElementById('dataease-embed-container');
    if(!c)return;
    c.querySelectorAll('input,textarea,[contenteditable]').forEach(function(el){
      if(el.tagName==='INPUT'||el.tagName==='TEXTAREA'){
        el.readOnly=true;el.disabled=false;
        el.setAttribute('autocomplete','off');el.setAttribute('tabindex','-1');
      }else if(el.getAttribute('contenteditable')){el.setAttribute('contenteditable','false');}
    });
  }
  function disableTitleInteraction(){
    var c=document.getElementById('dataease-embed-container');
    if(!c)return;
    var sel='[class*="title"],[class*="Title"],[class*="header"],[class*="Header"],[class*="label"],[class*="Label"],[class*="chart-title"],[class*="component-name"]';
    c.querySelectorAll(sel).forEach(function(el){
      if(el.closest('canvas')||el.closest('svg'))return;
      el.setAttribute('data-de-readonly','1');
    });
  }
  function preventEditableFocus(e){
    var t=e.target;
    if(t&&(t.tagName==='INPUT'||t.tagName==='TEXTAREA'||t.getAttribute('contenteditable')||t.closest('[data-de-readonly]'))){
      e.preventDefault();if(t.blur)t.blur();setTimeout(function(){if(t.blur)t.blur();},0);
    }
  }
  function isTitleLike(el){
    if(!el||el.tagName==='CANVAS'||el.tagName==='SVG')return false;
    var c=(el.className||'')+'';return /title|Title|header|Header|label|Label|chart-title|component-name|de-form-item|custom-label/i.test(c);
  }
  function preventTitleClick(e){
    var t=e.target;
    if(t&&(t.tagName!=='CANVAS'&&t.tagName!=='SVG')){
      var p=t;while(p&&p!==document.getElementById('dataease-embed-container')){
        if(isTitleLike(p)){e.preventDefault();e.stopPropagation();return;}
        p=p.parentElement;
      }
    }
  }
  script.onload=function(){
    var tries=0;
    var init=function(){
      if(typeof DataEaseBi==='undefined'){if(++tries<100){setTimeout(init,50);}return;}
      try{
        var dataease=new DataEaseBi('Dashboard',{baseUrl:params.baseUrl,token:params.token,dvId:params.dvId,busiFlag:params.busiFlag});
        dataease.initialize({container:'#dataease-embed-container'});
        var c=document.getElementById('dataease-embed-container');
        if(c){
          c.addEventListener('focusin',preventEditableFocus,true);
          c.addEventListener('click',preventTitleClick,true);
        }
        var readySent=false;
        var run=function(){
          disableEditing();disableTitleInteraction();
          var el=document.getElementById('dataease-embed-container');
          if(!readySent&&el&&el.children.length>0){
            readySent=true;
            try{var w=window;if(w.ReactNativeWebView&&w.ReactNativeWebView.postMessage){w.ReactNativeWebView.postMessage(JSON.stringify({type:'dataease-ready'}));}}catch(e){}
          }
        };
        var ob=new MutationObserver(run);
        ob.observe(c||document.getElementById('dataease-embed-container'),{childList:true,subtree:true});
        [300,800,1500,3000].forEach(function(ms){setTimeout(run,ms);});
      }catch(e){document.body.innerHTML='<div style="color:#fff;padding:20px;">'+'${i}'+': '+(e&&e.message?e.message:String(e))+'</div>';}
    };
    init();
  };
  script.onerror=function(){var u=baseUrl+'js/div_import_0.0.0-dataease.js';document.body.innerHTML='<div style="color:#fff;padding:20px;font-size:13px;line-height:1.6;">'+'${s}'+'<br><br>'+'${tryLoad}'+': '+u+'<br><br>'+'${d}'+'</div>';};
  document.head.appendChild(script);
  // Cmd+R / Ctrl+R 转发给 RN，解决报表 Tab 下 WebView 抢占焦点导致无法触发 Expo reload 的问题
  document.addEventListener('keydown',function(e){
    if((e.metaKey||e.ctrlKey)&&e.key==='r'){e.preventDefault();try{var w=window;if(w.ReactNativeWebView&&w.ReactNativeWebView.postMessage){w.ReactNativeWebView.postMessage(JSON.stringify({type:'cmd-r-reload'}));}}catch(_){}}});
})();
</script></body></html>`;
}
