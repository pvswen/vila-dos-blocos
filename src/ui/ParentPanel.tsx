import React, { useMemo, useState } from 'react';
import type {
  AccessibilitySettings,
  AgeTrack,
  AudioSettings,
  QualityPreset,
  SaveProfile,
  SkillId,
} from '../learning/types';

interface ParentPanelProps {
  profile: SaveProfile;
  onUpdateAgeTrack: (track: AgeTrack) => void;
  onUpdateAudio: (patch: Partial<AudioSettings>) => void;
  onUpdateA11y: (patch: Partial<AccessibilitySettings>) => void;
  onUpdateQuality: (preset: QualityPreset) => void;
  onToggleUnlockAll: (unlockAll: boolean) => void;
  onSetDailyLimit: (minutes: number) => void;
  onResetProgress: () => void;
  onClose: () => void;
}

const SKILL_LABELS: Record<SkillId, string> = {
  mouse_move_click: 'Mouse: Mover e Clicar',
  mouse_drag_dbl_scroll: 'Mouse: Arrastar, 2x Clique e Roda',
  numbers_counting: 'Números: Contar e Somar Blocos',
  keyboard_letters_special: 'Teclado: Letras, Números e Especiais',
  words_abnt2: 'Palavras: Sílabas, Nome e Acentos ABNT2',
  stories_shortcuts: 'Histórias: Frases e Ctrl+C / Ctrl+V',
  logic_sequences: 'Lógica: Padrões e Sequências',
  music_rhythm_keys: 'Sons e Ritmos: Xilofone e Sequência',
};

export const ParentPanel: React.FC<ParentPanelProps> = ({
  profile,
  onUpdateAgeTrack,
  onUpdateAudio,
  onUpdateA11y,
  onUpdateQuality,
  onToggleUnlockAll,
  onSetDailyLimit,
  onResetProgress,
  onClose,
}) => {
  const gateMath = useMemo(() => {
    const a = 3 + Math.floor(Math.random() * 6);
    const b = 2 + Math.floor(Math.random() * 6);
    return { a, b, answer: a + b };
  }, []);

  const [unlocked, setUnlocked] = useState(false);
  const [gateInput, setGateInput] = useState('');
  const [gateError, setGateError] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (Number(gateInput.trim()) === gateMath.answer) {
      setUnlocked(true);
      setGateError('');
    } else {
      setGateError('Resposta incorreta. Tente novamente.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4"
      role="dialog"
      aria-label="Painel do Responsável"
    >
      <div className="hud-surface toy-card w-full max-w-3xl rounded-3xl border-4 border-slate-700 p-6 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-4 mb-4">
          <h2 className="font-display text-2xl font-black text-slate-900">
            👨‍👩‍👧 Painel do Responsável
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-900 px-4 py-2 font-bold text-sm"
          >
            Fechar
          </button>
        </div>

        {!unlocked ? (
          <form onSubmit={handleUnlock} className="max-w-sm mx-auto py-6 flex flex-col gap-4">
            <p className="text-base font-semibold text-slate-700 text-center">
              Portão de adulto: resolva a soma para entrar nas configurações.
            </p>
            <div className="text-center font-display text-3xl font-black text-sky-900">
              {gateMath.a} + {gateMath.b} = ?
            </div>
            <input
              type="number"
              inputMode="numeric"
              value={gateInput}
              onChange={(e) => setGateInput(e.target.value)}
              placeholder="Digite a resposta"
              aria-label="Resposta da conta de somar"
              className="w-full rounded-xl border-2 border-slate-300 px-4 py-3 text-center font-mono text-xl font-bold focus:border-sky-500 focus:outline-none"
              autoFocus
            />
            {gateError && (
              <p className="text-sm font-bold text-rose-600 text-center">{gateError}</p>
            )}
            <button
              type="submit"
              className="rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold py-3 text-base"
            >
              Entrar no Painel
            </button>
          </form>
        ) : (
          <div className="flex flex-col gap-6">
            {/* Progress by Skill */}
            <section>
              <h3 className="font-display text-lg font-extrabold text-slate-900 mb-2">
                Progresso por Habilidade
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(Object.keys(SKILL_LABELS) as SkillId[]).map((sid) => {
                  const sk = profile.skills[sid];
                  const acc =
                    sk.totalAttempts > 0
                      ? Math.round((sk.totalCorrect / sk.totalAttempts) * 100)
                      : 0;
                  return (
                    <div
                      key={sid}
                      className="rounded-2xl border border-slate-200 bg-slate-50 p-3"
                    >
                      <div className="flex justify-between text-xs font-bold text-slate-800 mb-1">
                        <span>{SKILL_LABELS[sid]}</span>
                        <span className="font-mono tabular-nums">Nível {sk.level}/5</span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-slate-200 overflow-hidden">
                        <div
                          className="h-full bg-emerald-500"
                          style={{ width: `${(sk.level / 5) * 100}%` }}
                        />
                      </div>
                      <div className="mt-1 flex justify-between text-[11px] text-slate-600 font-mono tabular-nums">
                        <span>⭐ {sk.starsEarned} estrelas</span>
                        <span>Acerto: {acc}% ({sk.totalCorrect}/{sk.totalAttempts})</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Age Track & Islands */}
            <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-2xl border border-slate-200 p-4">
                <h4 className="font-bold text-sm text-slate-900 mb-2">Faixa Etária</h4>
                <div className="flex gap-2">
                  {(['5-6', '7-9', '10-12'] as AgeTrack[]).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => onUpdateAgeTrack(t)}
                      className={`flex-1 py-2 rounded-xl text-xs font-bold border-2 ${
                        profile.ageTrack === t
                          ? 'bg-sky-600 border-sky-800 text-white'
                          : 'bg-white border-slate-200 text-slate-800'
                      }`}
                    >
                      {t} anos
                    </button>
                  ))}
                </div>
                <label className="mt-3 flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={profile.unlockAllIslands}
                    onChange={(e) => onToggleUnlockAll(e.target.checked)}
                  />
                  Desbloquear todas as 7 ilhas livremente
                </label>
              </div>

              {/* Audio & Quality */}
              <div className="rounded-2xl border border-slate-200 p-4 flex flex-col gap-2">
                <h4 className="font-bold text-sm text-slate-900">Som, Voz e Qualidade</h4>
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={profile.audio.voiceEnabled}
                    onChange={(e) => onUpdateAudio({ voiceEnabled: e.target.checked })}
                  />
                  Voz em português (pt-BR)
                </label>
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={profile.audio.sfxEnabled}
                    onChange={(e) => onUpdateAudio({ sfxEnabled: e.target.checked })}
                  />
                  Efeitos sonoros
                </label>
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <span>Volume:</span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={profile.audio.volume}
                    onChange={(e) => onUpdateAudio({ volume: Number(e.target.value) })}
                    className="flex-1"
                  />
                </label>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-xs font-semibold text-slate-700">Gráficos:</span>
                  {(['auto', 'low', 'medium'] as QualityPreset[]).map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => onUpdateQuality(q)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${
                        profile.quality === q
                          ? 'bg-sky-600 border-sky-800 text-white'
                          : 'bg-slate-100 border-slate-300 text-slate-800'
                      }`}
                    >
                      {q === 'auto' ? 'Auto' : q === 'low' ? 'Baixa' : 'Média'}
                    </button>
                  ))}
                </div>
              </div>
            </section>

            {/* Accessibility & Session Time Limit */}
            <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-2xl border border-slate-200 p-4 flex flex-col gap-1.5">
                <h4 className="font-bold text-sm text-slate-900 mb-1">Acessibilidade</h4>
                {(
                  [
                    ['highContrast', 'Alto contraste'],
                    ['largeFont', 'Fonte maior'],
                    ['colorblindMode', 'Modo daltônico (símbolos extras)'],
                    ['keyboardOnly', 'Operável só com teclado'],
                    ['reducedMotion', 'Movimento reduzido'],
                  ] as const
                ).map(([key, label]) => (
                  <label
                    key={key}
                    className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={profile.a11y[key]}
                      onChange={(e) => onUpdateA11y({ [key]: e.target.checked })}
                    />
                    {label}
                  </label>
                ))}
              </div>

              <div className="rounded-2xl border border-slate-200 p-4 flex flex-col justify-between gap-3">
                <div>
                  <h4 className="font-bold text-sm text-slate-900 mb-1">
                    Tempo de Jogo Hoje ({Math.floor(profile.totalPlaySecondsToday / 60)} min)
                  </h4>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {[0, 15, 30, 45].map((mins) => (
                      <button
                        key={mins}
                        type="button"
                        onClick={() => onSetDailyLimit(mins)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                          profile.dailyLimitMinutes === mins
                            ? 'bg-emerald-600 border-emerald-800 text-white'
                            : 'bg-slate-100 border-slate-300 text-slate-800'
                        }`}
                      >
                        {mins === 0 ? 'Sem limite' : `${mins} min`}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="border-t border-slate-200 pt-3">
                  {!confirmReset ? (
                    <button
                      type="button"
                      onClick={() => setConfirmReset(true)}
                      className="rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-800 px-3 py-2 text-xs font-bold"
                    >
                      Apagar todo o progresso
                    </button>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onResetProgress();
                          setConfirmReset(false);
                        }}
                        className="rounded-xl bg-rose-600 text-white px-3 py-2 text-xs font-bold"
                      >
                        Confirmar apagar
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmReset(false)}
                        className="rounded-xl bg-slate-200 text-slate-800 px-3 py-2 text-xs font-bold"
                      >
                        Cancelar
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
};
