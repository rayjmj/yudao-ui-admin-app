/**
 * HarmonyAudioModule — C++ ArkTSTurboModule 桥接
 */
#include "HarmonyAudioModule.h"

namespace rnoh {

HarmonyAudioModule::HarmonyAudioModule(const ArkTSTurboModule::Context ctx, const std::string name)
    : ArkTSTurboModule(ctx, name) {
  methodMap_ = {
      // 新实现（Promise 风格）
      ARK_METHOD_METADATA(play, 1),
      ARK_METHOD_METADATA(pause, 0),
      ARK_METHOD_METADATA(stop, 0),
      ARK_METHOD_METADATA(release, 0),
      ARK_METHOD_METADATA(getState, 0),

      // JS 侧兼容接口（callback 风格）
      ARK_METHOD_METADATA(startPlayer, 2),
      ARK_METHOD_METADATA(stopPlayer, 1),
      ARK_METHOD_METADATA(releasePlayer, 1),
      ARK_METHOD_METADATA(pausePlayer, 1),
      ARK_METHOD_METADATA(resumePlayer, 1),
      ARK_METHOD_METADATA(getPlayerStatus, 1),

      // 语音录制（shims/expo-audio.js）
      ARK_METHOD_METADATA(requestMicPermission, 1),
      ARK_METHOD_METADATA(prepareRecorder, 1),
      ARK_METHOD_METADATA(startRecording, 1),
      ARK_METHOD_METADATA(stopRecording, 1),
  };
}

}  // namespace rnoh
