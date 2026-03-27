/**
 * Meeting participants: count, list, raised hand sync
 */
import React from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';

let _lk: { RoomEvent: any } | null = null;
let _lkErr = false;

function getLk() {
  if (_lk) return _lk;
  if (_lkErr) return null;
  try {
    const lk = require('livekit-client');
    _lk = { RoomEvent: lk.RoomEvent };
    return _lk;
  } catch {
    _lkErr = true;
    return null;
  }
}

function isRaised(p: {
  identity: string;
  attributes?: Readonly<Record<string, string>>;
  metadata?: string;
}) {
  if (p?.attributes?.raisedHand === 'true' || p?.attributes?.raiseHand === 'true') return true;
  if (p?.metadata) {
    try {
      const m = JSON.parse(p.metadata) as { raisedHand?: boolean };
      return m?.raisedHand === true;
    } catch {
      /* */
    }
  }
  return false;
}

export function useMeetingParticipants(
  room: any,
  applySelectiveSubscriptionRef: React.MutableRefObject<(() => void) | null>,
  onRaiseHandError?: (e: Error) => void
) {
  const lk = getLk();
  const { RoomEvent } = lk ?? {};
  const raiseHandDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [pCount, setPCount] = useState(1);
  const [raisedHand, setRaisedHand] = useState(false);
  const [raisedHandParticipants, setRaisedHandParticipants] = useState<Set<string>>(new Set());

  const syncRaisedHand = useCallback(() => {
    if (!room) return;
    const next = new Set<string>();
    const addIfRaised = (p: any) => {
      if (p && isRaised(p)) next.add(p.identity);
    };
    addIfRaised(room.localParticipant);
    room.remoteParticipants?.forEach((p: any) => addIfRaised(p));
    setRaisedHandParticipants(next);
    setRaisedHand(room.localParticipant ? isRaised(room.localParticipant) : false);
  }, [room]);

  useEffect(() => {
    if (!room || !RoomEvent) return;
    const upd = () => setPCount(room.numParticipants + 1);
    upd();
    room.on(RoomEvent.ParticipantConnected, upd);
    room.on(RoomEvent.ParticipantDisconnected, upd);
    return () => {
      room.off(RoomEvent.ParticipantConnected, upd);
      room.off(RoomEvent.ParticipantDisconnected, upd);
    };
  }, [room, RoomEvent]);

  useEffect(() => {
    if (!room || !RoomEvent) return;
    syncRaisedHand();
    const onSync = () => {
      syncRaisedHand();
      applySelectiveSubscriptionRef.current?.();
    };
    room.on(RoomEvent.ParticipantAttributesChanged, onSync);
    room.on(RoomEvent.ParticipantMetadataChanged, onSync);
    room.on(RoomEvent.ParticipantConnected, onSync);
    room.on(RoomEvent.ParticipantDisconnected, onSync);
    return () => {
      room.off(RoomEvent.ParticipantAttributesChanged, onSync);
      room.off(RoomEvent.ParticipantMetadataChanged, onSync);
      room.off(RoomEvent.ParticipantConnected, onSync);
      room.off(RoomEvent.ParticipantDisconnected, onSync);
    };
  }, [room, RoomEvent, syncRaisedHand, applySelectiveSubscriptionRef]);

  useEffect(() => {
    return () => {
      if (raiseHandDebounceRef.current) {
        clearTimeout(raiseHandDebounceRef.current);
        raiseHandDebounceRef.current = null;
      }
    };
  }, []);

  const toggleRaiseHand = useCallback(() => {
    if (!room?.localParticipant) return;
    const next = !raisedHand;
    setRaisedHand(next);
    setRaisedHandParticipants((prev) => {
      const identity = room.localParticipant?.identity;
      if (!identity) return prev;
      const nextSet = new Set(prev);
      if (next) nextSet.add(identity);
      else nextSet.delete(identity);
      return nextSet;
    });
    if (raiseHandDebounceRef.current) clearTimeout(raiseHandDebounceRef.current);
    raiseHandDebounceRef.current = setTimeout(async () => {
      raiseHandDebounceRef.current = null;
      try {
        if (typeof room.localParticipant.setAttributes === 'function') {
          await room.localParticipant.setAttributes({ raisedHand: next ? 'true' : '' });
        } else if (typeof room.localParticipant.setMetadata === 'function') {
          await room.localParticipant.setMetadata(JSON.stringify({ raisedHand: next }));
        }
      } catch (e: unknown) {
        setRaisedHand(next ? false : true);
        setRaisedHandParticipants((prev) => {
          const identity = room.localParticipant?.identity;
          if (!identity) return prev;
          const nextSet = new Set(prev);
          if (next) nextSet.delete(identity);
          else nextSet.add(identity);
          return nextSet;
        });
        onRaiseHandError?.(e instanceof Error ? e : new Error(String(e)));
      }
    }, 500);
  }, [room, raisedHand, onRaiseHandError]);

  const participants = room?.remoteParticipants
    ? Array.from(room.remoteParticipants.values())
    : [];

  return {
    pCount,
    participants,
    raisedHand,
    raisedHandParticipants,
    toggleRaiseHand,
    localIdentity: room?.localParticipant?.identity ?? 'You',
  };
}
