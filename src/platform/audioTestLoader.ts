/**
 * 音频模块加载测试
 * 在应用启动时调用此函数来验证模块是否正确加载
 */

import { Platform } from 'react-native';

export function testAudioModuleLoading() {
  console.log('=== Audio Module Loading Test ===');
  console.log('Platform.OS:', Platform.OS);

  try {
    // 测试 1: 导入 audio.ts
    console.log('\n1. Testing audio.ts import...');
    const audioModule = require('./audio');
    console.log('   audioModule:', audioModule);
    console.log('   audioAPI:', audioModule.audioAPI);
    console.log('   audioAPI.createPlayer:', audioModule.audioAPI?.createPlayer);

    // 测试 2: 导入平台实现
    console.log('\n2. Testing platform impl import...');
    if (Platform.OS === 'ios' || Platform.OS === 'android') {
      const expoModule = require('./audio.expo');
      console.log('   expoModule:', expoModule);
      console.log('   expoAudioImpl:', expoModule.expoAudioImpl);
    } else if ((Platform.OS as string) === 'harmony') {
      const harmonyModule = require('./audio.harmony');
      console.log('   harmonyModule:', harmonyModule);
      console.log('   harmonyAudioImpl:', harmonyModule.harmonyAudioImpl);
    }

    // 测试 3: 导入 stub
    console.log('\n3. Testing stub import...');
    const stubModule = require('./audio.stub');
    console.log('   stubModule:', stubModule);
    console.log('   stubAudioImpl:', stubModule.stubAudioImpl);

    // 测试 4: 尝试创建播放器
    console.log('\n4. Testing createPlayer...');
    audioModule.audioAPI.createPlayer()
      .then((player: any) => {
        console.log('   ✅ Player created successfully:', player);
        console.log('   Player state:', player.state);
      })
      .catch((error: any) => {
        console.error('   ❌ Failed to create player:', error);
      });

    console.log('\n=== Test Complete ===\n');
  } catch (error) {
    console.error('❌ Module loading test failed:', error);
  }
}
