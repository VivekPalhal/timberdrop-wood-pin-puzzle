import React from 'react';
import { AnimatePresence, motion } from 'motion/react';

export interface WipeTransitionState {
  active: boolean;
  kicker: string;
  title: string;
  subtitle?: string;
}

interface WoodScreenWipeProps {
  transition: WipeTransitionState | null;
}

const SLAT_COUNT = 5;

export const WoodScreenWipe: React.FC<WoodScreenWipeProps> = ({ transition }) => {
  return (
    <AnimatePresence>
      {transition && transition.active && (
        <motion.div
          key="wood-screen-wipe"
          className="fixed inset-0 z-[100] pointer-events-auto overflow-hidden flex flex-col"
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 1 }}
        >
          {/* 5 Staggered Carved Oak Plank Slats */}
          {Array.from({ length: SLAT_COUNT }).map((_, idx) => {
            const fromLeft = idx % 2 === 0;
            return (
              <motion.div
                key={idx}
                initial={{ x: fromLeft ? '-102%' : '102%' }}
                animate={{ x: '0%' }}
                exit={{ x: fromLeft ? '102%' : '-102%' }}
                transition={{
                  duration: 0.36,
                  delay: idx * 0.035,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="relative flex-1 w-full flex items-center justify-between px-6 sm:px-12 border-y-2 border-[#231208] shadow-[inset_0_2px_0_rgba(255,232,196,0.22),0_10px_24px_rgba(0,0,0,0.55)]"
                style={{
                  background:
                    idx % 2 === 0
                      ? 'linear-gradient(180deg, #8B5428 0%, #6E3F19 55%, #583011 100%)'
                      : 'linear-gradient(180deg, #7A4821 0%, #5F3515 55%, #4A270D 100%)',
                }}
              >
                {/* Left Brass Rivet Studs */}
                <div className="flex items-center gap-3">
                  <span className="w-3.5 h-3.5 rounded-full bg-[#D99B4E] border-2 border-[#231208] shadow-inner" />
                  <span className="w-2.5 h-2.5 rounded-full bg-[#B4762A] border border-[#231208] hidden sm:inline-block" />
                </div>

                {/* Subtle Horizontal Wood Grain Lines */}
                <div className="flex-1 mx-6 h-2 border-y border-[#3E210B]/35 opacity-60 pointer-events-none" />

                {/* Right Brass Rivet Studs */}
                <div className="flex items-center gap-3">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#B4762A] border border-[#231208] hidden sm:inline-block" />
                  <span className="w-3.5 h-3.5 rounded-full bg-[#D99B4E] border-2 border-[#231208] shadow-inner" />
                </div>
              </motion.div>
            );
          })}

          {/* Centered Carved Workshop Sign Crest */}
          <motion.div
            initial={{ opacity: 0, scale: 0.86, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: -10 }}
            transition={{
              duration: 0.2,
              delay: 0.08,
              ease: [0.16, 1, 0.3, 1],
            }}
            className="absolute inset-0 flex items-center justify-center p-4 pointer-events-none"
          >
            <div className="wood-panel-dark rounded-3xl px-8 py-6 max-w-md w-full text-center border-4 border-[#F5A623] shadow-[0_20px_50px_rgba(0,0,0,0.75)]">
              <div className="text-xs font-semibold text-[#FACC15] mb-1">
                {transition.kicker}
              </div>
              <div className="text-2xl sm:text-3xl font-display font-bold text-[#FFF8EE] tracking-tight">
                {transition.title}
              </div>
              {transition.subtitle && (
                <div className="text-xs sm:text-sm text-[#D7B384] mt-1.5 line-clamp-2">
                  {transition.subtitle}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
