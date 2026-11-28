import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyMissionReward,
  createDefaultSaveProfile,
  loadSaveProfile,
  persistSaveProfile,
  purchaseOrEquipCosmetic,
  resetSaveProfile,
  type StorageLike,
} from './save';

class MemoryStorage implements StorageLike {
  private data = new Map<string, string>();
  getItem(key: string) {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.data.set(key, value);
  }
  removeItem(key: string) {
    this.data.delete(key);
  }
}

test('save profile persists rewards and reloads intact', () => {
  const store = new MemoryStorage();
  let profile = createDefaultSaveProfile('5-6', 'Luma');
  profile = applyMissionReward(profile, {
    skillId: 'mouse_move_click',
    minigameId: 'mouse_balloons',
    stars: 3,
    coins: 12,
    stickerId: 'sticker_balloon',
  });

  persistSaveProfile(profile, store);
  const reloaded = loadSaveProfile(store);

  assert.equal(reloaded.playerName, 'Luma');
  assert.equal(reloaded.stars, 3);
  assert.equal(reloaded.coins, 12);
  assert.deepEqual(reloaded.unlockedStickers, ['sticker_balloon']);
  assert.equal(reloaded.skills.mouse_move_click.starsEarned, 3);
});

test('cosmetic purchase deducts coins once and allows re-equipping for free', () => {
  let profile = createDefaultSaveProfile('5-6');
  profile = { ...profile, coins: 10 };

  const cap = { id: 'hat_cap', type: 'hat' as const, value: 'cap', cost: 5 };
  const first = purchaseOrEquipCosmetic(profile, cap);
  assert.equal(first.success, true);
  assert.equal(first.profile.coins, 5);
  assert.equal(first.profile.avatar.hatId, 'cap');

  // Re-equipping does not charge again
  const second = purchaseOrEquipCosmetic(first.profile, cap);
  assert.equal(second.success, true);
  assert.equal(second.profile.coins, 5);

  // Too expensive fails cleanly
  const crown = { id: 'hat_crown', type: 'hat' as const, value: 'crown', cost: 20 };
  const third = purchaseOrEquipCosmetic(second.profile, crown);
  assert.equal(third.success, false);
  assert.equal(third.profile.coins, 5);
});

test('resetSaveProfile clears progress back to zero', () => {
  const store = new MemoryStorage();
  const profile = applyMissionReward(createDefaultSaveProfile('10-12', 'Beto'), {
    skillId: 'words_abnt2',
    minigameId: 'words_animals',
    stars: 4,
    coins: 20,
  });
  persistSaveProfile(profile, store);

  const reset = resetSaveProfile(store);
  assert.equal(reset.stars, 0);
  assert.equal(reset.coins, 0);
  assert.deepEqual(reset.completedMinigames, []);
});
