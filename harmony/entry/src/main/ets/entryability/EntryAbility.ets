/**
 * RNOH 鸿蒙入口 Ability：继承 RNAbility，指定首页为 pages/Index
 */
import { RNAbility } from '@rnoh/react-native-openharmony';

export default class EntryAbility extends RNAbility {
  getPagePath(): string {
    return 'pages/Index';
  }
}
