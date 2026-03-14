import React from 'react';
import { View, Text, Modal, Pressable, TouchableOpacity } from 'react-native';
import { IconIon } from '@/src/platform/IconIon';
import { MeetingStyles } from './MeetingStyles';

interface MeetingMoreMenuProps {
  visible: boolean;
  onClose: () => void;
  insets: { top: number; bottom: number };
  speaker: boolean;
  camOn: boolean;
  showSubtitles: boolean;
  showDanmaku: boolean;
  raisedHand: boolean;
  recording: boolean;
  chatUnreadCount: number;
  isHost: boolean;
  toggleSpeaker: () => void;
  flipCam: () => void;
  setShowSubtitles: (v: boolean) => void;
  openChat: () => void;
  setShowDanmaku: (v: boolean) => void;
  toggleRaiseHand: () => void;
  toggleRecording: () => void;
  t: (key: string) => string;
}

export function MeetingMoreMenu({
  visible,
  onClose,
  insets,
  speaker,
  camOn,
  showSubtitles,
  showDanmaku,
  raisedHand,
  recording,
  chatUnreadCount,
  isHost,
  toggleSpeaker,
  flipCam,
  setShowSubtitles,
  openChat,
  setShowDanmaku,
  toggleRaiseHand,
  toggleRecording,
  t,
}: MeetingMoreMenuProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={MeetingStyles.moreOverlay} onPress={onClose}>
        <Pressable
          style={[MeetingStyles.morePanel, { paddingBottom: insets.bottom + 16 }]}
          onPress={(e) => e.stopPropagation()}
        >
          <View style={MeetingStyles.moreHandle} />
          <View style={MeetingStyles.moreTitleRow}>
            <Text style={MeetingStyles.moreTitle}>{t('im.more')}</Text>
          </View>
          <View style={MeetingStyles.moreOptions}>
            <Pressable style={MeetingStyles.moreOption} onPress={toggleSpeaker}>
              <View style={[MeetingStyles.moreOptionIcon, !speaker && MeetingStyles.moreOptionIconActive]}>
                <IconIon
                  name={speaker ? 'volume-high' : 'volume-low'}
                  size={22}
                  color={speaker ? '#fff' : '#333'}
                />
              </View>
              <Text style={MeetingStyles.moreOptionLabel}>
                {speaker ? t('im.speakerOn') : t('im.speakerOff')}
              </Text>
            </Pressable>
            <Pressable
              style={MeetingStyles.moreOption}
              onPress={flipCam}
              disabled={!camOn}
            >
              <View style={[MeetingStyles.moreOptionIcon, { opacity: camOn ? 1 : 0.4 }]}>
                <IconIon name="camera-reverse" size={22} color="#fff" />
              </View>
              <Text style={MeetingStyles.moreOptionLabel}>{t('im.flipCamera')}</Text>
            </Pressable>
            <Pressable
              style={MeetingStyles.moreOption}
              onPress={() => setShowSubtitles(!showSubtitles)}
            >
              <View style={[MeetingStyles.moreOptionIcon, showSubtitles && MeetingStyles.moreOptionIconActive]}>
                <IconIon
                  name="text-outline"
                  size={22}
                  color={showSubtitles ? '#333' : '#fff'}
                />
              </View>
              <Text style={MeetingStyles.moreOptionLabel}>{t('im.subtitles')}</Text>
            </Pressable>
            <Pressable
              style={MeetingStyles.moreOption}
              onPress={() => {
                onClose();
                openChat();
              }}
            >
              <View style={MeetingStyles.moreOptionIcon}>
                <IconIon name="chatbubble-outline" size={22} color="#fff" />
              </View>
              <Text style={MeetingStyles.moreOptionLabel}>{t('im.meetingChat')}</Text>
              {chatUnreadCount > 0 && (
                <View style={MeetingStyles.moreOptionBadge}>
                  <Text style={MeetingStyles.moreOptionBadgeText}>
                    {chatUnreadCount > 99 ? '99+' : chatUnreadCount}
                  </Text>
                </View>
              )}
            </Pressable>
            <Pressable
              style={MeetingStyles.moreOption}
              onPress={() => setShowDanmaku(!showDanmaku)}
            >
              <View style={[MeetingStyles.moreOptionIcon, showDanmaku && MeetingStyles.moreOptionIconActive]}>
                <IconIon
                  name="chatbubbles-outline"
                  size={22}
                  color={showDanmaku ? '#333' : '#fff'}
                />
              </View>
              <Text style={MeetingStyles.moreOptionLabel}>{t('im.danmaku')}</Text>
            </Pressable>
            <TouchableOpacity
              style={MeetingStyles.moreOption}
              onPress={toggleRaiseHand}
              activeOpacity={0.6}
            >
              <View style={[MeetingStyles.moreOptionIcon, raisedHand && MeetingStyles.moreOptionIconActive]}>
                <IconIon
                  name="hand-left-outline"
                  size={22}
                  color={raisedHand ? '#333' : '#fff'}
                />
              </View>
              <Text style={MeetingStyles.moreOptionLabel}>
                {raisedHand ? t('im.lowerHand') : t('im.raiseHand')}
              </Text>
            </TouchableOpacity>
            {isHost && (
              <Pressable style={MeetingStyles.moreOption} onPress={toggleRecording}>
                <View style={[MeetingStyles.moreOptionIcon, recording && MeetingStyles.moreOptionIconDanger]}>
                  <IconIon name="ellipse" size={22} color="#fff" />
                </View>
                <Text style={MeetingStyles.moreOptionLabel}>
                  {recording ? t('meeting.stopRecording') : t('meeting.startRecording')}
                </Text>
              </Pressable>
            )}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
