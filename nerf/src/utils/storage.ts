import { BLASTERS, OUTFITS, POWER_CARDS } from '../data/catalog';
import { CrateRewardDrop, PlayerSaveState, Rarity } from '../types/game';

const STORAGE_KEY = 'nerf_superblast_laptop_save_v1';

export function createInitialSaveState(): PlayerSaveState {
  const blasters: PlayerSaveState['blasters'] = {};
  for (const b of BLASTERS) {
    blasters[b.id] = {
      unlocked: b.unlockType === 'starter',
      level: 1,
      xp: b.unlockType === 'starter' ? 15 : 0,
    };
  }

  const cards: PlayerSaveState['cards'] = {};
  for (const c of POWER_CARDS) {
    cards[c.id] = {
      unlocked: c.unlockTrophies === 0,
      level: 1,
      duplicates: c.unlockTrophies === 0 ? 1 : 0,
    };
  }

  return {
    username: 'BlasterAce',
    trophies: 0,
    highestTrophies: 0,
    coins: 450,
    gems: 80,
    playerLevel: 1,
    playerXp: 0,
    equippedBlasterId: 'elite_jolt',
    equippedCardIds: ['super_shield', 'healing_bar', 'nerf_nade'],
    equippedOutfitId: 'street_runner',
    blasters,
    cards,
    unlockedOutfits: ['street_runner'],
    claimedTrophyMilestones: [],
    passPoints: 25,
    hasSuperPass: false,
    claimedFreePassTiers: [],
    claimedSuperPassTiers: [],
    questProgress: {},
    claimedQuestIds: [],
    lastIdleCollectTime: Date.now() - 1000 * 60 * 35, // Start with 35 mins of idle stash ready
    stats: {
      matchesPlayed: 0,
      wins: 0,
      totalKos: 0,
      totalDamage: 0,
    },
    recentMatches: [],
    settings: {
      mouseSensitivity: 1.0,
      invertY: false,
      fov: 76,
      masterVolume: 0.7,
      sfxVolume: 0.85,
      showControlsHint: true,
      graphicsQuality: 'high',
    },
  };
}

export function loadSaveState(): PlayerSaveState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialSaveState();
    const parsed = JSON.parse(raw) as Partial<PlayerSaveState>;
    const base = createInitialSaveState();
    return {
      ...base,
      ...parsed,
      blasters: { ...base.blasters, ...(parsed.blasters || {}) },
      cards: { ...base.cards, ...(parsed.cards || {}) },
      settings: { ...base.settings, ...(parsed.settings || {}) },
      stats: { ...base.stats, ...(parsed.stats || {}) },
    };
  } catch {
    return createInitialSaveState();
  }
}

export function saveGameState(state: PlayerSaveState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function getIdleRewardsAvailable(state: PlayerSaveState) {
  const elapsedMs = Math.max(0, Date.now() - state.lastIdleCollectTime);
  const minutes = Math.min(240, Math.floor(elapsedMs / 60000)); // Cap at 4h
  const coins = Math.max(15, minutes * 4);
  const xp = Math.max(5, Math.floor(minutes * 1.2));
  return { minutes, coins, xp };
}

export function getPassiveBonuses(state: PlayerSaveState) {
  const bonuses = {
    armorPct: 0,
    healthPct: 0,
    speedPct: 0,
    reloadPct: 0,
    damagePct: 0,
    coinsPct: 0,
  };
  for (const outfitId of state.unlockedOutfits) {
    const def = OUTFITS.find((o) => o.id === outfitId);
    if (!def) continue;
    if (def.passiveType === 'armor') bonuses.armorPct += def.passiveValue;
    if (def.passiveType === 'health') bonuses.healthPct += def.passiveValue;
    if (def.passiveType === 'speed') bonuses.speedPct += def.passiveValue;
    if (def.passiveType === 'reload') bonuses.reloadPct += def.passiveValue;
    if (def.passiveType === 'damage') bonuses.damagePct += def.passiveValue;
    if (def.passiveType === 'coins') {
      bonuses.coinsPct += def.passiveValue;
      bonuses.armorPct += 5;
    }
  }
  return bonuses;
}

export function rollCrateDrops(
  tier: 'starter' | 'mega' | 'legendary',
  state: PlayerSaveState
): { drops: CrateRewardDrop[]; nextState: PlayerSaveState } {
  const next: PlayerSaveState = JSON.parse(JSON.stringify(state));
  const drops: CrateRewardDrop[] = [];

  const coinMult = tier === 'legendary' ? 4 : tier === 'mega' ? 2.2 : 1;
  const coins = Math.round((90 + Math.floor(Math.random() * 60)) * coinMult);
  next.coins += coins;
  drops.push({
    type: 'coins',
    title: `${coins} Coins`,
    subtitle: 'Arena Currency',
    amount: coins,
    rarity: tier === 'legendary' ? 'Epic' : 'Common',
  });

  // Blaster XP drop
  const unlockedBlasterIds = Object.keys(next.blasters).filter((id) => next.blasters[id].unlocked);
  const targetBlasterId =
    unlockedBlasterIds[Math.floor(Math.random() * unlockedBlasterIds.length)] || 'elite_jolt';
  const targetBlaster = BLASTERS.find((b) => b.id === targetBlasterId)!;
  const xpAmount = tier === 'legendary' ? 65 : tier === 'mega' ? 35 : 18;
  next.blasters[targetBlasterId].xp += xpAmount;
  drops.push({
    type: 'blaster_xp',
    title: `${xpAmount} Blaster XP`,
    subtitle: targetBlaster.name,
    amount: xpAmount,
    rarity: targetBlaster.rarity,
    itemId: targetBlasterId,
  });

  // Power Card drop
  const unlockedCards = POWER_CARDS.filter((c) => next.cards[c.id]?.unlocked);
  const randomCard = unlockedCards[Math.floor(Math.random() * unlockedCards.length)] || POWER_CARDS[0];
  const cardCopies = tier === 'legendary' ? 4 : tier === 'mega' ? 2 : 1;
  next.cards[randomCard.id].duplicates += cardCopies;
  drops.push({
    type: 'card',
    title: `${cardCopies}x ${randomCard.name}`,
    subtitle: 'Power Card Upgrade',
    amount: cardCopies,
    rarity: randomCard.rarity,
    itemId: randomCard.id,
  });

  // Chance for locked blaster or bonus gems
  const lockedCrateBlasters = BLASTERS.filter(
    (b) => !next.blasters[b.id]?.unlocked && (b.unlockType === 'crate' || tier === 'legendary')
  );
  const unlockChance = tier === 'legendary' ? 0.75 : tier === 'mega' ? 0.35 : 0.15;

  if (lockedCrateBlasters.length > 0 && Math.random() < unlockChance) {
    const pick = lockedCrateBlasters[Math.floor(Math.random() * lockedCrateBlasters.length)];
    next.blasters[pick.id].unlocked = true;
    drops.push({
      type: 'blaster',
      title: pick.name,
      subtitle: `NEW ${pick.line.toUpperCase()} BLASTER UNLOCKED!`,
      amount: 1,
      rarity: pick.rarity as Rarity,
      itemId: pick.id,
    });
  } else {
    const gems = tier === 'legendary' ? 45 : tier === 'mega' ? 18 : 8;
    next.gems += gems;
    drops.push({
      type: 'gems',
      title: `${gems} Gems`,
      subtitle: 'Premium Shards',
      amount: gems,
      rarity: 'Rare',
    });
  }

  return { drops, nextState: next };
}
