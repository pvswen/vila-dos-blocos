import { useCallback, useEffect, useRef, useState } from 'react';
import { audioManager } from './core/audio';
import {
  applyMissionReward,
  loadSaveProfile,
  persistSaveProfile,
  purchaseOrEquipCosmetic,
  resetSaveProfile,
  updateProfileA11y,
  updateProfileAudio,
  updateProfileQuality,
} from './core/save';
import {
  createInitialSkillProgress,
  getRecommendedIsland,
  getUnlockedIslandMap,
  isIslandUnlocked,
  recordAttempt,
} from './learning/adaptive';
import curriculumRaw from './learning/curriculum.json';
import type {
  AccessibilitySettings,
  AgeTrack,
  AudioSettings,
  CurriculumData,
  IslandId,
  QualityPreset,
  SaveProfile,
  SkillId,
} from './learning/types';
import { InfiniteMinigame } from './minigames/InfiniteMinigame';
import { LettersMinigames } from './minigames/LettersMinigames';
import { LogicMinigames } from './minigames/LogicMinigames';
import { MouseMinigames } from './minigames/MouseMinigames';
import { MusicMinigames } from './minigames/MusicMinigames';
import { NumbersMinigames } from './minigames/NumbersMinigames';
import { StoriesMinigames } from './minigames/StoriesMinigames';
import type { MinigameResult } from './minigames/types';
import { WordsMinigames } from './minigames/WordsMinigames';
import { CustomizationModal } from './ui/CustomizationModal';
import { DesktopOnlyGuard, detectMobileOrSmallDesktop } from './ui/DesktopOnlyGuard';
import { HUD } from './ui/HUD';
import { OfflineIndicator } from './ui/PWAInstallButton';
import { ParentPanel } from './ui/ParentPanel';
import { TicoMascotSprite } from './ui/TicoMascotSprite';
import { TitleScreen } from './ui/TitleScreen';
import { ISLANDS, type PortalTargetId } from './world/worldLayout';
import { mountVilaWorld, type WorldController } from './world/worldScene';

const curriculum = curriculumRaw as CurriculumData;

type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export default function App() {
  const [profile, setProfile] = useState<SaveProfile>(() => loadSaveProfile());
  const [phase, setPhase] = useState<GamePhase>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') return 'playing';
    }
    return 'title';
  });
  const [sceneReady, setSceneReady] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [currentIsland, setCurrentIsland] = useState<IslandId>('hub');
  const [nearPortal, setNearPortal] = useState<PortalTargetId | null>(null);
  const [activeMinigameIsland, setActiveMinigameIsland] = useState<
    Exclude<PortalTargetId, 'hub'> | null
  >(null);
  const [missionResult, setMissionResult] = useState<MinigameResult | null>(null);
  const [showCustomize, setShowCustomize] = useState(false);
  const [showParent, setShowParent] = useState(false);
  const [showBreakReminder, setShowBreakReminder] = useState(false);
  const [limitReached, setLimitReached] = useState(false);
  const [isMobileBlocked, setIsMobileBlocked] = useState<boolean>(() =>
    detectMobileOrSmallDesktop()
  );
  const [autoDowngraded, setAutoDowngraded] = useState(false);
  const [ticoTip, setTicoTip] = useState(
    'Olá! Use as setas, WASD ou clique no chão para passear pela Vila!'
  );

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<WorldController | null>(null);
  const profileRef = useRef(profile);
  profileRef.current = profile;
  const breakShownRef = useRef(false);

  const recommendedIsland = getRecommendedIsland(profile.skills, profile.ageTrack);

  // Persist profile changes & apply audio/a11y side effects
  useEffect(() => {
    persistSaveProfile(profile);
    audioManager.updateSettings(profile.audio);
    worldRef.current?.updateAvatar(profile.avatar);
    worldRef.current?.setQuality(profile.quality);
    worldRef.current?.setReducedMotion(profile.a11y.reducedMotion);
    worldRef.current?.setRecommendedIsland(getRecommendedIsland(profile.skills, profile.ageTrack));
    worldRef.current?.setUnlockedIslands(
      getUnlockedIslandMap(profile.skills, profile.ageTrack, profile.unlockAllIslands)
    );

    const root = document.documentElement;
    root.classList.toggle('a11y-high-contrast', profile.a11y.highContrast);
    root.classList.toggle('a11y-large-font', profile.a11y.largeFont);
    root.classList.toggle('a11y-reduced-motion', profile.a11y.reducedMotion);
  }, [profile]);

  // Enforce desktop-only viewport / device guard
  useEffect(() => {
    const checkViewport = () => {
      setIsMobileBlocked(detectMobileOrSmallDesktop());
    };
    window.addEventListener('resize', checkViewport);
    window.addEventListener('orientationchange', checkViewport);
    return () => {
      window.removeEventListener('resize', checkViewport);
      window.removeEventListener('orientationchange', checkViewport);
    };
  }, []);

  // Mirror phase to body dataset for state hygiene
  useEffect(() => {
    document.body.dataset.state = phase;
    if (!worldRef.current) return;
    if (
      isMobileBlocked ||
      activeMinigameIsland ||
      showCustomize ||
      showParent ||
      showBreakReminder ||
      limitReached
    ) {
      worldRef.current.setMode(isMobileBlocked ? 'paused' : 'minigame');
    } else if (phase === 'playing') {
      worldRef.current.setMode('playing');
    } else if (phase === 'paused') {
      worldRef.current.setMode('paused');
    } else {
      worldRef.current.setMode('title');
    }
  }, [
    isMobileBlocked,
    phase,
    activeMinigameIsland,
    showCustomize,
    showParent,
    showBreakReminder,
    limitReached,
  ]);

  const handleActivatePortal = useCallback((targetId: PortalTargetId) => {
    if (targetId === 'hub') return;
    if (targetId === 'infinite') {
      setActiveMinigameIsland('infinite');
      return;
    }
    const p = profileRef.current;
    if (!isIslandUnlocked(targetId, p.skills, p.ageTrack, p.unlockAllIslands)) {
      const msg = 'Complete uma missão na ilha anterior para abrir esta ilha!';
      setTicoTip(msg);
      audioManager.playGentleBoop();
      audioManager.speak(msg);
      return;
    }
    setActiveMinigameIsland(targetId);
  }, []);

  // Mount Three.js world once
  useEffect(() => {
    if (!canvasMountRef.current) return;
    const controller = mountVilaWorld(
      canvasMountRef.current,
      profileRef.current.avatar,
      profileRef.current.quality,
      {
        onIslandChange: (islId) => {
          setCurrentIsland(islId);
          const isl = ISLANDS.find((i) => i.id === islId);
          if (isl) {
            const msg =
              islId === 'hub'
                ? 'Você está na Vila Central! Escolha uma ponte para visitar as ilhas.'
                : `Bem-vindo à ${isl.name}! Entre no portal brilhante ou clique em Jogar Missão!`;
            setTicoTip(msg);
          }
        },
        onNearPortal: (pId) => {
          setNearPortal(pId);
          if (pId && pId !== 'hub') {
            worldRef.current?.triggerTicoGesture('encourage', 1.8);
          }
        },
        onActivatePortal: (pId) => handleActivatePortal(pId),
        onFpsUpdate: (_fps, _drawCalls, downgraded) => {
          setAutoDowngraded((prev) => (prev === downgraded ? prev : downgraded));
        },
        onContextLost: (lost) => setContextLost(lost),
      },
      getUnlockedIslandMap(
        profileRef.current.skills,
        profileRef.current.ageTrack,
        profileRef.current.unlockAllIslands
      )
    );
    worldRef.current = controller;
    controller.setRecommendedIsland(
      getRecommendedIsland(profileRef.current.skills, profileRef.current.ageTrack)
    );
    if (phase === 'playing') {
      controller.setMode('playing');
    } else {
      controller.setMode('title');
    }
    setSceneReady(true);

    return () => {
      controller.dispose();
      worldRef.current = null;
    };
    // Mount once cleanly
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Session timer: ~15 min friendly break reminder + optional daily limit
  useEffect(() => {
    if (phase !== 'playing') return;
    let sessionSec = 0;
    const interval = window.setInterval(() => {
      sessionSec += 5;
      if (sessionSec >= 15 * 60 && !breakShownRef.current) {
        breakShownRef.current = true;
        setShowBreakReminder(true);
        audioManager.speak('Ei amigo! Já faz 15 minutinhos. Que tal esticar as perninhas e beber água?');
      }
      setProfile((prev) => {
        const nextTotal = prev.totalPlaySecondsToday + 5;
        if (prev.dailyLimitMinutes > 0 && nextTotal >= prev.dailyLimitMinutes * 60) {
          setLimitReached(true);
        }
        return { ...prev, totalPlaySecondsToday: nextTotal };
      });
    }, 5000);
    return () => window.clearInterval(interval);
  }, [phase]);

  // Escape / P pause toggle
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (activeMinigameIsland) {
          setActiveMinigameIsland(null);
        } else if (showCustomize) {
          setShowCustomize(false);
        } else if (showParent) {
          setShowParent(false);
        } else if (phase === 'playing') {
          setPhase('paused');
        } else if (phase === 'paused') {
          setPhase('playing');
        }
      } else if (
        (e.key === 'p' || e.key === 'P') &&
        !activeMinigameIsland &&
        !showParent &&
        !showCustomize
      ) {
        if (phase === 'playing') setPhase('paused');
        else if (phase === 'paused') setPhase('playing');
      } else if ((e.key === 'm' || e.key === 'M') && !activeMinigameIsland && !showParent) {
        setProfile((prev) => updateProfileAudio(prev, { muted: !prev.audio.muted }));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeMinigameIsland, phase, showCustomize, showParent]);

  const handleStartGame = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    audioManager.playSuccess();
    audioManager.speak(
      `Olá ${profileRef.current.playerName || 'Explorador'}! Bem-vindo à Vila dos Blocos! Vamos visitar a Ilha do Mouse!`
    );
    setPhase('playing');
  }, []);

  const handleAttempt = useCallback((skillId: SkillId, correct: boolean) => {
    setProfile((prev) => {
      const res = recordAttempt(prev.skills[skillId], correct);
      if (correct && res.next.streak > 0 && res.next.streak % 3 === 0) {
        worldRef.current?.triggerTicoGesture('cheer', 2.2);
      }
      return {
        ...prev,
        skills: {
          ...prev.skills,
          [skillId]: res.next,
        },
      };
    });
  }, []);

  const handleMinigameComplete = useCallback((result: MinigameResult) => {
    setProfile((prev) =>
      applyMissionReward(prev, {
        skillId: result.skillId,
        minigameId: result.minigameId,
        stars: result.stars,
        coins: result.coins,
        stickerId: result.stickerId,
      })
    );
    setActiveMinigameIsland(null);
    setMissionResult(result);
    setPhase('gameover');
    worldRef.current?.triggerTicoGesture('celebrate', 3.5);
    audioManager.speak(`${result.title} ${result.summary}`);
  }, []);

  const handleSelectIsland = (id: IslandId) => {
    worldRef.current?.teleportToIsland(id);
    if (id !== 'hub') {
      const isl = ISLANDS.find((i) => i.id === id);
      if (isl) audioManager.speak(`Chegamos na ${isl.name}!`);
    }
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-sky-100">
      {/* Isolated WebGL Canvas Container */}
      <div
        ref={canvasMountRef}
        data-testid="vila-canvas-container"
        className="absolute inset-0 w-full h-full"
      />

      {/* Fun Fast Loading Splash */}
      {!sceneReady && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-sky-200 gap-4">
          <div className="w-20 h-20 rounded-2xl bg-amber-400 border-4 border-amber-700 flex items-center justify-center text-4xl shadow-lg">
            🧱
          </div>
          <h1 className="font-display text-3xl font-black text-sky-950">
            Montando a Vila dos Blocos...
          </h1>
        </div>
      )}

      {/* WebGL Context Lost Fallback */}
      {contextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-sky-900/90 text-white p-6 text-center">
          <div className="max-w-md rounded-2xl bg-sky-800 p-6 border-2 border-sky-400">
            <h2 className="font-display text-2xl font-bold mb-2">Recarregando o mundinho 3D...</h2>
            <p className="text-sm">Se a tela não voltar sozinha, recarregue a página.</p>
          </div>
        </div>
      )}

      {/* Title Screen */}
      {phase === 'title' && (
        <TitleScreen
          playerName={profile.playerName}
          ageTrack={profile.ageTrack}
          avatar={profile.avatar}
          onChangeName={(playerName) => setProfile((p) => ({ ...p, playerName }))}
          onChangeAgeTrack={(ageTrack: AgeTrack) =>
            setProfile((p) => ({
              ...p,
              ageTrack,
              skills: createInitialSkillProgress(ageTrack),
            }))
          }
          onChangeAvatar={(patch) =>
            setProfile((p) => ({
              ...p,
              avatar: { ...p.avatar, ...patch },
            }))
          }
          onStart={handleStartGame}
        />
      )}

      {/* Active Gameplay HUD */}
      {phase === 'playing' && !activeMinigameIsland && (
        <HUD
          profile={profile}
          currentIsland={currentIsland}
          recommendedIsland={recommendedIsland}
          nearPortal={nearPortal}
          autoDowngraded={autoDowngraded}
          ticoTip={ticoTip}
          onSelectIsland={handleSelectIsland}
          onOpenMission={handleActivatePortal}
          onToggleMute={() =>
            setProfile((p) => updateProfileAudio(p, { muted: !p.audio.muted }))
          }
          onCycleQuality={(q: QualityPreset) =>
            setProfile((p) => updateProfileQuality(p, q))
          }
          onOpenCustomize={() => setShowCustomize(true)}
          onOpenParent={() => setShowParent(true)}
          onPause={() => setPhase('paused')}
        />
      )}

      {/* Minigame Overlays */}
      {activeMinigameIsland === 'mouse' && (
        <MouseMinigames
          profile={profile}
          curriculum={curriculum}
          onAttempt={handleAttempt}
          onComplete={handleMinigameComplete}
          onClose={() => setActiveMinigameIsland(null)}
        />
      )}
      {activeMinigameIsland === 'numbers' && (
        <NumbersMinigames
          profile={profile}
          curriculum={curriculum}
          onAttempt={handleAttempt}
          onComplete={handleMinigameComplete}
          onClose={() => setActiveMinigameIsland(null)}
        />
      )}
      {activeMinigameIsland === 'letters' && (
        <LettersMinigames
          profile={profile}
          curriculum={curriculum}
          onAttempt={handleAttempt}
          onComplete={handleMinigameComplete}
          onClose={() => setActiveMinigameIsland(null)}
        />
      )}
      {activeMinigameIsland === 'words' && (
        <WordsMinigames
          profile={profile}
          curriculum={curriculum}
          onAttempt={handleAttempt}
          onComplete={handleMinigameComplete}
          onClose={() => setActiveMinigameIsland(null)}
        />
      )}
      {activeMinigameIsland === 'stories' && (
        <StoriesMinigames
          profile={profile}
          curriculum={curriculum}
          onAttempt={handleAttempt}
          onComplete={handleMinigameComplete}
          onClose={() => setActiveMinigameIsland(null)}
        />
      )}
      {activeMinigameIsland === 'logic' && (
        <LogicMinigames
          profile={profile}
          curriculum={curriculum}
          onAttempt={handleAttempt}
          onComplete={handleMinigameComplete}
          onClose={() => setActiveMinigameIsland(null)}
        />
      )}
      {activeMinigameIsland === 'music' && (
        <MusicMinigames
          profile={profile}
          curriculum={curriculum}
          onAttempt={handleAttempt}
          onComplete={handleMinigameComplete}
          onClose={() => setActiveMinigameIsland(null)}
        />
      )}
      {activeMinigameIsland === 'infinite' && (
        <InfiniteMinigame
          profile={profile}
          curriculum={curriculum}
          onAttempt={handleAttempt}
          onComplete={handleMinigameComplete}
          onClose={() => setActiveMinigameIsland(null)}
        />
      )}

      {/* Mission Victory Celebration Modal */}
      {phase === 'gameover' && missionResult && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/65 p-4"
          role="dialog"
          aria-label="Missão Concluída"
        >
          <div className="hud-surface toy-card w-full max-w-md rounded-3xl border-4 border-amber-400 p-6 text-center flex flex-col items-center gap-4">
            <TicoMascotSprite mood="celebrate" size="lg" />
            <h2 className="font-display text-3xl font-black text-sky-950">
              {missionResult.title}
            </h2>
            <p className="text-base font-semibold text-slate-700">{missionResult.summary}</p>
            <div className="flex justify-center gap-4 font-display text-xl font-black tabular-nums">
              <span className="rounded-xl bg-amber-100 border-2 border-amber-300 text-amber-950 px-4 py-2">
                ⭐ +{missionResult.stars}
              </span>
              <span className="rounded-xl bg-yellow-100 border-2 border-yellow-300 text-yellow-950 px-4 py-2">
                🪙 +{missionResult.coins}
              </span>
            </div>
            <button
              type="button"
              data-start="true"
              onClick={() => {
                setMissionResult(null);
                setPhase('playing');
                worldRef.current?.triggerTicoGesture('celebrate', 2.6);
              }}
              className="hud-btn-primary toy-btn w-full rounded-2xl bg-emerald-500 hover:bg-emerald-600 border-b-4 border-emerald-700 py-3 font-display text-xl font-black text-white cursor-pointer"
            >
              Continuar Explorando!
            </button>
          </div>
        </div>
      )}

      {/* Pause Modal */}
      {phase === 'paused' && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/65 p-4"
          role="dialog"
          aria-label="Jogo Pausado"
        >
          <div className="hud-surface toy-card w-full max-w-sm rounded-3xl border-4 border-sky-400 p-6 text-center flex flex-col gap-3">
            <h2 className="font-display text-3xl font-black text-sky-950">Jogo Pausado</h2>
            <p className="text-sm font-bold text-slate-600 tabular-nums">
              ⭐ {profile.stars} estrelas · 🪙 {profile.coins} moedas
            </p>
            <button
              type="button"
              onClick={() => setPhase('playing')}
              className="hud-btn-primary toy-btn rounded-2xl bg-emerald-500 hover:bg-emerald-600 border-b-4 border-emerald-700 py-3 font-display text-lg font-black text-white cursor-pointer"
            >
              Continuar
            </button>
            <button
              type="button"
              onClick={() => {
                setShowParent(true);
              }}
              className="toy-btn rounded-2xl bg-sky-100 hover:bg-sky-200 border-2 border-sky-300 py-2.5 font-bold text-sky-950 text-sm cursor-pointer"
            >
              Painel do Responsável
            </button>
            <button
              type="button"
              onClick={() => setPhase('title')}
              className="toy-btn rounded-2xl bg-slate-100 hover:bg-slate-200 border-2 border-slate-300 py-2.5 font-bold text-slate-800 text-sm cursor-pointer"
            >
              Tela Inicial
            </button>
          </div>
        </div>
      )}

      {/* Friendly 15-minute Break Reminder */}
      {showBreakReminder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4"
          role="dialog"
          aria-label="Lembrete de pausa"
        >
          <div className="hud-surface toy-card w-full max-w-md rounded-3xl border-4 border-emerald-400 p-6 text-center flex flex-col gap-4">
            <div className="text-5xl" aria-hidden="true">💧</div>
            <h2 className="font-display text-2xl font-black text-emerald-950">
              Hora de uma pausinha!
            </h2>
            <p className="text-base text-slate-700 font-medium">
              Você já brincou bastante! Que tal beber água, piscar os olhinhos e esticar os braços?
            </p>
            <button
              type="button"
              onClick={() => setShowBreakReminder(false)}
              className="toy-btn rounded-2xl bg-emerald-500 hover:bg-emerald-600 border-b-4 border-emerald-700 text-white font-display font-black py-3 text-lg cursor-pointer"
            >
              Já estiquei! Continuar
            </button>
          </div>
        </div>
      )}

      {/* Daily Time Limit Reached */}
      {limitReached && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4"
          role="dialog"
          aria-label="Tempo de jogo concluído"
        >
          <div className="hud-surface toy-card w-full max-w-md rounded-3xl border-4 border-purple-400 p-6 text-center flex flex-col gap-4">
            <div className="text-5xl" aria-hidden="true">🌙</div>
            <h2 className="font-display text-2xl font-black text-purple-950">
              Missão do dia concluída!
            </h2>
            <p className="text-base text-slate-700 font-medium">
              O tempo combinado para hoje terminou. Seu progresso já está salvo!
            </p>
            <button
              type="button"
              onClick={() => setShowParent(true)}
              className="toy-btn rounded-2xl bg-slate-100 hover:bg-slate-200 border-2 border-slate-300 text-slate-900 font-bold py-2.5 text-sm cursor-pointer"
            >
              Abrir Painel do Responsável
            </button>
          </div>
        </div>
      )}

      {/* Avatar & House Customization Modal */}
      {showCustomize && (
        <CustomizationModal
          profile={profile}
          curriculum={curriculum}
          onSelectCosmetic={(item) => {
            const res = purchaseOrEquipCosmetic(profile, item);
            if (res.success) {
              audioManager.playSuccess();
              setProfile(res.profile);
            } else {
              audioManager.playGentleBoop();
            }
          }}
          onClose={() => setShowCustomize(false)}
        />
      )}

      {/* Parent Panel with Adult Math Gate */}
      {showParent && (
        <ParentPanel
          profile={profile}
          onUpdateAgeTrack={(ageTrack) =>
            setProfile((p) => ({
              ...p,
              ageTrack,
              skills: createInitialSkillProgress(ageTrack),
            }))
          }
          onUpdateAudio={(patch: Partial<AudioSettings>) =>
            setProfile((p) => updateProfileAudio(p, patch))
          }
          onUpdateA11y={(patch: Partial<AccessibilitySettings>) =>
            setProfile((p) => updateProfileA11y(p, patch))
          }
          onUpdateQuality={(q: QualityPreset) =>
            setProfile((p) => updateProfileQuality(p, q))
          }
          onToggleUnlockAll={(unlockAllIslands) =>
            setProfile((p) => ({ ...p, unlockAllIslands }))
          }
          onSetDailyLimit={(dailyLimitMinutes) => {
            setLimitReached(false);
            setProfile((p) => ({ ...p, dailyLimitMinutes }));
          }}
          onResetProgress={() => {
            const fresh = resetSaveProfile();
            setProfile(fresh);
            setLimitReached(false);
            setShowParent(false);
            setPhase('title');
          }}
          onClose={() => setShowParent(false)}
        />
      )}

      {isMobileBlocked && <DesktopOnlyGuard />}

      <OfflineIndicator />
    </div>
  );
}
