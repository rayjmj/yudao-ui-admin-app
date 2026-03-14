/**
 * livekit-client shim for HarmonyOS RNOH builds.
 * 鸿蒙使用 WebView H5 会议方案，无需原生 LiveKit SDK，提供最小 stub 避免 Metro 解析失败。
 */
const Track = {
  Source: {
    Camera: 'camera',
    ScreenShare: 'screen_share',
  },
};

const RoomEvent = {
  Disconnect: 'disconnect',
};

const DisconnectReason = {};

const ConnectionQuality = {};

class Room {
  constructor() {
    this.state = 'disconnected';
    this.localParticipant = null;
    this.remoteParticipants = new Map();
  }
  disconnect() {
    return Promise.resolve();
  }
}

module.exports = {
  Track,
  RoomEvent,
  DisconnectReason,
  ConnectionQuality,
  Room,
};
