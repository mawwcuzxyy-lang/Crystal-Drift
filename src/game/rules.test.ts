import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BUFF_CATALOG,
  GAME_CONSTANTS,
  addBuffStack,
  advanceCombo,
  applyBuffToStats,
  applyDefense,
  applyPlayerDamage,
  buildRecoveredProgressFromCareer,
  clampPlayerToBounds,
  computeBossMaxHp,
  computeCrystalPoints,
  computeDamageHit,
  computeDifficulty,
  computeSafeEscapeVector,
  computeStageGoal,
  computeWorldBounds,
  createInitialCareerStats,
  createInitialPlayer,
  createInitialPlayerStats,
  decayCombo,
  ENEMY_TIER_ROSTER,
  getBaseHazardHp,
  getBossDefense,
  getBossEvolutionTier,
  getBossNameForStage,
  getEnemyDamage,
  getEnemyDefense,
  getEnemyTierForStage,
  getTierSpawnWeights,
  isBossStage,
  isNearMiss,
  mapClientToStage,
  pickBuffChoices,
  selectCrystalKind,
  selectHazardKind,
  shouldDropHeartOrb,
  triggerPlayerDash,
} from './rules';

test('boss triggers strictly every 5 stages', () => {
  assert.equal(isBossStage(1), false);
  assert.equal(isBossStage(4), false);
  assert.equal(isBossStage(5), true);
  assert.equal(isBossStage(6), false);
  assert.equal(isBossStage(10), true);
  assert.equal(isBossStage(15), true);
  assert.equal(computeStageGoal(5), 1);
  assert.ok(computeStageGoal(1) >= 6);
  assert.ok(computeStageGoal(4) > computeStageGoal(1));
  assert.ok(computeBossMaxHp(10) > computeBossMaxHp(5));
});

test('difficulty ramps across spawn interval, speeds, hp, and hazard count', () => {
  const early = computeDifficulty(1, 0);
  const mid = computeDifficulty(4, 45);
  const late = computeDifficulty(9, 120);

  assert.ok(early.hazardInterval > mid.hazardInterval);
  assert.ok(mid.hazardInterval > late.hazardInterval);
  assert.ok(early.stalactiteSpeed < late.stalactiteSpeed);
  assert.ok(early.maxActiveHazards < late.maxActiveHazards);
  assert.ok(getBaseHazardHp('drone', 6) > getBaseHazardHp('drone', 1));
});

test('buff cards stack stats cleanly and respect max stack filtering', () => {
  const bounds = computeWorldBounds(1280, 720);
  const player = createInitialPlayer(bounds);
  let stats = createInitialPlayerStats();

  stats = applyBuffToStats(stats, 'multishot', player);
  stats = applyBuffToStats(stats, 'firerate', player);
  stats = applyBuffToStats(stats, 'damage', player);
  stats = applyBuffToStats(stats, 'turbo', player);
  stats = applyBuffToStats(stats, 'assistant', player);
  stats = applyBuffToStats(stats, 'shield_hp', player);

  assert.equal(stats.projectiles, 2);
  assert.ok(stats.fireRate > 4.0);
  assert.ok(stats.damage > 14);
  assert.ok(stats.moveSpeedMult > 1.0);
  assert.ok(player.dashMaxCooldown < GAME_CONSTANTS.DASH_COOLDOWN);
  assert.equal(stats.assistantLevel, 2);
  assert.equal(player.shieldActive, true);
  assert.equal(player.maxHp, 125);

  const stacks = addBuffStack(addBuffStack([], 'multishot'), 'multishot');
  assert.equal(stacks[0].stacks, 2);

  const choices = pickBuffChoices([{ id: 'multishot', stacks: 3 }], 3);
  assert.equal(choices.length, 3);
  assert.equal(choices.some((c) => c.id === 'multishot'), false);
  const uniqueIds = new Set(choices.map((c) => c.id));
  assert.equal(uniqueIds.size, 3);
});

test('auto-attack crit math doubles damage when roll is under critChance', () => {
  const normal = computeDamageHit(20, 0.25, 0.6);
  assert.equal(normal.isCrit, false);
  assert.equal(normal.damage, 20);

  const crit = computeDamageHit(20, 0.25, 0.1);
  assert.equal(crit.isCrit, true);
  assert.equal(crit.damage, 40);
});

test('opening seconds only spawn approachable stalactites', () => {
  const diff = computeDifficulty(3, 2);
  assert.equal(selectHazardKind(0.01, diff, 2), 'stalactite');
  assert.equal(selectHazardKind(0.95, diff, 3.8), 'stalactite');
});

test('combo advances, caps at max, scales score, and decays cleanly', () => {
  let state = { combo: 0, comboTimer: 0 };
  state = advanceCombo(state.combo, state.comboTimer, 'jade');
  assert.equal(state.combo, 1);
  assert.equal(computeCrystalPoints('jade', state.combo, 1), 10);
  assert.equal(computeCrystalPoints('jade', state.combo, 1.5), 15);

  state = advanceCombo(state.combo, state.comboTimer, 'relic');
  assert.equal(state.combo, 3);
  assert.equal(computeCrystalPoints('relic', state.combo, 1), 90);

  for (let i = 0; i < 6; i++) {
    state = advanceCombo(state.combo, state.comboTimer, 'jade');
  }
  assert.equal(state.combo, GAME_CONSTANTS.COMBO_MAX);

  const expired = decayCombo(state.combo, state.comboTimer, GAME_CONSTANTS.COMBO_WINDOW + 0.1);
  assert.equal(expired.combo, 0);
  assert.equal(expired.comboTimer, 0);
});

test('damage respects dash i-frames, shield absorption, and reachable defeat', () => {
  const bounds = computeWorldBounds(1280, 720);
  const player = createInitialPlayer(bounds);

  assert.equal(triggerPlayerDash(player, 1, 0), true);
  assert.equal(applyPlayerDamage(player).outcome, 'ignored');
  player.dashTimer = 0;
  player.invulnTimer = 0;

  player.shieldActive = true;
  const shieldRes = applyPlayerDamage(player, 15);
  assert.equal(shieldRes.outcome, 'shield_broken');
  assert.equal(player.shieldActive, false);
  assert.equal(player.hp, 100);

  player.invulnTimer = 0;
  assert.equal(applyPlayerDamage(player, 15).outcome, 'damaged');
  assert.equal(player.hp, 85);

  player.invulnTimer = 0;
  assert.equal(applyPlayerDamage(player, 90).outcome, 'defeated');
  assert.equal(player.hp, 0);
});

test('near miss triggers strictly outside collision radius and inside margin', () => {
  assert.equal(isNearMiss(0, 0, 20, 35, 0, 20, 30), false);
  assert.equal(isNearMiss(0, 0, 20, 58, 0, 20, 30), true);
  assert.equal(isNearMiss(0, 0, 20, 120, 0, 20, 30), false);
});

test('crystal selection avoids unnecessary shield when already shielded', () => {
  assert.equal(selectCrystalKind(0.02, true, 3, 3, 12), 'jade');
  assert.equal(selectCrystalKind(0.02, false, 2, 3, 12), 'shield');
  assert.equal(selectCrystalKind(0.9, false, 3, 3, 2), 'relic');
});

test('player stays clamped inside cavern bounds', () => {
  const bounds = computeWorldBounds(1000, 600);
  const player = createInitialPlayer(bounds);
  player.x = -500;
  player.y = 9999;
  player.vx = -200;
  player.vy = 200;
  clampPlayerToBounds(player, bounds);
  assert.ok(player.x >= bounds.marginX + player.radius);
  assert.ok(player.y <= bounds.floorY - player.radius);
  assert.equal(player.vx, 0);
  assert.equal(player.vy, 0);
});

test('mapClientToStage inverts clockwise 90deg auto-landscape rotation accurately', () => {
  // Normal landscape mode passes coordinates straight through
  const direct = mapClientToStage(200, 120, 1280, 720, false);
  assert.equal(direct.x, 200);
  assert.equal(direct.y, 120);

  // Portrait phone 390x844 rotated CW 90deg into 844x390 landscape stage
  const center = mapClientToStage(195, 422, 390, 844, true);
  assert.equal(center.x, 422);
  assert.equal(center.y, 195);

  const stageTopLeft = mapClientToStage(390, 0, 390, 844, true);
  assert.equal(stageTopLeft.x, 0);
  assert.equal(stageTopLeft.y, 0);

  const stageTopRight = mapClientToStage(390, 844, 390, 844, true);
  assert.equal(stageTopRight.x, 844);
  assert.equal(stageTopRight.y, 0);

  const stageBottomLeft = mapClientToStage(0, 0, 390, 844, true);
  assert.equal(stageBottomLeft.x, 0);
  assert.equal(stageBottomLeft.y, 390);
});

test('expanded buff catalog includes 1/1 Master Escape relic and anti-repeat selection', () => {
  assert.ok(BUFF_CATALOG.length >= 18);
  const masterEscape = BUFF_CATALOG.find((b) => b.id === 'master_escape');
  assert.ok(masterEscape);
  assert.equal(masterEscape.maxStacks, 1);

  let stats = createInitialPlayerStats();
  assert.equal(stats.hasMasterEscape, false);
  stats = applyBuffToStats(stats, 'master_escape');
  assert.equal(stats.hasMasterEscape, true);

  const afterOwned = pickBuffChoices([{ id: 'master_escape', stacks: 1 }], 3);
  assert.equal(afterOwned.some((c) => c.id === 'master_escape'), false);

  const recent: Array<'multishot' | 'firerate' | 'damage'> = ['multishot', 'firerate', 'damage'];
  const freshChoices = pickBuffChoices([], 3, () => 0.4, recent);
  for (const r of recent) {
    assert.equal(freshChoices.some((c) => c.id === r), false);
  }
});

test('computeSafeEscapeVector points cleanly away from threat and stays normalized', () => {
  const bounds = computeWorldBounds(844, 390);
  // Threat directly to the right should push player safely left
  const escape = computeSafeEscapeVector(420, 200, [{ x: 470, y: 200 }], bounds);
  assert.ok(escape.dx < -0.9);
  assert.ok(Math.abs(Math.hypot(escape.dx, escape.dy) - 1) < 0.01);

  // Near left wall should push inward even with threat nearby
  const cornerEscape = computeSafeEscapeVector(
    bounds.marginX + 20,
    200,
    [{ x: bounds.marginX + 60, y: 200 }],
    bounds
  );
  assert.ok(Number.isFinite(cornerEscape.dx));
  assert.ok(Math.abs(Math.hypot(cornerEscape.dx, cornerEscape.dy) - 1) < 0.01);
});

test('curated 10 relics and 5s Heart orb drop rate behave cleanly', () => {
  const relics = BUFF_CATALOG.filter((b) => b.rarity === 'relic');
  const standards = BUFF_CATALOG.filter((b) => b.rarity !== 'relic');
  assert.equal(BUFF_CATALOG.length, 30);
  assert.equal(standards.length, 20);
  assert.equal(relics.length, 10);
  assert.equal(GAME_CONSTANTS.HEART_ORB_LIFETIME, 5.0);

  let stats = createInitialPlayerStats();
  stats = applyBuffToStats(stats, 'frost_pulse');
  stats = applyBuffToStats(stats, 'plasma_meteor');
  stats = applyBuffToStats(stats, 'explosive_ko');
  stats = applyBuffToStats(stats, 'bullet_speed');
  stats = applyBuffToStats(stats, 'splash_size');
  stats = applyBuffToStats(stats, 'dash_range');
  stats = applyBuffToStats(stats, 'combo_extender');
  stats = applyBuffToStats(stats, 'armor_plating');
  stats = applyBuffToStats(stats, 'relic_magnet');
  stats = applyBuffToStats(stats, 'spread_control');
  stats = applyBuffToStats(stats, 'drone_damage');
  assert.equal(stats.hasFrostPulse, true);
  assert.equal(stats.hasPlasmaMeteor, true);
  assert.equal(stats.hasExplosiveKo, true);
  assert.ok(stats.projectileSpeedMult > 1.2);
  assert.ok(stats.attackRangeMult > 1.1);
  assert.ok(stats.projectileSizeMult > 1.2);
  assert.ok(stats.dashDurationMult > 1.15);
  assert.ok(stats.comboWindowBonus >= 1.8);
  assert.ok(stats.damageReduction >= 0.12);
  assert.ok(stats.heartDropBonus >= 0.08);
  assert.ok(stats.assistantDamageMult > 1.25);

  // Confirm pickBuffChoices gives at most 1 relic per draw even on low rng
  const drawWithRelic = pickBuffChoices([], 3, () => 0.1);
  assert.equal(drawWithRelic.filter((b) => b.rarity === 'relic').length, 1);
  const drawStandardOnly = pickBuffChoices([], 3, () => 0.8);
  assert.equal(drawStandardOnly.filter((b) => b.rarity === 'relic').length, 0);

  assert.equal(shouldDropHeartOrb(0.12, 2, 3, false), true);
  assert.equal(shouldDropHeartOrb(0.22, 2, 3, false, 0.08), true);
  assert.equal(shouldDropHeartOrb(0.12, 3, 3, false), false);
  assert.equal(shouldDropHeartOrb(0.01, 1, 3, true), false);
});

test('enemy roster escalates across 4 tiers every 5 stages and makes lower tiers rare', () => {
  assert.equal(ENEMY_TIER_ROSTER[1].length, 3);
  assert.equal(ENEMY_TIER_ROSTER[2].length, 3);
  assert.equal(ENEMY_TIER_ROSTER[3].length, 3);
  assert.equal(ENEMY_TIER_ROSTER[4].length, 3);

  assert.equal(getEnemyTierForStage(1), 1);
  assert.equal(getEnemyTierForStage(5), 1);
  assert.equal(getEnemyTierForStage(6), 2);
  assert.equal(getEnemyTierForStage(10), 2);
  assert.equal(getEnemyTierForStage(11), 3);
  assert.equal(getEnemyTierForStage(16), 4);

  const w1 = getTierSpawnWeights(3);
  assert.equal(w1[1], 1);
  assert.equal(w1[2], 0);

  const w2 = getTierSpawnWeights(6);
  assert.ok(w2[1] <= 0.2);
  assert.ok(w2[2] >= 0.8);

  const w3 = getTierSpawnWeights(11);
  assert.ok(w3[1] < 0.1);
  assert.ok(w3[3] >= 0.7);

  const w4 = getTierSpawnWeights(16);
  assert.ok(w4[1] <= 0.05);
  assert.ok(w4[4] >= 0.6);

  // Confirm stage 6 summons Tier 2 enemies for majority rolls and rare Tier 1
  const d6 = computeDifficulty(6, 10);
  assert.equal(ENEMY_TIER_ROSTER[1].includes(selectHazardKind(0.05, d6, 10, 0.5)), true);
  assert.equal(ENEMY_TIER_ROSTER[2].includes(selectHazardKind(0.5, d6, 10, 0.1)), true);
  assert.equal(ENEMY_TIER_ROSTER[2].includes(selectHazardKind(0.5, d6, 10, 0.5)), true);
  assert.equal(ENEMY_TIER_ROSTER[2].includes(selectHazardKind(0.5, d6, 10, 0.9)), true);

  // Confirm stage 16 summons Tier 4 enemies cleanly
  const d16 = computeDifficulty(16, 20);
  assert.equal(ENEMY_TIER_ROSTER[4].includes(selectHazardKind(0.85, d16, 20, 0.1)), true);
  assert.equal(ENEMY_TIER_ROSTER[4].includes(selectHazardKind(0.85, d16, 20, 0.5)), true);
  assert.equal(ENEMY_TIER_ROSTER[4].includes(selectHazardKind(0.85, d16, 20, 0.9)), true);
});

test('HP bar regen, nerfed enemy damage, and assistant buffs work cleanly', () => {
  assert.equal(BUFF_CATALOG.length, 30);
  const bounds = computeWorldBounds(1280, 720);
  const player = createInitialPlayer(bounds);
  assert.equal(player.maxHp, 100);
  assert.equal(player.hp, 100);

  let stats = createInitialPlayerStats();
  stats = applyBuffToStats(stats, 'nano_regen', player);
  stats = applyBuffToStats(stats, 'titan_hull', player);
  stats = applyBuffToStats(stats, 'drone_overclock', player);
  stats = applyBuffToStats(stats, 'drone_medic', player);
  stats = applyBuffToStats(stats, 'drone_wingman', player);

  assert.equal(stats.hpRegenPerSec, 2.5);
  assert.equal(player.maxHp, 150);
  assert.ok(stats.assistantFireRateMult > 1.2);
  assert.ok(stats.assistantDamageMult > 1.15);
  assert.equal(stats.hasDroneMedic, true);
  assert.equal(stats.hasDroneWingman, true);

  // Buffed enemy damage scales steeply across tiers while staying finite
  assert.ok(getEnemyDamage('boss_orb', 1) >= 10);
  assert.ok(getEnemyDamage('stalactite', 1) >= 13);
  assert.ok(getEnemyDamage('dread_sentinel', 31) >= 45);
});

test('6 enemy tiers (18 total), DEF mitigation, and 50-stage boss evolutions work cleanly', () => {
  assert.equal(ENEMY_TIER_ROSTER[5].length, 3);
  assert.equal(ENEMY_TIER_ROSTER[6].length, 3);
  assert.equal(getEnemyTierForStage(21), 5);
  assert.equal(getEnemyTierForStage(31), 6);

  const w5 = getTierSpawnWeights(21);
  assert.ok(w5[5] >= 0.5);
  assert.equal(w5[6], 0);
  const w6 = getTierSpawnWeights(31);
  assert.ok(w6[6] >= 0.5);

  // DEF mitigates incoming player damage cleanly with minimum 1
  assert.equal(applyDefense(100, 0.4), 60);
  assert.equal(applyDefense(1, 0.55), 1);
  assert.ok(getEnemyDefense('dread_sentinel', 31) >= 0.4);
  assert.ok(getBossDefense(50) > getBossDefense(5));

  // Boss evolves visually & nominally every 50 stages
  assert.equal(getBossEvolutionTier(45), 0);
  assert.equal(getBossEvolutionTier(50), 1);
  assert.equal(getBossEvolutionTier(100), 2);
  assert.equal(getBossEvolutionTier(150), 3);
  assert.equal(getBossNameForStage(50), 'ARCHON PRISM-50');
  assert.equal(getBossNameForStage(100), 'SERAPH CORE-100');
  assert.equal(getBossNameForStage(150), 'OVERLORD ASTRAL-150');
  assert.ok(computeBossMaxHp(50) > computeBossMaxHp(45));
});

test('legacy career highestStage recovers a playable checkpoint cleanly', () => {
  const freshCareer = createInitialCareerStats();
  assert.equal(buildRecoveredProgressFromCareer(freshCareer), null);

  const legacyCareer = {
    ...freshCareer,
    highestStage: 18,
    bestScore: 14500,
  };
  const recovered = buildRecoveredProgressFromCareer(legacyCareer);
  assert.ok(recovered !== null);
  assert.equal(recovered.stage, 18);
  assert.ok(recovered.maxHp > GAME_CONSTANTS.PLAYER_MAX_HP);
  assert.ok(recovered.playerStats.damage > createInitialPlayerStats().damage);
  assert.ok(recovered.activeBuffs.length > 0);
  for (const stack of recovered.activeBuffs) {
    const def = BUFF_CATALOG.find((b) => b.id === stack.id);
    assert.ok(def && stack.stacks <= def.maxStacks);
  }
  assert.equal(recovered.bossesDefeated, 3);

  const highRecovered = buildRecoveredProgressFromCareer({
    ...freshCareer,
    highestStage: 141,
    bestScore: 1767604,
  });
  assert.ok(highRecovered !== null);
  assert.equal(highRecovered.stage, 141);
  assert.ok(highRecovered.maxHp >= 400);
  assert.ok(highRecovered.playerStats.damage >= 120);
  assert.equal(highRecovered.playerStats.hasDroneWingman, true);
  assert.equal(highRecovered.playerStats.hasMasterEscape, true);
  assert.equal(highRecovered.bossesDefeated, 28);
});



