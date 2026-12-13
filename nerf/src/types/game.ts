export type BlasterLine =
  | 'Elite'
  | 'Mega'
  | 'Ultra'
  | 'MotoBlitz'
  | 'DinoSquad'
  | 'Special';

export type Rarity = 'Common' | 'Rare' | 'Epic' | 'Legendary';

export interface BlasterDefinition {
  id: string;
  name: string;
  line: BlasterLine;
  rarity: Rarity;
  description: string;
  unlockType: 'starter' | 'trophy' | 'crate' | 'pass';
  unlockRequirement?: number; // Trophy count if trophy unlock
  baseDamage: number;
  fireRate: number; // Shots per second
  magSize: number;
  reloadTime: number; // Seconds
  projectileSpeed: number;
  range: number;
  spread: number; // Radians
  pellets: number; // >1 for shotgun/double-barrel
  zoomFov: number;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  archetype: 'compact' | 'rifle' | 'revolver' | 'shotgun' | 'smg' | 'dino' | 'crossbow' | 'prismatic';
}

export interface PowerCardDefinition {
  id: string;
  name: string;
  rarity: Rarity;
  description: string;
  cooldown: number; // Seconds
  duration: number; // Seconds
  basePower: number; // Shield HP, Heal HP, Nade Damage, Boost %, etc.
  color: string;
  hotkeyDefault: string;
  unlockTrophies: number;
}

export interface OutfitDefinition {
  id: string;
  name: string;
  rarity: Rarity;
  description: string;
  passiveLabel: string;
  passiveType: 'armor' | 'health' | 'speed' | 'reload' | 'damage' | 'coins';
  passiveValue: number; // Percentage bonus e.g. 5 for +5%
  primaryColor: string;
  secondaryColor: string;
  visorColor: string;
  helmetStyle: 'tactical' | 'knight' | 'sheriff' | 'dino' | 'cyber' | 'prismatic';
  unlockCostGems?: number;
  unlockTrophies?: number;
}

export type ArenaId = 'pinball' | 'castle' | 'oldtown' | 'temple';

export interface ArenaDefinition {
  id: ArenaId;
  name: string;
  subtitle: string;
  description: string;
  themeColor: string;
  skyTop: string;
  skyBottom: string;
  floorColor: string;
  accentColor: string;
  hazards: string[];
}

export type GameModeId =
  | 'nerf_battle'
  | 'token_rush'
  | 'siege'
  | 'solo'
  | 'cactus_craze'
  | 'blaster_party'
  | 'zombiestrike';

export interface GameModeDefinition {
  id: GameModeId;
  name: string;
  format: string;
  category: 'Core' | 'Live Event';
  durationSec: number;
  defaultArena: ArenaId;
  objectiveSummary: string;
  trophyWin: number;
  trophyLoss: number;
  coinReward: number;
  passPoints: number;
  description: string;
}

export interface TrophyMilestone {
  trophies: number;
  arenaName?: string;
  rewardType: 'coins' | 'gems' | 'crate' | 'blaster' | 'card' | 'outfit';
  rewardId?: string;
  amount?: number;
  label: string;
}

export interface PassTier {
  tier: number;
  pointsRequired: number;
  freeReward: {
    type: 'coins' | 'gems' | 'crate' | 'xp' | 'card';
    id?: string;
    amount: number;
    label: string;
  };
  superReward: {
    type: 'coins' | 'gems' | 'crate' | 'blaster' | 'outfit' | 'card';
    id?: string;
    amount: number;
    label: string;
  };
}

export interface QuestDefinition {
  id: string;
  title: string;
  type: 'daily' | 'seasonal';
  metric: 'kos' | 'matches' | 'wins' | 'damage' | 'cards' | 'tokens' | 'cacti';
  target: number;
  passPoints: number;
  coins: number;
}

export interface PlayerBlasterState {
  unlocked: boolean;
  level: number;
  xp: number;
}

export interface PlayerCardState {
  unlocked: boolean;
  level: number;
  duplicates: number;
}

export interface PlayerSettings {
  mouseSensitivity: number;
  invertY: boolean;
  fov: number;
  masterVolume: number;
  sfxVolume: number;
  showControlsHint: boolean;
  graphicsQuality: 'high' | 'balanced';
}

export interface MatchSummary {
  modeId: GameModeId;
  arenaId: ArenaId;
  won: boolean;
  placement: number;
  kos: number;
  deaths: number;
  damageDealt: number;
  objectiveScore: number;
  trophiesDelta: number;
  coinsEarned: number;
  xpEarned: number;
  passPointsEarned: number;
  timestamp: number;
}

export interface PlayerSaveState {
  username: string;
  trophies: number;
  highestTrophies: number;
  coins: number;
  gems: number;
  playerLevel: number;
  playerXp: number;
  equippedBlasterId: string;
  equippedCardIds: [string, string, string];
  equippedOutfitId: string;
  blasters: Record<string, PlayerBlasterState>;
  cards: Record<string, PlayerCardState>;
  unlockedOutfits: string[];
  claimedTrophyMilestones: number[];
  passPoints: number;
  hasSuperPass: boolean;
  claimedFreePassTiers: number[];
  claimedSuperPassTiers: number[];
  questProgress: Record<string, number>;
  claimedQuestIds: string[];
  lastIdleCollectTime: number;
  stats: {
    matchesPlayed: number;
    wins: number;
    totalKos: number;
    totalDamage: number;
  };
  recentMatches: MatchSummary[];
  settings: PlayerSettings;
}

export interface CrateRewardDrop {
  type: 'coins' | 'blaster_xp' | 'card' | 'blaster' | 'outfit' | 'gems';
  title: string;
  subtitle: string;
  amount: number;
  rarity: Rarity;
  itemId?: string;
}
