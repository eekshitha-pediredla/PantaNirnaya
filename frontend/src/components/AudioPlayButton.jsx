import React, { useState } from 'react';
import { Loader2, Square, Volume2 } from 'lucide-react';
import { speakText, stopAllSpeech, unlockAudioPlayback } from '../services/speech';
import { useApp } from '../context/AppContext';

export default function AudioPlayButton({ text, language, label, size = 'md', className = '' }) {
  const { lang, t } = useApp();
  const [status, setStatus] = useState('idle'); // idle | loading | speaking

  const handleClick = async (e) => {
    e?.stopPropagation?.();
    if (status === 'speaking' || status === 'loading') {
      stopAllSpeech();
      setStatus('idle');
      return;
    }
    unlockAudioPlayback();
    setStatus('loading');
    await speakText(text, language || lang, {
      onStart: () => setStatus('speaking'),
      onEnd: () => setStatus('idle'),
      onError: () => setStatus('idle'),
    });
  };

  const sizeClass =
    size === 'lg'
      ? 'px-5 py-3 text-base rounded-2xl'
      : size === 'sm'
      ? 'px-3 py-1.5 text-xs rounded-xl'
      : 'px-4 py-2 text-sm rounded-xl';

  return (
    <button
      type="button"
      onClick={handleClick}
      className={`inline-flex items-center justify-center gap-2 font-bold transition active:scale-95 ${
        status === 'speaking'
          ? 'bg-red-600 text-white hover:bg-red-700'
          : 'bg-brand-yellow text-brand-dark hover:bg-amber-300'
      } ${sizeClass} ${className}`}
    >
      {status === 'loading' ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : status === 'speaking' ? (
        <Square className="h-4 w-4 fill-current" />
      ) : (
        <Volume2 className="h-4 w-4" />
      )}
      <span>
        {status === 'loading'
          ? lang === 'te'
            ? 'సిద్ధమవుతోంది...'
            : 'Preparing...'
          : status === 'speaking'
          ? t.stopAudio
          : label || t.listen}
      </span>
    </button>
  );
}
