import React from 'react';
import { View, FlatList, Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { IconIon } from '@/src/platform/IconIon';
import { MeetingStyles } from './MeetingStyles';

interface MeetingVideoGridProps {
  displayTracks: any[];
  mainTrack: any;
  thumbnailTracks: any[];
  layoutMode: 'speaker' | 'gallery';
  setPinnedIdentity: (v: string | null) => void;
  pinnedIdentity: string | null;
  raisedHandParticipants: Set<string>;
  gridCols: number;
  tileSize: number;
  isTrackReference: (tr: any) => boolean;
  VideoTrack: any;
  Track: any;
  pCount: number;
  t: (key: string, opts?: Record<string, unknown>) => string;
}

export function MeetingVideoGrid({
  displayTracks,
  mainTrack,
  thumbnailTracks,
  layoutMode,
  setPinnedIdentity,
  pinnedIdentity,
  raisedHandParticipants,
  gridCols,
  tileSize,
  isTrackReference,
  VideoTrack,
  Track,
  pCount,
  t,
}: MeetingVideoGridProps) {
  if (displayTracks.length === 0) {
    return (
      <View style={MeetingStyles.videoGrid}>
        <View style={MeetingStyles.noVideoWrap}>
          <IconIon name="videocam-off-outline" size={48} color="#666" />
          <Text style={MeetingStyles.noVideoText}>{t('im.participantCount', { n: pCount })}</Text>
        </View>
      </View>
    );
  }

  if (layoutMode === 'speaker' && displayTracks.length > 1) {
    return (
      <View style={MeetingStyles.videoGrid}>
        <View style={MeetingStyles.speakerLayout}>
          <View style={MeetingStyles.speakerMain}>
            {mainTrack && isTrackReference(mainTrack) && VideoTrack && (
              <>
                <VideoTrack
                  trackRef={mainTrack}
                  style={StyleSheet.absoluteFill}
                  iosPIP={{ enabled: true }}
                />
                <View style={MeetingStyles.videoLabel}>
                  <Text style={MeetingStyles.videoLabelText} numberOfLines={1}>
                    {(mainTrack as any).participant?.identity}
                    {raisedHandParticipants.has((mainTrack as any).participant?.identity)
                      ? ' 🙌'
                      : ''}
                  </Text>
                </View>
              </>
            )}
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={MeetingStyles.thumbnailStrip}
            contentContainerStyle={MeetingStyles.thumbnailStripContent}
          >
            {thumbnailTracks.map((trackRef, i) => {
              if (!isTrackReference(trackRef)) return null;
              const identity = (trackRef as any).participant?.identity ?? '';
              const src = (trackRef as any).source ?? '';
              const isScreen = src === Track?.Source?.ScreenShare;
              const isPinned = identity === pinnedIdentity;
              return (
                <Pressable
                  key={`${identity}-${src}-${i}`}
                  style={[MeetingStyles.thumbnailTile, isPinned && MeetingStyles.thumbnailTilePinned]}
                  onPress={() => setPinnedIdentity(pinnedIdentity === identity ? null : identity)}
                >
                  {VideoTrack && (
                    <VideoTrack trackRef={trackRef} style={StyleSheet.absoluteFill} />
                  )}
                  <View style={MeetingStyles.videoLabel}>
                    {isScreen && (
                      <IconIon
                        name="desktop-outline"
                        size={10}
                        color="#fff"
                        style={{ marginRight: 2 }}
                      />
                    )}
                    <Text style={MeetingStyles.videoLabelText} numberOfLines={1}>
                      {identity}
                    </Text>
                    {raisedHandParticipants.has(identity) && (
                      <Text style={MeetingStyles.raiseHandEmoji}> 🙌</Text>
                    )}
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </View>
    );
  }

  return (
    <View style={MeetingStyles.videoGrid}>
      <FlatList
        data={displayTracks}
        numColumns={gridCols}
        key={`grid-${gridCols}`}
        keyExtractor={(_, i) => String(i)}
        contentContainerStyle={MeetingStyles.gridContent}
        renderItem={({ item: trackRef }) => {
          if (!isTrackReference(trackRef)) return null;
          const identity = (trackRef as { participant: { identity: string } }).participant.identity;
          const isScreen = (trackRef as { source: string }).source === Track?.Source?.ScreenShare;
          const isRaised = raisedHandParticipants.has(identity);
          return (
            <Pressable
              style={[
                MeetingStyles.videoTile,
                { width: tileSize, height: tileSize * 0.75 },
              ]}
              onPress={() =>
                layoutMode === 'gallery' &&
                setPinnedIdentity(pinnedIdentity === identity ? null : identity)
              }
            >
              {VideoTrack && (
                <VideoTrack trackRef={trackRef} style={StyleSheet.absoluteFill} />
              )}
              <View style={MeetingStyles.videoLabel}>
                {isScreen && (
                  <IconIon
                    name="desktop-outline"
                    size={10}
                    color="#fff"
                    style={{ marginRight: 3 }}
                  />
                )}
                <Text style={MeetingStyles.videoLabelText} numberOfLines={1}>
                  {identity}
                </Text>
                {isRaised && <Text style={MeetingStyles.raiseHandEmoji}> 🙌</Text>}
              </View>
            </Pressable>
          );
        }}
      />
    </View>
  );
}
