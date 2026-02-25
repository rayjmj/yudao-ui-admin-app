/**
 * Tab index：与 app/(tabs)/index 一致，重定向到消息页
 */
import { useEffect } from 'react';
import { useNavigation } from '@react-navigation/native';

export default function IndexRedirectScreen() {
  const navigation = useNavigation<any>();
  useEffect(() => {
    navigation.replace('message');
  }, [navigation]);
  return null;
}
