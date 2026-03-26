# RNOH 鸿蒙端 C++ 构建：生成 librnoh_app.so
# 执行 ohpm i 后 oh_modules 位于 harmony/oh_modules
#
# Index.ets 中 enableCAPIArchitecture: true 时，C++ 侧必须用 RNOH_C_API_ARCH=1 构建，否则 SIGABRT
if(NOT DEFINED ENV{RNOH_C_API_ARCH} OR "$ENV{RNOH_C_API_ARCH}" STREQUAL "")
  set(ENV{RNOH_C_API_ARCH} "1")
endif()
project(rnapp)
cmake_minimum_required(VERSION 3.4.1)
set(CMAKE_SKIP_BUILD_RPATH TRUE)
set(OH_MODULE_DIR "${CMAKE_CURRENT_SOURCE_DIR}/../../../oh_modules")
set(RNOH_APP_DIR "${CMAKE_CURRENT_SOURCE_DIR}")

set(RNOH_CPP_DIR "${OH_MODULE_DIR}/@rnoh/react-native-openharmony/src/main/cpp")
set(RNOH_GENERATED_DIR "${CMAKE_CURRENT_SOURCE_DIR}/generated")
set(CMAKE_ASM_FLAGS "-Wno-error=unused-command-line-argument -Qunused-arguments")
set(CMAKE_CXX_FLAGS "-fstack-protector-strong -Wl,-z,relro,-z,now,-z,noexecstack -s -fPIE -pie")
add_compile_definitions(WITH_HITRACE_SYSTRACE)
set(WITH_HITRACE_SYSTRACE 1)

add_subdirectory("${RNOH_CPP_DIR}" ./rn)

# TPL: AsyncStorage
add_subdirectory("${OH_MODULE_DIR}/@react-native-oh-tpl/async-storage/src/main/cpp" ./async-storage)
# TPL: NetInfo
add_subdirectory("${OH_MODULE_DIR}/@react-native-oh-tpl/netinfo/src/main/cpp" ./netinfo)
# TPL: SafeAreaContext
add_subdirectory("${OH_MODULE_DIR}/@react-native-oh-tpl/react-native-safe-area-context/src/main/cpp" ./safe-area)
# TPL: WebView（支持 JS 动态加载，用于 BI 报表等）
add_subdirectory("${OH_MODULE_DIR}/@react-native-oh-tpl/react-native-webview/src/main/cpp" ./webview)
# TPL: DateTimePicker
add_subdirectory("${OH_MODULE_DIR}/@react-native-oh-tpl/datetimepicker/src/main/cpp" ./datetimepicker)
# TPL: ImagePicker
add_subdirectory("${OH_MODULE_DIR}/@react-native-oh-tpl/react-native-image-picker/src/main/cpp" ./image-picker)

add_library(rnoh_app SHARED
  "./PackageProvider.cpp"
  "./MeetingModule.cpp"
  "./HarmonyAudioModule.cpp"
  "./HarmonyRdbModule.cpp"
  "./LocalDbModule.cpp"
  "./DocumentPickerModule.cpp"
  "./MediaLibraryModule.cpp"
  "${RNOH_CPP_DIR}/RNOHAppNapiBridge.cpp"
)

target_link_libraries(rnoh_app PUBLIC rnoh)
target_link_libraries(rnoh_app PUBLIC rnoh_async_storage)
target_link_libraries(rnoh_app PUBLIC rnoh_netinfo)
target_link_libraries(rnoh_app PUBLIC rnoh_safe_area)
target_link_libraries(rnoh_app PUBLIC rnoh_webview)
target_link_libraries(rnoh_app PUBLIC rnoh_datetime_picker)
target_link_libraries(rnoh_app PUBLIC rnoh_image_picker)
