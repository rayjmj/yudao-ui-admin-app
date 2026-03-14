import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  Pressable,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { IconIon } from '@/src/platform/IconIon';
import { muteMeetingParticipant, removeMeetingParticipant } from '@/src/services/meeting/online';
import { MeetingStyles } from './MeetingStyles';
import { SCREEN_HEIGHT } from '@/src/features/meeting/roomConstants';

interface ParticipantsPanelProps {
  participants: any[];
  localIdentity: string;
  pCount: number;
  insets: { top: number; bottom: number };
  meetingId: number;
  isHost: boolean;
  raisedHandParticipants: Set<string>;
  t: (key: string) => string;
}

export function ParticipantsPanel({
  participants,
  localIdentity,
  pCount,
  insets,
  meetingId,
  isHost,
  raisedHandParticipants,
  t,
}: ParticipantsPanelProps) {
  const [muting, setMuting] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);

  const handleMute = useCallback(
    async (identity: string) => {
      if (meetingId <= 0 || muting) return;
      setMuting(identity);
      try {
        await muteMeetingParticipant(meetingId, identity);
      } catch {
        Alert.alert(t('common.tip'), t('common.failed'));
      } finally {
        setMuting(null);
      }
    },
    [meetingId, muting, t]
  );

  const handleRemove = useCallback(
    (identity: string) => {
      if (meetingId <= 0 || removing) return;
      Alert.alert(t('common.tip'), t('im.removeParticipant') + ` "${identity}"?`, [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.confirm'),
          style: 'destructive',
          onPress: async () => {
            setRemoving(identity);
            try {
              await removeMeetingParticipant(meetingId, identity);
            } catch {
              Alert.alert(t('common.tip'), t('common.failed'));
            } finally {
              setRemoving(null);
            }
          },
        },
      ]);
    },
    [meetingId, removing, t]
  );

  const renderParticipant = useCallback(
    ({ item: p }: { item: any }) => (
      <View style={[MeetingStyles.panelItem, MeetingStyles.panelItemWithActions]}>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }}>
          <IconIon name="person-outline" size={16} color="#fff" />
          <Text style={MeetingStyles.panelItemText}>{p.identity}</Text>
          {raisedHandParticipants.has(p.identity) && (
            <Text style={MeetingStyles.raiseHandEmoji}> 🙌</Text>
          )}
        </View>
        {isHost && (
          <View style={MeetingStyles.panelActions}>
            <Pressable
              style={MeetingStyles.panelActionBtn}
              onPress={() => handleMute(p.identity)}
              disabled={!!muting}
            >
              {muting === p.identity ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <IconIon name="mic-off-outline" size={16} color="#fff" />
              )}
            </Pressable>
            <Pressable
              style={[MeetingStyles.panelActionBtn, MeetingStyles.panelActionBtnDanger]}
              onPress={() => handleRemove(p.identity)}
              disabled={!!removing}
            >
              {removing === p.identity ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <IconIon name="person-remove-outline" size={16} color="#fff" />
              )}
            </Pressable>
          </View>
        )}
      </View>
    ),
    [isHost, muting, removing, raisedHandParticipants, handleMute, handleRemove]
  );

  const panelMaxHeight = SCREEN_HEIGHT * 0.6;

  return (
    <View
      style={[
        MeetingStyles.participantsPanel,
        { top: insets.top + 56, maxHeight: panelMaxHeight },
      ]}
    >
      <Text style={MeetingStyles.panelTitle}>
        {t('im.participants')} ({pCount})
      </Text>
      <View style={MeetingStyles.panelItem}>
        <IconIon name="person" size={16} color="#27ae60" />
        <Text style={MeetingStyles.panelItemText}>{localIdentity}</Text>
        {raisedHandParticipants.has(localIdentity) && (
          <Text style={MeetingStyles.raiseHandEmoji}> 🙌</Text>
        )}
      </View>
      <FlatList
        data={participants}
        keyExtractor={(p) => p.sid}
        renderItem={renderParticipant}
        style={MeetingStyles.participantsList}
        contentContainerStyle={
          participants.length === 0 ? undefined : MeetingStyles.participantsListContent
        }
        showsVerticalScrollIndicator={true}
        initialNumToRender={12}
        maxToRenderPerBatch={12}
        windowSize={5}
      />
    </View>
  );
}
