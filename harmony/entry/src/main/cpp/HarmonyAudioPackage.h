/**
 * HarmonyAudioPackage — 注册 HarmonyAudioModule 到 C++ TurboModule
 */
#pragma once

#include "RNOH/Package.h"
#include "HarmonyAudioModule.h"

namespace rnoh {

class HarmonyAudioPackage : public Package {
 public:
  HarmonyAudioPackage(Package::Context ctx) : Package(ctx) {}
  std::unique_ptr<TurboModuleFactoryDelegate> createTurboModuleFactoryDelegate() override {
    return std::make_unique<NativeHarmonyAudioModuleFactoryDelegate>();
  }

 private:
  class NativeHarmonyAudioModuleFactoryDelegate : public TurboModuleFactoryDelegate {
   public:
    SharedTurboModule createTurboModule(Context ctx, const std::string& name) const override {
      if (name == "HarmonyAudioModule") {
        return std::make_shared<HarmonyAudioModule>(ctx, name);
      }
      return nullptr;
    }
  };
};

}  // namespace rnoh
