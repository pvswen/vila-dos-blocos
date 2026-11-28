import type { IslandId } from '../learning/types';

export interface IslandDef {
  id: IslandId;
  name: string;
  shortName: string;
  emoji: string;
  subtitle: string;
  x: number;
  z: number;
  radius: number;
  color: string;
  accentHex: number;
  portalX: number;
  portalZ: number;
  angleRad: number;
}

const RING_DIST = 37;
const PORTAL_OFFSET = 2.5;

function makeRingIsland(
  id: Exclude<IslandId, 'hub'>,
  name: string,
  shortName: string,
  emoji: string,
  subtitle: string,
  deg: number,
  color: string,
  accentHex: number
): IslandDef {
  const rad = (deg * Math.PI) / 180;
  const x = Math.round(Math.cos(rad) * RING_DIST * 100) / 100;
  const z = Math.round(Math.sin(rad) * RING_DIST * 100) / 100;
  const portalX = Math.round(Math.cos(rad) * (RING_DIST + PORTAL_OFFSET) * 100) / 100;
  const portalZ = Math.round(Math.sin(rad) * (RING_DIST + PORTAL_OFFSET) * 100) / 100;
  return {
    id,
    name,
    shortName,
    emoji,
    subtitle,
    x,
    z,
    radius: 12.5,
    color,
    accentHex,
    portalX,
    portalZ,
    angleRad: rad,
  };
}

export const ISLANDS: IslandDef[] = [
  {
    id: 'hub',
    name: 'Vila Central',
    shortName: 'Vila',
    emoji: '🏠',
    subtitle: 'Sua casinha e amigos',
    x: 0,
    z: 0,
    radius: 16,
    color: '#22c55e',
    accentHex: 0x22c55e,
    portalX: 0,
    portalZ: 0,
    angleRad: 0,
  },
  makeRingIsland('mouse', 'Ilha do Mouse', 'Mouse', '🖱️', 'Clicar, arrastar e rolar', -90, '#38bdf8', 0x38bdf8),
  makeRingIsland('numbers', 'Ilha dos Números', 'Números', '🔢', 'Contar, digitar e somar', -38.5, '#10b981', 0x10b981),
  makeRingIsland('letters', 'Ilha das Letras', 'Letras', '⌨️', 'Teclas, letras e números', 13, '#f59e0b', 0xf59e0b),
  makeRingIsland('words', 'Ilha das Palavras', 'Palavras', '🦁', 'Sílabas, acentos e bichos', 64.5, '#ec4899', 0xec4899),
  makeRingIsland('stories', 'Ilha das Histórias', 'Histórias', '📖', 'Frases e Ctrl+C / Ctrl+V', 116, '#8b5cf6', 0x8b5cf6),
  makeRingIsland('logic', 'Ilha da Lógica', 'Lógica', '🧩', 'Padrões e sequências lógicas', 167.5, '#06b6d4', 0x06b6d4),
  makeRingIsland('music', 'Ilha dos Sons', 'Sons', '🎵', 'Teclas musicais e ritmo', -141, '#ef4444', 0xef4444),
];

export const BRIDGE_HALF_WIDTH = 2.4;

export const INFINITE_SPOT = {
  id: 'infinite' as const,
  name: 'Modo Infinito',
  x: 6.8,
  z: 5.4,
  accentHex: 0x8b5cf6,
};

export type PortalTargetId = IslandId | 'infinite';

const OBSTACLES: Array<{ x: number; z: number; r: number }> = [
  { x: 0, z: 0, r: 3.1 }, // Central fountain
];

/**
 * Checks whether world coordinates (x, z) are on any island or connecting radial bridge.
 */
export function isWalkable(x: number, z: number): boolean {
  for (const obs of OBSTACLES) {
    const dx = x - obs.x;
    const dz = z - obs.z;
    if (dx * dx + dz * dz < obs.r * obs.r) {
      return false;
    }
  }
  for (const isl of ISLANDS) {
    const dx = x - isl.x;
    const dz = z - isl.z;
    if (dx * dx + dz * dz <= (isl.radius - 0.8) * (isl.radius - 0.8)) {
      return true;
    }
  }
  // Radial bridges from hub (14.5) to each outer island (26.5)
  for (const isl of ISLANDS) {
    if (isl.id === 'hub') continue;
    const ux = Math.cos(isl.angleRad);
    const uz = Math.sin(isl.angleRad);
    const along = x * ux + z * uz;
    const perp = Math.abs(-x * uz + z * ux);
    if (along >= 14.0 && along <= 26.5 && perp <= BRIDGE_HALF_WIDTH) {
      return true;
    }
  }
  return false;
}

/**
 * Resolves movement with gentle sliding along island edges and obstacles.
 */
export function clampToWalkable(
  prevX: number,
  prevZ: number,
  nextX: number,
  nextZ: number
): { x: number; z: number } {
  if (isWalkable(nextX, nextZ)) {
    return { x: nextX, z: nextZ };
  }
  if (isWalkable(nextX, prevZ)) {
    return { x: nextX, z: prevZ };
  }
  if (isWalkable(prevX, nextZ)) {
    return { x: prevX, z: nextZ };
  }
  for (const obs of OBSTACLES) {
    const dx = nextX - obs.x;
    const dz = nextZ - obs.z;
    const dist = Math.hypot(dx, dz);
    if (dist < obs.r && dist > 0.001) {
      const pushX = obs.x + (dx / dist) * (obs.r + 0.05);
      const pushZ = obs.z + (dz / dist) * (obs.r + 0.05);
      if (isWalkable(pushX, pushZ)) {
        return { x: pushX, z: pushZ };
      }
    }
  }
  return { x: prevX, z: prevZ };
}

export function getIslandAt(x: number, z: number): IslandDef {
  let closest = ISLANDS[0];
  let bestDist = Infinity;
  for (const isl of ISLANDS) {
    const d = Math.hypot(x - isl.x, z - isl.z);
    if (d < bestDist) {
      bestDist = d;
      closest = isl;
    }
  }
  return closest;
}

export function getSpawnForIsland(islandId: IslandId): { x: number; z: number; yaw: number } {
  if (islandId === 'hub') {
    return { x: 0, z: 5.5, yaw: Math.PI };
  }
  const isl = ISLANDS.find((i) => i.id === islandId) || ISLANDS[1];
  const ux = Math.cos(isl.angleRad);
  const uz = Math.sin(isl.angleRad);
  // Spawn near the bridge arrival edge facing the island's portal
  const dist = RING_DIST - 7.5;
  return {
    x: ux * dist,
    z: uz * dist,
    yaw: Math.atan2(ux, uz),
  };
}

export const PORTAL_NEAR_RADIUS = 3.6;
export const PORTAL_ENTER_RADIUS = 2.15;
export const PORTAL_EXIT_RADIUS = 2.85;

/**
 * Pure proximity/entry resolver for island portals and the central Modo Infinito point.
 * Triggers once when walking inside PORTAL_ENTER_RADIUS and resets only after leaving PORTAL_EXIT_RADIUS.
 */
export function resolvePortalInteraction(
  playerX: number,
  playerZ: number,
  prevEnteredId: PortalTargetId | null
): { nearPortalId: PortalTargetId | null; triggerEnterId: PortalTargetId | null; nextEnteredId: PortalTargetId | null } {
  let nearPortalId: PortalTargetId | null = null;
  let insidePortalId: PortalTargetId | null = null;

  const spots: Array<{ id: PortalTargetId; x: number; z: number }> = [
    ...ISLANDS.filter((isl) => isl.id !== 'hub').map((isl) => ({
      id: isl.id as PortalTargetId,
      x: isl.portalX,
      z: isl.portalZ,
    })),
    { id: INFINITE_SPOT.id, x: INFINITE_SPOT.x, z: INFINITE_SPOT.z },
  ];

  for (const spot of spots) {
    const dist = Math.hypot(playerX - spot.x, playerZ - spot.z);
    if (dist < PORTAL_NEAR_RADIUS && nearPortalId === null) {
      nearPortalId = spot.id;
    }
    if (dist < PORTAL_ENTER_RADIUS) {
      insidePortalId = spot.id;
      nearPortalId = spot.id;
      break;
    }
  }

  if (insidePortalId) {
    return {
      nearPortalId,
      triggerEnterId: insidePortalId !== prevEnteredId ? insidePortalId : null,
      nextEnteredId: insidePortalId,
    };
  }

  let nextEnteredId: PortalTargetId | null = null;
  if (prevEnteredId && prevEnteredId !== 'hub') {
    const prevSpot = spots.find((s) => s.id === prevEnteredId);
    if (prevSpot && Math.hypot(playerX - prevSpot.x, playerZ - prevSpot.z) <= PORTAL_EXIT_RADIUS) {
      nextEnteredId = prevEnteredId;
    }
  }

  return { nearPortalId, triggerEnterId: null, nextEnteredId };
}
