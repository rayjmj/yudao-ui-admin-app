/**
 * MediaLibraryPackage — 注册 MediaLibraryModule 到 C++ TurboModule
 */
#pragma once

#include "RNOH/Package.h"
#include "MediaLibraryModule.h"

namespace rnoh {

class MediaLibraryPackage : public Package {
 public:
  MediaLibraryPackage(Package::Context ctx) : Package(ctx) {}
  std::unique_ptr<TurboModuleFactoryDelegate> createTurboModuleFactoryDelegate() override {
    return std::make_unique<NativeMediaLibraryModuleFactoryDelegate>();
  }

 private:
  class NativeMediaLibraryModuleFactoryDelegate : public TurboModuleFactoryDelegate {
   public:
    SharedTurboModule createTurboModule(Context ctx, const std::string& name) const override {
      if (name == "RNMediaLibrary") {
        return std::make_shared<MediaLibraryModule>(ctx, name);
      }
      return nullptr;
    }
  };
};

}  // namespace rnoh
