import React from 'react';
import { audioManager } from '../core/audio';
import { TicoMascotSprite } from '../ui/TicoMascotSprite';
import type { TicoGesture } from '../world/props';

export type MinigameTheme =
  | 'sky'
  | 'amber'
  | 'emerald'
  | 'pink'
  | 'purple'
  | 'cyan'
  | 'rose'
  | 'violet';

export interface MinigameTabOption {
  id: string;
  label: string;
  emoji: string;
}

export interface MinigameShellProps {
  theme: MinigameTheme;
  ariaLabel: string;
  emoji: string;
  title: string;
  levelBadge?: string;
  inputMode: 'mouse' | 'keyboard';
  physicalKeyHint?: string | null;
  showKeyboardHint?: boolean;
  progressCurrent: number;
  progressTotal?: number;
  progressLabel?: string;
  streak?: number;
  ticoMessage: string;
  ticoTone?: 'normal' | 'success' | 'hint';
  popBurst?: string | null;
  tabs?: MinigameTabOption[];
  activeTab?: string;
  onSelectTab?: (id: string) => void;
  tabListLabel?: string;
  extraControls?: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
}

const THEME_STYLES: Record<
  MinigameTheme,
  {
    backdrop: string;
    cardBorder: string;
    iconBg: string;
    titleText: string;
    tabActive: string;
    tabIdle: string;
    progressTrack: string;
    progressFill: string;
    pillBg: string;
  }
> = {
  sky: {
    backdrop: 'bg-sky-950/60',
    cardBorder: 'border-sky-400',
    iconBg: 'bg-sky-100 border-sky-300',
    titleText: 'text-sky-950',
    tabActive: 'bg-sky-500 border-sky-700 text-white',
    tabIdle: 'bg-sky-50 border-sky-200 text-sky-950 hover:bg-sky-100',
    progressTrack: 'bg-sky-100 border-sky-300',
    progressFill: 'bg-sky-500',
    pillBg: 'bg-sky-100 border-sky-300 text-sky-950',
  },
  amber: {
    backdrop: 'bg-amber-950/60',
    cardBorder: 'border-amber-400',
    iconBg: 'bg-amber-100 border-amber-300',
    titleText: 'text-amber-950',
    tabActive: 'bg-amber-500 border-amber-700 text-slate-950',
    tabIdle: 'bg-amber-50 border-amber-200 text-amber-950 hover:bg-amber-100',
    progressTrack: 'bg-amber-100 border-amber-300',
    progressFill: 'bg-amber-500',
    pillBg: 'bg-amber-100 border-amber-300 text-amber-950',
  },
  emerald: {
    backdrop: 'bg-emerald-950/60',
    cardBorder: 'border-emerald-400',
    iconBg: 'bg-emerald-100 border-emerald-300',
    titleText: 'text-emerald-950',
    tabActive: 'bg-emerald-600 border-emerald-800 text-white',
    tabIdle: 'bg-emerald-50 border-emerald-200 text-emerald-950 hover:bg-emerald-100',
    progressTrack: 'bg-emerald-100 border-emerald-300',
    progressFill: 'bg-emerald-500',
    pillBg: 'bg-emerald-100 border-emerald-300 text-emerald-950',
  },
  pink: {
    backdrop: 'bg-pink-950/60',
    cardBorder: 'border-pink-400',
    iconBg: 'bg-pink-100 border-pink-300',
    titleText: 'text-pink-950',
    tabActive: 'bg-pink-500 border-pink-700 text-white',
    tabIdle: 'bg-pink-50 border-pink-200 text-pink-950 hover:bg-pink-100',
    progressTrack: 'bg-pink-100 border-pink-300',
    progressFill: 'bg-pink-500',
    pillBg: 'bg-pink-100 border-pink-300 text-pink-950',
  },
  purple: {
    backdrop: 'bg-purple-950/60',
    cardBorder: 'border-purple-400',
    iconBg: 'bg-purple-100 border-purple-300',
    titleText: 'text-purple-950',
    tabActive: 'bg-purple-600 border-purple-800 text-white',
    tabIdle: 'bg-purple-50 border-purple-200 text-purple-950 hover:bg-purple-100',
    progressTrack: 'bg-purple-100 border-purple-300',
    progressFill: 'bg-purple-500',
    pillBg: 'bg-purple-100 border-purple-300 text-purple-950',
  },
  cyan: {
    backdrop: 'bg-cyan-950/60',
    cardBorder: 'border-cyan-400',
    iconBg: 'bg-cyan-100 border-cyan-300',
    titleText: 'text-cyan-950',
    tabActive: 'bg-cyan-600 border-cyan-800 text-white',
    tabIdle: 'bg-cyan-50 border-cyan-200 text-cyan-950 hover:bg-cyan-100',
    progressTrack: 'bg-cyan-100 border-cyan-300',
    progressFill: 'bg-cyan-500',
    pillBg: 'bg-cyan-100 border-cyan-300 text-cyan-950',
  },
  rose: {
    backdrop: 'bg-rose-950/60',
    cardBorder: 'border-rose-400',
    iconBg: 'bg-rose-100 border-rose-300',
    titleText: 'text-rose-950',
    tabActive: 'bg-rose-500 border-rose-700 text-white',
    tabIdle: 'bg-rose-50 border-rose-200 text-rose-950 hover:bg-rose-100',
    progressTrack: 'bg-rose-100 border-rose-300',
    progressFill: 'bg-rose-500',
    pillBg: 'bg-rose-100 border-rose-300 text-rose-950',
  },
  violet: {
    backdrop: 'bg-violet-950/60',
    cardBorder: 'border-violet-500',
    iconBg: 'bg-violet-100 border-violet-300',
    titleText: 'text-violet-950',
    tabActive: 'bg-violet-600 border-violet-800 text-white',
    tabIdle: 'bg-violet-50 border-violet-200 text-violet-950 hover:bg-violet-100',
    progressTrack: 'bg-violet-100 border-violet-300',
    progressFill: 'bg-violet-500',
    pillBg: 'bg-violet-100 border-violet-300 text-violet-950',
  },
};

function formatPhysicalKeyLabel(raw?: string | null): string {
  if (!raw) return '';
  if (raw === ' ') return 'Espaço';
  if (raw === 'Backspace') return 'Apagar (Backspace)';
  return raw;
}

export const MinigameShell: React.FC<MinigameShellProps> = ({
  theme,
  ariaLabel,
  emoji,
  title,
  levelBadge,
  inputMode,
  physicalKeyHint,
  showKeyboardHint = false,
  progressCurrent,
  progressTotal,
  progressLabel,
  streak = 0,
  ticoMessage,
  ticoTone = 'normal',
  popBurst,
  tabs,
  activeTab,
  onSelectTab,
  tabListLabel,
  extraControls,
  onClose,
  children,
}) => {
  const styles = THEME_STYLES[theme];
  const pct =
    progressTotal && progressTotal > 0
      ? Math.min(100, Math.max(0, Math.round((progressCurrent / progressTotal) * 100)))
      : 100;

  const ticoStripStyle =
    ticoTone === 'success'
      ? 'bg-emerald-50 border-emerald-400 text-emerald-950'
      : ticoTone === 'hint'
      ? 'bg-amber-50 border-amber-400 text-amber-950'
      : 'bg-sky-50 border-sky-300 text-slate-900';

  const ticoMood: TicoGesture =
    streak >= 5
      ? 'celebrate'
      : ticoTone === 'success' || streak >= 2
      ? 'cheer'
      : ticoTone === 'hint'
      ? 'encourage'
      : 'idle';

  const formattedKey = formatPhysicalKeyLabel(physicalKeyHint);

  return (
    <div
      className={`fixed inset-0 z-30 flex items-center justify-center ${styles.backdrop} p-3 sm:p-4`}
      role="dialog"
      aria-label={ariaLabel}
    >
      <div
        className={`hud-surface toy-card relative w-full max-w-4xl rounded-3xl bg-white border-4 ${styles.cardBorder} p-4 sm:p-5 flex flex-col gap-3 max-h-[95vh] overflow-y-auto`}
      >
        {/* Top Header */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-3">
            <div
              className={`w-12 h-12 rounded-2xl border-2 ${styles.iconBg} flex items-center justify-center text-3xl shrink-0`}
              aria-hidden="true"
            >
              {emoji}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className={`font-display text-xl sm:text-2xl font-black ${styles.titleText}`}>
                  {title}
                </h2>
                {levelBadge && (
                  <span
                    className={`rounded-lg border px-2 py-0.5 text-xs font-extrabold ${styles.pillBg}`}
                  >
                    {levelBadge}
                  </span>
                )}
                <span
                  className={`rounded-lg border px-2.5 py-0.5 text-xs font-extrabold ${
                    inputMode === 'mouse'
                      ? 'bg-sky-100 border-sky-300 text-sky-950'
                      : 'bg-amber-100 border-amber-300 text-amber-950'
                  }`}
                >
                  {inputMode === 'mouse' ? '🖱️ Só Mouse' : '⌨️ Só Teclado Físico'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {extraControls}
            <button
              type="button"
              onClick={onClose}
              className="toy-btn rounded-xl bg-slate-100 hover:bg-slate-200 border-2 border-slate-300 text-slate-900 px-3.5 py-2 font-display font-extrabold text-sm cursor-pointer"
            >
              🏠 Vila
            </button>
          </div>
        </div>

        {/* Dynamic Progress & Combo Strip */}
        <div className="flex flex-wrap items-center gap-3">
          <div
            className={`flex-1 min-w-[180px] h-4 rounded-full border-2 ${styles.progressTrack} overflow-hidden p-0.5`}
          >
            <div
              style={{ width: `${pct}%` }}
              className={`h-full rounded-full ${styles.progressFill} transition-all duration-200`}
            />
          </div>

          <span
            className={`font-display tabular-nums font-black text-sm px-3 py-1 rounded-xl border-2 ${styles.pillBg}`}
          >
            {progressLabel ?? (progressTotal ? `${progressCurrent} / ${progressTotal}` : `${progressCurrent}`)}
          </span>

          {streak >= 2 && (
            <span className="rounded-xl bg-amber-300 border-2 border-amber-600 px-3 py-1 font-display font-black text-xs sm:text-sm text-slate-950">
              🔥 Combo x{streak}
            </span>
          )}
        </div>

        {/* Dynamic Tico Mascot Voice & Emotional Feedback Banner */}
        <div
          className={`flex items-center justify-between gap-2.5 rounded-2xl border-2 px-3.5 py-2 ${ticoStripStyle}`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <TicoMascotSprite mood={ticoMood} size="sm" />
            <p className="font-display text-sm sm:text-base font-extrabold leading-snug">
              {ticoMessage}
            </p>
          </div>
          <button
            type="button"
            aria-label="Ouvir instrução do Tico"
            onClick={() => audioManager.speak(ticoMessage)}
            className="toy-btn rounded-xl bg-white hover:bg-slate-100 border-2 border-slate-300 px-3 py-1.5 text-xs sm:text-sm font-extrabold text-slate-900 shrink-0 cursor-pointer"
          >
            🔊 Ouvir
          </button>
        </div>

        {/* Mode Tabs */}
        {tabs && tabs.length > 0 && onSelectTab && (
          <div
            className="flex flex-wrap gap-2"
            role="tablist"
            aria-label={tabListLabel || 'Atividades'}
          >
            {tabs.map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => onSelectTab(tab.id)}
                  className={`toy-btn px-4 py-2 rounded-xl font-display font-extrabold text-sm border-2 border-b-4 flex items-center gap-1.5 cursor-pointer ${
                    selected ? styles.tabActive : styles.tabIdle
                  }`}
                >
                  <span aria-hidden="true">{tab.emoji}</span>
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Stage Content with Pop Burst */}
        <div className="relative">
          {popBurst && (
            <div className="absolute top-3 right-3 z-20 rounded-xl bg-amber-300 border-2 border-amber-700 text-slate-950 px-3 py-1 font-display font-black text-sm shadow">
              {popBurst}
            </div>
          )}
          {children}
        </div>

        {/* Physical Keyboard Indicator (replaces on-screen virtual keyboards) */}
        {inputMode === 'keyboard' && (
          <div
            role="note"
            aria-label="Indicador de teclado físico"
            className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 px-4 py-2.5 ${
              showKeyboardHint
                ? 'bg-amber-100 border-amber-500 text-amber-950'
                : 'bg-slate-100 border-slate-300 text-slate-900'
            }`}
          >
            <div className="flex items-center gap-3">
              <svg viewBox="0 0 48 32" className="w-10 h-7 shrink-0 text-slate-700" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                <rect x="2" y="4" width="44" height="24" rx="4" fill="#ffffff" />
                <line x1="8" y1="11" x2="14" y2="11" />
                <line x1="18" y1="11" x2="24" y2="11" />
                <line x1="28" y1="11" x2="34" y2="11" />
                <line x1="38" y1="11" x2="40" y2="11" />
                <line x1="8" y1="17" x2="16" y2="17" />
                <line x1="20" y1="17" x2="28" y2="17" />
                <line x1="32" y1="17" x2="40" y2="17" />
                <line x1="14" y1="23" x2="34" y2="23" />
              </svg>
              <div>
                <p className="font-display text-sm sm:text-base font-black leading-tight">
                  Use o teclado físico do seu computador!
                </p>
                <p className="text-xs font-bold opacity-85">
                  {showKeyboardHint
                    ? '💡 Dica: procure esta tecla no teclado à sua frente.'
                    : 'Aperte a tecla certa direto no teclado.'}
                </p>
              </div>
            </div>

            {formattedKey && (
              <div className="flex items-center gap-2">
                <span className="text-xs font-extrabold uppercase tracking-wide opacity-75">
                  Tecla:
                </span>
                <kbd
                  className={`inline-flex items-center justify-center min-w-[48px] px-3.5 py-1.5 rounded-xl border-2 border-b-4 font-display text-lg font-black ${
                    showKeyboardHint
                      ? 'bg-amber-300 border-amber-700 text-slate-950'
                      : 'bg-white border-slate-400 text-slate-950'
                  }`}
                >
                  {formattedKey}
                </kbd>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
