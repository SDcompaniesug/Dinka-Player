import React, {useEffect} from 'react';
import {AnimatePresence, motion} from 'motion/react';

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
    const timer = window.setTimeout(onComplete, 1250);
    return () => window.clearTimeout(timer);
  }, [visible, onComplete]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="vesper-splash"
          initial={{opacity: 1}}
          exit={{opacity: 0, transition: {duration: 0.4, ease: [0.16, 1, 0.3, 1]}}}
          onClick={onComplete}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0B0D14] select-none cursor-pointer"
        >
          <motion.div
            initial={{opacity: 0, scale: 0.92}}
            animate={{opacity: 1, scale: 1}}
            transition={{duration: 0.5, ease: [0.16, 1, 0.3, 1]}}
            className="flex flex-col items-center"
          >
            <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-[28px] overflow-hidden shadow-2xl shadow-black/80 border border-white/10">
              <img
                src="/pwa-512x512.png"
                alt="Vesper Music"
                className="w-full h-full object-cover"
              />
            </div>

            <motion.h1
              initial={{opacity: 0, y: 8}}
              animate={{opacity: 1, y: 0}}
              transition={{delay: 0.16, duration: 0.4, ease: [0.16, 1, 0.3, 1]}}
              className="mt-5 font-display text-2xl sm:text-3xl font-semibold tracking-tight text-white"
            >
              Vesper Music
            </motion.h1>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
