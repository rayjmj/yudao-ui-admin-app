/**
 * RNOH 包提供程序：注册 C++ 侧 Package。
 * 参考：Oniro / Gitee ohos_react_native
 */
#include "RNOH/PackageProvider.h"
#include "AsyncStoragePackage.h"
#include "RNCNetInfoPackage.h"
#include "SafeAreaViewPackage.h"
#include "WebViewPackage.h"
#include "DateTimePickerPackage.h"
#include "RNImagePickerPackage.h"
#include "DocumentPickerPackage.h"
#include "MeetingPackage.h"
#include "HarmonyAudioPackage.h"
#include "HarmonyRdbPackage.h"
#include "LocalDbPackage.h"
#include "MediaLibraryPackage.h"

using namespace rnoh;

std::vector<std::shared_ptr<Package>> PackageProvider::getPackages(Package::Context ctx) {
  return {
    std::make_shared<AsyncStoragePackage>(ctx),
    std::make_shared<RNCNetInfoPackage>(ctx),
    std::make_shared<SafeAreaViewPackage>(ctx),
    std::make_shared<WebViewPackage>(ctx),
    std::make_shared<DateTimePickerPackage>(ctx),
    std::make_shared<RNImagePickerPackage>(ctx),
    std::make_shared<DocumentPickerPackage>(ctx),
    std::make_shared<MeetingPackage>(ctx),
    std::make_shared<HarmonyAudioPackage>(ctx),
    std::make_shared<HarmonyRdbPackage>(ctx),
    std::make_shared<LocalDbPackage>(ctx),
    std::make_shared<MediaLibraryPackage>(ctx),
  };
}
