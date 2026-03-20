/**
 * expo-audio shim for HarmonyOS — 对接 HarmonyAudioModule 原生 TurboModule
 * 提供真实的 AVRecorder 录音和 AVPlayer 播放能力。
 */
var React = require('react');
var RN = require('react-native');

var NativeAudio = null;
try {
  NativeAudio = RN.TurboModuleRegistry
    ? RN.TurboModuleRegistry.get('HarmonyAudioModule')
    : null;
  if (!NativeAudio && RN.NativeModules) {
    NativeAudio = RN.NativeModules.HarmonyAudioModule || null;
  }
} catch (_) {}

function noop() {}

/* ── 权限 ── */

function requestRecordingPermissionsAsync() {
  if (!NativeAudio) {
    return Promise.resolve({ granted: true, status: 'granted', canAskAgain: true, expires: 'never' });
  }
  if (typeof NativeAudio.requestMicPermission !== 'function') {
    // 原生模块存在但旧包体未实现录音桥接：勿调用 undefined，避免 Unhandled Rejection
    return Promise.resolve({ granted: true, status: 'granted', canAskAgain: true, expires: 'never' });
  }
  return new Promise(function (resolve) {
    NativeAudio.requestMicPermission(function (err, granted) {
      if (err || !granted) {
        resolve({ granted: false, status: 'denied', canAskAgain: true, expires: 'never' });
      } else {
        resolve({ granted: true, status: 'granted', canAskAgain: true, expires: 'never' });
      }
    });
  });
}

function setAudioModeAsync() {
  return Promise.resolve();
}

/* ── 录音 ── */

var RecordingPresets = { HIGH_QUALITY: {} };
var RecordingOptionsPresets = { HIGH_QUALITY: {} };

function useAudioRecorder(_preset) {
  var stateRef = React.useRef({
    uri: null,
    _recording: false,
    _startTime: 0,
    _durationMs: 0,
  });

  var recorder = React.useMemo(function () {
    return {
      prepareToRecordAsync: function () {
        if (!NativeAudio) return Promise.resolve();
        if (typeof NativeAudio.prepareRecorder !== 'function') {
          return Promise.reject(new Error('Native recording API unavailable'));
        }
        return new Promise(function (resolve, reject) {
          NativeAudio.prepareRecorder(function (err) {
            if (err) reject(new Error(err));
            else resolve();
          });
        });
      },

      record: function () {
        stateRef.current._recording = true;
        stateRef.current._startTime = Date.now();
        stateRef.current.uri = null;
        stateRef.current._durationMs = 0;
        if (NativeAudio && typeof NativeAudio.startRecording === 'function') {
          NativeAudio.startRecording(function (err) {
            if (err) {
              stateRef.current._recording = false;
            }
          });
        }
      },

      stop: function () {
        stateRef.current._recording = false;
        var elapsed = Date.now() - stateRef.current._startTime;
        var done = function (uri, durationMillis) {
          return {
            uri: uri != null ? uri : stateRef.current.uri,
            durationMillis: durationMillis != null && durationMillis > 0 ? durationMillis : stateRef.current._durationMs || elapsed,
          };
        };
        if (!NativeAudio || typeof NativeAudio.stopRecording !== 'function') {
          stateRef.current._durationMs = elapsed;
          return Promise.resolve(done(stateRef.current.uri, stateRef.current._durationMs));
        }
        return new Promise(function (resolve, reject) {
          NativeAudio.stopRecording(function (err, payload, legacyDuration) {
            var uri;
            var durationMs;
            if (!err && payload != null && typeof payload === 'string') {
              if (payload.charAt(0) === '{') {
                try {
                  var o = JSON.parse(payload);
                  uri = o.uri;
                  durationMs = typeof o.durationMs === 'number' ? o.durationMs : undefined;
                } catch (parseErr) {
                  /* fall through */
                }
              }
              if (uri == null && payload.indexOf('file://') === 0) {
                uri = payload;
                durationMs = typeof legacyDuration === 'number' ? legacyDuration : undefined;
              }
            }
            if (err) {
              stateRef.current._durationMs = elapsed;
              reject(new Error(err));
              return;
            }
            stateRef.current.uri = uri != null && uri !== '' ? uri : null;
            stateRef.current._durationMs = durationMs != null && durationMs > 0 ? durationMs : elapsed;
            resolve(done(stateRef.current.uri, stateRef.current._durationMs));
          });
        });
      },

      get uri() {
        return stateRef.current.uri;
      },

      _getState: function () {
        return stateRef.current;
      },
    };
  }, []);

  return recorder;
}

function useAudioRecorderState(recorder, intervalMs) {
  var interval = intervalMs || 500;
  var pair = React.useState({
    isRecording: false,
    durationMillis: 0,
    isDoneRecording: false,
  });
  var state = pair[0];
  var setState = pair[1];

  React.useEffect(
    function () {
      if (!recorder || !recorder._getState) return;
      var iv = setInterval(function () {
        var s = recorder._getState();
        if (s._recording && s._startTime > 0) {
          setState({
            isRecording: true,
            durationMillis: Date.now() - s._startTime,
            isDoneRecording: false,
          });
        } else {
          setState(function (prev) {
            if (prev.isRecording) {
              return {
                isRecording: false,
                durationMillis: s._durationMs || prev.durationMillis,
                isDoneRecording: true,
              };
            }
            return prev;
          });
        }
      }, interval);
      return function () {
        clearInterval(iv);
      };
    },
    [recorder, interval],
  );

  return state;
}

/* ── 播放 ── */

function createAudioPlayer(url) {
  var _playing = false;
  var _currentTime = 0;
  var _duration = 0;
  var _destroyed = false;
  var _listeners = {};
  var _pollTimer = null;

  function pollStatus() {
    if (_destroyed || !NativeAudio) return;
    if (typeof NativeAudio.getPlayerStatus === 'function') {
      NativeAudio.getPlayerStatus(function (_err, playing, currentTimeMs, durationMs, finished) {
        if (_destroyed) return;
        _playing = playing;
        _currentTime = (currentTimeMs || 0) / 1000;
        _duration = (durationMs || 0) / 1000;

        if (finished) {
          var cbs = _listeners['playbackStatusUpdate'];
          if (cbs) {
            cbs.forEach(function (cb) {
              try {
                cb({ didJustFinish: true, playing: false, currentTime: _currentTime });
              } catch (_) {}
            });
          }
        }
      });
    } else if (typeof NativeAudio.getState === 'function') {
      try {
        var s = NativeAudio.getState();
        _playing = s === 'playing';
        if (s === 'completed') {
          var cbs2 = _listeners['playbackStatusUpdate'];
          if (cbs2) {
            cbs2.forEach(function (cb2) {
              try {
                cb2({ didJustFinish: true, playing: false, currentTime: _currentTime });
              } catch (_) {}
            });
          }
        }
      } catch (_) {}
    }
    _pollTimer = setTimeout(pollStatus, 120);
  }

  if (NativeAudio) {
    if (typeof NativeAudio.startPlayer === 'function') {
      NativeAudio.startPlayer(url, function () {});
    } else if (typeof NativeAudio.play === 'function') {
      try {
        NativeAudio.play(url);
      } catch (_) {}
    }
  }
  pollStatus();

  return {
    play: function () {
      // AVPlayer auto-plays on creation (prepared → play), no-op here
    },

    stop: function () {
      _playing = false;
      if (!NativeAudio) return;
      if (typeof NativeAudio.stopPlayer === 'function') NativeAudio.stopPlayer(function () {});
      else if (typeof NativeAudio.stop === 'function') {
        try {
          NativeAudio.stop();
        } catch (_) {}
      }
    },

    remove: function () {
      _destroyed = true;
      _playing = false;
      if (_pollTimer) {
        clearTimeout(_pollTimer);
        _pollTimer = null;
      }
      if (!NativeAudio) return;
      if (typeof NativeAudio.releasePlayer === 'function') NativeAudio.releasePlayer(function () {});
      else if (typeof NativeAudio.release === 'function') {
        try {
          NativeAudio.release();
        } catch (_) {}
      }
    },

    get playing() {
      return _playing;
    },
    get currentTime() {
      return _currentTime;
    },
    get duration() {
      return _duration;
    },

    addListener: function (event, callback) {
      if (!_listeners[event]) _listeners[event] = [];
      _listeners[event].push(callback);
      return {
        remove: function () {
          _listeners[event] = (_listeners[event] || []).filter(function (cb) {
            return cb !== callback;
          });
        },
      };
    },
  };
}

/* ── 兼容 API（其他页面可能引用） ── */

var Sound = {
  createAsync: function () {
    return Promise.resolve({
      sound: {
        playAsync: noop,
        stopAsync: noop,
        unloadAsync: noop,
        setPositionAsync: noop,
        getStatusAsync: function () {
          return Promise.resolve({ isLoaded: false });
        },
      },
    });
  },
};

function useAudioPlayer() {
  return {
    play: noop,
    pause: noop,
    stop: noop,
    seekTo: noop,
    duration: 0,
    currentTime: 0,
    isPlaying: false,
  };
}

var AudioModule = {
  setAudioModeAsync: setAudioModeAsync,
  setIsEnabledAsync: noop,
};

module.exports = {
  Sound: Sound,
  useAudioPlayer: useAudioPlayer,
  useAudioRecorder: useAudioRecorder,
  useAudioRecorderState: useAudioRecorderState,
  createAudioPlayer: createAudioPlayer,
  setAudioModeAsync: setAudioModeAsync,
  requestRecordingPermissionsAsync: requestRecordingPermissionsAsync,
  AudioModule: AudioModule,
  RecordingPresets: RecordingPresets,
  RecordingOptionsPresets: RecordingOptionsPresets,
};
