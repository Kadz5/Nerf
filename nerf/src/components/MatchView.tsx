import React, { useEffect, useRef, useState } from 'react';
import { Crosshair, Pause, Play, RotateCcw, Shield, Trophy, LogOut } from 'lucide-react';
import { GAME_MODES, POWER_CARDS } from '../data/catalog';
import { ArenaEngine, HudSnapshot } from '../three/ArenaScene';
import { ArenaId, GameModeId, MatchSummary, PlayerSaveState } from '../types/game';
import { getPassiveBonuses } from '../utils/storage';

interface MatchViewProps {
  saveState: PlayerSaveState;
  modeId: GameModeId;
  arenaId: ArenaId;
  onMatchComplete: (summary: MatchSummary, extra: { cacti: number; cards: number; tokens: number }) => void;
  onExitEarly: () => void;
}

export const MatchView: React.FC<MatchViewProps> = ({
  saveState,
  modeId,
  arenaId,
  onMatchComplete,
  onExitEarly,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ArenaEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const reportedRef = useRef(false);

  const modeDef = GAME_MODES.find((m) => m.id === modeId) || GAME_MODES[0];

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    reportedRef.current = false;
    const engine = new ArenaEngine(container, saveState, modeId, arenaId, (nextHud) => {
      setHud(nextHud);
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [modeId, arenaId]);

  useEffect(() => {
    if (hud?.matchEnded && !reportedRef.current) {
      reportedRef.current = true;
      const bonuses = getPassiveBonuses(saveState);
      const baseCoins = hud.matchWon ? modeDef.coinReward : Math.round(modeDef.coinReward * 0.45);
      const coinsEarned = Math.round(baseCoins * (1 + bonuses.coinsPct / 100));
      const trophiesDelta = hud.matchWon
        ? modeDef.trophyWin
        : Math.max(-saveState.trophies, modeDef.trophyLoss);
      const xpEarned = hud.matchWon ? 32 : 14;
      const passPointsEarned = hud.matchWon ? modeDef.passPoints : Math.round(modeDef.passPoints * 0.5);

      onMatchComplete(
        {
          modeId,
          arenaId,
          won: hud.matchWon,
          placement: hud.placement,
          kos: hud.playerKos,
          deaths: hud.playerDeaths,
          damageDealt: hud.playerDamage,
          objectiveScore: hud.playerObjectiveScore,
          trophiesDelta,
          coinsEarned,
          xpEarned,
          passPointsEarned,
          timestamp: Date.now(),
        },
        {
          cacti: hud.cactiSmashed,
          cards: hud.cardsActivated,
          tokens: hud.playerTokensCarried,
        }
      );
    }
  }, [hud?.matchEnded]);

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const equippedCards = saveState.equippedCardIds.map(
    (id) => POWER_CARDS.find((c) => c.id === id) || POWER_CARDS[0]
  );

  return (
    <div className="relative w-full h-screen overflow-hidden bg-[#0B101B] select-none">
      {/* Isolated WebGL Canvas Container */}
      <div ref={mountRef} className="w-full h-full" />

      {/* Damage Vignette */}
      {hud && hud.damageFlash > 0.02 && (
        <div
          className="pointer-events-none absolute inset-0 border-[10px] border-red-500/70 transition-opacity"
          style={{ opacity: hud.damageFlash }}
        />
      )}

      {/* Top HUD Bar: Radar + Mode Objective + Kill Feed */}
      {hud && (
        <div className="pointer-events-none absolute inset-x-0 top-0 p-4 flex items-start justify-between gap-4 z-10">
          {/* Top-Left Radar Minimap */}
          <div className="w-36 h-36 rounded-xl bg-[#0B101B]/85 border border-slate-700/80 relative overflow-hidden shrink-0">
            <div className="absolute inset-0 opacity-25 bg-[radial-gradient(#38BDF8_1px,transparent_1px)] [background-size:12px_12px]" />
            {/* Solo shrinking ring */}
            {modeId === 'solo' && (
              <div
                className="absolute rounded-full border border-[#FF5A1F]/80 -translate-x-1/2 -translate-y-1/2"
                style={{
                  left: '50%',
                  top: '50%',
                  width: `${(hud.zoneRadius / 38) * 100}%`,
                  height: `${(hud.zoneRadius / 38) * 100}%`,
                }}
              />
            )}
            {/* Blips */}
            {hud.radarBlips.map((b, i) => {
              const rx = 50 + (b.x / 36) * 46;
              const rz = 50 + (b.z / 36) * 46;
              const color =
                b.kind === 'ally' || b.kind === 'vault_blue'
                  ? 'bg-[#1D6BFF]'
                  : b.kind === 'enemy' || b.kind === 'vault_red'
                  ? 'bg-red-500'
                  : b.kind === 'token'
                  ? 'bg-yellow-400'
                  : b.kind === 'cactus'
                  ? 'bg-emerald-400'
                  : 'bg-cyan-300';
              const size = b.kind.startsWith('vault') ? 'w-2.5 h-2.5' : 'w-2 h-2';
              return (
                <div
                  key={i}
                  className={`absolute ${size} rounded-full ${color} -translate-x-1/2 -translate-y-1/2`}
                  style={{ left: `${rx}%`, top: `${rz}%` }}
                />
              );
            })}
            {/* Player arrow */}
            <div
              className="absolute w-2.5 h-2.5 bg-white rounded-full border border-[#FF5A1F] -translate-x-1/2 -translate-y-1/2"
              style={{
                left: `${50 + (hud.playerX / 36) * 46}%`,
                top: `${50 + (hud.playerZ / 36) * 46}%`,
              }}
            />
            <span className="absolute bottom-1 left-2 text-[10px] font-medium text-slate-400">
              Radar
            </span>
          </div>

          {/* Top-Center Mode Scoreboard */}
          <div className="bg-[#0B101B]/90 border border-slate-700/80 rounded-xl px-5 py-2.5 flex items-center gap-6">
            {modeId === 'solo' ? (
              <>
                <div className="text-center">
                  <div className="text-[11px] text-slate-400">Alive</div>
                  <div className="font-display text-xl font-bold text-[#FF5A1F] font-mono-num">
                    {hud.aliveCount} / 10
                  </div>
                </div>
                <div className="h-7 w-px bg-slate-700" />
                <div className="text-center">
                  <div className="text-[11px] text-slate-400">Time</div>
                  <div className="font-display text-xl font-bold text-white font-mono-num">
                    {formatTime(hud.timeLeft)}
                  </div>
                </div>
                <div className="h-7 w-px bg-slate-700" />
                <div className="text-center">
                  <div className="text-[11px] text-slate-400">Your KOs</div>
                  <div className="font-display text-xl font-bold text-emerald-400 font-mono-num">
                    {hud.playerKos}
                  </div>
                </div>
              </>
            ) : modeId === 'zombiestrike' ? (
              <>
                <div className="text-center">
                  <div className="text-[11px] text-slate-400">Wave</div>
                  <div className="font-display text-xl font-bold text-lime-400 font-mono-num">
                    {hud.zombieWave}
                  </div>
                </div>
                <div className="h-7 w-px bg-slate-700" />
                <div className="text-center">
                  <div className="text-[11px] text-slate-400">Time</div>
                  <div className="font-display text-xl font-bold text-white font-mono-num">
                    {formatTime(hud.timeLeft)}
                  </div>
                </div>
                <div className="h-7 w-px bg-slate-700" />
                <div className="text-center">
                  <div className="text-[11px] text-slate-400">Zombies Left</div>
                  <div className="font-display text-xl font-bold text-[#FF5A1F] font-mono-num">
                    {hud.zombiesRemaining}
                  </div>
                </div>
              </>
            ) : modeId === 'token_rush' ? (
              <>
                <div className="text-center">
                  <div className="text-[11px] text-blue-400">Blue Tokens</div>
                  <div className="font-display text-2xl font-bold text-blue-400 font-mono-num">
                    {hud.blueTokens} / 10
                  </div>
                </div>
                <div className="text-center px-2">
                  <div className="text-[11px] text-slate-400">
                    {hud.tokenHoldTimer > 0 ? 'Hold Countdown' : 'Token Rush'}
                  </div>
                  <div
                    className={`font-display text-xl font-bold font-mono-num ${
                      hud.tokenHoldTimer > 0 ? 'text-yellow-400' : 'text-white'
                    }`}
                  >
                    {hud.tokenHoldTimer > 0 ? `${hud.tokenHoldTimer}s` : formatTime(hud.timeLeft)}
                  </div>
                </div>
                <div className="text-center">
                  <div className="text-[11px] text-red-400">Red Tokens</div>
                  <div className="font-display text-2xl font-bold text-red-400 font-mono-num">
                    {hud.redTokens} / 10
                  </div>
                </div>
              </>
            ) : modeId === 'siege' ? (
              <>
                <div className="w-28">
                  <div className="flex justify-between text-[11px] text-blue-400 mb-1">
                    <span>Your Vault</span>
                    <span className="font-mono-num">{hud.blueVaultHp}</span>
                  </div>
                  <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#1D6BFF]"
                      style={{ width: `${(hud.blueVaultHp / 1000) * 100}%` }}
                    />
                  </div>
                </div>
                <div className="text-center">
                  <div className="text-[11px] text-slate-400">Siege</div>
                  <div className="font-display text-xl font-bold text-white font-mono-num">
                    {formatTime(hud.timeLeft)}
                  </div>
                </div>
                <div className="w-28">
                  <div className="flex justify-between text-[11px] text-red-400 mb-1">
                    <span>Enemy Vault</span>
                    <span className="font-mono-num">{hud.redVaultHp}</span>
                  </div>
                  <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-red-500"
                      style={{ width: `${(hud.redVaultHp / 1000) * 100}%` }}
                    />
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="text-center">
                  <div className="text-[11px] text-blue-400">Blue Squad</div>
                  <div className="font-display text-2xl font-bold text-blue-400 font-mono-num">
                    {hud.blueScore}
                  </div>
                </div>
                <div className="text-center px-2">
                  <div className="text-[11px] text-slate-400">{modeDef.name}</div>
                  <div className="font-display text-xl font-bold text-white font-mono-num">
                    {formatTime(hud.timeLeft)}
                  </div>
                  {modeId === 'blaster_party' && (
                    <div className="text-[11px] text-yellow-400 font-mono-num">
                      Swap in {hud.partyTimer}s
                    </div>
                  )}
                </div>
                <div className="text-center">
                  <div className="text-[11px] text-red-400">Red Squad</div>
                  <div className="font-display text-2xl font-bold text-red-400 font-mono-num">
                    {hud.redScore}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Top-Right Kill Feed & Pause */}
          <div className="flex flex-col items-end gap-2 w-60">
            <button
              onClick={() => engineRef.current?.togglePause()}
              className="pointer-events-auto flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#0B101B]/90 border border-slate-700 text-xs font-medium text-slate-200 hover:border-[#FF5A1F] transition-colors"
            >
              <Pause className="w-3.5 h-3.5" />
              <span>Pause (P)</span>
            </button>
            <div className="flex flex-col items-end gap-1 w-full">
              {hud.killFeed.map((item) => (
                <div
                  key={item.id}
                  className={`px-2.5 py-1 rounded text-[11px] bg-[#0B101B]/80 border ${
                    item.isPlayer ? 'border-[#FF5A1F]/60 text-white' : 'border-slate-800 text-slate-300'
                  }`}
                >
                  {item.text}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Center Crosshair & Hitmarkers */}
      {hud && !hud.paused && !hud.matchEnded && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-10">
          <div className="relative flex items-center justify-center">
            <div
              className={`rounded-full border transition-all duration-100 ${
                hud.isZoomed ? 'w-3 h-3 border-[#FF5A1F]' : 'w-6 h-6 border-white/80'
              }`}
            />
            <div className="absolute w-1 h-1 rounded-full bg-[#FF5A1F]" />
            {hud.hitMarker !== 'none' && (
              <Crosshair
                className={`absolute w-8 h-8 ${
                  hud.hitMarker === 'ko' ? 'text-[#FF5A1F]' : 'text-yellow-300'
                }`}
              />
            )}
          </div>
        </div>
      )}

      {/* Pointer Lock Prompt Banner (discreet top-center below scoreboard) */}
      {hud && !hud.pointerLocked && !hud.paused && !hud.matchEnded && (
        <div className="pointer-events-none absolute top-24 left-1/2 -translate-x-1/2 z-10">
          <button
            onClick={() => engineRef.current?.requestLock()}
            className="pointer-events-auto px-4 py-1.5 rounded-lg bg-[#FF5A1F] text-white text-xs font-semibold shadow-lg hover:bg-[#e54d16] transition-colors"
          >
            Click Arena to Lock Mouse Aim · Or Drag / Arrow Keys to Aim
          </button>
        </div>
      )}

      {/* Respawn Overlay */}
      {hud && hud.respawnTimer > 0 && !hud.matchEnded && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/45 z-20">
          <div className="bg-[#0B101B]/95 border border-slate-700 rounded-xl px-8 py-5 text-center">
            <div className="text-sm text-slate-400">Blasted Out</div>
            <div className="font-display text-3xl font-bold text-[#FF5A1F] font-mono-num mt-1">
              Respawning in {hud.respawnTimer}s
            </div>
          </div>
        </div>
      )}

      {/* Bottom Tactical HUD: Health/Ammo + 3 Power Cards + Controls */}
      {hud && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 p-4 flex items-end justify-between gap-4 z-10">
          {/* Bottom-Left: Health, Shield & Blaster */}
          <div className="bg-[#0B101B]/90 border border-slate-700/80 rounded-xl p-3.5 w-72">
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="font-semibold text-white">Health</span>
              <span className="font-mono-num text-emerald-400 font-bold">
                {hud.hp} / {hud.maxHp}
              </span>
            </div>
            <div className="h-2.5 bg-slate-800 rounded-full overflow-hidden mb-2">
              <div
                className="h-full bg-emerald-500 transition-all duration-100"
                style={{ width: `${Math.max(0, (hud.hp / hud.maxHp) * 100)}%` }}
              />
            </div>

            {hud.shield > 0 && (
              <div className="mb-2">
                <div className="flex items-center justify-between text-[11px] text-sky-400 mb-0.5">
                  <span className="flex items-center gap-1">
                    <Shield className="w-3 h-3" /> Super Shield
                  </span>
                  <span className="font-mono-num">{hud.shield}</span>
                </div>
                <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-sky-400"
                    style={{ width: `${Math.min(100, (hud.shield / 140) * 100)}%` }}
                  />
                </div>
              </div>
            )}

            <div className="flex items-center justify-between pt-2 border-t border-slate-800">
              <div className="truncate pr-2">
                <div className="text-xs font-semibold text-white truncate">
                  {hud.activeBlasterName}
                </div>
                <div className="text-[11px] text-slate-400">
                  {hud.reloading ? 'Reloading...' : 'Press R to Reload'}
                </div>
              </div>
              <div className="font-display text-xl font-bold text-[#FF5A1F] font-mono-num shrink-0">
                {hud.ammo} / {hud.maxAmmo}
              </div>
            </div>
          </div>

          {/* Bottom-Center: 3 Power Card Slots */}
          <div className="flex items-center gap-3">
            {equippedCards.map((card, idx) => {
              const cd = hud.cardCooldowns[idx];
              const maxCd = hud.cardMaxCooldowns[idx] || 12;
              const active = hud.cardActiveTime[idx] > 0;
              const ready = cd <= 0;
              const keyLabel = idx === 0 ? 'Q' : idx === 1 ? 'E' : 'G';
              return (
                <button
                  key={card.id}
                  onClick={() => engineRef.current?.triggerPowerCard(idx)}
                  className={`pointer-events-auto relative w-28 rounded-xl p-2.5 border text-left transition-all ${
                    active
                      ? 'bg-[#FF5A1F]/25 border-[#FF5A1F]'
                      : ready
                      ? 'bg-[#0B101B]/90 border-slate-600 hover:border-white'
                      : 'bg-[#0B101B]/75 border-slate-800 opacity-75'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] mb-1">
                    <span className="font-mono-num font-bold px-1.5 py-0.5 rounded bg-slate-800 text-white">
                      {keyLabel}
                    </span>
                    <span className="font-mono-num text-slate-300">
                      {ready ? 'Ready' : `${Math.ceil(cd)}s`}
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-white truncate">{card.name}</div>
                  {!ready && (
                    <div className="mt-1.5 h-1 bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#38BDF8]"
                        style={{ width: `${((maxCd - cd) / maxCd) * 100}%` }}
                      />
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {/* Bottom-Right: Laptop Controls & Match Stats */}
          <div className="bg-[#0B101B]/90 border border-slate-700/80 rounded-xl px-4 py-3 text-right">
            <div className="flex items-center justify-end gap-4 text-xs mb-1.5">
              <span className="text-slate-400">
                KOs <strong className="text-white font-mono-num ml-1">{hud.playerKos}</strong>
              </span>
              <span className="text-slate-400">
                DMG <strong className="text-white font-mono-num ml-1">{hud.playerDamage}</strong>
              </span>
              {modeId === 'token_rush' && (
                <span className="text-yellow-400">
                  Tokens <strong className="font-mono-num ml-1">{hud.playerTokensCarried}</strong>
                </span>
              )}
            </div>
            {saveState.settings.showControlsHint && (
              <div className="text-[11px] text-slate-400">
                WASD Move · Shift Sprint · Space Jump · LMB/F Fire · RMB/V Zoom
              </div>
            )}
          </div>
        </div>
      )}

      {/* Pause Modal */}
      {hud?.paused && !hud.matchEnded && (
        <div className="absolute inset-0 bg-black/75 flex items-center justify-center z-30">
          <div className="bg-[#111827] border border-slate-700 rounded-2xl p-6 w-full max-w-md space-y-4">
            <h2 className="font-display text-2xl font-bold text-white">Match Paused</h2>
            <p className="text-sm text-slate-400">
              {modeDef.name} · {modeDef.objectiveSummary}
            </p>
            <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3 text-xs text-slate-300 space-y-1.5">
              <div className="flex justify-between">
                <span>Move / Sprint / Jump</span>
                <span className="font-mono-num text-white">WASD / Shift / Space</span>
              </div>
              <div className="flex justify-between">
                <span>Fire / Aim Zoom / Reload</span>
                <span className="font-mono-num text-white">Left Click (F) / Right Click (V) / R</span>
              </div>
              <div className="flex justify-between">
                <span>Power Cards (Slots 1-3)</span>
                <span className="font-mono-num text-white">Q / E / G (or 1 / 2 / 3)</span>
              </div>
              <div className="flex justify-between">
                <span>Turn Camera (Trackpad Backup)</span>
                <span className="font-mono-num text-white">Drag Mouse or Left/Right Arrows</span>
              </div>
            </div>
            <div className="flex gap-3 pt-2">
              <button
                onClick={() => {
                  engineRef.current?.togglePause();
                  engineRef.current?.requestLock();
                }}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#FF5A1F] text-white font-semibold hover:bg-[#e54d16] transition-colors"
              >
                <Play className="w-4 h-4" /> Resume
              </button>
              <button
                onClick={onExitEarly}
                className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-slate-800 text-slate-200 font-semibold hover:bg-slate-700 transition-colors"
              >
                <LogOut className="w-4 h-4" /> Leave
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Match End Summary Overlay */}
      {hud?.matchEnded && (
        <div className="absolute inset-0 bg-black/80 flex items-center justify-center z-40 p-4">
          <div className="bg-[#111827] border border-slate-700 rounded-2xl p-7 w-full max-w-lg space-y-5">
            <div className="text-center">
              <div
                className={`font-display text-4xl font-bold ${
                  hud.matchWon ? 'text-yellow-400' : 'text-slate-300'
                }`}
              >
                {hud.matchWon ? 'VICTORY!' : 'MATCH COMPLETE'}
              </div>
              <p className="text-sm text-slate-400 mt-1">
                {modeDef.name} · Placement #{hud.placement}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 text-center">
                <div className="text-xs text-slate-400">Eliminations</div>
                <div className="font-display text-2xl font-bold text-white font-mono-num">
                  {hud.playerKos}
                </div>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 text-center">
                <div className="text-xs text-slate-400">Damage</div>
                <div className="font-display text-2xl font-bold text-white font-mono-num">
                  {hud.playerDamage}
                </div>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 text-center">
                <div className="text-xs text-slate-400">Trophies</div>
                <div
                  className={`font-display text-2xl font-bold font-mono-num flex items-center justify-center gap-1 ${
                    hud.matchWon ? 'text-yellow-400' : 'text-red-400'
                  }`}
                >
                  <Trophy className="w-5 h-5" />
                  {hud.matchWon ? `+${modeDef.trophyWin}` : modeDef.trophyLoss}
                </div>
              </div>
            </div>

            <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 flex items-center justify-between text-sm">
              <div>
                <div className="text-slate-400 text-xs">Rewards Earned</div>
                <div className="text-white font-semibold mt-0.5">
                  +{hud.matchWon ? modeDef.coinReward : Math.round(modeDef.coinReward * 0.45)} Coins · +{hud.matchWon ? modeDef.passPoints : Math.round(modeDef.passPoints * 0.5)} Pass Pts
                </div>
              </div>
              <div className="text-right">
                <div className="text-slate-400 text-xs">Blaster XP</div>
                <div className="text-sky-400 font-semibold font-mono-num">
                  +{hud.matchWon ? 32 : 14} XP
                </div>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={onExitEarly}
                className="flex-1 py-3 px-4 rounded-xl bg-[#FF5A1F] text-white font-semibold hover:bg-[#e54d16] transition-colors flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-4 h-4" /> Continue to Lobby
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
