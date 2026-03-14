/**
 * MeetingPackage — 注册 MeetingModule 到 C++ TurboModule
 */
#pragma once

#include "RNOH/Package.h"
#include "MeetingModule.h"

namespace rnoh {

class MeetingPackage : public Package {
 public:
  MeetingPackage(Package::Context ctx) : Package(ctx) {}
  std::unique_ptr<TurboModuleFactoryDelegate> createTurboModuleFactoryDelegate() override {
    return std::make_unique<NativeMeetingModuleFactoryDelegate>();
  }

 private:
  class NativeMeetingModuleFactoryDelegate : public TurboModuleFactoryDelegate {
   public:
    SharedTurboModule createTurboModule(Context ctx, const std::string& name) const override {
      if (name == "MeetingModule") {
        return std::make_shared<MeetingModule>(ctx, name);
      }
      return nullptr;
    }
  };
};

}  // namespace rnoh
