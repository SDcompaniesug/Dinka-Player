import React, {useEffect} from 'react';
import {motion, AnimatePresence} from 'motion/react';

interface SplashScreenOverlayProps {
  visible: boolean;
  onComplete: () => void;
}

export const SplashScreenOverlay: React.FC<SplashScreenOverlayProps> = ({
  visible,
  onComplete,
}) => {
  useEffect(() => {
    if (!visible) return;
    const timer = window.setTimeout(onComplete, 1350);
    return () => window.clearTimeout(timer);
  }, [visible, onComplete]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="vesper-splash"
          initial={{opacity: 1}}
          exit={{opacity: 0, transition: {duration: 0.45, ease: [0.16, 1, 0.3, 1]}}}
          onClick={onComplete}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#09090b] select-none cursor-pointer"
        >
          <motion.div
            initial={{opacity: 0, scale: 0.9}}
            animate={{opacity: 1, scale: 1}}
            transition={{duration: 0.55, ease: [0.16, 1, 0.3, 1]}}
            className="relative flex flex-col items-center"
          >
            <div className="relative w-28 h-28 sm:w-32 sm:h-32 rounded-3xl overflow-hidden shadow-2xl shadow-black/80 border border-amber-400/20">
              <img
                src="/pwa-512x512.png"
                alt="Vesper Audio app icon"
                className="w-full h-full object-cover"
              />
            </div>

            <motion.h1
              initial={{opacity: 0, y: 8}}
              animate={{opacity: 1, y: 0}}
              transition={{delay: 0.18, duration: 0.45, ease: [0.16, 1, 0.3, 1]}}
              className="mt-6 font-display text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-100"
            >
              Vesper Audio
            </motion.h1>

            <motion.p
              initial={{opacity: 0}}
              animate={{opacity: 1}}
              transition={{delay: 0.32, duration: 0.4}}
              className="mt-2 text-xs text-zinc-400 tracking-wide"
            >
              Lossless Playback · 10-Band EQ · Offline Library
            </motion.p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
