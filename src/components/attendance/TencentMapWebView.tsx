/**
 * 腾讯地图 WebView 组件（打卡页用）
 * 使用腾讯位置服务 JavaScript API GL，展示效果与腾讯地图一致
 * 需在 config 中配置 TENCENT_MAP_KEY（或 EXPO_PUBLIC_TENCENT_MAP_KEY）
 *
 * 若地图空白：请在腾讯控制台将该 Key 的校验方式改为「域名白名单」（不要用签名校验），
 * 详见 docs/TENCENT_MAP_KEY.md
 */
import React, { useMemo, useRef, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';

export type TencentMapCenter = { lat: number; lng: number };
export type TencentMapLocation = { id: number; name: string; latitude: number; longitude: number };

type Props = {
  mapKey: string;
  center: TencentMapCenter;
  userLocation: TencentMapCenter | null;
  locations: TencentMapLocation[];
  style?: { width?: number; height: number };
  /** 地图加载失败时回调（如 Key 校验方式为签名校验会导致失败，应改为域名白名单） */
  onLoadFailure?: () => void;
};

function escapeHtmlAttr(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

const TENCENT_MAP_HTML_TEMPLATE = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body { width: 100%; height: 100%; }
    #container { width: 100%; height: 100%; }
  </style>
</head>
<body>
  <div id="container"></div>
  <div id="config" data-config="" style="display:none;"></div>
  <script>
    function outOfChina(lng, lat) {
      return (lng < 72.004 || lng > 137.8347) || (lat < 0.8293 || lat > 55.8271);
    }
    function transformLat(lng, lat) {
      var PI = 3.14159265358979324;
      var ret = -100.0 + 2.0 * lng + 3.0 * lat + 0.2 * lat * lat + 0.1 * lng * lat + 0.2 * Math.sqrt(Math.abs(lng));
      ret += (20.0 * Math.sin(6.0 * lng * PI) + 20.0 * Math.sin(2.0 * lng * PI)) * 2.0 / 3.0;
      ret += (20.0 * Math.sin(lat * PI) + 40.0 * Math.sin(lat / 3.0 * PI)) * 2.0 / 3.0;
      ret += (160.0 * Math.sin(lat / 12.0 * PI) + 320 * Math.sin(lat * PI / 30.0)) * 2.0 / 3.0;
      return ret;
    }
    function transformLng(lng, lat) {
      var PI = 3.14159265358979324;
      var ret = 300.0 + lng + 2.0 * lat + 0.1 * lng * lng + 0.1 * lng * lat + 0.1 * Math.sqrt(Math.abs(lng));
      ret += (20.0 * Math.sin(6.0 * lng * PI) + 20.0 * Math.sin(2.0 * lng * PI)) * 2.0 / 3.0;
      ret += (20.0 * Math.sin(lng * PI) + 40.0 * Math.sin(lng / 3.0 * PI)) * 2.0 / 3.0;
      ret += (150.0 * Math.sin(lng / 12.0 * PI) + 300.0 * Math.sin(lng / 30.0 * PI)) * 2.0 / 3.0;
      return ret;
    }
    function wgs84ToGcj02(lng, lat) {
      var PI = 3.14159265358979324;
      var a = 6378245.0, ee = 0.00669342162296594323;
      if (outOfChina(lng, lat)) return [lng, lat];
      var dlat = transformLat(lng - 105.0, lat - 35.0);
      var dlng = transformLng(lng - 105.0, lat - 35.0);
      var radlat = lat / 180.0 * PI;
      var magic = Math.sin(radlat);
      magic = 1 - ee * magic * magic;
      var sqrtmagic = Math.sqrt(magic);
      dlat = (dlat * 180.0) / ((a * (1 - ee)) / (magic * sqrtmagic) * PI);
      dlng = (dlng * 180.0) / (a / sqrtmagic * Math.cos(radlat) * PI);
      return [lng + dlng, lat + dlat];
    }
    function initMap() {
      var el = document.getElementById('config');
      if (!el || !el.getAttribute('data-config')) return;
      var config;
      try { config = JSON.parse(el.getAttribute('data-config')); } catch (e) { return; }
      var key = config.key;
      if (!key) return;
      var script = document.createElement('script');
      script.charset = 'utf-8';
      script.src = 'https://map.qq.com/api/gljs?v=1.exp&key=' + encodeURIComponent(key);
      script.onerror = function() {
        try {
          if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
            window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'mapReady', ok: false }));
          }
        } catch (e) {}
      };
      script.onload = function() {
        if (typeof TMap === 'undefined') {
          try {
            if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
              window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'mapReady', ok: false }));
            }
          } catch (e) {}
          return;
        }
        var center = config.center;
        var userLoc = config.userLocation;
        var locations = config.locations || [];
        var gcjCenter = center ? wgs84ToGcj02(center.lng, center.lat) : [116.307484, 39.98412];
        var centerLat = gcjCenter[1], centerLng = gcjCenter[0];
        var map = new TMap.Map(document.getElementById('container'), {
          center: new TMap.LatLng(centerLat, centerLng),
          zoom: 15,
          pitch: 0,
          rotation: 0
        });
        var geometries = [];
        if (userLoc && userLoc.lat && userLoc.lng) {
          var u = wgs84ToGcj02(userLoc.lng, userLoc.lat);
          geometries.push({
            id: 'user',
            styleId: 'user',
            position: new TMap.LatLng(u[1], u[0]),
            properties: { title: '当前定位' }
          });
        }
        locations.forEach(function(loc, i) {
          var g = wgs84ToGcj02(loc.longitude, loc.latitude);
          geometries.push({
            id: 'loc-' + (loc.id || i),
            styleId: 'pin',
            position: new TMap.LatLng(g[1], g[0]),
            properties: { title: loc.name || '打卡地点' }
          });
        });
        if (geometries.length > 0) {
          new TMap.MultiMarker({
            map: map,
            styles: {
              user: new TMap.MarkerStyle({
                width: 36,
                height: 36,
                anchor: { x: 18, y: 36 },
                src: 'https://mapapi.qq.com/web/lbs/javascriptGL/demo/img/player.png'
              }),
              pin: new TMap.MarkerStyle({
                width: 28,
                height: 36,
                anchor: { x: 14, y: 36 },
                src: 'https://mapapi.qq.com/web/lbs/javascriptGL/demo/img/defaultMarker.png'
              })
            },
            geometries: geometries
          });
        }
        try {
          if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
            window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'mapReady', ok: true }));
          }
        } catch (e) {}
      };
      document.head.appendChild(script);
    }
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initMap);
    } else {
      initMap();
    }
  </script>
</body>
</html>
`;

export function TencentMapWebView({ mapKey, center, userLocation, locations, style: styleProp, onLoadFailure }: Props) {
  const html = useMemo(() => {
    const config = {
      key: mapKey,
      center: center ? { lat: center.lat, lng: center.lng } : null,
      userLocation: userLocation ? { lat: userLocation.lat, lng: userLocation.lng } : null,
      locations: locations.map((loc) => ({
        id: loc.id,
        name: loc.name,
        latitude: loc.latitude,
        longitude: loc.longitude,
      })),
    };
    const escaped = escapeHtmlAttr(JSON.stringify(config));
    return TENCENT_MAP_HTML_TEMPLATE.replace(
      '<div id="config" data-config=""',
      '<div id="config" data-config="' + escaped + '"'
    );
  }, [mapKey, center?.lat, center?.lng, userLocation?.lat, userLocation?.lng, locations]);

  const containerStyle = useMemo(
    () => [
      styles.container,
      styleProp?.height !== undefined && { height: styleProp.height },
      styleProp?.width !== undefined && { width: styleProp.width },
    ],
    [styleProp?.height, styleProp?.width]
  );

  const loadedRef = useRef(false);
  const failureReportedRef = useRef(false);

  useEffect(() => {
    if (!onLoadFailure) return;
    const t = setTimeout(() => {
      if (loadedRef.current || failureReportedRef.current) return;
      failureReportedRef.current = true;
      onLoadFailure();
    }, 5000);
    return () => clearTimeout(t);
  }, [onLoadFailure]);

  const handleMessage = React.useCallback(
    (e: { nativeEvent: { data: string } }) => {
      try {
        const msg = JSON.parse(e.nativeEvent.data);
        if (msg?.type !== 'mapReady') return;
        if (msg.ok === true) loadedRef.current = true;
        if (msg.ok === false && onLoadFailure && !failureReportedRef.current) {
          failureReportedRef.current = true;
          onLoadFailure();
        }
      } catch (_) {}
    },
    [onLoadFailure]
  );

  const handleHttpError = React.useCallback(
    (e: { nativeEvent: { statusCode: number } }) => {
      if (e.nativeEvent.statusCode >= 400 && onLoadFailure && !failureReportedRef.current) {
        failureReportedRef.current = true;
        onLoadFailure();
      }
    },
    [onLoadFailure]
  );

  return (
    <View style={containerStyle}>
      <WebView
        source={{
          html,
          baseUrl: 'https://map.qq.com/',
        }}
        style={StyleSheet.absoluteFill}
        scrollEnabled={false}
        bounces={false}
        overScrollMode="never"
        javaScriptEnabled
        originWhitelist={['*']}
        mixedContentMode="compatibility"
        onMessage={handleMessage}
        onHttpError={handleHttpError}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    height: 220,
    overflow: 'hidden',
  },
});
