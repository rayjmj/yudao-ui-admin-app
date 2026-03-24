/**
 * 云盘文件 Tab 样式（空间切换、搜索、面包屑、文件行）
 */
import { Theme, rpx } from "@/constants/theme";
import { StyleSheet } from "react-native";

export const cloudFilesStyles = {
  spaceTabs: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    paddingLeft: rpx(52),
    paddingRight: rpx(24),
    paddingVertical: rpx(20),
    gap: rpx(24),
    borderBottomWidth: 1,
    borderBottomColor: Theme.border,
    backgroundColor: Theme.bgWhite,
  },
  spaceTabsLeft: { flex: 1, flexDirection: "row" as const, gap: rpx(24) },
  spaceTab: { paddingVertical: rpx(8), paddingHorizontal: rpx(16) },
  spaceTabActive: { backgroundColor: Theme.bgPage, borderRadius: rpx(8) },
  spaceTabText: { fontSize: rpx(26), color: Theme.textSecondary },
  spaceTabTextActive: { color: "#1890ff" },
  searchBtn: { paddingVertical: rpx(8), paddingLeft: rpx(8) },
  searchBtnPressed: { opacity: 0.6 },
  searchBar: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    paddingHorizontal: rpx(24),
    paddingVertical: rpx(12),
    gap: rpx(12),
    borderBottomWidth: 1,
    borderBottomColor: Theme.border,
    backgroundColor: Theme.bgWhite,
  },
  searchInputWrap: {
    flex: 1,
    flexDirection: "row" as const,
    alignItems: "center" as const,
    height: rpx(64),
    backgroundColor: Theme.bgPage,
    borderRadius: rpx(8),
  },
  searchInput: {
    flex: 1,
    height: rpx(64),
    paddingHorizontal: rpx(20),
    fontSize: rpx(28),
    color: Theme.textPrimary,
  },
  searchClearIcon: { paddingHorizontal: rpx(16) },
  searchClear: { paddingVertical: rpx(8), paddingHorizontal: rpx(12) },
  searchClose: { paddingVertical: rpx(8), paddingHorizontal: rpx(12) },
  searchClearText: { fontSize: rpx(26), color: "#1890ff" },

  breadcrumb: {
    flexDirection: "row" as const,
    flexWrap: "wrap" as const,
    alignItems: "center" as const,
    paddingLeft: rpx(45),
    paddingRight: rpx(32),
    paddingVertical: rpx(16),
    borderBottomWidth: 1,
    borderBottomColor: Theme.border,
    backgroundColor: Theme.bgWhite,
  },
  breadcrumbItem: { fontSize: rpx(24), color: Theme.primaryBlue },
  breadcrumbSep: { fontSize: rpx(24), color: Theme.textSecondary },

  row: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    paddingVertical: rpx(24),
    paddingHorizontal: rpx(32),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#f0f0f0",
  },
  rowMain: {
    flex: 1,
    flexDirection: "row" as const,
    alignItems: "center" as const,
    minWidth: 0,
  },
  rowAction: { paddingLeft: rpx(16), paddingVertical: rpx(8) },
  rowActionMore: { fontSize: rpx(36), color: Theme.textPlaceholder },
  rowIconWrap: {
    width: rpx(80),
    height: rpx(80),
    borderRadius: rpx(16),
    alignItems: "center" as const,
    justifyContent: "center" as const,
    marginRight: rpx(24),
  },
  rowIcon: { marginRight: rpx(24) },
  rowTexts: { flex: 1, minWidth: 0 },
  rowName: {
    fontSize: rpx(30),
    color: Theme.textPrimary,
    fontWeight: "500" as const,
  },
  rowSub: {
    fontSize: rpx(24),
    color: Theme.textSecondary,
    marginTop: rpx(4),
  },
  rowChevron: {
    marginLeft: rpx(8),
  },
  rowMeta: {
    fontSize: rpx(22),
    color: Theme.textSecondary,
    marginLeft: rpx(8),
  },
};
