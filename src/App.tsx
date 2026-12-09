import React, { useState, useEffect, useRef, useCallback } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Diamond,
  Settings,
  Pause,
  Play,
  RotateCcw,
  Undo2,
  Hammer,
  Disc,
  Ban,
  Lightbulb,
  Volume2,
  VolumeX,
  Music,
  LayoutGrid,
  Tv,
  X,
  Clock,
  Check,
} from 'lucide-react';
import { INITIAL_LEVELS } from './data/levels';
import {
  ActiveTool,
  GameState,
  LevelData,
  MarbleSkinDef,
  MarbleSkinId,
  PlayerSaveData,
} from './types/game';
import { WoodPuzzleCanvas, WoodPuzzleCanvasHandle } from './components/WoodPuzzleCanvas';
import { LevelSelectScreen } from './components/LevelSelectScreen';
import { WoodScreenWipe, WipeTransitionState } from './components/WoodScreenWipe';
import { WoodChipVictoryOverlay } from './components/WoodChipVictoryOverlay';
import { MarbleShopModal } from './components/MarbleShopModal';
import {
  soundEngine,
  WORKSHOP_MUSIC_TRACKS,
  MusicTrackId,
} from './utils/soundEngine';

const SAVE_STORAGE_KEY = 'timberdrop_save_v1';

const DEFAULT_SAVE: PlayerSaveData = {
  gems: 55, // Starts at 55 gems as specified in prompt Section 3.9
  unlockedLevel: 1,
  levelProgress: {},
  soundEnabled: true,
  musicEnabled: true,
  unlockedSkins: ['classic'],
  selectedSkin: 'classic',
};

export default function App() {
  const [levels] = useState<LevelData[]>(INITIAL_LEVELS);

  const [saveData, setSaveData] = useState<PlayerSaveData>(() => {
    try {
      const raw = localStorage.getItem(SAVE_STORAGE_KEY);
      if (raw) {
        return { ...DEFAULT_SAVE, ...JSON.parse(raw) };
      }
    } catch {
      // ignore
    }
    return DEFAULT_SAVE;
  });

  const [gameState, setGameState] = useState<GameState>('LEVEL_SELECT');
  const [currentLevelId, setCurrentLevelId] = useState<number>(1);
  const [timeRemaining, setTimeRemaining] = useState<number>(180);
  const [activeTool, setActiveTool] = useState<ActiveTool>('NONE');
  const [undoAvailableCount, setUndoAvailableCount] = useState<number>(0);
  const [freeUndoRemaining, setFreeUndoRemaining] = useState<number>(1);
  const [usedPowerUpInRun, setUsedPowerUpInRun] = useState<boolean>(false);
  const [showHintBanner, setShowHintBanner] = useState<boolean>(false);

  // Screen-wipe transition state
  const [wipeTransition, setWipeTransition] = useState<WipeTransitionState | null>(null);
  const wipeTimeoutRef = useRef<number[]>([]);

  // Win / Lose summary states
  const [lastEarnedStars, setLastEarnedStars] = useState<number>(3);
  const [lastEarnedGems, setLastEarnedGems] = useState<number>(20);
  const [loseReason, setLoseReason] = useState<'OUT_OF_BOUNDS' | 'HAZARD_CUP' | 'TIMEOUT'>('OUT_OF_BOUNDS');

  // Modals & Audio Settings
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [marbleShopOpen, setMarbleShopOpen] = useState<boolean>(false);
  const [masterVolume, setMasterVolume] = useState<number>(() => soundEngine.getMasterVolume());
  const [sfxVolume, setSfxVolume] = useState<number>(() => soundEngine.getSfxVolume());
  const [musicVolume, setMusicVolume] = useState<number>(() => soundEngine.getMusicVolume());
  const [uiVolume, setUiVolume] = useState<number>(() => soundEngine.getUiVolume());
  const [mutedAll, setMutedAll] = useState<boolean>(() => soundEngine.isMuted());
  const [selectedMusicTrack, setSelectedMusicTrack] = useState<MusicTrackId>(() =>
    soundEngine.getMusicTrack()
  );
  const [rewardedAdState, setRewardedAdState] = useState<{
    active: boolean;
    secondsLeft: number;
    rewardType: 'GEMS' | 'CONTINUE';
  } | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const canvasRef = useRef<WoodPuzzleCanvasHandle | null>(null);

  const currentLevel = levels.find((l) => l.id === currentLevelId) || levels[0];

  // Cleanup any active transition timers on unmount
  useEffect(() => {
    return () => {
      wipeTimeoutRef.current.forEach((id) => clearTimeout(id));
    };
  }, []);

  // Sync saveData to localStorage & soundEngine
  useEffect(() => {
    try {
      localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(saveData));
    } catch {
      // ignore
    }
    soundEngine.setSoundEnabled(saveData.soundEnabled);
    soundEngine.setMusicEnabled(saveData.musicEnabled);
  }, [saveData]);

  // Smoothly duck BGM when game is paused or settings/shop modals are open (Section 58)
  useEffect(() => {
    const isPausedState =
      gameState === 'PAUSED' || settingsOpen || marbleShopOpen || Boolean(rewardedAdState?.active);
    soundEngine.setGamePaused(isPausedState);
  }, [gameState, settingsOpen, marbleShopOpen, rewardedAdState]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(null), 2600);
    return () => clearTimeout(t);
  }, [toastMessage]);

  const triggerScreenWipe = useCallback(
    (
      kicker: string,
      title: string,
      subtitle: string | undefined,
      onMidpointSwap: () => void
    ) => {
      wipeTimeoutRef.current.forEach((id) => clearTimeout(id));
      wipeTimeoutRef.current = [];

      soundEngine.playShutterWipe();
      setWipeTransition({
        active: true,
        kicker,
        title,
        subtitle,
      });

      // Swap underlying screen while wooden shutters are closed
      const t1 = window.setTimeout(() => {
        onMidpointSwap();
      }, 400);

      // Retract wooden shutters smoothly
      const t2 = window.setTimeout(() => {
        soundEngine.playShutterWipe();
        setWipeTransition(null);
      }, 820);

      wipeTimeoutRef.current.push(t1, t2);
    },
    []
  );

  // Immediately reset or start level state (used inside wipe midpoint or quick same-level restart)
  const applyLevelStart = useCallback(
    (levelId: number) => {
      const target = levels.find((l) => l.id === levelId) || levels[0];
      setCurrentLevelId(target.id);
      setTimeRemaining(target.timeLimit || 180);
      setActiveTool('NONE');
      setFreeUndoRemaining(1);
      setUsedPowerUpInRun(false);
      setShowHintBanner(false);
      setGameState('PLAYING');
      const chosenTrack = soundEngine.selectMusicForLevel(target);
      setSelectedMusicTrack(chosenTrack);
      setTimeout(() => {
        canvasRef.current?.resetLevelPhysics();
      }, 15);
    },
    [levels]
  );

  // Start or transition to a level with the Framer Motion wooden screen wipe
  const startLevelWithWipe = useCallback(
    (levelId: number) => {
      const target = levels.find((l) => l.id === levelId) || levels[0];
      triggerScreenWipe(
        `Workshop Stage ${target.id}`,
        target.title,
        target.subtitle,
        () => {
          applyLevelStart(target.id);
        }
      );
    },
    [applyLevelStart, levels, triggerScreenWipe]
  );

  // Transition back to Level Select Map with the wooden screen wipe
  const returnToMapWithWipe = useCallback(() => {
    if (gameState === 'LEVEL_SELECT') return;
    triggerScreenWipe(
      'Master Carpenter’s Workbench',
      'Level Select Map',
      'Choose your next wooden pin contraption',
      () => {
        setActiveTool('NONE');
        setShowHintBanner(false);
        setGameState('LEVEL_SELECT');
      }
    );
  }, [gameState, triggerScreenWipe]);

  // Countdown timer during active gameplay
  useEffect(() => {
    if (
      gameState !== 'PLAYING' ||
      settingsOpen ||
      marbleShopOpen ||
      rewardedAdState?.active ||
      wipeTransition?.active
    ) {
      return;
    }

    const timer = setInterval(() => {
      setTimeRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          soundEngine.playLoseSound('TIMEOUT');
          setLoseReason('TIMEOUT');
          setGameState('GAME_OVER');
          return 0;
        }
        if (prev <= 16) {
          soundEngine.playTimerTick(prev <= 6);
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [gameState, settingsOpen, marbleShopOpen, rewardedAdState, wipeTransition]);

  // Rewarded Video Ad simulation countdown (compatible with CrazyGames / Poki SDK pattern)
  useEffect(() => {
    if (!rewardedAdState || !rewardedAdState.active) return;
    if (rewardedAdState.secondsLeft <= 0) {
      const type = rewardedAdState.rewardType;
      setRewardedAdState(null);
      soundEngine.playWinFanfare();

      if (type === 'GEMS') {
        soundEngine.playGemCollect();
        setSaveData((prev) => ({ ...prev, gems: prev.gems + 25 }));
        showToast('+25 Gems added from Rewarded Ad!');
      } else if (type === 'CONTINUE') {
        setTimeRemaining((prev) => Math.max(60, prev + 60));
        setGameState('PLAYING');
        canvasRef.current?.undoLastMove();
        showToast('Continued level with +60s and Undo!');
      }
      return;
    }

    const adInterval = setTimeout(() => {
      setRewardedAdState((prev) =>
        prev ? { ...prev, secondsLeft: prev.secondsLeft - 1 } : null
      );
    }, 1000);
    return () => clearTimeout(adInterval);
  }, [rewardedAdState, showToast]);

  const handleWin = useCallback(
    (wrongPulls: number) => {
      const timeSpent = (currentLevel.timeLimit || 180) - timeRemaining;
      const threeThresh = currentLevel.starThresholds?.threeStars ?? 35;
      const twoThresh = currentLevel.starThresholds?.twoStars ?? 75;

      let stars = 3;
      if (wrongPulls > 1 || (timeSpent > twoThresh && usedPowerUpInRun)) {
        stars = 1;
      } else if (wrongPulls === 1 || timeSpent > threeThresh || usedPowerUpInRun) {
        stars = 2;
      }

      const gemReward = stars === 3 ? 25 : stars === 2 ? 15 : 10;
      setLastEarnedStars(stars);
      setLastEarnedGems(gemReward);

      setSaveData((prev) => {
        const existing = prev.levelProgress[currentLevel.id];
        const bestStars = Math.max(existing?.stars || 0, stars);
        const bestTime = existing
          ? Math.min(existing.bestTimeSpent, timeSpent)
          : timeSpent;
        const nextUnlocked = Math.max(
          prev.unlockedLevel,
          Math.min(levels.length, currentLevel.id + 1)
        );
        return {
          ...prev,
          gems: prev.gems + gemReward,
          unlockedLevel: nextUnlocked,
          levelProgress: {
            ...prev.levelProgress,
            [currentLevel.id]: {
              stars: bestStars,
              bestTimeSpent: bestTime,
            },
          },
        };
      });

      setGameState('ROUND_SUMMARY');
    },
    [currentLevel, levels.length, timeRemaining, usedPowerUpInRun]
  );

  const handleLose = useCallback((reason: 'OUT_OF_BOUNDS' | 'HAZARD_CUP') => {
    setLoseReason(reason);
    setGameState('GAME_OVER');
  }, []);

  // Format seconds as MM:SS
  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${mins}:${rem < 10 ? '0' : ''}${rem}`;
  };

  // Sidebar Power-up Handlers
  const handleUndoClick = () => {
    if (undoAvailableCount === 0) {
      soundEngine.playUIError();
      showToast('No pin pulls to undo yet!');
      return;
    }
    if (freeUndoRemaining > 0) {
      if (canvasRef.current?.undoLastMove()) {
        setFreeUndoRemaining((prev) => prev - 1);
        showToast('Undid last move (Free Undo used)');
      }
      return;
    }
    if (saveData.gems < 5) {
      soundEngine.playUIError();
      showToast('Need 5 Gems to Undo! Watch a quick ad for +25 Gems.');
      return;
    }
    if (canvasRef.current?.undoLastMove()) {
      setSaveData((prev) => ({ ...prev, gems: prev.gems - 5 }));
      showToast('Undid last move (-5 Gems)');
    }
  };

  const handleSelectPowerTool = (tool: ActiveTool, cost: number, label: string) => {
    soundEngine.playButtonClick();
    if (activeTool === tool) {
      setActiveTool('NONE');
      return;
    }
    if (saveData.gems < cost) {
      soundEngine.playUIError();
      showToast(`Need ${cost} Gems for ${label}! Tap "+25 Free" in top bar.`);
      return;
    }

    if (tool === 'REMOVE_OBSTACLE') {
      const pulled = canvasRef.current?.autoPullNextOptimalPin();
      if (pulled) {
        setSaveData((prev) => ({ ...prev, gems: prev.gems - cost }));
        setUsedPowerUpInRun(true);
        showToast(`Auto-pulled the optimal pin! (-${cost} Gems)`);
      } else {
        setActiveTool('REMOVE_OBSTACLE');
      }
      return;
    }

    setActiveTool(tool);
    showToast(`${label} armed! Tap on the board to use (-${cost} Gems on use).`);
  };

  const handleToolConsumed = (tool: ActiveTool) => {
    const cost = tool === 'HAMMER' ? 15 : tool === 'DRILL' ? 15 : 10;
    setSaveData((prev) => ({ ...prev, gems: Math.max(0, prev.gems - cost) }));
    setUsedPowerUpInRun(true);
    setActiveTool('NONE');
  };

  const handleHintClick = () => {
    soundEngine.playButtonClick();
    if (!showHintBanner) {
      if (saveData.gems < 5) {
        soundEngine.playUIError();
        showToast('Need 5 Gems for Hint! Watch an ad for +25 Gems.');
        return;
      }
      setSaveData((prev) => ({ ...prev, gems: prev.gems - 5 }));
      setShowHintBanner(true);
    }
    canvasRef.current?.triggerHint();
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#24150E] text-[#FFF8EE]">
      {/* Framer Motion Carved Wooden Shutter Screen-Wipe Overlay */}
      <WoodScreenWipe transition={wipeTransition} />

      {/* Top Navigation Bar (Strict 3-Zone Contract) */}
      <header className="w-full bg-[#311B0E] border-b-2 border-[#1A0D06] px-4 sm:px-8 py-3 flex items-center justify-between z-30">
        {/* Zone 1: Single text element Brand Wordmark */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            soundEngine.playButtonClick();
            returnToMapWithWipe();
          }}
          className="text-xl sm:text-2xl font-display font-bold tracking-tight text-[#FDE68A] hover:text-white transition-colors whitespace-nowrap"
        >
          TimberDrop
        </a>

        {/* Zone 2: Clean text navigation links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#E5C396]">
          <button
            onClick={() => {
              soundEngine.playButtonClick();
              returnToMapWithWipe();
            }}
            className={`hover:text-white transition-colors cursor-pointer whitespace-nowrap ${
              gameState === 'LEVEL_SELECT' ? 'text-white underline underline-offset-4' : ''
            }`}
          >
            Level Map
          </button>
          <button
            onClick={() => {
              soundEngine.playButtonClick();
              if (gameState === 'LEVEL_SELECT') {
                startLevelWithWipe(currentLevelId);
              }
            }}
            className={`hover:text-white transition-colors cursor-pointer whitespace-nowrap ${
              gameState === 'PLAYING' ? 'text-white underline underline-offset-4' : ''
            }`}
          >
            Active Puzzle
          </button>
          <button
            onClick={() => {
              soundEngine.playButtonClick();
              setMarbleShopOpen(true);
            }}
            className="hover:text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            Marble Skins
          </button>
          <button
            onClick={() => {
              soundEngine.playButtonClick();
              setSettingsOpen(true);
            }}
            className="hover:text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            Workshop Settings
          </button>
        </nav>

        {/* Zone 3: Primary Actions (Gem Currency + Settings) */}
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => {
              soundEngine.playButtonClick();
              setRewardedAdState({ active: true, secondsLeft: 3, rewardType: 'GEMS' });
            }}
            title="Watch a 3s Rewarded Ad for +25 Gems"
            className="px-3.5 py-1.5 rounded-xl bg-[#4A2C18] hover:bg-[#5E381F] border-2 border-[#231208] flex items-center gap-2 text-sm font-bold text-[#FFF8EE] cursor-pointer transition-colors whitespace-nowrap"
          >
            <Diamond className="w-4 h-4 text-[#38BDF8] fill-[#38BDF8]" />
            <span className="font-mono-num">{saveData.gems}</span>
            <span className="text-xs text-[#FACC15] font-semibold ml-1">+25 Free</span>
          </button>

          <button
            onClick={() => {
              soundEngine.playMenuOpen();
              setSettingsOpen(true);
            }}
            className="p-2 rounded-xl bg-[#4A2C18] hover:bg-[#5E381F] border-2 border-[#231208] text-[#FDE68A] cursor-pointer transition-colors"
            aria-label="Open Settings"
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Toast Feedback Banner */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            key="toast-banner"
            initial={{ opacity: 0, y: -12, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.95 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="fixed top-16 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-xl bg-[#3E210B] border-2 border-[#F5A623] text-xs sm:text-sm font-semibold text-[#FFF8EE] shadow-xl"
          >
            {toastMessage}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content Area with Framer Motion Transitions */}
      <main className="flex-1 flex flex-col justify-center overflow-hidden">
        <AnimatePresence mode="wait">
          {gameState === 'LEVEL_SELECT' ? (
            <motion.div
              key="level-select-view"
              initial={{ opacity: 0, scale: 0.98, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98, y: -8 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="w-full"
            >
              <LevelSelectScreen
                levels={levels}
                unlockedLevel={saveData.unlockedLevel}
                levelProgress={saveData.levelProgress}
                onSelectLevel={(id) => startLevelWithWipe(id)}
                onUnlockAllLevels={() => {
                  setSaveData((prev) => ({ ...prev, unlockedLevel: levels.length }));
                  showToast('All 10 workshop levels unlocked!');
                }}
                onOpenMarbleShop={() => setMarbleShopOpen(true)}
              />
            </motion.div>
          ) : (
            /* Gameplay View */
            <motion.div
              key={`gameplay-view-${currentLevel.id}`}
              initial={{ opacity: 0, scale: 0.98, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98, y: -8 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="w-full max-w-[1160px] mx-auto px-3 sm:px-6 py-3 sm:py-5 flex flex-col gap-3"
            >
              {/* Gameplay Top HUD Bar */}
              <div className="wood-panel-dark rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
                {/* Left: Level Info & Pause/Map Buttons */}
                <div className="flex items-center gap-2.5">
                  <button
                    onClick={() => {
                      soundEngine.playButtonClick();
                      returnToMapWithWipe();
                    }}
                    className="p-2 rounded-xl bg-[#5C361B] hover:bg-[#704322] border border-[#231208] text-[#FDE68A] cursor-pointer"
                    title="Back to Level Map"
                  >
                    <LayoutGrid className="w-5 h-5" />
                  </button>
                  <button
                    onClick={() => {
                      soundEngine.playButtonClick();
                      setGameState((prev) => (prev === 'PAUSED' ? 'PLAYING' : 'PAUSED'));
                    }}
                    className="p-2 rounded-xl bg-[#5C361B] hover:bg-[#704322] border border-[#231208] text-[#FFF8EE] cursor-pointer"
                    title={gameState === 'PAUSED' ? 'Resume' : 'Pause'}
                  >
                    {gameState === 'PAUSED' ? (
                      <Play className="w-5 h-5 fill-current" />
                    ) : (
                      <Pause className="w-5 h-5" />
                    )}
                  </button>
                  <button
                    onClick={() => {
                      soundEngine.playButtonClick();
                      applyLevelStart(currentLevel.id);
                    }}
                    className="p-2 rounded-xl bg-[#5C361B] hover:bg-[#704322] border border-[#231208] text-[#FFF8EE] cursor-pointer"
                    title="Restart Level"
                  >
                    <RotateCcw className="w-5 h-5" />
                  </button>
                  <div className="ml-1">
                    <div className="text-base sm:text-lg font-display font-bold text-[#FFF8EE] leading-tight">
                      Level {currentLevel.id} · {currentLevel.title}
                    </div>
                    <div className="text-xs text-[#D7B384] hidden sm:block">
                      {currentLevel.subtitle}
                    </div>
                  </div>
                </div>

                {/* Center: Countdown Timer */}
                <div
                  className={`px-5 py-1.5 rounded-xl border-2 flex items-center gap-2 font-mono-num text-xl sm:text-2xl font-bold ${
                    timeRemaining <= 25
                      ? 'bg-red-950/90 border-red-500 text-red-200 animate-pulse'
                      : 'bg-[#261307] border-[#6E3F19] text-[#FDE68A]'
                  }`}
                >
                  <Clock className="w-5 h-5 text-[#F5A623]" />
                  <span>{formatTime(timeRemaining)}</span>
                </div>

                {/* Right: Quick Sound & Music Toggles + Hint Button */}
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      soundEngine.playButtonClick();
                      setSaveData((prev) => ({
                        ...prev,
                        soundEnabled: !prev.soundEnabled,
                      }));
                    }}
                    title={saveData.soundEnabled ? 'Mute Sound Effects' : 'Unmute Sound Effects'}
                    className={`p-2 rounded-xl border cursor-pointer transition-colors ${
                      saveData.soundEnabled
                        ? 'bg-[#4E2C14] border-[#4ADE80] text-[#4ADE80]'
                        : 'bg-[#361E0E] border-[#231208] text-[#9CA3AF]'
                    }`}
                  >
                    {saveData.soundEnabled ? (
                      <Volume2 className="w-4 h-4" />
                    ) : (
                      <VolumeX className="w-4 h-4" />
                    )}
                  </button>
                  <button
                    onClick={() => {
                      soundEngine.playButtonClick();
                      setSaveData((prev) => ({
                        ...prev,
                        musicEnabled: !prev.musicEnabled,
                      }));
                    }}
                    title={saveData.musicEnabled ? 'Mute Background Music' : 'Play Background Music'}
                    className={`p-2 rounded-xl border cursor-pointer transition-colors ${
                      saveData.musicEnabled
                        ? 'bg-[#4E2C14] border-[#FACC15] text-[#FACC15]'
                        : 'bg-[#361E0E] border-[#231208] text-[#9CA3AF]'
                    }`}
                  >
                    <Music className="w-4 h-4" />
                  </button>
                  <button
                    onClick={handleHintClick}
                    className="wood-btn-amber px-3.5 py-2 rounded-xl text-xs sm:text-sm font-display font-bold text-[#261307] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Lightbulb className="w-4 h-4 fill-current" />
                    <span>Hint (5 Gems)</span>
                  </button>
                </div>
              </div>

              {/* Active Tool or Hint Instruction Bar */}
              {(activeTool !== 'NONE' || showHintBanner) && (
                <div className="px-4 py-2.5 rounded-xl bg-[#3E210B] border-2 border-[#F5A623] flex items-center justify-between gap-4 text-xs sm:text-sm">
                  <div className="font-medium text-[#FFF8EE]">
                    {activeTool === 'HAMMER' && (
                      <span>
                        <strong>Hammer Mode Active:</strong> Tap any wooden plank on the board to smash and remove it (-15 Gems).
                      </span>
                    )}
                    {activeTool === 'DRILL' && (
                      <span>
                        <strong>Drill Mode Active:</strong> Tap anywhere on the board or inside a plank to insert a new wooden pin (-15 Gems).
                      </span>
                    )}
                    {activeTool === 'REMOVE_OBSTACLE' && (
                      <span>
                        <strong>Remove Obstacle Mode:</strong> Tap any pin or blocking plank to remove it immediately (-10 Gems).
                      </span>
                    )}
                    {activeTool === 'NONE' && showHintBanner && (
                      <span>
                        <strong>Carpenter’s Hint:</strong> {currentLevel.hintText}
                      </span>
                    )}
                  </div>
                  <button
                    onClick={() => {
                      setActiveTool('NONE');
                      setShowHintBanner(false);
                    }}
                    className="text-xs font-bold text-[#FACC15] hover:underline cursor-pointer whitespace-nowrap"
                  >
                    Dismiss
                  </button>
                </div>
              )}

              {/* Center Puzzle Arena + Right Sidebar Tools */}
              <div className="flex flex-col lg:flex-row items-center justify-center gap-4">
                {/* Matter.js Wood Puzzle Canvas */}
                <div className="flex-1 w-full flex items-center justify-center">
                  <WoodPuzzleCanvas
                    ref={canvasRef}
                    level={currentLevel}
                    isPaused={
                      gameState !== 'PLAYING' ||
                      settingsOpen ||
                      marbleShopOpen ||
                      Boolean(rewardedAdState?.active) ||
                      Boolean(wipeTransition?.active)
                    }
                    activeTool={activeTool}
                    selectedSkin={saveData.selectedSkin || 'classic'}
                    onToolConsumed={handleToolConsumed}
                    onWin={handleWin}
                    onLose={handleLose}
                    onUndoCountChange={setUndoAvailableCount}
                  />
                </div>

                {/* Right Sidebar: Vertical Stack of Power-Up Tools */}
                <aside className="wood-panel-dark rounded-2xl p-3 flex lg:flex-col items-center justify-center gap-3 w-full lg:w-[116px] shrink-0">
                  {/* 1. Undo Button */}
                  <button
                    onClick={handleUndoClick}
                    className={`w-full py-3 px-2 rounded-xl border-2 flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                      undoAvailableCount > 0
                        ? 'bg-[#5C361B] hover:bg-[#704322] border-[#3E210B] text-[#FFF8EE]'
                        : 'bg-[#362011] border-[#231208] text-[#8C6D53] opacity-65'
                    }`}
                    title="Undo last pin pull"
                  >
                    <Undo2 className="w-6 h-6 text-[#FDE68A]" />
                    <span className="font-display font-bold text-xs whitespace-nowrap">Undo</span>
                    <span className="text-[11px] font-mono-num text-[#D7B384] whitespace-nowrap">
                      {freeUndoRemaining > 0 ? '1 Free' : '5 Gems'}
                    </span>
                  </button>

                  {/* 2. Remove Obstacle / Auto-Pull Optimal Pin */}
                  <button
                    onClick={() =>
                      handleSelectPowerTool('REMOVE_OBSTACLE', 10, 'Auto-Pull Pin')
                    }
                    className={`w-full py-3 px-2 rounded-xl border-2 flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                      activeTool === 'REMOVE_OBSTACLE'
                        ? 'bg-[#379B23] border-white text-white scale-105'
                        : 'bg-[#5C361B] hover:bg-[#704322] border-[#3E210B] text-[#FFF8EE]'
                    }`}
                    title="Automatically pull the next correct pin in the sequence"
                  >
                    <Ban className="w-6 h-6 text-[#4ADE80]" />
                    <span className="font-display font-bold text-xs whitespace-nowrap">
                      Pull Pin
                    </span>
                    <span className="text-[11px] font-mono-num text-[#D7B384] whitespace-nowrap">
                      10 Gems
                    </span>
                  </button>

                  {/* 3. Hammer (Smash Plank) */}
                  <button
                    onClick={() => handleSelectPowerTool('HAMMER', 15, 'Hammer Smash')}
                    className={`w-full py-3 px-2 rounded-xl border-2 flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                      activeTool === 'HAMMER'
                        ? 'bg-red-600 border-white text-white scale-105'
                        : 'bg-[#5C361B] hover:bg-[#704322] border-[#3E210B] text-[#FFF8EE]'
                    }`}
                    title="Smash and remove any wooden plank obstacle"
                  >
                    <Hammer className="w-6 h-6 text-[#F87171]" />
                    <span className="font-display font-bold text-xs whitespace-nowrap">
                      Hammer
                    </span>
                    <span className="text-[11px] font-mono-num text-[#D7B384] whitespace-nowrap">
                      15 Gems
                    </span>
                  </button>

                  {/* 4. Drill (Add New Pin) */}
                  <button
                    onClick={() => handleSelectPowerTool('DRILL', 15, 'Carpenter Drill')}
                    className={`w-full py-3 px-2 rounded-xl border-2 flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                      activeTool === 'DRILL'
                        ? 'bg-[#D97706] border-white text-white scale-105'
                        : 'bg-[#5C361B] hover:bg-[#704322] border-[#3E210B] text-[#FFF8EE]'
                    }`}
                    title="Drill and insert a new wooden pin anywhere on the board"
                  >
                    <Disc className="w-6 h-6 text-[#FACC15]" />
                    <span className="font-display font-bold text-xs whitespace-nowrap">
                      Add Pin
                    </span>
                    <span className="text-[11px] font-mono-num text-[#D7B384] whitespace-nowrap">
                      15 Gems
                    </span>
                  </button>
                </aside>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* WIN SCREEN MODAL (Framer Motion Wooden-Chip Particle System & Carved Victory Plaque) */}
      <AnimatePresence>
        {gameState === 'ROUND_SUMMARY' && (
          <WoodChipVictoryOverlay
            levelId={currentLevel.id}
            levelTitle={currentLevel.title}
            totalLevels={levels.length}
            earnedStars={lastEarnedStars}
            earnedGems={lastEarnedGems}
            onReplay={() => {
              soundEngine.playButtonClick();
              applyLevelStart(currentLevel.id);
            }}
            onNextLevel={() => {
              soundEngine.playButtonClick();
              const nextId =
                currentLevel.id < levels.length ? currentLevel.id + 1 : 1;
              startLevelWithWipe(nextId);
            }}
          />
        )}
      </AnimatePresence>

      {/* LOSE / RETRY MODAL */}
      <AnimatePresence>
        {gameState === 'GAME_OVER' && (
          <motion.div
            key="lose-modal"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.9, y: 14, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.9, y: 10, opacity: 0 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="wood-panel-dark rounded-3xl p-7 sm:p-8 w-full max-w-md text-center flex flex-col items-center gap-5"
            >
              <div className="px-3.5 py-1 rounded-lg bg-red-950 border border-red-500/50 text-red-300 text-xs font-semibold">
                {loseReason === 'TIMEOUT'
                  ? 'Time Ran Out!'
                  : loseReason === 'HAZARD_CUP'
                    ? 'Landed in Hazard Trap!'
                    : 'Marble Missed the Basket!'}
              </div>

              <h2 className="text-3xl font-display font-bold text-[#FFF8EE]">
                {loseReason === 'TIMEOUT' ? 'Out of Time!' : 'Oops! Try Again'}
              </h2>

              <p className="text-sm text-[#D7B384] leading-relaxed">
                {currentLevel.hintText}
              </p>

              <div className="flex flex-col gap-3 w-full mt-1">
                <button
                  onClick={() => {
                    soundEngine.playButtonClick();
                    applyLevelStart(currentLevel.id);
                  }}
                  className="wood-btn-green w-full py-3.5 px-6 rounded-xl font-display font-bold text-lg text-white flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-5 h-5" />
                  <span>Try Again</span>
                </button>

                <button
                  onClick={() => {
                    soundEngine.playButtonClick();
                    setRewardedAdState({
                      active: true,
                      secondsLeft: 3,
                      rewardType: 'CONTINUE',
                    });
                  }}
                  className="wood-btn-amber w-full py-3 px-5 rounded-xl font-display font-bold text-base text-[#261307] flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <Tv className="w-5 h-5" />
                  <span>Watch Ad to Undo & Continue (+60s)</span>
                </button>

                <button
                  onClick={() => {
                    soundEngine.playButtonClick();
                    returnToMapWithWipe();
                  }}
                  className="py-2 text-xs font-semibold text-[#D7B384] hover:text-white cursor-pointer"
                >
                  Back to Level Select
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* SETTINGS / PAUSE MODAL */}
      {(settingsOpen || gameState === 'PAUSED') && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="wood-panel-dark rounded-3xl p-6 sm:p-8 w-full max-w-md flex flex-col gap-5">
            <div className="flex items-center justify-between border-b border-[#FFF8EE]/10 pb-4">
              <h2 className="text-2xl font-display font-bold text-[#FFF8EE]">
                Workshop Settings
              </h2>
              <button
                onClick={() => {
                  soundEngine.playMenuClose();
                  setSettingsOpen(false);
                  if (gameState === 'PAUSED') setGameState('PLAYING');
                }}
                className="p-2 rounded-xl bg-[#5C361B] hover:bg-[#704322] text-[#FFF8EE] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Sound & Music Controls (Section 6 & 53: Master, Music, SFX, UI Volume + Mute All) */}
            <div className="flex flex-col gap-3">
              {/* Master Volume & Mute All Header Card */}
              <div className="w-full p-3.5 rounded-2xl bg-[#2A170B] border-2 border-[#4A2C18] flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-display font-bold text-sm text-[#FFF8EE]">
                    Master Audio Bus
                  </span>
                  <button
                    onClick={() => {
                      const nextMuted = !mutedAll;
                      setMutedAll(nextMuted);
                      soundEngine.setMuted(nextMuted);
                      if (!nextMuted) soundEngine.playToggle(true);
                    }}
                    className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                      mutedAll
                        ? 'bg-red-700 text-white'
                        : 'bg-[#3E210B] text-[#FDE68A] hover:bg-[#5C361B]'
                    }`}
                  >
                    {mutedAll ? 'Muted All (Tap to Unmute)' : 'Mute All'}
                  </button>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-[#D7B384] w-16">Master</span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={masterVolume}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      setMasterVolume(v);
                      soundEngine.setMasterVolume(v);
                      if (v > 0 && mutedAll) setMutedAll(false);
                    }}
                    className="flex-1 accent-[#F5A623] cursor-pointer"
                  />
                  <span className="text-xs font-mono-num text-[#FDE68A] w-10 text-right">
                    {Math.round(masterVolume * 100)}%
                  </span>
                </div>
              </div>

              <div className="w-full p-4 rounded-2xl bg-[#2A170B] border-2 border-[#4A2C18] flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    {saveData.soundEnabled && !mutedAll ? (
                      <Volume2 className="w-5 h-5 text-[#4ADE80]" />
                    ) : (
                      <VolumeX className="w-5 h-5 text-[#9CA3AF]" />
                    )}
                    <span className="font-display font-bold text-base text-[#FFF8EE]">
                      Wood & Marble Sound FX
                    </span>
                  </div>
                  <button
                    onClick={() => {
                      const next = !saveData.soundEnabled;
                      setSaveData((prev) => ({
                        ...prev,
                        soundEnabled: next,
                      }));
                      if (next) soundEngine.playToggle(true);
                    }}
                    className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                      saveData.soundEnabled
                        ? 'bg-[#38B828] text-white'
                        : 'bg-[#3E210B] text-[#A88B73]'
                    }`}
                  >
                    {saveData.soundEnabled ? 'ON' : 'OFF'}
                  </button>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-[#D7B384] w-16">SFX Vol</span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={sfxVolume}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      setSfxVolume(v);
                      soundEngine.setSfxVolume(v);
                    }}
                    onMouseUp={() => soundEngine.playWoodKnock(0.8)}
                    onTouchEnd={() => soundEngine.playWoodKnock(0.8)}
                    className="flex-1 accent-[#F5A623] cursor-pointer"
                  />
                  <span className="text-xs font-mono-num text-[#FDE68A] w-10 text-right">
                    {Math.round(sfxVolume * 100)}%
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-[#D7B384] w-16">UI Vol</span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={uiVolume}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      setUiVolume(v);
                      soundEngine.setUiVolume(v);
                    }}
                    onMouseUp={() => soundEngine.playUIClick()}
                    onTouchEnd={() => soundEngine.playUIClick()}
                    className="flex-1 accent-[#F5A623] cursor-pointer"
                  />
                  <span className="text-xs font-mono-num text-[#FDE68A] w-10 text-right">
                    {Math.round(uiVolume * 100)}%
                  </span>
                </div>
              </div>

              <div className="w-full p-4 rounded-2xl bg-[#2A170B] border-2 border-[#4A2C18] flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Music
                      className={`w-5 h-5 ${
                        saveData.musicEnabled && !mutedAll ? 'text-[#FACC15]' : 'text-[#9CA3AF]'
                      }`}
                    />
                    <span className="font-display font-bold text-base text-[#FFF8EE]">
                      Workshop Background Music
                    </span>
                  </div>
                  <button
                    onClick={() => {
                      const next = !saveData.musicEnabled;
                      setSaveData((prev) => ({
                        ...prev,
                        musicEnabled: next,
                      }));
                      soundEngine.playToggle(next);
                    }}
                    className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                      saveData.musicEnabled
                        ? 'bg-[#38B828] text-white'
                        : 'bg-[#3E210B] text-[#A88B73]'
                    }`}
                  >
                    {saveData.musicEnabled ? 'ON' : 'OFF'}
                  </button>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-[#D7B384] w-16">Music</span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={musicVolume}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      setMusicVolume(v);
                      soundEngine.setMusicVolume(v);
                    }}
                    className="flex-1 accent-[#F5A623] cursor-pointer"
                  />
                  <span className="text-xs font-mono-num text-[#FDE68A] w-10 text-right">
                    {Math.round(musicVolume * 100)}%
                  </span>
                </div>

                {/* Built-in Workshop Soundtrack Selector (Crossfades on change) */}
                <div className="grid grid-cols-2 gap-2 pt-1">
                  {WORKSHOP_MUSIC_TRACKS.map((track) => {
                    const isSelected = selectedMusicTrack === track.id;
                    return (
                      <button
                        key={track.id}
                        onClick={() => {
                          soundEngine.playUIClick();
                          soundEngine.changeMusic(track.id);
                          setSelectedMusicTrack(track.id);
                          if (!saveData.musicEnabled) {
                            setSaveData((prev) => ({ ...prev, musicEnabled: true }));
                          }
                        }}
                        className={`p-2.5 rounded-xl border text-left transition-all flex items-center justify-between gap-2 cursor-pointer ${
                          isSelected
                            ? 'bg-[#4E2C14] border-[#FACC15] text-[#FFF8EE]'
                            : 'bg-[#1F1007] border-[#3E210B] text-[#D7B384] hover:border-[#784727]'
                        }`}
                      >
                        <span className="text-xs font-display font-bold truncate">
                          {track.name}
                        </span>
                        {isSelected && (
                          <Check className="w-3.5 h-3.5 text-[#FACC15] shrink-0 stroke-[3]" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Navigation Actions */}
            <div className="flex flex-col gap-2.5 pt-2">
              <button
                onClick={() => {
                  soundEngine.playButtonClick();
                  setSettingsOpen(false);
                  setMarbleShopOpen(true);
                }}
                className="wood-btn-green w-full py-3 rounded-xl font-display font-bold text-base text-white flex items-center justify-center gap-2 cursor-pointer"
              >
                <Disc className="w-5 h-5" />
                <span>Open Workshop Marble Skins</span>
              </button>

              {gameState !== 'LEVEL_SELECT' && (
                <>
                  <button
                    onClick={() => {
                      soundEngine.playButtonClick();
                      setSettingsOpen(false);
                      applyLevelStart(currentLevel.id);
                    }}
                    className="wood-btn-amber w-full py-3 rounded-xl font-display font-bold text-base text-[#261307] cursor-pointer"
                  >
                    Restart Current Level
                  </button>
                  <button
                    onClick={() => {
                      soundEngine.playButtonClick();
                      setSettingsOpen(false);
                      returnToMapWithWipe();
                    }}
                    className="w-full py-3 rounded-xl bg-[#5C361B] hover:bg-[#704322] font-display font-bold text-base text-[#FFF8EE] cursor-pointer"
                  >
                    Quit to Level Map
                  </button>
                </>
              )}

              <button
                onClick={() => {
                  soundEngine.playButtonClick();
                  setSaveData(DEFAULT_SAVE);
                  setSettingsOpen(false);
                  setGameState('LEVEL_SELECT');
                  showToast('Progress reset to 55 Gems & Level 1!');
                }}
                className="w-full py-2.5 rounded-xl bg-[#261307] hover:bg-red-950/60 text-xs font-semibold text-[#D7B384] hover:text-red-200 cursor-pointer mt-1"
              >
                Reset Saved Progress (55 Gems)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* WORKSHOP MARBLE SKINS SHOP MODAL */}
      <AnimatePresence>
        {marbleShopOpen && (
          <MarbleShopModal
            gems={saveData.gems}
            unlockedSkins={saveData.unlockedSkins || ['classic']}
            selectedSkin={saveData.selectedSkin || 'classic'}
            onSelectSkin={(skinId: MarbleSkinId) => {
              setSaveData((prev) => ({
                ...prev,
                selectedSkin: skinId,
              }));
              showToast('Equipped new marble skin!');
            }}
            onUnlockSkin={(skin: MarbleSkinDef) => {
              if (saveData.gems < skin.cost) {
                soundEngine.playUIError();
                showToast(`Need ${skin.cost} Gems to unlock ${skin.name}! Tap "+25 Free Gems".`);
                return;
              }
              soundEngine.playGemCollect();
              soundEngine.playMarbleDrop(skin.materialTag);
              setSaveData((prev) => {
                const currentUnlocked = prev.unlockedSkins || ['classic'];
                const nextUnlocked = currentUnlocked.includes(skin.id)
                  ? currentUnlocked
                  : [...currentUnlocked, skin.id];
                return {
                  ...prev,
                  gems: prev.gems - skin.cost,
                  unlockedSkins: nextUnlocked,
                  selectedSkin: skin.id,
                };
              });
              showToast(`Unlocked & equipped ${skin.name}! (-${skin.cost} Gems)`);
            }}
            onWatchAdForGems={() => {
              setRewardedAdState({ active: true, secondsLeft: 3, rewardType: 'GEMS' });
            }}
            onClose={() => setMarbleShopOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* REWARDED VIDEO AD SDK PREVIEW OVERLAY */}
      {rewardedAdState && rewardedAdState.active && (
        <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4">
          <div className="wood-panel-dark rounded-3xl p-8 max-w-sm w-full text-center flex flex-col items-center gap-4">
            <Tv className="w-12 h-12 text-[#FACC15] animate-bounce" />
            <div className="text-xs font-semibold text-[#D7B384]">
              CrazyGames / Poki Rewarded Video SDK Preview
            </div>
            <h3 className="text-2xl font-display font-bold text-[#FFF8EE]">
              {rewardedAdState.rewardType === 'GEMS'
                ? 'Unlocking +25 Free Gems...'
                : 'Restoring Last Move + 60s...'}
            </h3>
            <div className="w-16 h-16 rounded-full bg-[#261307] border-4 border-[#F5A623] flex items-center justify-center font-mono-num text-2xl font-bold text-[#FDE68A]">
              {rewardedAdState.secondsLeft}s
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
