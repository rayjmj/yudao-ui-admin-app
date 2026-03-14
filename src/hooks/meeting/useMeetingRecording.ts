/**
 * Meeting recording and transcriptions
 */
import { useCallback, useEffect, useState } from 'react';
import {
  startRecording,
  stopRecording,
  getRecordingStatus,
  getTranscriptions,
} from '@/src/services/meeting/online';
import type { MeetingTranscriptionResp } from '@/src/services/meeting/online';

export function useMeetingRecording(meetingId: number, isHost: boolean) {
  const [recording, setRecording] = useState(false);
  const [recordingEgressId, setRecordingEgressId] = useState<string | null>(null);

  useEffect(() => {
    if (!meetingId || !isHost) return;
    getRecordingStatus(meetingId)
      .then((s) => {
        if (s.running && s.egressId) {
          setRecording(true);
          setRecordingEgressId(s.egressId);
        }
      })
      .catch(() => {});
  }, [meetingId, isHost]);

  const toggleRecording = useCallback(async () => {
    if (!meetingId || meetingId <= 0) return;
    if (recording && recordingEgressId) {
      await stopRecording(meetingId, recordingEgressId);
      setRecording(false);
      setRecordingEgressId(null);
    } else {
      const { egressId } = await startRecording(meetingId);
      setRecording(true);
      setRecordingEgressId(egressId);
    }
  }, [meetingId, recording, recordingEgressId]);

  return { recording, toggleRecording };
}

export function useMeetingTranscriptions(meetingId: number) {
  const [transcriptions, setTranscriptions] = useState<MeetingTranscriptionResp[]>([]);

  useEffect(() => {
    if (!meetingId || meetingId <= 0) return;
    const poll = async () => {
      try {
        const list = await getTranscriptions(meetingId);
        setTranscriptions(list ?? []);
      } catch {
        /* ignore */
      }
    };
    poll();
    const id = setInterval(poll, 2500);
    return () => clearInterval(id);
  }, [meetingId]);

  return { transcriptions };
}
