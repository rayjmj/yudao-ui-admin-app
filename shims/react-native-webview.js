/**
 * Harmony shim: react-native-webview
 * 轻量 HTML→RN 渲染器，支持富文本、图片预览缩放、视频播放。
 */
var React = require('react');
var RN = require('react-native');
var View = RN.View;
var Text = RN.Text;
var ScrollView = RN.ScrollView;
var Image = RN.Image;
var Linking = RN.Linking;
var StyleSheet = RN.StyleSheet;
var Pressable = RN.Pressable;
var Modal = RN.Modal;
var Animated = RN.Animated;
var Dimensions = RN.Dimensions;

/* ── HTML 解析 ── */

var SELF_CLOSING = { br: 1, hr: 1, img: 1, input: 1, meta: 1, link: 1, col: 1 };

function decodeEntities(s) {
  return s
    .replace(/&nbsp;/gi, ' ')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#(\d+);/g, function (_, n) { return String.fromCharCode(Number(n)); })
    .replace(/&#x([0-9a-fA-F]+);/g, function (_, h) { return String.fromCharCode(parseInt(h, 16)); });
}

function parseAttrs(s) {
  var attrs = {};
  if (!s) return attrs;
  var re = /(\w[\w-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|(\S+)))?/g;
  var m;
  while ((m = re.exec(s)) !== null) {
    attrs[m[1].toLowerCase()] = m[2] !== undefined ? m[2] : m[3] !== undefined ? m[3] : m[4] || '';
  }
  return attrs;
}

function parseHTML(html) {
  var pos = 0;
  var len = html.length;
  function parseNodes(stopTag) {
    var nodes = [];
    while (pos < len) {
      if (html[pos] === '<') {
        if (html[pos + 1] === '/') {
          var closeMatch = html.substring(pos).match(/^<\/(\w+)\s*>/);
          if (closeMatch) {
            pos += closeMatch[0].length;
            if (stopTag && closeMatch[1].toLowerCase() === stopTag) break;
            continue;
          }
          pos++;
          continue;
        }
        if (html.substring(pos, pos + 4) === '<!--') {
          var ce = html.indexOf('-->', pos + 4);
          pos = ce === -1 ? len : ce + 3;
          continue;
        }
        var tagMatch = html.substring(pos).match(/^<(\w+)((?:\s+[\s\S]*?)?)(\/?)\s*>/);
        if (!tagMatch) { pos++; continue; }
        var tag = tagMatch[1].toLowerCase();
        var rawAttrs = tagMatch[2];
        pos += tagMatch[0].length;
        if (tag === 'style' || tag === 'script') {
          var endTag = html.indexOf('</' + tag, pos);
          pos = endTag === -1 ? len : html.indexOf('>', endTag) + 1;
          continue;
        }
        var selfClose = !!tagMatch[3] || !!SELF_CLOSING[tag];
        var children = [];
        if (!selfClose) children = parseNodes(tag);
        nodes.push({ t: tag, a: parseAttrs(rawAttrs), c: children });
      } else {
        var next = html.indexOf('<', pos);
        var text = next === -1 ? html.substring(pos) : html.substring(pos, next);
        pos = next === -1 ? len : next;
        var decoded = decodeEntities(text);
        if (decoded) nodes.push({ t: '#text', v: decoded });
      }
    }
    return nodes;
  }
  return parseNodes(null);
}

function getStyleAttr(attrs) {
  if (!attrs || !attrs.style) return {};
  var s = {};
  attrs.style.split(';').forEach(function (pair) {
    var parts = pair.split(':');
    if (parts.length < 2) return;
    var k = parts[0].trim();
    var v = parts.slice(1).join(':').trim();
    if (k === 'color') s.color = v;
    if (k === 'font-size') { var n = parseInt(v); if (n) s.fontSize = n; }
    if (k === 'font-weight' && (v === 'bold' || v === '700' || v === '600')) s.fontWeight = 'bold';
    if (k === 'font-style' && v === 'italic') s.fontStyle = 'italic';
    if (k === 'text-decoration' || k === 'text-decoration-line') {
      if (v.indexOf('underline') !== -1) s.textDecorationLine = 'underline';
      if (v.indexOf('line-through') !== -1) s.textDecorationLine = 'line-through';
    }
    if (k === 'text-align') s.textAlign = v;
    if (k === 'background-color' || k === 'background') s.backgroundColor = v;
  });
  return s;
}

function isInlineTag(tag) {
  return { a: 1, b: 1, strong: 1, i: 1, em: 1, u: 1, s: 1, del: 1, strike: 1, span: 1, sub: 1, sup: 1, code: 1, '#text': 1 }[tag];
}

function hasOnlyInlineChildren(nodes) {
  for (var i = 0; i < nodes.length; i++) {
    if (!isInlineTag(nodes[i].t)) return false;
  }
  return true;
}

var keyCounter = 0;
function nextKey() { return 'hw' + (++keyCounter); }

function collectText(nodes) {
  var out = '';
  for (var i = 0; i < nodes.length; i++) {
    var n = nodes[i];
    if (n.t === '#text') out += n.v;
    else if (n.t === 'br') out += '\n';
    else if (n.c) out += collectText(n.c);
  }
  return out;
}

/* ── 渲染 ── */

function renderInline(nodes) {
  var parts = [];
  for (var i = 0; i < nodes.length; i++) {
    var n = nodes[i];
    var k = nextKey();
    if (n.t === '#text') {
      parts.push(React.createElement(Text, { key: k }, n.v));
    } else if (n.t === 'br') {
      parts.push(React.createElement(Text, { key: k }, '\n'));
    } else if (n.t === 'b' || n.t === 'strong') {
      parts.push(React.createElement(Text, { key: k, style: { fontWeight: 'bold' } }, renderInline(n.c)));
    } else if (n.t === 'i' || n.t === 'em') {
      parts.push(React.createElement(Text, { key: k, style: { fontStyle: 'italic' } }, renderInline(n.c)));
    } else if (n.t === 'u') {
      parts.push(React.createElement(Text, { key: k, style: { textDecorationLine: 'underline' } }, renderInline(n.c)));
    } else if (n.t === 's' || n.t === 'del' || n.t === 'strike') {
      parts.push(React.createElement(Text, { key: k, style: { textDecorationLine: 'line-through' } }, renderInline(n.c)));
    } else if (n.t === 'code') {
      parts.push(React.createElement(Text, { key: k, style: hs.inlineCode }, renderInline(n.c)));
    } else if (n.t === 'a') {
      var href = (n.a && n.a.href) || '';
      parts.push(React.createElement(Text, {
        key: k, style: hs.link,
        onPress: href ? (function (u) { return function () { Linking.openURL(u); }; })(href) : undefined,
      }, renderInline(n.c)));
    } else if (n.t === 'span') {
      var sty = getStyleAttr(n.a);
      parts.push(React.createElement(Text, { key: k, style: Object.keys(sty).length ? sty : undefined }, renderInline(n.c)));
    } else if (n.t === 'sub' || n.t === 'sup') {
      parts.push(React.createElement(Text, { key: k, style: { fontSize: 10 } }, renderInline(n.c)));
    } else {
      parts.push(React.createElement(Text, { key: k }, renderInline(n.c)));
    }
  }
  return parts;
}

function renderBlock(nodes, ctx) {
  var elements = [];
  for (var i = 0; i < nodes.length; i++) {
    var n = nodes[i];
    var k = nextKey();

    if (n.t === '#text') {
      var trimmed = n.v.replace(/\s+/g, ' ');
      if (trimmed.trim()) elements.push(React.createElement(Text, { key: k, style: hs.body }, trimmed));
      continue;
    }
    if (n.t === 'br') { elements.push(React.createElement(View, { key: k, style: { height: 4 } })); continue; }
    if (n.t === 'hr') { elements.push(React.createElement(View, { key: k, style: hs.hr })); continue; }

    if (n.t === 'img') {
      var src = (n.a && (n.a.src || n.a['data-src'])) || '';
      if (src) {
        var w = parseInt(n.a.width) || 0;
        var h = parseInt(n.a.height) || 0;
        var imgStyle = w && h ? { width: '100%', aspectRatio: w / h } : { width: '100%', minHeight: 120 };
        elements.push(
          React.createElement(Pressable, {
            key: k, style: hs.imgWrap,
            onPress: (function (u) { return function () { ctx.onImagePress(u); }; })(src),
          },
            React.createElement(Image, { source: { uri: src }, style: [hs.img, imgStyle], resizeMode: 'contain' })
          )
        );
      }
      continue;
    }

    if (n.t === 'video') {
      var videoSrc = (n.a && n.a.src) || '';
      var poster = (n.a && n.a.poster) || '';
      if (!videoSrc && n.c) {
        for (var si = 0; si < n.c.length; si++) {
          if (n.c[si].t === 'source' && n.c[si].a && n.c[si].a.src) { videoSrc = n.c[si].a.src; break; }
        }
      }
      elements.push(
        React.createElement(Pressable, {
          key: k, style: hs.videoWrap,
          onPress: (function (u, p) { return function () { ctx.onVideoPress(u, p); }; })(videoSrc, poster),
        },
          poster
            ? React.createElement(Image, { source: { uri: poster }, style: hs.videoPoster, resizeMode: 'cover' })
            : React.createElement(View, { style: hs.videoPosterPlaceholder }),
          React.createElement(View, { style: hs.playOverlay },
            React.createElement(View, { style: hs.playCircle },
              React.createElement(Text, { style: hs.playIcon }, '▶')
            )
          )
        )
      );
      continue;
    }

    var textAlign = getStyleAttr(n.a).textAlign;
    var blockTextStyle = textAlign ? { textAlign: textAlign } : undefined;

    if (n.t === 'div') {
      var cls = (n.a && n.a['class']) || '';
      if (cls === 'title') {
        elements.push(React.createElement(Text, { key: k, style: hs.title }, collectText(n.c)));
      } else if (cls === 'meta') {
        elements.push(React.createElement(Text, { key: k, style: hs.meta }, collectText(n.c)));
      } else if (cls === 'body') {
        elements.push(React.createElement(View, { key: k, style: hs.bodyWrap }, renderBlock(n.c, ctx)));
      } else if (hasOnlyInlineChildren(n.c)) {
        elements.push(React.createElement(Text, { key: k, style: [hs.body, blockTextStyle] }, renderInline(n.c)));
      } else {
        elements.push(React.createElement(View, { key: k }, renderBlock(n.c, ctx)));
      }
      continue;
    }

    if (n.t === 'p') {
      if (n.c.length === 0) {
        elements.push(React.createElement(View, { key: k, style: { height: 12 } }));
      } else if (hasOnlyInlineChildren(n.c)) {
        elements.push(React.createElement(Text, { key: k, style: [hs.paragraph, blockTextStyle] }, renderInline(n.c)));
      } else {
        elements.push(React.createElement(View, { key: k, style: { marginVertical: 4 } }, renderBlock(n.c, ctx)));
      }
      continue;
    }

    if (n.t === 'h1') { elements.push(React.createElement(Text, { key: k, style: [hs.h1, blockTextStyle] }, renderInline(n.c))); continue; }
    if (n.t === 'h2') { elements.push(React.createElement(Text, { key: k, style: [hs.h2, blockTextStyle] }, renderInline(n.c))); continue; }
    if (n.t === 'h3' || n.t === 'h4' || n.t === 'h5' || n.t === 'h6') {
      elements.push(React.createElement(Text, { key: k, style: [hs.h3, blockTextStyle] }, renderInline(n.c)));
      continue;
    }

    if (n.t === 'blockquote') {
      elements.push(React.createElement(View, { key: k, style: hs.blockquote },
        hasOnlyInlineChildren(n.c)
          ? React.createElement(Text, { style: hs.blockquoteText }, renderInline(n.c))
          : renderBlock(n.c, ctx)
      ));
      continue;
    }

    if (n.t === 'pre') {
      elements.push(React.createElement(ScrollView, { key: k, horizontal: true, style: hs.pre },
        React.createElement(Text, { style: hs.preText }, collectText(n.c))
      ));
      continue;
    }

    if (n.t === 'ul') {
      var ulItems = n.c.filter(function (c) { return c.t === 'li'; });
      elements.push(React.createElement(View, { key: k, style: hs.list },
        ulItems.map(function (li, idx) {
          return React.createElement(View, { key: 'li' + idx, style: hs.listItem },
            React.createElement(Text, { style: hs.bullet }, '•  '),
            React.createElement(View, { style: { flex: 1 } },
              hasOnlyInlineChildren(li.c) ? React.createElement(Text, { style: hs.body }, renderInline(li.c)) : renderBlock(li.c, ctx)
            )
          );
        })
      ));
      continue;
    }

    if (n.t === 'ol') {
      var olItems = n.c.filter(function (c) { return c.t === 'li'; });
      elements.push(React.createElement(View, { key: k, style: hs.list },
        olItems.map(function (li, idx) {
          return React.createElement(View, { key: 'li' + idx, style: hs.listItem },
            React.createElement(Text, { style: hs.olNum }, (idx + 1) + '. '),
            React.createElement(View, { style: { flex: 1 } },
              hasOnlyInlineChildren(li.c) ? React.createElement(Text, { style: hs.body }, renderInline(li.c)) : renderBlock(li.c, ctx)
            )
          );
        })
      ));
      continue;
    }

    if (n.t === 'table') { elements.push(renderTable(n, k)); continue; }

    if (isInlineTag(n.t)) { elements.push(React.createElement(Text, { key: k, style: hs.body }, renderInline([n]))); continue; }

    if (n.c && n.c.length) {
      if (hasOnlyInlineChildren(n.c)) {
        elements.push(React.createElement(Text, { key: k, style: hs.body }, renderInline(n.c)));
      } else {
        elements.push(React.createElement(View, { key: k }, renderBlock(n.c, ctx)));
      }
    }
  }
  return elements;
}

function findAll(node, tag) {
  var result = [];
  if (!node.c) return result;
  for (var i = 0; i < node.c.length; i++) {
    if (node.c[i].t === tag) result.push(node.c[i]);
    else { var sub = findAll(node.c[i], tag); for (var j = 0; j < sub.length; j++) result.push(sub[j]); }
  }
  return result;
}

function renderTable(tableNode, key) {
  var rows = findAll(tableNode, 'tr');
  if (!rows.length) return React.createElement(View, { key: key });
  return React.createElement(View, { key: key, style: hs.table },
    rows.map(function (row, ri) {
      var cells = row.c ? row.c.filter(function (c) { return c.t === 'td' || c.t === 'th'; }) : [];
      var isHeader = cells.length > 0 && cells[0].t === 'th';
      return React.createElement(View, { key: 'tr' + ri, style: hs.tableRow },
        cells.map(function (cell, ci) {
          return React.createElement(View, {
            key: 'tc' + ci,
            style: [hs.tableCell, isHeader && hs.tableHeaderCell, ci > 0 && hs.tableCellBorderLeft],
          }, React.createElement(Text, { style: [hs.body, isHeader && { fontWeight: 'bold' }] }, renderInline(cell.c || [])));
        })
      );
    })
  );
}

/* ── 图片预览组件（双击缩放） ── */

function ImagePreview(props) {
  var uri = props.uri;
  var onClose = props.onClose;
  var dims = Dimensions.get('window');
  var scaleVal = React.useRef(new Animated.Value(1)).current;
  var isZoomed = React.useRef(false);
  var lastTap = React.useRef(0);

  var handleTap = function () {
    var now = Date.now();
    if (now - lastTap.current < 300) {
      isZoomed.current = !isZoomed.current;
      Animated.spring(scaleVal, {
        toValue: isZoomed.current ? 2.5 : 1,
        useNativeDriver: true,
        friction: 7,
      }).start();
      lastTap.current = 0;
    } else {
      lastTap.current = now;
    }
  };

  return React.createElement(Modal, {
    visible: true, transparent: true, animationType: 'fade',
    onRequestClose: onClose,
  },
    React.createElement(View, { style: ps.container },
      React.createElement(Pressable, { style: ps.closeBtn, onPress: onClose, hitSlop: 16 },
        React.createElement(Text, { style: ps.closeBtnText }, '✕')
      ),
      React.createElement(Text, { style: ps.hint }, '双击可放大 / 缩小'),
      React.createElement(Pressable, { style: ps.imageArea, onPress: handleTap },
        React.createElement(Animated.Image, {
          source: { uri: uri },
          style: { width: dims.width, height: dims.height * 0.72, transform: [{ scale: scaleVal }] },
          resizeMode: 'contain',
        })
      )
    )
  );
}

/* ── 获取原生音视频模块 ── */

var NativeAudioModule = null;
try {
  NativeAudioModule = RN.TurboModuleRegistry
    ? RN.TurboModuleRegistry.get('HarmonyAudioModule')
    : null;
  if (!NativeAudioModule && RN.NativeModules) {
    NativeAudioModule = RN.NativeModules.HarmonyAudioModule || null;
  }
} catch (_) {}

/* ── 视频预览组件（调用系统播放器） ── */

function VideoPreview(props) {
  var src = props.src;
  var poster = props.poster;
  var onClose = props.onClose;
  var dims = Dimensions.get('window');
  var statusState = React.useState('idle');
  var status = statusState[0];
  var setStatus = statusState[1];

  var handlePlay = function () {
    if (!src) {
      RN.Alert.alert('提示', '无法获取视频地址');
      return;
    }
    if (NativeAudioModule && typeof NativeAudioModule.openVideoPlayer === 'function') {
      setStatus('launching');
      NativeAudioModule.openVideoPlayer(src, function (err) {
        if (err) {
          setStatus('fallback');
          Linking.openURL(src).catch(function () {
            RN.Alert.alert('提示', '无法打开视频：' + err);
            setStatus('idle');
          });
        } else {
          setStatus('idle');
        }
      });
    } else {
      Linking.openURL(src).catch(function () {
        RN.Alert.alert('提示', '无法打开视频');
      });
    }
  };

  return React.createElement(Modal, {
    visible: true, transparent: true, animationType: 'fade',
    onRequestClose: onClose,
  },
    React.createElement(View, { style: vs.container },
      React.createElement(Pressable, { style: vs.closeBtn, onPress: onClose, hitSlop: 16 },
        React.createElement(Text, { style: vs.closeBtnText }, '✕')
      ),
      poster
        ? React.createElement(Image, {
            source: { uri: poster },
            style: { width: dims.width, height: dims.width * 0.5625 },
            resizeMode: 'cover',
          })
        : React.createElement(View, { style: { width: dims.width, height: dims.width * 0.5625, backgroundColor: '#1a1a1a' } }),
      React.createElement(View, { style: vs.infoArea },
        React.createElement(Pressable, { style: vs.playBigCircle, onPress: handlePlay },
          status === 'launching'
            ? React.createElement(RN.ActivityIndicator, { size: 'large', color: '#fff' })
            : React.createElement(Text, { style: vs.playBigIcon }, '▶')
        ),
        React.createElement(Text, { style: vs.tipText }, '点击播放视频')
      )
    )
  );
}

var vs = StyleSheet.create({
  container: { flex: 1, backgroundColor: 'rgba(0,0,0,0.95)', justifyContent: 'center', alignItems: 'center' },
  closeBtn: { position: 'absolute', top: 50, right: 20, zIndex: 10, width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center' },
  closeBtnText: { color: '#fff', fontSize: 18, fontWeight: '300' },
  infoArea: { marginTop: 32, alignItems: 'center', paddingHorizontal: 24 },
  playBigCircle: { width: 72, height: 72, borderRadius: 36, backgroundColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center', marginBottom: 20 },
  playBigIcon: { fontSize: 30, color: '#fff', marginLeft: 4 },
  tipText: { color: 'rgba(255,255,255,0.6)', fontSize: 14, textAlign: 'center' },
});

var ps = StyleSheet.create({
  container: { flex: 1, backgroundColor: 'rgba(0,0,0,0.95)', justifyContent: 'center', alignItems: 'center' },
  closeBtn: { position: 'absolute', top: 50, right: 20, zIndex: 10, width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center' },
  closeBtnText: { color: '#fff', fontSize: 18, fontWeight: '300' },
  hint: { position: 'absolute', bottom: 60, color: 'rgba(255,255,255,0.5)', fontSize: 13 },
  imageArea: { flex: 1, justifyContent: 'center', alignItems: 'center', width: '100%' },
});

/* ── HTML 内容组件（管理预览状态） ── */

function HtmlContent(props) {
  var htmlStr = props.html;
  var style = props.style;
  var onLoadEnd = props.onLoadEnd;
  var imgState = React.useState(null);
  var previewUri = imgState[0];
  var setPreviewUri = imgState[1];
  var vidState = React.useState(null);
  var videoInfo = vidState[0];
  var setVideoInfo = vidState[1];

  React.useEffect(function () {
    if (onLoadEnd) {
      var t = setTimeout(onLoadEnd, 50);
      return function () { clearTimeout(t); };
    }
  }, []);

  var ctx = React.useRef({
    onImagePress: function (uri) { setPreviewUri(uri); },
    onVideoPress: function (src, poster) {
      setVideoInfo({ src: src || '', poster: poster || '' });
    },
  }).current;

  keyCounter = 0;
  var bodyMatch = htmlStr.match(/<body[^>]*>([\s\S]*)<\/body>/i);
  var bodyHtml = bodyMatch ? bodyMatch[1] : htmlStr;
  var tree = parseHTML(bodyHtml);
  var rendered = renderBlock(tree, ctx);

  return React.createElement(View, { style: { flex: 1 } },
    React.createElement(ScrollView, {
      style: [{ flex: 1, backgroundColor: '#fff' }, style],
      contentContainerStyle: { paddingVertical: 12 },
    }, rendered),
    previewUri
      ? React.createElement(ImagePreview, { uri: previewUri, onClose: function () { setPreviewUri(null); } })
      : null,
    videoInfo
      ? React.createElement(VideoPreview, { src: videoInfo.src, poster: videoInfo.poster, onClose: function () { setVideoInfo(null); } })
      : null
  );
}

/* ── WebView 组件 ── */

var WebView = React.forwardRef(function WebView(props, ref) {
  var htmlContent = props.source && props.source.html ? props.source.html : null;

  React.useImperativeHandle(ref, function () {
    return {
      injectJavaScript: function () {},
      reload: function () {},
      goBack: function () {},
      goForward: function () {},
    };
  });

  if (htmlContent) {
    return React.createElement(HtmlContent, { html: htmlContent, style: props.style, onLoadEnd: props.onLoadEnd });
  }

  return React.createElement(
    View,
    { style: [{ flex: 1, backgroundColor: '#f0f0f0', justifyContent: 'center', alignItems: 'center' }, props.style] },
    React.createElement(Text, { style: { color: '#999', fontSize: 13 } }, 'WebView 暂不支持鸿蒙')
  );
});

/* ── 样式 ── */

var hs = StyleSheet.create({
  title: { fontSize: 22, fontWeight: '600', color: '#191919', marginBottom: 8, paddingHorizontal: 12 },
  meta: { fontSize: 14, color: '#888', marginBottom: 16, paddingHorizontal: 12 },
  bodyWrap: { paddingHorizontal: 12 },
  body: { fontSize: 16, lineHeight: 26, color: '#333' },
  paragraph: { fontSize: 16, lineHeight: 26, color: '#333', marginVertical: 4 },
  h1: { fontSize: 22, fontWeight: '600', color: '#191919', marginTop: 14, marginBottom: 6 },
  h2: { fontSize: 19, fontWeight: '600', color: '#191919', marginTop: 12, marginBottom: 5 },
  h3: { fontSize: 17, fontWeight: '600', color: '#191919', marginTop: 10, marginBottom: 4 },
  link: { color: '#409eff' },
  inlineCode: { backgroundColor: '#f5f5f5', fontSize: 14, fontFamily: 'monospace' },
  hr: { height: 1, backgroundColor: '#eee', marginVertical: 12 },
  imgWrap: { marginVertical: 6 },
  img: { borderRadius: 4 },
  videoWrap: { marginVertical: 8, borderRadius: 8, overflow: 'hidden', backgroundColor: '#000', height: 200 },
  videoPoster: { width: '100%', height: '100%' },
  videoPosterPlaceholder: { width: '100%', height: '100%', backgroundColor: '#1a1a1a' },
  playOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'center', alignItems: 'center' },
  playCircle: { width: 56, height: 56, borderRadius: 28, backgroundColor: 'rgba(255,255,255,0.85)', justifyContent: 'center', alignItems: 'center' },
  playIcon: { fontSize: 22, color: '#333', marginLeft: 4 },
  blockquote: { marginVertical: 6, paddingVertical: 8, paddingHorizontal: 12, borderLeftWidth: 4, borderLeftColor: '#ddd', backgroundColor: '#f8f8f8' },
  blockquoteText: { fontSize: 16, lineHeight: 26, color: '#555' },
  pre: { marginVertical: 6, padding: 10, backgroundColor: '#f5f5f5', borderRadius: 4 },
  preText: { fontSize: 14, fontFamily: 'monospace', color: '#333' },
  list: { marginVertical: 4, paddingLeft: 4 },
  listItem: { flexDirection: 'row', marginVertical: 2, alignItems: 'flex-start' },
  bullet: { fontSize: 16, lineHeight: 26, color: '#333', width: 20 },
  olNum: { fontSize: 16, lineHeight: 26, color: '#333', width: 24, textAlign: 'right', marginRight: 4 },
  table: { marginVertical: 8, borderWidth: 1, borderColor: '#ddd', borderRadius: 2, overflow: 'hidden' },
  tableRow: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: '#ddd' },
  tableCell: { flex: 1, padding: 8 },
  tableHeaderCell: { backgroundColor: '#f5f5f5' },
  tableCellBorderLeft: { borderLeftWidth: 1, borderLeftColor: '#ddd' },
});

module.exports = { WebView: WebView, default: WebView };
