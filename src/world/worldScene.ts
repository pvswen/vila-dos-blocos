import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { audioManager } from '../core/audio';
import { WorldInputManager } from '../core/input';
import { detectSoftwareWebGL, resolveQuality } from '../core/quality';
import type { AvatarConfig, IslandId, QualityPreset } from '../learning/types';
import { createPalette } from './materials';
import {
  createHeroAvatar,
  createInfinitePortalMonument,
  createMascotTico,
  createPortalArch,
  createVillageFountain,
  type TicoGesture,
} from './props';
import {
  BRIDGE_HALF_WIDTH,
  clampToWalkable,
  getIslandAt,
  getSpawnForIsland,
  INFINITE_SPOT,
  ISLANDS,
  isWalkable,
  type PortalTargetId,
  resolvePortalInteraction,
} from './worldLayout';

import {
  createPortalAuraShaderMaterial,
  createPortalVeilShaderMaterial,
  type PortalGlowUniforms,
} from './portalGlowShader';

export interface WorldController {
  setMode: (mode: 'title' | 'playing' | 'paused' | 'minigame') => void;
  setQuality: (preset: QualityPreset) => void;
  setReducedMotion: (reduced: boolean) => void;
  setRecommendedIsland: (islandId: IslandId) => void;
  setUnlockedIslands: (unlocked: Record<IslandId, boolean>) => void;
  updateAvatar: (avatar: AvatarConfig) => void;
  teleportToIsland: (islandId: IslandId) => void;
  triggerTicoGesture: (gesture: TicoGesture, durationSec?: number) => void;
  getDrawCalls: () => number;
  dispose: () => void;
}

export interface WorldCallbacks {
  onIslandChange: (islandId: IslandId) => void;
  onNearPortal: (portalId: PortalTargetId | null) => void;
  onActivatePortal: (portalId: PortalTargetId) => void;
  onFpsUpdate: (fps: number, drawCalls: number, autoDowngraded: boolean) => void;
  onContextLost: (lost: boolean) => void;
}

// Pre-allocated zero-GC scratch vectors
const _vec3 = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _camPos = new THREE.Vector3();
const _pointer = new THREE.Vector2();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _rayHit = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

export function mountVilaWorld(
  container: HTMLElement,
  initialAvatar: AvatarConfig,
  initialQuality: QualityPreset,
  callbacks: WorldCallbacks,
  initialUnlocked?: Record<IslandId, boolean>
): WorldController {
  const isSoftwareGl = detectSoftwareWebGL();
  let autoDowngraded = false;
  let currentQuality = resolveQuality(initialQuality, isSoftwareGl, autoDowngraded);
  let qualityPreset: QualityPreset = initialQuality;

  const scene = new THREE.Scene();
  const skyColor = 0xbfe6ff;
  scene.background = new THREE.Color(skyColor);
  scene.fog = new THREE.Fog(skyColor, 76, 155);

  const width = Math.max(container.clientWidth, 320);
  const height = Math.max(container.clientHeight, 240);
  const camera = new THREE.PerspectiveCamera(48, width / height, 0.2, 240);

  const renderer = new THREE.WebGLRenderer({
    antialias: currentQuality.antialias,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.setPixelRatio(currentQuality.pixelRatio);
  renderer.setSize(width, height);
  renderer.shadowMap.enabled = false;

  container.innerHTML = '';
  container.appendChild(renderer.domElement);

  // Studio environment reflections (RoomEnvironment)
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  pmrem.dispose();

  // Budget-compliant lighting: 1 DirectionalLight + 1 HemisphereLight
  const hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x65a30d, 0.95);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xfff7ed, 1.5);
  dirLight.position.set(32, 46, 26);
  scene.add(dirLight);

  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const { palette, oceanUniforms, dispose: disposePalette } = createPalette(maxAniso);
  const disposables: Array<{ dispose: () => void }> = [];

  // Animated Low-Poly Ocean surface
  const oceanGeo = new THREE.PlaneGeometry(360, 360, 28, 28);
  const ocean = new THREE.Mesh(oceanGeo, palette.water);
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.y = -1.65;
  scene.add(ocean);
  disposables.push(oceanGeo);

  // Warm Sky Sun Disc
  const sunGeo = new THREE.CircleGeometry(7, 16);
  const sunMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, fog: false });
  const sun = new THREE.Mesh(sunGeo, sunMat);
  sun.position.set(55, 58, -95);
  sun.lookAt(0, 0, 0);
  scene.add(sun);
  disposables.push(sunGeo, sunMat);

  // Distant Horizon Low-Poly Islets / Mountains (InstancedMesh, 1 draw call)
  const hillGeo = new THREE.ConeGeometry(11, 14, 6);
  const hillMat = new THREE.MeshStandardMaterial({ color: 0x7dd3fc, roughness: 0.9, flatShading: true });
  const hillCount = 12;
  const hills = new THREE.InstancedMesh(hillGeo, hillMat, hillCount);
  for (let i = 0; i < hillCount; i++) {
    const a = (i / hillCount) * Math.PI * 2 + 0.25;
    const dist = 94 + (i % 3) * 10;
    const hScale = 0.8 + (i % 4) * 0.35;
    _dummy.position.set(Math.cos(a) * dist, 2.5 * hScale, Math.sin(a) * dist);
    _dummy.rotation.set(0, a, 0);
    _dummy.scale.set(1.2, hScale, 1.2);
    _dummy.updateMatrix();
    hills.setMatrixAt(i, _dummy.matrix);
    _color.setHSL(0.45 + (i % 3) * 0.04, 0.45, 0.65);
    hills.setColorAt(i, _color);
  }
  hills.instanceMatrix.needsUpdate = true;
  if (hills.instanceColor) hills.instanceColor.needsUpdate = true;
  hills.computeBoundingSphere();
  scene.add(hills);
  disposables.push(hillGeo, hillMat);

  // Build 7 islands (top turf + sand rim + tapered rock belly + coastal whitewater foam ring)
  const islandTopMaterials: Record<IslandId, THREE.MeshStandardMaterial> = {
    hub: palette.grassHub,
    mouse: palette.grassMouse,
    numbers: palette.grassNumbers,
    letters: palette.grassLetters,
    words: palette.grassWords,
    stories: palette.grassStories,
    music: palette.grassMusic,
    logic: palette.grassLogic,
  };

  const foamRings: THREE.Mesh[] = [];
  for (const isl of ISLANDS) {
    const turfGeo = new THREE.CylinderGeometry(isl.radius, isl.radius + 0.3, 0.8, 18);
    const turf = new THREE.Mesh(turfGeo, islandTopMaterials[isl.id]);
    turf.position.set(isl.x, -0.4, isl.z);
    scene.add(turf);

    const rimGeo = new THREE.CylinderGeometry(isl.radius + 0.35, isl.radius - 0.5, 1.15, 18);
    const rim = new THREE.Mesh(rimGeo, palette.sandRim);
    rim.position.set(isl.x, -1.25, isl.z);
    scene.add(rim);

    const bellyGeo = new THREE.ConeGeometry(isl.radius - 0.6, 5.8, 10);
    const belly = new THREE.Mesh(bellyGeo, palette.earthCliff);
    belly.rotation.x = Math.PI;
    belly.position.set(isl.x, -4.5, isl.z);
    scene.add(belly);

    const foamGeo = new THREE.RingGeometry(isl.radius + 0.35, isl.radius + 1.25, 24);
    const foam = new THREE.Mesh(foamGeo, palette.foam);
    foam.rotation.x = -Math.PI / 2;
    foam.position.set(isl.x, -1.42, isl.z);
    scene.add(foam);
    foamRings.push(foam);

    disposables.push(turfGeo, rimGeo, bellyGeo, foamGeo);
  }

  // 7 Radial Wooden Bridges + Side Posts (InstancedMesh: 2 draw calls total!)
  const outerIslands = ISLANDS.filter((i) => i.id !== 'hub');
  const planksPerBridge = 10;
  const plankGeo = new THREE.BoxGeometry(1.05, 0.26, BRIDGE_HALF_WIDTH * 2);
  const plankInstanced = new THREE.InstancedMesh(
    plankGeo,
    palette.wood,
    outerIslands.length * planksPerBridge
  );

  const postGeo = new THREE.BoxGeometry(0.28, 0.9, 0.28);
  const postsPerBridge = 6;
  const postInstanced = new THREE.InstancedMesh(
    postGeo,
    palette.woodDark,
    outerIslands.length * postsPerBridge
  );

  let pIdx = 0;
  let postIdx = 0;
  for (const isl of outerIslands) {
    const ux = Math.cos(isl.angleRad);
    const uz = Math.sin(isl.angleRad);
    const px = -uz;
    const pz = ux;
    const yaw = Math.atan2(ux, uz) + Math.PI / 2;

    for (let i = 0; i < planksPerBridge; i++) {
      const dist = 14.2 + (i / (planksPerBridge - 1)) * 11.4;
      _dummy.position.set(ux * dist, -0.05, uz * dist);
      _dummy.rotation.set(0, yaw, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      plankInstanced.setMatrixAt(pIdx++, _dummy.matrix);
    }

    for (let j = 0; j < 3; j++) {
      const dist = 15.6 + j * 3.8;
      for (const side of [-1, 1]) {
        _dummy.position.set(
          ux * dist + px * side * (BRIDGE_HALF_WIDTH - 0.15),
          0.42,
          uz * dist + pz * side * (BRIDGE_HALF_WIDTH - 0.15)
        );
        _dummy.rotation.set(0, yaw, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        postInstanced.setMatrixAt(postIdx++, _dummy.matrix);
      }
    }
  }
  plankInstanced.instanceMatrix.needsUpdate = true;
  postInstanced.instanceMatrix.needsUpdate = true;
  plankInstanced.computeBoundingSphere();
  postInstanced.computeBoundingSphere();
  scene.add(plankInstanced, postInstanced);
  disposables.push(plankGeo, postGeo);

  // Central Plaza Cobble Ring
  const plazaGeo = new THREE.CylinderGeometry(5.8, 5.8, 0.06, 18);
  const plaza = new THREE.Mesh(plazaGeo, palette.plazaStone);
  plaza.position.set(0, 0.02, 0);
  scene.add(plaza);
  disposables.push(plazaGeo);

  // Fountain Landmark at (0, 0, 0)
  const fountain = createVillageFountain(palette);
  fountain.position.set(0, 0, 0);
  scene.add(fountain);

  // 7 Island Portals + Central Modo Infinito Monument + Interactive Landmarks
  const portalClickables: THREE.Object3D[] = [];
  const portalCrystals: Array<{ id: PortalTargetId; mesh: THREE.Mesh; x: number; z: number; arch: THREE.Group }> = [];
  const interactiveSpots: Array<{ id: PortalTargetId; x: number; z: number; accentHex: number; baseY: number }> = [];

  // Central Island: "Modo Infinito" interactive point (clear of bridges & fountain)
  const infiniteMonument = createInfinitePortalMonument(palette, maxAniso);
  infiniteMonument.group.position.set(INFINITE_SPOT.x, 0, INFINITE_SPOT.z);
  infiniteMonument.group.lookAt(0, 0, 5.5);
  infiniteMonument.group.traverse((obj) => {
    obj.userData.portalIsland = INFINITE_SPOT.id;
  });
  scene.add(infiniteMonument.group);
  portalClickables.push(infiniteMonument.group);
  disposables.push(infiniteMonument);

  const portalMaterials: Record<Exclude<IslandId, 'hub'>, THREE.MeshStandardMaterial> = {
    mouse: palette.portalGlowMouse,
    numbers: palette.portalGlowNumbers,
    letters: palette.portalGlowLetters,
    words: palette.portalGlowWords,
    stories: palette.portalGlowStories,
    music: palette.portalGlowMusic,
    logic: palette.portalGlowLogic,
  };

  const portalBaseColors: Record<Exclude<IslandId, 'hub'>, { color: number; emissive: number }> = {
    mouse: { color: 0x38bdf8, emissive: 0x0284c7 },
    numbers: { color: 0x10b981, emissive: 0x059669 },
    letters: { color: 0xfbbf24, emissive: 0xd97706 },
    words: { color: 0xf472b6, emissive: 0xdb2777 },
    stories: { color: 0xa78bfa, emissive: 0x7c3aed },
    music: { color: 0xf87171, emissive: 0xdc2626 },
    logic: { color: 0x22d3ee, emissive: 0x0891b2 },
  };

  let unlockedIslands: Record<IslandId, boolean> = {
    hub: true,
    mouse: true,
    numbers: true,
    letters: true,
    words: true,
    stories: true,
    music: true,
    logic: true,
    ...initialUnlocked,
  };

  const portalArches: Array<{ id: Exclude<IslandId, 'hub'>; isl: (typeof outerIslands)[number]; arch: THREE.Group }> = [];

  for (const isl of outerIslands) {
    const key = isl.id as Exclude<IslandId, 'hub'>;
    const arch = createPortalArch(palette, portalMaterials[key]);
    arch.group.position.set(isl.portalX, 0, isl.portalZ);
    arch.group.lookAt(0, 0, 0);
    arch.group.userData.portalIsland = isl.id;
    arch.group.traverse((obj) => {
      obj.userData.portalIsland = isl.id;
    });
    scene.add(arch.group);
    portalClickables.push(arch.group);
    portalArches.push({ id: key, isl, arch: arch.group });
    portalCrystals.push({
      id: isl.id,
      mesh: arch.crystal,
      x: isl.portalX,
      z: isl.portalZ,
      arch: arch.group,
    });
    interactiveSpots.push({
      id: isl.id,
      x: isl.portalX,
      z: isl.portalZ,
      accentHex: isl.accentHex,
      baseY: 0.14,
    });
  }

  // Lightweight Instanced ShaderMaterial Glow for Unlocked Portals (2 draw calls total!)
  const portalGlowUniforms: PortalGlowUniforms = {
    uTime: { value: 0 },
    uReducedMotion: { value: 0 },
  };

  const portalVeilGeo = new THREE.PlaneGeometry(2.55, 2.7);
  const portalVeilMat = createPortalVeilShaderMaterial(portalGlowUniforms);
  const portalVeils = new THREE.InstancedMesh(portalVeilGeo, portalVeilMat, outerIslands.length);
  portalVeils.frustumCulled = false;

  const portalAuraCount = outerIslands.length + 1; // 7 outer portals + Modo Infinito
  const portalAuraGeo = new THREE.PlaneGeometry(6.0, 6.0);
  const portalAuraMat = createPortalAuraShaderMaterial(portalGlowUniforms);
  const portalAuras = new THREE.InstancedMesh(portalAuraGeo, portalAuraMat, portalAuraCount);
  portalAuras.frustumCulled = false;

  const veilColors = new Float32Array(outerIslands.length * 3);
  const veilStates = new Float32Array(outerIslands.length * 3);
  const auraColors = new Float32Array(portalAuraCount * 3);
  const auraStates = new Float32Array(portalAuraCount * 3);

  for (let i = 0; i < outerIslands.length; i++) {
    const entry = portalArches[i];
    _color.setHex(entry.isl.accentHex);
    veilColors[i * 3] = _color.r;
    veilColors[i * 3 + 1] = _color.g;
    veilColors[i * 3 + 2] = _color.b;
    auraColors[i * 3] = _color.r;
    auraColors[i * 3 + 1] = _color.g;
    auraColors[i * 3 + 2] = _color.b;

    const phase = i * 1.15;
    veilStates[i * 3 + 2] = phase;
    auraStates[i * 3 + 2] = phase;
  }

  // Modo Infinito aura slot (always unlocked on hub)
  const infIdx = outerIslands.length;
  _color.setHex(INFINITE_SPOT.accentHex);
  auraColors[infIdx * 3] = _color.r;
  auraColors[infIdx * 3 + 1] = _color.g;
  auraColors[infIdx * 3 + 2] = _color.b;
  auraStates[infIdx * 3] = 1;
  auraStates[infIdx * 3 + 1] = 0.4;
  auraStates[infIdx * 3 + 2] = 0.5;

  const veilColorAttr = new THREE.InstancedBufferAttribute(veilColors, 3);
  const veilStateAttr = new THREE.InstancedBufferAttribute(veilStates, 3);
  portalVeilGeo.setAttribute('aColor', veilColorAttr);
  portalVeilGeo.setAttribute('aState', veilStateAttr);

  const auraColorAttr = new THREE.InstancedBufferAttribute(auraColors, 3);
  const auraStateAttr = new THREE.InstancedBufferAttribute(auraStates, 3);
  portalAuraGeo.setAttribute('aColor', auraColorAttr);
  portalAuraGeo.setAttribute('aState', auraStateAttr);

  scene.add(portalAuras, portalVeils);
  disposables.push(portalVeilGeo, portalVeilMat, portalAuraGeo, portalAuraMat);

  interactiveSpots.push({
    id: INFINITE_SPOT.id,
    x: INFINITE_SPOT.x,
    z: INFINITE_SPOT.z,
    accentHex: INFINITE_SPOT.accentHex,
    baseY: 0.14,
  });

  function syncPortalUnlockVisuals() {
    for (let i = 0; i < portalArches.length; i++) {
      const { id, isl, arch } = portalArches[i];
      const unlocked = !!unlockedIslands[id];
      veilStates[i * 3] = unlocked ? 1 : 0;
      auraStates[i * 3] = unlocked ? 1 : 0;

      // Position & hide/show veil inside portal arch
      _dummy.position.set(isl.portalX, 1.55, isl.portalZ);
      _dummy.quaternion.copy(arch.quaternion);
      _dummy.scale.setScalar(unlocked ? 1 : 0);
      _dummy.updateMatrix();
      portalVeils.setMatrixAt(i, _dummy.matrix);

      // Position & hide/show ground aura beneath portal arch
      _dummy.position.set(isl.portalX, 0.055, isl.portalZ);
      _dummy.rotation.set(-Math.PI / 2, 0, 0);
      _dummy.scale.setScalar(unlocked ? 1 : 0);
      _dummy.updateMatrix();
      portalAuras.setMatrixAt(i, _dummy.matrix);

      const mat = portalMaterials[id];
      const base = portalBaseColors[id];
      if (unlocked) {
        mat.color.setHex(base.color);
        mat.emissive.setHex(base.emissive);
      } else {
        mat.color.setHex(0x94a3b8);
        mat.emissive.setHex(0x475569);
        mat.emissiveIntensity = 0.08;
      }
    }

    // Modo Infinito ground aura (always visible & glowing)
    _dummy.position.set(INFINITE_SPOT.x, 0.055, INFINITE_SPOT.z);
    _dummy.rotation.set(-Math.PI / 2, 0, 0);
    _dummy.scale.setScalar(0.92);
    _dummy.updateMatrix();
    portalAuras.setMatrixAt(infIdx, _dummy.matrix);

    portalVeils.instanceMatrix.needsUpdate = true;
    portalAuras.instanceMatrix.needsUpdate = true;
    veilStateAttr.needsUpdate = true;
    auraStateAttr.needsUpdate = true;
  }
  syncPortalUnlockVisuals();

  // Dynamic Visual Hint 1: Floating 3D Guide Arrow over recommended portal
  const guideArrow = new THREE.Group();
  const arrowMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.55,
    roughness: 0.25,
    flatShading: true,
  });
  const arrowHead = new THREE.Mesh(new THREE.ConeGeometry(0.65, 1.1, 6), arrowMat);
  arrowHead.rotation.x = Math.PI;
  const arrowStem = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.9, 0.32), arrowMat);
  arrowStem.position.y = 0.85;
  guideArrow.add(arrowHead, arrowStem);
  scene.add(guideArrow);
  disposables.push(arrowMat);

  // Dynamic Visual Hint 2: Glowing Bridge Stepping Breadcrumbs (InstancedMesh, 6 orbs)
  const crumbCount = 6;
  const crumbGeo = new THREE.OctahedronGeometry(0.32, 0);
  const crumbMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfacc15,
    emissiveIntensity: 0.7,
    roughness: 0.2,
    flatShading: true,
  });
  const crumbs = new THREE.InstancedMesh(crumbGeo, crumbMat, crumbCount);
  crumbs.frustumCulled = false;
  scene.add(crumbs);
  disposables.push(crumbGeo, crumbMat);

  let recommendedIslandId: IslandId = 'mouse';
  let hoveredPortalId: PortalTargetId | null = null;
  let logicPrismMesh: THREE.Mesh | null = null;

  const registerInteractiveLandmark = (obj: THREE.Object3D, islandId: IslandId, x: number, z: number, accentHex: number) => {
    obj.traverse((child) => {
      child.userData.portalIsland = islandId;
    });
    portalClickables.push(obj);
    interactiveSpots.push({ id: islandId, x, z, accentHex, baseY: 0.08 });
  };

  // Themed interactive low-poly landmarks on each outer island
  const addIslandDecor = () => {
    // Mouse Island: 3 colorful floating balloons
    const bGeo = new THREE.OctahedronGeometry(0.95, 1);
    disposables.push(bGeo);
    const mIsl = ISLANDS.find((i) => i.id === 'mouse')!;
    const mouseGroup = new THREE.Group();
    [0xf43f5e, 0x38bdf8, 0xfacc15].forEach((col, i) => {
      const mat = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.18, roughness: 0.3, flatShading: true });
      const b = new THREE.Mesh(bGeo, mat);
      b.position.set(mIsl.x - 4.2 + i * 1.4, 2.7 + (i % 2) * 0.65, mIsl.z - 2.0);
      mouseGroup.add(b);
      disposables.push(mat);
    });
    scene.add(mouseGroup);
    registerInteractiveLandmark(mouseGroup, 'mouse', mIsl.x - 2.8, mIsl.z - 2.0, mIsl.accentHex);

    // Numbers Island: Stacked colorful 1-2-3 blocks
    const nIsl = ISLANDS.find((i) => i.id === 'numbers')!;
    const nGeo = new THREE.BoxGeometry(1.4, 1.4, 1.4);
    disposables.push(nGeo);
    const numGroup = new THREE.Group();
    [0x10b981, 0x38bdf8, 0xfacc15].forEach((col, i) => {
      const mat = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.14, roughness: 0.45, flatShading: true });
      const blk = new THREE.Mesh(nGeo, mat);
      blk.position.set(nIsl.x + 3.0 + (i === 2 ? 0.7 : i * 1.5), i === 2 ? 2.15 : 0.7, nIsl.z - 3.6);
      numGroup.add(blk);
      disposables.push(mat);
    });
    scene.add(numGroup);
    registerInteractiveLandmark(numGroup, 'numbers', nIsl.x + 3.7, nIsl.z - 3.6, nIsl.accentHex);

    // Letters Island: Giant ABC blocks
    const lIsl = ISLANDS.find((i) => i.id === 'letters')!;
    const lGeo = new THREE.BoxGeometry(1.5, 1.5, 1.5);
    disposables.push(lGeo);
    const letGroup = new THREE.Group();
    [0xf59e0b, 0x3b82f6, 0x10b981].forEach((col, i) => {
      const mat = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.14, roughness: 0.5, flatShading: true });
      const blk = new THREE.Mesh(lGeo, mat);
      blk.position.set(lIsl.x + 2.8 + (i === 2 ? 0.8 : i * 1.6), i === 2 ? 2.3 : 0.75, lIsl.z + 3.8);
      blk.rotation.y = i * 0.35;
      letGroup.add(blk);
      disposables.push(mat);
    });
    scene.add(letGroup);
    registerInteractiveLandmark(letGroup, 'letters', lIsl.x + 3.6, lIsl.z + 3.8, lIsl.accentHex);

    // Words Island: Stepping stone tiles
    const wIsl = ISLANDS.find((i) => i.id === 'words')!;
    const tileGeo = new THREE.BoxGeometry(1.4, 0.28, 1.4);
    disposables.push(tileGeo);
    const wordGroup = new THREE.Group();
    [0xec4899, 0xa855f7, 0x14b8a6].forEach((col, i) => {
      const mat = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.18, roughness: 0.5, flatShading: true });
      const tile = new THREE.Mesh(tileGeo, mat);
      tile.position.set(wIsl.x - 4.8 + i * 1.8, 0.16, wIsl.z + 3.0);
      wordGroup.add(tile);
      disposables.push(mat);
    });
    scene.add(wordGroup);
    registerInteractiveLandmark(wordGroup, 'words', wIsl.x - 3.0, wIsl.z + 3.0, wIsl.accentHex);

    // Stories Island: Giant Storybook pedestal
    const sIsl = ISLANDS.find((i) => i.id === 'stories')!;
    const storyGroup = new THREE.Group();
    const stand = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.5, 1.2), palette.woodDark);
    stand.position.set(sIsl.x - 4.0, 0.75, sIsl.z + 3.6);
    const pageMat = new THREE.MeshStandardMaterial({ color: 0xfffbeb, emissive: 0xa78bfa, emissiveIntensity: 0.12, roughness: 0.75, flatShading: true });
    const leftPage = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.16, 1.8), pageMat);
    leftPage.position.set(sIsl.x - 4.6, 1.65, sIsl.z + 3.6);
    leftPage.rotation.z = 0.22;
    const rightPage = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.16, 1.8), pageMat);
    rightPage.position.set(sIsl.x - 3.4, 1.65, sIsl.z + 3.6);
    rightPage.rotation.z = -0.22;
    storyGroup.add(stand, leftPage, rightPage);
    scene.add(storyGroup);
    disposables.push(pageMat);
    registerInteractiveLandmark(storyGroup, 'stories', sIsl.x - 4.0, sIsl.z + 3.6, sIsl.accentHex);

    // Logic Island: Pattern Cube Pedestal & Spinning Cyan Logic Prism
    const lgIsl = ISLANDS.find((i) => i.id === 'logic')!;
    const logicGroup = new THREE.Group();
    const lx = lgIsl.x - 3.6;
    const lz = lgIsl.z - 3.4;
    const basePedestal = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.45, 2.6), palette.stone);
    basePedestal.position.set(lx, 0.22, lz);
    const cyanMat = new THREE.MeshStandardMaterial({ color: 0x06b6d4, emissive: 0x0891b2, emissiveIntensity: 0.45, roughness: 0.25, flatShading: true });
    const indigoMat = new THREE.MeshStandardMaterial({ color: 0x6366f1, emissive: 0x4f46e5, emissiveIntensity: 0.25, roughness: 0.35, flatShading: true });
    const cubeA = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.95, 0.95), cyanMat);
    cubeA.position.set(lx - 0.6, 0.92, lz);
    const cubeB = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.95, 0.95), indigoMat);
    cubeB.position.set(lx + 0.6, 0.92, lz);
    logicPrismMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.72, 0), cyanMat);
    logicPrismMesh.position.set(lx, 2.45, lz);
    logicGroup.add(basePedestal, cubeA, cubeB, logicPrismMesh);
    scene.add(logicGroup);
    disposables.push(cyanMat, indigoMat);
    registerInteractiveLandmark(logicGroup, 'logic', lx, lz, lgIsl.accentHex);

    // Music Island: Rainbow Xylophone keys
    const muIsl = ISLANDS.find((i) => i.id === 'music')!;
    const musicGroup = new THREE.Group();
    const xyloColors = [0xef4444, 0xf97316, 0xfacc15, 0x22c55e, 0x38bdf8];
    xyloColors.forEach((col, i) => {
      const mat = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.2, roughness: 0.35, flatShading: true });
      const keyMesh = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.35, 2.0 - i * 0.18), mat);
      keyMesh.position.set(muIsl.x - 4.8 + i * 1.05, 0.32, muIsl.z - 3.6);
      musicGroup.add(keyMesh);
      disposables.push(mat);
    });
    scene.add(musicGroup);
    registerInteractiveLandmark(musicGroup, 'music', muIsl.x - 2.7, muIsl.z - 3.6, muIsl.accentHex);
  };
  addIslandDecor();

  // Dynamic Visual Glow Halos + Rising Beacon Sparkles at every interactive spot (2 draw calls total!)
  const haloGeo = new THREE.RingGeometry(1.75, 2.38, 22);
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const glowHalos = new THREE.InstancedMesh(haloGeo, haloMat, interactiveSpots.length);
  glowHalos.frustumCulled = false;
  interactiveSpots.forEach((spot, i) => {
    _dummy.position.set(spot.x, spot.baseY, spot.z);
    _dummy.rotation.set(-Math.PI / 2, 0, 0);
    _dummy.scale.setScalar(1);
    _dummy.updateMatrix();
    glowHalos.setMatrixAt(i, _dummy.matrix);
    _color.setHex(spot.accentHex);
    glowHalos.setColorAt(i, _color);
  });
  glowHalos.instanceMatrix.needsUpdate = true;
  if (glowHalos.instanceColor) glowHalos.instanceColor.needsUpdate = true;
  scene.add(glowHalos);
  disposables.push(haloGeo, haloMat);

  const sparklesPerSpot = 4;
  const beaconCount = interactiveSpots.length * sparklesPerSpot;
  const beaconGeo = new THREE.OctahedronGeometry(0.17, 0);
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const beaconSparkles = new THREE.InstancedMesh(beaconGeo, beaconMat, beaconCount);
  beaconSparkles.frustumCulled = false;
  for (let i = 0; i < beaconCount; i++) {
    const spot = interactiveSpots[Math.floor(i / sparklesPerSpot)];
    _color.setHex(spot.accentHex).lerp(new THREE.Color(0xffffff), 0.35);
    beaconSparkles.setColorAt(i, _color);
  }
  if (beaconSparkles.instanceColor) beaconSparkles.instanceColor.needsUpdate = true;
  scene.add(beaconSparkles);
  disposables.push(beaconGeo, beaconMat);

  // Instanced 2-Tier Trees (3 draw calls total for 30 trees!)
  const treePositions: Array<[number, number, number]> = [
    [-11, 5, 1.0], [-11, -3, 1.15], [10, -8, 1.05], [11, 7, 0.95], [7, 11, 1.1], [-7, 11, 0.9],
  ];
  for (const isl of outerIslands) {
    const ux = Math.cos(isl.angleRad);
    const uz = Math.sin(isl.angleRad);
    const px = -uz;
    const pz = ux;
    treePositions.push(
      [isl.x + px * 8.2, isl.z + pz * 8.2, 1.0],
      [isl.x - px * 8.2, isl.z - pz * 8.2, 1.08],
      [isl.x + ux * 6.5 + px * 6.5, isl.z + uz * 6.5 + pz * 6.5, 0.95],
      [isl.x + ux * 6.5 - px * 6.5, isl.z + uz * 6.5 - pz * 6.5, 1.02]
    );
  }

  const trunkGeo = new THREE.CylinderGeometry(0.26, 0.36, 1.4, 6);
  const lowConeGeo = new THREE.ConeGeometry(1.45, 2.0, 6);
  const topConeGeo = new THREE.ConeGeometry(1.05, 1.8, 6);
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.85, flatShading: true });
  const topCanopyMat = new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.82, flatShading: true });

  const trunks = new THREE.InstancedMesh(trunkGeo, palette.woodDark, treePositions.length);
  const lowCanopies = new THREE.InstancedMesh(lowConeGeo, canopyMat, treePositions.length);
  const topCanopies = new THREE.InstancedMesh(topConeGeo, topCanopyMat, treePositions.length);

  treePositions.forEach(([tx, tz, sc], i) => {
    _dummy.position.set(tx, 0.7 * sc, tz);
    _dummy.rotation.set(0, i * 0.7, 0);
    _dummy.scale.setScalar(sc);
    _dummy.updateMatrix();
    trunks.setMatrixAt(i, _dummy.matrix);

    _dummy.position.set(tx, 2.0 * sc, tz);
    _dummy.updateMatrix();
    lowCanopies.setMatrixAt(i, _dummy.matrix);

    _dummy.position.set(tx, 3.1 * sc, tz);
    _dummy.updateMatrix();
    topCanopies.setMatrixAt(i, _dummy.matrix);

    _color.setHSL(0.35 + (i % 4) * 0.02, 0.68, 0.43 + (i % 3) * 0.04);
    lowCanopies.setColorAt(i, _color);
    _color.setHSL(0.36 + (i % 3) * 0.02, 0.72, 0.52);
    topCanopies.setColorAt(i, _color);
  });
  trunks.instanceMatrix.needsUpdate = true;
  lowCanopies.instanceMatrix.needsUpdate = true;
  topCanopies.instanceMatrix.needsUpdate = true;
  if (lowCanopies.instanceColor) lowCanopies.instanceColor.needsUpdate = true;
  if (topCanopies.instanceColor) topCanopies.instanceColor.needsUpdate = true;
  trunks.computeBoundingSphere();
  lowCanopies.computeBoundingSphere();
  topCanopies.computeBoundingSphere();
  scene.add(trunks, lowCanopies, topCanopies);
  disposables.push(trunkGeo, lowConeGeo, topConeGeo, canopyMat, topCanopyMat);

  // Instanced Wildflowers across islands (1 draw call!)
  const flowerCount = 54;
  const flowerGeo = new THREE.DodecahedronGeometry(0.24, 0);
  const flowerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65, flatShading: true });
  const flowers = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCount);
  let fIdx = 0;
  for (const isl of ISLANDS) {
    for (let k = 0; k < 7 && fIdx < flowerCount; k++) {
      const a = (k / 7) * Math.PI * 2 + isl.x * 0.1;
      const r = isl.id === 'hub' ? 8.5 + (k % 3) * 1.5 : 5.5 + (k % 3) * 1.6;
      const fx = isl.x + Math.cos(a) * r;
      const fz = isl.z + Math.sin(a) * r;
      _dummy.position.set(fx, 0.15, fz);
      _dummy.rotation.set(0, a, 0);
      _dummy.scale.setScalar(0.85 + (k % 3) * 0.25);
      _dummy.updateMatrix();
      flowers.setMatrixAt(fIdx, _dummy.matrix);
      _color.setHex([0xfacc15, 0xf472b6, 0x38bdf8, 0xfb923c][fIdx % 4]);
      flowers.setColorAt(fIdx, _color);
      fIdx++;
    }
  }
  flowers.count = fIdx;
  flowers.instanceMatrix.needsUpdate = true;
  if (flowers.instanceColor) flowers.instanceColor.needsUpdate = true;
  flowers.computeBoundingSphere();
  scene.add(flowers);
  disposables.push(flowerGeo, flowerMat);

  // Instanced Clouds (1 draw call)
  const cloudGeo = new THREE.BoxGeometry(5.5, 1.6, 3.2);
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true });
  const cloudCount = 12;
  const clouds = new THREE.InstancedMesh(cloudGeo, cloudMat, cloudCount);
  const cloudOffsets: Array<{ x: number; y: number; z: number; speed: number }> = [];
  for (let i = 0; i < cloudCount; i++) {
    const angle = (i / cloudCount) * Math.PI * 2;
    const dist = 34 + (i % 3) * 18;
    const cx = Math.cos(angle) * dist;
    const cz = Math.sin(angle) * dist;
    const cy = 19 + (i % 4) * 2.5;
    cloudOffsets.push({ x: cx, y: cy, z: cz, speed: 0.3 + (i % 3) * 0.15 });
    _dummy.position.set(cx, cy, cz);
    _dummy.rotation.set(0, angle, 0);
    _dummy.scale.set(0.8 + (i % 3) * 0.25, 1, 0.85 + (i % 2) * 0.3);
    _dummy.updateMatrix();
    clouds.setMatrixAt(i, _dummy.matrix);
  }
  clouds.instanceMatrix.needsUpdate = true;
  clouds.frustumCulled = false;
  scene.add(clouds);
  disposables.push(cloudGeo, cloudMat);

  // Zero-GC Pooled Particle Ring Buffer (InstancedMesh, 48 sparkles = 1 draw call!)
  const particleMax = 48;
  const partGeo = new THREE.BoxGeometry(0.24, 0.24, 0.24);
  const partMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const particlesMesh = new THREE.InstancedMesh(partGeo, partMat, particleMax);
  particlesMesh.frustumCulled = false;
  const particlePool: ParticleSlot[] = Array.from({ length: particleMax }, () => ({
    active: false,
    x: 0,
    y: -20,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    life: 0,
    maxLife: 0.6,
  }));
  let particleCursor = 0;
  for (let i = 0; i < particleMax; i++) {
    _dummy.position.set(0, -20, 0);
    _dummy.scale.setScalar(0);
    _dummy.updateMatrix();
    particlesMesh.setMatrixAt(i, _dummy.matrix);
    _color.setHex(0xfacc15);
    particlesMesh.setColorAt(i, _color);
  }
  particlesMesh.instanceMatrix.needsUpdate = true;
  if (particlesMesh.instanceColor) particlesMesh.instanceColor.needsUpdate = true;
  scene.add(particlesMesh);
  disposables.push(partGeo, partMat);

  function spawnParticles(x: number, y: number, z: number, count: number, hexColor: number) {
    for (let i = 0; i < count; i++) {
      const slot = particlePool[particleCursor];
      const idx = particleCursor;
      particleCursor = (particleCursor + 1) % particleMax;
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5;
      const spd = 1.6 + Math.random() * 2.2;
      slot.active = true;
      slot.x = x;
      slot.y = y;
      slot.z = z;
      slot.vx = Math.cos(angle) * spd;
      slot.vy = 2.4 + Math.random() * 2.4;
      slot.vz = Math.sin(angle) * spd;
      slot.life = 0;
      slot.maxLife = 0.55 + Math.random() * 0.25;
      _color.setHex(hexColor);
      particlesMesh.setColorAt(idx, _color);
    }
    if (particlesMesh.instanceColor) particlesMesh.instanceColor.needsUpdate = true;
  }

  // Hero Avatar & Mascot Tico
  const hero = createHeroAvatar(palette, initialAvatar);
  const startSpawn = getSpawnForIsland('hub');
  hero.group.position.set(startSpawn.x, 0, startSpawn.z);
  hero.group.rotation.y = startSpawn.yaw;
  scene.add(hero.group);

  const tico = createMascotTico(palette);
  tico.group.position.set(2.2, 0, 2.8);
  scene.add(tico.group);

  // Ground click-to-move destination ring
  const ringGeo = new THREE.RingGeometry(0.48, 0.8, 18);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.92,
  });
  const clickRing = new THREE.Mesh(ringGeo, ringMat);
  clickRing.rotation.x = -Math.PI / 2;
  clickRing.position.y = 0.04;
  clickRing.visible = false;
  scene.add(clickRing);
  disposables.push(ringGeo, ringMat);

  // State variables
  const input = new WorldInputManager();
  input.attach();

  let mode: 'title' | 'playing' | 'paused' | 'minigame' = 'title';
  let reducedMotion = false;
  let playerX = startSpawn.x;
  let playerZ = startSpawn.z;
  let playerYaw = startSpawn.yaw;
  let playerY = 0;
  let playerVy = 0;
  let walkCycle = 0;
  let squashY = 1;
  let clickTarget: { x: number; z: number } | null = null;
  let currentIslandId: IslandId = 'hub';
  let activeTicoGesture: TicoGesture = 'idle';
  let ticoGestureTimer = 0;
  let ticoSparkleTimer = 0;
  let nearPortalId: PortalTargetId | null = null;
  let enteredPortalId: PortalTargetId | null = null;
  let stepSoundTimer = 0;
  let stepDustTimer = 0;
  let flyoverAngle = 0.55;

  const raycaster = new THREE.Raycaster();
  const handlePointerDown = (e: PointerEvent) => {
    if (mode !== 'playing' || e.button !== 0) return;
    const rect = renderer.domElement.getBoundingClientRect();
    _pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    raycaster.setFromCamera(_pointer, camera);

    const portalHits = raycaster.intersectObjects(portalClickables, true);
    if (portalHits.length > 0) {
      const pId = portalHits[0].object.userData.portalIsland as PortalTargetId | undefined;
      if (pId) {
        audioManager.playClick();
        callbacks.onActivatePortal(pId);
        return;
      }
    }

    if (raycaster.ray.intersectPlane(_groundPlane, _rayHit)) {
      if (isWalkable(_rayHit.x, _rayHit.z)) {
        clickTarget = { x: _rayHit.x, z: _rayHit.z };
        clickRing.position.set(_rayHit.x, 0.05, _rayHit.z);
        clickRing.visible = true;
        spawnParticles(_rayHit.x, 0.35, _rayHit.z, 6, 0xfacc15);
        audioManager.playClick();
      }
    }
  };
  const handlePointerMove = (e: PointerEvent) => {
    if (mode !== 'playing') {
      if (hoveredPortalId !== null) {
        hoveredPortalId = null;
        renderer.domElement.style.cursor = 'default';
      }
      return;
    }
    const rect = renderer.domElement.getBoundingClientRect();
    _pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(_pointer, camera);
    const hits = raycaster.intersectObjects(portalClickables, true);
    const nextHover =
      hits.length > 0 ? ((hits[0].object.userData.portalIsland as PortalTargetId | undefined) ?? null) : null;
    if (nextHover !== hoveredPortalId) {
      hoveredPortalId = nextHover;
      renderer.domElement.style.cursor = nextHover ? 'pointer' : 'default';
    }
  };
  renderer.domElement.addEventListener('pointerdown', handlePointerDown);
  renderer.domElement.addEventListener('pointermove', handlePointerMove);

  const handleContextLost = (e: Event) => {
    e.preventDefault();
    callbacks.onContextLost(true);
  };
  const handleContextRestored = () => {
    callbacks.onContextLost(false);
  };
  renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
  renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

  const resizeObserver = new ResizeObserver(() => {
    const w = Math.max(container.clientWidth, 320);
    const h = Math.max(container.clientHeight, 240);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  });
  resizeObserver.observe(container);

  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  let frameId = 0;
  let disposed = false;
  let lastTime = performance.now();
  let fpsAccumulator = 0;
  let fpsFrames = 0;
  let lowFpsStreak = 0;
  let elapsed = 0;

  function afterDraw(cb: () => void) {
    if (disposed) return;
    const gl = renderer.getContext() as WebGL2RenderingContext;
    if (gl && typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    } else {
      frameId = window.setTimeout(cb, 80);
    }
  }

  function stepSimulation(dt: number) {
    elapsed += dt;
    oceanUniforms.uTime.value = reducedMotion ? 0 : elapsed;
    portalGlowUniforms.uTime.value = elapsed;
    portalGlowUniforms.uReducedMotion.value = reducedMotion ? 1 : 0;

    // Gentle foam pulse
    const foamScale = reducedMotion ? 1 : 1 + Math.sin(elapsed * 2.0) * 0.025;
    for (const f of foamRings) {
      f.scale.setScalar(foamScale);
    }

    // Gentle crystal spin & dynamic glow pulse on unlocked portals
    let highlightDirty = false;
    for (let i = 0; i < portalCrystals.length; i++) {
      const pc = portalCrystals[i];
      const unlocked = pc.id === 'infinite' || !!unlockedIslands[pc.id];
      const isHighlighted =
        unlocked && (nearPortalId === pc.id || hoveredPortalId === pc.id || recommendedIslandId === pc.id);
      const nextHighlight =
        !unlocked ? 0 : nearPortalId === pc.id || hoveredPortalId === pc.id ? 1.0 : recommendedIslandId === pc.id ? 0.55 : 0.0;
      if (veilStates[i * 3 + 1] !== nextHighlight) {
        veilStates[i * 3 + 1] = nextHighlight;
        auraStates[i * 3 + 1] = nextHighlight;
        highlightDirty = true;
      }

      if (unlocked) {
        pc.mesh.rotation.y += dt * 1.4;
        pc.mesh.position.y = 2.15 + (reducedMotion ? 0 : Math.sin(elapsed * 2.2 + pc.x) * 0.16);
      } else {
        pc.mesh.position.y = 2.05;
      }
      const mat = portalMaterials[pc.id as Exclude<IslandId, 'hub'>];
      if (mat) {
        if (!unlocked) {
          mat.emissiveIntensity = 0.08;
        } else {
          mat.emissiveIntensity = reducedMotion
            ? isHighlighted
              ? 0.95
              : 0.55
            : (isHighlighted ? 0.9 : 0.48) + Math.sin(elapsed * 3.6 + pc.x) * 0.25;
        }
      }
    }

    // Modo Infinito crystal & aura highlight
    const infHighlight =
      nearPortalId === 'infinite' || hoveredPortalId === 'infinite' ? 1.0 : 0.4;
    if (auraStates[infIdx * 3 + 1] !== infHighlight) {
      auraStates[infIdx * 3 + 1] = infHighlight;
      highlightDirty = true;
    }
    infiniteMonument.crystal.rotation.y += dt * 1.9;
    infiniteMonument.crystal.position.y = 1.65 + (reducedMotion ? 0 : Math.sin(elapsed * 2.8) * 0.16);

    if (highlightDirty) {
      veilStateAttr.needsUpdate = true;
      auraStateAttr.needsUpdate = true;
    }

    if (logicPrismMesh) {
      logicPrismMesh.rotation.y += dt * 1.8;
      logicPrismMesh.position.y = 2.45 + (reducedMotion ? 0 : Math.sin(elapsed * 2.8) * 0.18);
    }

    // Update pulsing ground glow halos (for island landmarks; portals use shader auras)
    for (let i = 0; i < interactiveSpots.length; i++) {
      const spot = interactiveSpots[i];
      const unlocked = spot.id === 'infinite' || !!unlockedIslands[spot.id];
      const isPortalSpot = i < outerIslands.length || spot.id === 'infinite';
      if (!unlocked || isPortalSpot) {
        _dummy.position.set(spot.x, spot.baseY, spot.z);
        _dummy.rotation.set(-Math.PI / 2, 0, 0);
        _dummy.scale.setScalar(0);
      } else {
        const boost =
          nearPortalId === spot.id || hoveredPortalId === spot.id
            ? 1.24
            : recommendedIslandId === spot.id
            ? 1.12
            : 1.0;
        const pulse = reducedMotion ? 1 : 0.92 + Math.sin(elapsed * 3.4 + i * 0.9) * 0.14;
        _dummy.position.set(spot.x, spot.baseY, spot.z);
        _dummy.rotation.set(-Math.PI / 2, 0, elapsed * 0.5);
        _dummy.scale.setScalar(boost * pulse);
      }
      _dummy.updateMatrix();
      glowHalos.setMatrixAt(i, _dummy.matrix);
    }
    glowHalos.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < beaconCount; i++) {
      const spotIdx = Math.floor(i / sparklesPerSpot);
      const localIdx = i % sparklesPerSpot;
      const spot = interactiveSpots[spotIdx];
      const unlocked = spot.id === 'infinite' || !!unlockedIslands[spot.id];
      if (!unlocked) {
        _dummy.position.set(spot.x, -20, spot.z);
        _dummy.scale.setScalar(0);
      } else {
        const phase = ((elapsed * 0.55 + localIdx / sparklesPerSpot + spotIdx * 0.17) % 1 + 1) % 1;
        const angle = phase * Math.PI * 2 + localIdx * (Math.PI / 2);
        const radius = 1.15 - phase * 0.45;
        const sy = spot.baseY + 0.35 + phase * 3.2;
        const scale = reducedMotion ? 0.6 : Math.sin(phase * Math.PI) * (nearPortalId === spot.id ? 1.35 : 0.95);
        _dummy.position.set(spot.x + Math.cos(angle) * radius, sy, spot.z + Math.sin(angle) * radius);
        _dummy.rotation.set(elapsed * 2 + i, elapsed * 2.4, 0);
        _dummy.scale.setScalar(Math.max(0.01, scale));
      }
      _dummy.updateMatrix();
      beaconSparkles.setMatrixAt(i, _dummy.matrix);
    }
    beaconSparkles.instanceMatrix.needsUpdate = true;

    // Dynamic Visual Hints: Guide Arrow + Bridge Breadcrumbs toward recommended island
    const recIsl = ISLANDS.find((i) => i.id === recommendedIslandId) || ISLANDS[1];
    if (recIsl.id !== 'hub') {
      guideArrow.visible = true;
      guideArrow.position.set(
        recIsl.portalX,
        4.9 + (reducedMotion ? 0 : Math.sin(elapsed * 3.5) * 0.35),
        recIsl.portalZ
      );
      guideArrow.rotation.y += dt * 1.8;

      const ux = Math.cos(recIsl.angleRad);
      const uz = Math.sin(recIsl.angleRad);
      for (let i = 0; i < crumbCount; i++) {
        const dist = 13.5 + (i / (crumbCount - 1)) * 12.6;
        const wave = reducedMotion ? 0 : Math.max(0, Math.sin(elapsed * 4.0 - i * 0.85));
        _dummy.position.set(ux * dist, 0.55 + wave * 0.35, uz * dist);
        _dummy.rotation.set(0, elapsed * 2 + i, 0);
        _dummy.scale.setScalar(0.75 + wave * 0.45);
        _dummy.updateMatrix();
        crumbs.setMatrixAt(i, _dummy.matrix);
      }
      crumbs.instanceMatrix.needsUpdate = true;
      crumbs.visible = true;
    } else {
      guideArrow.visible = false;
      crumbs.visible = false;
    }

    // Update pooled particles
    let anyParticles = false;
    for (let i = 0; i < particleMax; i++) {
      const p = particlePool[i];
      if (!p.active) continue;
      anyParticles = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        _dummy.position.set(0, -20, 0);
        _dummy.scale.setScalar(0);
      } else {
        p.vy -= 7.5 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        const remain = 1 - p.life / p.maxLife;
        _dummy.position.set(p.x, p.y, p.z);
        _dummy.rotation.set(p.life * 4, p.life * 3, 0);
        _dummy.scale.setScalar(remain);
      }
      _dummy.updateMatrix();
      particlesMesh.setMatrixAt(i, _dummy.matrix);
    }
    if (anyParticles) {
      particlesMesh.instanceMatrix.needsUpdate = true;
    }

    if (!reducedMotion) {
      for (let i = 0; i < cloudCount; i++) {
        const c = cloudOffsets[i];
        c.x += c.speed * dt;
        if (c.x > 65) c.x = -65;
        _dummy.position.set(c.x, c.y, c.z);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        clouds.setMatrixAt(i, _dummy.matrix);
      }
      clouds.instanceMatrix.needsUpdate = true;
    }

    if (mode === 'title') {
      flyoverAngle += dt * (reducedMotion ? 0.04 : 0.16);
      const camR = 27;
      camera.position.set(
        Math.sin(flyoverAngle) * camR,
        14.2,
        Math.cos(flyoverAngle) * camR
      );
      camera.lookAt(0, 1.5, -2);
      tico.body.position.y = Math.sin(elapsed * 3) * 0.12;
      return;
    }

    if (mode === 'playing') {
      const axes = input.getMovementAxes();
      let moveX = axes.x;
      let moveZ = axes.z;

      if (moveX !== 0 || moveZ !== 0) {
        clickTarget = null;
        clickRing.visible = false;
      } else if (clickTarget) {
        const dx = clickTarget.x - playerX;
        const dz = clickTarget.z - playerZ;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.35) {
          clickTarget = null;
          clickRing.visible = false;
        } else {
          moveX = dx / dist;
          moveZ = dz / dist;
        }
      }

      const speed = 7.6;
      const len = Math.hypot(moveX, moveZ);
      const isMoving = len > 0.05;

      if (isMoving) {
        const nx = moveX / len;
        const nz = moveZ / len;
        const nextPos = clampToWalkable(
          playerX,
          playerZ,
          playerX + nx * speed * dt,
          playerZ + nz * speed * dt
        );
        const movedDist = Math.hypot(nextPos.x - playerX, nextPos.z - playerZ);
        playerX = nextPos.x;
        playerZ = nextPos.z;

        const targetYaw = Math.atan2(nx, nz);
        let diff = targetYaw - playerYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        playerYaw += diff * (1 - Math.exp(-12 * dt));

        walkCycle += movedDist * 2.8;
        stepSoundTimer += dt;
        stepDustTimer += dt;
        if (stepSoundTimer > 0.28 && playerY <= 0.01) {
          stepSoundTimer = 0;
          audioManager.playStep();
        }
        if (stepDustTimer > 0.22 && playerY <= 0.01 && !reducedMotion) {
          stepDustTimer = 0;
          spawnParticles(playerX, 0.15, playerZ, 2, 0xe2e8f0);
        }
      } else {
        walkCycle = THREE.MathUtils.damp(walkCycle, Math.round(walkCycle / Math.PI) * Math.PI, 8, dt);
      }

      if (input.consumeJustPressed('Space') && playerY <= 0.01) {
        playerVy = 8.4;
        squashY = 1.18;
        spawnParticles(playerX, 0.2, playerZ, 6, 0x38bdf8);
        audioManager.playJump();
      }
      if (playerY > 0 || playerVy > 0) {
        playerVy -= 22 * dt;
        playerY += playerVy * dt;
        if (playerY <= 0) {
          playerY = 0;
          playerVy = 0;
          squashY = 0.82;
          spawnParticles(playerX, 0.2, playerZ, 5, 0x4ade80);
        }
      }
      squashY = THREE.MathUtils.damp(squashY, 1, 14, dt);

      hero.group.position.set(playerX, playerY, playerZ);
      hero.group.rotation.y = playerYaw;
      hero.group.scale.set(1 / Math.sqrt(squashY), squashY, 1 / Math.sqrt(squashY));

      const swing = isMoving ? Math.sin(walkCycle) * 0.55 : 0;
      hero.leftLeg.rotation.x = swing;
      hero.rightLeg.rotation.x = -swing;
      hero.leftArm.rotation.x = -swing * 0.7;
      hero.rightArm.rotation.x = swing * 0.7;

      if (clickRing.visible) {
        const s = 1 + Math.sin(elapsed * 6) * 0.14;
        clickRing.scale.setScalar(s);
      }

      // Tico mascot guides toward near portal or follows hero + modular 3D gestures
      let ticoGoalX = playerX + Math.cos(playerYaw) * 1.9 - Math.sin(playerYaw) * 1.1;
      let ticoGoalZ = playerZ - Math.sin(playerYaw) * 1.9 - Math.cos(playerYaw) * 1.1;
      if (nearPortalId) {
        const np = portalCrystals.find((p) => p.id === nearPortalId);
        if (np) {
          ticoGoalX = np.x * 0.92;
          ticoGoalZ = np.z * 0.92;
        }
      }
      tico.group.position.x = THREE.MathUtils.damp(tico.group.position.x, ticoGoalX, 3.8, dt);
      tico.group.position.z = THREE.MathUtils.damp(tico.group.position.z, ticoGoalZ, 3.8, dt);
      tico.group.lookAt(playerX, 0.8, playerZ);

      if (ticoGestureTimer > 0) {
        ticoGestureTimer = Math.max(0, ticoGestureTimer - dt);
        if (ticoGestureTimer === 0) {
          activeTicoGesture = 'idle';
        }
      }

      if (activeTicoGesture === 'celebrate' && !reducedMotion) {
        tico.body.position.y = Math.abs(Math.sin(elapsed * 8.5)) * 0.68;
        tico.body.rotation.y += dt * 5.2;
        tico.leftWing.rotation.z = 1.05 + Math.sin(elapsed * 14) * 0.35;
        tico.rightWing.rotation.z = -1.05 - Math.sin(elapsed * 14) * 0.35;
        tico.head.rotation.x = Math.sin(elapsed * 10) * 0.16;
        tico.head.rotation.z = 0;
        tico.tailGroup.rotation.y = Math.sin(elapsed * 15) * 0.45;
        hero.leftArm.rotation.z = -1.15 + Math.sin(elapsed * 10) * 0.2;
        hero.rightArm.rotation.z = 1.15 - Math.sin(elapsed * 10) * 0.2;
        hero.headGroup.rotation.x = Math.sin(elapsed * 8) * 0.08;

        ticoSparkleTimer += dt;
        if (ticoSparkleTimer > 0.32) {
          ticoSparkleTimer = 0;
          spawnParticles(tico.group.position.x, 1.4, tico.group.position.z, 5, 0xfacc15);
        }
      } else if (activeTicoGesture === 'cheer' && !reducedMotion) {
        tico.body.position.y = Math.abs(Math.sin(elapsed * 7.2)) * 0.44;
        tico.body.rotation.y = THREE.MathUtils.damp(tico.body.rotation.y, 0, 10, dt);
        tico.leftWing.rotation.z = 0.72 + Math.sin(elapsed * 12) * 0.32;
        tico.rightWing.rotation.z = -0.72 - Math.sin(elapsed * 12) * 0.32;
        tico.head.rotation.z = Math.sin(elapsed * 8) * 0.16;
        tico.head.rotation.x = 0;
        tico.tailGroup.rotation.y = Math.sin(elapsed * 12) * 0.35;
        hero.leftArm.rotation.z = THREE.MathUtils.damp(hero.leftArm.rotation.z, 0, 10, dt);
        hero.rightArm.rotation.z = THREE.MathUtils.damp(hero.rightArm.rotation.z, 0, 10, dt);
        hero.headGroup.rotation.x = THREE.MathUtils.damp(hero.headGroup.rotation.x, 0, 10, dt);
      } else if (activeTicoGesture === 'encourage' && !reducedMotion) {
        tico.body.position.y = Math.abs(Math.sin(elapsed * 5.2)) * 0.24;
        tico.body.rotation.y = THREE.MathUtils.damp(tico.body.rotation.y, 0, 10, dt);
        tico.leftWing.rotation.z = 0.25 + Math.sin(elapsed * 6) * 0.15;
        tico.rightWing.rotation.z = -0.85 - Math.sin(elapsed * 9) * 0.35;
        tico.head.rotation.z = 0.16;
        tico.head.rotation.x = Math.sin(elapsed * 4) * 0.08;
        tico.tailGroup.rotation.y = Math.sin(elapsed * 8) * 0.25;
        hero.leftArm.rotation.z = THREE.MathUtils.damp(hero.leftArm.rotation.z, 0, 10, dt);
        hero.rightArm.rotation.z = THREE.MathUtils.damp(hero.rightArm.rotation.z, 0, 10, dt);
        hero.headGroup.rotation.x = THREE.MathUtils.damp(hero.headGroup.rotation.x, 0, 10, dt);
      } else {
        tico.body.position.y = Math.abs(Math.sin(elapsed * 4.5)) * 0.18;
        tico.body.rotation.y = THREE.MathUtils.damp(tico.body.rotation.y, 0, 10, dt);
        tico.leftWing.rotation.z = 0.2 + Math.sin(elapsed * 7) * 0.25;
        tico.rightWing.rotation.z = -0.2 - Math.sin(elapsed * 7) * 0.25;
        tico.head.rotation.x = THREE.MathUtils.damp(tico.head.rotation.x, 0, 8, dt);
        tico.head.rotation.z = THREE.MathUtils.damp(tico.head.rotation.z, Math.sin(elapsed * 2) * 0.05, 8, dt);
        tico.tailGroup.rotation.y = Math.sin(elapsed * 5) * 0.15;
        hero.leftArm.rotation.z = THREE.MathUtils.damp(hero.leftArm.rotation.z, 0, 10, dt);
        hero.rightArm.rotation.z = THREE.MathUtils.damp(hero.rightArm.rotation.z, 0, 10, dt);
        hero.headGroup.rotation.x = THREE.MathUtils.damp(hero.headGroup.rotation.x, 0, 10, dt);
      }

      const isl = getIslandAt(playerX, playerZ);
      if (isl.id !== currentIslandId) {
        currentIslandId = isl.id;
        callbacks.onIslandChange(isl.id);
      }

      const portalState = resolvePortalInteraction(playerX, playerZ, enteredPortalId);
      enteredPortalId = portalState.nextEnteredId;

      if (portalState.nearPortalId !== nearPortalId) {
        nearPortalId = portalState.nearPortalId;
        callbacks.onNearPortal(portalState.nearPortalId);
        if (portalState.nearPortalId) {
          activeTicoGesture = 'encourage';
          ticoGestureTimer = 2.0;
          if (portalState.nearPortalId === 'infinite') {
            spawnParticles(INFINITE_SPOT.x, 1.5, INFINITE_SPOT.z, 8, INFINITE_SPOT.accentHex);
          } else {
            const pc = portalCrystals.find((p) => p.id === portalState.nearPortalId);
            if (pc) spawnParticles(pc.x, 1.5, pc.z, 8, 0xfacc15);
          }
        }
      }

      if (portalState.triggerEnterId) {
        clickTarget = null;
        clickRing.visible = false;
        input.clearEdges();
        if (portalState.triggerEnterId === 'infinite') {
          spawnParticles(INFINITE_SPOT.x, 1.8, INFINITE_SPOT.z, 12, INFINITE_SPOT.accentHex);
        } else {
          const pc = portalCrystals.find((p) => p.id === portalState.triggerEnterId);
          if (pc) spawnParticles(pc.x, 1.8, pc.z, 12, 0x38bdf8);
        }
        audioManager.playClick();
        callbacks.onActivatePortal(portalState.triggerEnterId);
      } else if (nearPortalId && input.consumeJustPressed('Enter')) {
        callbacks.onActivatePortal(nearPortalId);
      }

      _camPos.set(playerX, playerY + 11.2, playerZ + 15.2);
      _camTarget.set(playerX, playerY + 1.2, playerZ - 1.5);
      camera.position.lerp(_camPos, 1 - Math.exp(-6.5 * dt));
      _vec3.copy(_camTarget);
      camera.lookAt(_vec3);
    }

    input.clearEdges();
  }

  function tick() {
    if (disposed) return;
    const now = performance.now();
    const rawDt = (now - lastTime) / 1000;
    lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    stepSimulation(dt);
    renderer.render(scene, camera);

    fpsAccumulator += rawDt;
    fpsFrames += 1;
    if (fpsAccumulator >= 0.6) {
      const avgFps = Math.round(fpsFrames / fpsAccumulator);
      if (!isSoftwareGl && qualityPreset === 'auto' && !autoDowngraded && avgFps < 36) {
        lowFpsStreak += 1;
        if (lowFpsStreak >= 3) {
          autoDowngraded = true;
          currentQuality = resolveQuality(qualityPreset, isSoftwareGl, autoDowngraded);
          renderer.setPixelRatio(currentQuality.pixelRatio);
        }
      } else {
        lowFpsStreak = 0;
      }
      callbacks.onFpsUpdate(avgFps, renderer.info.render.calls, autoDowngraded);
      fpsAccumulator = 0;
      fpsFrames = 0;
    }

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }
  }

  stepSimulation(0.016);
  renderer.render(scene, camera);
  if (isSoftwareGl) {
    afterDraw(tick);
  } else {
    frameId = requestAnimationFrame(tick);
  }

  return {
    setMode(nextMode) {
      mode = nextMode;
      input.setEnabled(nextMode === 'playing');
      if (nextMode !== 'playing') {
        clickTarget = null;
        clickRing.visible = false;
      }
      if (nextMode === 'playing') {
        camera.position.set(playerX, playerY + 11.2, playerZ + 15.2);
        camera.lookAt(playerX, playerY + 1.2, playerZ - 1.5);
      }
    },
    setQuality(preset) {
      qualityPreset = preset;
      currentQuality = resolveQuality(preset, isSoftwareGl, autoDowngraded);
      renderer.setPixelRatio(currentQuality.pixelRatio);
      flowers.count = currentQuality.level === 'low' ? Math.min(28, fIdx) : fIdx;
      clouds.count = currentQuality.level === 'low' ? 6 : cloudCount;
    },
    setReducedMotion(reduced) {
      reducedMotion = reduced;
    },
    setRecommendedIsland(islandId) {
      recommendedIslandId = islandId;
    },
    setUnlockedIslands(unlocked) {
      unlockedIslands = { ...unlocked };
      syncPortalUnlockVisuals();
    },
    updateAvatar(avatar) {
      hero.updateAppearance(avatar);
    },
    teleportToIsland(islandId) {
      const sp = getSpawnForIsland(islandId);
      playerX = sp.x;
      playerZ = sp.z;
      playerYaw = sp.yaw;
      playerY = 0;
      playerVy = 0;
      clickTarget = null;
      clickRing.visible = false;
      enteredPortalId = null;
      currentIslandId = islandId;
      callbacks.onIslandChange(islandId);
      hero.group.position.set(playerX, 0, playerZ);
      hero.group.rotation.y = playerYaw;
      spawnParticles(playerX, 0.8, playerZ, 8, 0x38bdf8);
      camera.position.set(playerX, 11.2, playerZ + 15.2);
      camera.lookAt(playerX, 1.2, playerZ - 1.5);
    },
    triggerTicoGesture(gesture, durationSec = 2.6) {
      activeTicoGesture = gesture;
      ticoGestureTimer = gesture === 'idle' ? 0 : durationSec;
      ticoSparkleTimer = 0;
      if (gesture === 'celebrate') {
        spawnParticles(tico.group.position.x, 1.2, tico.group.position.z, 16, 0xfacc15);
        spawnParticles(playerX, 1.4, playerZ, 12, 0x38bdf8);
      } else if (gesture === 'cheer') {
        spawnParticles(tico.group.position.x, 1.1, tico.group.position.z, 10, 0x22c55e);
      }
    },
    getDrawCalls() {
      return renderer.info.render.calls;
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      input.detach();
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      envTex.dispose();
      disposePalette();
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
    },
  };
}
