/**
 * 鸿蒙 RNOH 入口：裸 RN，不依赖 Expo。
 * 仅当 package.json 的 main 指向本文件时使用（即使用 package.harmony.json 安装后）。
 */

// Polyfill: Hermes on HarmonyOS 不支持 URLSearchParams
if (typeof globalThis.URLSearchParams === 'undefined' || !URLSearchParams.prototype.set) {
  globalThis.URLSearchParams = class URLSearchParams {
    _entries = [];
    constructor(init) {
      if (typeof init === 'string') {
        const s = init.startsWith('?') ? init.slice(1) : init;
        s.split('&').forEach((pair) => {
          const [k, ...rest] = pair.split('=');
          if (k) this._entries.push([decodeURIComponent(k), decodeURIComponent(rest.join('='))]);
        });
      } else if (init && typeof init === 'object') {
        Object.entries(init).forEach(([k, v]) => this._entries.push([k, String(v)]));
      }
    }
    set(key, value) {
      const idx = this._entries.findIndex(([k]) => k === key);
      if (idx >= 0) this._entries[idx] = [key, String(value)];
      else this._entries.push([key, String(value)]);
    }
    get(key) { const e = this._entries.find(([k]) => k === key); return e ? e[1] : null; }
    append(key, value) { this._entries.push([key, String(value)]); }
    delete(key) { this._entries = this._entries.filter(([k]) => k !== key); }
    has(key) { return this._entries.some(([k]) => k === key); }
    toString() { return this._entries.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&'); }
    forEach(cb) { this._entries.forEach(([k, v]) => cb(v, k, this)); }
    entries() { return this._entries[Symbol.iterator](); }
    keys() { return this._entries.map(([k]) => k)[Symbol.iterator](); }
    values() { return this._entries.map(([, v]) => v)[Symbol.iterator](); }
    [Symbol.iterator]() { return this.entries(); }
  };
}

import { AppRegistry } from 'react-native';
import App from './App.harmony';
const appName = require('./app.json').expo?.name || 'yudao-ui-admin-app';
AppRegistry.registerComponent(appName, () => App);
