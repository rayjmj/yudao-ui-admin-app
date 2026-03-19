/**
 * HarmonyRdbModule — C++ ArkTSTurboModule bridge
 */
#include "HarmonyRdbModule.h"

namespace rnoh {

HarmonyRdbModule::HarmonyRdbModule(const ArkTSTurboModule::Context ctx, const std::string name)
    : ArkTSTurboModule(ctx, name) {
  methodMap_ = {
      ARK_METHOD_METADATA(initDb, 0),
      ARK_METHOD_METADATA(upsertConversations, 1),
      ARK_METHOD_METADATA(getConversations, 2),
      ARK_METHOD_METADATA(appendMessages, 2),
      ARK_METHOD_METADATA(upsertMessages, 1),
      ARK_METHOD_METADATA(getMessages, 3),
      ARK_METHOD_METADATA(getLatestMessage, 1),
      ARK_METHOD_METADATA(markMessageRecalled, 2),
      ARK_METHOD_METADATA(deleteMessage, 1),
      ARK_METHOD_METADATA(getMessageCount, 1),
      ARK_METHOD_METADATA(clearAll, 0),
      ARK_METHOD_METADATA(close, 0),
  };
}

}  // namespace rnoh
