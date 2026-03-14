/**
 * @livekit/react-native shim for HarmonyOS RNOH builds.
 * 鸿蒙使用 WebView H5 会议方案，无需原生 LiveKit SDK，提供空实现避免 Metro 解析失败。
 */
function useTracks() {
  return [];
}

function isTrackReference() {
  return false;
}

function registerGlobals() {}

const AudioSession = {
  configureAudio: async () => {},
};

const VideoTrack = () => null;

const LiveKitRoom = (props) => props.children ?? null;

module.exports = {
  useTracks,
  isTrackReference,
  registerGlobals,
  AudioSession,
  VideoTrack,
  LiveKitRoom,
};
