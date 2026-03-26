/**
 * DocumentPickerModule — C++ ArkTSTurboModule 桥接，委托 ArkTS DocumentPickerTurboModule
 */
#pragma once

#include "RNOH/ArkTSTurboModule.h"

namespace rnoh {

class DocumentPickerModule : public ArkTSTurboModule {
 public:
  DocumentPickerModule(const ArkTSTurboModule::Context ctx, const std::string name);
};

}  // namespace rnoh
