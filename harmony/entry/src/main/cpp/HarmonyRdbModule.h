/**
 * HarmonyRdbModule — C++ ArkTSTurboModule bridge for RDB Store
 */
#pragma once

#include "RNOH/ArkTSTurboModule.h"

namespace rnoh {

class HarmonyRdbModule : public ArkTSTurboModule {
 public:
  HarmonyRdbModule(const ArkTSTurboModule::Context ctx, const std::string name);
};

}  // namespace rnoh
