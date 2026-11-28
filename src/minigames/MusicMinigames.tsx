import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { audioManager } from '../core/audio';
import { shouldShowHint } from '../learning/adaptive';
import { MinigameShell } from './MinigameShell';
import type { MinigameProps } from './types';

type MusicMode = 'melody' | 'rhythm';

const MELODY_KEYS = ['A', 'A', 'G', 'G', 'H', 'H', 'G']; // Brilha Brilha Estrelinha
const RHYTHM_SEQUENCES: string[][] = [
  ['A', 'S', 'D'],
  ['D', 'F', 'G', 'F'],
  ['A', 'D', 'G', 'H', 'G'],
];

export const MusicMinigames: React.FC<MinigameProps> = ({
  profile,
  curriculum,
  onAttempt,
  onComplete,
  onClose,
}) => {
  const skill = profile.skills.music_rhythm_keys;
  const [mode, setMode] = useState<MusicMode>('melody');
  const [melodyIdx, setMelodyIdx] = useState(0);
  const [rhythmRound, setRhythmRound] = useState(0);
  const [rhythmPlayIdx, setRhythmPlayIdx] = useState(0);
  const [streak, setStreak] = useState(0);
  const [playingDemo, setPlayingDemo] = useState(false);
  const [demoHighlightKey, setDemoHighlightKey] = useState<string | null>(null);
  const [pressedFlashKey, setPressedFlashKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState(
    'Toque as notas coloridas usando as teclas A–J do teclado!'
  );
  const [ticoTone, setTicoTone] = useState<'normal' | 'success' | 'hint'>('normal');
  const [popBurst, setPopBurst] = useState<string | null>(null);
  const [idleSeconds, setIdleSeconds] = useState(0);
  const idleRef = useRef(0);

  const notes = curriculum.musicNotes;
  const melodyTargetList = MELODY_KEYS;

  const currentRhythmSeq = useMemo(() => {
    return RHYTHM_SEQUENCES[rhythmRound % RHYTHM_SEQUENCES.length];
  }, [rhythmRound]);

  const activeTargetKey =
    mode === 'melody'
      ? melodyTargetList[melodyIdx] || 'A'
      : playingDemo
      ? null
      : currentRhythmSeq[rhythmPlayIdx] || 'A';

  const activeNoteDef = notes.find((n) => n.key === activeTargetKey) || notes[0];

  const playDemoSequence = useCallback(
    (seq: string[]) => {
      setPlayingDemo(true);
      setTicoTone('normal');
      setFeedback('Escute e veja as barras brilhando!');
      seq.forEach((k, i) => {
        window.setTimeout(() => {
          const note = curriculum.musicNotes.find((n) => n.key === k);
          if (note) {
            setDemoHighlightKey(k);
            audioManager.playMusicalNote(note.freq);
          }
        }, i * 550);
      });
      window.setTimeout(() => {
        setDemoHighlightKey(null);
        setPlayingDemo(false);
        setFeedback('Sua vez! Repita a música na ordem!');
      }, seq.length * 550 + 200);
    },
    [curriculum.musicNotes]
  );

  useEffect(() => {
    if (mode === 'melody') {
      const note = curriculum.musicNotes.find((n) => n.key === activeTargetKey);
      if (note) {
        audioManager.speak(`Toque a nota ${note.noteName}, tecla ${note.key}`, false);
      }
    } else {
      playDemoSequence(currentRhythmSeq);
    }
  }, [mode, rhythmRound, currentRhythmSeq, playDemoSequence, curriculum.musicNotes, activeTargetKey]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      idleRef.current += 0.5;
      setIdleSeconds(idleRef.current);
    }, 500);
    return () => window.clearInterval(timer);
  }, []);

  const showHint = shouldShowHint(idleSeconds, profile.ageTrack);

  const handleNoteInput = useCallback(
    (rawKey: string) => {
      if (playingDemo) return;
      const upper = rawKey.toLocaleUpperCase('pt-BR');
      const note = notes.find((n) => n.key === upper);
      if (!note) return;

      idleRef.current = 0;
      setIdleSeconds(0);
      audioManager.playMusicalNote(note.freq);
      setPressedFlashKey(upper);
      window.setTimeout(() => setPressedFlashKey(null), 260);

      if (upper === activeTargetKey) {
        onAttempt('music_rhythm_keys', true);
        setStreak((s) => s + 1);
        setTicoTone('success');
        setPopBurst(`🎵 ${note.noteName}!`);
        window.setTimeout(() => setPopBurst(null), 550);

        if (mode === 'melody') {
          const nextIdx = melodyIdx + 1;
          if (nextIdx >= melodyTargetList.length) {
            audioManager.playCelebration();
            onComplete({
              skillId: 'music_rhythm_keys',
              minigameId: 'music_melody',
              stars: 2,
              coins: 10,
              stickerId: 'sticker_music',
              title: 'Show da Vila!',
              summary: 'Você tocou toda a melodia no xilofone mágico!',
            });
          } else {
            setMelodyIdx(nextIdx);
            setFeedback(`Lindo som de ${note.noteName}! Próxima nota!`);
          }
        } else {
          const nextIdx = rhythmPlayIdx + 1;
          if (nextIdx >= currentRhythmSeq.length) {
            audioManager.playSuccess();
            if (rhythmRound + 1 >= 3) {
              audioManager.playCelebration();
              onComplete({
                skillId: 'music_rhythm_keys',
                minigameId: 'music_rhythm',
                stars: 3,
                coins: 12,
                stickerId: 'sticker_music',
                title: 'Maestro do Ritmo!',
                summary: 'Você repetiu todos os ritmos do Tico!',
              });
            } else {
              setRhythmRound((r) => r + 1);
              setRhythmPlayIdx(0);
            }
          } else {
            setRhythmPlayIdx(nextIdx);
            setFeedback(`Nota ${note.noteName} certa!`);
          }
        }
      } else {
        setStreak(0);
        setTicoTone('hint');
        onAttempt('music_rhythm_keys', false);
        setFeedback(`Bom som! Agora procure a barra ${activeNoteDef?.noteName} (${activeTargetKey})!`);
      }
    },
    [
      activeNoteDef?.noteName,
      activeTargetKey,
      currentRhythmSeq.length,
      melodyIdx,
      melodyTargetList.length,
      mode,
      notes,
      onAttempt,
      onComplete,
      playingDemo,
      rhythmPlayIdx,
      rhythmRound,
    ]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey) return;
      handleNoteInput(e.key);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleNoteInput]);

  const progressCurrent = mode === 'melody' ? melodyIdx : rhythmRound;
  const progressTotal = mode === 'melody' ? melodyTargetList.length : 3;

  return (
    <MinigameShell
      theme="rose"
      ariaLabel="Ilha dos Sons"
      emoji="🎵"
      title="Ilha dos Sons"
      levelBadge={`Nível ${skill.level}`}
      inputMode="keyboard"
      physicalKeyHint={activeTargetKey}
      showKeyboardHint={showHint}
      progressCurrent={progressCurrent}
      progressTotal={progressTotal}
      progressLabel={
        mode === 'melody'
          ? `${melodyIdx + 1} / ${melodyTargetList.length}`
          : `Ritmo ${rhythmRound + 1} / 3`
      }
      streak={streak}
      ticoMessage={feedback}
      ticoTone={ticoTone}
      popBurst={popBurst}
      tabs={[
        { id: 'melody', label: '1. Xilofone Colorido', emoji: '🎹' },
        { id: 'rhythm', label: '2. Siga o Ritmo', emoji: '🥁' },
      ]}
      activeTab={mode}
      onSelectTab={(nextId) => {
        audioManager.playClick();
        const nextMode = nextId as MusicMode;
        setMode(nextMode);
        setMelodyIdx(0);
        setRhythmRound(0);
        setRhythmPlayIdx(0);
        setStreak(0);
      }}
      tabListLabel="Atividades dos Sons"
      extraControls={
        mode === 'rhythm' ? (
          <button
            type="button"
            disabled={playingDemo}
            onClick={() => playDemoSequence(currentRhythmSeq)}
            className="toy-btn rounded-xl bg-rose-100 hover:bg-rose-200 border-2 border-rose-300 text-rose-950 px-3 py-2 font-display font-extrabold text-sm cursor-pointer disabled:opacity-60"
          >
            🔊 Ouvir Ritmo
          </button>
        ) : undefined
      }
      onClose={onClose}
    >
      {/* Xylophone Rainbow Stage */}
      <div className="rounded-2xl bg-gradient-to-b from-rose-50 to-amber-50 border-2 border-rose-200 p-5 flex flex-col items-center gap-4">
        <div className="flex flex-wrap justify-center gap-2">
          {(mode === 'melody' ? melodyTargetList : currentRhythmSeq).map((k, idx) => {
            const curIdx = mode === 'melody' ? melodyIdx : rhythmPlayIdx;
            const done = idx < curIdx;
            const current = !playingDemo && idx === curIdx;
            const note = curriculum.musicNotes.find((n) => n.key === k);
            return (
              <div
                key={idx}
                className={`px-3 py-1.5 rounded-xl border-2 font-display font-black text-sm transition-transform ${
                  done
                    ? 'bg-emerald-500 border-emerald-700 text-white'
                    : current
                    ? 'bg-amber-300 border-amber-700 text-slate-950 scale-110'
                    : 'bg-white border-slate-300 text-slate-500'
                }`}
              >
                {note ? `${note.noteName} (${k})` : k}
              </div>
            );
          })}
        </div>

        <div className="flex items-end justify-center gap-2.5 w-full max-w-2xl pt-4 pb-2">
          {notes.map((n, idx) => {
            const isTarget = activeTargetKey === n.key;
            const isDemoLit = demoHighlightKey === n.key;
            const isFlashed = pressedFlashKey === n.key;
            const heightPx = 152 - idx * 8;
            return (
              <div
                key={n.key}
                onClick={() => {
                  audioManager.playGentleBoop();
                  setTicoTone('hint');
                  setFeedback(`Aperte a tecla ${n.key} no seu teclado físico! ⌨️`);
                }}
                style={{ backgroundColor: n.color, height: `${heightPx}px` }}
                className={`toy-card relative flex-1 min-w-[54px] max-w-[84px] rounded-2xl border-4 border-white flex flex-col items-center justify-between py-3 text-white font-display font-black transition-transform cursor-default ${
                  isDemoLit || isFlashed
                    ? 'scale-110 ring-4 ring-yellow-300 brightness-110'
                    : isTarget
                    ? showHint
                      ? 'scale-105 ring-4 ring-amber-400'
                      : 'ring-2 ring-white'
                    : 'opacity-90'
                }`}
              >
                <span className="text-lg">{n.noteName}</span>
                <span className="w-9 h-9 rounded-full bg-white text-slate-950 flex items-center justify-center text-lg font-black border border-slate-300">
                  {n.key}
                </span>
                {isTarget && !playingDemo && (
                  <span
                    className="absolute -top-6 left-1/2 -translate-x-1/2 text-lg animate-bounce"
                    aria-hidden="true"
                  >
                    ⬇️
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

    </MinigameShell>
  );
};
