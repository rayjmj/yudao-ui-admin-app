/**
 * HarmonyRdbPackage — registers HarmonyRdbModule in C++ TurboModule factory
 */
#pragma once

#include "RNOH/Package.h"
#include "HarmonyRdbModule.h"

namespace rnoh {

class HarmonyRdbPackage : public Package {
 public:
  HarmonyRdbPackage(Package::Context ctx) : Package(ctx) {}
  std::unique_ptr<TurboModuleFactoryDelegate> createTurboModuleFactoryDelegate() override {
    return std::make_unique<NativeHarmonyRdbModuleFactoryDelegate>();
  }

 private:
  class NativeHarmonyRdbModuleFactoryDelegate : public TurboModuleFactoryDelegate {
   public:
    SharedTurboModule createTurboModule(Context ctx, const std::string& name) const override {
      if (name == "HarmonyRdbModule") {
        return std::make_shared<HarmonyRdbModule>(ctx, name);
      }
      return nullptr;
    }
  };
};

}  // namespace rnoh
