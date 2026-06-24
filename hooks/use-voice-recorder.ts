import { useState, useCallback, useRef, useEffect } from 'react';
import { useAudioRecorder, AudioModule, RecordingPresets } from 'expo-audio';
import { transcribeAudio, stopSpeaking } from '@/lib/voice-service';
import { WhisperModel } from '@/types';

export type VoiceState = 'idle' | 'recording' | 'transcribing';

const MAX_RECORDING_SECONDS = 120;

interface UseVoiceRecorderOptions {
  apiKey: string;
  whisperModel?: WhisperModel;
  onTranscription: (text: string) => void;
  onError: (error: string) => void;
}

interface UseVoiceRecorderReturn {
  voiceState: VoiceState;
  recordingDuration: number;
  startRecording: () => Promise<void>;
  stopRecording: () => Promise<void>;
  cancelRecording: () => void;
}

export function useVoiceRecorder(options: UseVoiceRecorderOptions): UseVoiceRecorderReturn {
  const { apiKey, whisperModel, onTranscription, onError } = options;

  const [voiceState, setVoiceState] = useState<VoiceState>('idle');
  const [recordingDuration, setRecordingDuration] = useState(0);

  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const autoStopRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Stable refs for callbacks (avoid stale closures)
  const onTranscriptionRef = useRef(onTranscription);
  const onErrorRef = useRef(onError);
  const apiKeyRef = useRef(apiKey);
  const whisperModelRef = useRef(whisperModel);
  useEffect(() => {
    onTranscriptionRef.current = onTranscription;
    onErrorRef.current = onError;
    apiKeyRef.current = apiKey;
    whisperModelRef.current = whisperModel;
  }, [onTranscription, onError, apiKey, whisperModel]);

  const clearTimers = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (autoStopRef.current) {
      clearTimeout(autoStopRef.current);
      autoStopRef.current = null;
    }
  }, []);

  const startRecording = useCallback(async () => {
    if (!apiKeyRef.current) {
      onErrorRef.current('OpenAI API key required. Add it in Settings.');
      return;
    }

    try {
      // Stop any ongoing TTS to prevent mic picking it up
      stopSpeaking();

      // Request microphone permission
      const status = await AudioModule.requestRecordingPermissionsAsync();
      if (!status.granted) {
        onErrorRef.current('Microphone permission is required for voice input.');
        return;
      }

      // Start recording
      await recorder.prepareToRecordAsync();
      recorder.record();

      setVoiceState('recording');
      setRecordingDuration(0);

      // Duration timer (1s interval)
      timerRef.current = setInterval(() => {
        setRecordingDuration(prev => prev + 1);
      }, 1000);

      // Auto-stop after max duration
      autoStopRef.current = setTimeout(() => {
        stopRecordingInternal();
      }, MAX_RECORDING_SECONDS * 1000);
    } catch (err: any) {
      setVoiceState('idle');
      onErrorRef.current(err.message || 'Failed to start recording.');
    }
  }, [recorder]);

  const stopRecordingInternal = useCallback(async () => {
    clearTimers();

    try {
      await recorder.stop();
      setVoiceState('transcribing');

      const uri = recorder.uri;
      if (!uri) {
        setVoiceState('idle');
        onErrorRef.current('Recording failed — no audio file produced.');
        return;
      }

      const text = await transcribeAudio(uri, apiKeyRef.current, whisperModelRef.current);
      setVoiceState('idle');
      setRecordingDuration(0);
      onTranscriptionRef.current(text);
    } catch (err: any) {
      setVoiceState('idle');
      setRecordingDuration(0);
      onErrorRef.current(err.message || 'Transcription failed.');
    }
  }, [recorder, clearTimers]);

  const stopRecording = useCallback(async () => {
    if (voiceState !== 'recording') return;
    await stopRecordingInternal();
  }, [voiceState, stopRecordingInternal]);

  const cancelRecording = useCallback(() => {
    clearTimers();
    try {
      recorder.stop();
    } catch {}
    setVoiceState('idle');
    setRecordingDuration(0);
  }, [recorder, clearTimers]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      clearTimers();
      try {
        recorder.stop();
      } catch {}
    };
  }, []);

  return {
    voiceState,
    recordingDuration,
    startRecording,
    stopRecording,
    cancelRecording,
  };
}
