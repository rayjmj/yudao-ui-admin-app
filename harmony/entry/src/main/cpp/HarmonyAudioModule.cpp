/**
 * HarmonyAudioModule — C++ ArkTSTurboModule 桥接
 */
#include "HarmonyAudioModule.h"

namespace rnoh {

HarmonyAudioModule::HarmonyAudioModule(const ArkTSTurboModule::Context ctx, const std::string name)
    : ArkTSTurboModule(ctx, name) {
  methodMap_ = {
      ARK_METHOD_METADATA(play, 1),
      ARK_METHOD_METADATA(pause, 0),
      ARK_METHOD_METADATA(stop, 0),
      ARK_METHOD_METADATA(release, 0),
      ARK_METHOD_METADATA(getState, 0),
  };
}

}  // namespace rnoh
