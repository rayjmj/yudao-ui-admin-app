#include "MediaLibraryModule.h"

namespace rnoh {

MediaLibraryModule::MediaLibraryModule(const ArkTSTurboModule::Context ctx, const std::string name)
    : ArkTSTurboModule(ctx, name) {
  methodMap_ = {
      ARK_METHOD_METADATA(getAppFilesDir, 0),
      ARK_METHOD_METADATA(fileExists, 1),
      ARK_METHOD_METADATA(writeBase64ToFile, 2),
      ARK_METHOD_METADATA(saveToAlbum, 2),
      ARK_METHOD_METADATA(saveUrlToAlbum, 4),
  };
}

}  // namespace rnoh
