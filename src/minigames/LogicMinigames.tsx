import React, { useEffect, useMemo, useRef, useState } from 'react';
import { audioManager } from '../core/audio';
import { shouldShowHint } from '../learning/adaptive';
import type { AgeTrack } from '../learning/types';
import { MinigameShell } from './MinigameShell';
import type { MinigameProps } from './types';

type LogicMode = 'patterns' | 'robot_path';
type Dir = 'up' | 'right' | 'down' | 'left';

interface PatternPuzzle {
  sequence: string[];
  answer: string;
  options: string[];
  hintText: string;
}

interface RobotPuzzle {
  size: number;
  start: [number, number];
  goal: [number, number];
  rocks: Array<[number, number]>;
  idealSteps: number;
}

const DIR_LABELS: Record<Dir, { emoji: string; label: string; dr: number; dc: number }> = {
  up: { emoji: '⬆️', label: 'Cima', dr: -1, dc: 0 },
  right: { emoji: '➡️', label: 'Direita', dr: 0, dc: 1 },
  down: { emoji: '⬇️', label: 'Baixo', dr: 1, dc: 0 },
  left: { emoji: '⬅️', label: 'Esquerda', dr: 0, dc: -1 },
};

function getPatternsForTrack(ageTrack: AgeTrack): PatternPuzzle[] {
  if (ageTrack === '5-6') {
    return [
      {
        sequence: ['🔴', '🔵', '🔴', '🔵'],
        answer: '🔴',
        options: ['🔴', '🔵', '🟡'],
        hintText: 'Alterna vermelho e azul!',
      },
      {
        sequence: ['⭐', '🌙', '⭐', '🌙'],
        answer: '⭐',
        options: ['🌙', '⭐', '☀️'],
        hintText: 'Estrela, lua, estrela, lua...',
      },
      {
        sequence: ['🟩', '🟩', '🟣', '🟩', '🟩'],
        answer: '🟣',
        options: ['🟩', '🟣', '🔵'],
        hintText: 'Dois verdes e depois um roxo!',
      },
      {
        sequence: ['🔺', '🟨', '🔵', '🔺', '🟨'],
        answer: '🔵',
        options: ['🔺', '🟨', '🔵'],
        hintText: 'Repete triângulo, quadrado, círculo!',
      },
      {
        sequence: ['🍎', '🍌', '🍌', '🍎', '🍌'],
        answer: '🍌',
        options: ['🍎', '🍌', '🍇'],
        hintText: 'Uma maçã e duas bananas!',
      },
    ];
  }

  if (ageTrack === '7-9') {
    return [
      {
        sequence: ['🔴', '🟡', '🟢', '🔴', '🟡'],
        answer: '🟢',
        options: ['🔴', '🟡', '🟢', '🔵'],
        hintText: 'Ciclo de 3 cores do semáforo!',
      },
      {
        sequence: ['2', '4', '6', '8'],
        answer: '10',
        options: ['9', '10', '12', '7'],
        hintText: 'Soma 2 a cada passo!',
      },
      {
        sequence: ['🌑', '🌓', '🌕', '🌓', '🌑'],
        answer: '🌓',
        options: ['🌑', '🌓', '🌕', '⭐'],
        hintText: 'A lua vai enchendo e voltando!',
      },
      {
        sequence: ['▲', '▲', '■', '★', '▲', '▲', '■'],
        answer: '★',
        options: ['▲', '■', '★', '●'],
        hintText: 'Dois triângulos, um quadrado e uma estrela!',
      },
      {
        sequence: ['5', '10', '15', '20'],
        answer: '25',
        options: ['22', '24', '25', '30'],
        hintText: 'Contando de 5 em 5!',
      },
    ];
  }

  return [
    {
      sequence: ['2', '4', '8', '16'],
      answer: '32',
      options: ['24', '30', '32', '64'],
      hintText: 'Cada número dobra (× 2)!',
    },
    {
      sequence: ['1', '2', '4', '7', '11'],
      answer: '16',
      options: ['14', '15', '16', '18'],
      hintText: 'Soma +1, depois +2, +3, +4, +5!',
    },
    {
      sequence: ['▲', '■', '●', '★', '▲', '■', '●'],
      answer: '★',
      options: ['▲', '■', '●', '★'],
      hintText: 'Sequência de 4 formas em ciclo!',
    },
    {
      sequence: ['3', '6', '9', '12', '15'],
      answer: '18',
      options: ['16', '18', '20', '21'],
      hintText: 'Tabuada do 3 (+3 por passo)!',
    },
    {
      sequence: ['20', '17', '14', '11'],
      answer: '8',
      options: ['9', '8', '7', '6'],
      hintText: 'Diminui 3 a cada passo (-3)!',
    },
  ];
}

function getRobotPuzzlesForTrack(ageTrack: AgeTrack): RobotPuzzle[] {
  if (ageTrack === '5-6') {
    return [
      { size: 4, start: [3, 0], goal: [3, 3], rocks: [[2, 1], [1, 2]], idealSteps: 3 },
      { size: 4, start: [3, 0], goal: [1, 2], rocks: [[3, 1], [2, 2]], idealSteps: 4 },
      { size: 4, start: [0, 0], goal: [2, 2], rocks: [[0, 2], [1, 1]], idealSteps: 4 },
    ];
  }
  return [
    { size: 4, start: [3, 0], goal: [0, 2], rocks: [[2, 0], [2, 1], [1, 2]], idealSteps: 5 },
    { size: 4, start: [3, 3], goal: [0, 0], rocks: [[3, 1], [2, 2], [1, 0]], idealSteps: 6 },
    { size: 4, start: [2, 0], goal: [0, 3], rocks: [[1, 0], [1, 2], [2, 2]], idealSteps: 5 },
  ];
}

export const LogicMinigames: React.FC<MinigameProps> = ({
  profile,
  curriculum,
  onAttempt,
  onComplete,
  onClose,
}) => {
  const skill = profile.skills.logic_sequences;
  const [mode, setMode] = useState<LogicMode>('patterns');
  const [patternIdx, setPatternIdx] = useState(0);
  const [robotIdx, setRobotIdx] = useState(0);
  const [streak, setStreak] = useState(0);
  const [commands, setCommands] = useState<Dir[]>([]);
  const [runningRobot, setRunningRobot] = useState(false);
  const [robotPos, setRobotPos] = useState<[number, number]>([3, 0]);
  const [feedback, setFeedback] = useState('Descubra qual bloco completa a sequência lógica!');
  const [ticoTone, setTicoTone] = useState<'normal' | 'success' | 'hint'>('normal');
  const [popBurst, setPopBurst] = useState<string | null>(null);
  const [idleSeconds, setIdleSeconds] = useState(0);
  const idleRef = useRef(0);

  const patterns = useMemo(() => getPatternsForTrack(profile.ageTrack), [profile.ageTrack]);
  const robotPuzzles = useMemo(() => getRobotPuzzlesForTrack(profile.ageTrack), [profile.ageTrack]);

  const currentPattern = patterns[patternIdx] || patterns[0];
  const currentRobot = robotPuzzles[robotIdx] || robotPuzzles[0];

  useEffect(() => {
    setRobotPos(currentRobot.start);
    setCommands([]);
    setRunningRobot(false);
  }, [currentRobot]);

  useEffect(() => {
    const prompt =
      mode === 'patterns'
        ? `Qual bloco completa a sequência? ${currentPattern.hintText}`
        : 'Monte os passos com as setas para levar o robô até a estrela!';
    setFeedback(prompt);
    setTicoTone('normal');
    audioManager.speak(prompt, false);
  }, [mode, patternIdx, robotIdx, currentPattern.hintText]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      idleRef.current += 0.5;
      setIdleSeconds(idleRef.current);
    }, 500);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const blockKeyboard = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Tab') return;
      e.preventDefault();
      e.stopPropagation();
      if (!e.repeat) {
        audioManager.playGentleBoop();
        setTicoTone('hint');
        setFeedback('Neste jogo use apenas o mouse para clicar! 🖱️');
      }
    };
    window.addEventListener('keydown', blockKeyboard, true);
    return () => window.removeEventListener('keydown', blockKeyboard, true);
  }, []);

  const showHint = shouldShowHint(idleSeconds, profile.ageTrack);

  const previewPath = useMemo(() => {
    const visited: Array<[number, number]> = [currentRobot.start];
    let [r, c] = currentRobot.start;
    let blocked = false;
    for (const dir of commands) {
      const d = DIR_LABELS[dir];
      const nr = r + d.dr;
      const nc = c + d.dc;
      const hitRock = currentRobot.rocks.some(([rr, rc]) => rr === nr && rc === nc);
      if (nr < 0 || nr >= currentRobot.size || nc < 0 || nc >= currentRobot.size || hitRock) {
        blocked = true;
        break;
      }
      r = nr;
      c = nc;
      visited.push([r, c]);
    }
    return { visited, end: [r, c] as [number, number], blocked };
  }, [commands, currentRobot]);

  const handleSelectPatternOption = (option: string) => {
    idleRef.current = 0;
    setIdleSeconds(0);

    if (option === currentPattern.answer) {
      audioManager.playSuccess();
      onAttempt('logic_sequences', true);
      setStreak((s) => s + 1);
      setTicoTone('success');
      setPopBurst('+1 🧩');
      window.setTimeout(() => setPopBurst(null), 650);

      if (patternIdx + 1 >= patterns.length) {
        audioManager.playCelebration();
        onComplete({
          skillId: 'logic_sequences',
          minigameId: 'logic_patterns',
          stars: 3,
          coins: 12,
          stickerId: 'sticker_logic',
          title: 'Mestre dos Padrões!',
          summary: `Você resolveu todas as ${patterns.length} sequências lógicas!`,
        });
      } else {
        const praise = curriculum.encouragements[patternIdx % curriculum.encouragements.length];
        setFeedback(`${praise} Era ${currentPattern.answer}!`);
        setPatternIdx((p) => p + 1);
      }
    } else {
      setStreak(0);
      setTicoTone('hint');
      audioManager.playGentleBoop();
      onAttempt('logic_sequences', false);
      setFeedback(`Quase! Dica: ${currentPattern.hintText}`);
    }
  };

  const handleAddCommand = (dir: Dir) => {
    if (runningRobot || commands.length >= 10) return;
    idleRef.current = 0;
    setIdleSeconds(0);
    audioManager.playClick();
    setCommands((prev) => [...prev, dir]);
  };

  const handleRunRobot = () => {
    if (runningRobot || commands.length === 0) return;
    idleRef.current = 0;
    setIdleSeconds(0);
    setRunningRobot(true);
    setRobotPos(currentRobot.start);

    const steps = previewPath.visited;
    steps.forEach((pos, idx) => {
      window.setTimeout(() => {
        setRobotPos(pos);
        if (idx > 0) audioManager.playPop();
      }, idx * 240);
    });

    window.setTimeout(() => {
      const [endR, endC] = previewPath.end;
      const reachedGoal =
        !previewPath.blocked &&
        endR === currentRobot.goal[0] &&
        endC === currentRobot.goal[1];

      if (reachedGoal) {
        audioManager.playSuccess();
        onAttempt('logic_sequences', true);
        setStreak((s) => s + 1);
        setTicoTone('success');
        setPopBurst('+1 🤖');
        window.setTimeout(() => setPopBurst(null), 700);

        if (robotIdx + 1 >= robotPuzzles.length) {
          audioManager.playCelebration();
          onComplete({
            skillId: 'logic_sequences',
            minigameId: 'logic_robot_path',
            stars: 3,
            coins: 14,
            stickerId: 'sticker_logic',
            title: 'Engenheiro de Lógica!',
            summary: 'Você programou o robô até todas as estrelas!',
          });
        } else {
          setFeedback('Boa! O robô chegou na estrela! Próximo desafio!');
          setRobotIdx((r) => r + 1);
        }
      } else {
        setStreak(0);
        setTicoTone('hint');
        audioManager.playGentleBoop();
        onAttempt('logic_sequences', false);
        setRobotPos(currentRobot.start);
        setRunningRobot(false);
        setFeedback(
          previewPath.blocked
            ? 'Ops, o robô bateu na pedra ou na borda! Ajuste as setas.'
            : 'Quase chegou! Adicione mais setas para alcançar a estrela 🌟!'
        );
      }
    }, steps.length * 240 + 180);
  };

  const progressCurrent = mode === 'patterns' ? patternIdx : robotIdx;
  const progressTotal = mode === 'patterns' ? patterns.length : robotPuzzles.length;

  return (
    <MinigameShell
      theme="cyan"
      ariaLabel="Ilha da Lógica"
      emoji="🧩"
      title="Ilha da Lógica"
      levelBadge={`Nível ${skill.level}`}
      inputMode="mouse"
      progressCurrent={progressCurrent}
      progressTotal={progressTotal}
      progressLabel={`${progressCurrent + 1} / ${progressTotal}`}
      streak={streak}
      ticoMessage={feedback}
      ticoTone={ticoTone}
      popBurst={popBurst}
      tabs={[
        { id: 'patterns', label: '1. Completar Padrões', emoji: '🔮' },
        { id: 'robot_path', label: '2. Caminho do Robô', emoji: '🤖' },
      ]}
      activeTab={mode}
      onSelectTab={(nextId) => {
        audioManager.playClick();
        setMode(nextId as LogicMode);
        setStreak(0);
        idleRef.current = 0;
        setIdleSeconds(0);
      }}
      tabListLabel="Atividades de Lógica"
      onClose={onClose}
    >
      {mode === 'patterns' ? (
        <div className="rounded-2xl bg-gradient-to-b from-cyan-50 to-indigo-50 border-2 border-cyan-200 p-6 flex flex-col items-center gap-6">
          <div className="flex flex-wrap items-center justify-center gap-3">
            {currentPattern.sequence.map((item, i) => (
              <div
                key={i}
                className="toy-card w-16 h-16 rounded-2xl bg-white border-3 border-cyan-300 flex items-center justify-center font-display text-3xl font-black text-slate-900"
              >
                {item}
              </div>
            ))}
            <div className="relative w-16 h-16 rounded-2xl bg-amber-200 border-3 border-dashed border-amber-600 flex items-center justify-center font-display text-3xl font-black text-amber-950">
              ?
              <span
                className="absolute -top-5 left-1/2 -translate-x-1/2 text-sm animate-bounce"
                aria-hidden="true"
              >
                ⬇️
              </span>
            </div>
          </div>

          <div className="flex flex-col items-center gap-2">
            <span className="font-display text-sm font-black text-cyan-950">
              Clique na peça que completa a sequência:
            </span>
            <div className="flex flex-wrap justify-center gap-4 pt-2">
              {currentPattern.options.map((opt) => {
                const isCorrect = opt === currentPattern.answer;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => handleSelectPatternOption(opt)}
                    aria-label={`Opção ${opt}`}
                    className={`toy-btn relative w-24 h-24 rounded-2xl border-3 border-b-4 font-display text-4xl font-black transition-transform hover:scale-110 cursor-pointer ${
                      isCorrect && showHint
                        ? 'bg-amber-300 border-amber-700 text-slate-950 ring-4 ring-amber-200 scale-105'
                        : 'bg-white border-cyan-400 text-slate-900 hover:bg-cyan-50'
                    }`}
                  >
                    {opt}
                    {isCorrect && showHint && (
                      <span
                        className="absolute -top-6 left-1/2 -translate-x-1/2 text-base animate-bounce"
                        aria-hidden="true"
                      >
                        👇
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 rounded-2xl bg-gradient-to-b from-cyan-50 to-sky-50 border-2 border-cyan-200 p-5 items-center">
          <div className="flex flex-col items-center gap-2">
            <div className="grid grid-cols-4 gap-2 bg-cyan-900/10 p-3 rounded-2xl border-2 border-cyan-300">
              {Array.from({ length: currentRobot.size * currentRobot.size }, (_, idx) => {
                const r = Math.floor(idx / currentRobot.size);
                const c = idx % currentRobot.size;
                const isRobot = robotPos[0] === r && robotPos[1] === c;
                const isGoal = currentRobot.goal[0] === r && currentRobot.goal[1] === c;
                const isRock = currentRobot.rocks.some(([rr, rc]) => rr === r && rc === c);
                const onPreview =
                  !isRobot &&
                  previewPath.visited.some(([vr, vc]) => vr === r && vc === c);

                return (
                  <div
                    key={idx}
                    className={`w-16 h-16 rounded-xl border-2 flex items-center justify-center text-3xl font-bold ${
                      isRobot
                        ? 'bg-cyan-500 border-cyan-800 text-white'
                        : isGoal
                        ? 'bg-amber-300 border-amber-600'
                        : isRock
                        ? 'bg-slate-400 border-slate-600'
                        : onPreview
                        ? 'bg-cyan-100 border-cyan-400'
                        : 'bg-white border-cyan-200'
                    }`}
                  >
                    {isRobot ? '🤖' : isGoal ? '🌟' : isRock ? '🪨' : onPreview ? '🔹' : ''}
                  </div>
                );
              })}
            </div>
            <span className="text-xs font-extrabold text-slate-600">
              Os pontinhos 🔹 mostram onde seus passos chegam!
            </span>
          </div>

          <div className="toy-card flex flex-col gap-3 bg-white rounded-2xl border-2 border-cyan-200 p-4">
            <span className="font-display text-sm font-black text-cyan-950">
              1. Clique nas setas para programar o robô:
            </span>
            <div className="grid grid-cols-2 gap-2">
              {(['up', 'down', 'left', 'right'] as Dir[]).map((dir) => (
                <button
                  key={dir}
                  type="button"
                  disabled={runningRobot}
                  onClick={() => handleAddCommand(dir)}
                  className="toy-btn rounded-xl bg-cyan-50 hover:bg-cyan-100 border-2 border-cyan-300 py-2.5 px-3 font-display font-extrabold text-base text-cyan-950 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span className="text-xl">{DIR_LABELS[dir].emoji}</span>
                  <span>{DIR_LABELS[dir].label}</span>
                </button>
              ))}
            </div>

            <div className="min-h-[54px] rounded-xl bg-slate-50 border-2 border-dashed border-slate-300 p-2 flex flex-wrap gap-1.5 items-center">
              {commands.length === 0 ? (
                <span className="text-xs font-bold text-slate-500">
                  Sua sequência aparecerá aqui...
                </span>
              ) : (
                commands.map((cmd, idx) => (
                  <span
                    key={idx}
                    className="px-2 py-1 rounded-lg bg-cyan-100 border border-cyan-300 text-base font-bold"
                  >
                    {idx + 1}.{DIR_LABELS[cmd].emoji}
                  </span>
                ))
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={runningRobot || commands.length === 0}
                onClick={handleRunRobot}
                className="toy-btn flex-1 rounded-xl bg-emerald-500 hover:bg-emerald-600 disabled:bg-slate-200 disabled:text-slate-500 border-2 border-emerald-700 border-b-4 text-white font-display font-black py-2.5 px-4 text-base cursor-pointer"
              >
                ▶️ Testar Caminho
              </button>
              <button
                type="button"
                disabled={runningRobot || commands.length === 0}
                onClick={() => setCommands((c) => c.slice(0, -1))}
                className="toy-btn rounded-xl bg-amber-100 hover:bg-amber-200 border-2 border-amber-300 text-amber-950 font-display font-extrabold py-2.5 px-3 text-sm cursor-pointer"
              >
                ↩️ Desfazer
              </button>
              <button
                type="button"
                disabled={runningRobot || commands.length === 0}
                onClick={() => {
                  setCommands([]);
                  setRobotPos(currentRobot.start);
                }}
                className="toy-btn rounded-xl bg-rose-100 hover:bg-rose-200 border-2 border-rose-300 text-rose-900 font-display font-extrabold py-2.5 px-3 text-sm cursor-pointer"
              >
                🗑️
              </button>
            </div>
          </div>
        </div>
      )}
    </MinigameShell>
  );
};
