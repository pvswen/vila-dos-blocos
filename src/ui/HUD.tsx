import React, { useState } from 'react';
import { audioManager } from '../core/audio';
import { isIslandUnlocked } from '../learning/adaptive';
import type { IslandId, QualityPreset, SaveProfile } from '../learning/types';
import { ISLANDS, type PortalTargetId } from '../world/worldLayout';
import { PWAInstallButton } from './PWAInstallButton';
import { TicoMascotSprite } from './TicoMascotSprite';

interface HUDProps {
  profile: SaveProfile;
  currentIsland: IslandId;
  recommendedIsland: IslandId;
  nearPortal: PortalTargetId | null;
  autoDowngraded: boolean;
  ticoTip: string;
  onSelectIsland: (id: IslandId) => void;
  onOpenMission: (id: PortalTargetId) => void;
  onToggleMute: () => void;
  onCycleQuality: (q: QualityPreset) => void;
  onOpenCustomize: () => void;
  onOpenParent: () => void;
  onPause: () => void;
}

export const HUD: React.FC<HUDProps> = ({
  profile,
  currentIsland,
  recommendedIsland,
  nearPortal,
  autoDowngraded,
  ticoTip,
  onSelectIsland,
  onOpenMission,
  onToggleMute,
  onCycleQuality,
  onOpenCustomize,
  onOpenParent,
  onPause,
}) => {
  const [dockOpen, setDockOpen] = useState(true);

  const activeIslandDef = ISLANDS.find((i) => i.id === currentIsland) || ISLANDS[0];
  const missionTargetId: Exclude<PortalTargetId, 'hub'> | null =
    nearPortal && nearPortal !== 'hub'
      ? nearPortal
      : currentIsland !== 'hub'
      ? currentIsland
      : null;

  const nextQuality = (): QualityPreset =>
    profile.quality === 'auto' ? 'low' : profile.quality === 'low' ? 'medium' : 'auto';

  const qualityLabel =
    profile.quality === 'low' || (profile.quality === 'auto' && autoDowngraded)
      ? '⚡ Modo Leve'
      : profile.quality === 'medium'
      ? '✨ Visual Normal'
      : '⚡ Auto';

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-3 sm:p-4">
      {/* Top Row */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        {/* Top-Left: Kid-Friendly Rewards, Current Island & Light Mode Toggle */}
        <div className="hud-surface toy-card pointer-events-auto flex flex-wrap items-center gap-2.5 rounded-2xl border-3 border-sky-400 px-3.5 py-2">
          <div
            className="flex items-center gap-1.5 rounded-xl bg-amber-100 border-2 border-amber-300 px-2.5 py-1"
            title="Estrelas"
          >
            <svg viewBox="0 0 24 24" className="w-5 h-5 text-amber-400" fill="currentColor" stroke="#92400e" strokeWidth="1.5" aria-hidden="true">
              <path d="M12 2l2.9 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l7.1-1.01L12 2z" />
            </svg>
            <span className="font-display text-lg font-black text-amber-950 tabular-nums">
              {profile.stars}
            </span>
          </div>

          <div
            className="flex items-center gap-1.5 rounded-xl bg-yellow-100 border-2 border-yellow-300 px-2.5 py-1"
            title="Moedas"
          >
            <svg viewBox="0 0 24 24" className="w-5 h-5 text-yellow-400" fill="currentColor" stroke="#854d0e" strokeWidth="1.5" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <text x="12" y="16" textAnchor="middle" fontSize="11" fontWeight="bold" fill="#854d0e">$</text>
            </svg>
            <span className="font-display text-lg font-black text-yellow-950 tabular-nums">
              {profile.coins}
            </span>
          </div>

          <div className="flex items-center gap-1.5 rounded-xl bg-sky-100 border-2 border-sky-300 px-3 py-1 font-display text-sm font-black text-sky-950 whitespace-nowrap">
            <span aria-hidden="true">{activeIslandDef.emoji}</span>
            <span>{activeIslandDef.name}</span>
          </div>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onCycleQuality(nextQuality());
            }}
            title="Alternar gráficos entre Leve, Normal e Automático"
            className="toy-btn rounded-xl bg-slate-100 hover:bg-slate-200 border-2 border-slate-300 px-2.5 py-1 text-xs font-extrabold text-slate-800 whitespace-nowrap cursor-pointer"
          >
            {qualityLabel}
          </button>
        </div>

        {/* Top-Right: Tactile Toy-Block Utility Actions */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          <PWAInstallButton />
          <button
            type="button"
            tabIndex={-1}
            aria-label={profile.audio.muted ? 'Ativar som' : 'Silenciar som'}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className={`hud-surface toy-btn rounded-xl border-2 px-3 py-2 text-sm font-extrabold whitespace-nowrap shrink-0 cursor-pointer ${
              profile.audio.muted
                ? 'bg-rose-100 border-rose-300 text-rose-950'
                : 'bg-white border-sky-300 text-slate-900 hover:bg-sky-50'
            }`}
          >
            {profile.audio.muted ? '🔇 Mudo' : '🔊 Som'}
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenCustomize();
            }}
            className="hud-surface toy-btn rounded-xl bg-amber-100 hover:bg-amber-200 border-2 border-amber-400 px-3 py-2 text-sm font-extrabold text-amber-950 whitespace-nowrap shrink-0 cursor-pointer"
          >
            🎨 Avatar
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenParent();
            }}
            className="hud-surface toy-btn rounded-xl bg-white hover:bg-slate-100 border-2 border-slate-300 px-3 py-2 text-sm font-extrabold text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            👨‍👩‍👧 Pais
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Pausar jogo"
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            className="hud-surface toy-btn rounded-xl bg-white hover:bg-slate-100 border-2 border-slate-300 px-3 py-2 text-sm font-extrabold text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            ⏸️ Pausa
          </button>
        </div>
      </div>

      {/* Center-Bottom Mission Prompt + Mascot + Iconic Island Map Dock */}
      <div className="flex flex-col items-center gap-2">
        {missionTargetId && (
          <button
            type="button"
            onClick={() => onOpenMission(missionTargetId)}
            className={`hud-btn-primary toy-btn pointer-events-auto rounded-2xl border-3 border-b-4 px-6 py-2.5 font-display text-lg sm:text-xl font-black transition-transform hover:scale-105 cursor-pointer ${
              missionTargetId === 'infinite'
                ? 'bg-violet-500 hover:bg-violet-400 border-violet-900 text-white'
                : 'bg-amber-400 hover:bg-amber-300 border-amber-700 text-slate-950'
            }`}
          >
            {missionTargetId === 'infinite'
              ? '♾️ Jogar Modo Infinito!'
              : `🎮 Jogar Missão: ${ISLANDS.find((i) => i.id === missionTargetId)?.name}!`}
          </button>
        )}

        {/* Mascot Tico gentle speech cue */}
        <div className="hud-surface toy-card pointer-events-auto flex items-center gap-2.5 rounded-2xl border-2 border-sky-400 px-3.5 py-1.5 max-w-xl">
          <TicoMascotSprite
            mood={nearPortal && nearPortal !== 'hub' ? 'encourage' : 'idle'}
            size="sm"
          />
          <span className="text-xs sm:text-sm font-bold text-slate-800 leading-snug">{ticoTip}</span>
          <button
            type="button"
            aria-label="Ouvir dica do Tico"
            onClick={() => audioManager.speak(ticoTip)}
            className="toy-btn rounded-lg bg-sky-100 hover:bg-sky-200 border border-sky-300 px-2.5 py-1 text-xs font-extrabold text-sky-950 shrink-0 cursor-pointer"
          >
            🔊
          </button>
        </div>

        {/* Collapsible Iconic Island Navigation Dock */}
        <div className="pointer-events-auto flex flex-col items-center">
          <button
            type="button"
            onClick={() => setDockOpen((v) => !v)}
            className="rounded-t-xl bg-white border-2 border-b-0 border-slate-300 px-3.5 py-0.5 text-xs font-extrabold text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            {dockOpen ? '▾ Ocultar Mapa' : '▴ Mostrar Mapa'}
          </button>

          {dockOpen && (
            <nav
              aria-label="Ilhas da Vila dos Blocos"
              className="hud-surface toy-card flex flex-wrap justify-center gap-1.5 rounded-2xl border-3 border-slate-300 p-2 max-w-[96vw]"
            >
              {ISLANDS.map((isl) => {
                const unlocked = isIslandUnlocked(
                  isl.id,
                  profile.skills,
                  profile.ageTrack,
                  profile.unlockAllIslands
                );
                const active = currentIsland === isl.id;
                const isRecommended = unlocked && recommendedIsland === isl.id && !active;
                return (
                  <button
                    key={isl.id}
                    type="button"
                    disabled={!unlocked}
                    aria-label={unlocked ? isl.name : `${isl.name} (bloqueada)`}
                    onClick={() => {
                      audioManager.playClick();
                      onSelectIsland(isl.id);
                    }}
                    className={`relative flex flex-col items-center justify-center min-w-[76px] sm:min-w-[84px] px-2.5 py-1.5 rounded-xl font-display font-extrabold border-2 transition-transform whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-sky-500 border-sky-800 text-white -translate-y-0.5 shadow-[0_3px_0_#075985]'
                        : isRecommended
                        ? 'bg-amber-100 border-amber-500 text-amber-950 hover:bg-amber-200 shadow-[0_3px_0_#d97706] cursor-pointer'
                        : unlocked
                        ? 'bg-slate-50 border-slate-300 text-slate-900 hover:bg-sky-50 shadow-[0_3px_0_#cbd5e1] cursor-pointer'
                        : 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    {isRecommended && (
                      <span className="absolute -top-2 -right-1 rounded-md bg-amber-500 text-slate-950 px-1 text-[10px] font-black border border-amber-800">
                        👉
                      </span>
                    )}
                    <span className="text-lg leading-none" aria-hidden="true">
                      {unlocked ? isl.emoji : '🔒'}
                    </span>
                    <span className="text-[11px] sm:text-xs mt-0.5 leading-tight">
                      {isl.shortName}
                    </span>
                  </button>
                );
              })}
              <button
                type="button"
                aria-label="Abrir Modo Infinito"
                onClick={() => {
                  audioManager.playClick();
                  onOpenMission('infinite');
                }}
                className="relative flex flex-col items-center justify-center min-w-[76px] sm:min-w-[84px] px-2.5 py-1.5 rounded-xl font-display font-extrabold border-2 bg-violet-100 border-violet-400 text-violet-950 hover:bg-violet-200 shadow-[0_3px_0_#7c3aed] transition-transform whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="text-lg leading-none" aria-hidden="true">
                  ♾️
                </span>
                <span className="text-[11px] sm:text-xs mt-0.5 leading-tight">
                  Infinito
                </span>
              </button>
            </nav>
          )}
        </div>
      </div>
    </div>
  );
};
