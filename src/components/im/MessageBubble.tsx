/**
 * IM 聊天室消息气泡组件（文本/图片/语音/文件/系统/通话卡片）
 */
import React from 'react';
import { View, Text, Pressable, Image } from 'react-native';
import { IconIon } from '@/src/platform/IconIon';
import { getUserId } from '@/src/store/auth';
import { formatTimeDivider, needTimeDivider, avatarColor } from '@/src/features/im/roomUtils';
import { imRoomStyles as s } from './ImRoomStyles';
import { MessageBubbleSystem } from './MessageBubbleSystem';
import { MessageBubbleImage } from './MessageBubbleImage';
import { MessageBubbleAudio } from './MessageBubbleAudio';
import { MessageBubbleFile } from './MessageBubbleFile';
import type { RcMessage } from '@/src/services/im/rocketChat';
import type { CloudFileVO } from '@/src/services/cloud/types';

export interface MessageBubbleProps {
  item: RcMessage;
  index: number;
  messages: RcMessage[];
  type: string;
  headerName: string;
  effectiveRoomId: string | null;
  groupMemberNames: string[];
  endedCallIds: Set<number>;
  avatarMapRef: React.MutableRefObject<Record<string, string>>;
  nameMapRef: React.MutableRefObject<Record<string, string>>;
  currentRcUserId: string;
  multiSelectMode: boolean;
  selectedMsgIds: Set<string>;
  playingUrl: string | null;
  voiceTranscriptionMap: Record<string, string | 'loading'>;
  voiceDurationMap: Record<string, number>;
  voicePlayFrame: number;
  readReceiptMap: Record<string, boolean>;
  msgMeasureRef: React.MutableRefObject<Record<string, unknown>>;
  t: (key: string, opts?: { [k: string]: number | string }) => string;
  router: { push: (params: { pathname: string; params?: Record<string, string> }) => void };
  getRcFileUrl: (path?: string) => string;
  getRcImageSource: (path?: string) => { uri: string } | undefined;
  onReEdit: (text: string) => void;
  onJoinGroupCall: (callId: number, mode: 'audio' | 'video') => void;
  onLongPress: (msg: RcMessage, e?: { nativeEvent?: { pageX?: number; pageY?: number; locationX?: number; locationY?: number } }) => void;
  onToggleSelect: (msgId: string) => void;
  setPreviewUrl: (url: string | null) => void;
  playAudio: (url: string, msgId?: string) => void;
  stopAudio: () => void;
  onCloudFilePreview?: (file: CloudFileVO) => void;
}

export function MessageBubble(props: MessageBubbleProps) {
  const {
    item,
    index,
    messages,
    type,
    headerName,
    effectiveRoomId,
    groupMemberNames,
    endedCallIds,
    avatarMapRef,
    nameMapRef,
    currentRcUserId,
    multiSelectMode,
    selectedMsgIds,
    playingUrl,
    voiceTranscriptionMap,
    voiceDurationMap,
    voicePlayFrame,
    readReceiptMap,
    msgMeasureRef,
    t,
    router,
    getRcFileUrl,
    getRcImageSource,
    onReEdit,
    onJoinGroupCall,
    onLongPress,
    onToggleSelect,
    setPreviewUrl,
    playAudio,
    stopAudio,
    onCloudFilePreview,
  } = props;

  const showTime = needTimeDivider(messages, index);
  const isSelf = (m: RcMessage) => m.u?._id === currentRcUserId;

  if (item.t) {
    return (
      <MessageBubbleSystem
        item={item}
        index={index}
        messages={messages}
        groupMemberNames={groupMemberNames}
        endedCallIds={endedCallIds}
        t={t}
        router={router}
        onReEdit={onReEdit}
        onJoinGroupCall={onJoinGroupCall}
        onCloudFilePreview={onCloudFilePreview}
      />
    );
  }

  const self = isSelf(item);
  const senderName = item.u?.name || item.u?.username || '?';
  const color = avatarColor(senderName);
  const initial = senderName.charAt(0);

  const imageAtts = item.attachments?.filter((a) => a.image_url) ?? [];
  const audioAtts = item.attachments?.filter((a) => a.audio_url) ?? [];
  const fileAtts = item.attachments?.filter((a) => a.title_link && !a.image_url && !a.audio_url) ?? [];
  const hasAttachments = imageAtts.length > 0 || audioAtts.length > 0 || fileAtts.length > 0;
  const hasText = !!(item.msg && String(item.msg).trim()) && !hasAttachments;
  if (!hasText && !hasAttachments) return null;

  const rcUsername = item.u?.username || '';
  const avatarUri = avatarMapRef.current[rcUsername] || null;
  const AvatarView = avatarUri ? (
    <Image source={{ uri: avatarUri }} style={s.avatarImg} />
  ) : (
    <View style={[s.avatar, { backgroundColor: color }]}>
      <Text style={s.avatarText}>{initial}</Text>
    </View>
  );
  const yudaoIdFromRc = rcUsername.startsWith('yu_') ? parseInt(rcUsername.slice(3), 10) : null;
  const myId = getUserId();
  const profileTargetId = self ? (myId ?? null) : (typeof yudaoIdFromRc === 'number' && !Number.isNaN(yudaoIdFromRc) ? yudaoIdFromRc : null);
  const canGoProfile = profileTargetId != null;
  const AvatarWrap = canGoProfile ? (
    <Pressable
      onPress={() =>
        router.push({
          pathname: `/contact-detail/${profileTargetId}`,
          params: effectiveRoomId && effectiveRoomId !== 'new' ? { fromRoomId: effectiveRoomId, fromRoomType: type, fromRoomName: headerName } : {},
        })
      }
    >
      {AvatarView}
    </Pressable>
  ) : (
    AvatarView
  );

  const isGroup = type === 'p';
  const showSenderName = isGroup && !self;
  const displayName = showSenderName ? (nameMapRef.current[rcUsername] || item.u?.name || item.u?.username || '?') : '';
  const AvatarBlock = <View style={s.avatarCol}>{AvatarWrap}</View>;

  const isSelected = multiSelectMode && selectedMsgIds.has(item._id);
  const handleMsgLongPress = (e?: { nativeEvent?: { pageX?: number; pageY?: number; locationX?: number; locationY?: number } }) => {
    onLongPress(item, e);
  };
  const toggleSelect = () => onToggleSelect(item._id);

  return (
    <View>
      {showTime && (
        <View style={s.timeDivider}>
          <Text style={s.timeDividerText}>{formatTimeDivider(item.ts, t)}</Text>
        </View>
      )}

      <Pressable
        style={[
          s.msgRow,
          self && s.msgRowSelf,
          isGroup && !self && s.msgRowGroupOther,
          isSelected && s.msgRowSelected,
          multiSelectMode && s.msgRowMultiSelect,
        ]}
        onPress={multiSelectMode ? toggleSelect : undefined}
      >
        {!self && AvatarBlock}

        <Pressable
          style={[s.msgContent, self && s.msgContentSelf]}
          onPress={multiSelectMode ? toggleSelect : undefined}
          onLongPress={handleMsgLongPress}
          delayLongPress={400}
        >
          {showSenderName && (
            <Text style={s.senderName} numberOfLines={1}>{displayName}</Text>
          )}
          {hasText && (
            <View
              ref={(r) => { if (r) msgMeasureRef.current[item._id] = r; }}
              collapsable={false}
              style={[s.bubble, self ? s.bubbleSelf : s.bubbleOther]}
            >
              <Text style={self ? s.bubbleTextSelf : s.bubbleTextOther}>{item.msg}</Text>
            </View>
          )}

          <MessageBubbleImage
            item={item}
            imageAtts={imageAtts}
            hasText={hasText}
            getRcImageSource={getRcImageSource}
            getRcFileUrl={getRcFileUrl}
            setPreviewUrl={setPreviewUrl}
            multiSelectMode={multiSelectMode}
            toggleSelect={toggleSelect}
            onLongPress={handleMsgLongPress}
            msgMeasureRef={msgMeasureRef}
          />

          <MessageBubbleAudio
            item={item}
            audioAtts={audioAtts}
            hasText={hasText}
            imageAttsLength={imageAtts.length}
            self={self}
            playingUrl={playingUrl}
            voiceTranscriptionMap={voiceTranscriptionMap}
            voiceDurationMap={voiceDurationMap}
            voicePlayFrame={voicePlayFrame}
            getRcFileUrl={getRcFileUrl}
            playAudio={playAudio}
            stopAudio={stopAudio}
            multiSelectMode={multiSelectMode}
            toggleSelect={toggleSelect}
            onLongPress={handleMsgLongPress}
            msgMeasureRef={msgMeasureRef}
            t={t}
          />

          <MessageBubbleFile
            item={item}
            fileAtts={fileAtts}
            hasText={hasText}
            imageAttsLength={imageAtts.length}
            audioAttsLength={audioAtts.length}
            self={self}
            getRcFileUrl={getRcFileUrl}
            multiSelectMode={multiSelectMode}
            toggleSelect={toggleSelect}
            onLongPress={handleMsgLongPress}
            msgMeasureRef={msgMeasureRef}
            t={t}
          />

          {self && type === 'd' && (
            <Text
              style={[
                s.readReceiptText,
                readReceiptMap[item._id] ? s.readReceiptRead : s.readReceiptUnread,
              ]}
            >
              {readReceiptMap[item._id] ? t('common.read') : t('common.unread')}
            </Text>
          )}
        </Pressable>

        {self && AvatarBlock}
        {multiSelectMode && (
          <View style={s.msgCheckWrap}>
            <IconIon
              name={isSelected ? 'checkmark-circle' : 'ellipse-outline'}
              size={22}
              color={isSelected ? '#409EFF' : '#999'}
            />
          </View>
        )}
      </Pressable>
    </View>
  );
}
