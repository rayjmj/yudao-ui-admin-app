/**
 * expo-audio shim for HarmonyOS RNOH builds.
 */
function noop() {}

const Sound = {
  createAsync: async () => ({ sound: { playAsync: noop, stopAsync: noop, unloadAsync: noop, setPositionAsync: noop, getStatusAsync: async () => ({ isLoaded: false }) } }),
};

function useAudioPlayer() {
  return { play: noop, pause: noop, stop: noop, seekTo: noop, duration: 0, currentTime: 0, isPlaying: false };
}

function useAudioRecorder() {
  return { record: noop, stop: noop, getURI: () => null, prepareToRecordAsync: noop, startAsync: noop, stopAndUnloadAsync: noop };
}

const AudioModule = {
  setAudioModeAsync: noop,
  setIsEnabledAsync: noop,
};

const RecordingOptionsPresets = {
  HIGH_QUALITY: {},
};

module.exports = {
  Sound,
  useAudioPlayer,
  useAudioRecorder,
  AudioModule,
  RecordingOptionsPresets,
};
