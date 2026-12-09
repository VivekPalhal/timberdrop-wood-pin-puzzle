import React from 'react';
import { Check, Disc, Lock, Play, Star, Sparkles } from 'lucide-react';
import { LevelData, LevelProgress } from '../types/game';
import { soundEngine } from '../utils/soundEngine';

interface LevelSelectScreenProps {
  levels: LevelData[];
  unlockedLevel: number;
  levelProgress: Record<number, LevelProgress>;
  onSelectLevel: (levelId: number) => void;
  onUnlockAllLevels: () => void;
  onOpenMarbleShop: () => void;
}

export const LevelSelectScreen: React.FC<LevelSelectScreenProps> = ({
  levels,
  unlockedLevel,
  levelProgress,
  onSelectLevel,
  onUnlockAllLevels,
  onOpenMarbleShop,
}) => {
  const totalStarsEarned = Object.values(levelProgress).reduce((acc, p) => acc + (p.stars || 0), 0);
  const maxStars = levels.length * 3;
  const currentActiveLevelId = Math.min(unlockedLevel, levels.length);
  const currentActiveLevel = levels.find((l) => l.id === currentActiveLevelId) || levels[0];

  // Slight organic workshop scatter offsets so nodes look like wooden pegs on a workbench board
  const nodeOffsets = [
    'translate-y-0',
    '-translate-y-2',
    'translate-y-1',
    '-translate-y-1',
    'translate-y-2',
    '-translate-y-2',
    'translate-y-0',
    'translate-y-2',
    '-translate-y-1',
    'translate-y-0',
  ];

  return (
    <div className="w-full max-w-[1180px] mx-auto px-4 sm:px-6 py-6 flex flex-col gap-8">
      {/* Hero / Current Frontier Banner */}
      <div className="wood-bg-pattern rounded-3xl p-6 sm:p-8 border-4 border-[#3E210B] shadow-[0_18px_40px_rgba(0,0,0,0.55)] relative overflow-hidden">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 relative z-10">
          <div className="max-w-xl">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#3E210B] mb-2">
              <span>Master Carpenter’s Workbench</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">
                {totalStarsEarned} / {maxStars} Stars Earned
              </span>
              <span aria-hidden="true">·</span>
              <span>{levels.length} Hand-Crafted Puzzles</span>
            </div>
            <h1
              className="text-3xl sm:text-4xl font-bold text-[#261307] tracking-tight mb-2"
              style={{ textWrap: 'balance' }}
            >
              Pull the Wooden Pins. Guide the Marble Home.
            </h1>
            <p className="text-[#4A2811] text-base font-medium leading-relaxed">
              Observe the hinged oak beams, plan your pull sequence, and let Matter.js gravity cascade the marbles into the checkmark barrel before the timer runs out.
            </p>
          </div>

          {/* Primary Play CTA Card */}
          <div className="wood-panel-dark rounded-2xl p-5 w-full lg:w-auto min-w-[290px] flex flex-col items-center text-center gap-3">
            <div className="text-xs font-medium text-[#E6C594]">
              Next Up · Level {currentActiveLevel.id}
            </div>
            <div className="text-xl font-display font-bold text-[#FFF8EE]">
              {currentActiveLevel.title}
            </div>
            <button
              onMouseEnter={() => soundEngine.playUIHover()}
              onClick={() => {
                soundEngine.playLevelSelect();
                onSelectLevel(currentActiveLevel.id);
              }}
              className="wood-btn-green w-full py-3.5 px-8 rounded-xl font-display font-bold text-xl text-white flex items-center justify-center gap-2.5 cursor-pointer transition-transform hover:scale-[1.02] whitespace-nowrap"
            >
              <Play className="w-6 h-6 fill-current" />
              <span>Play Level {currentActiveLevel.id}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Wooden Pegboard Level Nodes Grid */}
      <div className="wood-panel-dark rounded-3xl p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6 mb-6 border-b border-[#FFF8EE]/10">
          <div>
            <h2 className="text-2xl font-display font-bold text-[#FFF8EE]">
              Select Workshop Puzzle
            </h2>
            <p className="text-sm text-[#D7B384]">
              Complete levels to earn stars and gems, or unlock all levels to playtest any stage.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onMouseEnter={() => soundEngine.playUIHover()}
              onClick={() => {
                soundEngine.playMenuOpen();
                onOpenMarbleShop();
              }}
              className="px-4 py-2 rounded-xl bg-[#5C361B] hover:bg-[#704322] border-2 border-[#2A1508] text-xs font-semibold text-[#FFF8EE] flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
            >
              <Disc className="w-4 h-4 text-[#38BDF8]" />
              <span>Marble Skins</span>
            </button>
            {unlockedLevel < levels.length && (
              <button
                onClick={() => {
                  soundEngine.playButtonClick();
                  onUnlockAllLevels();
                }}
                className="px-4 py-2 rounded-xl bg-[#5C361B] hover:bg-[#704322] border-2 border-[#2A1508] text-xs font-semibold text-[#FDE68A] flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
              >
                <Sparkles className="w-4 h-4" />
                <span>Unlock All for Playtest</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-6 sm:gap-8 py-2">
          {levels.map((lvl, idx) => {
            const isUnlocked = lvl.id <= unlockedLevel;
            const prog = levelProgress[lvl.id];
            const isCompleted = Boolean(prog && prog.stars > 0);
            const isCurrent = lvl.id === currentActiveLevelId;
            const offsetClass = nodeOffsets[idx % nodeOffsets.length];

            return (
              <div
                key={lvl.id}
                className={`flex flex-col items-center group ${offsetClass} transition-transform duration-150`}
              >
                {/* Round Wooden Peg Level Node */}
                <button
                  disabled={!isUnlocked}
                  onMouseEnter={() => {
                    if (isUnlocked) soundEngine.playUIHover();
                  }}
                  onClick={() => {
                    soundEngine.playLevelSelect();
                    onSelectLevel(lvl.id);
                  }}
                  className={`relative w-24 h-24 sm:w-28 sm:h-28 rounded-full flex flex-col items-center justify-center transition-all duration-150 ${
                    isUnlocked
                      ? 'cursor-pointer hover:scale-105 active:scale-95'
                      : 'cursor-not-allowed opacity-60'
                  }`}
                >
                  {/* Outer Carved Wood Ring */}
                  <div
                    className={`w-full h-full rounded-full flex flex-col items-center justify-center border-4 shadow-[0_8px_0_#231208,0_14px_20px_rgba(0,0,0,0.45)] ${
                      isCurrent
                        ? 'bg-gradient-to-b from-[#F59E0B] to-[#B45309] border-[#FEF08A] ring-4 ring-[#FACC15]/40'
                        : isCompleted
                          ? 'bg-gradient-to-b from-[#A3622B] to-[#6E3E18] border-[#4ADE80]'
                          : isUnlocked
                            ? 'bg-gradient-to-b from-[#9A5B27] to-[#6B3B16] border-[#3E210B]'
                            : 'bg-gradient-to-b from-[#4A3222] to-[#332115] border-[#231208]'
                    }`}
                  >
                    {/* Inner Wood Grain Circle */}
                    <div className="w-[78%] h-[78%] rounded-full border-2 border-[#3E210B]/40 flex flex-col items-center justify-center bg-black/10">
                      {isUnlocked ? (
                        <>
                          <span className="font-display font-bold text-3xl sm:text-4xl text-[#FFF8EE] drop-shadow-[0_2px_2px_rgba(0,0,0,0.6)] font-mono-num">
                            {lvl.id}
                          </span>
                          <span className="text-[11px] font-semibold text-[#FDE68A] tracking-tight">
                            {(lvl.pins || []).length} {(lvl.pins || []).length === 1 ? 'Pin' : 'Pins'}
                          </span>
                        </>
                      ) : (
                        <Lock className="w-7 h-7 text-[#A88B73]" />
                      )}
                    </div>
                  </div>

                  {/* Completed Checkmark Badge */}
                  {isCompleted && (
                    <div className="absolute -top-1 -right-1 w-8 h-8 rounded-full bg-[#38B828] border-2 border-white shadow-md flex items-center justify-center">
                      <Check className="w-5 h-5 text-white stroke-[3]" />
                    </div>
                  )}

                  {/* Current Level Glowing Indicator */}
                  {isCurrent && (
                    <div className="absolute -top-2 left-1/2 -translate-x-1/2 bg-[#FEF08A] text-[#451A03] text-[10px] font-bold px-2 py-0.5 rounded-md border border-[#78350F] shadow whitespace-nowrap">
                      PLAY NOW
                    </div>
                  )}
                </button>

                {/* Level Title */}
                <div className="mt-3 text-center">
                  <div className="text-sm font-display font-semibold text-[#FFF8EE] truncate max-w-[140px]">
                    {lvl.title}
                  </div>

                  {/* 3 Stars Row */}
                  <div className="flex items-center justify-center gap-1 mt-1">
                    {[1, 2, 3].map((starNum) => {
                      const earned = (prog?.stars || 0) >= starNum;
                      return (
                        <Star
                          key={starNum}
                          className={`w-4 h-4 ${
                            earned
                              ? 'text-[#FACC15] fill-[#FACC15] drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]'
                              : 'text-[#5C3A21] fill-[#3A2212]'
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
