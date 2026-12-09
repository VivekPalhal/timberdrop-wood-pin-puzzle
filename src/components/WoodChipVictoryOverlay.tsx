import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { ChevronRight, Diamond, RotateCcw, Sparkles, Star } from 'lucide-react';
import { soundEngine } from '../utils/soundEngine';

interface WoodChipVictoryOverlayProps {
  levelId: number;
  levelTitle: string;
  totalLevels: number;
  earnedStars: number;
  earnedGems: number;
  onReplay: () => void;
  onNextLevel: () => void;
}

type ChipVariant = 'bevel-chip' | 'curled-shaving' | 'oak-splinter' | 'dowel-peg';
type ConfettiShape = 'ribbon' | 'diamond' | 'star' | 'streamer' | 'spark-dot';

interface WoodChipParticle {
  id: string;
  variant: ChipVariant;
  startX: number;
  startY: number;
  peakX: number;
  peakY: number;
  endX: number;
  endY: number;
  startRotate: number;
  endRotate: number;
  scale: number;
  duration: number;
  delay: number;
  primaryColor: string;
  secondaryColor: string;
  borderColor: string;
}

interface ConfettiBurstParticle {
  id: string;
  shape: ConfettiShape;
  startX: number;
  startY: number;
  peakX: number;
  peakY: number;
  midX: number;
  midY: number;
  endX: number;
  endY: number;
  rotateStart: number;
  rotateMid: number;
  rotateEnd: number;
  flipX: number;
  scale: number;
  duration: number;
  delay: number;
  color: string;
  accentColor: string;
}

interface RadialSparkRay {
  id: string;
  angleDeg: number;
  distance: number;
  length: number;
  color: string;
  delay: number;
}

const WOOD_PALETTES = [
  { primary: '#E6A862', secondary: '#C8803F', border: '#5C3317' }, // Warm Maple
  { primary: '#D99B4E', secondary: '#A86523', border: '#4A250B' }, // Honey Oak
  { primary: '#FDE68A', secondary: '#D97706', border: '#78350F' }, // Birch & Amber Shaving
  { primary: '#9A5B27', secondary: '#6E3E18', border: '#2D1606' }, // Carved Walnut
  { primary: '#F59E0B', secondary: '#B45309', border: '#451A03' }, // Brass-Tinted Heartwood
];

const CONFETTI_PALETTES = [
  { main: '#4ADE80', accent: '#16A34A' }, // Victory Emerald
  { main: '#FACC15', accent: '#CA8A04' }, // Gilded Gold
  { main: '#FB7185', accent: '#E11D48' }, // Crimson Lacquer
  { main: '#38BDF8', accent: '#0284C7' }, // Diamond Sky
  { main: '#F59E0B', accent: '#B45309' }, // Workshop Brass
  { main: '#A78BFA', accent: '#7C3AED' }, // Royal Amethyst
  { main: '#FFF8EE', accent: '#FDE68A' }, // Ivory Birch
];

const CHIP_VARIANTS: ChipVariant[] = [
  'bevel-chip',
  'curled-shaving',
  'oak-splinter',
  'dowel-peg',
];

const CONFETTI_SHAPES: ConfettiShape[] = [
  'ribbon',
  'diamond',
  'star',
  'streamer',
  'spark-dot',
];

export const WoodChipVictoryOverlay: React.FC<WoodChipVictoryOverlayProps> = ({
  levelId,
  levelTitle,
  totalLevels,
  earnedStars,
  earnedGems,
  onReplay,
  onNextLevel,
}) => {
  const [burstSeed, setBurstSeed] = useState<number>(0);

  // Automatically trigger celebratory confetti burst, star pops & gem chime
  useEffect(() => {
    soundEngine.playConfettiBurst();
    const timers: number[] = [];
    for (let s = 1; s <= earnedStars; s++) {
      timers.push(
        window.setTimeout(() => {
          soundEngine.playStarPop(s);
        }, 120 + s * 110)
      );
    }
    timers.push(
      window.setTimeout(() => {
        soundEngine.playGemCollect();
      }, 420)
    );
    timers.push(
      window.setTimeout(() => {
        soundEngine.playConfettiBurst();
        setBurstSeed((s) => s + 1);
      }, 520)
    );
    return () => timers.forEach((t) => clearTimeout(t));
  }, [levelId, earnedStars]);

  // 1. Deterministically generate 36 tactile wooden-chip particles per burst
  const woodChips = useMemo<WoodChipParticle[]>(() => {
    const count = 36;
    return Array.from({ length: count }).map((_, i) => {
      const palette = WOOD_PALETTES[(i + burstSeed) % WOOD_PALETTES.length];
      const variant = CHIP_VARIANTS[(i + burstSeed * 2) % CHIP_VARIANTS.length];

      const emitterIndex = i % 3;
      const startX = emitterIndex === 0 ? -160 : emitterIndex === 1 ? 160 : 0;
      const startY = emitterIndex === 2 ? -65 : -35;

      const angle =
        emitterIndex === 0
          ? -Math.PI * (0.55 + ((i * 17) % 45) / 100)
          : emitterIndex === 1
            ? -Math.PI * (0.45 - ((i * 17) % 45) / 100)
            : -Math.PI * (0.2 + ((i * 23) % 60) / 100);

      const velocity = 145 + ((i * 37 + burstSeed * 19) % 240);
      const peakX = startX + Math.cos(angle) * velocity;
      const peakY = startY + Math.sin(angle) * velocity - 45;
      const endX = peakX + (Math.cos(angle) >= 0 ? 55 : -55) * (0.5 + (i % 5) * 0.18);
      const endY = 350 + ((i * 29) % 180);

      const spinDirection = i % 2 === 0 ? 1 : -1;
      const startRotate = ((i * 43) % 180) - 90;
      const endRotate = startRotate + spinDirection * (240 + ((i * 67) % 320));

      return {
        id: `chip-${burstSeed}-${i}`,
        variant,
        startX,
        startY,
        peakX,
        peakY,
        endX,
        endY,
        startRotate,
        endRotate,
        scale: 0.75 + ((i * 13) % 55) / 100,
        duration: 1.45 + ((i * 19) % 85) / 100,
        delay: (i % 10) * 0.03,
        primaryColor: palette.primary,
        secondaryColor: palette.secondary,
        borderColor: palette.border,
      };
    });
  }, [burstSeed]);

  // 2. Deterministically generate 64 festive Confetti & Particle Burst elements
  const confettiParticles = useMemo<ConfettiBurstParticle[]>(() => {
    const count = 64;
    return Array.from({ length: count }).map((_, i) => {
      const palette = CONFETTI_PALETTES[(i + burstSeed * 3) % CONFETTI_PALETTES.length];
      const shape = CONFETTI_SHAPES[(i + burstSeed) % CONFETTI_SHAPES.length];

      // 3 Emitters: Left Cannon (-220, 40), Right Cannon (220, 40), and Center Starburst (0, -40)
      const emitter = i % 3;
      const startX = emitter === 0 ? -210 : emitter === 1 ? 210 : 0;
      const startY = emitter === 2 ? -50 : 25;

      // Launch angles: cannons fire inward & high upward; center bursts 360° radially
      const spreadFrac = ((i * 31 + burstSeed * 13) % 100) / 100;
      const launchAngle =
        emitter === 0
          ? -Math.PI * (0.28 + spreadFrac * 0.42) // Up and right/outward
          : emitter === 1
            ? -Math.PI * (0.72 - spreadFrac * 0.42) // Up and left/outward
            : -Math.PI + spreadFrac * Math.PI * 2; // Full 360 radial burst

      const speed = 170 + ((i * 47 + burstSeed * 29) % 270);
      const peakX = startX + Math.cos(launchAngle) * speed;
      const peakY =
        emitter === 2
          ? startY + Math.sin(launchAngle) * speed * 0.85 - 60
          : startY + Math.sin(launchAngle) * speed - 75;

      // Flutter sway as confetti drifts down
      const flutterSway = (i % 2 === 0 ? 1 : -1) * (35 + (i % 7) * 12);
      const midX = peakX + flutterSway;
      const midY = peakY + 155 + (i % 5) * 22;
      const endX = peakX - flutterSway * 0.6 + (Math.cos(launchAngle) >= 0 ? 35 : -35);
      const endY = 420 + ((i * 37) % 210);

      const spinDir = i % 2 === 0 ? 1 : -1;
      const rotateStart = ((i * 29) % 180) - 90;
      const rotateMid = rotateStart + spinDir * (180 + (i % 4) * 65);
      const rotateEnd = rotateMid + spinDir * (220 + (i % 5) * 80);

      return {
        id: `confetti-${burstSeed}-${i}`,
        shape,
        startX,
        startY,
        peakX,
        peakY,
        midX,
        midY,
        endX,
        endY,
        rotateStart,
        rotateMid,
        rotateEnd,
        flipX: i % 2 === 0 ? 180 : -180,
        scale: 0.8 + ((i * 17) % 55) / 100,
        duration: 1.75 + ((i * 23) % 95) / 100,
        delay: (i % 14) * 0.025,
        color: palette.main,
        accentColor: palette.accent,
      };
    });
  }, [burstSeed]);

  // 3. Radial Starburst Spark Rays behind the Victory Card
  const sparkRays = useMemo<RadialSparkRay[]>(() => {
    const rayCount = 16;
    return Array.from({ length: rayCount }).map((_, i) => {
      const palette = CONFETTI_PALETTES[(i + burstSeed) % CONFETTI_PALETTES.length];
      return {
        id: `ray-${burstSeed}-${i}`,
        angleDeg: (360 / rayCount) * i + (burstSeed % 2) * 11,
        distance: 195 + (i % 3) * 38,
        length: 24 + (i % 2) * 14,
        color: palette.main,
        delay: (i % 4) * 0.02,
      };
    });
  }, [burstSeed]);

  return (
    <motion.div
      key="win-modal-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-hidden"
    >
      {/* Layer 1: Radial Particle Burst Shockwave & Starburst Rays */}
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none flex items-center justify-center overflow-hidden z-10"
      >
        {/* Expanding Golden Shockwave Ring */}
        <motion.div
          key={`shockwave-${burstSeed}`}
          initial={{ scale: 0.25, opacity: 0.95 }}
          animate={{ scale: 2.65, opacity: 0 }}
          transition={{ duration: 0.78, ease: 'easeOut' }}
          className="absolute w-64 h-64 rounded-full border-4 border-[#FACC15] shadow-[0_0_40px_rgba(250,204,21,0.65)]"
        />

        {/* Secondary Emerald Pulse Ring */}
        <motion.div
          key={`shockwave-emerald-${burstSeed}`}
          initial={{ scale: 0.18, opacity: 0.85 }}
          animate={{ scale: 2.15, opacity: 0 }}
          transition={{ duration: 0.68, delay: 0.08, ease: 'easeOut' }}
          className="absolute w-64 h-64 rounded-full border-2 border-[#4ADE80]"
        />

        {/* 16 Radial Starburst Spark Streaks */}
        {sparkRays.map((ray) => {
          const rad = (ray.angleDeg * Math.PI) / 180;
          const startDist = 45;
          const x1 = Math.cos(rad) * startDist;
          const y1 = Math.sin(rad) * startDist;
          const x2 = Math.cos(rad) * ray.distance;
          const y2 = Math.sin(rad) * ray.distance;

          return (
            <motion.div
              key={ray.id}
              initial={{
                x: x1,
                y: y1,
                rotate: ray.angleDeg,
                scaleX: 0.2,
                opacity: 0,
              }}
              animate={{
                x: [x1, x2],
                y: [y1, y2],
                scaleX: [0.3, 1.35, 0.1],
                opacity: [0, 1, 0],
              }}
              transition={{
                duration: 0.62,
                delay: ray.delay,
                ease: 'easeOut',
              }}
              style={{
                width: ray.length,
                backgroundColor: ray.color,
                boxShadow: `0 0 10px ${ray.color}`,
              }}
              className="absolute h-1.5 rounded-full will-change-transform"
            />
          );
        })}
      </div>

      {/* Layer 2: Celebratory Confetti Cannon & Particle Burst System */}
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none flex items-center justify-center overflow-hidden z-30"
      >
        {confettiParticles.map((pt) => (
          <motion.div
            key={pt.id}
            initial={{
              x: pt.startX,
              y: pt.startY,
              rotate: pt.rotateStart,
              scale: 0.2,
              opacity: 0,
            }}
            animate={{
              x: [pt.startX, pt.peakX, pt.midX, pt.endX],
              y: [pt.startY, pt.peakY, pt.midY, pt.endY],
              rotate: [pt.rotateStart, pt.rotateMid, pt.rotateEnd],
              rotateY: [0, pt.flipX, pt.flipX * 2],
              scale: [0.25, pt.scale, pt.scale * 0.95, pt.scale * 0.7],
              opacity: [0, 1, 1, 0],
            }}
            transition={{
              duration: pt.duration,
              delay: pt.delay,
              times: [0, 0.3, 0.68, 1],
              ease: ['easeOut', 'easeInOut', 'easeIn'],
            }}
            className="absolute will-change-transform"
          >
            {pt.shape === 'ribbon' && (
              <div
                style={{
                  backgroundColor: pt.color,
                  borderColor: pt.accentColor,
                }}
                className="w-4 h-2.5 rounded-xs border shadow-xs"
              />
            )}

            {pt.shape === 'streamer' && (
              <svg width="22" height="10" viewBox="0 0 22 10" className="drop-shadow-xs">
                <path
                  d="M2,5 Q7,1 12,5 T20,5"
                  fill="none"
                  stroke={pt.color}
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
              </svg>
            )}

            {pt.shape === 'diamond' && (
              <svg width="16" height="16" viewBox="0 0 16 16" className="drop-shadow-xs">
                <polygon
                  points="8,1 15,8 8,15 1,8"
                  fill={pt.color}
                  stroke={pt.accentColor}
                  strokeWidth="1.2"
                />
              </svg>
            )}

            {pt.shape === 'star' && (
              <svg width="18" height="18" viewBox="0 0 20 20" className="drop-shadow-xs">
                <polygon
                  points="10,1 12.6,6.8 19,7.5 14.2,11.8 15.6,18 10,14.7 4.4,18 5.8,11.8 1,7.5 7.4,6.8"
                  fill={pt.color}
                  stroke={pt.accentColor}
                  strokeWidth="1"
                />
              </svg>
            )}

            {pt.shape === 'spark-dot' && (
              <div
                style={{
                  backgroundColor: pt.color,
                  boxShadow: `0 0 8px ${pt.color}`,
                }}
                className="w-2.5 h-2.5 rounded-full"
              />
            )}
          </motion.div>
        ))}
      </div>

      {/* Layer 3: Workshop Wooden-Chip & Shaving Particle System */}
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none flex items-center justify-center overflow-hidden z-10"
      >
        {woodChips.map((chip) => (
          <motion.div
            key={chip.id}
            initial={{
              x: chip.startX,
              y: chip.startY,
              rotate: chip.startRotate,
              scale: 0.2,
              opacity: 0,
            }}
            animate={{
              x: [chip.startX, chip.peakX, chip.endX],
              y: [chip.startY, chip.peakY, chip.endY],
              rotate: [chip.startRotate, (chip.startRotate + chip.endRotate) * 0.5, chip.endRotate],
              scale: [0.3, chip.scale, chip.scale * 0.85],
              opacity: [0, 1, 1, 0],
            }}
            transition={{
              duration: chip.duration,
              delay: chip.delay,
              times: [0, 0.36, 0.82, 1],
              ease: ['easeOut', 'easeIn', 'linear'],
            }}
            className="absolute will-change-transform"
          >
            {chip.variant === 'bevel-chip' && (
              <svg width="26" height="18" viewBox="0 0 26 18" className="drop-shadow-md">
                <polygon
                  points="3,2 22,1 25,13 18,17 2,15"
                  fill={chip.primaryColor}
                  stroke={chip.borderColor}
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                <polygon points="5,4 20,3 17,9 4,10" fill={chip.secondaryColor} opacity="0.55" />
                <line
                  x1="6"
                  y1="7"
                  x2="19"
                  y2="6"
                  stroke={chip.borderColor}
                  strokeWidth="1.2"
                  strokeLinecap="round"
                  opacity="0.5"
                />
              </svg>
            )}

            {chip.variant === 'curled-shaving' && (
              <svg width="28" height="24" viewBox="0 0 28 24" className="drop-shadow-md">
                <path
                  d="M4,18 C3,9 12,3 20,6 C26,8 25,17 18,19 C13,20 10,15 14,12 C16,10 19,12 17,14"
                  fill="none"
                  stroke={chip.primaryColor}
                  strokeWidth="5"
                  strokeLinecap="round"
                />
                <path
                  d="M4,18 C3,9 12,3 20,6 C26,8 25,17 18,19"
                  fill="none"
                  stroke={chip.borderColor}
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </svg>
            )}

            {chip.variant === 'oak-splinter' && (
              <svg width="30" height="12" viewBox="0 0 30 12" className="drop-shadow-md">
                <polygon
                  points="1,6 9,1 29,4 24,10 7,11"
                  fill={chip.secondaryColor}
                  stroke={chip.borderColor}
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
                <line
                  x1="8"
                  y1="5"
                  x2="23"
                  y2="6"
                  stroke={chip.primaryColor}
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </svg>
            )}

            {chip.variant === 'dowel-peg' && (
              <svg width="20" height="20" viewBox="0 0 20 20" className="drop-shadow-md">
                <circle
                  cx="10"
                  cy="10"
                  r="8"
                  fill={chip.primaryColor}
                  stroke={chip.borderColor}
                  strokeWidth="2"
                />
                <circle
                  cx="10"
                  cy="10"
                  r="4"
                  fill="none"
                  stroke={chip.secondaryColor}
                  strokeWidth="1.5"
                />
              </svg>
            )}
          </motion.div>
        ))}
      </div>

      {/* Main Victory Card with Carved Timber Plaque */}
      <motion.div
        initial={{ scale: 0.86, y: 20, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        exit={{ scale: 0.9, y: 12, opacity: 0 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-20 wood-panel-warm rounded-3xl p-6 sm:p-8 w-full max-w-md text-center flex flex-col items-center gap-5"
      >
        {/* Carved Timber Masterpiece Plaque (Triggers additional Confetti & Particle Bursts on click) */}
        <motion.div
          initial={{ y: -18, scale: 0.9, rotate: -1.5 }}
          animate={{ y: 0, scale: 1, rotate: 0 }}
          whileTap={{ scale: 0.97 }}
          transition={{ duration: 0.26, delay: 0.04, ease: [0.16, 1, 0.3, 1] }}
          onClick={() => {
            soundEngine.playConfettiBurst();
            soundEngine.playWoodKnock(0.85);
            setBurstSeed((s) => s + 1);
          }}
          title="Click plaque to launch another confetti & wood-chip particle burst!"
          className="relative w-full rounded-2xl bg-gradient-to-b from-[#5C3416] via-[#47260E] to-[#331A08] border-4 border-[#231208] px-5 py-4 shadow-[inset_0_2px_0_rgba(255,232,196,0.28),0_8px_0_#231208,0_14px_28px_rgba(0,0,0,0.55)] cursor-pointer group select-none overflow-hidden"
        >
          {/* Decorative Wood Grain & Chisel Grooves */}
          <svg
            aria-hidden="true"
            className="absolute inset-0 w-full h-full opacity-20 pointer-events-none"
            preserveAspectRatio="none"
            viewBox="0 0 400 110"
          >
            <path
              d="M0,25 Q100,12 200,26 T400,20 M0,58 Q130,72 260,52 T400,64 M0,88 Q90,78 210,92 T400,84"
              fill="none"
              stroke="#FDE68A"
              strokeWidth="2"
            />
          </svg>

          {/* Four Corner Brass Rivets */}
          <span className="absolute top-2.5 left-2.5 w-3 h-3 rounded-full bg-[#F59E0B] border-2 border-[#231208] shadow-inner" />
          <span className="absolute top-2.5 right-2.5 w-3 h-3 rounded-full bg-[#F59E0B] border-2 border-[#231208] shadow-inner" />
          <span className="absolute bottom-2.5 left-2.5 w-3 h-3 rounded-full bg-[#F59E0B] border-2 border-[#231208] shadow-inner" />
          <span className="absolute bottom-2.5 right-2.5 w-3 h-3 rounded-full bg-[#F59E0B] border-2 border-[#231208] shadow-inner" />

          {/* Unboxed Kicker Metadata */}
          <div className="relative z-10 flex items-center justify-center gap-2 text-xs font-semibold text-[#FDE68A]/90 mb-1">
            <span>Level {levelId}</span>
            <span aria-hidden="true">·</span>
            <span>{levelTitle}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 text-[#FACC15] group-hover:underline">
              <Sparkles className="w-3.5 h-3.5" />
              Pop Confetti
            </span>
          </div>

          {/* Chiselled Victory Title */}
          <h2 className="relative z-10 text-3xl sm:text-4xl font-display font-bold tracking-tight text-[#FFF8EE] drop-shadow-[0_3px_0_#1E0E04]">
            Master Crafted!
          </h2>
        </motion.div>

        {/* 3-Star Rating Display */}
        <div className="flex items-center justify-center gap-3 my-1">
          {[1, 2, 3].map((starIdx) => {
            const earned = earnedStars >= starIdx;
            return (
              <motion.div
                key={starIdx}
                initial={{ scale: 0.4, rotate: -15, opacity: 0 }}
                animate={{
                  scale: earned ? 1.06 : 1,
                  rotate: 0,
                  opacity: earned ? 1 : 0.45,
                }}
                transition={{
                  delay: 0.1 + starIdx * 0.09,
                  duration: 0.22,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className={`p-3.5 rounded-2xl border-2 ${
                  earned
                    ? 'bg-[#3E210B] border-[#FACC15] shadow-[0_6px_0_#231208]'
                    : 'bg-[#2C1709] border-[#3E210B]'
                }`}
              >
                <Star
                  className={`w-10 h-10 ${
                    earned
                      ? 'text-[#FACC15] fill-[#FACC15] drop-shadow-[0_2px_8px_rgba(250,204,21,0.55)]'
                      : 'text-[#6E472B]'
                  }`}
                />
              </motion.div>
            );
          })}
        </div>

        {/* Gem Reward Counter */}
        <div className="w-full py-3 px-4 rounded-2xl bg-[#3E210B]/95 border-2 border-[#231208] flex items-center justify-center gap-3 shadow-inner">
          <Diamond className="w-6 h-6 text-[#38BDF8] fill-[#38BDF8]" />
          <span className="font-display font-bold text-xl text-[#FFF8EE] font-mono-num">
            +{earnedGems} Gems Rewarded
          </span>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-3 w-full mt-1">
          <button
            onClick={onReplay}
            className="px-5 py-3.5 rounded-xl bg-[#4A2C18] hover:bg-[#5C361B] border-2 border-[#231208] font-display font-bold text-base text-[#FDE68A] flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-5 h-5" />
            <span>Replay</span>
          </button>

          <button
            onClick={onNextLevel}
            className="wood-btn-green flex-1 py-3.5 px-6 rounded-xl font-display font-bold text-xl text-white flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <span>{levelId < totalLevels ? 'Next Level' : 'Play Again'}</span>
            <ChevronRight className="w-6 h-6 stroke-[3]" />
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
};
