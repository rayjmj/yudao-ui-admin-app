/**
 * DocumentPickerModule — C++ ArkTSTurboModule 桥接
 */
#include "DocumentPickerModule.h"

namespace rnoh {

DocumentPickerModule::DocumentPickerModule(const ArkTSTurboModule::Context ctx, const std::string name)
    : ArkTSTurboModule(ctx, name) {
  methodMap_ = {
      ARK_METHOD_METADATA(getConstants, 0),
      ARK_METHOD_METADATA(pick, 1),
      ARK_METHOD_METADATA(releaseSecureAccess, 1),
      ARK_METHOD_METADATA(pickDirectory, 0),
  };
}

}  // namespace rnoh
