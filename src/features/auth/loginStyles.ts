import { StyleSheet } from 'react-native';
import { Theme, rpx } from '@/constants/theme';
import { LOGIN_BLUE } from './loginConstants';

export const loginStyles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: Theme.bgWhite,
    paddingHorizontal: rpx(48),
    paddingTop: rpx(60),
    paddingBottom: rpx(80),
  },
  langBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 0,
    paddingBottom: rpx(8),
  },
  langBarSpacer: { flex: 1 },
  langDropdownWrap: {
    alignSelf: 'flex-end',
    position: 'relative',
    zIndex: 1,
  },
  langBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: rpx(12),
    paddingHorizontal: rpx(16),
    gap: rpx(4),
  },
  langBtnText: {
    fontSize: rpx(26),
    color: LOGIN_BLUE,
  },
  langBtnArrow: {
    marginTop: -3,
  },
  langDropdownList: {
    position: 'absolute',
    top: '100%',
    right: 0,
    marginTop: rpx(4),
    minWidth: rpx(200),
    backgroundColor: Theme.bgWhite,
    borderRadius: rpx(8),
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Theme.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
    overflow: 'hidden',
  },
  langDropdownItem: {
    paddingVertical: rpx(20),
    paddingHorizontal: rpx(24),
  },
  langDropdownItemActive: {
    backgroundColor: 'rgba(64, 158, 255, 0.12)',
  },
  langDropdownItemText: {
    fontSize: rpx(28),
    color: Theme.textPrimary,
  },
  pageContent: {
    flex: 1,
    position: 'relative',
  },
  main: {
    flex: 1,
    alignItems: 'center',
    paddingBottom: rpx(32),
  },
  headerTopSpacer: {
    flex: 1.15,
  },
  mainSpacer: {
    flex: 0.85,
  },
  scrollContentForm: {
    paddingTop: rpx(24),
    paddingBottom: rpx(48),
    paddingHorizontal: 0,
  },
  header: {
    alignItems: 'center',
    marginBottom: rpx(64),
  },
  logoWrap: {
    width: rpx(160),
    height: rpx(160),
    borderRadius: rpx(28),
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: rpx(32),
  },
  logo: {
    fontSize: rpx(88),
    color: '#fff',
    fontWeight: 'bold',
  },
  title: {
    fontSize: rpx(44),
    fontWeight: '600',
  },
  actions: {
    width: '100%',
    alignItems: 'center',
    paddingBottom: rpx(24),
  },
  btnWechat: {
    width: '100%',
    height: rpx(100),
    borderRadius: rpx(8),
    backgroundColor: LOGIN_BLUE,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: rpx(40),
  },
  btnWechatDisabled: {
    opacity: 0.7,
  },
  btnWechatText: {
    fontSize: rpx(34),
    color: '#fff',
    fontWeight: '600',
  },
  otherRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  otherLink: {
    paddingVertical: rpx(14),
    paddingHorizontal: rpx(28),
  },
  otherLinkText: {
    fontSize: rpx(28),
    color: LOGIN_BLUE,
  },
  otherDivider: {
    width: 1,
    height: rpx(28),
    backgroundColor: Theme.border,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: rpx(4),
    paddingBottom: rpx(8),
  },
  footerSpacer: {
    flex: 1,
  },
  checkWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    maxWidth: '100%',
    paddingHorizontal: rpx(4),
  },
  agreementScroll: {
    maxWidth: rpx(480),
  },
  agreementScrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: rpx(4),
  },
  checkbox: {
    width: rpx(36),
    height: rpx(36),
    borderRadius: rpx(18),
    borderWidth: 1,
    borderColor: Theme.border,
    marginRight: rpx(6),
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: LOGIN_BLUE,
    borderColor: LOGIN_BLUE,
  },
  checkMark: {
    color: '#fff',
    fontSize: rpx(24),
    fontWeight: 'bold',
  },
  agreementText: {
    fontSize: rpx(22),
    color: Theme.textSecondary,
    alignSelf: 'flex-start',
  },
  agreementLink: {
    color: Theme.textSecondary,
    textDecorationLine: 'underline',
  },
  formCard: {
    backgroundColor: Theme.bgWhite,
    paddingHorizontal: rpx(32),
    paddingVertical: rpx(40),
  },
  formTitleLeft: {
    fontSize: rpx(44),
    fontWeight: '600',
    color: Theme.textPrimary,
    marginBottom: rpx(32),
    textAlign: 'left',
  },
  formSafeTop: {
    backgroundColor: Theme.bgWhite,
  },
  formNavBar: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    backgroundColor: Theme.bgWhite,
    paddingLeft: 4,
    paddingRight: 12,
  },
  formNavBack: { width: 36, justifyContent: 'center', alignItems: 'flex-start', marginLeft: -4 },
  formNavBackIcon: { fontSize: 30, color: '#333', marginTop: -2 },
  formNavTitlePlaceholder: { flex: 1 },
  input: {
    height: rpx(88),
    paddingHorizontal: 0,
    paddingVertical: rpx(16),
    fontSize: rpx(30),
    color: Theme.textPrimary,
    marginBottom: rpx(24),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
    backgroundColor: 'transparent',
  },
  inputLast: {
    marginBottom: rpx(32),
  },
  inputFlex: {
    flex: 1,
    marginBottom: 0,
  },
  inputInCodeRow: {
    flex: 1,
    marginBottom: 0,
    borderBottomWidth: 0,
  },
  inputNoUnderline: {
    borderBottomWidth: 0,
  },
  codeRowInWrap: {
    marginBottom: 0,
  },
  phoneRowWrap: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
    marginBottom: rpx(24),
  },
  codeInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: rpx(32),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
  },
  phoneCodeSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    height: rpx(88),
    paddingHorizontal: 0,
    paddingRight: rpx(16),
    gap: rpx(8),
    backgroundColor: 'transparent',
  },
  phoneCodeText: {
    fontSize: rpx(30),
    color: Theme.textPrimary,
    fontWeight: '500',
  },
  phoneCodeArrow: {
    fontSize: rpx(20),
    color: Theme.textSecondary,
  },
  codeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: rpx(24),
    gap: rpx(16),
  },
  codeBtnInline: {
    paddingVertical: rpx(16),
    paddingLeft: rpx(16),
    justifyContent: 'center',
  },
  codeBtnDisabled: {
    opacity: 0.6,
  },
  codeBtnText: {
    fontSize: rpx(28),
    color: LOGIN_BLUE,
  },
  btnPrimary: {
    height: rpx(88),
    borderRadius: rpx(8),
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: rpx(24),
  },
  btnBlue: {
    backgroundColor: LOGIN_BLUE,
  },
  btnPrimaryText: {
    fontSize: rpx(32),
    color: '#fff',
    fontWeight: '600',
  },
});
