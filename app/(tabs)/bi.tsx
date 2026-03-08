import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  DevSettings,
  FlatList,
  Linking,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import SafeTextInput from '@/src/platform/SafeTextInput';
import { WebView } from 'react-native-webview';
import { IconFA } from '@/src/platform/IconFA';
import { Theme, rpx } from '@/constants/theme';
import {
  type DataEaseEntryItem,
  getDataEaseEmbedToken,
  getDataEaseEntryList,
} from '@/src/services/dataease';

const TRIGGER_TEXT_COLOR = '#606266';
const FILTER_BG = '#f7f8fa';
const FILTER_BORDER = '#e8e9eb';

/** 手动 UTF-8 编码（兼容鸿蒙等无 TextEncoder 的运行时） */
function stringToUtf8Bytes(str: string): number[] {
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
function toBase64(str: string): string {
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
function escJsSingle(s: string): string {
  return String(s)
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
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
function buildDivModeHtml(paramsB64: string, errors: BiEmbedErrors): string {
  const safeB64 = paramsB64.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  const p = escJsSingle(errors.paramFailed);
  const i = escJsSingle(errors.initFailed);
  const s = escJsSingle(errors.scriptFailed);
  const d = escJsSingle(errors.scriptFailedDetail);
  const tryLoad = escJsSingle(errors.tryLoad);
  return `<!DOCTYPE html>
<html><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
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
  script.type='module';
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

// 鸿蒙端已使用原生 WebView（ArkWeb），支持 JS 动态加载与 DataEase 报表嵌入
const BI_AVAILABLE = true;

export default function BiTabScreen() {
  const navigation = useNavigation<any>();
  const { t, i18n } = useTranslation();
  const { height: winHeight } = useWindowDimensions();
  useEffect(() => {
    navigation.setOptions({ title: t('tabs.bi'), tabBarLabel: t('tabs.bi') });
  }, [navigation, t, i18n.language]);
  const sheetHeight = Math.round(winHeight * 0.65);

  const [entryList, setEntryList] = useState<DataEaseEntryItem[]>([]);
  const [entryListLoading, setEntryListLoading] = useState(false);
  const [entryListError, setEntryListError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [sheetVisible, setSheetVisible] = useState(false);

  const [selected, setSelected] = useState<DataEaseEntryItem | null>(null);
  const [webViewSource, setWebViewSource] = useState<
    { html: string; baseUrl?: string } | { uri: string } | null
  >(null);
  const [webViewLoading, setWebViewLoading] = useState(false);
  const [webViewReady, setWebViewReady] = useState(false);
  const [webViewError, setWebViewError] = useState<string | null>(null);
  const webViewKeyRef = useRef(0);
  const webViewRef = useRef<WebView>(null);

  const filteredList = useMemo(() => {
    if (!searchQuery.trim()) return entryList;
    const q = searchQuery.trim().toLowerCase();
    return entryList.filter((e) => e.name.toLowerCase().includes(q));
  }, [entryList, searchQuery]);

  const [embedBaseHost, setEmbedBaseHost] = useState<string | null>(null);
  const embedHostRef = useRef<string | null>(null); // 确保脚本请求不被 onShouldStartLoadWithRequest 拦截
  const allowedHosts = useMemo(() => {
    const envHosts =
      process.env.EXPO_PUBLIC_BI_ALLOWED_HOSTS?.split(',')
        ?.map((s: string) => s.trim().toLowerCase())
        .filter((s: string) => s.length > 0) ?? [];
    if (!embedBaseHost) return envHosts;
    return Array.from(new Set([...envHosts, embedBaseHost]));
  }, [embedBaseHost]);

  const fallbackReadyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const overlayOpacity = useRef(new Animated.Value(1)).current;
  const [overlayBlocksTouches, setOverlayBlocksTouches] = useState(true);

  const setReady = useCallback(() => {
    if (fallbackReadyTimerRef.current) {
      clearTimeout(fallbackReadyTimerRef.current);
      fallbackReadyTimerRef.current = null;
    }
    Animated.timing(overlayOpacity, {
      toValue: 0,
      duration: 280,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) {
        setOverlayBlocksTouches(false);
        setWebViewReady(true);
      }
    });
  }, [overlayOpacity]);

  const loadEntryList = useCallback(async () => {
    setEntryListLoading(true);
    setEntryListError(null);
    try {
      const list = await getDataEaseEntryList();
      setEntryList(list);
    } catch (e: any) {
      setEntryListError(e?.message || t('bi.entryListLoadFailed'));
      setEntryList([]);
    } finally {
      setEntryListLoading(false);
    }
  }, [t]);

  const loadEmbed = useCallback(
    async (item: DataEaseEntryItem) => {
      setWebViewLoading(true);
      setWebViewReady(false);
      setWebViewError(null);
      if (fallbackReadyTimerRef.current) {
        clearTimeout(fallbackReadyTimerRef.current);
        fallbackReadyTimerRef.current = null;
      }
      overlayOpacity.setValue(1);
      setOverlayBlocksTouches(true);
      try {
        const { embeddedToken, embedUrl } = await getDataEaseEmbedToken(item.dvId, 'dashboard');
        // 嵌入式必须使用 9080 端口，社区版 8100 会导致 500（token is empty for uri）。见 DataEase 文档
        let baseUrl = embedUrl.replace(/#.*$/, '').replace(/\/+$/, '') + '/';
        if (baseUrl.includes(':8100')) baseUrl = baseUrl.replace(':8100', ':9080');
        // 10.0.2.2 为 Android/鸿蒙模拟器宿主机别名，iOS 无此约定；本地开发时 iOS 用 127.0.0.1 访问宿主机
        if (Platform.OS === 'ios' && baseUrl.includes('10.0.2.2')) {
          baseUrl = baseUrl.replace(/10\.0\.2\.2/g, '127.0.0.1');
        }
        let baseHost = '';
        try {
          baseHost = new URL(baseUrl).host.toLowerCase();
          embedHostRef.current = baseHost;
          setEmbedBaseHost(baseHost);
        } catch {}
        setSelected(item);
        // DIV 模式（与 Web 一致）：加载包装 HTML，内嵌 DataEaseBi 初始化，避免 iframe 域名匹配错误
        const paramsB64 = toBase64(
          JSON.stringify({
            baseUrl,
            token: embeddedToken,
            dvId: item.dvId,
            busiFlag: 'dashboard',
          })
        );
        const embedErrors: BiEmbedErrors = {
          paramFailed: t('bi.embedError.paramFailed'),
          initFailed: t('bi.embedError.initFailed'),
          scriptFailed: t('bi.embedError.scriptFailed'),
          scriptFailedDetail: t('bi.embedError.scriptFailedDetail'),
          tryLoad: t('bi.embedError.tryLoad'),
        };
        const html = buildDivModeHtml(paramsB64, embedErrors);
        setWebViewSource({ html, baseUrl: baseUrl });
        webViewKeyRef.current += 1;
        // 仅 iOS：onLoadEnd 可能不触发，提前启动兜底定时器；安卓/鸿蒙保持原有逻辑
        if (Platform.OS === 'ios') {
          if (fallbackReadyTimerRef.current) clearTimeout(fallbackReadyTimerRef.current);
          fallbackReadyTimerRef.current = setTimeout(setReady, 6000);
        }
      } catch (e: any) {
        setWebViewError(e?.message || t('bi.loadFailed'));
        setSelected(null);
        setWebViewSource(null);
      } finally {
        setWebViewLoading(false);
      }
    },
    [t]
  );

  const hasAutoLoadedRef = useRef(false);
  useEffect(() => {
    if (initialListLoading || webViewLoading) setOverlayBlocksTouches(true);
  }, [initialListLoading, webViewLoading]);
  useEffect(() => {
    loadEntryList();
  }, [loadEntryList]);

  useEffect(() => {
    if (sheetVisible) loadEntryList();
  }, [sheetVisible, loadEntryList]);

  useEffect(() => {
    if (
      entryList.length > 0 &&
      !selected &&
      !entryListLoading &&
      !hasAutoLoadedRef.current
    ) {
      hasAutoLoadedRef.current = true;
      loadEmbed(entryList[0]);
    }
  }, [entryList, selected, entryListLoading, loadEmbed]);

  const onSelectEntry = useCallback(
    (item: DataEaseEntryItem) => {
      setSheetVisible(false);
      setSearchQuery('');
      loadEmbed(item);
    },
    [loadEmbed]
  );

  const onShouldStartLoadWithRequest = useCallback(
    (req: { url: string }) => {
      const url = req?.url ?? '';
      if (!url) return false;
      if (url.startsWith('about:') || url.startsWith('data:') || url.startsWith('javascript:')) return true;
      if (url.startsWith('yudaouiadminapp://')) {
        Linking.openURL(url).catch(() => undefined);
        return false;
      }
      if (!url.startsWith('http://') && !url.startsWith('https://')) return false;
      try {
        const host = new URL(url).host.toLowerCase();
        if (embedHostRef.current && host === embedHostRef.current) return true;
        if (allowedHosts.length > 0 && !allowedHosts.includes(host)) return false;
      } catch {
        return false;
      }
      return true;
    },
    [allowedHosts]
  );

  const triggerLabel = selected ? selected.name : t('bi.selectReport');
  const initialListLoading = entryListLoading && entryList.length === 0;
  const showListError = entryListError && !selected;
  const showPlaceholder =
    !selected &&
    !webViewLoading &&
    !webViewError &&
    !initialListLoading &&
    !showListError;

  const handleWebViewMessage = useCallback(
    (e: { nativeEvent: { data?: string } }) => {
      try {
        const data = JSON.parse(e.nativeEvent.data ?? '{}');
        if (data?.type === 'dataease-ready') {
          setReady();
          return;
        }
        if (__DEV__ && data?.type === 'cmd-r-reload') DevSettings.reload?.();
      } catch {}
    },
    [setReady]
  );

  return (
    <View style={styles.container}>
      {/* 触发区 - 与消息页「全部」相同样式 */}
      <View style={styles.triggerBar}>
        <Pressable
          style={styles.triggerCapsule}
          onPress={() => setSheetVisible(true)}
          android_ripple={{ color: 'rgba(0,0,0,0.06)' }}
        >
          <Text
            style={[styles.triggerText, !selected && styles.triggerPlaceholder]}
            numberOfLines={1}
          >
            {triggerLabel}
          </Text>
          <IconFA
            name="angle-down"
            size={12}
            color={!selected ? TRIGGER_TEXT_COLOR : Theme.textPrimary}
            style={styles.triggerArrow}
          />
        </Pressable>
      </View>

      {/* 主内容区 */}
      <View style={styles.content}>
        {((initialListLoading || webViewLoading) || webViewSource) && (
          <Animated.View
            pointerEvents={overlayBlocksTouches ? 'auto' : 'none'}
            style={[
              styles.center,
              styles.loadingOverlay,
              webViewSource && { opacity: overlayOpacity },
            ]}
          >
            <ActivityIndicator size="large" color={Theme.primary} />
            <Text style={styles.hint}>{t('bi.loading')}</Text>
          </Animated.View>
        )}
        {webViewError && (
          <View style={styles.center}>
            <Text style={styles.errorTitle}>{t('bi.loadFailed')}</Text>
            <Text style={styles.errorSub}>{webViewError}</Text>
            <Pressable style={styles.retryBtn} onPress={() => selected && loadEmbed(selected)}>
              <Text style={styles.retryText}>{t('bi.retry')}</Text>
            </Pressable>
          </View>
        )}
        {showListError && (
          <View style={styles.center}>
            <Text style={styles.errorSub}>{entryListError}</Text>
            <Pressable style={styles.retryBtn} onPress={loadEntryList}>
              <Text style={styles.retryText}>{t('bi.retry')}</Text>
            </Pressable>
          </View>
        )}
        {showPlaceholder && (
          <View style={styles.center}>
            <Text style={styles.placeholderText}>{t('bi.selectAbove')}</Text>
          </View>
        )}
        {webViewSource && !webViewError && (
          <View style={styles.webviewWrap}>
            <WebView
              ref={webViewRef}
              key={`bi-webview-${webViewKeyRef.current}`}
              source={webViewSource}
              originWhitelist={['*']}
              mixedContentMode="compatibility"
              javaScriptEnabled
              domStorageEnabled
              onLoadEnd={() => {
                if (!fallbackReadyTimerRef.current) {
                  fallbackReadyTimerRef.current = setTimeout(setReady, 5500);
                }
              }}
              onShouldStartLoadWithRequest={onShouldStartLoadWithRequest}
              onMessage={handleWebViewMessage}
              style={styles.webview}
            />
          </View>
        )}
      </View>

      {/* Bottom Sheet */}
      <Modal
        visible={sheetVisible}
        transparent
        animationType="none"
        onRequestClose={() => setSheetVisible(false)}
      >
        <Pressable style={styles.sheetOverlay} onPress={() => setSheetVisible(false)}>
          <Pressable style={[styles.sheet, { height: sheetHeight }]} onPress={(ev) => ev.stopPropagation()}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>{t('bi.selectReportTitle')}</Text>
            <SafeTextInput
              style={styles.searchInput}
              placeholder={t('bi.searchPlaceholder')}
              placeholderTextColor={Theme.textSecondary}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {entryListLoading ? (
              <View style={styles.sheetLoading}>
                <ActivityIndicator size="small" color={Theme.primary} />
                <Text style={styles.sheetLoadingText}>{t('bi.loadingShort')}</Text>
              </View>
            ) : entryListError ? (
              <View style={styles.sheetEmpty}>
                <Text style={styles.sheetEmptyText}>{entryListError}</Text>
                <Pressable onPress={loadEntryList}>
                  <Text style={styles.sheetRetryText}>{t('bi.clickRetry')}</Text>
                </Pressable>
              </View>
            ) : filteredList.length === 0 ? (
              <View style={styles.sheetEmpty}>
                <Text style={styles.sheetEmptyText}>
                  {searchQuery.trim() ? t('bi.noMatch') : entryList.length === 0 ? t('bi.noReport') : t('bi.noMatch')}
                </Text>
              </View>
            ) : (
              <FlatList
                data={filteredList}
                keyExtractor={(item) => item.id}
                renderItem={({ item }) => (
                  <Pressable
                    style={styles.sheetItem}
                    onPress={() => onSelectEntry(item)}
                  >
                    <Text style={styles.sheetItemText}>{item.name}</Text>
                    {selected?.dvId === item.dvId && <Text style={styles.sheetItemCheck}>✓</Text>}
                  </Pressable>
                )}
              />
            )}
            {!entryListLoading && filteredList.length > 0 && (
              <Text style={styles.sheetFooter}>{t('bi.totalCount', { count: filteredList.length })}</Text>
            )}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  biUnavailable: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f7f8fa',
  },
  biUnavailableText: {
    fontSize: 15,
    color: '#909399',
  },
  triggerBar: {
    backgroundColor: FILTER_BG,
    paddingHorizontal: rpx(24),
    paddingVertical: rpx(6),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: FILTER_BORDER,
  },
  triggerCapsule: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: rpx(6),
    paddingHorizontal: rpx(18),
    minHeight: 32,
  },
  triggerText: {
    fontSize: 14,
    color: TRIGGER_TEXT_COLOR,
    fontWeight: '500',
  },
  triggerPlaceholder: {
    color: TRIGGER_TEXT_COLOR,
  },
  triggerArrow: {
    marginLeft: 4,
  },
  content: {
    flex: 1,
    position: 'relative',
    backgroundColor: Theme.bgPage,
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: Theme.bgPage,
    zIndex: 1,
  },
  webviewWrap: {
    flex: 1,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  hint: {
    marginTop: 10,
    color: Theme.textSecondary,
    fontSize: 14,
  },
  placeholderText: {
    color: Theme.textSecondary,
    fontSize: 14,
  },
  errorTitle: {
    fontSize: 16,
    color: Theme.textPrimary,
    fontWeight: '600',
  },
  errorSub: {
    marginTop: 8,
    color: Theme.textSecondary,
    fontSize: 13,
    textAlign: 'center',
  },
  retryBtn: {
    marginTop: 14,
    backgroundColor: Theme.primary,
    borderRadius: 6,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  retryText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  webview: {
    flex: 1,
    backgroundColor: '#0d1b2a',
  },
  sheetOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: Theme.bgWhite,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: Theme.border,
    marginTop: 8,
  },
  sheetTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: Theme.textPrimary,
    marginTop: 12,
  },
  searchInput: {
    marginTop: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: Theme.bgPage,
    borderRadius: 8,
    fontSize: 15,
    color: Theme.textPrimary,
  },
  sheetLoading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  sheetLoadingText: {
    marginTop: 8,
    color: Theme.textSecondary,
    fontSize: 14,
  },
  sheetEmpty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  sheetEmptyText: {
    color: Theme.textSecondary,
    fontSize: 14,
  },
  sheetRetryText: {
    marginTop: 8,
    color: Theme.primary,
    fontSize: 14,
  },
  sheetItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
  },
  sheetItemText: {
    fontSize: 15,
    color: Theme.textPrimary,
    flex: 1,
  },
  sheetItemCheck: {
    fontSize: 16,
    color: Theme.primary,
    marginLeft: 8,
  },
  sheetFooter: {
    marginTop: 8,
    fontSize: 12,
    color: Theme.textSecondary,
    textAlign: 'center',
  },
});
