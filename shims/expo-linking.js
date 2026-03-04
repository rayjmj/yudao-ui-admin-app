/**
 * expo-linking shim for HarmonyOS RNOH builds.
 * 提供 createURL 等，与 app.config.js 的 scheme 一致。
 */
const SCHEME = 'yudaouiadminapp';

function createURL(path, params) {
  const base = `${SCHEME}://${path}`;
  if (!params || Object.keys(params).length === 0) return base;
  const search = new URLSearchParams(params).toString();
  return search ? `${base}?${search}` : base;
}

module.exports = {
  createURL,
  parse: (url) => {
    try {
      const u = new URL(url);
      if (u.protocol !== `${SCHEME}:`) return null;
      return { path: u.pathname.slice(1) || '', queryParams: Object.fromEntries(u.searchParams) };
    } catch {
      return null;
    }
  },
};
