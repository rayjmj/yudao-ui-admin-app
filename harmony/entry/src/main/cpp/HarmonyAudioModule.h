/**
 * HarmonyAudioModule — C++ ArkTSTurboModule 桥接，委托 ArkTS HarmonyAudioModule
 */
#pragma once

#include "RNOH/ArkTSTurboModule.h"

namespace rnoh {

class HarmonyAudioModule : public ArkTSTurboModule {
 public:
  HarmonyAudioModule(const ArkTSTurboModule::Context ctx, const std::string name);
};

}  // namespace rnoh
