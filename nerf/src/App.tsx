import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { soundEngine } from './audio/soundEngine';
import { CrateModal } from './components/CrateModal';
import {
  ArenaHubView,
  BlastersView,
  LoadoutView,
  PassAndShopView,
  TrophyRoadView,
} from './components/LobbyViews';
import { MatchView } from './components/MatchView';
import {
  ARENAS,
  ARENA_PASS_TIERS,
  BLASTERS,
  OUTFITS,
  POWER_CARDS,
  QUESTS,
  TROPHY_ROAD,
  getBlasterUpgradeCost,
} from './data/catalog';
import { LobbyShowcase } from './three/LobbyShowcase';
import {
  ArenaId,
  CrateRewardDrop,
  GameModeId,
  MatchSummary,
  PlayerSaveState,
} from './types/game';
import {
  createInitialSaveState,
  getIdleRewardsAvailable,
  loadSaveState,
  rollCrateDrops,
  saveGameState,
} from './utils/storage';

type NavTab = 'arena' | 'blasters' | 'loadout' | 'trophy' | 'pass';

export default function App() {
  const [saveState, setSaveState] = useState<PlayerSaveState>(() => loadSaveState());
  const [activeTab, setActiveTab] = useState<NavTab>('arena');
  const [selectedModeId, setSelectedModeId] = useState<GameModeId>('nerf_battle');
  const [selectedArenaId, setSelectedArenaId] = useState<ArenaId>('pinball');
  const [inspectedBlasterId, setInspectedBlasterId] = useState<string>(
    saveState.equippedBlasterId
  );
  const [inMatch, setInMatch] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [crateOpenState, setCrateOpenState] = useState<{
    tier: 'starter' | 'mega' | 'legendary';
    drops: CrateRewardDrop[];
  } | null>(null);

  useEffect(() => {
    saveGameState(saveState);
    soundEngine.masterVolume = saveState.settings.masterVolume;
    soundEngine.sfxVolume = saveState.settings.sfxVolume;
  }, [saveState]);

  const handleSelectMode = (modeId: GameModeId, defaultArena: ArenaId) => {
    setSelectedModeId(modeId);
    setSelectedArenaId(defaultArena);
  };

  const handleClaimIdle = () => {
    const idle = getIdleRewardsAvailable(saveState);
    soundEngine.playRewardFanfare();
    setSaveState((prev) => {
      const next = { ...prev };
      next.coins += idle.coins;
      next.lastIdleCollectTime = Date.now();
      const bId = prev.equippedBlasterId;
      if (next.blasters[bId]) {
        next.blasters = {
          ...next.blasters,
          [bId]: { ...next.blasters[bId], xp: next.blasters[bId].xp + idle.xp },
        };
      }
      return next;
    });
  };

  const handleEquipBlaster = (id: string) => {
    setSaveState((prev) => ({ ...prev, equippedBlasterId: id }));
  };

  const handleUpgradeBlaster = (id: string) => {
    setSaveState((prev) => {
      const st = prev.blasters[id];
      if (!st || !st.unlocked || st.level >= 10) return prev;
      const cost = getBlasterUpgradeCost(st.level);
      if (prev.coins < cost.coins || st.xp < cost.xp) return prev;
      soundEngine.playPowerCard();
      return {
        ...prev,
        coins: prev.coins - cost.coins,
        blasters: {
          ...prev.blasters,
          [id]: {
            ...st,
            level: st.level + 1,
            xp: st.xp - cost.xp,
          },
        },
      };
    });
  };

  const handleEquipCard = (slotIdx: number, cardId: string) => {
    setSaveState((prev) => {
      const nextSlots: [string, string, string] = [...prev.equippedCardIds] as [
        string,
        string,
        string,
      ];
      const existingIdx = nextSlots.indexOf(cardId);
      if (existingIdx !== -1 && existingIdx !== slotIdx) {
        nextSlots[existingIdx] = nextSlots[slotIdx];
      }
      nextSlots[slotIdx] = cardId;
      return { ...prev, equippedCardIds: nextSlots };
    });
  };

  const handleUpgradeCard = (cardId: string) => {
    setSaveState((prev) => {
      const st = prev.cards[cardId];
      if (!st || !st.unlocked || st.level >= 8) return prev;
      const neededDupes = st.level * 2;
      const coins = st.level * 100;
      if (st.duplicates < neededDupes || prev.coins < coins) return prev;
      soundEngine.playPowerCard();
      return {
        ...prev,
        coins: prev.coins - coins,
        cards: {
          ...prev.cards,
          [cardId]: {
            ...st,
            level: st.level + 1,
            duplicates: st.duplicates - neededDupes,
          },
        },
      };
    });
  };

  const handleEquipOutfit = (outfitId: string) => {
    setSaveState((prev) => ({ ...prev, equippedOutfitId: outfitId }));
  };

  const handleBuyOutfit = (outfitId: string) => {
    const def = OUTFITS.find((o) => o.id === outfitId);
    if (!def || !def.unlockCostGems) return;
    setSaveState((prev) => {
      if (prev.unlockedOutfits.includes(outfitId) || prev.gems < def.unlockCostGems!) {
        return prev;
      }
      soundEngine.playRewardFanfare();
      return {
        ...prev,
        gems: prev.gems - def.unlockCostGems!,
        unlockedOutfits: [...prev.unlockedOutfits, outfitId],
        equippedOutfitId: outfitId,
      };
    });
  };

  const handleClaimTrophyMilestone = (trophies: number) => {
    const milestone = TROPHY_ROAD.find((m) => m.trophies === trophies);
    if (!milestone) return;
    soundEngine.playRewardFanfare();

    if (milestone.rewardType === 'crate') {
      const tier = (milestone.rewardId as 'starter' | 'mega' | 'legendary') || 'legendary';
      const { drops, nextState } = rollCrateDrops(tier, saveState);
      nextState.claimedTrophyMilestones = [...nextState.claimedTrophyMilestones, trophies];
      setSaveState(nextState);
      setCrateOpenState({ tier, drops });
      return;
    }

    setSaveState((prev) => {
      if (prev.claimedTrophyMilestones.includes(trophies) || prev.trophies < trophies) {
        return prev;
      }
      const next: PlayerSaveState = JSON.parse(JSON.stringify(prev));
      next.claimedTrophyMilestones.push(trophies);
      if (milestone.rewardType === 'coins') next.coins += milestone.amount || 0;
      if (milestone.rewardType === 'gems') next.gems += milestone.amount || 0;
      if (milestone.rewardType === 'blaster' && milestone.rewardId) {
        next.blasters[milestone.rewardId] = {
          ...next.blasters[milestone.rewardId],
          unlocked: true,
        };
      }
      if (milestone.rewardType === 'card' && milestone.rewardId) {
        next.cards[milestone.rewardId] = {
          ...next.cards[milestone.rewardId],
          unlocked: true,
          duplicates: (next.cards[milestone.rewardId]?.duplicates || 0) + 1,
        };
      }
      if (milestone.rewardType === 'outfit' && milestone.rewardId) {
        if (!next.unlockedOutfits.includes(milestone.rewardId)) {
          next.unlockedOutfits.push(milestone.rewardId);
        }
      }
      return next;
    });
  };

  const handleUnlockSuperPass = () => {
    setSaveState((prev) => {
      if (prev.hasSuperPass || prev.gems < 120) return prev;
      soundEngine.playRewardFanfare();
      return { ...prev, gems: prev.gems - 120, hasSuperPass: true };
    });
  };

  const handleClaimPassTier = (tierNum: number, track: 'free' | 'super') => {
    const tier = ARENA_PASS_TIERS.find((t) => t.tier === tierNum);
    if (!tier) return;
    const reward = track === 'free' ? tier.freeReward : tier.superReward;

    if (reward.type === 'crate') {
      const crateTier = (reward.id as 'starter' | 'mega' | 'legendary') || 'starter';
      const { drops, nextState } = rollCrateDrops(crateTier, saveState);
      if (track === 'free') {
        nextState.claimedFreePassTiers = [...nextState.claimedFreePassTiers, tierNum];
      } else {
        nextState.claimedSuperPassTiers = [...nextState.claimedSuperPassTiers, tierNum];
      }
      soundEngine.playRewardFanfare();
      setSaveState(nextState);
      setCrateOpenState({ tier: crateTier, drops });
      return;
    }

    soundEngine.playRewardFanfare();
    setSaveState((prev) => {
      const next: PlayerSaveState = JSON.parse(JSON.stringify(prev));
      if (track === 'free') {
        if (next.claimedFreePassTiers.includes(tierNum)) return prev;
        next.claimedFreePassTiers.push(tierNum);
      } else {
        if (!next.hasSuperPass || next.claimedSuperPassTiers.includes(tierNum)) return prev;
        next.claimedSuperPassTiers.push(tierNum);
      }

      if (reward.type === 'coins') next.coins += reward.amount;
      if (reward.type === 'gems') next.gems += reward.amount;
      if (reward.type === 'xp') {
        next.blasters[next.equippedBlasterId].xp += reward.amount;
      }
      if (reward.type === 'card' && reward.id) {
        next.cards[reward.id].unlocked = true;
        next.cards[reward.id].duplicates += reward.amount;
      }
      if (reward.type === 'blaster' && reward.id) {
        next.blasters[reward.id].unlocked = true;
      }
      if (reward.type === 'outfit' && reward.id) {
        if (!next.unlockedOutfits.includes(reward.id)) {
          next.unlockedOutfits.push(reward.id);
        }
      }
      return next;
    });
  };

  const handleClaimQuest = (questId: string) => {
    const q = QUESTS.find((item) => item.id === questId);
    if (!q) return;
    soundEngine.playRewardFanfare();
    setSaveState((prev) => {
      if (prev.claimedQuestIds.includes(questId)) return prev;
      return {
        ...prev,
        passPoints: prev.passPoints + q.passPoints,
        coins: prev.coins + q.coins,
        claimedQuestIds: [...prev.claimedQuestIds, questId],
      };
    });
  };

  const handleOpenCrate = (tier: 'starter' | 'mega' | 'legendary') => {
    if (tier === 'starter' && saveState.coins < 200) return;
    if (tier === 'mega' && saveState.gems < 45) return;
    if (tier === 'legendary' && saveState.gems < 100) return;

    const updated = { ...saveState };
    if (tier === 'starter') updated.coins -= 200;
    if (tier === 'mega') updated.gems -= 45;
    if (tier === 'legendary') updated.gems -= 100;

    const { drops, nextState } = rollCrateDrops(tier, updated);
    soundEngine.playRewardFanfare();
    setSaveState(nextState);
    setCrateOpenState({ tier, drops });
  };

  const handleMatchComplete = (
    summary: MatchSummary,
    extra: { cacti: number; cards: number; tokens: number }
  ) => {
    setSaveState((prev) => {
      const next: PlayerSaveState = JSON.parse(JSON.stringify(prev));
      next.trophies = Math.max(0, next.trophies + summary.trophiesDelta);
      next.highestTrophies = Math.max(next.highestTrophies, next.trophies);
      next.coins += summary.coinsEarned;
      next.passPoints += summary.passPointsEarned;
      next.playerXp += summary.xpEarned;
      if (next.playerXp >= next.playerLevel * 100) {
        next.playerXp -= next.playerLevel * 100;
        next.playerLevel++;
      }

      if (next.blasters[next.equippedBlasterId]) {
        next.blasters[next.equippedBlasterId].xp += summary.xpEarned;
      }

      next.stats.matchesPlayed++;
      if (summary.won) next.stats.wins++;
      next.stats.totalKos += summary.kos;
      next.stats.totalDamage += summary.damageDealt;
      next.recentMatches = [summary, ...next.recentMatches].slice(0, 12);

      // Update quests
      for (const q of QUESTS) {
        const cur = next.questProgress[q.id] || 0;
        if (q.metric === 'kos') next.questProgress[q.id] = cur + summary.kos;
        if (q.metric === 'matches') next.questProgress[q.id] = cur + 1;
        if (q.metric === 'wins' && summary.won) next.questProgress[q.id] = cur + 1;
        if (q.metric === 'damage') next.questProgress[q.id] = cur + summary.damageDealt;
        if (q.metric === 'cards') next.questProgress[q.id] = cur + extra.cards;
        if (q.metric === 'cacti') next.questProgress[q.id] = cur + extra.cacti;
      }

      return next;
    });
  };

  if (inMatch) {
    return (
      <MatchView
        saveState={saveState}
        modeId={selectedModeId}
        arenaId={selectedArenaId}
        onMatchComplete={handleMatchComplete}
        onExitEarly={() => setInMatch(false)}
      />
    );
  }

  const showcasedBlaster =
    BLASTERS.find(
      (b) => b.id === (activeTab === 'blasters' ? inspectedBlasterId : saveState.equippedBlasterId)
    ) || BLASTERS[0];
  const showcasedOutfit =
    OUTFITS.find((o) => o.id === saveState.equippedOutfitId) || OUTFITS[0];
  const arenaThemeColor = ARENAS[selectedArenaId]?.themeColor || '#1D6BFF';

  return (
    <div className="relative w-full h-screen overflow-hidden bg-[#0B101B] flex flex-col">
      {/* 3-Zone Top Bar Contract */}
      <header className="relative z-20 flex items-center justify-between gap-8 px-6 py-3.5 bg-[#0B101B]/95 border-b border-slate-800/90 shrink-0">
        {/* Zone 1: Brand Wordmark */}
        <button
          onClick={() => setActiveTab('arena')}
          className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
        >
          NERF SUPERBLAST
        </button>

        {/* Zone 2: 5 Single-Line Nav Links */}
        <nav className="flex items-center gap-6 text-sm font-medium overflow-x-auto">
          {(
            [
              ['arena', 'Arena'],
              ['blasters', 'Blasters'],
              ['loadout', 'Loadout'],
              ['trophy', 'Trophy Road'],
              ['pass', 'Pass & Shop'],
            ] as const
          ).map(([tabId, label]) => (
            <button
              key={tabId}
              onClick={() => setActiveTab(tabId)}
              className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors border-b-2 ${
                activeTab === tabId
                  ? 'text-white border-[#FF5A1F]'
                  : 'text-slate-400 border-transparent hover:text-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </nav>

        {/* Zone 3: 1 Primary CTA */}
        <div className="shrink-0">
          <button
            onClick={() => setInMatch(true)}
            className="px-4 py-2 rounded-lg bg-[#FF5A1F] hover:bg-[#e54d16] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            Play Match
          </button>
        </div>
      </header>

      {/* Main Viewport: Persistent 3D Showcase Background + Active Tab Overlay */}
      <main className="relative flex-1 overflow-hidden">
        <div className="absolute inset-0 z-0">
          <LobbyShowcase
            blaster={showcasedBlaster}
            outfit={showcasedOutfit}
            focusMode={activeTab === 'blasters' ? 'blaster' : 'character'}
            themeColor={arenaThemeColor}
          />
        </div>

        <div className="relative z-10 h-full pointer-events-none">
          {activeTab === 'arena' && (
            <ArenaHubView
              saveState={saveState}
              selectedModeId={selectedModeId}
              selectedArenaId={selectedArenaId}
              onSelectMode={handleSelectMode}
              onSelectArena={setSelectedArenaId}
              onClaimIdle={handleClaimIdle}
              onStartMatch={() => setInMatch(true)}
              onOpenSettings={() => setSettingsOpen(true)}
            />
          )}
          {activeTab === 'blasters' && (
            <BlastersView
              saveState={saveState}
              inspectedBlasterId={inspectedBlasterId}
              onInspectBlaster={setInspectedBlasterId}
              onEquipBlaster={handleEquipBlaster}
              onUpgradeBlaster={handleUpgradeBlaster}
            />
          )}
          {activeTab === 'loadout' && (
            <LoadoutView
              saveState={saveState}
              onEquipCard={handleEquipCard}
              onUpgradeCard={handleUpgradeCard}
              onEquipOutfit={handleEquipOutfit}
              onBuyOutfit={handleBuyOutfit}
            />
          )}
          {activeTab === 'trophy' && (
            <TrophyRoadView
              saveState={saveState}
              onClaimMilestone={handleClaimTrophyMilestone}
            />
          )}
          {activeTab === 'pass' && (
            <PassAndShopView
              saveState={saveState}
              onUnlockSuperPass={handleUnlockSuperPass}
              onClaimPassTier={handleClaimPassTier}
              onClaimQuest={handleClaimQuest}
              onOpenCrate={handleOpenCrate}
            />
          )}
        </div>
      </main>

      {/* Laptop Controls & Audio Settings Modal */}
      {settingsOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-[#111827] border border-slate-700 rounded-2xl p-6 w-full max-w-md space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-bold text-white">Laptop Controls & Audio</h2>
              <button
                onClick={() => setSettingsOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-sm">
              <div>
                <label className="text-xs text-slate-400 block mb-1">Player Callsign</label>
                <input
                  type="text"
                  maxLength={16}
                  value={saveState.username}
                  onChange={(e) =>
                    setSaveState((prev) => ({ ...prev, username: e.target.value || 'BlasterAce' }))
                  }
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white text-sm"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs text-slate-300 mb-1">
                  <span>Mouse Sensitivity</span>
                  <span className="font-mono-num">
                    {saveState.settings.mouseSensitivity.toFixed(2)}x
                  </span>
                </div>
                <input
                  type="range"
                  min={0.3}
                  max={2.5}
                  step={0.05}
                  value={saveState.settings.mouseSensitivity}
                  onChange={(e) =>
                    setSaveState((prev) => ({
                      ...prev,
                      settings: { ...prev.settings, mouseSensitivity: Number(e.target.value) },
                    }))
                  }
                  className="w-full accent-[#FF5A1F]"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs text-slate-300 mb-1">
                  <span>Field of View (FOV)</span>
                  <span className="font-mono-num">{saveState.settings.fov}°</span>
                </div>
                <input
                  type="range"
                  min={65}
                  max={100}
                  step={1}
                  value={saveState.settings.fov}
                  onChange={(e) =>
                    setSaveState((prev) => ({
                      ...prev,
                      settings: { ...prev.settings, fov: Number(e.target.value) },
                    }))
                  }
                  className="w-full accent-[#FF5A1F]"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs text-slate-300 mb-1">
                  <span>SFX Volume</span>
                  <span className="font-mono-num">
                    {Math.round(saveState.settings.sfxVolume * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={saveState.settings.sfxVolume}
                  onChange={(e) =>
                    setSaveState((prev) => ({
                      ...prev,
                      settings: { ...prev.settings, sfxVolume: Number(e.target.value) },
                    }))
                  }
                  className="w-full accent-[#FF5A1F]"
                />
              </div>

              <label className="flex items-center justify-between text-xs text-slate-300">
                <span>Invert Y Axis</span>
                <input
                  type="checkbox"
                  checked={saveState.settings.invertY}
                  onChange={(e) =>
                    setSaveState((prev) => ({
                      ...prev,
                      settings: { ...prev.settings, invertY: e.target.checked },
                    }))
                  }
                  className="accent-[#FF5A1F] w-4 h-4"
                />
              </label>

              <label className="flex items-center justify-between text-xs text-slate-300">
                <span>Show In-Match Controls Bar</span>
                <input
                  type="checkbox"
                  checked={saveState.settings.showControlsHint}
                  onChange={(e) =>
                    setSaveState((prev) => ({
                      ...prev,
                      settings: { ...prev.settings, showControlsHint: e.target.checked },
                    }))
                  }
                  className="accent-[#FF5A1F] w-4 h-4"
                />
              </label>
            </div>

            <div className="pt-3 border-t border-slate-800 flex items-center justify-between">
              <button
                onClick={() => {
                  const fresh = createInitialSaveState();
                  setSaveState(fresh);
                  setSettingsOpen(false);
                }}
                className="text-xs text-red-400 hover:text-red-300"
              >
                Reset Save Progress
              </button>
              <button
                onClick={() => setSettingsOpen(false)}
                className="px-5 py-2 rounded-xl bg-[#FF5A1F] text-white text-xs font-semibold hover:bg-[#e54d16]"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Crate Unboxing Modal */}
      {crateOpenState && (
        <CrateModal
          tier={crateOpenState.tier}
          drops={crateOpenState.drops}
          onClose={() => setCrateOpenState(null)}
        />
      )}
    </div>
  );
}
