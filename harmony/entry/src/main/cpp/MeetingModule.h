/**
 * MeetingModule — C++ ArkTSTurboModule 桥接，委托 ArkTS MeetingTurboModule
 */
#pragma once

#include "RNOH/ArkTSTurboModule.h"

namespace rnoh {

class MeetingModule : public ArkTSTurboModule {
 public:
  MeetingModule(const ArkTSTurboModule::Context ctx, const std::string name);
};

}  // namespace rnoh
