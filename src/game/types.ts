export type GameMode = 'title' | 'playing' | 'paused' | 'buff_select' | 'gameover';

export type HazardKind =
  | 'stalactite'
  | 'magma'
  | 'drone'
  | 'saw_spinner'
  | 'crystal_wasp'
  | 'volt_mine'
  | 'prism_turret'
  | 'crawler_beetle'
  | 'twin_comet'
  | 'void_wraith'
  | 'laser_pylon'
  | 'obsidian_golem'
  | 'plasma_reaper'
  | 'burst_hydra'
  | 'gravity_orb'
  | 'chrono_sniper'
  | 'storm_monolith'
  | 'dread_sentinel'
  | 'boss_orb';

export type EnemyTier = 1 | 2 | 3 | 4 | 5 | 6;

export type CrystalKind = 'jade' | 'relic' | 'shield' | 'heart';

export type BuffId =
  | 'multishot'
  | 'firerate'
  | 'damage'
  | 'turbo'
  | 'shield_hp'
  | 'assistant'
  | 'pierce'
  | 'magnet_score'
  | 'crit'
  | 'master_escape'
  | 'dash_nova'
  | 'chain_volt'
  | 'twin_orbit'
  | 'vamp_core'
  | 'frost_pulse'
  | 'plasma_meteor'
  | 'explosive_ko'
  | 'nano_regen'
  | 'titan_hull'
  | 'drone_overclock'
  | 'drone_medic'
  | 'drone_wingman'
  | 'bullet_speed'
  | 'splash_size'
  | 'dash_range'
  | 'combo_extender'
  | 'armor_plating'
  | 'relic_magnet'
  | 'spread_control'
  | 'drone_damage';

export interface BuffDefinition {
  id: BuffId;
  name: string;
  tag: string;
  description: string;
  accent: 'brass' | 'jade' | 'coral';
  maxStacks: number;
  rarity?: 'standard' | 'relic';
}

export interface FloatingJoystickState {
  active: boolean;
  originX: number;
  originY: number;
  knobX: number;
  knobY: number;
  radius: number;
  vecX: number;
  vecY: number;
}

export interface PlayerStats {
  damage: number;
  fireRate: number; // shots per second
  projectiles: number;
  pierce: number;
  critChance: number; // 0..0.75
  moveSpeedMult: number;
  dashCooldownMult: number;
  magnetMult: number;
  scoreMult: number;
  assistantLevel: number; // 1 = starter BIT-01, up to 4
  hasMasterEscape: boolean;
  hasDashNova: boolean;
  hasChainVolt: boolean;
  hasTwinOrbit: boolean;
  hasVampCore: boolean;
  hasFrostPulse: boolean;
  hasPlasmaMeteor: boolean;
  hasExplosiveKo: boolean;
  hpRegenPerSec: number;
  assistantFireRateMult: number;
  assistantDamageMult: number;
  hasDroneMedic: boolean;
  hasDroneWingman: boolean;
  projectileSpeedMult: number;
  attackRangeMult: number;
  projectileSizeMult: number;
  dashDurationMult: number;
  comboWindowBonus: number;
  damageReduction: number;
  heartDropBonus: number;
}

export interface ActiveBuffStack {
  id: BuffId;
  stacks: number;
}

export interface CareerStats {
  bestScore: number;
  highestStage: number;
  totalRuns: number;
  totalKills: number;
  totalBossesDefeated: number;
  totalCrystals: number;
}

export interface SavedRunProgress {
  stage: number;
  score: number;
  maxHp: number;
  activeBuffs: ActiveBuffStack[];
  playerStats: PlayerStats;
  crystalsCollected: number;
  enemiesDefeated: number;
  bossesDefeated: number;
  nearMissCount: number;
  elapsedSeconds: number;
  updatedAt: number;
}

export interface Vec2 {
  x: number;
  y: number;
}

export interface Player {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  tilt: number;
  scaleX: number;
  scaleY: number;
  eyeAngle: number;
  hp: number;
  maxHp: number;
  ghostHp: number;
  shieldActive: boolean;
  invulnTimer: number;
  hurtFlashTimer: number;
  dashTimer: number;
  dashCooldown: number;
  dashMaxCooldown: number;
  dashDirX: number;
  dashDirY: number;
  thrustIntensity: number;
  bobPhase: number;
  afterimageTimer: number;
  fireCooldown: number;
  muzzleFlashTimer: number;
}

export interface Companion {
  x: number;
  y: number;
  orbitAngle: number;
  fireCooldown: number;
  aimAngle: number;
  muzzleFlashTimer: number;
  pulsePhase: number;
}

export interface Projectile {
  active: boolean;
  fromCompanion: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  isCrit: boolean;
  pierceLeft: number;
  life: number;
  hitIds: number[];
  angle: number;
  bouncesLeft?: number;
}

export interface Crystal {
  id: number;
  kind: CrystalKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  value: number;
  rotation: number;
  rotSpeed: number;
  bobOffset: number;
  life: number;
  maxLife: number;
  magnetized: boolean;
}

export interface Hazard {
  id: number;
  kind: HazardKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  flashTimer: number;
  koTimer: number;
  rotation: number;
  rotSpeed: number;
  phase: 'telegraph' | 'active' | 'ko';
  timer: number;
  telegraphDuration: number;
  targetY: number;
  bouncesLeft: number;
  direction: 1 | -1;
  nearMissed: boolean;
  wobblePhase: number;
  scoreValue: number;
  slowTimer?: number;
  enemyTier?: EnemyTier;
  fireCooldown?: number;
  baseY?: number;
  def?: number;
  dashLockTimer?: number;
  dashTargetX?: number;
  dashTargetY?: number;
}

export interface Boss {
  active: boolean;
  name: string;
  stage: number;
  x: number;
  y: number;
  baseY: number;
  radius: number;
  hp: number;
  maxHp: number;
  ghostHp: number;
  flashTimer: number;
  phase:
    | 'enter'
    | 'idle'
    | 'telegraph_laser'
    | 'firing_laser'
    | 'telegraph_volley'
    | 'telegraph_charge'
    | 'charging'
    | 'returning'
    | 'telegraph_rain'
    | 'ko';
  stateTimer: number;
  attackCooldown: number;
  laserY: number;
  laserThickness: number;
  drillRotation: number;
  wobblePhase: number;
  koTimer: number;
  enraged: boolean;
  homeX?: number;
  chargeY?: number;
  lastPattern?: number;
  volleyPulse?: number;
  def?: number;
  evolutionTier?: number;
  comboChain?: number;
  extraLaserY?: number | null;
}

export interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  shape: 'shard' | 'circle' | 'spark' | 'ring';
  gravity: number;
  rotation: number;
  rotSpeed: number;
  drag: number;
}

export interface Afterimage {
  active: boolean;
  x: number;
  y: number;
  tilt: number;
  scaleX: number;
  scaleY: number;
  life: number;
  maxLife: number;
}

export interface FloatingText {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

export interface HudSnapshot {
  mode: GameMode;
  dashboardOpen: boolean;
  score: number;
  bestScore: number;
  hp: number;
  maxHp: number;
  ghostHp: number;
  shieldActive: boolean;
  stage: number;
  stageProgress: number;
  stageGoal: number;
  isBossStage: boolean;
  bossActive: boolean;
  bossName: string;
  bossHp: number;
  bossMaxHp: number;
  bossGhostHp: number;
  bossEvolutionTier: number;
  savedStage: number;
  savedScore: number;
  combo: number;
  comboTimerRatio: number;
  crystalsCollected: number;
  enemiesDefeated: number;
  bossesDefeated: number;
  nearMissCount: number;
  dashReadyRatio: number;
  masterEscapeReadyRatio: number;
  elapsedSeconds: number;
  isNewRecord: boolean;
  muted: boolean;
  scoreTick: number;
  hurtTick: number;
  stageBannerText: string;
  stageBannerTick: number;
  buffChoices: BuffDefinition[];
  activeBuffs: ActiveBuffStack[];
  playerStats: PlayerStats;
  career: CareerStats;
}

export interface DifficultyProfile {
  stage: number;
  hazardInterval: number;
  stalactiteSpeed: number;
  magmaSpeed: number;
  droneSpeed: number;
  maxActiveHazards: number;
  telegraphDuration: number;
  magmaChance: number;
  droneChance: number;
  crystalInterval: number;
  enemyHpMult: number;
}

export interface WorldBounds {
  width: number;
  height: number;
  ceilingY: number;
  floorY: number;
  marginX: number;
}
