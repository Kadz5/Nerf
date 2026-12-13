import React, { useState } from 'react';
import { Box, Check, Sparkles } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { CrateRewardDrop } from '../types/game';

interface CrateModalProps {
  tier: 'starter' | 'mega' | 'legendary';
  drops: CrateRewardDrop[];
  onClose: () => void;
}

export const CrateModal: React.FC<CrateModalProps> = ({ tier, drops, onClose }) => {
  const [revealedCount, setRevealedCount] = useState(0);
  const allRevealed = revealedCount >= drops.length;

  const handleAdvance = () => {
    if (!allRevealed) {
      soundEngine.playRewardFanfare();
      setRevealedCount((c) => c + 1);
    } else {
      onClose();
    }
  };

  const tierTitle =
    tier === 'legendary'
      ? 'Legendary Super Crate'
      : tier === 'mega'
      ? 'Mega Blaster Crate'
      : 'Starter Arena Crate';

  const rarityColor = (r: CrateRewardDrop['rarity']) => {
    if (r === 'Legendary') return 'border-yellow-400 bg-yellow-500/10 text-yellow-300';
    if (r === 'Epic') return 'border-fuchsia-400 bg-fuchsia-500/10 text-fuchsia-300';
    if (r === 'Rare') return 'border-sky-400 bg-sky-500/10 text-sky-300';
    return 'border-slate-600 bg-slate-800/80 text-slate-200';
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
      <div className="bg-[#111827] border border-slate-700 rounded-2xl p-7 w-full max-w-xl text-center space-y-6">
        <div>
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#FF5A1F]/15 border border-[#FF5A1F]/40 text-[#FF5A1F] mb-3">
            <Box className="w-7 h-7" />
          </div>
          <h2 className="font-display text-2xl font-bold text-white">{tierTitle}</h2>
          <p className="text-sm text-slate-400 mt-1">
            {allRevealed
              ? 'All items added to your armory!'
              : `Click below to reveal item ${revealedCount + 1} of ${drops.length}`}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 min-h-[180px]">
          {drops.map((drop, idx) => {
            const shown = idx < revealedCount;
            if (!shown) {
              return (
                <div
                  key={idx}
                  className="rounded-xl border border-dashed border-slate-700 bg-slate-900/50 p-4 flex items-center justify-center text-slate-600 text-xs"
                >
                  Locked Reward #{idx + 1}
                </div>
              );
            }
            return (
              <div
                key={idx}
                className={`rounded-xl border p-4 text-left transition-all ${rarityColor(drop.rarity)}`}
              >
                <div className="text-[11px] opacity-80">{drop.rarity}</div>
                <div className="font-display text-lg font-bold text-white mt-0.5 flex items-center gap-1.5">
                  {drop.type === 'blaster' && <Sparkles className="w-4 h-4 text-yellow-400 shrink-0" />}
                  <span className="truncate">{drop.title}</span>
                </div>
                <div className="text-xs opacity-90 mt-0.5">{drop.subtitle}</div>
              </div>
            );
          })}
        </div>

        <button
          onClick={handleAdvance}
          className="w-full py-3 px-6 rounded-xl bg-[#FF5A1F] text-white font-semibold hover:bg-[#e54d16] transition-colors flex items-center justify-center gap-2"
        >
          {allRevealed ? (
            <>
              <Check className="w-4 h-4" /> Collect All
            </>
          ) : (
            'Open Next Item'
          )}
        </button>
      </div>
    </div>
  );
};
