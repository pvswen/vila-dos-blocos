import React, { useEffect, useRef, useState } from 'react';
import { audioManager } from '../core/audio';
import { shouldShowHint } from '../learning/adaptive';
import { MinigameShell } from './MinigameShell';
import type { MinigameProps } from './types';

type MouseMode = 'balloons' | 'builder' | 'chests';

interface BalloonTarget {
  id: number;
  x: number; // %
  y: number; // %
  color: string;
  label: string;
  popped: boolean;
}

const BALLOON_COLORS = ['#ef4444', '#38bdf8', '#facc15', '#22c55e', '#ec4899', '#8b5cf6'];

export const MouseMinigames: React.FC<MinigameProps> = ({
  profile,
  onAttempt,
  onComplete,
  onClose,
}) => {
  const [mode, setMode] = useState<MouseMode>('balloons');
  const [message, setMessage] = useState('Passe o mouse nas estrelas e estoure os balões!');
  const [ticoTone, setTicoTone] = useState<'normal' | 'success' | 'hint'>('normal');
  const [idleSeconds, setIdleSeconds] = useState(0);
  const [streak, setStreak] = useState(0);

  // Minigame 1: Trail + Balloons
  const [trailDone, setTrailDone] = useState(false);
  const [trailStep, setTrailStep] = useState(0);
  const [balloons, setBalloons] = useState<BalloonTarget[]>(() => createBalloons(7));

  // Minigame 2: Drag & Drop House Builder
  const [placedParts, setPlacedParts] = useState<Record<string, boolean>>({
    base: false,
    walls: false,
    roof: false,
    door: false,
  });
  const [draggingPart, setDraggingPart] = useState<string | null>(null);

  // Minigame 3: Double Click Chests + Scroll Tree + Optional Right Click
  const [chestOpened, setChestOpened] = useState<Record<number, boolean>>({ 0: false, 1: false });
  const [treeHeight, setTreeHeight] = useState(0); // 0..100
  const [rightClickBonus, setRightClickBonus] = useState(false);
  const [popBurst, setPopBurst] = useState<string | null>(null);

  const idleRef = useRef(0);

  function createBalloons(count: number): BalloonTarget[] {
    const slots: Array<[number, number]> = [
      [16, 46],
      [38, 36],
      [62, 44],
      [84, 38],
      [25, 74],
      [51, 72],
      [75, 74],
    ];
    return Array.from({ length: count }, (_, i) => ({
      id: i,
      x: slots[i % slots.length][0],
      y: slots[i % slots.length][1],
      color: BALLOON_COLORS[i % BALLOON_COLORS.length],
      label: String(i + 1),
      popped: false,
    }));
  }

  useEffect(() => {
    audioManager.speak(message);
  }, [message]);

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
        setMessage('Neste jogo use apenas o mouse! 🖱️');
      }
    };
    window.addEventListener('keydown', blockKeyboard, true);
    return () => window.removeEventListener('keydown', blockKeyboard, true);
  }, []);

  const resetIdle = () => {
    idleRef.current = 0;
    setIdleSeconds(0);
  };

  const showHint = shouldShowHint(idleSeconds, profile.ageTrack);

  const handleSelectMode = (nextId: string) => {
    const nextMode = nextId as MouseMode;
    resetIdle();
    audioManager.playClick();
    setMode(nextMode);
    setTicoTone('normal');
    if (nextMode === 'balloons') {
      setMessage('Siga as estrelinhas com o mouse e estoure os balões!');
    } else if (nextMode === 'builder') {
      setMessage('Arraste ou clique nos blocos para construir a casinha!');
    } else {
      setMessage('Dê duplo clique nos baús e role a rodinha do mouse para subir na árvore!');
    }
  };

  const handleTrailHover = (idx: number) => {
    if (trailDone) return;
    if (idx === trailStep) {
      resetIdle();
      audioManager.playPop();
      setStreak((s) => s + 1);
      if (idx >= 3) {
        setTrailDone(true);
        onAttempt('mouse_move_click', true);
        setTicoTone('success');
        setMessage('Trilha completa! Agora clique nos balões!');
      } else {
        setTrailStep(idx + 1);
      }
    }
  };

  const handlePopBalloon = (id: number) => {
    resetIdle();
    const target = balloons.find((b) => b.id === id);
    if (!target || target.popped) return;
    const next = balloons.map((b) => (b.id === id ? { ...b, popped: true } : b));
    setBalloons(next);
    setStreak((s) => s + 1);
    setTicoTone('success');
    setPopBurst('+1 ⭐');
    window.setTimeout(() => setPopBurst(null), 650);
    audioManager.playPop();
    onAttempt('mouse_move_click', true);
    if (next.every((b) => b.popped)) {
      audioManager.playCelebration();
      onComplete({
        skillId: 'mouse_move_click',
        minigameId: 'mouse_balloons',
        stars: 2,
        coins: 8,
        stickerId: 'sticker_balloon',
        title: 'Festa dos Balões!',
        summary: 'Você moveu o mouse e estourou todos os balões!',
      });
    }
  };

  const handlePlacePart = (partId: string) => {
    resetIdle();
    if (placedParts[partId]) return;
    const next = { ...placedParts, [partId]: true };
    setPlacedParts(next);
    setDraggingPart(null);
    setStreak((s) => s + 1);
    setTicoTone('success');
    setPopBurst('+1 🧱');
    window.setTimeout(() => setPopBurst(null), 650);
    audioManager.playSuccess();
    onAttempt('mouse_drag_dbl_scroll', true);

    if (Object.values(next).every(Boolean)) {
      audioManager.playCelebration();
      onComplete({
        skillId: 'mouse_drag_dbl_scroll',
        minigameId: 'mouse_builder',
        stars: 2,
        coins: 10,
        stickerId: 'sticker_chest',
        title: 'Casinha Pronta!',
        summary: 'Você arrastou e encaixou todos os blocos da casa!',
      });
    }
  };

  const handleChestDoubleClick = (idx: number) => {
    resetIdle();
    if (chestOpened[idx]) return;
    const next = { ...chestOpened, [idx]: true };
    setChestOpened(next);
    setStreak((s) => s + 1);
    setTicoTone('success');
    setPopBurst('💎 Aberto!');
    window.setTimeout(() => setPopBurst(null), 650);
    audioManager.playSuccess();
    onAttempt('mouse_drag_dbl_scroll', true);
    checkChestsAndTreeDone(next, treeHeight);
  };

  const handleTreeWheel = (deltaY: number) => {
    resetIdle();
    const step = deltaY < 0 ? 25 : 15;
    const next = Math.min(100, treeHeight + step);
    if (next > treeHeight) {
      setTreeHeight(next);
      setTicoTone('success');
      audioManager.playPop();
      onAttempt('mouse_drag_dbl_scroll', true);
      checkChestsAndTreeDone(chestOpened, next);
    }
  };

  const checkChestsAndTreeDone = (chests: Record<number, boolean>, height: number) => {
    if (chests[0] && chests[1] && height >= 100) {
      audioManager.playCelebration();
      onComplete({
        skillId: 'mouse_drag_dbl_scroll',
        minigameId: 'mouse_chests_tree',
        stars: 3,
        coins: 12,
        stickerId: 'sticker_chest',
        title: 'Tesouro na Árvore!',
        summary: 'Você abriu os baús com duplo clique e subiu até o topo!',
      });
    }
  };

  const blockOptions = [
    { id: 'base', label: 'Base de Pedra', color: 'bg-slate-200 border-slate-500 text-slate-950', emoji: '🧱' },
    { id: 'walls', label: 'Paredes', color: 'bg-amber-200 border-amber-500 text-amber-950', emoji: '🟨' },
    { id: 'roof', label: 'Telhado', color: 'bg-orange-500 border-orange-700 text-white', emoji: '🔺' },
    { id: 'door', label: 'Porta', color: 'bg-amber-800 border-amber-950 text-white', emoji: '🚪' },
  ];

  const poppedCount = balloons.filter((b) => b.popped).length;
  const placedCount = Object.values(placedParts).filter(Boolean).length;
  const chestsDoneCount = (chestOpened[0] ? 1 : 0) + (chestOpened[1] ? 1 : 0) + (treeHeight >= 100 ? 1 : 0);

  const progressCurrent =
    mode === 'balloons'
      ? poppedCount + (trailDone ? 1 : 0)
      : mode === 'builder'
      ? placedCount
      : chestsDoneCount;
  const progressTotal = mode === 'balloons' ? balloons.length + 1 : mode === 'builder' ? 4 : 3;

  return (
    <MinigameShell
      theme="sky"
      ariaLabel="Ilha do Mouse"
      emoji="🖱️"
      title="Ilha do Mouse"
      inputMode="mouse"
      progressCurrent={progressCurrent}
      progressTotal={progressTotal}
      streak={streak}
      ticoMessage={message}
      ticoTone={ticoTone}
      popBurst={popBurst}
      tabs={[
        { id: 'balloons', label: '1. Trilha e Balões', emoji: '🎈' },
        { id: 'builder', label: '2. Construir Casa', emoji: '🏠' },
        { id: 'chests', label: '3. Baús e Árvore', emoji: '🧰' },
      ]}
      activeTab={mode}
      onSelectTab={handleSelectMode}
      tabListLabel="Atividades do Mouse"
      onClose={onClose}
    >
      {/* Stage 1: Trail + Balloons */}
      {mode === 'balloons' && (
        <div className="relative h-[360px] rounded-2xl bg-gradient-to-b from-sky-200 via-sky-100 to-emerald-100 border-2 border-sky-300 overflow-hidden p-4">
          {!trailDone && (
            <div className="mb-3 flex flex-wrap items-center justify-center gap-3 bg-white rounded-2xl py-2.5 px-4 border-2 border-sky-300">
              <span className="font-display text-sm font-black text-sky-950">
                Passe o mouse nas estrelas:
              </span>
              {[0, 1, 2, 3].map((idx) => (
                <React.Fragment key={idx}>
                  <button
                    type="button"
                    onMouseEnter={() => handleTrailHover(idx)}
                    onClick={() => handleTrailHover(idx)}
                    aria-label={`Estrela da trilha ${idx + 1}`}
                    className={`toy-btn relative w-11 h-11 rounded-full text-xl font-bold border-2 transition-transform cursor-pointer ${
                      idx < trailStep
                        ? 'bg-emerald-400 border-emerald-700 text-white scale-95'
                        : idx === trailStep
                        ? 'bg-amber-400 border-amber-700 text-slate-950 scale-110 ring-4 ring-amber-200'
                        : 'bg-slate-100 border-slate-300 text-slate-500'
                    }`}
                  >
                    ⭐
                    {idx === trailStep && (
                      <span
                        className="absolute -bottom-5 left-1/2 -translate-x-1/2 text-xs animate-bounce"
                        aria-hidden="true"
                      >
                        👆
                      </span>
                    )}
                  </button>
                  {idx < 3 && (
                    <span className="text-sky-400 font-black" aria-hidden="true">
                      →
                    </span>
                  )}
                </React.Fragment>
              ))}
            </div>
          )}

          {(() => {
            const firstUnpopped = balloons.find((item) => !item.popped)?.id;
            return balloons.map((b) =>
              b.popped ? null : (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => handlePopBalloon(b.id)}
                  aria-label={`Estourar balão ${b.label}`}
                  style={{
                    left: `${b.x}%`,
                    top: `${b.y}%`,
                    backgroundColor: b.color,
                    width: '84px',
                    height: '94px',
                  }}
                  className={`toy-btn absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-white flex flex-col items-center justify-center font-display font-black text-2xl text-white hover:scale-110 transition-transform cursor-pointer ${
                    showHint && b.id === firstUnpopped ? 'ring-4 ring-amber-300 scale-110' : ''
                  }`}
                >
                  <span>{b.label}</span>
                  {profile.a11y.colorblindMode && <span className="text-xs">🎈</span>}
                  {showHint && b.id === firstUnpopped && (
                    <span
                      className="absolute -top-6 left-1/2 -translate-x-1/2 text-base animate-bounce"
                      aria-hidden="true"
                    >
                      👇
                    </span>
                  )}
                </button>
              )
            );
          })()}
        </div>
      )}

      {/* Stage 2: Drag & Drop House Builder */}
      {mode === 'builder' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-center rounded-2xl bg-emerald-50 border-2 border-emerald-200 p-5 min-h-[340px]">
          <div className="flex flex-col gap-3">
            <p className="font-display font-extrabold text-slate-900 text-base">
              1. Arraste cada bloco para o lugar certo (ou clique no bloco e depois no espaço):
            </p>
            <div className="grid grid-cols-2 gap-3">
              {blockOptions.map((item) => {
                const done = placedParts[item.id];
                return (
                  <button
                    key={item.id}
                    type="button"
                    draggable={!done}
                    disabled={done}
                    onDragStart={() => setDraggingPart(item.id)}
                    onClick={() => {
                      if (!done) {
                        setDraggingPart(item.id);
                        audioManager.playClick();
                      }
                    }}
                    className={`toy-btn p-4 rounded-2xl border-2 border-b-4 font-display font-extrabold text-left flex items-center gap-2.5 cursor-pointer ${
                      done
                        ? 'bg-emerald-100 border-emerald-400 text-emerald-900 opacity-65 cursor-default'
                        : draggingPart === item.id
                        ? `${item.color} ring-4 ring-sky-400 scale-105`
                        : `${item.color} hover:scale-105`
                    }`}
                  >
                    <span className="text-2xl">{item.emoji}</span>
                    <span>{done ? 'Encaixado!' : item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Visual Stacked House Blueprint */}
          <div className="flex flex-col items-center justify-center bg-white rounded-2xl p-5 border-2 border-dashed border-sky-300 gap-2">
            {(
              [
                { id: 'roof', label: '🔺 Telhado', width: 'w-60' },
                { id: 'walls', label: '🟨 Paredes', width: 'w-64' },
                { id: 'door', label: '🚪 Porta', width: 'w-56' },
                { id: 'base', label: '🧱 Base', width: 'w-72' },
              ] as const
            ).map((slot) => {
              const filled = placedParts[slot.id];
              return (
                <button
                  key={slot.id}
                  type="button"
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (draggingPart === slot.id || !draggingPart) handlePlacePart(slot.id);
                  }}
                  onClick={() => {
                    if (draggingPart === slot.id) {
                      handlePlacePart(slot.id);
                    }
                  }}
                  className={`toy-btn relative ${slot.width} max-w-full whitespace-nowrap py-2.5 px-4 rounded-xl border-2 font-display font-extrabold transition cursor-pointer ${
                    filled
                      ? 'bg-emerald-500 border-emerald-700 text-white'
                      : draggingPart === slot.id || showHint
                      ? 'bg-amber-100 border-amber-500 text-amber-950 ring-2 ring-amber-300'
                      : 'bg-slate-100 border-slate-300 text-slate-600 hover:bg-sky-50'
                  }`}
                >
                  {filled ? `✅ ${slot.label}` : `Solte aqui: ${slot.label}`}
                  {!filled && draggingPart === slot.id && (
                    <span className="ml-2 inline-block animate-bounce" aria-hidden="true">
                      👈
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Stage 3: Double Click Chests + Mouse Wheel Tree */}
      {mode === 'chests' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 rounded-2xl bg-amber-50 border-2 border-amber-200 p-5 min-h-[340px]">
          <div className="flex flex-col items-center justify-center gap-4 bg-white rounded-2xl p-5 border-2 border-amber-200">
            <p className="font-display font-extrabold text-slate-900 text-center">
              Dê <strong>duplo clique</strong> nos dois baús para abrir!
            </p>
            <div className="flex gap-5">
              {[0, 1].map((idx) => {
                const opened = chestOpened[idx];
                return (
                  <button
                    key={idx}
                    type="button"
                    onDoubleClick={() => handleChestDoubleClick(idx)}
                    aria-label={`Baú ${idx + 1} ${opened ? 'aberto' : 'fechado'}`}
                    className={`toy-btn w-32 h-32 rounded-2xl border-3 border-b-4 flex flex-col items-center justify-center gap-1 font-display font-black cursor-pointer ${
                      opened
                        ? 'bg-emerald-100 border-emerald-500 text-emerald-900'
                        : 'bg-amber-200 border-amber-600 text-amber-950 hover:scale-105'
                    }`}
                  >
                    <span className="text-4xl">{opened ? '💎' : '🧰'}</span>
                    <span className="text-sm">{opened ? 'Aberto!' : '2x Clique'}</span>
                  </button>
                );
              })}
            </div>

            {(profile.ageTrack === '7-9' || profile.ageTrack === '10-12') && (
              <button
                type="button"
                onContextMenu={(e) => {
                  e.preventDefault();
                  setRightClickBonus(true);
                  audioManager.playSuccess();
                }}
                className={`toy-btn mt-2 px-4 py-2 rounded-xl border-2 text-sm font-display font-extrabold cursor-pointer ${
                  rightClickBonus
                    ? 'bg-purple-500 border-purple-700 text-white'
                    : 'bg-purple-100 border-purple-300 text-purple-900'
                }`}
              >
                {rightClickBonus
                  ? '🌟 Bônus Botão Direito Desbloqueado!'
                  : 'Bônus (7–12 anos): Clique com o botão direito aqui!'}
              </button>
            )}
          </div>

          <div
            onWheel={(e) => {
              e.preventDefault();
              handleTreeWheel(e.deltaY);
            }}
            className="flex flex-col items-center justify-between bg-sky-100 rounded-2xl p-5 border-2 border-sky-300"
          >
            <p className="font-display font-extrabold text-sky-950 text-center">
              Role a rodinha do mouse aqui para subir na árvore!
            </p>
            <div className="relative w-24 h-44 bg-emerald-200 rounded-2xl border-3 border-emerald-500 flex flex-col justify-end items-center overflow-hidden">
              <div className="text-2xl mb-1">🌟</div>
              <div
                style={{ height: `${treeHeight}%` }}
                className="w-full bg-emerald-500 transition-all duration-150 flex items-start justify-center pt-1 text-xl"
              >
                🐦
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-display tabular-nums font-black text-sky-950">
                Altura: {treeHeight}%
              </span>
              <button
                type="button"
                onClick={() => handleTreeWheel(-100)}
                className="toy-btn px-3.5 py-1.5 rounded-xl bg-emerald-500 border-2 border-emerald-700 text-white font-display font-black text-sm hover:bg-emerald-600 cursor-pointer"
              >
                ▲ Subir
              </button>
            </div>
          </div>
        </div>
      )}
    </MinigameShell>
  );
};
