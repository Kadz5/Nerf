import React, { useState } from 'react';
import {
  ArrowUpCircle,
  Box,
  Check,
  Coins,
  Gem,
  Lock,
  Play,
  Shield,
  SlidersHorizontal,
  Trophy,
  Zap,
} from 'lucide-react';
import {
  ARENAS,
  ARENA_PASS_TIERS,
  BLASTERS,
  GAME_MODES,
  OUTFITS,
  POWER_CARDS,
  QUESTS,
  TROPHY_ROAD,
  getBlasterStatsAtLevel,
  getBlasterUpgradeCost,
  getCardValueAtLevel,
} from '../data/catalog';
import { ArenaId, GameModeId, PlayerSaveState } from '../types/game';
import { getIdleRewardsAvailable, getPassiveBonuses } from '../utils/storage';

interface ArenaHubProps {
  saveState: PlayerSaveState;
  selectedModeId: GameModeId;
  selectedArenaId: ArenaId;
  onSelectMode: (modeId: GameModeId, arenaId: ArenaId) => void;
  onSelectArena: (arenaId: ArenaId) => void;
  onClaimIdle: () => void;
  onStartMatch: () => void;
  onOpenSettings: () => void;
}

export const ArenaHubView: React.FC<ArenaHubProps> = ({
  saveState,
  selectedModeId,
  selectedArenaId,
  onSelectMode,
  onSelectArena,
  onClaimIdle,
  onStartMatch,
  onOpenSettings,
}) => {
  const [modeFilter, setModeFilter] = useState<'All' | 'Core' | 'Live Event'>('All');
  const activeMode = GAME_MODES.find((m) => m.id === selectedModeId) || GAME_MODES[0];
  const activeArena = ARENAS[selectedArenaId] || ARENAS.pinball;
  const equippedBlaster =
    BLASTERS.find((b) => b.id === saveState.equippedBlasterId) || BLASTERS[0];
  const equippedOutfit =
    OUTFITS.find((o) => o.id === saveState.equippedOutfitId) || OUTFITS[0];
  const idle = getIdleRewardsAvailable(saveState);
  const bonuses = getPassiveBonuses(saveState);

  const filteredModes =
    modeFilter === 'All'
      ? GAME_MODES
      : GAME_MODES.filter((m) => m.category === modeFilter);

  return (
    <div className="h-full flex flex-col justify-between p-6 pointer-events-none">
      {/* Top Workspace Strip: Player Stats + Idle Rewards + Settings */}
      <div className="flex flex-wrap items-center justify-between gap-4 pointer-events-auto">
        <div className="bg-[#111827]/90 border border-slate-800 rounded-xl px-4 py-2.5 flex items-center gap-6">
          <div>
            <div className="text-xs text-slate-400">Blaster Profile</div>
            <div className="font-display font-bold text-white text-base">
              {saveState.username} · Lv {saveState.playerLevel}
            </div>
          </div>
          <div className="h-7 w-px bg-slate-800" />
          <div className="flex items-center gap-5 text-sm font-mono-num">
            <span className="flex items-center gap-1.5 text-yellow-400 font-bold">
              <Trophy className="w-4 h-4" /> {saveState.trophies}
            </span>
            <span className="flex items-center gap-1.5 text-amber-300 font-bold">
              <Coins className="w-4 h-4" /> {saveState.coins}
            </span>
            <span className="flex items-center gap-1.5 text-sky-400 font-bold">
              <Gem className="w-4 h-4" /> {saveState.gems}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={onClaimIdle}
            className="bg-[#111827]/90 border border-slate-700 hover:border-[#FF5A1F] rounded-xl px-4 py-2.5 text-left transition-colors"
          >
            <div className="text-[11px] text-slate-400">
              Idle Blast Stash ({idle.minutes}m / 240m)
            </div>
            <div className="text-xs font-semibold text-emerald-400 font-mono-num">
              Claim +{idle.coins} Coins · +{idle.xp} XP
            </div>
          </button>

          <button
            onClick={onOpenSettings}
            className="bg-[#111827]/90 border border-slate-700 hover:border-slate-500 rounded-xl px-3.5 py-3 text-slate-200 transition-colors flex items-center gap-2 text-xs font-medium"
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>Controls & Audio</span>
          </button>
        </div>
      </div>

      {/* Left & Right Columns leaving Center 3D Character Unobstructed */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end my-auto py-4">
        {/* Left: Game Modes Selector (All 7 Mobile Modes) */}
        <div className="lg:col-span-4 bg-[#111827]/90 border border-slate-800 rounded-2xl p-4 pointer-events-auto max-h-[54vh] flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="font-display text-lg font-bold text-white">Game Modes</h2>
            <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-lg">
              {(['All', 'Core', 'Live Event'] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setModeFilter(tab)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    modeFilter === tab
                      ? 'bg-[#FF5A1F] text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2 overflow-y-auto pr-1">
            {filteredModes.map((mode) => {
              const selected = mode.id === selectedModeId;
              return (
                <button
                  key={mode.id}
                  onClick={() => onSelectMode(mode.id, mode.defaultArena)}
                  className={`w-full text-left p-3 rounded-xl border transition-colors ${
                    selected
                      ? 'bg-[#1D6BFF]/15 border-[#1D6BFF]'
                      : 'bg-slate-900/70 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display font-bold text-sm text-white">
                      {mode.name}
                    </span>
                    <span className="text-[11px] text-slate-400 font-mono-num">
                      +{mode.trophyWin} Trophies
                    </span>
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    {mode.format} · {Math.round(mode.durationSec / 60)}m match
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Center Spacer over 3D Character */}
        <div className="hidden lg:block lg:col-span-4" />

        {/* Right: Active Loadout, Arena Map Picker & Launch */}
        <div className="lg:col-span-4 bg-[#111827]/90 border border-slate-800 rounded-2xl p-5 pointer-events-auto space-y-4">
          <div>
            <div className="text-xs text-slate-400">
              {activeMode.category} · {activeMode.format}
            </div>
            <h2 className="font-display text-2xl font-bold text-white mt-0.5">
              {activeMode.name}
            </h2>
            <p className="text-xs text-slate-300 mt-1 leading-relaxed">
              {activeMode.description}
            </p>
          </div>

          <div className="border-t border-slate-800 pt-3">
            <div className="text-xs font-medium text-slate-300 mb-2">
              Arena Map · {activeArena.name}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {Object.values(ARENAS).map((arena) => {
                const active = arena.id === selectedArenaId;
                return (
                  <button
                    key={arena.id}
                    onClick={() => onSelectArena(arena.id)}
                    className={`px-3 py-2 rounded-lg border text-left text-xs transition-colors ${
                      active
                        ? 'bg-[#FF5A1F]/15 border-[#FF5A1F] text-white font-semibold'
                        : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    {arena.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border-t border-slate-800 pt-3 text-xs space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-400">Equipped Blaster</span>
              <span className="text-white font-semibold">
                {equippedBlaster.name} (Lv {saveState.blasters[equippedBlaster.id]?.level || 1})
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Outfit & Passive Buffs</span>
              <span className="text-sky-400 font-medium">
                {equippedOutfit.name} (+{bonuses.healthPct}% HP / +{bonuses.armorPct}% Armor)
              </span>
            </div>
          </div>

          <button
            onClick={onStartMatch}
            className="w-full py-3.5 px-5 rounded-xl bg-[#FF5A1F] hover:bg-[#e54d16] text-white font-display text-lg font-bold tracking-wide transition-colors flex items-center justify-center gap-2"
          >
            <Play className="w-5 h-5 fill-current" />
            <span>Deploy to {activeArena.name}</span>
          </button>
        </div>
      </div>

      {/* Bottom Laptop Control Strip */}
      <div className="flex items-center justify-center pointer-events-auto">
        <div className="bg-[#111827]/90 border border-slate-800 rounded-xl px-5 py-2 text-xs text-slate-400">
          Laptop Controls: WASD Move · Shift Sprint · Space Jump · Left Click / F Fire · Right Click / V Zoom · Q / E / G Power Cards · Drag 3D Showcase to Inspect
        </div>
      </div>
    </div>
  );
};

interface BlastersViewProps {
  saveState: PlayerSaveState;
  inspectedBlasterId: string;
  onInspectBlaster: (id: string) => void;
  onEquipBlaster: (id: string) => void;
  onUpgradeBlaster: (id: string) => void;
}

export const BlastersView: React.FC<BlastersViewProps> = ({
  saveState,
  inspectedBlasterId,
  onInspectBlaster,
  onEquipBlaster,
  onUpgradeBlaster,
}) => {
  const [lineFilter, setLineFilter] = useState<string>('All');
  const lines = ['All', 'Elite', 'Mega', 'Ultra', 'MotoBlitz', 'DinoSquad', 'Special'];
  const filtered =
    lineFilter === 'All' ? BLASTERS : BLASTERS.filter((b) => b.line === lineFilter);

  const inspected = BLASTERS.find((b) => b.id === inspectedBlasterId) || BLASTERS[0];
  const stateInfo = saveState.blasters[inspected.id] || { unlocked: false, level: 1, xp: 0 };
  const stats = getBlasterStatsAtLevel(inspected, stateInfo.level);
  const upgCost = getBlasterUpgradeCost(stateInfo.level);
  const canUpgrade =
    stateInfo.unlocked &&
    stateInfo.level < 10 &&
    saveState.coins >= upgCost.coins &&
    stateInfo.xp >= upgCost.xp;

  return (
    <div className="h-full grid grid-cols-1 lg:grid-cols-12 gap-6 p-6 pointer-events-none">
      {/* Left: Roster List */}
      <div className="lg:col-span-5 bg-[#111827]/92 border border-slate-800 rounded-2xl p-5 pointer-events-auto flex flex-col max-h-[82vh]">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-display text-xl font-bold text-white">Blaster Armory</h2>
          <span className="text-xs text-slate-400 font-mono-num">
            {Object.values(saveState.blasters).filter((b) => b.unlocked).length} / {BLASTERS.length} Unlocked
          </span>
        </div>

        <div className="flex items-center gap-1 overflow-x-auto pb-2 mb-3">
          {lines.map((line) => (
            <button
              key={line}
              onClick={() => setLineFilter(line)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                lineFilter === line
                  ? 'bg-[#1D6BFF] text-white'
                  : 'bg-slate-900 text-slate-400 hover:text-white'
              }`}
            >
              {line}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 overflow-y-auto pr-1">
          {filtered.map((b) => {
            const st = saveState.blasters[b.id];
            const isEquipped = saveState.equippedBlasterId === b.id;
            const isSelected = inspectedBlasterId === b.id;
            return (
              <button
                key={b.id}
                onClick={() => onInspectBlaster(b.id)}
                className={`p-3 rounded-xl border text-left transition-colors ${
                  isSelected
                    ? 'bg-[#FF5A1F]/15 border-[#FF5A1F]'
                    : 'bg-slate-900/75 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>
                    {b.line} · {b.rarity}
                  </span>
                  {st?.unlocked ? (
                    <span className="font-mono-num text-sky-400">Lv {st.level}</span>
                  ) : (
                    <Lock className="w-3 h-3 text-slate-500" />
                  )}
                </div>
                <div className="font-display font-bold text-sm text-white mt-1 truncate">
                  {b.name}
                </div>
                <div className="text-[11px] mt-1 text-slate-400">
                  {isEquipped
                    ? 'Equipped'
                    : st?.unlocked
                    ? `DMG ${getBlasterStatsAtLevel(b, st.level).damage}`
                    : b.unlockType === 'trophy'
                    ? `Unlock at ${b.unlockRequirement} Trophies`
                    : b.unlockType === 'pass'
                    ? 'Super Pass Tier 15'
                    : 'Unlock via Nerf Crates'}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Center Spacer for 3D Blaster Pedestal */}
      <div className="hidden lg:block lg:col-span-3" />

      {/* Right: Detailed Blaster Inspector & Upgrade Panel */}
      <div className="lg:col-span-4 bg-[#111827]/92 border border-slate-800 rounded-2xl p-5 pointer-events-auto self-end space-y-4">
        <div>
          <div className="text-xs text-slate-400">
            {inspected.line} Series · {inspected.rarity}
          </div>
          <h3 className="font-display text-2xl font-bold text-white mt-0.5">
            {inspected.name}
          </h3>
          <p className="text-xs text-slate-300 mt-1 leading-relaxed">{inspected.description}</p>
        </div>

        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <div className="bg-slate-900 border border-slate-800 rounded-lg p-2.5">
            <div className="text-slate-400">Damage / Shot</div>
            <div className="font-display text-lg font-bold text-white font-mono-num">
              {stats.damage} {inspected.pellets > 1 ? `× ${inspected.pellets}` : ''}
            </div>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-lg p-2.5">
            <div className="text-slate-400">Fire Rate</div>
            <div className="font-display text-lg font-bold text-white font-mono-num">
              {stats.fireRate} /s
            </div>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-lg p-2.5">
            <div className="text-slate-400">Magazine</div>
            <div className="font-display text-lg font-bold text-white font-mono-num">
              {stats.magSize} Darts
            </div>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-lg p-2.5">
            <div className="text-slate-400">Reload / Range</div>
            <div className="font-display text-lg font-bold text-white font-mono-num">
              {stats.reloadTime}s · {stats.range}m
            </div>
          </div>
        </div>

        {stateInfo.unlocked ? (
          <div className="space-y-2.5 pt-2 border-t border-slate-800">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300">
                Level {stateInfo.level} / 10
              </span>
              <span className="font-mono-num text-sky-400">
                Blaster XP: {stateInfo.xp} / {stateInfo.level < 10 ? upgCost.xp : 'MAX'}
              </span>
            </div>

            <div className="flex gap-2.5">
              <button
                onClick={() => onEquipBlaster(inspected.id)}
                disabled={saveState.equippedBlasterId === inspected.id}
                className={`flex-1 py-2.5 px-4 rounded-xl text-sm font-semibold transition-colors ${
                  saveState.equippedBlasterId === inspected.id
                    ? 'bg-emerald-600/25 border border-emerald-500/40 text-emerald-300'
                    : 'bg-[#1D6BFF] hover:bg-blue-600 text-white'
                }`}
              >
                {saveState.equippedBlasterId === inspected.id ? 'Equipped' : 'Equip Blaster'}
              </button>

              {stateInfo.level < 10 && (
                <button
                  onClick={() => onUpgradeBlaster(inspected.id)}
                  disabled={!canUpgrade}
                  className={`flex-1 py-2.5 px-4 rounded-xl text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                    canUpgrade
                      ? 'bg-[#FF5A1F] hover:bg-[#e54d16] text-white'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <ArrowUpCircle className="w-4 h-4" />
                  <span>Upgrade ({upgCost.coins}c)</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-300">
            {inspected.unlockType === 'trophy'
              ? `Locked: Reach ${inspected.unlockRequirement} Trophies on the Trophy Road to unlock.`
              : inspected.unlockType === 'pass'
              ? 'Locked: Reach Tier 15 on the Super Pass.'
              : 'Locked: Open Starter, Mega, or Legendary Crates in the Shop to unlock!'}
          </div>
        )}
      </div>
    </div>
  );
};

interface LoadoutViewProps {
  saveState: PlayerSaveState;
  onEquipCard: (slotIdx: number, cardId: string) => void;
  onUpgradeCard: (cardId: string) => void;
  onEquipOutfit: (outfitId: string) => void;
  onBuyOutfit: (outfitId: string) => void;
}

export const LoadoutView: React.FC<LoadoutViewProps> = ({
  saveState,
  onEquipCard,
  onUpgradeCard,
  onEquipOutfit,
  onBuyOutfit,
}) => {
  const [activeSlot, setActiveSlot] = useState(0);
  const bonuses = getPassiveBonuses(saveState);

  return (
    <div className="h-full grid grid-cols-1 lg:grid-cols-12 gap-6 p-6 pointer-events-none">
      {/* Left: Power Cards Deck */}
      <div className="lg:col-span-5 bg-[#111827]/92 border border-slate-800 rounded-2xl p-5 pointer-events-auto flex flex-col max-h-[82vh]">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-display text-xl font-bold text-white">Power Cards</h2>
          <span className="text-xs text-slate-400">Select Slot, then Pick Card</span>
        </div>

        {/* 3 Active Slots */}
        <div className="grid grid-cols-3 gap-2 mb-4">
          {saveState.equippedCardIds.map((cid, idx) => {
            const cDef = POWER_CARDS.find((c) => c.id === cid) || POWER_CARDS[0];
            const key = idx === 0 ? 'Q' : idx === 1 ? 'E' : 'G';
            return (
              <button
                key={idx}
                onClick={() => setActiveSlot(idx)}
                className={`p-2.5 rounded-xl border text-left transition-colors ${
                  activeSlot === idx
                    ? 'bg-[#FF5A1F]/15 border-[#FF5A1F]'
                    : 'bg-slate-900 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="text-[11px] font-mono-num text-slate-400">Slot {idx + 1} ({key})</div>
                <div className="text-xs font-semibold text-white truncate mt-0.5">{cDef.name}</div>
              </button>
            );
          })}
        </div>

        <div className="space-y-2.5 overflow-y-auto pr-1">
          {POWER_CARDS.map((card) => {
            const st = saveState.cards[card.id];
            const equippedInSlot = saveState.equippedCardIds.indexOf(card.id);
            const neededDupes = (st?.level || 1) * 2;
            const upgradeCoins = (st?.level || 1) * 100;
            const canUpg =
              st?.unlocked &&
              st.level < 8 &&
              st.duplicates >= neededDupes &&
              saveState.coins >= upgradeCoins;

            return (
              <div
                key={card.id}
                className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-[11px] text-slate-400">
                    <span>{card.rarity}</span>
                    <span>·</span>
                    <span>CD {card.cooldown}s</span>
                    {st?.unlocked && (
                      <>
                        <span>·</span>
                        <span className="text-sky-400 font-mono-num">
                          Lv {st.level} ({st.duplicates}/{neededDupes} cards)
                        </span>
                      </>
                    )}
                  </div>
                  <div className="font-display font-bold text-sm text-white mt-0.5">
                    {card.name} · Power {getCardValueAtLevel(card, st?.level || 1)}
                  </div>
                  <div className="text-xs text-slate-400 truncate">{card.description}</div>
                </div>

                {st?.unlocked ? (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => onEquipCard(activeSlot, card.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        equippedInSlot === activeSlot
                          ? 'bg-emerald-600/25 text-emerald-300 border border-emerald-500/40'
                          : 'bg-[#1D6BFF] hover:bg-blue-600 text-white'
                      }`}
                    >
                      {equippedInSlot >= 0 ? `Slot ${equippedInSlot + 1}` : 'Equip'}
                    </button>
                    {st.level < 8 && (
                      <button
                        onClick={() => onUpgradeCard(card.id)}
                        disabled={!canUpg}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold ${
                          canUpg
                            ? 'bg-[#FF5A1F] text-white hover:bg-[#e54d16]'
                            : 'bg-slate-800 text-slate-500'
                        }`}
                      >
                        Up ({upgradeCoins}c)
                      </button>
                    )}
                  </div>
                ) : (
                  <span className="text-xs text-slate-500 shrink-0">
                    {card.unlockTrophies} Trophies
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Center Spacer for 3D Character Outfit Preview */}
      <div className="hidden lg:block lg:col-span-3" />

      {/* Right: Outfits & Permanent Account Perks */}
      <div className="lg:col-span-4 bg-[#111827]/92 border border-slate-800 rounded-2xl p-5 pointer-events-auto flex flex-col max-h-[82vh]">
        <div className="mb-3">
          <h2 className="font-display text-xl font-bold text-white">Outfits & Passive Perks</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Every unlocked outfit permanently boosts your account stats across all blasters.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2 mb-3 text-center text-[11px] bg-slate-900 border border-slate-800 rounded-xl p-2.5">
          <div>
            <div className="text-slate-400">Armor</div>
            <div className="font-mono-num font-bold text-sky-400">+{bonuses.armorPct}%</div>
          </div>
          <div>
            <div className="text-slate-400">Max HP / DMG</div>
            <div className="font-mono-num font-bold text-emerald-400">
              +{bonuses.healthPct}% / +{bonuses.damagePct}%
            </div>
          </div>
          <div>
            <div className="text-slate-400">Speed / Coins</div>
            <div className="font-mono-num font-bold text-yellow-400">
              +{bonuses.speedPct}% / +{bonuses.coinsPct}%
            </div>
          </div>
        </div>

        <div className="space-y-2.5 overflow-y-auto pr-1">
          {OUTFITS.map((outfit) => {
            const unlocked = saveState.unlockedOutfits.includes(outfit.id);
            const equipped = saveState.equippedOutfitId === outfit.id;
            return (
              <div
                key={outfit.id}
                className={`p-3 rounded-xl border flex items-center justify-between gap-3 ${
                  equipped
                    ? 'bg-[#FF5A1F]/15 border-[#FF5A1F]'
                    : 'bg-slate-900/75 border-slate-800'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-[11px] text-slate-400">{outfit.rarity}</div>
                  <div className="font-display font-bold text-sm text-white">{outfit.name}</div>
                  <div className="text-xs text-sky-400 mt-0.5">{outfit.passiveLabel}</div>
                </div>

                {unlocked ? (
                  <button
                    onClick={() => onEquipOutfit(outfit.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 ${
                      equipped
                        ? 'bg-emerald-600/25 text-emerald-300 border border-emerald-500/40'
                        : 'bg-[#1D6BFF] text-white hover:bg-blue-600'
                    }`}
                  >
                    {equipped ? 'Equipped' : 'Wear'}
                  </button>
                ) : outfit.unlockCostGems ? (
                  <button
                    onClick={() => onBuyOutfit(outfit.id)}
                    disabled={saveState.gems < outfit.unlockCostGems}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 ${
                      saveState.gems >= outfit.unlockCostGems
                        ? 'bg-[#FF5A1F] text-white hover:bg-[#e54d16]'
                        : 'bg-slate-800 text-slate-500'
                    }`}
                  >
                    {outfit.unlockCostGems} Gems
                  </button>
                ) : (
                  <span className="text-xs text-slate-500 shrink-0">
                    {outfit.unlockTrophies} Trophies
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface TrophyRoadViewProps {
  saveState: PlayerSaveState;
  onClaimMilestone: (trophies: number) => void;
}

export const TrophyRoadView: React.FC<TrophyRoadViewProps> = ({
  saveState,
  onClaimMilestone,
}) => {
  return (
    <div className="h-full overflow-y-auto p-6 pointer-events-auto">
      <div className="max-w-5xl mx-auto bg-[#111827]/95 border border-slate-800 rounded-2xl p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-white">Trophy Road</h2>
            <p className="text-sm text-slate-400 mt-0.5">
              Win matches across all modes to climb leagues and unlock blasters, power cards, and outfits.
            </p>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-xl px-4 py-2.5 flex items-center gap-3">
            <Trophy className="w-5 h-5 text-yellow-400" />
            <div>
              <div className="text-[11px] text-slate-400">Current Trophies</div>
              <div className="font-display text-xl font-bold text-yellow-400 font-mono-num">
                {saveState.trophies}
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {TROPHY_ROAD.map((m) => {
            const reached = saveState.trophies >= m.trophies;
            const claimed = saveState.claimedTrophyMilestones.includes(m.trophies);
            return (
              <div
                key={m.trophies}
                className={`p-4 rounded-xl border flex flex-col justify-between gap-3 ${
                  claimed
                    ? 'bg-slate-900/50 border-slate-800/80 opacity-80'
                    : reached
                    ? 'bg-[#FF5A1F]/15 border-[#FF5A1F]'
                    : 'bg-slate-900/80 border-slate-800'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono-num font-bold text-yellow-400">
                      {m.trophies} Trophies
                    </span>
                    {m.arenaName && (
                      <span className="text-sky-400 font-medium">{m.arenaName}</span>
                    )}
                  </div>
                  <div className="font-display text-lg font-bold text-white mt-1.5">
                    {m.label}
                  </div>
                </div>

                {claimed ? (
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
                    <Check className="w-4 h-4" /> Claimed
                  </div>
                ) : reached ? (
                  <button
                    onClick={() => onClaimMilestone(m.trophies)}
                    className="w-full py-2 px-3 rounded-lg bg-[#FF5A1F] hover:bg-[#e54d16] text-white text-xs font-semibold transition-colors"
                  >
                    Claim Reward
                  </button>
                ) : (
                  <div className="text-xs text-slate-500 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5" /> Need {m.trophies - saveState.trophies} more
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface PassAndShopViewProps {
  saveState: PlayerSaveState;
  onUnlockSuperPass: () => void;
  onClaimPassTier: (tier: number, track: 'free' | 'super') => void;
  onClaimQuest: (questId: string) => void;
  onOpenCrate: (tier: 'starter' | 'mega' | 'legendary') => void;
}

export const PassAndShopView: React.FC<PassAndShopViewProps> = ({
  saveState,
  onUnlockSuperPass,
  onClaimPassTier,
  onClaimQuest,
  onOpenCrate,
}) => {
  const [subTab, setSubTab] = useState<'pass' | 'quests' | 'shop'>('pass');

  return (
    <div className="h-full overflow-y-auto p-6 pointer-events-auto">
      <div className="max-w-6xl mx-auto bg-[#111827]/95 border border-slate-800 rounded-2xl p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-2 bg-slate-900 p-1 rounded-xl">
            {(
              [
                ['pass', 'Arena Super Pass'],
                ['quests', 'Daily & Season Quests'],
                ['shop', 'Nerf Crate Shop'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                onClick={() => setSubTab(id)}
                className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  subTab === id ? 'bg-[#FF5A1F] text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-5 text-sm font-mono-num">
            <span className="text-sky-400 font-bold">Pass Points: {saveState.passPoints}</span>
            <span className="flex items-center gap-1.5 text-amber-300 font-bold">
              <Coins className="w-4 h-4" /> {saveState.coins}
            </span>
            <span className="flex items-center gap-1.5 text-sky-400 font-bold">
              <Gem className="w-4 h-4" /> {saveState.gems}
            </span>
          </div>
        </div>

        {subTab === 'pass' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4 bg-slate-900 border border-slate-800 rounded-xl p-4">
              <div>
                <h3 className="font-display text-lg font-bold text-white">
                  Season Arena Pass · 15 Tiers
                </h3>
                <p className="text-xs text-slate-400">
                  Earn Pass Points by finishing matches and completing quests. Super Pass unlocks Prismatic Champion & Prismatic Vagabond!
                </p>
              </div>
              {!saveState.hasSuperPass ? (
                <button
                  onClick={onUnlockSuperPass}
                  disabled={saveState.gems < 120}
                  className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-colors ${
                    saveState.gems >= 120
                      ? 'bg-[#FF5A1F] hover:bg-[#e54d16] text-white'
                      : 'bg-slate-800 text-slate-500'
                  }`}
                >
                  Activate Super Pass (120 Gems)
                </button>
              ) : (
                <span className="text-xs font-bold text-yellow-400">Super Pass Active</span>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {ARENA_PASS_TIERS.map((t) => {
                const unlocked = saveState.passPoints >= t.pointsRequired;
                const freeClaimed = saveState.claimedFreePassTiers.includes(t.tier);
                const superClaimed = saveState.claimedSuperPassTiers.includes(t.tier);
                return (
                  <div
                    key={t.tier}
                    className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2.5"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-display font-bold text-white">Tier {t.tier}</span>
                      <span className="font-mono-num text-slate-400">
                        {t.pointsRequired} Pts
                      </span>
                    </div>

                    <div className="flex items-center justify-between bg-slate-950/70 rounded-lg p-2 text-xs">
                      <div>
                        <div className="text-[10px] text-slate-500">Free Track</div>
                        <div className="text-slate-200 font-medium">{t.freeReward.label}</div>
                      </div>
                      {freeClaimed ? (
                        <Check className="w-4 h-4 text-emerald-400" />
                      ) : unlocked ? (
                        <button
                          onClick={() => onClaimPassTier(t.tier, 'free')}
                          className="px-2.5 py-1 rounded bg-[#1D6BFF] text-white font-semibold"
                        >
                          Claim
                        </button>
                      ) : (
                        <Lock className="w-3.5 h-3.5 text-slate-600" />
                      )}
                    </div>

                    <div className="flex items-center justify-between bg-amber-500/10 border border-amber-500/20 rounded-lg p-2 text-xs">
                      <div>
                        <div className="text-[10px] text-amber-400">Super Pass</div>
                        <div className="text-white font-medium">{t.superReward.label}</div>
                      </div>
                      {superClaimed ? (
                        <Check className="w-4 h-4 text-emerald-400" />
                      ) : unlocked && saveState.hasSuperPass ? (
                        <button
                          onClick={() => onClaimPassTier(t.tier, 'super')}
                          className="px-2.5 py-1 rounded bg-[#FF5A1F] text-white font-semibold"
                        >
                          Claim
                        </button>
                      ) : (
                        <Lock className="w-3.5 h-3.5 text-amber-500/50" />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {subTab === 'quests' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {QUESTS.map((q) => {
              const prog = Math.min(q.target, saveState.questProgress[q.id] || 0);
              const claimed = saveState.claimedQuestIds.includes(q.id);
              const done = prog >= q.target;
              return (
                <div
                  key={q.id}
                  className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-4"
                >
                  <div className="flex-1">
                    <div className="text-[11px] text-slate-400">
                      {q.type === 'daily' ? 'Daily Quest' : 'Seasonal Quest'} · +{q.passPoints} Pass Pts · +{q.coins} Coins
                    </div>
                    <div className="font-display font-bold text-base text-white mt-0.5">
                      {q.title}
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <div className="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#FF5A1F]"
                          style={{ width: `${(prog / q.target) * 100}%` }}
                        />
                      </div>
                      <span className="text-xs font-mono-num text-slate-300">
                        {prog} / {q.target}
                      </span>
                    </div>
                  </div>

                  {claimed ? (
                    <span className="text-xs font-semibold text-emerald-400">Claimed</span>
                  ) : done ? (
                    <button
                      onClick={() => onClaimQuest(q.id)}
                      className="px-4 py-2 rounded-xl bg-[#FF5A1F] hover:bg-[#e54d16] text-white text-xs font-bold shrink-0"
                    >
                      Claim
                    </button>
                  ) : (
                    <span className="text-xs text-slate-500 shrink-0">In Progress</span>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {subTab === 'shop' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              {
                tier: 'starter' as const,
                name: 'Starter Arena Crate',
                desc: 'Contains Coins, Blaster XP, Power Cards, and 15% chance for a new Blaster.',
                costLabel: '200 Coins',
                canBuy: saveState.coins >= 200,
                icon: Box,
              },
              {
                tier: 'mega' as const,
                name: 'Mega Blaster Crate',
                desc: 'Doubled Blaster XP, 2x Power Cards, Gems, and 35% chance for Rare/Epic Blasters.',
                costLabel: '45 Gems',
                canBuy: saveState.gems >= 45,
                icon: Shield,
              },
              {
                tier: 'legendary' as const,
                name: 'Legendary Super Crate',
                desc: 'Massive Coin haul, 4x Power Cards, and 75% chance to unlock a new Epic/Legendary Blaster!',
                costLabel: '100 Gems',
                canBuy: saveState.gems >= 100,
                icon: Zap,
              },
            ].map((crate) => {
              const Icon = crate.icon;
              return (
                <div
                  key={crate.tier}
                  className="p-5 rounded-2xl bg-slate-900 border border-slate-800 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="w-11 h-11 rounded-xl bg-[#FF5A1F]/15 border border-[#FF5A1F]/40 flex items-center justify-center text-[#FF5A1F] mb-3">
                      <Icon className="w-5 h-5" />
                    </div>
                    <h4 className="font-display text-lg font-bold text-white">{crate.name}</h4>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed">{crate.desc}</p>
                  </div>
                  <button
                    onClick={() => onOpenCrate(crate.tier)}
                    disabled={!crate.canBuy}
                    className={`w-full py-2.5 px-4 rounded-xl text-sm font-bold transition-colors ${
                      crate.canBuy
                        ? 'bg-[#FF5A1F] hover:bg-[#e54d16] text-white'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    Open ({crate.costLabel})
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
