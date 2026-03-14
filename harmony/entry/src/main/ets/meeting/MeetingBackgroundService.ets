/**
 * 会议后台保活 — 长时任务 + AVSession
 * 会议进行中申请 AUDIO_PLAYBACK 长时任务，接入 AVSession 满足系统一致性校验
 */
import backgroundTaskManager from '@ohos.resourceschedule.backgroundTaskManager';
import wantAgent from '@ohos.app.ability.wantAgent';
import avSession from '@ohos.multimedia.avsession';
import type { Context } from '@kit.AbilityKit';

const BUNDLE_NAME = 'com.yudao.uiadmin.app';
const ABILITY_NAME = 'EntryAbility';
const AV_SESSION_TAG = 'meeting_session';
const TAG = 'MeetingBackgroundService';

let avSessionInstance: avSession.AVSession | null = null;
let backgroundRunning = false;

/**
 * 申请长时任务（会议开始、前台时调用）
 */
export async function startMeetingBackground(context: Context, title: string): Promise<void> {
  try {
    // 1. 创建 WantAgent（点击通知返回应用）
    const wantAgentInfo: wantAgent.WantAgentInfo = {
      wants: [{
        bundleName: BUNDLE_NAME,
        abilityName: ABILITY_NAME,
      }],
      operationType: wantAgent.OperationType.START_ABILITY,
      requestCode: 0,
      wantAgentFlags: [wantAgent.WantAgentFlags.UPDATE_PRESENT_FLAG],
    };
    const wantAgentObj = await wantAgent.getWantAgent(wantAgentInfo);

    // 2. 申请 AUDIO_PLAYBACK 长时任务
    await backgroundTaskManager.startBackgroundRunning(
      context,
      backgroundTaskManager.BackgroundMode.AUDIO_PLAYBACK,
      wantAgentObj
    );
    backgroundRunning = true;
    console.info(`[${TAG}] 长时任务已启动`);

    // 3. 创建并激活 AVSession（系统要求，否则后台会被暂停）
    await createAndActivateAVSession(context, title);
  } catch (e) {
    console.error(`[${TAG}] startMeetingBackground failed:`, e);
    throw new Error(String(e));
  }
}

/**
 * 停止长时任务（会议结束时调用）
 */
export async function stopMeetingBackground(context: Context): Promise<void> {
  try {
    // 1. 销毁 AVSession
    if (avSessionInstance) {
      try {
        await avSessionInstance.destroy();
      } catch (_) {}
      avSessionInstance = null;
    }

    // 2. 停止长时任务
    if (backgroundRunning) {
      await backgroundTaskManager.stopBackgroundRunning(context);
      backgroundRunning = false;
      console.info(`[${TAG}] 长时任务已停止`);
    }
  } catch (e) {
    console.error(`[${TAG}] stopMeetingBackground failed:`, e);
  }
}

async function createAndActivateAVSession(context: Context, title: string): Promise<void> {
  try {
    if (avSessionInstance) {
      try {
        await avSessionInstance.destroy();
      } catch (_) {}
      avSessionInstance = null;
    }

    const sessionType: avSession.AVSessionType = 'audio';
    avSessionInstance = await avSession.createAVSession(context, AV_SESSION_TAG, sessionType);

    let displayTitle = title;
    if (!displayTitle) {
      try {
        displayTitle = context.resourceManager.getStringSync($r('app.string.meeting_in_progress_title').id);
      } catch (_) {
        displayTitle = 'Meeting in progress';
      }
    }
    const metadata: avSession.AVMetadata = {
      assetId: 'meeting',
      title: displayTitle,
      artist: '',
      duration: 0,
    };
    await avSessionInstance.setAVMetadata(metadata);

    const playbackState: avSession.AVPlaybackState = {
      state: avSession.PlaybackState.PLAYBACK_STATE_PLAY,
      position: { elapsedTime: 0, updateTime: Date.now() },
      speed: 1.0,
    };
    await avSessionInstance.setAVPlaybackState(playbackState);

    await avSessionInstance.activate();
    console.info(`[${TAG}] AVSession 已激活`);
  } catch (e) {
    console.error(`[${TAG}] createAndActivateAVSession failed:`, e);
    throw new Error(String(e));
  }
}
