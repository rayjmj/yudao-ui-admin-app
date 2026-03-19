/**
 * LocalDbModule — C++ ArkTSTurboModule 桥接，委托 ArkTS LocalDbModule
 */
#pragma once

#include "RNOH/ArkTSTurboModule.h"

namespace rnoh {

class LocalDbModule : public ArkTSTurboModule {
 public:
  LocalDbModule(const ArkTSTurboModule::Context ctx, const std::string name);
};

}  // namespace rnoh
