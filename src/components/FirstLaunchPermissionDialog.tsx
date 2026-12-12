import React from 'react';
import {FolderOpen} from 'lucide-react';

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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-md p-5">
      <div className="w-full max-w-sm rounded-3xl bg-[#141824]/95 border border-white/[0.14] p-6 shadow-2xl space-y-4">
        <div
          className="w-12 h-12 rounded-2xl flex items-center justify-center"
          style={{backgroundColor: `${accentColor}26`}}
        >
          <FolderOpen className="w-6 h-6" style={{color: accentColor}} />
        </div>

        <div className="space-y-2">
          <h2 className="font-display text-lg font-semibold text-white">
            Allow Audio Storage Access
          </h2>
          <p className="text-sm text-zinc-300 leading-relaxed">
            Vesper Music needs permission to read audio files on your device so
            it can display and play your songs, albums, folders, and lossless
            tracks offline.
          </p>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onDismiss}
            className="px-4 py-2.5 rounded-xl text-sm font-medium text-zinc-400 hover:text-zinc-100 hover:bg-white/5 transition-colors"
          >
            Not Now
          </button>
          <button
            type="button"
            onClick={onGrant}
            className="px-5 py-2.5 rounded-xl text-sm font-semibold text-zinc-950 transition-opacity hover:opacity-90"
            style={{backgroundColor: accentColor}}
          >
            Grant Permission
          </button>
        </div>
      </div>
    </div>
  );
};
