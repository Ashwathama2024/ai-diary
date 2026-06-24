import { Platform } from 'react-native';
import * as Speech from 'expo-speech';
import { WhisperModel } from '@/types';

// ═══════════════════════════════════════════════════════════════════════════
// ── WHISPER TRANSCRIPTION ─────────────────────────────────────────────────
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Transcribes an audio file using OpenAI's Whisper API.
 * Handles both web (blob URL) and native (file URI) platforms.
 * @returns The transcribed text string.
 */
export async function transcribeAudio(
  fileUri: string,
  apiKey: string,
  model: WhisperModel = 'whisper-1',
): Promise<string> {
  if (!apiKey) {
    throw new Error('OpenAI API key is required for voice transcription. Add it in Settings.');
  }

  if (!fileUri) {
    throw new Error('No audio file to transcribe.');
  }

  // Build multipart form data (platform-specific)
  const formData = new FormData();

  if (Platform.OS === 'web') {
    // Web: fetch the blob URL and append the actual Blob/File object
    let blob: Blob;
    try {
      const fileResponse = await fetch(fileUri);
      blob = await fileResponse.blob();
    } catch (err) {
      throw new Error('Failed to read the recorded audio file.');
    }

    if (blob.size === 0) {
      throw new Error('Recording produced an empty file. Please try again.');
    }

    // Web MediaRecorder produces webm; Whisper accepts it
    const ext = blob.type.includes('webm') ? 'webm' : 'm4a';
    const file = new File([blob], `recording.${ext}`, { type: blob.type || 'audio/webm' });
    formData.append('file', file);
  } else {
    // Native (iOS/Android): use the RN { uri, type, name } pattern
    formData.append('file', {
      uri: fileUri,
      type: 'audio/m4a',
      name: 'recording.m4a',
    } as any);
  }

  formData.append('model', model);

  // Send to Whisper API
  let response: Response;
  try {
    response = await fetch('https://api.openai.com/v1/audio/transcriptions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
      },
      body: formData,
    });
  } catch (err) {
    throw new Error('Network error — check your internet connection and try again.');
  }

  if (!response.ok) {
    let errorMsg = `Transcription failed (${response.status})`;
    try {
      const errBody = await response.json();
      if (errBody?.error?.message) {
        errorMsg = errBody.error.message;
      }
    } catch {}
    throw new Error(errorMsg);
  }

  const data = await response.json();
  const text = data?.text?.trim();

  if (!text) {
    throw new Error('No speech detected. Please speak clearly and try again.');
  }

  return text;
}


// ═══════════════════════════════════════════════════════════════════════════
// ── TEXT-TO-SPEECH (TTS) ──────────────────────────────────────────────────
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Speaks text aloud using the device's native TTS engine.
 * Stops any currently playing speech before starting.
 */
export function speakText(
  text: string,
  options?: {
    rate?: number;
    pitch?: number;
    language?: string;
    onDone?: () => void;
  },
): void {
  // Stop any ongoing speech first
  Speech.stop();

  // Clean formatting characters for natural speech
  const cleaned = text
    .replace(/[*_~`#>|]/g, '')     // markdown formatting
    .replace(/\[.*?\]\(.*?\)/g, '') // markdown links
    .replace(/\n{2,}/g, '. ')      // paragraph breaks → pause
    .replace(/\n/g, ' ')           // single newlines → space
    .replace(/\s{2,}/g, ' ')       // collapse whitespace
    .trim();

  if (!cleaned) return;

  Speech.speak(cleaned, {
    rate: options?.rate ?? 0.95,
    pitch: options?.pitch ?? 1.0,
    language: options?.language ?? 'en-US',
    onDone: options?.onDone,
  });
}

/**
 * Stops any currently playing speech.
 */
export function stopSpeaking(): void {
  Speech.stop();
}

/**
 * Checks if the TTS engine is currently speaking.
 */
export async function isSpeakingAsync(): Promise<boolean> {
  return Speech.isSpeakingAsync();
}
