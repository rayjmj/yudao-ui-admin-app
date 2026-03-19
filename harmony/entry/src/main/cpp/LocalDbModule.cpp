/**
 * LocalDbModule — C++ ArkTSTurboModule 桥接
 *
 * 方法签名中的数字参数表示 ArkTS 侧对应方法的参数个数。
 * 实际逻辑全部由 ArkTS 侧的 LocalDbModule.ets 实现。
 */
#include "LocalDbModule.h"

namespace rnoh {

LocalDbModule::LocalDbModule(const ArkTSTurboModule::Context ctx, const std::string name)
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
      ARK_METHOD_METADATA(getSyncMeta, 1),
      ARK_METHOD_METADATA(setSyncMeta, 2),
      ARK_METHOD_METADATA(clearAll, 0),
      ARK_METHOD_METADATA(closeDb, 0),
  };
}

}  // namespace rnoh
