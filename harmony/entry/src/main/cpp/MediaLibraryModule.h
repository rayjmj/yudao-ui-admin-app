#pragma once
#include "RNOH/ArkTSTurboModule.h"

namespace rnoh {

class MediaLibraryModule : public ArkTSTurboModule {
 public:
  MediaLibraryModule(const ArkTSTurboModule::Context ctx, const std::string name);
};

}  // namespace rnoh
