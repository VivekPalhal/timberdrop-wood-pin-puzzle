import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Check, Diamond, Lock, Sparkles, Tv, X } from 'lucide-react';
import { MARBLE_SKINS } from '../data/marbleSkins';
import { MarbleSkinDef, MarbleSkinId } from '../types/game';
import { soundEngine } from '../utils/soundEngine';

interface MarbleShopModalProps {
  gems: number;
  unlockedSkins: MarbleSkinId[];
  selectedSkin: MarbleSkinId;
  onSelectSkin: (skinId: MarbleSkinId) => void;
  onUnlockSkin: (skin: MarbleSkinDef) => void;
  onWatchAdForGems: () => void;
  onClose: () => void;
}

type FilterCategory = 'All' | 'Wooden' | 'Metallic' | 'Glass' | 'Glowing' | 'Lacquer';

const CATEGORIES: FilterCategory[] = ['All', 'Wooden', 'Metallic', 'Glass', 'Glowing', 'Lacquer'];

export const MarbleShopModal: React.FC<MarbleShopModalProps> = ({
  gems,
  unlockedSkins,
  selectedSkin,
  onSelectSkin,
  onUnlockSkin,
  onWatchAdForGems,
  onClose,
}) => {
  const [activeFilter, setActiveFilter] = useState<FilterCategory>('All');

  const filteredSkins =
    activeFilter === 'All'
      ? MARBLE_SKINS
      : MARBLE_SKINS.filter((s) => s.materialTag === activeFilter);

  return (
    <motion.div
      key="marble-shop-modal"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <motion.div
        initial={{ scale: 0.92, y: 16, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        exit={{ scale: 0.94, y: 12, opacity: 0 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        className="wood-panel-dark rounded-3xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden"
      >
        {/* Modal Header */}
        <div className="px-6 py-5 border-b border-[#FFF8EE]/10 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-[#FDE68A] mb-1">
              <span>Master Lathe & Foundry</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">
                {unlockedSkins.length} / {MARBLE_SKINS.length} Unlocked
              </span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-display font-bold text-[#FFF8EE]">
              Workshop Marble Skins
            </h2>
          </div>

          <div className="flex items-center gap-3">
            {/* Current Gem Balance */}
            <div className="px-4 py-2 rounded-xl bg-[#261307] border-2 border-[#5C361B] flex items-center gap-2">
              <Diamond className="w-4 h-4 text-[#38BDF8] fill-[#38BDF8]" />
              <span className="font-mono-num font-bold text-base text-[#FFF8EE]">
                {gems} Gems
              </span>
            </div>

            {/* Watch Ad for +25 Gems */}
            <button
              onClick={() => {
                soundEngine.playButtonClick();
                onWatchAdForGems();
              }}
              className="wood-btn-amber px-3.5 py-2 rounded-xl text-xs font-display font-bold text-[#261307] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Tv className="w-4 h-4" />
              <span>+25 Free Gems</span>
            </button>

            <button
              onClick={() => {
                soundEngine.playMenuClose();
                onClose();
              }}
              className="p-2 rounded-xl bg-[#5C361B] hover:bg-[#704322] text-[#FFF8EE] cursor-pointer"
              aria-label="Close Marble Shop"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Interactive Material Filter Bar */}
        <div className="px-6 pt-4 pb-2 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-1.5 p-1.5 rounded-xl bg-[#231208] border border-[#4A2C18] overflow-x-auto">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                onMouseEnter={() => soundEngine.playUIHover()}
                onClick={() => {
                  soundEngine.playToggle(true);
                  setActiveFilter(cat);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  activeFilter === cat
                    ? 'bg-[#F5A623] text-[#261307] shadow-xs'
                    : 'text-[#D7B384] hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <p className="text-xs text-[#D7B384]">
            Equipped skin applies to your primary marble and its rolling particle trail.
          </p>
        </div>

        {/* Skins Grid */}
        <div className="p-6 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredSkins.map((skin) => {
            const isUnlocked = unlockedSkins.includes(skin.id);
            const isSelected = selectedSkin === skin.id;
            const canAfford = gems >= skin.cost;

            return (
              <div
                key={skin.id}
                className={`rounded-2xl p-5 border-2 flex flex-col justify-between gap-4 transition-transform duration-150 ${
                  isSelected
                    ? 'bg-[#3D2210] border-[#4ADE80] shadow-[0_8px_22px_rgba(0,0,0,0.45)]'
                    : isUnlocked
                      ? 'bg-[#2E190C] border-[#5C361B]'
                      : 'bg-[#251409] border-[#3E210B]'
                }`}
              >
                {/* Top: 3D Material Sphere Preview + Metadata */}
                <div className="flex items-start gap-4">
                  {/* Custom SVG 3D Material Sphere */}
                  <div className="relative w-16 h-16 shrink-0 rounded-2xl bg-[#1A0D06] border border-[#4A2C18] flex items-center justify-center overflow-hidden">
                    {skin.materialTag === 'Glowing' && (
                      <div
                        className="absolute inset-1 rounded-full blur-md opacity-65 animate-pulse"
                        style={{ backgroundColor: skin.colors.glowHex || '#4ADE80' }}
                      />
                    )}
                    <svg width="46" height="46" viewBox="0 0 46 46" className="relative z-10">
                      <defs>
                        <radialGradient
                          id={`grad-${skin.id}`}
                          cx="32%"
                          cy="30%"
                          r="68%"
                        >
                          <stop offset="0%" stopColor={skin.colors.highlight} />
                          <stop offset="42%" stopColor={skin.colors.mid} />
                          <stop offset="100%" stopColor={skin.colors.shadow} />
                        </radialGradient>
                      </defs>

                      {/* Base Sphere */}
                      <circle
                        cx="23"
                        cy="23"
                        r="19"
                        fill={`url(#grad-${skin.id})`}
                        stroke={skin.colors.rim}
                        strokeWidth="2"
                      />

                      {/* Material-Specific Surface Details */}
                      {skin.materialTag === 'Wooden' && (
                        <>
                          <circle
                            cx="23"
                            cy="23"
                            r="13"
                            fill="none"
                            stroke="#451A03"
                            strokeWidth="1.5"
                            strokeDasharray="10 4"
                            opacity="0.55"
                          />
                          <circle
                            cx="23"
                            cy="23"
                            r="7"
                            fill="none"
                            stroke="#451A03"
                            strokeWidth="1.5"
                            opacity="0.55"
                          />
                        </>
                      )}

                      {skin.materialTag === 'Metallic' && (
                        <>
                          <path
                            d="M 9 20 Q 23 11 37 20"
                            fill="none"
                            stroke="rgba(255,255,255,0.65)"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                          />
                          <path
                            d="M 11 29 Q 23 36 35 29"
                            fill="none"
                            stroke="rgba(255,255,255,0.35)"
                            strokeWidth="1.5"
                            strokeLinecap="round"
                          />
                        </>
                      )}

                      {skin.materialTag === 'Glass' && (
                        <>
                          <circle
                            cx="27"
                            cy="27"
                            r="7"
                            fill="rgba(255,255,255,0.22)"
                          />
                          <circle
                            cx="21"
                            cy="25"
                            r="2.2"
                            fill="rgba(255,255,255,0.65)"
                          />
                          <circle
                            cx="26"
                            cy="19"
                            r="1.4"
                            fill="rgba(255,255,255,0.55)"
                          />
                        </>
                      )}

                      {skin.materialTag === 'Glowing' && (
                        <circle
                          cx="23"
                          cy="23"
                          r="11"
                          fill="none"
                          stroke="#ECFCCB"
                          strokeWidth="2"
                          strokeDasharray="5 4"
                        />
                      )}

                      {skin.materialTag === 'Lacquer' && (
                        <path
                          d="M 10 23 Q 23 15 36 23"
                          fill="none"
                          stroke="rgba(255,255,255,0.45)"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                        />
                      )}

                      {/* Specular Highlight */}
                      <ellipse
                        cx="16.5"
                        cy="15.5"
                        rx="4.5"
                        ry="2.8"
                        transform="rotate(-28 16.5 15.5)"
                        fill="rgba(255,255,255,0.78)"
                      />
                    </svg>
                  </div>

                  {/* Title & Clean Unboxed Metadata */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 text-xs text-[#D7B384] mb-0.5">
                      <span>{skin.materialTag}</span>
                      <span aria-hidden="true">·</span>
                      <span>{skin.cost === 0 ? 'Starter' : `${skin.cost} Gems`}</span>
                    </div>
                    <h3 className="text-lg font-display font-bold text-[#FFF8EE] truncate">
                      {skin.name}
                    </h3>
                    <p className="text-xs text-[#E5C396]/85 leading-relaxed mt-1">
                      {skin.description}
                    </p>
                  </div>
                </div>

                {/* Action Button */}
                <div>
                  {isSelected ? (
                    <button
                      disabled
                      className="w-full py-2.5 px-4 rounded-xl bg-[#234E1B] border-2 border-[#4ADE80] text-xs font-display font-bold text-[#FFF8EE] flex items-center justify-center gap-1.5 whitespace-nowrap"
                    >
                      <Check className="w-4 h-4 text-[#4ADE80] stroke-[3]" />
                      <span>Equipped</span>
                    </button>
                  ) : isUnlocked ? (
                    <button
                      onMouseEnter={() => soundEngine.playUIHover()}
                      onClick={() => {
                        soundEngine.playMarbleDrop(skin.materialTag);
                        onSelectSkin(skin.id);
                      }}
                      className="wood-btn-green w-full py-2.5 px-4 rounded-xl text-xs font-display font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Sparkles className="w-4 h-4" />
                      <span>Equip Skin</span>
                    </button>
                  ) : (
                    <button
                      onClick={() => {
                        onUnlockSkin(skin);
                      }}
                      className={`w-full py-2.5 px-4 rounded-xl text-xs font-display font-bold flex items-center justify-center gap-2 cursor-pointer transition-transform whitespace-nowrap ${
                        canAfford
                          ? 'wood-btn-amber text-[#261307]'
                          : 'bg-[#362011] border-2 border-[#231208] text-[#A88B73]'
                      }`}
                    >
                      {canAfford ? (
                        <Diamond className="w-4 h-4 text-[#1E3A8A] fill-[#38BDF8]" />
                      ) : (
                        <Lock className="w-4 h-4" />
                      )}
                      <span className="font-mono-num">Unlock · {skin.cost} Gems</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </motion.div>
    </motion.div>
  );
};
