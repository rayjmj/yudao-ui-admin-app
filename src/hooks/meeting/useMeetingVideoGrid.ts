/**
 * Meeting video grid: tracks, layout, pinned identity, dominant speaker
 */
import React from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  MAX_RENDERED_VIDEOS,
  MAX_SUBSCRIBED_VIDEOS,
  SPEAKER_THUMBNAIL_COUNT,
  SCREEN_WIDTH,
} from '@/src/features/meeting/roomConstants';

let _lk: { useTracks: any; isTrackReference: any; Track: any; RoomEvent: any } | null = null;
let _lkErr = false;

function getLk() {
  if (_lk) return _lk;
  if (_lkErr) return null;
  try {
    const rn = require('@livekit/react-native');
    const lk = require('livekit-client');
    _lk = {
      useTracks: rn.useTracks,
      isTrackReference: rn.isTrackReference,
      Track: lk.Track,
      RoomEvent: lk.RoomEvent,
    };
    return _lk;
  } catch {
    _lkErr = true;
    return null;
  }
}

export type LayoutMode = 'speaker' | 'gallery';

export function useMeetingVideoGrid(
  room: any,
  hostIdentity: string | null,
  pinnedIdentity: string | null,
  setPinnedIdentity: (v: string | null) => void,
  raisedHandParticipants: Set<string>,
  applySelectiveSubscriptionRef?: React.MutableRefObject<(() => void) | null>
) {
  const lk = getLk();
  const { useTracks, isTrackReference, Track, RoomEvent } = lk ?? {};

  const allTracks = useTracks?.([Track?.Source?.Camera, Track?.Source?.ScreenShare], {
    onlySubscribed: true,
  }) ?? [];

  const [dominantSpeakerIdentity, setDominantSpeakerIdentity] = useState<string | null>(null);
  const [layoutMode, setLayoutMode] = useState<LayoutMode>('speaker');

  const getIdentitiesToSubscribeVideo = useCallback(() => {
    if (!room) return new Set<string>();
    const want = new Set<string>();
    const localId = room.localParticipant?.identity;
    if (localId) want.add(localId);
    const remotes = Array.from(room.remoteParticipants?.values() ?? []);
    remotes.forEach((p: any) => {
      const hasScreen = Array.from(p.videoTrackPublications?.values() ?? []).some(
        (pub: any) => pub.source === Track?.Source?.ScreenShare
      );
      if (hasScreen) want.add(p.identity);
    });
    if (hostIdentity) want.add(hostIdentity);
    if (dominantSpeakerIdentity) want.add(dominantSpeakerIdentity);
    if (pinnedIdentity) want.add(pinnedIdentity);
    remotes.forEach((p: any) => {
      if (p.attributes?.raiseHand === 'true' || p.attributes?.raisedHand === 'true')
        want.add(p.identity);
    });
    remotes.forEach((p: any) => {
      if (want.size >= MAX_SUBSCRIBED_VIDEOS) return;
      if (!want.has(p.identity)) want.add(p.identity);
    });
    return want;
  }, [room, hostIdentity, dominantSpeakerIdentity, pinnedIdentity]);

  const applySelectiveSubscription = useCallback(() => {
    if (!room || !Track) return;
    const wantVideo = getIdentitiesToSubscribeVideo();
    const process = (p: any) => {
      p.audioTrackPublications?.forEach((pub: any) => {
        try {
          pub.setSubscribed?.(true);
        } catch {
          /* */
        }
      });
      p.videoTrackPublications?.forEach((pub: any) => {
        const isScreen = pub.source === Track.Source.ScreenShare;
        const shouldSub = isScreen || wantVideo.has(p.identity);
        try {
          pub.setSubscribed?.(shouldSub);
        } catch {
          /* */
        }
      });
    };
    if (room.localParticipant) process(room.localParticipant);
    room.remoteParticipants?.forEach((p: any) => process(p));
  }, [room, getIdentitiesToSubscribeVideo, Track]);

  useEffect(() => {
    if (applySelectiveSubscriptionRef) {
      applySelectiveSubscriptionRef.current = applySelectiveSubscription;
      return () => {
        applySelectiveSubscriptionRef.current = null;
      };
    }
  }, [applySelectiveSubscription, applySelectiveSubscriptionRef]);

  useEffect(() => {
    if (!room || !RoomEvent) return;
    const onTrackPublished = (publication: any, participant: any) => {
      if (!participant || !publication) return;
      const wantVideo = getIdentitiesToSubscribeVideo();
      const isVideo = publication.kind === 'video';
      const isScreen = publication.source === Track?.Source?.ScreenShare;
      if (isVideo) {
        const shouldSub = isScreen || wantVideo.has(participant.identity);
        try {
          publication.setSubscribed?.(shouldSub);
        } catch {
          /* */
        }
      } else {
        try {
          publication.setSubscribed?.(true);
        } catch {
          /* */
        }
      }
    };
    room.on(RoomEvent.TrackPublished, onTrackPublished);
    return () => room.off(RoomEvent.TrackPublished, onTrackPublished);
  }, [room, getIdentitiesToSubscribeVideo, RoomEvent, Track]);

  useEffect(() => {
    if (!room) return;
    applySelectiveSubscription();
  }, [room, applySelectiveSubscription]);

  useEffect(() => {
    if (!room || !RoomEvent) return;
    const onActiveSpeakers = (speakers: any[]) => {
      const first = speakers?.[0];
      setDominantSpeakerIdentity(first?.identity ?? null);
    };
    room.on(RoomEvent.ActiveSpeakersChanged, onActiveSpeakers);
    return () => room.off(RoomEvent.ActiveSpeakersChanged, onActiveSpeakers);
  }, [room, RoomEvent]);

  useEffect(() => {
    applySelectiveSubscription();
  }, [dominantSpeakerIdentity, pinnedIdentity, raisedHandParticipants, applySelectiveSubscription]);

  const cameraTracks = (allTracks ?? []).filter(
    (tr: unknown) =>
      isTrackReference?.(tr) && (tr as { source: string }).source === Track?.Source?.Camera
  );
  const screenTracks = (allTracks ?? []).filter(
    (tr: unknown) =>
      isTrackReference?.(tr) && (tr as { source: string }).source === Track?.Source?.ScreenShare
  );

  const priority = (tr: any) => {
    const identity = tr?.participant?.identity;
    const isScreen = tr?.source === Track?.Source?.ScreenShare;
    if (isScreen) return 0;
    if (identity === pinnedIdentity) return 1;
    if (identity === hostIdentity) return 2;
    if (identity === dominantSpeakerIdentity) return 3;
    if (raisedHandParticipants.has(identity)) return 4;
    return 5;
  };

  const sorted = [...(screenTracks ?? []), ...(cameraTracks ?? [])].sort(
    (a, b) => priority(a) - priority(b)
  );
  const displayTracks = sorted.slice(0, MAX_RENDERED_VIDEOS);
  const mainTrack = displayTracks[0];
  const thumbnailTracks = displayTracks.slice(1, 1 + SPEAKER_THUMBNAIL_COUNT);
  const gridCols = displayTracks.length <= 1 ? 1 : displayTracks.length <= 4 ? 2 : 3;
  const tileSize = (SCREEN_WIDTH - 16) / gridCols - 8;
  const showLayoutToggle = displayTracks.length > 1;

  return {
    displayTracks,
    mainTrack,
    thumbnailTracks,
    layoutMode,
    setLayoutMode,
    pinnedIdentity,
    setPinnedIdentity,
    dominantSpeakerIdentity,
    gridCols,
    tileSize,
    showLayoutToggle,
    isTrackReference: isTrackReference ?? (() => false),
    Track,
    VideoTrack: lk ? require('@livekit/react-native').VideoTrack : null,
  };
}
