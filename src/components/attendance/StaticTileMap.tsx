/**
 * 纯瓦片拼接地图组件
 * 国内：高德瓦片 + GCJ02（CDN 快速）
 * 海外 / iOS：OpenStreetMap 瓦片 + WGS84（全球可用，解决 iOS 空白）
 */
import React, { useMemo } from 'react';
import { StyleSheet, View, Dimensions } from 'react-native';
import { WebView } from 'react-native-webview';

type Props = {
  latitude: number;
  longitude: number;
  zoom?: number;
  width?: number;
  height?: number;
};

/** 粗略判断是否在中国境内（高德瓦片覆盖范围） */
function isInChina(lat: number, lng: number): boolean {
  return lat >= 18 && lat <= 54 && lng >= 73 && lng <= 135;
}

function wgs84ToGcj02(lat: number, lng: number): [number, number] {
  const a = 6378245.0;
  const ee = 0.00669342162296594323;
  let dLat = transformLat(lng - 105.0, lat - 35.0);
  let dLng = transformLng(lng - 105.0, lat - 35.0);
  const radLat = (lat / 180.0) * Math.PI;
  let magic = Math.sin(radLat);
  magic = 1 - ee * magic * magic;
  const sqrtMagic = Math.sqrt(magic);
  dLat = (dLat * 180.0) / (((a * (1 - ee)) / (magic * sqrtMagic)) * Math.PI);
  dLng = (dLng * 180.0) / ((a / sqrtMagic) * Math.cos(radLat) * Math.PI);
  return [lat + dLat, lng + dLng];
}

function transformLat(x: number, y: number): number {
  let ret = -100.0 + 2.0 * x + 3.0 * y + 0.2 * y * y + 0.1 * x * y + 0.2 * Math.sqrt(Math.abs(x));
  ret += ((20.0 * Math.sin(6.0 * x * Math.PI) + 20.0 * Math.sin(2.0 * x * Math.PI)) * 2.0) / 3.0;
  ret += ((20.0 * Math.sin(y * Math.PI) + 40.0 * Math.sin((y / 3.0) * Math.PI)) * 2.0) / 3.0;
  ret += ((160.0 * Math.sin((y / 12.0) * Math.PI) + 320 * Math.sin((y * Math.PI) / 30.0)) * 2.0) / 3.0;
  return ret;
}

function transformLng(x: number, y: number): number {
  let ret = 300.0 + x + 2.0 * y + 0.1 * x * x + 0.1 * x * y + 0.1 * Math.sqrt(Math.abs(x));
  ret += ((20.0 * Math.sin(6.0 * x * Math.PI) + 20.0 * Math.sin(2.0 * x * Math.PI)) * 2.0) / 3.0;
  ret += ((20.0 * Math.sin(x * Math.PI) + 40.0 * Math.sin((x / 3.0) * Math.PI)) * 2.0) / 3.0;
  ret += ((150.0 * Math.sin((x / 12.0) * Math.PI) + 300.0 * Math.sin((x / 30.0) * Math.PI)) * 2.0) / 3.0;
  return ret;
}

function buildTileHTML(wgsLat: number, wgsLng: number, zoom: number, w: number, h: number): string {
  const inChina = isInChina(wgsLat, wgsLng);
  const [lat, lng] = inChina ? wgs84ToGcj02(wgsLat, wgsLng) : [wgsLat, wgsLng];

  const n = Math.pow(2, zoom);
  const xExact = ((lng + 180) / 360) * n;
  const latRad = (lat * Math.PI) / 180;
  const yExact = ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;

  const tileX = Math.floor(xExact);
  const tileY = Math.floor(yExact);

  const TILE = 256;
  const cols = Math.ceil(w / TILE) + 2;
  const rows = Math.ceil(h / TILE) + 2;

  const offsetX = Math.round((xExact - tileX) * TILE);
  const offsetY = Math.round((yExact - tileY) * TILE);

  const startCol = tileX - Math.floor(cols / 2);
  const startRow = tileY - Math.floor(rows / 2);

  const originX = w / 2 - (tileX - startCol) * TILE - offsetX;
  const originY = h / 2 - (tileY - startRow) * TILE - offsetY;

  let imgs = '';
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const tx = ((startCol + c) % n + n) % n;
      const ty = startRow + r;
      if (ty < 0 || ty >= n) continue;
      const left = originX + c * TILE;
      const top = originY + r * TILE;
      const url = inChina
        ? `https://wprd0${((tx + ty) % 4) + 1}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=7&x=${tx}&y=${ty}&z=${zoom}`
        : `https://tile.openstreetmap.org/${zoom}/${tx}/${ty}.png`;
      imgs += `<img src="${url}" style="position:absolute;left:${left}px;top:${top}px;width:${TILE}px;height:${TILE}px;" onerror="this.style.background='#E8EDF2'">`;
    }
  }

  const cx = w / 2;
  const cy = h / 2;

  const html = `<!DOCTYPE html>
<html><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<style>
*{margin:0;padding:0}
html,body{width:100%;height:100%;overflow:hidden;background:#E8EDF2;-webkit-user-select:none;user-select:none}
#m{position:relative;width:${w}px;height:${h}px;overflow:hidden}
#m img{display:block;border:0;pointer-events:none}
@keyframes pulse{0%{transform:scale(1);opacity:.35}70%{transform:scale(2.2);opacity:0}100%{transform:scale(2.2);opacity:0}}
.pin{position:absolute;left:${cx}px;top:${cy}px;z-index:10;transform:translate(-50%,-50%)}
.pin-dot{width:16px;height:16px;border-radius:50%;background:#1E6FFF;border:3px solid #fff;box-shadow:0 1px 6px rgba(30,111,255,0.5)}
.pin-pulse{position:absolute;left:50%;top:50%;width:16px;height:16px;margin:-8px 0 0 -8px;border-radius:50%;background:rgba(30,111,255,0.35);animation:pulse 2s ease-out infinite}
.pin-ring{position:absolute;left:${cx}px;top:${cy}px;width:52px;height:52px;margin:-26px 0 0 -26px;border-radius:50%;background:rgba(30,111,255,0.08);border:1px solid rgba(30,111,255,0.12);z-index:9}
.grad{position:absolute;left:0;bottom:0;right:0;height:40px;background:linear-gradient(transparent,rgba(232,237,242,0.5));z-index:8;pointer-events:none}
</style>
</head>
<body><div id="m">${imgs}<div class="pin-ring"></div><div class="pin"><div class="pin-pulse"></div><div class="pin-dot"></div></div><div class="grad"></div></div></body></html>`;
  return html;
}

export function StaticTileMap({
  latitude,
  longitude,
  zoom = 16,
  width,
  height,
}: Props) {
  const w = width ?? Dimensions.get('window').width;
  const h = height ?? 200;

  const { html, baseUrl } = useMemo(() => {
    const inChina = isInChina(latitude, longitude);
    return {
      html: buildTileHTML(latitude, longitude, zoom, w, h),
      baseUrl: inChina ? 'https://is.autonavi.com/' : 'https://tile.openstreetmap.org/',
    };
  }, [latitude, longitude, zoom, w, h]);

  const containerStyle = useMemo(
    () => [styles.container, { width: w, height: h }],
    [w, h],
  );

  return (
    <View style={containerStyle}>
      <WebView
        source={{ html, baseUrl }}
        style={StyleSheet.absoluteFill}
        scrollEnabled={false}
        bounces={false}
        overScrollMode="never"
        javaScriptEnabled={false}
        originWhitelist={['*']}
        mixedContentMode="compatibility"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    height: 200,
    overflow: 'hidden',
    backgroundColor: '#E8EDF2',
    borderRadius: 8,
  },
});
