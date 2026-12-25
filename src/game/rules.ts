import type {
  ActiveBuffStack,
  BuffDefinition,
  BuffId,
  CareerStats,
  CrystalKind,
  DifficultyProfile,
  EnemyTier,
  HazardKind,
  Player,
  PlayerStats,
  SavedRunProgress,
  WorldBounds,
} from './types';

export const PALETTE = {
  basalt: '#141923',
  basaltDeep: '#0E121A',
  basaltMid: '#1B2331',
  slate: '#263142',
  slateLight: '#475569',
  brass: '#E5A93C',
  brassBright: '#F4CE7A',
  brassDark: '#9E691B',
  jade: '#2DD4BF',
  jadeBright: '#7EE8D9',
  jadeDeep: '#0F766E',
  coral: '#E05A47',
  coralBright: '#F39586',
  coralDeep: '#8C2D23',
  alabaster: '#F2EFE9',
} as const;

export const GAME_CONSTANTS = {
  PLAYER_MAX_HP: 100,
  HEART_ORB_HEAL: 22,
  PLAYER_RADIUS: 22,
  // Snappy, ultra-responsive arcade movement
  PLAYER_ACCEL: 5400,
  PLAYER_MAX_SPEED: 585,
  PLAYER_FRICTION: 13.5,
  PLAYER_TURN_BOOST: 1.55,
  DASH_SPEED: 1040,
  DASH_DURATION: 0.2,
  DASH_COOLDOWN: 1.05,
  MASTER_ESCAPE_COOLDOWN: 5.0,
  MASTER_ESCAPE_TRIGGER_MARGIN: 24,
  HEART_ORB_LIFETIME: 5.0,
  DASH_MAGNET_RADIUS: 220,
  NORMAL_MAGNET_RADIUS: 96,
  AUTO_ATTACK_RANGE: 760,
  PROJECTILE_SPEED: 940,
  COMPANION_PROJECTILE_SPEED: 860,
  INVULN_AFTER_HIT: 1.45,
  HURT_FLASH_DURATION: 0.08,
  COMBO_MAX: 6,
  COMBO_WINDOW: 4.0,
  NEAR_MISS_MARGIN: 34,
  NEAR_MISS_BONUS: 15,
  HITSTOP_HURT: 0.06,
  HITSTOP_SHIELD: 0.045,
  HITSTOP_RELIC: 0.025,
  HITSTOP_BOSS_KO: 0.14,
  BOSS_INTERVAL: 5,
  MAX_DT: 0.05,
  FLOOR_HEIGHT_RATIO: 0.11,
  CEILING_HEIGHT_RATIO: 0.08,
} as const;

export const CRYSTAL_BASE_POINTS: Record<CrystalKind, number> = {
  jade: 10,
  relic: 30,
  shield: 15,
  heart: 25,
};

export const BUFF_CATALOG: BuffDefinition[] = [
  {
    id: 'multishot',
    name: 'Tembakan Kembar',
    tag: 'SERANGAN',
    description: '+1 proyektil tambahan setiap tembakan otomatis DRILL-09.',
    accent: 'brass',
    maxStacks: 3,
  },
  {
    id: 'firerate',
    name: 'Overclock Meriam',
    tag: 'TEMPO',
    description: '+28% kecepatan tembak otomatis untuk membersihkan musuh lebih cepat.',
    accent: 'jade',
    maxStacks: 4,
  },
  {
    id: 'damage',
    name: 'Lensa Plasma',
    tag: 'DAYA',
    description: '+35% damage setiap proyektil dan +20% daya serang asisten.',
    accent: 'coral',
    maxStacks: 5,
  },
  {
    id: 'turbo',
    name: 'Reaktor Turbo',
    tag: 'MOBILITAS',
    description: '+14% kecepatan gerak dan -16% waktu isi ulang Pulse Dash.',
    accent: 'jade',
    maxStacks: 3,
  },
  {
    id: 'shield_hp',
    name: 'Perisai Kuantum',
    tag: 'KETAHANAN',
    description: 'Aktifkan perisai energi, +25 Maks HP, dan pulihkan +25 HP seketika.',
    accent: 'jade',
    maxStacks: 3,
  },
  {
    id: 'assistant',
    name: 'Upgrade BIT-01',
    tag: 'ASISTEN',
    description: 'Tingkatkan drone asisten: tembakan lebih cepat & multi-bolt.',
    accent: 'brass',
    maxStacks: 3,
  },
  {
    id: 'pierce',
    name: 'Peluru Tembus',
    tag: 'SERANGAN',
    description: 'Proyektil plasma menembus +1 target sebelum hancur.',
    accent: 'coral',
    maxStacks: 3,
  },
  {
    id: 'magnet_score',
    name: 'Magnet Inti',
    tag: 'ENERGI',
    description: '+55% radius tarikan kristal dan +25% bonus skor.',
    accent: 'brass',
    maxStacks: 3,
  },
  {
    id: 'crit',
    name: 'Inti Kritikal',
    tag: 'PRESISI',
    description: '+18% peluang serangan kritikal berdaya 2× lipat.',
    accent: 'coral',
    maxStacks: 3,
    rarity: 'standard',
  },
  // ===== HP / Regen & Assistant Standard Buffs =====
  {
    id: 'nano_regen',
    name: 'Regen Nano',
    tag: 'REGEN',
    description: '+2.5 HP/detik regenerasi pasif dan +10 Maks HP.',
    accent: 'jade',
    maxStacks: 3,
  },
  {
    id: 'titan_hull',
    name: 'Lambung Titan',
    tag: 'KETAHANAN',
    description: '+40 Maks HP dan langsung pulihkan +40 HP bar.',
    accent: 'brass',
    maxStacks: 3,
  },
  {
    id: 'drone_overclock',
    name: 'Overclock BIT-01',
    tag: 'ASISTEN',
    description: '+30% kecepatan tembak dan +20% damage seluruh drone asisten.',
    accent: 'jade',
    maxStacks: 3,
  },
  {
    id: 'bullet_speed',
    name: 'Peluru Cepat',
    tag: 'TEMPO',
    description: '+25% kecepatan proyektil dan +12% jangkauan auto-attack.',
    accent: 'jade',
    maxStacks: 3,
  },
  {
    id: 'splash_size',
    name: 'Kaliber Besar',
    tag: 'DAYA',
    description: '+28% ukuran proyektil plasma dan +15% damage dasar.',
    accent: 'coral',
    maxStacks: 3,
  },
  {
    id: 'dash_range',
    name: 'Dorongan Jauh',
    tag: 'MOBILITAS',
    description: '+18% jarak/durasi Pulse Dash dan -12% waktu isi ulang Dash.',
    accent: 'jade',
    maxStacks: 3,
  },
  {
    id: 'combo_extender',
    name: 'Rantai Kombo',
    tag: 'ENERGI',
    description: '+1.8 detik durasi kombo dan +20% bonus skor.',
    accent: 'brass',
    maxStacks: 3,
  },
  {
    id: 'armor_plating',
    name: 'Pelat Baja',
    tag: 'KETAHANAN',
    description: '-12% damage musuh diterima (maks 36%) dan +15 Maks HP.',
    accent: 'brass',
    maxStacks: 3,
  },
  {
    id: 'relic_magnet',
    name: 'Radar Energi',
    tag: 'ENERGI',
    description: '+30% radius tarikan kristal dan +8% peluang drop pemulih HP.',
    accent: 'jade',
    maxStacks: 3,
  },
  {
    id: 'spread_control',
    name: 'Kunci Target',
    tag: 'PRESISI',
    description: '+10% peluang kritikal dan +18% kecepatan tembak asisten.',
    accent: 'brass',
    maxStacks: 3,
  },
  {
    id: 'drone_damage',
    name: 'Kalibrasi BIT-01',
    tag: 'ASISTEN',
    description: '+30% damage seluruh drone asisten dan +10% kecepatan tembak.',
    accent: 'coral',
    maxStacks: 3,
  },
  // ===== Signature 1/1 Relics (Curated Top 10) =====
  {
    id: 'master_escape',
    name: 'Master Escape',
    tag: 'RELIK 1/1',
    description: 'Saat hampir tersentuh musuh/rintangan, otomatis Dash ke titik aman (CD 5 dtk).',
    accent: 'jade',
    maxStacks: 1,
    rarity: 'relic',
  },
  {
    id: 'dash_nova',
    name: 'Ledakan Dash',
    tag: 'RELIK 1/1',
    description: 'Pulse Dash memicu gelombang kejut yang merusak & mendorong musuh di sekitar.',
    accent: 'coral',
    maxStacks: 1,
    rarity: 'relic',
  },
  {
    id: 'chain_volt',
    name: 'Petir Berantai',
    tag: 'RELIK 1/1',
    description: 'Setiap tembakan menyambar 1 musuh terdekat lainnya dengan 60% damage.',
    accent: 'brass',
    maxStacks: 1,
    rarity: 'relic',
  },
  {
    id: 'twin_orbit',
    name: 'Bilah Orbit',
    tag: 'RELIK 1/1',
    description: 'Memunculkan 2 orb kristal yang berputar cepat dan melukai musuh di sekitar.',
    accent: 'brass',
    maxStacks: 1,
    rarity: 'relic',
  },
  {
    id: 'vamp_core',
    name: 'Inti Penyerap',
    tag: 'RELIK 1/1',
    description: 'Setiap musuh yang dihancurkan langsung memulihkan +3 HP.',
    accent: 'coral',
    maxStacks: 1,
    rarity: 'relic',
  },
  {
    id: 'frost_pulse',
    name: 'Gelombang Beku',
    tag: 'RELIK 1/1',
    description: 'Setiap 6 detik memancarkan denyut es yang memperlambat seluruh musuh.',
    accent: 'jade',
    maxStacks: 1,
    rarity: 'relic',
  },
  {
    id: 'plasma_meteor',
    name: 'Meteor Plasma',
    tag: 'RELIK 1/1',
    description: 'Setiap 5 detik menjatuhkan serangan plasma kuat ke musuh terkuat atau Bos.',
    accent: 'coral',
    maxStacks: 1,
    rarity: 'relic',
  },
  {
    id: 'explosive_ko',
    name: 'Reaksi Berantai',
    tag: 'RELIK 1/1',
    description: 'Musuh yang hancur meledak & melukai musuh lain dalam radius ledakan.',
    accent: 'coral',
    maxStacks: 1,
    rarity: 'relic',
  },
  {
    id: 'drone_medic',
    name: 'Drone Medis',
    tag: 'RELIK 1/1',
    description: 'Asisten BIT-01 memancarkan gelombang pemulihan +8 HP setiap 5 detik.',
    accent: 'jade',
    maxStacks: 1,
    rarity: 'relic',
  },
  {
    id: 'drone_wingman',
    name: 'Skuadron BIT-02',
    tag: 'RELIK 1/1',
    description: 'Memanggil drone asisten kedua (BIT-02) yang ikut mengorbit & menembak.',
    accent: 'brass',
    maxStacks: 1,
    rarity: 'relic',
  },
];

export const BUFF_MAP: Record<BuffId, BuffDefinition> = Object.fromEntries(
  BUFF_CATALOG.map((b) => [b.id, b])
) as Record<BuffId, BuffDefinition>;

export function createInitialPlayerStats(): PlayerStats {
  return {
    damage: 14,
    fireRate: 3.6,
    projectiles: 1,
    pierce: 0,
    critChance: 0.1,
    moveSpeedMult: 1,
    dashCooldownMult: 1,
    magnetMult: 1,
    scoreMult: 1,
    assistantLevel: 1,
    hasMasterEscape: false,
    hasDashNova: false,
    hasChainVolt: false,
    hasTwinOrbit: false,
    hasVampCore: false,
    hasFrostPulse: false,
    hasPlasmaMeteor: false,
    hasExplosiveKo: false,
    hpRegenPerSec: 0,
    assistantFireRateMult: 1,
    assistantDamageMult: 1,
    hasDroneMedic: false,
    hasDroneWingman: false,
    projectileSpeedMult: 1,
    attackRangeMult: 1,
    projectileSizeMult: 1,
    dashDurationMult: 1,
    comboWindowBonus: 0,
    damageReduction: 0,
    heartDropBonus: 0,
  };
}

export function createInitialCareerStats(): CareerStats {
  return {
    bestScore: 0,
    highestStage: 1,
    totalRuns: 0,
    totalKills: 0,
    totalBossesDefeated: 0,
    totalCrystals: 0,
  };
}

const LEGACY_RECOVERY_BUFF_ORDER: BuffId[] = [
  'damage',
  'firerate',
  'titan_hull',
  'assistant',
  'nano_regen',
  'armor_plating',
  'multishot',
  'pierce',
  'crit',
  'turbo',
  'drone_overclock',
  'drone_damage',
  'bullet_speed',
  'shield_hp',
];

export function buildRecoveredProgressFromCareer(career: CareerStats): SavedRunProgress | null {
  const stage = Math.floor(career?.highestStage || 1);
  if (stage <= 1) return null;

  let stats = createInitialPlayerStats();
  let activeBuffs: ActiveBuffStack[] = [];
  const tempPlayer = {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    radius: GAME_CONSTANTS.PLAYER_RADIUS,
    tilt: 0,
    scaleX: 1,
    scaleY: 1,
    eyeAngle: 0,
    hp: GAME_CONSTANTS.PLAYER_MAX_HP,
    maxHp: GAME_CONSTANTS.PLAYER_MAX_HP,
    ghostHp: GAME_CONSTANTS.PLAYER_MAX_HP,
    shieldActive: false,
    invulnTimer: 0,
    hurtFlashTimer: 0,
    dashTimer: 0,
    dashCooldown: 0,
    dashMaxCooldown: GAME_CONSTANTS.DASH_COOLDOWN,
    dashDirX: 1,
    dashDirY: 0,
    thrustIntensity: 0,
    bobPhase: 0,
    afterimageTimer: 0,
    fireCooldown: 0,
    muzzleFlashTimer: 0,
  } as Player;

  const targetPicks = Math.min(stage - 1, 42);
  let picksDone = 0;
  let cursor = 0;
  while (picksDone < targetPicks && cursor < 120) {
    const buffId = LEGACY_RECOVERY_BUFF_ORDER[cursor % LEGACY_RECOVERY_BUFF_ORDER.length];
    cursor += 1;
    const def = BUFF_CATALOG.find((b) => b.id === buffId);
    const currentStacks = activeBuffs.find((b) => b.id === buffId)?.stacks ?? 0;
    if (!def || currentStacks >= def.maxStacks) continue;
    stats = applyBuffToStats(stats, buffId, tempPlayer);
    activeBuffs = addBuffStack(activeBuffs, buffId);
    picksDone += 1;
  }

  // Grant fair milestone relics and high-stage scaling so recovered high stages (e.g. Stage 100+) stay playable
  const milestoneRelics: Array<{ minStage: number; id: BuffId }> = [
    { minStage: 25, id: 'drone_wingman' },
    { minStage: 35, id: 'chain_volt' },
    { minStage: 55, id: 'vamp_core' },
    { minStage: 85, id: 'master_escape' },
  ];
  for (const relic of milestoneRelics) {
    if (stage >= relic.minStage) {
      stats = applyBuffToStats(stats, relic.id, tempPlayer);
      activeBuffs = addBuffStack(activeBuffs, relic.id);
    }
  }

  if (stage >= 20) {
    const over = stage - 20;
    stats.damage = Math.round(stats.damage * (1 + Math.min(3.5, over * 0.024)));
    stats.assistantDamageMult = Number(
      (stats.assistantDamageMult * (1 + Math.min(2.2, over * 0.015))).toFixed(2)
    );
    stats.hpRegenPerSec = Number((stats.hpRegenPerSec + Math.min(8, over * 0.045)).toFixed(1));
    tempPlayer.maxHp += Math.min(220, Math.floor(over / 5) * 8);
  }

  return {
    stage,
    score: 0,
    maxHp: Math.max(GAME_CONSTANTS.PLAYER_MAX_HP, Math.floor(tempPlayer.maxHp)),
    activeBuffs,
    playerStats: stats,
    crystalsCollected: 0,
    enemiesDefeated: 0,
    bossesDefeated: Math.floor((stage - 1) / GAME_CONSTANTS.BOSS_INTERVAL),
    nearMissCount: 0,
    elapsedSeconds: 0,
    updatedAt: Date.now(),
  };
}

export function applyBuffToStats(
  stats: PlayerStats,
  buffId: BuffId,
  player?: Player
): PlayerStats {
  const next: PlayerStats = { ...stats };
  switch (buffId) {
    case 'multishot':
      next.projectiles = Math.min(5, next.projectiles + 1);
      break;
    case 'firerate':
      next.fireRate = Number((next.fireRate * 1.28).toFixed(2));
      break;
    case 'damage':
      next.damage = Math.round(next.damage * 1.35);
      break;
    case 'turbo':
      next.moveSpeedMult = Number((next.moveSpeedMult * 1.14).toFixed(2));
      next.dashCooldownMult = Number(Math.max(0.45, next.dashCooldownMult * 0.84).toFixed(2));
      if (player) {
        player.dashMaxCooldown = GAME_CONSTANTS.DASH_COOLDOWN * next.dashCooldownMult;
      }
      break;
    case 'shield_hp':
      if (player) {
        player.maxHp += 25;
        player.hp = Math.min(player.maxHp, player.hp + 25);
        player.ghostHp = Math.max(player.ghostHp, player.hp);
        player.shieldActive = true;
      }
      break;
    case 'assistant':
      next.assistantLevel = Math.min(4, next.assistantLevel + 1);
      break;
    case 'pierce':
      next.pierce = Math.min(4, next.pierce + 1);
      break;
    case 'magnet_score':
      next.magnetMult = Number((next.magnetMult * 1.55).toFixed(2));
      next.scoreMult = Number((next.scoreMult * 1.25).toFixed(2));
      break;
    case 'crit':
      next.critChance = Number(Math.min(0.75, next.critChance + 0.18).toFixed(2));
      break;
    case 'master_escape':
      next.hasMasterEscape = true;
      break;
    case 'dash_nova':
      next.hasDashNova = true;
      break;
    case 'chain_volt':
      next.hasChainVolt = true;
      break;
    case 'twin_orbit':
      next.hasTwinOrbit = true;
      break;
    case 'vamp_core':
      next.hasVampCore = true;
      break;
    case 'frost_pulse':
      next.hasFrostPulse = true;
      break;
    case 'plasma_meteor':
      next.hasPlasmaMeteor = true;
      break;
    case 'explosive_ko':
      next.hasExplosiveKo = true;
      break;
    case 'nano_regen':
      next.hpRegenPerSec = Number((next.hpRegenPerSec + 2.5).toFixed(1));
      if (player) {
        player.maxHp += 10;
        player.hp = Math.min(player.maxHp, player.hp + 10);
        player.ghostHp = Math.max(player.ghostHp, player.hp);
      }
      break;
    case 'titan_hull':
      if (player) {
        player.maxHp += 40;
        player.hp = Math.min(player.maxHp, player.hp + 40);
        player.ghostHp = Math.max(player.ghostHp, player.hp);
      }
      break;
    case 'drone_overclock':
      next.assistantFireRateMult = Number((next.assistantFireRateMult * 1.3).toFixed(2));
      next.assistantDamageMult = Number((next.assistantDamageMult * 1.2).toFixed(2));
      break;
    case 'drone_medic':
      next.hasDroneMedic = true;
      break;
    case 'drone_wingman':
      next.hasDroneWingman = true;
      break;
    case 'bullet_speed':
      next.projectileSpeedMult = Number((next.projectileSpeedMult * 1.25).toFixed(2));
      next.attackRangeMult = Number((next.attackRangeMult * 1.12).toFixed(2));
      break;
    case 'splash_size':
      next.projectileSizeMult = Number((next.projectileSizeMult * 1.28).toFixed(2));
      next.damage = Math.round(next.damage * 1.15);
      break;
    case 'dash_range':
      next.dashDurationMult = Number((next.dashDurationMult * 1.18).toFixed(2));
      next.dashCooldownMult = Number(Math.max(0.45, next.dashCooldownMult * 0.88).toFixed(2));
      if (player) {
        player.dashMaxCooldown = GAME_CONSTANTS.DASH_COOLDOWN * next.dashCooldownMult;
      }
      break;
    case 'combo_extender':
      next.comboWindowBonus = Number((next.comboWindowBonus + 1.8).toFixed(1));
      next.scoreMult = Number((next.scoreMult * 1.2).toFixed(2));
      break;
    case 'armor_plating':
      next.damageReduction = Number(Math.min(0.36, next.damageReduction + 0.12).toFixed(2));
      if (player) {
        player.maxHp += 15;
        player.hp = Math.min(player.maxHp, player.hp + 15);
        player.ghostHp = Math.max(player.ghostHp, player.hp);
      }
      break;
    case 'relic_magnet':
      next.magnetMult = Number((next.magnetMult * 1.3).toFixed(2));
      next.heartDropBonus = Number(Math.min(0.24, next.heartDropBonus + 0.08).toFixed(2));
      break;
    case 'spread_control':
      next.critChance = Number(Math.min(0.75, next.critChance + 0.1).toFixed(2));
      next.assistantFireRateMult = Number((next.assistantFireRateMult * 1.18).toFixed(2));
      break;
    case 'drone_damage':
      next.assistantDamageMult = Number((next.assistantDamageMult * 1.3).toFixed(2));
      next.assistantFireRateMult = Number((next.assistantFireRateMult * 1.1).toFixed(2));
      break;
  }
  return next;
}

export function pickBuffChoices(
  activeBuffs: ActiveBuffStack[],
  count: number = 3,
  rng: () => number = Math.random,
  recentIds: BuffId[] = []
): BuffDefinition[] {
  const stackLookup = new Map<BuffId, number>();
  for (const b of activeBuffs) {
    stackLookup.set(b.id, b.stacks);
  }

  const eligible = BUFF_CATALOG.filter((def) => {
    const used = stackLookup.get(def.id) ?? 0;
    return used < def.maxStacks;
  });

  // Strongly prefer buffs that were NOT just offered on the previous stage
  const recentSet = new Set(recentIds);
  const fresh = eligible.filter((def) => !recentSet.has(def.id));
  const pool =
    fresh.length >= count
      ? [...fresh]
      : eligible.length >= count
        ? [...eligible]
        : [...BUFF_CATALOG];

  const chosen: BuffDefinition[] = [];
  const standardPool = pool.filter((b) => b.rarity !== 'relic');
  const unownedRelics = pool.filter((b) => b.rarity === 'relic');

  // Keep Relics genuinely exciting: at most 1 Relic per draw (~45% chance)
  if (unownedRelics.length > 0 && count >= 2 && rng() < 0.45) {
    const rIdx = Math.floor(clamp(rng(), 0, 0.9999) * unownedRelics.length);
    chosen.push(unownedRelics[rIdx]);
  }

  while (chosen.length < count && standardPool.length > 0) {
    const idx = Math.floor(clamp(rng(), 0, 0.9999) * standardPool.length);
    chosen.push(standardPool.splice(idx, 1)[0]);
  }

  // Fallback to remaining relics only if standard buffs are exhausted
  if (chosen.length < count) {
    const remaining = pool.filter((b) => !chosen.some((c) => c.id === b.id));
    while (chosen.length < count && remaining.length > 0) {
      const idx = Math.floor(clamp(rng(), 0, 0.9999) * remaining.length);
      chosen.push(remaining.splice(idx, 1)[0]);
    }
  }
  return chosen;
}

export function computeSafeEscapeVector(
  playerX: number,
  playerY: number,
  threats: Array<{ x: number; y: number }>,
  bounds: WorldBounds
): { dx: number; dy: number } {
  let awayX = 0;
  let awayY = 0;

  for (const t of threats) {
    const vx = playerX - t.x;
    const vy = playerY - t.y;
    const dist = Math.hypot(vx, vy) || 1;
    const weight = 1 / Math.max(24, dist);
    awayX += (vx / dist) * weight;
    awayY += (vy / dist) * weight;
  }

  // Gently push away from tight walls so Master Escape lands in open cavern space
  const centerX = (bounds.marginX + (bounds.width - bounds.marginX)) * 0.5;
  const centerY = (bounds.ceilingY + bounds.floorY) * 0.5;
  const margin = 88;
  if (playerX < bounds.marginX + margin) awayX += 0.025;
  if (playerX > bounds.width - bounds.marginX - margin) awayX -= 0.025;
  if (playerY < bounds.ceilingY + margin) awayY += 0.025;
  if (playerY > bounds.floorY - margin) awayY -= 0.025;

  const len = Math.hypot(awayX, awayY);
  if (len > 0.0001) {
    return { dx: awayX / len, dy: awayY / len };
  }

  const fx = centerX - playerX;
  const fy = centerY - playerY;
  const fLen = Math.hypot(fx, fy) || 1;
  return { dx: fx / fLen, dy: fy / fLen };
}

export function addBuffStack(activeBuffs: ActiveBuffStack[], id: BuffId): ActiveBuffStack[] {
  const existing = activeBuffs.find((b) => b.id === id);
  if (existing) {
    return activeBuffs.map((b) => (b.id === id ? { ...b, stacks: b.stacks + 1 } : b));
  }
  return [...activeBuffs, { id, stacks: 1 }];
}

export function isBossStage(stage: number): boolean {
  return stage >= GAME_CONSTANTS.BOSS_INTERVAL && stage % GAME_CONSTANTS.BOSS_INTERVAL === 0;
}

export function computeStageGoal(stage: number): number {
  if (isBossStage(stage)) return 1; // Defeat the Boss!
  return 6 + Math.min(18, (stage - 1) * 2);
}

export function getBossEvolutionTier(stage: number): number {
  return Math.floor(Math.max(0, stage) / 50);
}

export function computeBossMaxHp(stage: number): number {
  const bossTier = Math.max(1, Math.floor(stage / GAME_CONSTANTS.BOSS_INTERVAL));
  const evoTier = getBossEvolutionTier(stage);
  return Math.round((620 + (bossTier - 1) * 520) * (1 + evoTier * 0.45));
}

export function getBossDefense(stage: number): number {
  const bossTier = Math.max(1, Math.floor(stage / GAME_CONSTANTS.BOSS_INTERVAL));
  const evoTier = getBossEvolutionTier(stage);
  return Number(clamp(0.14 + (bossTier - 1) * 0.03 + evoTier * 0.08, 0.14, 0.52).toFixed(2));
}

export function applyDefense(rawDamage: number, def: number = 0): number {
  const safeDef = clamp(def, 0, 0.6);
  return Math.max(1, Math.round(rawDamage * (1 - safeDef)));
}

export function getEnemyDefense(kind: HazardKind, stage: number): number {
  const stageBonus = Math.min(0.12, Math.floor(Math.max(0, stage - 1) / 10) * 0.02);
  let base = 0;
  switch (kind) {
    case 'boss_orb':
      return 0;
    case 'stalactite':
      base = 0.04;
      break;
    case 'drone':
      base = 0.06;
      break;
    case 'magma':
      base = 0.08;
      break;
    case 'crystal_wasp':
      base = 0.08;
      break;
    case 'saw_spinner':
      base = 0.14;
      break;
    case 'volt_mine':
      base = 0.12;
      break;
    case 'twin_comet':
      base = 0.12;
      break;
    case 'prism_turret':
      base = 0.18;
      break;
    case 'crawler_beetle':
      base = 0.24;
      break;
    case 'void_wraith':
      base = 0.22;
      break;
    case 'laser_pylon':
      base = 0.26;
      break;
    case 'obsidian_golem':
      base = 0.34;
      break;
    case 'plasma_reaper':
      base = 0.26;
      break;
    case 'burst_hydra':
      base = 0.32;
      break;
    case 'gravity_orb':
      base = 0.3;
      break;
    case 'chrono_sniper':
      base = 0.32;
      break;
    case 'storm_monolith':
      base = 0.38;
      break;
    case 'dread_sentinel':
      base = 0.42;
      break;
  }
  return Number(clamp(base + stageBonus, 0, 0.54).toFixed(2));
}

export function getEnemyDamage(kind: HazardKind, stage: number): number {
  const bonus = Math.min(18, Math.floor((Math.max(1, stage) - 1) * 0.72));
  switch (kind) {
    case 'boss_orb':
      return 10 + Math.min(12, bonus);
    case 'stalactite':
    case 'drone':
      return 13 + bonus;
    case 'magma':
    case 'crystal_wasp':
      return 15 + bonus;
    case 'saw_spinner':
    case 'volt_mine':
    case 'twin_comet':
      return 17 + bonus;
    case 'prism_turret':
    case 'crawler_beetle':
      return 20 + bonus;
    case 'void_wraith':
    case 'laser_pylon':
      return 22 + bonus;
    case 'obsidian_golem':
      return 25 + bonus;
    case 'plasma_reaper':
      return 26 + bonus;
    case 'burst_hydra':
      return 27 + bonus;
    case 'gravity_orb':
      return 26 + bonus;
    case 'chrono_sniper':
      return 30 + bonus;
    case 'storm_monolith':
      return 29 + bonus;
    case 'dread_sentinel':
      return 34 + bonus;
  }
}

export function getBossNameForStage(stage: number): string {
  const evo = getBossEvolutionTier(stage);
  if (evo >= 3) {
    return `OVERLORD ASTRAL-${stage}`;
  }
  if (evo === 2) {
    return 'SERAPH CORE-100';
  }
  if (evo === 1) {
    return 'ARCHON PRISM-50';
  }
  const tier = Math.max(1, Math.floor(stage / GAME_CONSTANTS.BOSS_INTERVAL));
  const names = [
    'COLOSSUS DRILL-X',
    'BASALT LEVIATHAN',
    'MAGMA OVERLORD',
    'OBSIDIAN WARDEN',
  ];
  return names[(tier - 1) % names.length];
}

export function computeDamageHit(
  baseDamage: number,
  critChance: number,
  roll: number
): { damage: number; isCrit: boolean } {
  const isCrit = roll < clamp(critChance, 0, 1);
  return {
    damage: isCrit ? Math.round(baseDamage * 2) : Math.round(baseDamage),
    isCrit,
  };
}

export function clamp(val: number, min: number, max: number): number {
  return val < min ? min : val > max ? max : val;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function damp(a: number, b: number, lambda: number, dt: number): number {
  return lerp(a, b, 1 - Math.exp(-lambda * dt));
}

export function mapClientToStage(
  clientX: number,
  clientY: number,
  viewportW: number,
  viewportH: number,
  rotatedPortrait: boolean
): { x: number; y: number } {
  if (!rotatedPortrait) {
    return { x: clientX, y: clientY };
  }
  const dx = clientX - viewportW * 0.5;
  const dy = clientY - viewportH * 0.5;
  // Clockwise 90deg rotation inversion around viewport center
  return {
    x: viewportH * 0.5 + dy,
    y: viewportW * 0.5 - dx,
  };
}

export function computeWorldBounds(width: number, height: number): WorldBounds {
  const safeW = Math.max(320, width);
  const safeH = Math.max(300, height);
  const ceilingY = Math.round(clamp(safeH * 0.055, 18, 42));
  const floorY = safeH - Math.round(clamp(safeH * 0.075, 28, 56));
  const marginX = Math.round(clamp(safeW * 0.015, 8, 22));
  return { width: safeW, height: safeH, ceilingY, floorY, marginX };
}

export function computeDifficulty(stage: number, elapsedSeconds: number): DifficultyProfile {
  const safeStage = Math.max(1, stage);
  const tier = Math.min(safeStage - 1, 14);
  const timeFactor = Math.min(elapsedSeconds / 240, 1);
  const blend = Math.min(1, tier * 0.085 + timeFactor * 0.25);

  return {
    stage: safeStage,
    hazardInterval: Math.max(0.55, 1.48 - blend * 0.85),
    stalactiteSpeed: 295 + tier * 22 + timeFactor * 45,
    magmaSpeed: 215 + tier * 18 + timeFactor * 35,
    droneSpeed: 345 + tier * 22 + timeFactor * 40,
    maxActiveHazards: Math.min(11, 3 + Math.floor(tier * 0.75 + timeFactor * 1.5)),
    telegraphDuration: Math.max(0.48, 0.86 - blend * 0.3),
    magmaChance: safeStage >= 2 ? Math.min(0.32, 0.16 + tier * 0.02) : 0.08,
    droneChance: safeStage >= 3 ? Math.min(0.3, 0.14 + (tier - 1) * 0.022) : 0,
    crystalInterval: Math.max(1.1, 1.75 - blend * 0.35),
    enemyHpMult: 1 + (safeStage - 1) * 0.34,
  };
}

export const ENEMY_TIER_ROSTER: Record<EnemyTier, HazardKind[]> = {
  1: ['stalactite', 'magma', 'drone'],
  2: ['saw_spinner', 'crystal_wasp', 'volt_mine'],
  3: ['prism_turret', 'crawler_beetle', 'twin_comet'],
  4: ['void_wraith', 'laser_pylon', 'obsidian_golem'],
  5: ['plasma_reaper', 'burst_hydra', 'gravity_orb'],
  6: ['chrono_sniper', 'storm_monolith', 'dread_sentinel'],
};

export function getEnemyTierForStage(stage: number): EnemyTier {
  if (stage >= 31) return 6;
  if (stage >= 21) return 5;
  if (stage >= 16) return 4;
  if (stage >= 11) return 3;
  if (stage >= 6) return 2;
  return 1;
}

export function getTierSpawnWeights(stage: number): Record<EnemyTier, number> {
  const maxTier = getEnemyTierForStage(stage);
  if (maxTier === 1) {
    return { 1: 1, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
  }
  if (maxTier === 2) {
    return { 1: 0.16, 2: 0.84, 3: 0, 4: 0, 5: 0, 6: 0 };
  }
  if (maxTier === 3) {
    return { 1: 0.06, 2: 0.2, 3: 0.74, 4: 0, 5: 0, 6: 0 };
  }
  if (maxTier === 4) {
    return { 1: 0.04, 2: 0.1, 3: 0.24, 4: 0.62, 5: 0, 6: 0 };
  }
  if (maxTier === 5) {
    return { 1: 0.02, 2: 0.05, 3: 0.11, 4: 0.26, 5: 0.56, 6: 0 };
  }
  return { 1: 0.01, 2: 0.03, 3: 0.07, 4: 0.14, 5: 0.25, 6: 0.5 };
}

export function getEnemyTierOfKind(kind: HazardKind): EnemyTier {
  if (kind === 'saw_spinner' || kind === 'crystal_wasp' || kind === 'volt_mine') return 2;
  if (kind === 'prism_turret' || kind === 'crawler_beetle' || kind === 'twin_comet') return 3;
  if (kind === 'void_wraith' || kind === 'laser_pylon' || kind === 'obsidian_golem') return 4;
  if (kind === 'plasma_reaper' || kind === 'burst_hydra' || kind === 'gravity_orb') return 5;
  if (kind === 'chrono_sniper' || kind === 'storm_monolith' || kind === 'dread_sentinel') return 6;
  return 1;
}

export function getBaseHazardHp(kind: HazardKind, stage: number): number {
  const mult = computeDifficulty(stage, 0).enemyHpMult;
  switch (kind) {
    // Tier 1 (buffed)
    case 'stalactite':
      return Math.round(34 * mult);
    case 'magma':
      return Math.round(58 * mult);
    case 'drone':
      return Math.round(44 * mult);
    // Tier 2
    case 'saw_spinner':
      return Math.round(66 * mult);
    case 'crystal_wasp':
      return Math.round(48 * mult);
    case 'volt_mine':
      return Math.round(62 * mult);
    // Tier 3
    case 'prism_turret':
      return Math.round(84 * mult);
    case 'crawler_beetle':
      return Math.round(104 * mult);
    case 'twin_comet':
      return Math.round(56 * mult);
    // Tier 4
    case 'void_wraith':
      return Math.round(98 * mult);
    case 'laser_pylon':
      return Math.round(116 * mult);
    case 'obsidian_golem':
      return Math.round(164 * mult);
    // Tier 5 (Brutal)
    case 'plasma_reaper':
      return Math.round(135 * mult);
    case 'burst_hydra':
      return Math.round(168 * mult);
    case 'gravity_orb':
      return Math.round(145 * mult);
    // Tier 6 (Apex Brutal)
    case 'chrono_sniper':
      return Math.round(158 * mult);
    case 'storm_monolith':
      return Math.round(196 * mult);
    case 'dread_sentinel':
      return Math.round(255 * mult);
    case 'boss_orb':
      return Math.round(20 * mult);
  }
}

export function selectHazardKind(
  roll: number,
  difficulty: DifficultyProfile,
  elapsedSeconds: number,
  kindRoll: number = roll
): HazardKind {
  const maxTier = getEnemyTierForStage(difficulty.stage);

  // Only restrict the very first opening seconds of Tier 1 for a welcoming start
  if (maxTier === 1 && elapsedSeconds < 4) {
    return 'stalactite';
  }

  const weights = getTierSpawnWeights(difficulty.stage);
  const tr = clamp(roll, 0, 0.9999);
  let chosenTier: EnemyTier = 1;
  let acc = weights[1];
  if (tr < acc) {
    chosenTier = 1;
  } else if (tr < (acc += weights[2])) {
    chosenTier = 2;
  } else if (tr < (acc += weights[3])) {
    chosenTier = 3;
  } else if (tr < (acc += weights[4])) {
    chosenTier = 4;
  } else if (tr < (acc += weights[5])) {
    chosenTier = 5;
  } else {
    chosenTier = 6;
  }

  const kr = clamp(kindRoll, 0, 0.9999);
  if (chosenTier === 1) {
    if (difficulty.stage >= 6) {
      const pool = ENEMY_TIER_ROSTER[1];
      return pool[Math.floor(kr * pool.length)];
    }
    if (kr < difficulty.droneChance) return 'drone';
    if (kr < difficulty.droneChance + difficulty.magmaChance) return 'magma';
    return 'stalactite';
  }

  const pool = ENEMY_TIER_ROSTER[chosenTier];
  return pool[Math.floor(kr * pool.length)];
}

export function shouldDropHeartOrb(
  roll: number,
  playerHp: number,
  maxHp: number,
  isBossOrb: boolean,
  bonusChance: number = 0
): boolean {
  if (isBossOrb) return false;
  const baseChance = playerHp < maxHp ? 0.18 : 0.08;
  return clamp(roll, 0, 0.9999) < baseChance + bonusChance;
}

export function selectCrystalKind(
  roll: number,
  playerShieldActive: boolean,
  playerHp: number,
  maxHp: number,
  crystalsCollected: number
): CrystalKind {
  const r = clamp(roll, 0, 0.9999);
  const needsShield = !playerShieldActive && (playerHp < maxHp || crystalsCollected >= 5);
  if (needsShield && r < 0.09) {
    return 'shield';
  }
  if (r > 0.78) {
    return 'relic';
  }
  return 'jade';
}

export function computeCrystalPoints(
  kind: CrystalKind,
  combo: number,
  scoreMult: number = 1
): number {
  const multiplier = clamp(Math.floor(combo), 1, GAME_CONSTANTS.COMBO_MAX);
  return Math.round(CRYSTAL_BASE_POINTS[kind] * multiplier * scoreMult);
}

export function advanceCombo(
  currentCombo: number,
  currentTimer: number,
  kind: CrystalKind,
  windowBonus: number = 0
): {
  combo: number;
  comboTimer: number;
} {
  const boost = kind === 'relic' ? 2 : 1;
  const base = currentTimer > 0 ? currentCombo : 0;
  return {
    combo: clamp(base + boost, 1, GAME_CONSTANTS.COMBO_MAX),
    comboTimer: GAME_CONSTANTS.COMBO_WINDOW + windowBonus,
  };
}

export function decayCombo(currentCombo: number, currentTimer: number, dt: number): {
  combo: number;
  comboTimer: number;
} {
  if (currentTimer <= 0 || currentCombo <= 0) {
    return { combo: 0, comboTimer: 0 };
  }
  const nextTimer = Math.max(0, currentTimer - dt);
  if (nextTimer === 0) {
    return { combo: 0, comboTimer: 0 };
  }
  return { combo: currentCombo, comboTimer: nextTimer };
}

export function circlesOverlap(
  ax: number,
  ay: number,
  ar: number,
  bx: number,
  by: number,
  br: number
): boolean {
  const dx = ax - bx;
  const dy = ay - by;
  const sum = ar + br;
  return dx * dx + dy * dy <= sum * sum;
}

export function isNearMiss(
  px: number,
  py: number,
  pr: number,
  hx: number,
  hy: number,
  hr: number,
  margin: number = GAME_CONSTANTS.NEAR_MISS_MARGIN
): boolean {
  const dx = px - hx;
  const dy = py - hy;
  const distSq = dx * dx + dy * dy;
  const hitRadius = pr + hr;
  const nearRadius = hitRadius + margin;
  return distSq > hitRadius * hitRadius && distSq <= nearRadius * nearRadius;
}

export function createInitialPlayer(bounds: WorldBounds): Player {
  const startX = bounds.width * 0.42;
  const startY = bounds.ceilingY + (bounds.floorY - bounds.ceilingY) * 0.62;
  return {
    x: startX,
    y: startY,
    vx: 0,
    vy: 0,
    radius: GAME_CONSTANTS.PLAYER_RADIUS,
    tilt: 0,
    scaleX: 1,
    scaleY: 1,
    eyeAngle: 0,
    hp: GAME_CONSTANTS.PLAYER_MAX_HP,
    maxHp: GAME_CONSTANTS.PLAYER_MAX_HP,
    ghostHp: GAME_CONSTANTS.PLAYER_MAX_HP,
    shieldActive: false,
    invulnTimer: 0,
    hurtFlashTimer: 0,
    dashTimer: 0,
    dashCooldown: 0,
    dashMaxCooldown: GAME_CONSTANTS.DASH_COOLDOWN,
    dashDirX: 1,
    dashDirY: 0,
    thrustIntensity: 0.25,
    bobPhase: 0,
    afterimageTimer: 0,
    fireCooldown: 0.25,
    muzzleFlashTimer: 0,
  };
}

export function applyPlayerDamage(player: Player, amount: number = 10): {
  outcome: 'ignored' | 'shield_broken' | 'damaged' | 'defeated';
  hitstop: number;
  trauma: number;
} {
  if (player.invulnTimer > 0 || player.dashTimer > 0) {
    return { outcome: 'ignored', hitstop: 0, trauma: 0 };
  }
  if (player.shieldActive) {
    player.shieldActive = false;
    player.invulnTimer = 0.95;
    player.hurtFlashTimer = GAME_CONSTANTS.HURT_FLASH_DURATION;
    player.scaleX = 1.28;
    player.scaleY = 0.76;
    return {
      outcome: 'shield_broken',
      hitstop: GAME_CONSTANTS.HITSTOP_SHIELD,
      trauma: 0.45,
    };
  }

  const dmg = Math.max(1, Math.round(amount));
  player.hp = Math.max(0, player.hp - dmg);
  player.invulnTimer = 0.95;
  player.hurtFlashTimer = GAME_CONSTANTS.HURT_FLASH_DURATION;
  player.scaleX = 1.3;
  player.scaleY = 0.74;

  if (player.hp <= 0) {
    return {
      outcome: 'defeated',
      hitstop: GAME_CONSTANTS.HITSTOP_HURT + 0.03,
      trauma: 0.85,
    };
  }

  return {
    outcome: 'damaged',
    hitstop: GAME_CONSTANTS.HITSTOP_HURT,
    trauma: 0.52,
  };
}

export function clampPlayerToBounds(player: Player, bounds: WorldBounds): void {
  const minX = bounds.marginX + player.radius;
  const maxX = bounds.width - bounds.marginX - player.radius;
  const minY = bounds.ceilingY + player.radius + 8;
  const maxY = bounds.floorY - player.radius - 2;

  if (player.x < minX) {
    player.x = minX;
    if (player.vx < 0) player.vx = 0;
  } else if (player.x > maxX) {
    player.x = maxX;
    if (player.vx > 0) player.vx = 0;
  }

  if (player.y < minY) {
    player.y = minY;
    if (player.vy < 0) player.vy = 0;
  } else if (player.y > maxY) {
    player.y = maxY;
    if (player.vy > 0) player.vy = 0;
  }
}

export function triggerPlayerDash(
  player: Player,
  inputX: number,
  inputY: number
): boolean {
  if (player.dashCooldown > 0 || player.dashTimer > 0) {
    return false;
  }
  let dirX = inputX;
  let dirY = inputY;
  const len = Math.hypot(dirX, dirY);
  if (len > 0.01) {
    dirX /= len;
    dirY /= len;
  } else if (Math.hypot(player.vx, player.vy) > 25) {
    const vLen = Math.hypot(player.vx, player.vy);
    dirX = player.vx / vLen;
    dirY = player.vy / vLen;
  } else {
    dirX = Math.cos(player.eyeAngle);
    dirY = Math.sin(player.eyeAngle);
    if (Math.hypot(dirX, dirY) < 0.1) {
      dirX = 1;
      dirY = 0;
    }
  }

  player.dashDirX = dirX;
  player.dashDirY = dirY;
  player.dashTimer = GAME_CONSTANTS.DASH_DURATION;
  player.dashCooldown = player.dashMaxCooldown;
  player.vx = dirX * GAME_CONSTANTS.DASH_SPEED;
  player.vy = dirY * GAME_CONSTANTS.DASH_SPEED;
  player.scaleX = 1.3;
  player.scaleY = 0.74;
  return true;
}

export function pickSafeCrystalPosition(
  bounds: WorldBounds,
  player: Player,
  rngX: number,
  rngY: number
): { x: number; y: number } {
  const minX = bounds.marginX + 38;
  const maxX = bounds.width - bounds.marginX - 38;
  const minY = bounds.ceilingY + 56;
  const maxY = bounds.floorY - 48;

  let x = minX + clamp(rngX, 0, 1) * Math.max(10, maxX - minX);
  const y = minY + clamp(rngY, 0, 1) * Math.max(10, maxY - minY);

  if (Math.hypot(x - player.x, y - player.y) < 110) {
    const shift = x > bounds.width * 0.5 ? -160 : 160;
    x = clamp(x + shift, minX, maxX);
  }

  return { x, y };
}
