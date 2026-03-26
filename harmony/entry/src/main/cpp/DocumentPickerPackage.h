/**
 * DocumentPickerPackage — 注册 DocumentPickerModule 到 C++ TurboModule
 */
#pragma once

#include "RNOH/Package.h"
#include "DocumentPickerModule.h"

namespace rnoh {

class DocumentPickerPackage : public Package {
 public:
  DocumentPickerPackage(Package::Context ctx) : Package(ctx) {}
  std::unique_ptr<TurboModuleFactoryDelegate> createTurboModuleFactoryDelegate() override {
    return std::make_unique<NativeDocumentPickerModuleFactoryDelegate>();
  }

 private:
  class NativeDocumentPickerModuleFactoryDelegate : public TurboModuleFactoryDelegate {
   public:
    SharedTurboModule createTurboModule(Context ctx, const std::string& name) const override {
      if (name == "RNDocumentPicker") {
        return std::make_shared<DocumentPickerModule>(ctx, name);
      }
      return nullptr;
    }
  };
};

}  // namespace rnoh
