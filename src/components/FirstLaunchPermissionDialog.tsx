import React from 'react';
import {Lock} from 'lucide-react';

interface FirstLaunchPermissionDialogProps {
  visible: boolean;
  accentColor: string;
  onGrant: () => void;
  onDismiss: () => void;
}

export const FirstLaunchPermissionDialog: React.FC<
  FirstLaunchPermissionDialogProps
> = ({visible, accentColor, onGrant, onDismiss}) => {
  if (!visible) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-between bg-[#0B0D14] px-6 py-8 pt-safe pb-safe overflow-y-auto">
      <div className="h-4 shrink-0" />

      {/* Centered Brand Header */}
      <div className="flex flex-col items-center text-center my-6">
        <div className="w-24 h-24 rounded-full overflow-hidden shadow-2xl shadow-black/70">
          <img
            src="/pwa-512x512.png"
            alt="Vesper Music"
            className="w-full h-full object-cover"
          />
        </div>
        <h1
          className="mt-5 font-display text-[27px] font-bold tracking-tight"
          style={{color: accentColor}}
        >
          Vesper Music
        </h1>
        <p className="mt-1.5 text-[15px] text-zinc-400">
          Your music, beautifully organized
        </p>
      </div>

      {/* Lower Onboarding Permission Card */}
      <div className="w-full max-w-sm flex flex-col items-center">
        <div className="w-full rounded-[28px] bg-[#161925] p-6 sm:p-7 shadow-2xl">
          <div
            className="w-12 h-12 rounded-full flex items-center justify-center"
            style={{backgroundColor: `${accentColor}2A`}}
          >
            <Lock className="w-5 h-5" style={{color: accentColor}} />
          </div>

          <h2 className="mt-5 font-display text-[22px] font-bold text-white leading-tight">
            Access your music
          </h2>

          <p className="mt-2.5 text-sm text-zinc-300 leading-relaxed">
            Vesper Music needs access to your device storage and notifications
            to find and play the music you already have. Nothing is uploaded —
            everything stays on your device.
          </p>

          <button
            type="button"
            onClick={onGrant}
            className="mt-6 w-full h-[52px] rounded-full text-[15px] font-semibold text-zinc-950 transition-opacity hover:opacity-90 active:scale-[0.99]"
            style={{backgroundColor: accentColor}}
          >
            Grant access
          </button>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          className="mt-3 px-4 py-2 text-xs font-medium text-zinc-500 hover:text-zinc-300 transition-colors"
        >
          Not now
        </button>
      </div>
    </div>
  );
};
