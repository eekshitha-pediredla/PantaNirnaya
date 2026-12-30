import { api } from './api';

export function isSpeechRecognitionSupported() {
  return Boolean(
    typeof window !== 'undefined' &&
      (window.SpeechRecognition || window.webkitSpeechRecognition)
  );
}

export function startSpeechRecognition({ lang = 'te-IN', onResult, onError, onEnd }) {
  const SpeechRecognition =
    typeof window !== 'undefined' &&
    (window.SpeechRecognition || window.webkitSpeechRecognition);

  if (!SpeechRecognition) {
    onError?.(
      'Speech recognition is not supported in this browser. Please type or tap a quick question.'
    );
    return null;
  }

  const recognition = new SpeechRecognition();
  recognition.lang = lang;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;
  recognition.continuous = false;

  recognition.onresult = (event) => {
    let transcript = '';
    for (let i = 0; i < event.results.length; i += 1) {
      transcript += event.results[i][0].transcript;
    }
    const isFinal = event.results[event.results.length - 1]?.isFinal;
    onResult?.(transcript.trim(), Boolean(isFinal));
  };

  recognition.onerror = (event) => {
    const map = {
      'not-allowed':
        'Microphone permission denied. Please allow mic access or type your question.',
      'no-speech': 'No speech detected. Please tap the mic and speak clearly.',
      network: 'Speech recognition network error. You can type or tap a quick prompt.',
    };
    onError?.(map[event.error] || `Voice error: ${event.error}`);
  };

  recognition.onend = () => onEnd?.();

  try {
    recognition.start();
    return recognition;
  } catch (err) {
    onError?.(err.message || 'Could not start microphone.');
    return null;
  }
}

// Persistent shared audio element unlocked on user gesture to defeat browser autoplay blocks
let sharedAudio = null;
let audioUnlocked = false;
let activeListeners = null;

// Tiny silent WAV to prime browser audio playback inside a synchronous click handler
const SILENT_WAV =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

function getSharedAudio() {
  if (typeof window === 'undefined') return null;
  if (!sharedAudio) {
    sharedAudio = new Audio();
    sharedAudio.preload = 'auto';
  }
  return sharedAudio;
}

/**
 * Call synchronously inside a click/tap handler (BEFORE any `await`) so Chromium
 * allows automatic voice playback when the AI response arrives milliseconds later.
 */
export function unlockAudioPlayback() {
  const audio = getSharedAudio();
  if (!audio || audioUnlocked) return;
  try {
    audio.src = SILENT_WAV;
    audio.volume = 0.01;
    const p = audio.play();
    if (p && typeof p.then === 'function') {
      p.then(() => {
        audio.pause();
        audio.volume = 1;
        audioUnlocked = true;
      }).catch(() => {
        audio.volume = 1;
      });
    }
  } catch {
    audio.volume = 1;
  }
}

export function stopAllSpeech() {
  if (typeof window !== 'undefined' && window.speechSynthesis) {
    window.speechSynthesis.cancel();
  }
  if (sharedAudio) {
    try {
      sharedAudio.pause();
      sharedAudio.currentTime = 0;
    } catch {
      // ignore
    }
  }
  if (activeListeners?.onEnd) {
    activeListeners.onEnd();
  }
  activeListeners = null;
}

/**
 * Guarantees audible Telugu & English voice playback:
 * 1) Calls backend `/api/voice/tts` (Bhashini -> Edge Neural te-IN-ShrutiNeural -> gTTS MP3).
 * 2) Plays real MP3 using the unlocked HTMLAudioElement.
 * 3) Falls back to browser SpeechSynthesis only if backend TTS is completely unavailable.
 */
export async function speakText(
  text,
  language = 'te',
  { onStart, onEnd, onError, onProvider } = {}
) {
  stopAllSpeech();
  if (!text || !text.trim()) return { provider: 'none' };

  activeListeners = { onEnd };
  onStart?.();

  // 1. Server-side natural neural MP3 TTS (works even when Windows has NO Telugu voice installed!)
  try {
    const res = await api.synthesizeTTS(text, language);
    if (res?.audio_base64) {
      const audio = getSharedAudio();
      if (!audio) throw new Error('Audio element unavailable');
      onProvider?.(res.provider || 'server_tts');

      const dataUrl = `data:${res.mime_type || 'audio/mpeg'};base64,${res.audio_base64}`;
      audio.src = dataUrl;
      audio.volume = 1.0;

      audio.onended = () => {
        if (activeListeners?.onEnd) activeListeners.onEnd();
        activeListeners = null;
      };
      audio.onerror = () => {
        onError?.('Audio playback failed in browser. Click Listen again to play.');
        if (activeListeners?.onEnd) activeListeners.onEnd();
        activeListeners = null;
      };

      await audio.play();
      audioUnlocked = true;
      return { provider: res.provider || 'server_tts', voice: res.voice };
    }
  } catch (err) {
    // If autoplay blocked specifically, notify cleanly instead of failing silently
    if (err?.name === 'NotAllowedError') {
      onError?.('Browser paused autoplay. Tap the yellow "Listen / వినండి" button to hear the answer.');
      onEnd?.();
      activeListeners = null;
      return { provider: 'autoplay_blocked' };
    }
    console.warn('[Speech] Server TTS failed, trying browser SpeechSynthesis:', err);
  }

  // 2. Fallback: browser SpeechSynthesis
  if (typeof window !== 'undefined' && window.speechSynthesis) {
    onProvider?.('browser_speech_synthesis');
    const utterance = new SpeechSynthesisUtterance(text);
    const hasTeluguScript = /[\u0C00-\u0C7F]/.test(text);
    utterance.lang = hasTeluguScript || language === 'te' ? 'te-IN' : 'en-IN';
    utterance.rate = 0.94;

    const voices = window.speechSynthesis.getVoices();
    const match =
      voices.find((v) =>
        v.lang.toLowerCase().startsWith(hasTeluguScript ? 'te' : 'en-in')
      ) || voices.find((v) => v.lang.toLowerCase().startsWith(language));

    if (match) {
      utterance.voice = match;
    } else if (hasTeluguScript) {
      onError?.(
        'Server voice unavailable and no local Telugu browser voice found. Please check backend connection.'
      );
      onEnd?.();
      activeListeners = null;
      return { provider: 'no_telugu_voice' };
    }

    utterance.onend = () => {
      onEnd?.();
      activeListeners = null;
    };
    utterance.onerror = () => {
      onError?.('Could not play audio output.');
      onEnd?.();
      activeListeners = null;
    };
    window.speechSynthesis.speak(utterance);
    return { provider: 'browser_speech_synthesis' };
  }

  onError?.('Audio output is not supported in this browser.');
  onEnd?.();
  activeListeners = null;
  return { provider: 'unavailable' };
}
