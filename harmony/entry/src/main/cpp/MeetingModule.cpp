/**
 * MeetingModule — C++ ArkTSTurboModule 桥接
 */
#include "MeetingModule.h"

namespace rnoh {

MeetingModule::MeetingModule(const ArkTSTurboModule::Context ctx, const std::string name)
    : ArkTSTurboModule(ctx, name) {
  methodMap_ = {
      ARK_METHOD_METADATA(openMeeting, 2),
      ARK_METHOD_METADATA(closeMeeting, 1),
      ARK_METHOD_METADATA(showSubWindow, 2),
      ARK_METHOD_METADATA(hideSubWindow, 1),
      ARK_METHOD_METADATA(enterPiPMode, 1),
      ARK_METHOD_METADATA(isPiPSupported, 1),
  };
}

}  // namespace rnoh
