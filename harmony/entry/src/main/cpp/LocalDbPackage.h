/**
 * LocalDbPackage — 注册 LocalDbModule 到 C++ TurboModule
 */
#pragma once

#include "RNOH/Package.h"
#include "LocalDbModule.h"

namespace rnoh {

class LocalDbPackage : public Package {
 public:
  LocalDbPackage(Package::Context ctx) : Package(ctx) {}
  std::unique_ptr<TurboModuleFactoryDelegate> createTurboModuleFactoryDelegate() override {
    return std::make_unique<NativeLocalDbModuleFactoryDelegate>();
  }

 private:
  class NativeLocalDbModuleFactoryDelegate : public TurboModuleFactoryDelegate {
   public:
    SharedTurboModule createTurboModule(Context ctx, const std::string& name) const override {
      if (name == "LocalDbModule") {
        return std::make_shared<LocalDbModule>(ctx, name);
      }
      return nullptr;
    }
  };
};

}  // namespace rnoh
