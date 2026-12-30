import React from 'react';
import { Mic, MicOff } from 'lucide-react';
import { useApp } from '../context/AppContext';

export default function VoiceMicButton({
  listening,
  onClick,
  size = 'lg',
  disabled = false,
  label,
}) {
  const { t } = useApp();

  const dim =
    size === 'xl'
      ? 'h-28 w-28 sm:h-32 sm:w-32'
      : size === 'lg'
      ? 'h-24 w-24'
      : 'h-16 w-16';

  const iconDim = size === 'xl' ? 'h-12 w-12' : size === 'lg' ? 'h-10 w-10' : 'h-7 w-7';

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative z-10">
        <button
          type="button"
          onClick={onClick}
          disabled={disabled}
          aria-label={listening ? t.listening : t.tapToSpeak}
          className={`relative flex ${dim} items-center justify-center rounded-full shadow-xl transition active:scale-95 disabled:opacity-50 ${
            listening
              ? 'mic-pulse bg-red-600 text-white ring-8 ring-red-200'
              : 'bg-brand-green text-white ring-8 ring-brand-light hover:bg-brand-dark'
          }`}
        >
          {listening ? <MicOff className={iconDim} /> : <Mic className={iconDim} />}
        </button>
      </div>
      <div className="text-center">
        <div className="text-sm font-bold text-brand-dark">
          {label || (listening ? t.listening : t.tapToSpeak)}
        </div>
      </div>
    </div>
  );
}
