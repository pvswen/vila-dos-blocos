import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampToWalkable,
  getIslandAt,
  getSpawnForIsland,
  INFINITE_SPOT,
  ISLANDS,
  isWalkable,
  resolvePortalInteraction,
} from './worldLayout';

test('all 8 islands and radial bridges are walkable', () => {
  assert.equal(ISLANDS.length, 8);
  for (const isl of ISLANDS) {
    if (isl.id === 'hub') {
      assert.equal(isWalkable(0, 5.5), true);
      assert.equal(isWalkable(0, 0), false); // fountain center
    } else {
      assert.equal(isWalkable(isl.x, isl.z), true);
      // Midpoint of each radial bridge (distance 19.5)
      const midX = Math.cos(isl.angleRad) * 19.5;
      const midZ = Math.sin(isl.angleRad) * 19.5;
      assert.equal(isWalkable(midX, midZ), true, `Bridge to ${isl.id} should be walkable`);
    }
  }
  // Deep water outside islands
  assert.equal(isWalkable(55, 55), false);
});

test('spawn points are walkable and map to their island', () => {
  for (const isl of ISLANDS) {
    const sp = getSpawnForIsland(isl.id);
    assert.equal(isWalkable(sp.x, sp.z), true);
    assert.equal(getIslandAt(sp.x, sp.z).id, isl.id);
  }
});

test('clampToWalkable slides smoothly instead of stepping into water', () => {
  const res = clampToWalkable(0, 10, 0, 100);
  assert.equal(isWalkable(res.x, res.z), true);
});

test('resolvePortalInteraction triggers once on entering portal and resets after walking away', () => {
  const mouse = ISLANDS.find((i) => i.id === 'mouse')!;

  // Far away -> nothing
  const far = resolvePortalInteraction(0, 5.5, null);
  assert.equal(far.nearPortalId, null);
  assert.equal(far.triggerEnterId, null);
  assert.equal(far.nextEnteredId, null);

  // Near portal (3.0 units away) -> near only, does not auto-start yet
  const near = resolvePortalInteraction(mouse.portalX, mouse.portalZ + 3.0, null);
  assert.equal(near.nearPortalId, 'mouse');
  assert.equal(near.triggerEnterId, null);

  // Inside portal (0.5 units away) -> triggers once
  const inside1 = resolvePortalInteraction(mouse.portalX, mouse.portalZ + 0.5, null);
  assert.equal(inside1.nearPortalId, 'mouse');
  assert.equal(inside1.triggerEnterId, 'mouse');
  assert.equal(inside1.nextEnteredId, 'mouse');

  // Staying inside does not re-trigger
  const inside2 = resolvePortalInteraction(mouse.portalX, mouse.portalZ + 0.6, inside1.nextEnteredId);
  assert.equal(inside2.triggerEnterId, null);
  assert.equal(inside2.nextEnteredId, 'mouse');

  // Hysteresis zone (2.5 units away) keeps entered state until > 2.85
  const edge = resolvePortalInteraction(mouse.portalX, mouse.portalZ + 2.5, inside2.nextEnteredId);
  assert.equal(edge.triggerEnterId, null);
  assert.equal(edge.nextEnteredId, 'mouse');

  // Walking outside (> 2.85) resets so player can re-enter later
  const outside = resolvePortalInteraction(mouse.portalX, mouse.portalZ + 3.2, edge.nextEnteredId);
  assert.equal(outside.nextEnteredId, null);
  const reenter = resolvePortalInteraction(mouse.portalX, mouse.portalZ + 0.4, outside.nextEnteredId);
  assert.equal(reenter.triggerEnterId, 'mouse');
});

test('central island bridge approach is clear and Modo Infinito spot works', () => {
  // Old house spot in front of Music bridge is now clear and walkable
  assert.equal(isWalkable(-7.5, -7.5), true);

  // Modo Infinito spot is walkable and maps to hub
  assert.equal(isWalkable(INFINITE_SPOT.x, INFINITE_SPOT.z), true);
  assert.equal(getIslandAt(INFINITE_SPOT.x, INFINITE_SPOT.z).id, 'hub');

  // Entering Modo Infinito triggers 'infinite'
  const near = resolvePortalInteraction(INFINITE_SPOT.x + 2.6, INFINITE_SPOT.z, null);
  assert.equal(near.nearPortalId, 'infinite');
  assert.equal(near.triggerEnterId, null);

  const inside = resolvePortalInteraction(INFINITE_SPOT.x, INFINITE_SPOT.z, null);
  assert.equal(inside.triggerEnterId, 'infinite');
  assert.equal(inside.nextEnteredId, 'infinite');
});
