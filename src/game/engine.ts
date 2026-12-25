import { SoundEngine } from './audio';
import { CavernRenderer } from './renderer';
import {
  GAME_CONSTANTS,
  PALETTE,
  addBuffStack,
  advanceCombo,
  applyBuffToStats,
  applyDefense,
  applyPlayerDamage,
  buildRecoveredProgressFromCareer,
  circlesOverlap,
  clamp,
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
  damp,
  decayCombo,
  getBaseHazardHp,
  getBossDefense,
  getBossEvolutionTier,
  getBossNameForStage,
  getEnemyDamage,
  getEnemyDefense,
  getEnemyTierForStage,
  getEnemyTierOfKind,
  isBossStage,
  isNearMiss,
  mapClientToStage,
  pickBuffChoices,
  pickSafeCrystalPosition,
  selectCrystalKind,
  selectHazardKind,
  shouldDropHeartOrb,
  triggerPlayerDash,
} from './rules';
import type {
  ActiveBuffStack,
  Afterimage,
  Boss,
  BuffDefinition,
  BuffId,
  CareerStats,
  Companion,
  Crystal,
  FloatingJoystickState,
  FloatingText,
  GameMode,
  Hazard,
  HudSnapshot,
  Particle,
  Player,
  PlayerStats,
  Projectile,
  SavedRunProgress,
  WorldBounds,
} from './types';

const CAREER_STORAGE_KEY = 'krystal_drift_career_v1';
const RUN_PROGRESS_KEY = 'krystal_drift_progress_v1';
const PARTICLE_POOL_SIZE = 280;
const AFTERIMAGE_POOL_SIZE = 16;
const FLOAT_TEXT_POOL_SIZE = 34;
const PROJECTILE_POOL_SIZE = 96;

function createInactiveBoss(): Boss {
  return {
    active: false,
    name: 'COLOSSUS DRILL-X',
    stage: 5,
    x: 0,
    y: 0,
    baseY: 0,
    radius: 58,
    hp: 0,
    maxHp: 340,
    ghostHp: 0,
    flashTimer: 0,
    phase: 'enter',
    stateTimer: 0,
    attackCooldown: 1.5,
    laserY: 0,
    laserThickness: 34,
    drillRotation: 0,
    wobblePhase: 0,
    koTimer: 0,
    enraged: false,
  };
}

export class GameEngine {
  private container: HTMLElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private renderer: CavernRenderer;
  private sound: SoundEngine;
  private onHudChange: (snapshot: HudSnapshot) => void;

  private rafId: number | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private lastTimestamp: number = 0;
  private worldTime: number = 0;
  private elapsedSeconds: number = 0;
  private bounds: WorldBounds;
  private portraitRotated = false;

  private mode: GameMode = 'title';
  private dashboardOpen = false;
  private modeBeforeDashboard: GameMode = 'title';

  private player: Player;
  private companion: Companion;
  private playerStats: PlayerStats;
  private activeBuffs: ActiveBuffStack[] = [];
  private buffChoices: BuffDefinition[] = [];
  private boss: Boss = createInactiveBoss();
  private career: CareerStats;

  private crystals: Crystal[] = [];
  private hazards: Hazard[] = [];
  private projectiles: Projectile[] = [];
  private particles: Particle[] = [];
  private afterimages: Afterimage[] = [];
  private floatingTexts: FloatingText[] = [];
  private particleCursor = 0;
  private afterimageCursor = 0;
  private textCursor = 0;
  private projectileCursor = 0;

  private nextId = 1;
  private savedProgress: SavedRunProgress | null = null;
  private score = 0;
  private isNewRecord = false;
  private stage = 1;
  private stageProgress = 0;
  private stageGoal = 6;
  private combo = 0;
  private comboTimer = 0;
  private crystalsCollected = 0;
  private enemiesDefeated = 0;
  private bossesDefeated = 0;
  private nearMissCount = 0;
  private scoreTick = 0;
  private hurtTick = 0;
  private stageBannerText = '';
  private stageBannerTick = 0;

  private hazardSpawnTimer = 0.8;
  private crystalSpawnTimer = 0.5;
  private hitstopTimer = 0;
  private trauma = 0;
  private shakeX = 0;
  private shakeY = 0;
  private defeatBeatTimer = 0;
  private pendingGameOver = false;
  private pendingStageClear = false;
  private stageClearDelay = 0;
  private hudEmitTimer = 0;
  private needsStaticRedraw = true;
  private lastHudKey = '';

  // Relic runtime trackers
  private recentBuffIds: BuffId[] = [];
  private masterEscapeCooldown = 0;
  private orbitBladeAngle = 0;
  private orbitHitCooldowns = new Map<number, number>();
  private frostPulseTimer = 6.0;
  private plasmaMeteorTimer = 5.0;
  private droneMedicTimer = 5.0;
  private wingman: Companion;

  // Input hub (Multi-touch Floating Virtual Joystick + Keyboard)
  private heldKeys = new Set<string>();
  private dashBufferTimer = 0;
  private joystickPointerId: number | null = null;
  private joystick: FloatingJoystickState = {
    active: false,
    originX: 0,
    originY: 0,
    knobX: 0,
    knobY: 0,
    radius: 52,
    vecX: 0,
    vecY: 0,
  };

  // Bound listeners
  private handleKeyDownBound: (e: KeyboardEvent) => void;
  private handleKeyUpBound: (e: KeyboardEvent) => void;
  private handleBlurBound: () => void;
  private handleVisibilityBound: () => void;
  private handlePageHideBound: () => void;
  private handlePointerDownBound: (e: PointerEvent) => void;
  private handlePointerMoveBound: (e: PointerEvent) => void;
  private handlePointerUpBound: (e: PointerEvent) => void;

  constructor(container: HTMLElement, onHudChange: (snapshot: HudSnapshot) => void) {
    this.container = container;
    this.onHudChange = onHudChange;
    this.renderer = new CavernRenderer();
    this.sound = new SoundEngine();

    this.canvas = document.createElement('canvas');
    this.canvas.className = 'block w-full h-full';
    this.canvas.setAttribute('data-testid', 'game-canvas');
    this.canvas.tabIndex = 0;
    this.canvas.style.outline = 'none';
    this.container.appendChild(this.canvas);

    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('Could not initialize Canvas 2D context');
    this.ctx = ctx;

    this.career = this.loadCareerStats();
    this.savedProgress = this.loadSavedProgress();
    if (!this.savedProgress && this.career.highestStage > 1) {
      const recovered = buildRecoveredProgressFromCareer(this.career);
      if (recovered) {
        this.savedProgress = recovered;
        try {
          localStorage.setItem(RUN_PROGRESS_KEY, JSON.stringify(recovered));
        } catch {
          // Ignore storage errors
        }
      }
    }
    this.bounds = computeWorldBounds(container.clientWidth || 1280, container.clientHeight || 720);
    this.player = createInitialPlayer(this.bounds);
    this.playerStats = createInitialPlayerStats();
    this.companion = {
      x: this.player.x - 46,
      y: this.player.y - 34,
      orbitAngle: 0,
      fireCooldown: 0.5,
      aimAngle: 0,
      muzzleFlashTimer: 0,
      pulsePhase: 0,
    };
    this.wingman = {
      x: this.player.x + 52,
      y: this.player.y - 34,
      orbitAngle: Math.PI,
      fireCooldown: 0.65,
      aimAngle: 0,
      muzzleFlashTimer: 0,
      pulsePhase: 0,
    };

    this.initPools();
    this.seedTitleShowcase();

    this.handleKeyDownBound = this.handleKeyDown.bind(this);
    this.handleKeyUpBound = this.handleKeyUp.bind(this);
    this.handleBlurBound = this.handleFocusLoss.bind(this);
    this.handleVisibilityBound = () => {
      if (document.hidden) {
        this.persistActiveRunIfNeeded();
        this.handleFocusLoss();
      }
    };
    this.handlePageHideBound = () => {
      this.persistActiveRunIfNeeded();
    };
    this.handlePointerDownBound = this.handlePointerDown.bind(this);
    this.handlePointerMoveBound = this.handlePointerMove.bind(this);
    this.handlePointerUpBound = this.handlePointerUp.bind(this);

    this.resizeCanvas();
    this.bindEvents();

    const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    if (params?.get('autostart') === '1') {
      this.startGame();
    } else {
      this.setMode('title');
      this.emitHud(true);
    }

    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private initPools(): void {
    this.particles = Array.from({ length: PARTICLE_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 4,
      life: 0,
      maxLife: 1,
      color: PALETTE.jade,
      shape: 'circle',
      gravity: 0,
      rotation: 0,
      rotSpeed: 0,
      drag: 0.96,
    }));

    this.afterimages = Array.from({ length: AFTERIMAGE_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      tilt: 0,
      scaleX: 1,
      scaleY: 1,
      life: 0,
      maxLife: 0.22,
    }));

    this.floatingTexts = Array.from({ length: FLOAT_TEXT_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      vy: -50,
      text: '',
      color: PALETTE.alabaster,
      size: 18,
      life: 0,
      maxLife: 0.9,
    }));

    this.projectiles = Array.from({ length: PROJECTILE_POOL_SIZE }, () => ({
      active: false,
      fromCompanion: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      radius: 6,
      damage: 14,
      isCrit: false,
      pierceLeft: 0,
      life: 0,
      hitIds: [],
      angle: 0,
    }));
  }

  private loadCareerStats(): CareerStats {
    try {
      const raw = localStorage.getItem(CAREER_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<CareerStats>;
        return {
          bestScore: Math.max(0, Math.floor(parsed.bestScore || 0)),
          highestStage: Math.max(1, Math.floor(parsed.highestStage || 1)),
          totalRuns: Math.max(0, Math.floor(parsed.totalRuns || 0)),
          totalKills: Math.max(0, Math.floor(parsed.totalKills || 0)),
          totalBossesDefeated: Math.max(0, Math.floor(parsed.totalBossesDefeated || 0)),
          totalCrystals: Math.max(0, Math.floor(parsed.totalCrystals || 0)),
        };
      }
      // Migrate legacy best score if present
      const legacy = Number(localStorage.getItem('krystal_drift_best_v1') || 0);
      const base = createInitialCareerStats();
      if (Number.isFinite(legacy) && legacy > 0) {
        base.bestScore = Math.floor(legacy);
      }
      return base;
    } catch {
      return createInitialCareerStats();
    }
  }

  private saveCareerStats(): void {
    try {
      const existingRaw = localStorage.getItem(CAREER_STORAGE_KEY);
      if (existingRaw) {
        const parsed = JSON.parse(existingRaw) as Partial<CareerStats>;
        this.career.bestScore = Math.max(this.career.bestScore, Math.floor(parsed.bestScore || 0));
        this.career.highestStage = Math.max(this.career.highestStage, Math.floor(parsed.highestStage || 1));
        this.career.totalRuns = Math.max(this.career.totalRuns, Math.floor(parsed.totalRuns || 0));
        this.career.totalKills = Math.max(this.career.totalKills, Math.floor(parsed.totalKills || 0));
        this.career.totalBossesDefeated = Math.max(
          this.career.totalBossesDefeated,
          Math.floor(parsed.totalBossesDefeated || 0)
        );
        this.career.totalCrystals = Math.max(this.career.totalCrystals, Math.floor(parsed.totalCrystals || 0));
      }
      localStorage.setItem(CAREER_STORAGE_KEY, JSON.stringify(this.career));
      localStorage.setItem('krystal_drift_best_v1', String(Math.floor(this.career.bestScore)));
    } catch {
      // Ignore storage errors
    }
  }

  private loadSavedProgress(): SavedRunProgress | null {
    try {
      const raw = localStorage.getItem(RUN_PROGRESS_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<SavedRunProgress>;
      if (!parsed || typeof parsed.stage !== 'number' || parsed.stage < 1) return null;
      const baseStats = createInitialPlayerStats();
      const mergedStats: PlayerStats = { ...baseStats, ...(parsed.playerStats || {}) };
      return {
        stage: Math.max(1, Math.floor(parsed.stage)),
        score: Math.max(0, Math.floor(parsed.score || 0)),
        maxHp: Math.max(GAME_CONSTANTS.PLAYER_MAX_HP, Math.floor(parsed.maxHp || GAME_CONSTANTS.PLAYER_MAX_HP)),
        activeBuffs: Array.isArray(parsed.activeBuffs) ? parsed.activeBuffs : [],
        playerStats: mergedStats,
        crystalsCollected: Math.max(0, Math.floor(parsed.crystalsCollected || 0)),
        enemiesDefeated: Math.max(0, Math.floor(parsed.enemiesDefeated || 0)),
        bossesDefeated: Math.max(0, Math.floor(parsed.bossesDefeated || 0)),
        nearMissCount: Math.max(0, Math.floor(parsed.nearMissCount || 0)),
        elapsedSeconds: Math.max(0, Number(parsed.elapsedSeconds || 0)),
        updatedAt: Number(parsed.updatedAt || Date.now()),
      };
    } catch {
      return null;
    }
  }

  private saveRunProgress(): void {
    try {
      const snap: SavedRunProgress = {
        stage: Math.max(1, this.stage),
        score: Math.max(0, Math.floor(this.score)),
        maxHp: Math.max(GAME_CONSTANTS.PLAYER_MAX_HP, Math.floor(this.player.maxHp)),
        activeBuffs: this.activeBuffs.map((b) => ({ ...b })),
        playerStats: { ...this.playerStats },
        crystalsCollected: this.crystalsCollected,
        enemiesDefeated: this.enemiesDefeated,
        bossesDefeated: this.bossesDefeated,
        nearMissCount: this.nearMissCount,
        elapsedSeconds: this.elapsedSeconds,
        updatedAt: Date.now(),
      };
      this.savedProgress = snap;
      localStorage.setItem(RUN_PROGRESS_KEY, JSON.stringify(snap));
    } catch {
      // Ignore storage errors
    }
  }

  private persistActiveRunIfNeeded(): void {
    if (this.mode === 'playing' || this.mode === 'paused' || this.mode === 'buff_select') {
      this.saveRunProgress();
    }
  }

  private clearSavedProgress(): void {
    this.savedProgress = null;
    try {
      localStorage.removeItem(RUN_PROGRESS_KEY);
    } catch {
      // Ignore storage errors
    }
  }

  private seedTitleShowcase(): void {
    this.crystals = [];
    this.hazards = [];
    this.boss = createInactiveBoss();
    this.player = createInitialPlayer(this.bounds);
    this.player.x = this.bounds.width * 0.68;
    this.player.y = this.bounds.ceilingY + (this.bounds.floorY - this.bounds.ceilingY) * 0.56;
    this.player.eyeAngle = -Math.PI * 0.88;
    this.companion.orbitAngle = Math.PI * 0.85;
    this.companion.x = this.player.x - 94;
    this.companion.y = this.player.y - 56;
    this.companion.aimAngle = -0.1;

    const slots = [
      { rx: 0.56, ry: 0.34, kind: 'jade' as const },
      { rx: 0.82, ry: 0.38, kind: 'relic' as const },
      { rx: 0.78, ry: 0.72, kind: 'jade' as const },
      { rx: 0.62, ry: 0.76, kind: 'shield' as const },
    ];
    for (const s of slots) {
      this.crystals.push({
        id: this.nextId++,
        kind: s.kind,
        x: this.bounds.width * s.rx,
        y: this.bounds.ceilingY + (this.bounds.floorY - this.bounds.ceilingY) * s.ry,
        vx: 0,
        vy: 0,
        radius: 20,
        value: 10,
        rotation: (s.rx - 0.5) * 0.7,
        rotSpeed: s.kind === 'relic' ? 0.5 : 0.25,
        bobOffset: s.rx * 12,
        life: 99,
        maxLife: 99,
        magnetized: false,
      });
    }
  }

  private setMode(next: GameMode): void {
    this.mode = next;
    if (typeof document !== 'undefined') {
      document.body.dataset.state = next;
    }
  }

  private bindEvents(): void {
    window.addEventListener('keydown', this.handleKeyDownBound, { passive: false });
    window.addEventListener('keyup', this.handleKeyUpBound);
    window.addEventListener('blur', this.handleBlurBound);
    document.addEventListener('visibilitychange', this.handleVisibilityBound);
    window.addEventListener('pagehide', this.handlePageHideBound);
    this.canvas.addEventListener('pointerdown', this.handlePointerDownBound);
    window.addEventListener('pointermove', this.handlePointerMoveBound);
    window.addEventListener('pointerup', this.handlePointerUpBound);
    window.addEventListener('pointercancel', this.handlePointerUpBound);

    this.resizeObserver = new ResizeObserver(() => this.resizeCanvas());
    this.resizeObserver.observe(this.container);
  }

  public setPortraitRotated(rotated: boolean): void {
    if (this.portraitRotated === rotated) return;
    this.portraitRotated = rotated;
    this.resizeCanvas();
  }

  private resizeCanvas(): void {
    const cssW = Math.max(320, Math.round(this.container.clientWidth || window.innerWidth));
    const cssH = Math.max(300, Math.round(this.container.clientHeight || window.innerHeight));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.canvas.width = Math.round(cssW * dpr);
    this.canvas.height = Math.round(cssH * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const prevW = this.bounds.width;
    this.bounds = computeWorldBounds(cssW, cssH);

    if (this.mode === 'title') {
      this.seedTitleShowcase();
    } else if (prevW > 0) {
      clampPlayerToBounds(this.player, this.bounds);
    }
    this.needsStaticRedraw = true;
  }

  private screenToWorld(clientX: number, clientY: number): { x: number; y: number } {
    return mapClientToStage(
      clientX,
      clientY,
      window.innerWidth,
      window.innerHeight,
      this.portraitRotated
    );
  }

  private resetJoystick(): void {
    this.joystickPointerId = null;
    this.joystick.active = false;
    this.joystick.vecX = 0;
    this.joystick.vecY = 0;
  }

  private handlePointerDown(e: PointerEvent): void {
    this.sound.unlock();
    if (this.mode !== 'playing' || this.dashboardOpen) return;
    if (e.button === 2) {
      this.dashBufferTimer = 0.14;
      return;
    }
    // Only bind a single floating joystick pointer; ignore extra touches so right thumb can hit Dash simultaneously
    if (this.joystickPointerId !== null) return;
    const pos = this.screenToWorld(e.clientX, e.clientY);
    // Keep right edge strip free for thumb Dash button; anchor anywhere in left/center 82% of stage
    if (pos.x > this.bounds.width * 0.84 && pos.y > this.bounds.height * 0.6) {
      return;
    }
    this.joystickPointerId = e.pointerId;
    this.joystick.active = true;
    this.joystick.radius = this.bounds.height <= 520 ? 48 : 56;
    this.joystick.originX = clamp(pos.x, this.joystick.radius + 10, this.bounds.width - this.joystick.radius - 10);
    this.joystick.originY = clamp(pos.y, this.joystick.radius + 10, this.bounds.height - this.joystick.radius - 10);
    this.joystick.knobX = this.joystick.originX;
    this.joystick.knobY = this.joystick.originY;
    this.joystick.vecX = 0;
    this.joystick.vecY = 0;
  }

  private handlePointerMove(e: PointerEvent): void {
    if (this.joystickPointerId !== e.pointerId || !this.joystick.active) return;
    if (this.mode !== 'playing' || this.dashboardOpen) {
      this.resetJoystick();
      return;
    }
    const pos = this.screenToWorld(e.clientX, e.clientY);
    const dx = pos.x - this.joystick.originX;
    const dy = pos.y - this.joystick.originY;
    const dist = Math.hypot(dx, dy);
    const maxR = this.joystick.radius;
    const deadzone = 5;

    if (dist <= deadzone) {
      this.joystick.knobX = this.joystick.originX;
      this.joystick.knobY = this.joystick.originY;
      this.joystick.vecX = 0;
      this.joystick.vecY = 0;
      return;
    }

    const clamped = Math.min(dist, maxR);
    const nx = dx / dist;
    const ny = dy / dist;
    this.joystick.knobX = this.joystick.originX + nx * clamped;
    this.joystick.knobY = this.joystick.originY + ny * clamped;
    // Crisp high-responsiveness analog curve so small thumb movements reach full speed quickly
    const rawMag = clamp((clamped - deadzone) / (maxR - deadzone), 0, 1);
    const curved = Math.min(1, Math.pow(rawMag, 0.72));
    this.joystick.vecX = nx * curved;
    this.joystick.vecY = ny * curved;
  }

  private handlePointerUp(e: PointerEvent): void {
    if (this.joystickPointerId === e.pointerId) {
      this.resetJoystick();
    }
  }

  private handleFocusLoss(): void {
    this.heldKeys.clear();
    this.resetJoystick();
  }

  private handleKeyDown(e: KeyboardEvent): void {
    const code = e.code;
    const isGameKey =
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space' ||
      code === 'Tab';
    if (isGameKey) e.preventDefault();
    if (e.repeat) return;

    this.sound.unlock();

    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (code === 'Tab') {
      this.toggleDashboard();
      return;
    }

    if (this.dashboardOpen) {
      if (code === 'Escape') {
        this.closeDashboard();
      }
      return;
    }

    if (this.mode === 'buff_select') {
      // Digit shortcuts let keyboard players select buffs directly via window event
      if (code === 'Digit1' && this.buffChoices[0]) {
        window.dispatchEvent(new CustomEvent('krystal-pick-buff', { detail: this.buffChoices[0].id }));
      } else if (code === 'Digit2' && this.buffChoices[1]) {
        window.dispatchEvent(new CustomEvent('krystal-pick-buff', { detail: this.buffChoices[1].id }));
      } else if (code === 'Digit3' && this.buffChoices[2]) {
        window.dispatchEvent(new CustomEvent('krystal-pick-buff', { detail: this.buffChoices[2].id }));
      }
      return;
    }

    if (this.mode === 'title') {
      if (code === 'Enter' || code === 'Space') this.startGame();
      return;
    }

    if (this.mode === 'gameover') {
      if (code === 'Enter' || code === 'Space' || code === 'KeyR') this.restartGame();
      return;
    }

    if (code === 'KeyP' || code === 'Escape') {
      if (this.mode === 'playing') this.pauseGame();
      else if (this.mode === 'paused') this.resumeGame();
      return;
    }

    if (code === 'KeyR' && (this.mode === 'playing' || this.mode === 'paused')) {
      this.restartGame();
      return;
    }

    this.heldKeys.add(code);
    if (this.mode === 'playing' && (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight')) {
      this.dashBufferTimer = 0.14;
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.heldKeys.delete(e.code);
  }

  public startGame(): void {
    const savedStage = this.savedProgress?.stage ?? 1;
    if (this.career.highestStage > savedStage && this.career.highestStage > 1) {
      this.continueFromHighestStage();
      return;
    }
    if (this.savedProgress && this.savedProgress.stage > 1) {
      this.continueSavedRun();
      return;
    }
    this.startFreshGame();
  }

  public continueFromHighestStage(): void {
    const recovered = buildRecoveredProgressFromCareer(this.career);
    if (!recovered) {
      this.startFreshGame();
      return;
    }
    this.savedProgress = recovered;
    try {
      localStorage.setItem(RUN_PROGRESS_KEY, JSON.stringify(recovered));
    } catch {
      // Ignore storage errors
    }
    this.continueSavedRun();
  }

  public startFreshGame(): void {
    this.sound.unlock();
    this.sound.playStart();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.dashboardOpen = false;
    this.canvas.focus({ preventScroll: true });
    this.heldKeys.clear();
    this.resetJoystick();
    this.resetRunState();
    this.clearSavedProgress();
    this.career.totalRuns += 1;
    this.saveCareerStats();
    this.saveRunProgress();
    this.setMode('playing');
    this.announceStage(1);
    this.emitHud(true);
  }

  public continueSavedRun(): void {
    const save = this.savedProgress ?? this.loadSavedProgress();
    if (!save) {
      this.startFreshGame();
      return;
    }
    this.sound.unlock();
    this.sound.playStart();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.dashboardOpen = false;
    this.canvas.focus({ preventScroll: true });
    this.heldKeys.clear();
    this.resetJoystick();
    this.resetRunState();

    // Restore full checkpoint progress without losing buffs or stage!
    this.stage = Math.max(1, save.stage);
    this.stageProgress = 0;
    this.stageGoal = computeStageGoal(this.stage);
    this.score = save.score;
    this.playerStats = { ...createInitialPlayerStats(), ...save.playerStats };
    this.activeBuffs = save.activeBuffs.map((b) => ({ ...b }));
    this.player.maxHp = Math.max(GAME_CONSTANTS.PLAYER_MAX_HP, save.maxHp);
    this.player.hp = this.player.maxHp;
    this.player.ghostHp = this.player.maxHp;
    this.player.dashMaxCooldown = GAME_CONSTANTS.DASH_COOLDOWN * this.playerStats.dashCooldownMult;
    this.crystalsCollected = save.crystalsCollected;
    this.enemiesDefeated = save.enemiesDefeated;
    this.bossesDefeated = save.bossesDefeated;
    this.nearMissCount = save.nearMissCount;
    this.elapsedSeconds = save.elapsedSeconds;

    if (isBossStage(this.stage)) {
      this.spawnBossForStage(this.stage);
      this.hazardSpawnTimer = 1.8;
    } else {
      this.hazardSpawnTimer = 0.75;
    }

    this.career.totalRuns += 1;
    this.saveCareerStats();
    this.setMode('playing');
    this.announceStage(this.stage);
    this.emitHud(true);
  }

  public restartGame(): void {
    // Restarting from Game Over retries current saved stage so progress is NEVER wiped!
    if (this.savedProgress && this.savedProgress.stage >= 1) {
      this.continueSavedRun();
    } else {
      this.startFreshGame();
    }
  }

  public pauseGame(): void {
    if (this.mode !== 'playing') return;
    this.sound.playUiClick();
    this.saveRunProgress();
    this.heldKeys.clear();
    this.resetJoystick();
    this.needsStaticRedraw = true;
    this.setMode('paused');
    this.emitHud(true);
  }

  public resumeGame(): void {
    if (this.mode !== 'paused') return;
    this.sound.playUiClick();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.canvas.focus({ preventScroll: true });
    this.heldKeys.clear();
    this.lastTimestamp = performance.now();
    this.setMode('playing');
    this.emitHud(true);
  }

  public returnToTitle(): void {
    this.sound.playUiClick();
    this.persistActiveRunIfNeeded();
    this.dashboardOpen = false;
    this.heldKeys.clear();
    this.resetJoystick();
    this.pendingGameOver = false;
    this.pendingStageClear = false;
    this.clearEffects();
    this.seedTitleShowcase();
    this.setMode('title');
    this.emitHud(true);
  }

  public openDashboard(): void {
    if (this.dashboardOpen) return;
    this.sound.playUiClick();
    this.modeBeforeDashboard = this.mode;
    this.dashboardOpen = true;
    this.heldKeys.clear();
    this.resetJoystick();
    if (this.mode === 'playing') {
      this.needsStaticRedraw = true;
      this.setMode('paused');
    }
    this.emitHud(true);
  }

  public closeDashboard(): void {
    if (!this.dashboardOpen) return;
    this.sound.playUiClick();
    this.dashboardOpen = false;
    if (this.modeBeforeDashboard === 'playing') {
      this.lastTimestamp = performance.now();
      this.setMode('playing');
      this.canvas.focus({ preventScroll: true });
    }
    this.emitHud(true);
  }

  public toggleDashboard(): void {
    if (this.dashboardOpen) this.closeDashboard();
    else this.openDashboard();
  }

  public selectBuff(buffId: BuffId): void {
    if (this.mode !== 'buff_select') return;
    this.sound.playBuffPick();
    this.playerStats = applyBuffToStats(this.playerStats, buffId, this.player);
    this.activeBuffs = addBuffStack(this.activeBuffs, buffId);
    this.buffChoices = [];

    // Advance to the next stage cleanly!
    this.stage += 1;
    this.stageProgress = 0;
    this.stageGoal = computeStageGoal(this.stage);
    if (this.stage > this.career.highestStage) {
      this.career.highestStage = this.stage;
    }
    this.saveCareerStats();
    this.saveRunProgress();

    // Clear stray hazards for a clean opening beat on the new stage
    this.hazards = [];
    this.clearProjectiles();
    this.hazardSpawnTimer = isBossStage(this.stage) ? 1.8 : 0.75;
    this.spawnShockwave(this.player.x, this.player.y, PALETTE.brassBright, 52);

    if (isBossStage(this.stage)) {
      this.spawnBossForStage(this.stage);
    }

    this.lastTimestamp = performance.now();
    this.setMode('playing');
    this.announceStage(this.stage);
    this.canvas.focus({ preventScroll: true });
    this.emitHud(true);
  }

  public triggerDashFromUi(): void {
    this.sound.unlock();
    if (this.mode === 'playing') this.dashBufferTimer = 0.14;
  }

  public toggleMute(): void {
    this.sound.unlock();
    this.sound.toggleMute();
    this.emitHud(true);
  }

  private announceStage(stage: number): void {
    const tier = getEnemyTierForStage(stage);
    const tierRoman = tier === 4 ? 'IV' : tier === 3 ? 'III' : tier === 2 ? 'II' : 'I';
    if (isBossStage(stage)) {
      this.stageBannerText = `STAGE ${stage} · BOSS MUNCUL`;
    } else if (stage === 6 || stage === 11 || stage === 16) {
      this.stageBannerText = `STAGE ${stage} · MUSUH TIER ${tierRoman}`;
      this.spawnFloatingText(
        this.bounds.width * 0.5,
        this.bounds.ceilingY + 115,
        `TIER ${tierRoman} TERBUKA!`,
        PALETTE.brassBright,
        24
      );
    } else {
      this.stageBannerText = `STAGE ${stage}`;
    }
    this.stageBannerTick += 1;
  }

  private resetRunState(): void {
    this.player = createInitialPlayer(this.bounds);
    this.playerStats = createInitialPlayerStats();
    this.activeBuffs = [];
    this.buffChoices = [];
    this.recentBuffIds = [];
    this.masterEscapeCooldown = 0;
    this.orbitBladeAngle = 0;
    this.orbitHitCooldowns.clear();
    this.frostPulseTimer = 6.0;
    this.plasmaMeteorTimer = 5.0;
    this.droneMedicTimer = 5.0;
    this.boss = createInactiveBoss();
    this.companion = {
      x: this.player.x - 48,
      y: this.player.y - 36,
      orbitAngle: 0,
      fireCooldown: 0.45,
      aimAngle: 0,
      muzzleFlashTimer: 0,
      pulsePhase: 0,
    };
    this.wingman = {
      x: this.player.x + 52,
      y: this.player.y - 34,
      orbitAngle: Math.PI,
      fireCooldown: 0.65,
      aimAngle: 0,
      muzzleFlashTimer: 0,
      pulsePhase: 0,
    };

    this.crystals = [];
    this.hazards = [];
    this.clearEffects();

    this.score = 0;
    this.isNewRecord = false;
    this.stage = 1;
    this.stageProgress = 0;
    this.stageGoal = computeStageGoal(1);
    this.combo = 0;
    this.comboTimer = 0;
    this.crystalsCollected = 0;
    this.enemiesDefeated = 0;
    this.bossesDefeated = 0;
    this.nearMissCount = 0;
    this.elapsedSeconds = 0;
    this.hazardSpawnTimer = 0.65;
    this.crystalSpawnTimer = 0.35;
    this.hitstopTimer = 0;
    this.trauma = 0;
    this.shakeX = 0;
    this.shakeY = 0;
    this.dashBufferTimer = 0;
    this.defeatBeatTimer = 0;
    this.pendingGameOver = false;
    this.pendingStageClear = false;
    this.stageClearDelay = 0;

    // Seed two welcoming crystals + one starter target so auto-attack shines immediately!
    this.spawnCrystal(true, 0.28, 0.45);
    this.spawnCrystal(true, 0.72, 0.42);
    this.spawnHazard('magma', 0.78);
  }

  private clearProjectiles(): void {
    for (const pr of this.projectiles) pr.active = false;
  }

  private clearEffects(): void {
    this.clearProjectiles();
    for (const p of this.particles) p.active = false;
    for (const img of this.afterimages) img.active = false;
    for (const t of this.floatingTexts) t.active = false;
  }

  private getMovementInput(): { x: number; y: number } {
    let x = 0;
    let y = 0;
    if (this.heldKeys.has('ArrowLeft') || this.heldKeys.has('KeyA')) x -= 1;
    if (this.heldKeys.has('ArrowRight') || this.heldKeys.has('KeyD')) x += 1;
    if (this.heldKeys.has('ArrowUp') || this.heldKeys.has('KeyW')) y -= 1;
    if (this.heldKeys.has('ArrowDown') || this.heldKeys.has('KeyS')) y += 1;

    if (x === 0 && y === 0 && this.joystick.active) {
      x = this.joystick.vecX;
      y = this.joystick.vecY;
    }

    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  private spawnParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    size: number,
    life: number,
    color: string,
    shape: Particle['shape'],
    gravity = 0,
    drag = 0.96
  ): void {
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % PARTICLE_POOL_SIZE;
    p.active = true;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.size = size;
    p.life = life;
    p.maxLife = life;
    p.color = color;
    p.shape = shape;
    p.gravity = gravity;
    p.rotation = Math.random() * Math.PI * 2;
    p.rotSpeed = (Math.random() - 0.5) * 9;
    p.drag = drag;
  }

  private spawnBurst(
    x: number,
    y: number,
    count: number,
    color: string,
    shape: Particle['shape'],
    speedMin: number,
    speedMax: number,
    gravity = 0
  ): void {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const speed = speedMin + Math.random() * (speedMax - speedMin);
      this.spawnParticle(
        x,
        y,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed,
        3.2 + Math.random() * 4.5,
        0.28 + Math.random() * 0.3,
        color,
        shape,
        gravity,
        0.92
      );
    }
  }

  private spawnShockwave(x: number, y: number, color: string, size: number): void {
    this.spawnParticle(x, y, 0, 0, size, 0.34, color, 'ring', 0, 1);
  }

  private spawnAfterimage(): void {
    const img = this.afterimages[this.afterimageCursor];
    this.afterimageCursor = (this.afterimageCursor + 1) % AFTERIMAGE_POOL_SIZE;
    img.active = true;
    img.x = this.player.x;
    img.y = this.player.y;
    img.tilt = this.player.tilt;
    img.scaleX = this.player.scaleX;
    img.scaleY = this.player.scaleY;
    img.life = 0.2;
    img.maxLife = 0.2;
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string, size = 18): void {
    const t = this.floatingTexts[this.textCursor];
    this.textCursor = (this.textCursor + 1) % FLOAT_TEXT_POOL_SIZE;
    t.active = true;
    t.x = x;
    t.y = y;
    t.vy = -56;
    t.text = text;
    t.color = color;
    t.size = size;
    t.life = 0.78;
    t.maxLife = 0.78;
  }

  private spawnProjectile(
    x: number,
    y: number,
    angle: number,
    speed: number,
    damage: number,
    isCrit: boolean,
    pierceLeft: number,
    fromCompanion: boolean
  ): void {
    const pr = this.projectiles[this.projectileCursor];
    this.projectileCursor = (this.projectileCursor + 1) % PROJECTILE_POOL_SIZE;
    pr.active = true;
    pr.fromCompanion = fromCompanion;
    pr.x = x;
    pr.y = y;
    pr.vx = Math.cos(angle) * speed;
    pr.vy = Math.sin(angle) * speed;
    const baseRadius = fromCompanion ? 5 : isCrit ? 8 : 6.5;
    pr.radius = baseRadius * (fromCompanion ? 1 : this.playerStats.projectileSizeMult);
    pr.damage = damage;
    pr.isCrit = isCrit;
    pr.pierceLeft = pierceLeft;
    pr.bouncesLeft = 0;
    pr.life = 1.45;
    pr.hitIds = [];
    pr.angle = angle;
  }

  private spawnCrystal(forceJade = false, rx?: number, ry?: number): void {
    const kind = forceJade
      ? 'jade'
      : selectCrystalKind(
          Math.random(),
          this.player.shieldActive,
          this.player.hp,
          this.player.maxHp,
          this.crystalsCollected
        );

    const pos = pickSafeCrystalPosition(
      this.bounds,
      this.player,
      rx ?? Math.random(),
      ry ?? Math.random()
    );

    const maxLife = kind === 'relic' ? 8.2 : kind === 'shield' ? 9.8 : 11;
    this.crystals.push({
      id: this.nextId++,
      kind,
      x: pos.x,
      y: pos.y,
      vx: 0,
      vy: 0,
      radius: kind === 'relic' ? 21 : 18,
      value: kind === 'relic' ? 30 : 10,
      rotation: (Math.random() - 0.5) * 0.4,
      rotSpeed: kind === 'relic' ? 0.8 : 0.35,
      bobOffset: Math.random() * Math.PI * 2,
      life: maxLife,
      maxLife,
      magnetized: false,
    });

    this.spawnShockwave(
      pos.x,
      pos.y,
      kind === 'relic' ? PALETTE.brassBright : PALETTE.jade,
      18
    );
  }

  private spawnHazard(forcedKind?: Hazard['kind'], forcedXRatio?: number): void {
    const diff = computeDifficulty(this.stage, this.elapsedSeconds);
    if (this.hazards.length >= diff.maxActiveHazards && !forcedKind) return;

    const kind = forcedKind ?? selectHazardKind(Math.random(), diff, this.elapsedSeconds, Math.random());
    const tier = getEnemyTierOfKind(kind);
    const { width, ceilingY, floorY, marginX } = this.bounds;
    const hp = getBaseHazardHp(kind, this.stage);
    const def = getEnemyDefense(kind, this.stage);
    const prevHazardCount = this.hazards.length;
    const playH = Math.max(120, floorY - ceilingY);

    if (kind === 'stalactite') {
      const biasPlayer = Math.random() < 0.48;
      const rawX =
        forcedXRatio !== undefined
          ? width * forcedXRatio
          : biasPlayer
            ? this.player.x + (Math.random() - 0.5) * 260
            : marginX + 44 + Math.random() * Math.max(40, width - marginX * 2 - 88);
      const x = clamp(rawX, marginX + 34, width - marginX - 34);
      const radius = 19 + Math.random() * 5;

      this.hazards.push({
        id: this.nextId++,
        kind: 'stalactite',
        enemyTier: tier,
        x,
        y: ceilingY + 18,
        vx: 0,
        vy: diff.stalactiteSpeed * (0.94 + Math.random() * 0.14),
        radius,
        hp,
        maxHp: hp,
        flashTimer: 0,
        koTimer: 0,
        rotation: 0,
        rotSpeed: 0,
        phase: 'telegraph',
        timer: diff.telegraphDuration,
        telegraphDuration: diff.telegraphDuration,
        targetY: floorY,
        bouncesLeft: 0,
        direction: 1,
        nearMissed: false,
        wobblePhase: Math.random() * 6,
        scoreValue: 20,
      });
      this.sound.playWarning('stalactite');
    } else if (kind === 'magma') {
      const fromLeft = forcedXRatio !== undefined ? forcedXRatio < 0.5 : Math.random() < 0.5;
      const x =
        forcedXRatio !== undefined
          ? width * forcedXRatio
          : fromLeft
            ? marginX + 34
            : width - marginX - 34;
      const y = ceilingY + 64 + Math.random() * playH * 0.35;
      const dir: 1 | -1 = fromLeft ? 1 : -1;
      const speed = diff.magmaSpeed;
      this.hazards.push({
        id: this.nextId++,
        kind: 'magma',
        enemyTier: tier,
        x,
        y,
        vx: dir * speed * (0.85 + Math.random() * 0.25),
        vy: speed * 0.68,
        radius: 21,
        hp,
        maxHp: hp,
        flashTimer: 0,
        koTimer: 0,
        rotation: 0,
        rotSpeed: dir * 4.2,
        phase: 'telegraph',
        timer: 0.55,
        telegraphDuration: 0.55,
        targetY: floorY,
        bouncesLeft: 4,
        direction: dir,
        nearMissed: false,
        wobblePhase: 0,
        scoreValue: 35,
      });
      this.sound.playWarning('stalactite');
    } else if (kind === 'drone') {
      const fromLeft = Math.random() < 0.5;
      const x = fromLeft ? marginX + 38 : width - marginX - 38;
      const y = clamp(this.player.y + (Math.random() - 0.5) * 110, ceilingY + 72, floorY - 72);
      const dir: 1 | -1 = fromLeft ? 1 : -1;

      this.hazards.push({
        id: this.nextId++,
        kind: 'drone',
        enemyTier: tier,
        x,
        y,
        vx: dir * diff.droneSpeed,
        vy: 0,
        radius: 19,
        hp,
        maxHp: hp,
        flashTimer: 0,
        koTimer: 0,
        rotation: 0,
        rotSpeed: 0,
        phase: 'telegraph',
        timer: 0.78,
        telegraphDuration: 0.78,
        targetY: y,
        bouncesLeft: 0,
        direction: dir,
        nearMissed: false,
        wobblePhase: Math.random() * 6,
        scoreValue: 40,
      });
      this.sound.playWarning('drone');
    } else if (kind === 'saw_spinner') {
      // Tier 2: Armored rotating saw wheel cruising horizontally & homing vertically slowly
      const fromLeft = Math.random() < 0.5;
      const dir: 1 | -1 = fromLeft ? 1 : -1;
      const y = clamp(this.player.y + (Math.random() - 0.5) * 140, ceilingY + 56, floorY - 56);
      this.hazards.push({
        id: this.nextId++,
        kind: 'saw_spinner',
        enemyTier: tier,
        x: fromLeft ? marginX + 36 : width - marginX - 36,
        y,
        vx: dir * (210 + this.stage * 8),
        vy: 0,
        radius: 22,
        hp,
        maxHp: hp,
        flashTimer: 0,
        koTimer: 0,
        rotation: 0,
        rotSpeed: dir * 9.5,
        phase: 'telegraph',
        timer: 0.55,
        telegraphDuration: 0.55,
        targetY: y,
        bouncesLeft: 2,
        direction: dir,
        nearMissed: false,
        wobblePhase: Math.random() * 6,
        scoreValue: 55,
      });
      this.sound.playWarning('drone');
    } else if (kind === 'crystal_wasp') {
      // Tier 2: Agile sine-wave zig-zag flyer
      const fromLeft = Math.random() < 0.5;
      const dir: 1 | -1 = fromLeft ? 1 : -1;
      const baseY = ceilingY + 80 + Math.random() * Math.max(60, playH - 160);
      this.hazards.push({
        id: this.nextId++,
        kind: 'crystal_wasp',
        enemyTier: tier,
        x: fromLeft ? marginX + 32 : width - marginX - 32,
        y: baseY,
        baseY,
        vx: dir * (255 + this.stage * 9),
        vy: 0,
        radius: 17,
        hp,
        maxHp: hp,
        flashTimer: 0,
        koTimer: 0,
        rotation: 0,
        rotSpeed: 0,
        phase: 'telegraph',
        timer: 0.5,
        telegraphDuration: 0.5,
        targetY: baseY,
        bouncesLeft: 0,
        direction: dir,
        nearMissed: false,
        wobblePhase: Math.random() * Math.PI * 2,
        scoreValue: 50,
      });
      this.sound.playWarning('drone');
    } else if (kind === 'volt_mine') {
      // Tier 2: Hexagonal drifting mine that bursts into 4 mini bolts on KO/expire
      const x = clamp(
        marginX + 90 + Math.random() * Math.max(80, width - marginX * 2 - 180),
        marginX + 60,
        width - marginX - 60
      );
      const y = ceilingY + 70 + Math.random() * Math.max(60, playH - 140);
      this.hazards.push({
        id: this.nextId++,
        kind: 'volt_mine',
        enemyTier: tier,
        x,
        y,
        vx: 0,
        vy: 0,
        radius: 20,
        hp,
        maxHp: hp,
        flashTimer: 0,
        koTimer: 0,
        rotation: 0,
        rotSpeed: 1.8,
        phase: 'telegraph',
        timer: 0.65,
        telegraphDuration: 0.65,
        targetY: y,
        bouncesLeft: 0,
        direction: 1,
        nearMissed: false,
        wobblePhase: 0,
        fireCooldown: 4.8,
        scoreValue: 60,
      });
      this.sound.playWarning('stalactite');
    } else if (kind === 'prism_turret') {
      // Tier 3: Hovering obelisk turret firing aimed coral bolts
      const fromRight = this.player.x < width * 0.5;
      const x = fromRight
        ? clamp(width * (0.68 + Math.random() * 0.22), marginX + 90, width - marginX - 50)
        : clamp(width * (0.1 + Math.random() * 0.22), marginX + 50, width - marginX - 90);
      const y = ceilingY + 74 + Math.random() * Math.max(60, playH - 148);
      this.hazards.push({
        id: this.nextId++,
        kind: 'prism_turret',
        enemyTier: tier,
        x,
        y,
        baseY: y,
        vx: 0,
        vy: 0,
        radius: 23,
        hp,
        maxHp: hp,
        flashTimer: 0,
        koTimer: 0,
        rotation: 0,
        rotSpeed: 1.4,
        phase: 'telegraph',
        timer: 0.72,
        telegraphDuration: 0.72,
        targetY: y,
        bouncesLeft: 0,
        direction: fromRight ? -1 : 1,
        nearMissed: false,
        wobblePhase: Math.random() * 6,
        fireCooldown: 1.65,
        scoreValue: 85,
      });
      this.sound.playWarning('drone');
    } else if (kind === 'crawler_beetle') {
      // Tier 3: Armored horizontal ramming beetle with tough carapace
      const fromLeft = Math.random() < 0.5;
      const dir: 1 | -1 = fromLeft ? 1 : -1;
      const y = clamp(this.player.y + (Math.random() - 0.5) * 90, ceilingY + 64, floorY - 64);
      this.hazards.push({
        id: this.nextId++,
        kind: 'crawler_beetle',
        enemyTier: tier,
        x: fromLeft ? marginX + 38 : width - marginX - 38,
        y,
        vx: dir * (165 + this.stage * 7),
        vy: 0,
        radius: 25,
        hp,
        maxHp: hp,
        flashTimer: 0,
        koTimer: 0,
        rotation: 0,
        rotSpeed: 0,
        phase: 'telegraph',
        timer: 0.65,
        telegraphDuration: 0.65,
        targetY: y,
        bouncesLeft: 1,
        direction: dir,
        nearMissed: false,
        wobblePhase: Math.random() * 6,
        scoreValue: 90,
      });
      this.sound.playWarning('stalactite');
    } else if (kind === 'twin_comet') {
      // Tier 3: Fast diagonal blazing shard from upper corner
      const fromLeft = Math.random() < 0.5;
      const x = fromLeft ? marginX + 42 : width - marginX - 42;
      const y = ceilingY + 32;
      const targetX = clamp(this.player.x + (Math.random() - 0.5) * 140, marginX + 60, width - marginX - 60);
      const targetY = floorY - 24;
      const dx = targetX - x;
      const dy = targetY - y;
      const len = Math.hypot(dx, dy) || 1;
      const speed = 340 + this.stage * 10;
      this.hazards.push({
        id: this.nextId++,
        kind: 'twin_comet',
        enemyTier: tier,
        x,
        y,
        vx: (dx / len) * speed,
        vy: (dy / len) * speed,
        radius: 18,
        hp,
        maxHp: hp,
        flashTimer: 0,
        koTimer: 0,
        rotation: Math.atan2(dy, dx),
        rotSpeed: 0,
        phase: 'telegraph',
        timer: 0.58,
        telegraphDuration: 0.58,
        targetY: floorY,
        bouncesLeft: 0,
        direction: fromLeft ? 1 : -1,
        nearMissed: false,
        wobblePhase: 0,
        scoreValue: 75,
      });
      this.sound.playWarning('drone');
    } else if (kind === 'void_wraith') {
      // Tier 4: Homing phantom hunter that pulses forward toward DRILL-09
      const fromLeft = Math.random() < 0.5;
      const x = fromLeft ? marginX + 44 : width - marginX - 44;
      const y = ceilingY + 70 + Math.random() * Math.max(60, playH - 140);
      this.hazards.push({
        id: this.nextId++,
        kind: 'void_wraith',
        enemyTier: tier,
        x,
        y,
        vx: 0,
        vy: 0,
        radius: 23,
        hp,
        maxHp: hp,
        flashTimer: 0,
        koTimer: 0,
        rotation: 0,
        rotSpeed: 0,
        phase: 'telegraph',
        timer: 0.62,
        telegraphDuration: 0.62,
        targetY: y,
        bouncesLeft: 0,
        direction: fromLeft ? 1 : -1,
        nearMissed: false,
        wobblePhase: Math.random() * 6,
        fireCooldown: 8.5,
        scoreValue: 120,
      });
      this.sound.playWarning('drone');
    } else if (kind === 'laser_pylon') {
      // Tier 4: Rotating twin-barrel pylon firing crisp cross volleys
      const x = clamp(
        marginX + 100 + Math.random() * Math.max(80, width - marginX * 2 - 200),
        marginX + 80,
        width - marginX - 80
      );
      const y = ceilingY + 86 + Math.random() * Math.max(50, playH - 172);
      this.hazards.push({
        id: this.nextId++,
        kind: 'laser_pylon',
        enemyTier: tier,
        x,
        y,
        baseY: y,
        vx: 0,
        vy: 0,
        radius: 24,
        hp,
        maxHp: hp,
        flashTimer: 0,
        koTimer: 0,
        rotation: 0,
        rotSpeed: 2.2,
        phase: 'telegraph',
        timer: 0.72,
        telegraphDuration: 0.72,
        targetY: y,
        bouncesLeft: 0,
        direction: 1,
        nearMissed: false,
        wobblePhase: Math.random() * 6,
        fireCooldown: 1.5,
        scoreValue: 135,
      });
      this.sound.playWarning('drone');
    } else if (kind === 'obsidian_golem') {
      // Tier 4: Colossal heavy juggernaut that splits into 2 bouncing magma orbs when shattered
      const fromRight = this.player.x < width * 0.5;
      const dir: 1 | -1 = fromRight ? -1 : 1;
      const y = clamp(this.player.y, ceilingY + 80, floorY - 80);
      this.hazards.push({
        id: this.nextId++,
        kind: 'obsidian_golem',
        enemyTier: tier,
        x: fromRight ? width - marginX - 46 : marginX + 46,
        y,
        vx: dir * 78,
        vy: 0,
        radius: 34,
        hp,
        maxHp: hp,
        flashTimer: 0,
        koTimer: 0,
        rotation: 0,
        rotSpeed: dir * 0.9,
        phase: 'telegraph',
        timer: 0.75,
        telegraphDuration: 0.75,
        targetY: y,
        bouncesLeft: 0,
        direction: dir,
        nearMissed: false,
        wobblePhase: Math.random() * 6,
        scoreValue: 180,
      });
      this.sound.playWarning('stalactite');
    } else if (kind === 'plasma_reaper') {
      // Tier 5: Brutal hunter that locks player coords then dashes brutally
      const fromRight = this.player.x < width * 0.5;
      const y = clamp(this.player.y + (Math.random() - 0.5) * 140, ceilingY + 56, floorY - 56);
      this.hazards.push({
        id: this.nextId++,
        kind: 'plasma_reaper',
        enemyTier: tier,
        x: fromRight ? width - marginX - 38 : marginX + 38,
        y,
        vx: 0,
        vy: 0,
        radius: 23,
        hp,
        maxHp: hp,
        flashTimer: 0,
        koTimer: 0,
        rotation: 0,
        rotSpeed: 6,
        phase: 'telegraph',
        timer: 0.65,
        telegraphDuration: 0.65,
        targetY: y,
        bouncesLeft: 2,
        direction: fromRight ? -1 : 1,
        nearMissed: false,
        wobblePhase: Math.random() * 6,
        fireCooldown: 1.15,
        dashLockTimer: 0,
        scoreValue: 220,
      });
      this.sound.playWarning('drone');
    } else if (kind === 'burst_hydra') {
      // Tier 5: Heavy multi-emitter firing brutal 3-way aimed plasma spreads
      const fromRight = this.player.x < width * 0.5;
      const y = clamp(ceilingY + playH * (0.24 + Math.random() * 0.52), ceilingY + 62, floorY - 62);
      this.hazards.push({
        id: this.nextId++,
        kind: 'burst_hydra',
        enemyTier: tier,
        x: fromRight ? width - marginX - 64 : marginX + 64,
        y,
        baseY: y,
        vx: 0,
        vy: 0,
        radius: 27,
        hp,
        maxHp: hp,
        flashTimer: 0,
        koTimer: 0,
        rotation: 0,
        rotSpeed: 2.2,
        phase: 'telegraph',
        timer: 0.68,
        telegraphDuration: 0.68,
        targetY: y,
        bouncesLeft: 0,
        direction: fromRight ? -1 : 1,
        nearMissed: false,
        wobblePhase: Math.random() * 6,
        fireCooldown: 1.25,
        scoreValue: 245,
      });
      this.sound.playWarning('drone');
    } else if (kind === 'gravity_orb') {
      // Tier 5: Drifting dark-core sphere releasing radial shock orbs repeatedly
      const x = marginX + 90 + Math.random() * Math.max(80, width - marginX * 2 - 180);
      const y = ceilingY + 68 + Math.random() * Math.max(80, playH - 136);
      this.hazards.push({
        id: this.nextId++,
        kind: 'gravity_orb',
        enemyTier: tier,
        x,
        y,
        baseY: y,
        vx: (Math.random() < 0.5 ? -1 : 1) * 58,
        vy: (Math.random() < 0.5 ? -1 : 1) * 44,
        radius: 25,
        hp,
        maxHp: hp,
        flashTimer: 0,
        koTimer: 0,
        rotation: 0,
        rotSpeed: -3.2,
        phase: 'telegraph',
        timer: 0.65,
        telegraphDuration: 0.65,
        targetY: y,
        bouncesLeft: 6,
        direction: 1,
        nearMissed: false,
        wobblePhase: Math.random() * 6,
        fireCooldown: 1.45,
        scoreValue: 235,
      });
      this.sound.playWarning('stalactite');
    } else if (kind === 'chrono_sniper') {
      // Tier 6: Apex sniper locking fast piercing plasma bolts at the player
      const fromRight = this.player.x < width * 0.5;
      const y = clamp(ceilingY + playH * (0.2 + Math.random() * 0.6), ceilingY + 56, floorY - 56);
      this.hazards.push({
        id: this.nextId++,
        kind: 'chrono_sniper',
        enemyTier: tier,
        x: fromRight ? width - marginX - 58 : marginX + 58,
        y,
        baseY: y,
        vx: 0,
        vy: 0,
        radius: 24,
        hp,
        maxHp: hp,
        flashTimer: 0,
        koTimer: 0,
        rotation: 0,
        rotSpeed: 1.5,
        phase: 'telegraph',
        timer: 0.62,
        telegraphDuration: 0.62,
        targetY: y,
        bouncesLeft: 0,
        direction: fromRight ? -1 : 1,
        nearMissed: false,
        wobblePhase: Math.random() * 6,
        fireCooldown: 1.05,
        scoreValue: 290,
      });
      this.sound.playWarning('drone');
    } else if (kind === 'storm_monolith') {
      // Tier 6: Armored obelisk unleashing 6-orb crackling storm rings
      const x = marginX + 88 + Math.random() * Math.max(80, width - marginX * 2 - 176);
      const y = clamp(ceilingY + playH * (0.28 + Math.random() * 0.44), ceilingY + 64, floorY - 64);
      this.hazards.push({
        id: this.nextId++,
        kind: 'storm_monolith',
        enemyTier: tier,
        x,
        y,
        baseY: y,
        vx: 0,
        vy: 0,
        radius: 28,
        hp,
        maxHp: hp,
        flashTimer: 0,
        koTimer: 0,
        rotation: 0,
        rotSpeed: 2.8,
        phase: 'telegraph',
        timer: 0.66,
        telegraphDuration: 0.66,
        targetY: y,
        bouncesLeft: 0,
        direction: 1,
        nearMissed: false,
        wobblePhase: Math.random() * 6,
        fireCooldown: 1.35,
        scoreValue: 320,
      });
      this.sound.playWarning('stalactite');
    } else if (kind === 'dread_sentinel') {
      // Tier 6: Apex armored juggernaut firing brutal spiral volleys while advancing
      const fromRight = this.player.x < width * 0.5;
      const dir: 1 | -1 = fromRight ? -1 : 1;
      const y = clamp(this.player.y, ceilingY + 80, floorY - 80);
      this.hazards.push({
        id: this.nextId++,
        kind: 'dread_sentinel',
        enemyTier: tier,
        x: fromRight ? width - marginX - 54 : marginX + 54,
        y,
        vx: dir * 68,
        vy: 0,
        radius: 36,
        hp,
        maxHp: hp,
        flashTimer: 0,
        koTimer: 0,
        rotation: 0,
        rotSpeed: dir * 2.1,
        phase: 'telegraph',
        timer: 0.7,
        telegraphDuration: 0.7,
        targetY: y,
        bouncesLeft: 1,
        direction: dir,
        nearMissed: false,
        wobblePhase: Math.random() * 6,
        fireCooldown: 1.2,
        scoreValue: 400,
      });
      this.sound.playWarning('stalactite');
    }

    // Automatically stamp DEF stat onto whichever enemy was just spawned
    for (let idx = prevHazardCount; idx < this.hazards.length; idx++) {
      this.hazards[idx].def = def;
    }
  }

  private spawnEnemyOrbAtAngle(x: number, y: number, angle: number, speed: number): void {
    const hp = getBaseHazardHp('boss_orb', this.stage);
    this.hazards.push({
      id: this.nextId++,
      kind: 'boss_orb',
      enemyTier: 1,
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius: 11,
      hp,
      maxHp: hp,
      flashTimer: 0,
      koTimer: 0,
      rotation: 0,
      rotSpeed: 0,
      phase: 'active',
      timer: 0,
      telegraphDuration: 0,
      targetY: 0,
      bouncesLeft: 0,
      direction: Math.cos(angle) >= 0 ? 1 : -1,
      nearMissed: false,
      wobblePhase: 0,
      scoreValue: 10,
    });
  }

  private spawnEnemyOrbVolley(
    x: number,
    y: number,
    count: number,
    speed: number,
    baseAngle: number
  ): void {
    for (let i = 0; i < count; i++) {
      const ang = baseAngle + (Math.PI * 2 * i) / count;
      this.spawnEnemyOrbAtAngle(x, y, ang, speed);
    }
  }

  private spawnBossForStage(stage: number): void {
    const { width, ceilingY, floorY } = this.bounds;
    const maxHp = computeBossMaxHp(stage);
    const evoTier = getBossEvolutionTier(stage);
    const midY = ceilingY + (floorY - ceilingY) * 0.5;
    const homeX = width - Math.max(120, width * 0.14);
    this.boss = {
      active: true,
      name: getBossNameForStage(stage),
      stage,
      x: width + 110,
      y: midY,
      baseY: midY,
      radius: 56 + Math.min(14, evoTier * 5),
      hp: maxHp,
      maxHp,
      ghostHp: maxHp,
      flashTimer: 0,
      phase: 'enter',
      stateTimer: 1.3,
      attackCooldown: Math.max(0.75, 1.2 - evoTier * 0.15),
      laserY: midY,
      laserThickness: 38 + Math.min(14, evoTier * 4),
      drillRotation: 0,
      wobblePhase: 0,
      koTimer: 0,
      enraged: false,
      homeX,
      chargeY: midY,
      lastPattern: -1,
      volleyPulse: 0,
      def: getBossDefense(stage),
      evolutionTier: evoTier,
      comboChain: 0,
      extraLaserY: null,
    };
    if (evoTier >= 1) {
      this.spawnFloatingText(width * 0.5, ceilingY + 80, `EVOLUSI ${this.boss.name}!`, PALETTE.brassBright, 26);
    }
    this.sound.playBossSpawn();
    this.trauma = Math.min(1, this.trauma + 0.55);
  }

  private addScore(base: number): void {
    const amount = Math.round(base * this.playerStats.scoreMult);
    this.score += amount;
    this.scoreTick += 1;
    if (this.score > this.career.bestScore) {
      this.career.bestScore = this.score;
      this.isNewRecord = true;
      this.saveCareerStats();
    }
  }

  private advanceStageProgress(amount: number): void {
    if (this.pendingStageClear || this.boss.active) return;
    this.stageProgress = Math.min(this.stageGoal, this.stageProgress + amount);
    if (this.stageProgress >= this.stageGoal) {
      this.triggerStageClear();
    }
  }

  private triggerStageClear(): void {
    if (this.pendingStageClear) return;
    this.pendingStageClear = true;
    this.stageClearDelay = 0.72;
    this.sound.playStageClear();
    this.spawnShockwave(this.player.x, this.player.y, PALETTE.brassBright, 58);
    this.spawnFloatingText(
      this.bounds.width * 0.5,
      this.bounds.ceilingY + 95,
      `STAGE ${this.stage} SELESAI!`,
      PALETTE.brassBright,
      28
    );
    this.emitHud(true);
  }

  private openBuffSelection(): void {
    this.pendingStageClear = false;
    this.saveRunProgress();
    this.buffChoices = pickBuffChoices(this.activeBuffs, 3, Math.random, this.recentBuffIds);
    this.recentBuffIds = this.buffChoices.map((c) => c.id);
    this.heldKeys.clear();
    this.resetJoystick();
    this.needsStaticRedraw = true;
    this.setMode('buff_select');
    this.emitHud(true);
  }

  private findNearestTarget(x: number, y: number, maxRange: number): {
    kind: 'hazard' | 'boss';
    x: number;
    y: number;
    dist: number;
  } | null {
    let best: { kind: 'hazard' | 'boss'; x: number; y: number; dist: number } | null = null;
    let bestDist = maxRange;

    if (this.boss.active && this.boss.phase !== 'ko') {
      const d = Math.hypot(this.boss.x - x, this.boss.y - y);
      if (d < bestDist) {
        bestDist = d;
        best = { kind: 'boss', x: this.boss.x, y: this.boss.y, dist: d };
      }
    }

    for (const h of this.hazards) {
      if (h.phase !== 'active' && h.phase !== 'telegraph') continue;
      if (h.kind === 'stalactite' && h.phase === 'telegraph') continue;
      const d = Math.hypot(h.x - x, h.y - y);
      if (d < bestDist) {
        bestDist = d;
        best = { kind: 'hazard', x: h.x, y: h.y, dist: d };
      }
    }

    return best;
  }

  private loop = (timestamp: number): void => {
    const rawDt = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;
    const dt = clamp(rawDt, 0, GAME_CONSTANTS.MAX_DT);

    if (this.mode === 'paused' || this.mode === 'buff_select') {
      if (this.needsStaticRedraw) {
        this.needsStaticRedraw = false;
        this.renderScene();
      }
      this.rafId = requestAnimationFrame(this.loop);
      return;
    }

    if (this.mode === 'title') {
      this.worldTime += dt;
      for (const c of this.crystals) c.rotation += c.rotSpeed * dt;
      this.updateTitleCompanion(dt);
      this.updateParticles(dt);
    } else if (this.mode === 'playing') {
      this.worldTime += dt;
      this.updateShake(dt);

      if (this.hitstopTimer > 0) {
        this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
        this.player.hurtFlashTimer = Math.max(0, this.player.hurtFlashTimer - dt);
      } else if (this.pendingGameOver) {
        this.defeatBeatTimer -= dt;
        this.updateParticles(dt);
        this.updateFloatingTexts(dt);
        if (this.defeatBeatTimer <= 0) {
          this.pendingGameOver = false;
          if (this.stage >= (this.savedProgress?.stage ?? 1)) {
            this.saveRunProgress();
          }
          this.saveCareerStats();
          this.setMode('gameover');
          this.emitHud(true);
        }
      } else {
        this.stepSimulation(dt);
      }
    }

    this.renderScene();
    this.rafId = requestAnimationFrame(this.loop);
  };

  private getOrbitBladePositions(): Array<{ x: number; y: number }> {
    if (!this.playerStats.hasTwinOrbit || this.mode === 'title') return [];
    const r = 62;
    return [
      {
        x: this.player.x + Math.cos(this.orbitBladeAngle) * r,
        y: this.player.y + Math.sin(this.orbitBladeAngle) * r,
      },
      {
        x: this.player.x + Math.cos(this.orbitBladeAngle + Math.PI) * r,
        y: this.player.y + Math.sin(this.orbitBladeAngle + Math.PI) * r,
      },
    ];
  }

  private renderScene(): void {
    this.renderer.render(this.ctx, {
      bounds: this.bounds,
      player: this.player,
      companion: this.companion,
      wingman: this.playerStats.hasDroneWingman && this.mode !== 'title' ? this.wingman : null,
      assistantLevel: this.playerStats.assistantLevel,
      boss: this.boss,
      projectiles: this.projectiles,
      crystals: this.crystals,
      hazards: this.hazards,
      particles: this.particles,
      afterimages: this.afterimages,
      floatingTexts: this.floatingTexts,
      time: this.worldTime,
      shakeX: this.shakeX,
      shakeY: this.shakeY,
      stage: this.stage,
      isTitle: this.mode === 'title',
      orbitBlades: this.getOrbitBladePositions(),
      joystick: this.joystick,
    });
  }

  private updateTitleCompanion(dt: number): void {
    this.companion.orbitAngle += dt * 1.15;
    const tx = this.player.x + Math.cos(this.companion.orbitAngle) * 96 - 10;
    const ty = this.player.y + Math.sin(this.companion.orbitAngle * 1.2) * 34 - 52;
    this.companion.x = damp(this.companion.x, tx, 6, dt);
    this.companion.y = damp(this.companion.y, ty, 6, dt);
  }

  private updateShake(dt: number): void {
    if (this.trauma > 0) {
      this.trauma = Math.max(0, this.trauma - dt * 2.25);
      const amount = this.trauma * this.trauma * 14;
      this.shakeX = (Math.random() * 2 - 1) * amount;
      this.shakeY = (Math.random() * 2 - 1) * amount;
    } else {
      this.shakeX = 0;
      this.shakeY = 0;
    }
  }

  private stepSimulation(dt: number): void {
    this.elapsedSeconds += dt;
    const diff = computeDifficulty(this.stage, this.elapsedSeconds);

    // Delayed transition into Buff Card Select after stage/boss clear
    if (this.pendingStageClear) {
      this.stageClearDelay -= dt;
      this.updateParticles(dt);
      this.updateFloatingTexts(dt);
      this.updatePlayer(dt);
      this.updateCompanion(dt);
      if (this.stageClearDelay <= 0) {
        this.openBuffSelection();
      }
      return;
    }

    const decayed = decayCombo(this.combo, this.comboTimer, dt);
    this.combo = decayed.combo;
    this.comboTimer = decayed.comboTimer;

    this.updatePlayer(dt);
    this.updateCompanion(dt);

    // Crystal spawner
    this.crystalSpawnTimer -= dt;
    if (this.crystalSpawnTimer <= 0 && this.crystals.length < 4) {
      this.spawnCrystal();
      this.crystalSpawnTimer = diff.crystalInterval;
    }

    // Hazard spawner (slower during boss fight to keep screen readable!)
    if (!this.boss.active) {
      this.hazardSpawnTimer -= dt;
      if (this.hazardSpawnTimer <= 0) {
        this.spawnHazard();
        if (this.stage >= 3 && Math.random() < 0.25) this.spawnHazard();
        this.hazardSpawnTimer = diff.hazardInterval * (0.88 + Math.random() * 0.24);
      }
    } else {
      this.updateBoss(dt);
    }

    this.updateProjectiles(dt);
    this.updateCrystals(dt);
    this.updateHazards(dt);
    this.updateParticles(dt);
    this.updateAfterimages(dt);
    this.updateFloatingTexts(dt);

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.08) {
      this.hudEmitTimer = 0;
      this.emitHud(false);
    }
  }

  private updatePlayer(dt: number): void {
    const p = this.player;
    const input = this.getMovementInput();
    const maxSpeed = GAME_CONSTANTS.PLAYER_MAX_SPEED * this.playerStats.moveSpeedMult;
    const accel = GAME_CONSTANTS.PLAYER_ACCEL * this.playerStats.moveSpeedMult;

    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    if (p.hurtFlashTimer > 0) p.hurtFlashTimer = Math.max(0, p.hurtFlashTimer - dt);
    if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    if (p.muzzleFlashTimer > 0) p.muzzleFlashTimer = Math.max(0, p.muzzleFlashTimer - dt);
    if (this.dashBufferTimer > 0) this.dashBufferTimer = Math.max(0, this.dashBufferTimer - dt);
    if (this.masterEscapeCooldown > 0) {
      this.masterEscapeCooldown = Math.max(0, this.masterEscapeCooldown - dt);
    }

    // Smooth ghost HP decay bar + continuous passive HP Regeneration
    p.ghostHp = damp(p.ghostHp, p.hp, 4.5, dt);
    if (this.playerStats.hpRegenPerSec > 0 && p.hp > 0 && p.hp < p.maxHp) {
      p.hp = Math.min(p.maxHp, p.hp + this.playerStats.hpRegenPerSec * dt);
      if (p.ghostHp < p.hp) p.ghostHp = p.hp;
    }

    // Relic 1/1: Drone Medic heals +8 HP every 5s from BIT-01
    if (this.playerStats.hasDroneMedic && p.hp > 0) {
      this.droneMedicTimer -= dt;
      if (this.droneMedicTimer <= 0) {
        this.droneMedicTimer = 5.0;
        if (p.hp < p.maxHp) {
          p.hp = Math.min(p.maxHp, p.hp + 8);
          p.ghostHp = Math.max(p.ghostHp, p.hp);
          this.spawnShockwave(this.companion.x, this.companion.y, PALETTE.jadeBright, 44);
          this.spawnShockwave(p.x, p.y, PALETTE.jadeBright, 40);
          this.spawnFloatingText(p.x, p.y - 26, '+8', PALETTE.jadeBright, 16);
        }
      }
    }

    // Relic 1/1: Frost Pulse slows all active hazards for 2.5s every 6s
    if (this.playerStats.hasFrostPulse) {
      this.frostPulseTimer -= dt;
      if (this.frostPulseTimer <= 0) {
        this.frostPulseTimer = 6.0;
        let slowedAny = false;
        for (const h of this.hazards) {
          if (h.phase === 'ko' || (h.kind === 'stalactite' && h.phase === 'telegraph')) continue;
          h.slowTimer = 2.5;
          slowedAny = true;
        }
        this.spawnShockwave(p.x, p.y, PALETTE.jadeBright, 180);
        this.spawnBurst(p.x, p.y, 12, PALETTE.jadeBright, 'shard', 140, 290);
        if (slowedAny) {
          this.spawnFloatingText(p.x, p.y - 30, 'BEKU!', PALETTE.jadeBright, 17);
        }
      }
    }

    // Relic 1/1: Plasma Meteor drops a high-damage strike onto the strongest target every 5s
    if (this.playerStats.hasPlasmaMeteor) {
      this.plasmaMeteorTimer -= dt;
      if (this.plasmaMeteorTimer <= 0) {
        let targetHazard: Hazard | null = null;
        for (const h of this.hazards) {
          if (h.phase === 'ko' || (h.kind === 'stalactite' && h.phase === 'telegraph')) continue;
          if (!targetHazard || h.hp > targetHazard.hp) targetHazard = h;
        }
        const meteorDmg = Math.max(32, Math.round(this.playerStats.damage * 2.6));
        if (this.boss.active && this.boss.phase !== 'ko') {
          this.plasmaMeteorTimer = 5.0;
          this.sound.playRockImpact();
          this.spawnShockwave(this.boss.x, this.boss.y, PALETTE.coralBright, 78);
          this.spawnBurst(this.boss.x, this.boss.y, 18, PALETTE.brassBright, 'spark', 150, 340);
          this.damageBoss(meteorDmg, true, this.boss.x, this.boss.y);
          this.trauma = Math.min(1, this.trauma + 0.22);
        } else if (targetHazard) {
          this.plasmaMeteorTimer = 5.0;
          this.sound.playRockImpact();
          this.spawnShockwave(targetHazard.x, targetHazard.y, PALETTE.coralBright, 64);
          this.spawnBurst(targetHazard.x, targetHazard.y, 14, PALETTE.brassBright, 'spark', 130, 300);
          this.applyHazardDamage(targetHazard, meteorDmg, true, targetHazard.x, targetHazard.y);
          this.trauma = Math.min(1, this.trauma + 0.16);
        } else {
          // Wait briefly until a target exists so the meteor isn't wasted
          this.plasmaMeteorTimer = 0.25;
        }
      }
    }

    // Relic 1/1: Twin Orbit blades update & contact damage
    if (this.playerStats.hasTwinOrbit) {
      this.orbitBladeAngle += dt * 4.4;
      for (const [id, cd] of this.orbitHitCooldowns) {
        if (cd - dt <= 0) this.orbitHitCooldowns.delete(id);
        else this.orbitHitCooldowns.set(id, cd - dt);
      }
      const blades = this.getOrbitBladePositions();
      const orbitDmg = Math.max(8, Math.round(this.playerStats.damage * 0.72));
      for (const blade of blades) {
        if (
          this.boss.active &&
          this.boss.phase !== 'ko' &&
          !this.orbitHitCooldowns.has(-999) &&
          circlesOverlap(blade.x, blade.y, 14, this.boss.x, this.boss.y, this.boss.radius)
        ) {
          this.orbitHitCooldowns.set(-999, 0.36);
          this.damageBoss(orbitDmg, false, blade.x, blade.y);
        }
        for (let j = this.hazards.length - 1; j >= 0; j--) {
          const h = this.hazards[j];
          if (h.phase === 'ko' || (h.kind === 'stalactite' && h.phase === 'telegraph')) continue;
          if (this.orbitHitCooldowns.has(h.id)) continue;
          if (circlesOverlap(blade.x, blade.y, 14, h.x, h.y, h.radius + 4)) {
            this.orbitHitCooldowns.set(h.id, 0.34);
            this.applyHazardDamage(h, orbitDmg, false, blade.x, blade.y);
          }
        }
      }
    }

    if (this.dashBufferTimer > 0 && p.dashCooldown <= 0 && p.dashTimer <= 0) {
      if (triggerPlayerDash(p, input.x, input.y)) {
        p.dashTimer *= this.playerStats.dashDurationMult;
        this.dashBufferTimer = 0;
        this.sound.playDash();
        this.trauma = Math.min(1, this.trauma + 0.14);
        this.spawnShockwave(p.x, p.y, PALETTE.jadeBright, 28);
        this.spawnBurst(p.x, p.y, 10, PALETTE.jadeBright, 'spark', 120, 260);
        this.triggerDashNovaIfOwned();
      }
    }

    if (p.dashTimer > 0) {
      p.dashTimer = Math.max(0, p.dashTimer - dt);
      p.afterimageTimer -= dt;
      if (p.afterimageTimer <= 0) {
        p.afterimageTimer = 0.03;
        this.spawnAfterimage();
      }
      if (p.dashTimer <= 0) {
        p.vx *= 0.52;
        p.vy *= 0.52;
      }
    } else {
      // Ultra-responsive arcade acceleration with instant turn boost when reversing direction
      const axMult = input.x !== 0 && Math.sign(input.x) !== Math.sign(p.vx) ? GAME_CONSTANTS.PLAYER_TURN_BOOST : 1;
      const ayMult = input.y !== 0 && Math.sign(input.y) !== Math.sign(p.vy) ? GAME_CONSTANTS.PLAYER_TURN_BOOST : 1;
      p.vx += input.x * accel * axMult * dt;
      p.vy += input.y * accel * ayMult * dt;

      const drag = Math.exp(-GAME_CONSTANTS.PLAYER_FRICTION * dt);
      if (Math.abs(input.x) < 0.01) p.vx *= drag;
      if (Math.abs(input.y) < 0.01) p.vy *= drag;

      const speed = Math.hypot(p.vx, p.vy);
      if (speed > maxSpeed) {
        const s = maxSpeed / speed;
        p.vx *= s;
        p.vy *= s;
      }
    }

    p.x += p.vx * dt;
    p.y += p.vy * dt;
    clampPlayerToBounds(p, this.bounds);

    const effectiveDamage = this.playerStats.damage;
    const effectiveCrit = this.playerStats.critChance;

    // Auto-attack nearest target!
    p.fireCooldown -= dt;
    const attackRange = GAME_CONSTANTS.AUTO_ATTACK_RANGE * this.playerStats.attackRangeMult;
    const target = this.findNearestTarget(p.x, p.y, attackRange);
    if (target) {
      const aimAngle = Math.atan2(target.y - p.y, target.x - p.x);
      p.eyeAngle = aimAngle;

      if (p.fireCooldown <= 0) {
        p.fireCooldown = 1 / Math.max(0.5, this.playerStats.fireRate);
        p.muzzleFlashTimer = 0.06;
        const count = this.playerStats.projectiles;
        const spread = count === 1 ? 0 : 0.14;
        const projSpeed = GAME_CONSTANTS.PROJECTILE_SPEED * this.playerStats.projectileSpeedMult;
        for (let i = 0; i < count; i++) {
          const offsetAngle = (i - (count - 1) * 0.5) * spread;
          const hit = computeDamageHit(effectiveDamage, effectiveCrit, Math.random());
          this.spawnProjectile(
            p.x + Math.cos(aimAngle) * 20,
            p.y + Math.sin(aimAngle) * 14,
            aimAngle + offsetAngle,
            projSpeed,
            hit.damage,
            hit.isCrit,
            this.playerStats.pierce,
            false
          );
        }
        p.scaleX = 0.94;
        p.scaleY = 1.07;
        this.sound.playLaser(false);
      }
    } else if (Math.hypot(p.vx, p.vy) > 40) {
      p.eyeAngle = Math.atan2(p.vy, p.vx);
    }

    const targetTilt = clamp(p.vx / maxSpeed, -1, 1) * 0.26;
    p.tilt = damp(p.tilt, targetTilt, 15, dt);
    p.scaleX = damp(p.scaleX, 1, 16, dt);
    p.scaleY = damp(p.scaleY, 1, 16, dt);

    const speed = Math.hypot(p.vx, p.vy);
    p.thrustIntensity = damp(p.thrustIntensity, clamp(speed / maxSpeed, 0.2, 1), 12, dt);
    p.bobPhase += (2.5 + speed * 0.015) * dt;

    if (speed > 160 && Math.random() < 0.35) {
      this.spawnParticle(
        p.x + (Math.random() - 0.5) * 18,
        p.y + 18,
        -p.vx * 0.1 + (Math.random() - 0.5) * 30,
        60 + Math.random() * 50,
        2.4 + Math.random() * 2,
        0.2,
        p.dashTimer > 0 ? PALETTE.jadeBright : PALETTE.brassBright,
        'circle',
        40,
        0.95
      );
    }
  }

  private stepSingleDrone(drone: Companion, phaseOffset: number, orbitRadiusX: number, dt: number): void {
    const lvl = this.playerStats.assistantLevel;
    drone.orbitAngle += dt * (1.8 + lvl * 0.2);
    drone.pulsePhase += dt * 4;
    if (drone.muzzleFlashTimer > 0) drone.muzzleFlashTimer = Math.max(0, drone.muzzleFlashTimer - dt);

    const ang = drone.orbitAngle + phaseOffset;
    const targetX = this.player.x + Math.cos(ang) * orbitRadiusX;
    const targetY = this.player.y + Math.sin(ang * 1.2) * 32 - 24;
    drone.x = damp(drone.x, targetX, 8, dt);
    drone.y = damp(drone.y, targetY, 8, dt);

    drone.fireCooldown -= dt;
    const enemy = this.findNearestTarget(drone.x, drone.y, 700);
    if (enemy) {
      drone.aimAngle = Math.atan2(enemy.y - drone.y, enemy.x - drone.x);
      if (drone.fireCooldown <= 0) {
        const baseCd = Math.max(0.28, 0.92 - (lvl - 1) * 0.19);
        drone.fireCooldown = Math.max(0.16, baseCd / Math.max(1, this.playerStats.assistantFireRateMult));
        drone.muzzleFlashTimer = 0.06;
        const shots = lvl >= 3 ? 2 : 1;
        const rawDmg = this.playerStats.damage * (0.48 + (lvl - 1) * 0.15) * this.playerStats.assistantDamageMult;
        for (let i = 0; i < shots; i++) {
          const offset = shots === 1 ? 0 : (i - (shots - 1) * 0.5) * 0.13;
          const dmg = Math.round(rawDmg);
          this.spawnProjectile(
            drone.x + Math.cos(drone.aimAngle) * 12,
            drone.y + Math.sin(drone.aimAngle) * 12,
            drone.aimAngle + offset,
            GAME_CONSTANTS.COMPANION_PROJECTILE_SPEED * this.playerStats.projectileSpeedMult,
            dmg,
            false,
            0,
            true
          );
        }
        this.sound.playLaser(true);
      }
    }
  }

  private updateCompanion(dt: number): void {
    this.stepSingleDrone(this.companion, 0, 56, dt);
    if (this.playerStats.hasDroneWingman) {
      this.stepSingleDrone(this.wingman, Math.PI, 68, dt);
    }
  }

  private updateProjectiles(dt: number): void {
    const { width, height } = this.bounds;
    for (let i = 0; i < this.projectiles.length; i++) {
      const pr = this.projectiles[i];
      if (!pr.active) continue;
      pr.life -= dt;
      if (pr.life <= 0) {
        pr.active = false;
        continue;
      }
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;

      // Relic 1/1: Prism Wall bounces player projectiles once off arena edges
      if ((pr.bouncesLeft ?? 0) > 0) {
        const { marginX, ceilingY, floorY } = this.bounds;
        let bounced = false;
        if (pr.x <= marginX && pr.vx < 0) {
          pr.x = marginX;
          pr.vx = Math.abs(pr.vx);
          bounced = true;
        } else if (pr.x >= width - marginX && pr.vx > 0) {
          pr.x = width - marginX;
          pr.vx = -Math.abs(pr.vx);
          bounced = true;
        }
        if (pr.y <= ceilingY && pr.vy < 0) {
          pr.y = ceilingY;
          pr.vy = Math.abs(pr.vy);
          bounced = true;
        } else if (pr.y >= floorY && pr.vy > 0) {
          pr.y = floorY;
          pr.vy = -Math.abs(pr.vy);
          bounced = true;
        }
        if (bounced) {
          pr.bouncesLeft = (pr.bouncesLeft ?? 1) - 1;
          pr.angle = Math.atan2(pr.vy, pr.vx);
          pr.hitIds = [];
          this.spawnBurst(pr.x, pr.y, 4, PALETTE.jadeBright, 'spark', 60, 140);
        }
      }

      if (pr.x < -30 || pr.x > width + 30 || pr.y < -30 || pr.y > height + 30) {
        pr.active = false;
        continue;
      }

      // Check boss hit
      if (
        this.boss.active &&
        this.boss.phase !== 'ko' &&
        !pr.hitIds.includes(-999) &&
        circlesOverlap(pr.x, pr.y, pr.radius, this.boss.x, this.boss.y, this.boss.radius)
      ) {
        pr.hitIds.push(-999);
        this.damageBoss(pr.damage, pr.isCrit, pr.x, pr.y);
        if (pr.pierceLeft > 0) pr.pierceLeft -= 1;
        else {
          pr.active = false;
          continue;
        }
      }

      // Check hazard hits
      for (let j = this.hazards.length - 1; j >= 0; j--) {
        const h = this.hazards[j];
        if (h.phase === 'ko' || (h.kind === 'stalactite' && h.phase === 'telegraph')) continue;
        if (pr.hitIds.includes(h.id)) continue;

        if (circlesOverlap(pr.x, pr.y, pr.radius, h.x, h.y, h.radius + 4)) {
          pr.hitIds.push(h.id);
          this.applyHazardDamage(h, pr.damage, pr.isCrit, pr.x, pr.y);

          // Relic 1/1: Chain Volt arcs lightning to 1 nearest other hazard!
          if (!pr.fromCompanion && this.playerStats.hasChainVolt) {
            let chainTarget: Hazard | null = null;
            let bestD = 190;
            for (const other of this.hazards) {
              if (other.id === h.id || other.phase === 'ko') continue;
              if (other.kind === 'stalactite' && other.phase === 'telegraph') continue;
              const d = Math.hypot(other.x - h.x, other.y - h.y);
              if (d < bestD) {
                bestD = d;
                chainTarget = other;
              }
            }
            if (chainTarget) {
              this.applyHazardDamage(
                chainTarget,
                Math.max(6, Math.round(pr.damage * 0.6)),
                false,
                chainTarget.x,
                chainTarget.y
              );
              this.spawnBurst(chainTarget.x, chainTarget.y, 4, PALETTE.brassBright, 'spark', 90, 210);
            }
          }

          if (pr.pierceLeft > 0) pr.pierceLeft -= 1;
          else {
            pr.active = false;
            break;
          }
        }
      }
    }
  }

  private applyHazardDamage(
    h: Hazard,
    damage: number,
    isCrit: boolean,
    hitX: number,
    hitY: number,
    allowExplosion = true
  ): void {
    const finalDamage = applyDefense(damage, h.def ?? 0);
    h.hp -= finalDamage;
    h.flashTimer = 0.06;
    this.sound.playEnemyHit(isCrit);
    this.spawnBurst(
      hitX,
      hitY,
      isCrit ? 6 : 3,
      isCrit ? PALETTE.brassBright : (h.def ?? 0) >= 0.25 ? PALETTE.brass : PALETTE.jadeBright,
      'spark',
      70,
      180
    );
    if (isCrit) {
      this.spawnFloatingText(h.x, h.y - 18, `${finalDamage}!`, PALETTE.brassBright, 16);
    }

    if (h.hp <= 0 && h.phase !== 'ko') {
      h.phase = 'ko';
      h.koTimer = 0.25;
      this.sound.playEnemyKo();
      this.enemiesDefeated += 1;
      this.career.totalKills += 1;
      this.addScore(h.scoreValue);
      this.advanceStageProgress(1);

      // Relic 1/1: Vamp Core restores +3 HP immediately on every enemy KO
      if (this.playerStats.hasVampCore && this.player.hp < this.player.maxHp) {
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + 3);
        this.player.ghostHp = Math.max(this.player.ghostHp, this.player.hp);
        this.spawnFloatingText(this.player.x, this.player.y - 28, '+3', PALETTE.coralBright, 14);
      }

      this.spawnBurst(h.x, h.y, 12, PALETTE.coral, 'shard', 90, 260, 220);
      this.spawnFloatingText(
        h.x,
        h.y - 10,
        `+${Math.round(h.scoreValue * this.playerStats.scoreMult)}`,
        PALETTE.alabaster,
        15
      );

      // Relic 1/1: Explosive KO triggers a chain blast hitting nearby enemies
      if (allowExplosion && this.playerStats.hasExplosiveKo) {
        const blastR = 92;
        const splashDmg = Math.max(12, Math.round(this.playerStats.damage * 1.15));
        this.spawnShockwave(h.x, h.y, PALETTE.coralBright, blastR);
        for (const other of this.hazards) {
          if (other.id === h.id || other.phase === 'ko') continue;
          if (other.kind === 'stalactite' && other.phase === 'telegraph') continue;
          if (Math.hypot(other.x - h.x, other.y - h.y) <= blastR + other.radius) {
            this.applyHazardDamage(other, splashDmg, false, other.x, other.y, false);
          }
        }
      }

      // Special enemy KO effects (Volt Mine radial sparks, Obsidian Golem split!)
      if (h.kind === 'volt_mine') {
        this.spawnEnemyOrbVolley(h.x, h.y, 4, 210, Math.PI * 0.25);
        this.spawnShockwave(h.x, h.y, PALETTE.brassBright, 54);
      } else if (h.kind === 'obsidian_golem') {
        this.spawnShockwave(h.x, h.y, PALETTE.coralBright, 76);
        const subHp = Math.round(getBaseHazardHp('magma', this.stage) * 0.65);
        for (const dir of [-1, 1] as const) {
          this.hazards.push({
            id: this.nextId++,
            kind: 'magma',
            enemyTier: 1,
            x: h.x + dir * 20,
            y: h.y,
            vx: dir * 220,
            vy: -160,
            radius: 17,
            hp: subHp,
            maxHp: subHp,
            flashTimer: 0.08,
            koTimer: 0,
            rotation: 0,
            rotSpeed: dir * 5,
            phase: 'active',
            timer: 0,
            telegraphDuration: 0,
            targetY: this.bounds.floorY,
            bouncesLeft: 2,
            direction: dir,
            nearMissed: false,
            wobblePhase: 0,
            scoreValue: 25,
          });
        }
      }

      // Infinite-progression nameless 5-second Heart orb drop (no label displayed!)
      if (
        shouldDropHeartOrb(
          Math.random(),
          this.player.hp,
          this.player.maxHp,
          h.kind === 'boss_orb',
          this.playerStats.heartDropBonus
        )
      ) {
        const safeX = clamp(h.x, this.bounds.marginX + 26, this.bounds.width - this.bounds.marginX - 26);
        const safeY = clamp(h.y, this.bounds.ceilingY + 28, this.bounds.floorY - 28);
        this.crystals.push({
          id: this.nextId++,
          kind: 'heart',
          x: safeX,
          y: safeY,
          vx: 0,
          vy: 0,
          radius: 17,
          value: 25,
          rotation: 0,
          rotSpeed: 0,
          bobOffset: Math.random() * 6,
          life: GAME_CONSTANTS.HEART_ORB_LIFETIME,
          maxLife: GAME_CONSTANTS.HEART_ORB_LIFETIME,
          magnetized: false,
        });
        this.spawnShockwave(safeX, safeY, PALETTE.coralBright, 26);
      } else if (h.kind !== 'boss_orb' && Math.random() < 0.28 && this.crystals.length < 6) {
        this.crystals.push({
          id: this.nextId++,
          kind: 'jade',
          x: h.x,
          y: h.y,
          vx: 0,
          vy: 0,
          radius: 17,
          value: 10,
          rotation: 0,
          rotSpeed: 0.5,
          bobOffset: Math.random() * 6,
          life: 9,
          maxLife: 9,
          magnetized: false,
        });
      }
    }
  }

  private triggerDashNovaIfOwned(): void {
    if (!this.playerStats.hasDashNova) return;
    const p = this.player;
    const novaR = 128;
    const novaDmg = Math.max(18, Math.round(this.playerStats.damage * 1.4));
    this.spawnShockwave(p.x, p.y, PALETTE.coralBright, novaR);
    this.spawnBurst(p.x, p.y, 16, PALETTE.coralBright, 'spark', 150, 320);

    if (this.boss.active && this.boss.phase !== 'ko') {
      if (Math.hypot(this.boss.x - p.x, this.boss.y - p.y) <= novaR + this.boss.radius) {
        this.damageBoss(novaDmg, true, this.boss.x, this.boss.y);
      }
    }
    for (const h of this.hazards) {
      if (h.phase === 'ko' || (h.kind === 'stalactite' && h.phase === 'telegraph')) continue;
      const dx = h.x - p.x;
      const dy = h.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d <= novaR + h.radius) {
        this.applyHazardDamage(h, novaDmg, false, h.x, h.y);
        if (d > 1) {
          h.x += (dx / d) * 32;
          h.y += (dy / d) * 32;
        }
      }
    }
  }

  private tryMasterEscape(): boolean {
    if (!this.playerStats.hasMasterEscape) return false;
    const p = this.player;
    if (this.masterEscapeCooldown > 0 || p.invulnTimer > 0 || p.dashTimer > 0) return false;

    const threats: Array<{ x: number; y: number }> = [];
    for (const h of this.hazards) {
      if (h.phase === 'ko' || (h.kind === 'stalactite' && h.phase === 'telegraph')) continue;
      if (Math.hypot(h.x - p.x, h.y - p.y) < 160) threats.push({ x: h.x, y: h.y });
    }
    if (this.boss.active && this.boss.phase !== 'ko') {
      if (Math.hypot(this.boss.x - p.x, this.boss.y - p.y) < 220) {
        threats.push({ x: this.boss.x, y: this.boss.y });
      }
    }

    const dir = computeSafeEscapeVector(p.x, p.y, threats, this.bounds);
    p.dashDirX = dir.dx;
    p.dashDirY = dir.dy;
    p.dashTimer = GAME_CONSTANTS.DASH_DURATION * 1.15;
    p.invulnTimer = Math.max(p.invulnTimer, 0.45);
    p.vx = dir.dx * (GAME_CONSTANTS.DASH_SPEED * 1.12);
    p.vy = dir.dy * (GAME_CONSTANTS.DASH_SPEED * 1.12);
    p.scaleX = 1.32;
    p.scaleY = 0.72;
    this.masterEscapeCooldown = GAME_CONSTANTS.MASTER_ESCAPE_COOLDOWN;

    this.sound.playMasterEscape();
    this.trauma = Math.min(1, this.trauma + 0.2);
    this.spawnShockwave(p.x, p.y, PALETTE.jadeBright, 60);
    this.spawnBurst(p.x, p.y, 16, PALETTE.jadeBright, 'spark', 150, 320);
    this.spawnFloatingText(p.x, p.y - 28, 'ESCAPE!', PALETTE.jadeBright, 20);
    this.emitHud(true);
    return true;
  }

  private damageBoss(damage: number, isCrit: boolean, hitX: number, hitY: number): void {
    const b = this.boss;
    const finalDamage = applyDefense(damage, b.def ?? 0);
    b.hp = Math.max(0, b.hp - finalDamage);
    b.flashTimer = 0.055;
    this.sound.playEnemyHit(isCrit);
    this.spawnBurst(hitX, hitY, isCrit ? 7 : 4, isCrit ? PALETTE.brassBright : PALETTE.jadeBright, 'spark', 80, 200);
    if (isCrit) {
      this.spawnFloatingText(hitX, hitY - 14, `${finalDamage}!`, PALETTE.brassBright, 18);
    }

    if (!b.enraged && b.hp > 0 && b.hp <= b.maxHp * 0.5) {
      b.enraged = true;
      this.trauma = Math.min(1, this.trauma + 0.45);
      this.spawnShockwave(b.x, b.y, PALETTE.coral, 80);
      this.spawnFloatingText(b.x, b.y - 68, 'FASE MARAH!', PALETTE.coralBright, 24);
    }

    if (b.hp <= 0 && b.phase !== 'ko') {
      b.phase = 'ko';
      b.koTimer = 1.1;
      this.hitstopTimer = GAME_CONSTANTS.HITSTOP_BOSS_KO;
      this.trauma = 0.95;
      this.sound.playBossDefeat();
      this.bossesDefeated += 1;
      this.career.totalBossesDefeated += 1;
      this.addScore(250 * Math.max(1, Math.floor(this.stage / 5)));
      this.saveCareerStats();
      this.hazards = [];
      this.spawnShockwave(b.x, b.y, PALETTE.brassBright, 100);
      this.spawnBurst(b.x, b.y, 28, PALETTE.coral, 'shard', 140, 420, 260);
      this.spawnBurst(b.x, b.y, 20, PALETTE.brassBright, 'spark', 160, 400, 140);
      this.spawnFloatingText(b.x, b.y - 40, 'BOSS KALAH! +BONUS', PALETTE.brassBright, 26);
    }
  }

  private updateBoss(dt: number): void {
    const b = this.boss;
    const { width, ceilingY, floorY } = this.bounds;
    b.drillRotation += dt * (b.enraged ? 8 : 4.5);
    b.wobblePhase += dt * (b.enraged ? 2.6 : 1.6);
    b.flashTimer = Math.max(0, b.flashTimer - dt);
    b.ghostHp = damp(b.ghostHp, b.hp, 4.5, dt);

    if (b.phase === 'ko') {
      b.koTimer -= dt;
      if (Math.random() < 0.45) {
        this.spawnBurst(
          b.x + (Math.random() - 0.5) * 80,
          b.y + (Math.random() - 0.5) * 80,
          5,
          PALETTE.brassBright,
          'shard',
          90,
          240
        );
      }
      if (b.koTimer <= 0) {
        b.active = false;
        this.stageProgress = this.stageGoal;
        this.triggerStageClear();
      }
      return;
    }

    const restX = b.homeX ?? width - Math.max(120, width * 0.14);
    const midY = ceilingY + (floorY - ceilingY) * 0.5;
    if (b.phase === 'enter') {
      b.x = damp(b.x, restX, 4, dt);
      b.stateTimer -= dt;
      if (b.stateTimer <= 0) {
        b.phase = 'idle';
        b.attackCooldown = 1.15;
      }
      return;
    }

    const evo = b.evolutionTier ?? 0;
    const chooseNextBossAttack = () => {
      let pattern = Math.floor(Math.random() * 4);
      // Evolved bosses are more erratic and can repeat or chain ruthlessly
      if (evo === 0 && pattern === b.lastPattern) pattern = (pattern + 1) % 4;
      b.lastPattern = pattern;

      if (pattern === 0) {
        // 1. Sweeping Tracking Laser (dual beam for evolved Stage 50+ bosses!)
        b.phase = 'telegraph_laser';
        b.laserY = clamp(this.player.y, ceilingY + 52, floorY - 52);
        b.extraLaserY =
          evo >= 1
            ? clamp(
                b.laserY > midY ? ceilingY + (floorY - ceilingY) * 0.22 : ceilingY + (floorY - ceilingY) * 0.78,
                ceilingY + 46,
                floorY - 46
              )
            : null;
        b.stateTimer = Math.max(0.42, (b.enraged ? 0.62 : 0.82) - evo * 0.08);
        this.sound.playWarning('drone');
      } else if (pattern === 1) {
        // 2. Radial Spiral Barrage (multi-pulse for evolved bosses!)
        b.phase = 'telegraph_volley';
        b.extraLaserY = null;
        b.stateTimer = Math.max(0.32, 0.48 - evo * 0.06);
        b.volleyPulse = (b.enraged ? 2 : 1) + Math.min(2, evo);
        this.sound.playWarning('stalactite');
      } else if (pattern === 2) {
        // 3. Serbuan Bor (Full-arena erratic drill charge!)
        b.phase = 'telegraph_charge';
        b.extraLaserY = null;
        b.chargeY = clamp(this.player.y, ceilingY + b.radius + 24, floorY - b.radius - 24);
        b.stateTimer = Math.max(0.38, (b.enraged ? 0.56 : 0.72) - evo * 0.08);
        this.spawnFloatingText(b.x, b.y - b.radius - 16, evo >= 1 ? 'SERBUAN KILAT!' : 'SERBUAN!', PALETTE.coralBright, 18);
        this.sound.playWarning('drone');
      } else {
        // 4. Hujan Kristal + Brute Minions
        b.phase = 'telegraph_rain';
        b.extraLaserY = null;
        b.stateTimer = Math.max(0.42, 0.64 - evo * 0.07);
        this.spawnFloatingText(b.x, b.y - b.radius - 16, 'HUJAN BRUTAL!', PALETTE.brassBright, 18);
        this.sound.playWarning('stalactite');
      }
    };

    const finishBossAttack = (baseCd: number) => {
      // Stage 50+ evolved bosses chain straight into another attack unpredictably!
      if ((b.comboChain ?? 0) > 0) {
        b.comboChain = (b.comboChain ?? 1) - 1;
        chooseNextBossAttack();
        return;
      }
      if (evo >= 1 && Math.random() < (b.enraged ? 0.65 : 0.42)) {
        b.comboChain = evo >= 2 && Math.random() < 0.45 ? 1 : 0;
        chooseNextBossAttack();
        return;
      }
      b.phase = 'idle';
      b.extraLaserY = null;
      b.attackCooldown = Math.max(0.5, baseCd - evo * 0.18);
    };

    if (b.phase === 'idle') {
      // Dynamic erratic figure-8 patrol (faster & wider for Stage 50+ evolutions)
      const spanY = Math.max(70, (floorY - ceilingY) * (0.3 + Math.min(0.12, evo * 0.04)));
      const targetX = restX - Math.sin(b.wobblePhase * (0.65 + evo * 0.25)) * (38 + evo * 18);
      const targetY = clamp(
        midY + Math.sin(b.wobblePhase * (1 + evo * 0.28)) * spanY,
        ceilingY + b.radius + 26,
        floorY - b.radius - 26
      );
      const agility = (b.enraged ? 3.2 : 2.2) + evo * 0.7;
      b.x = damp(b.x, targetX, agility, dt);
      b.y = damp(b.y, targetY, agility, dt);
      b.attackCooldown -= dt;
      if (b.attackCooldown <= 0) {
        chooseNextBossAttack();
      }
    } else if (b.phase === 'telegraph_laser') {
      b.y = damp(b.y, b.laserY, 7 + evo * 1.5, dt);
      b.stateTimer -= dt;
      if (b.stateTimer <= 0) {
        b.phase = 'firing_laser';
        b.stateTimer = (b.enraged ? 1.15 : 0.95) + Math.min(0.3, evo * 0.1);
        this.trauma = Math.min(1, this.trauma + 0.35);
        this.sound.playRockImpact();
      }
    } else if (b.phase === 'firing_laser') {
      b.stateTimer -= dt;
      const sweepRate = (b.enraged ? 120 : 82) + evo * 30;
      const dy = this.player.y - b.laserY;
      b.laserY = clamp(
        b.laserY + Math.sign(dy) * Math.min(Math.abs(dy), sweepRate * dt),
        ceilingY + 46,
        floorY - 46
      );
      b.y = damp(b.y, b.laserY, 9, dt);
      const p = this.player;
      const beamDmg = 22 + evo * 6;
      if (p.x < b.x && Math.abs(p.y - b.laserY) < b.laserThickness * 0.45 + p.radius * 0.62) {
        this.handlePlayerHit(b.x, b.laserY, beamDmg);
      }
      if (typeof b.extraLaserY === 'number') {
        const edy = Math.sin(b.wobblePhase * 2.1) * 70 * dt;
        b.extraLaserY = clamp(b.extraLaserY + edy, ceilingY + 46, floorY - 46);
        if (p.x < b.x && Math.abs(p.y - b.extraLaserY) < b.laserThickness * 0.38 + p.radius * 0.62) {
          this.handlePlayerHit(b.x, b.extraLaserY, beamDmg);
        }
      }
      if (b.stateTimer <= 0) {
        finishBossAttack(b.enraged ? 1.0 : 1.45);
      }
    } else if (b.phase === 'telegraph_charge') {
      const cy = b.chargeY ?? b.y;
      b.y = damp(b.y, cy, 8 + evo * 2, dt);
      b.laserY = cy;
      b.stateTimer -= dt;
      if (b.stateTimer <= 0) {
        b.phase = 'charging';
        this.sound.playRockImpact();
        this.trauma = Math.min(1, this.trauma + 0.3);
      }
    } else if (b.phase === 'charging') {
      const chargeSpeed = (b.enraged ? 820 : 660) + evo * 95;
      b.x -= chargeSpeed * dt;
      if (Math.random() < 0.55) {
        this.spawnParticle(b.x + b.radius * 0.6, b.y + (Math.random() - 0.5) * 44, 140, (Math.random() - 0.5) * 60, 4.5, 0.25, PALETTE.coralBright, 'spark', 0, 0.92);
      }
      if (b.x <= this.bounds.marginX + b.radius + 26) {
        this.spawnShockwave(b.x, b.y, PALETTE.brassBright, 70);
        if (evo >= 1) {
          this.spawnEnemyOrbVolley(b.x, b.y, 6 + evo * 2, 270, b.wobblePhase);
        }
        this.trauma = Math.min(1, this.trauma + 0.28);
        this.sound.playRockImpact();
        b.phase = 'returning';
      }
    } else if (b.phase === 'returning') {
      b.x = damp(b.x, restX, 4.4 + evo * 0.7, dt);
      b.y = damp(b.y, midY, 3.2, dt);
      if (Math.abs(b.x - restX) < 12) {
        finishBossAttack(b.enraged ? 0.95 : 1.35);
      }
    } else if (b.phase === 'telegraph_rain') {
      b.y = damp(b.y, ceilingY + b.radius + 32, 4.5, dt);
      b.stateTimer -= dt;
      if (b.stateTimer <= 0) {
        const count = (b.enraged ? 6 : 4) + Math.min(3, evo);
        for (let i = 0; i < count; i++) {
          const rx = 0.12 + (i / Math.max(1, count - 1)) * 0.66 + (Math.random() - 0.5) * 0.05;
          this.spawnHazard('stalactite', clamp(rx, 0.08, 0.84));
        }
        if (b.enraged || evo >= 1) {
          const summonKind =
            this.stage >= 31
              ? 'plasma_reaper'
              : this.stage >= 21
                ? 'burst_hydra'
                : this.stage >= 15
                  ? 'twin_comet'
                  : 'crystal_wasp';
          this.spawnHazard(summonKind);
        }
        finishBossAttack(b.enraged ? 1.15 : 1.55);
      }
    } else if (b.phase === 'telegraph_volley') {
      b.stateTimer -= dt;
      if (b.stateTimer <= 0) {
        const count = (b.enraged ? 10 : 8) + Math.min(6, evo * 2);
        const spin = ((b.volleyPulse ?? 1) % 2 === 0 ? 0.28 : 0) + b.wobblePhase * 0.45;
        this.spawnEnemyOrbVolley(b.x - b.radius * 0.3, b.y, count, (b.enraged ? 300 : 255) + evo * 25, spin);
        this.spawnShockwave(b.x, b.y, PALETTE.brassBright, 58);
        this.sound.playRockImpact();
        const left = (b.volleyPulse ?? 1) - 1;
        if (left > 0) {
          b.volleyPulse = left;
          b.stateTimer = Math.max(0.32, 0.46 - evo * 0.05);
        } else {
          finishBossAttack(b.enraged ? 1.05 : 1.45);
        }
      }
    }

    // Contact collision with boss hull (scales with evolution tier)
    if (circlesOverlap(this.player.x, this.player.y, this.player.radius * 0.8, b.x, b.y, b.radius * 0.85)) {
      const contactDmg = (b.phase === 'charging' ? 28 : 24) + evo * 6;
      this.handlePlayerHit(b.x, b.y, contactDmg);
    }
  }

  private handlePlayerHit(sourceX: number, sourceY: number, damageAmount: number = 10): void {
    const p = this.player;
    const reducedDamage = Math.max(1, Math.round(damageAmount * (1 - this.playerStats.damageReduction)));
    const result = applyPlayerDamage(p, reducedDamage);
    if (result.outcome === 'ignored') return;

    this.hitstopTimer = result.hitstop;
    this.trauma = Math.min(1, this.trauma + result.trauma);

    if (result.outcome === 'shield_broken') {
      this.sound.playDamage(true);
      this.spawnShockwave(p.x, p.y, PALETTE.jadeBright, 46);
      this.spawnBurst(p.x, p.y, 18, PALETTE.jadeBright, 'shard', 140, 340, 120);
      this.spawnFloatingText(p.x, p.y - 24, 'PERISAI PECAH!', PALETTE.jadeBright, 20);
    } else {
      this.sound.playDamage(false);
      this.hurtTick += 1;
      this.combo = 0;
      this.comboTimer = 0;
      this.spawnShockwave(p.x, p.y, PALETTE.coral, 44);
      this.spawnBurst(p.x, p.y, 20, PALETTE.coral, 'shard', 120, 360, 240);
      this.spawnFloatingText(p.x, p.y - 22, `-${reducedDamage}`, PALETTE.coralBright, 17);
      const dx = p.x - sourceX;
      const dy = p.y - sourceY;
      const d = Math.hypot(dx, dy) || 1;
      p.vx = (dx / d) * 320;
      p.vy = (dy / d) * 260;

      if (result.outcome === 'defeated') {
        this.sound.playGameOver();
        this.pendingGameOver = true;
        this.defeatBeatTimer = 0.55;
      }
    }
    this.emitHud(true);
  }

  private updateCrystals(dt: number): void {
    const p = this.player;
    const magnetRadius =
      (p.dashTimer > 0
        ? GAME_CONSTANTS.DASH_MAGNET_RADIUS
        : GAME_CONSTANTS.NORMAL_MAGNET_RADIUS) * this.playerStats.magnetMult;

    for (let i = this.crystals.length - 1; i >= 0; i--) {
      const c = this.crystals[i];
      c.life -= dt;
      c.rotation += c.rotSpeed * dt;
      if (c.life <= 0) {
        this.crystals.splice(i, 1);
        continue;
      }

      const dx = p.x - c.x;
      const dy = p.y - c.y;
      const dist = Math.hypot(dx, dy);

      if (dist < magnetRadius && dist > 1) {
        c.magnetized = true;
        const pull = p.dashTimer > 0 ? 820 : 380;
        c.x += (dx / dist) * pull * dt;
        c.y += (dy / dist) * pull * dt;
      } else {
        c.magnetized = false;
      }

      if (circlesOverlap(p.x, p.y, p.radius + 6, c.x, c.y, c.radius + 2)) {
        this.collectCrystal(c);
        this.crystals.splice(i, 1);
      }
    }
  }

  private collectCrystal(c: Crystal): void {
    const nextCombo = advanceCombo(
      this.combo,
      this.comboTimer,
      c.kind,
      this.playerStats.comboWindowBonus
    );
    this.combo = nextCombo.combo;
    this.comboTimer = nextCombo.comboTimer;
    const pts = computeCrystalPoints(c.kind, this.combo, this.playerStats.scoreMult);

    this.score += pts;
    this.crystalsCollected += 1;
    this.career.totalCrystals += 1;
    this.scoreTick += 1;
    if (this.score > this.career.bestScore) {
      this.career.bestScore = this.score;
      this.isNewRecord = true;
      this.saveCareerStats();
    }

    if (c.kind === 'heart') {
      const healed = this.player.hp < this.player.maxHp;
      const healAmount = GAME_CONSTANTS.HEART_ORB_HEAL;
      if (healed) {
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + healAmount);
        this.player.ghostHp = Math.max(this.player.ghostHp, this.player.hp);
      }
      this.sound.playShieldPickup();
      this.spawnShockwave(c.x, c.y, PALETTE.coralBright, 36);
      this.spawnBurst(c.x, c.y, 14, PALETTE.coralBright, 'spark', 90, 240);
      // Strictly no item name shown!
      this.spawnFloatingText(
        c.x,
        c.y - 12,
        healed ? `+${healAmount}` : `+${pts}`,
        healed ? PALETTE.coralBright : PALETTE.brassBright,
        22
      );
    } else if (c.kind === 'shield') {
      this.player.shieldActive = true;
      this.sound.playShieldPickup();
      this.spawnShockwave(c.x, c.y, PALETTE.jadeBright, 36);
      this.spawnBurst(c.x, c.y, 14, PALETTE.jadeBright, 'shard', 90, 240);
      this.spawnFloatingText(c.x, c.y - 12, 'PERISAI!', PALETTE.jadeBright, 22);
    } else {
      const isRelic = c.kind === 'relic';
      this.sound.playCrystal(this.combo, isRelic);
      this.spawnBurst(c.x, c.y, isRelic ? 16 : 9, isRelic ? PALETTE.brassBright : PALETTE.jadeBright, 'shard', 85, 240);
      if (isRelic) {
        this.hitstopTimer = Math.max(this.hitstopTimer, GAME_CONSTANTS.HITSTOP_RELIC);
        this.spawnShockwave(c.x, c.y, PALETTE.brassBright, 30);
        this.advanceStageProgress(1);
      }
      const label = this.combo >= 2 ? `+${pts} ×${this.combo}` : `+${pts}`;
      this.spawnFloatingText(c.x, c.y - 10, label, isRelic ? PALETTE.brassBright : PALETTE.jadeBright, isRelic ? 22 : 18);
    }

    this.player.scaleX = 0.9;
    this.player.scaleY = 1.14;
    this.emitHud(true);
  }

  private updateHazards(dt: number): void {
    const p = this.player;
    const { width, ceilingY, floorY, marginX } = this.bounds;

    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      if (h.flashTimer > 0) h.flashTimer = Math.max(0, h.flashTimer - dt);

      if (h.phase === 'ko') {
        h.koTimer -= dt;
        if (h.koTimer <= 0) this.hazards.splice(i, 1);
        continue;
      }

      if (h.phase === 'telegraph') {
        h.timer -= dt;
        if (h.kind === 'drone') {
          h.wobblePhase += dt * 4;
          h.y += Math.sin(h.wobblePhase) * 18 * dt;
        }
        if (h.timer <= 0) {
          h.phase = 'active';
          if (h.kind === 'stalactite') {
            this.spawnBurst(h.x, ceilingY + 12, 6, PALETTE.coralBright, 'shard', 40, 120, 260);
          }
        }
        continue;
      }

      if ((h.slowTimer ?? 0) > 0) h.slowTimer = Math.max(0, (h.slowTimer ?? 0) - dt);
      const moveDt = (h.slowTimer ?? 0) > 0 ? dt * 0.45 : dt;

      if (h.kind === 'stalactite') {
        h.y += h.vy * moveDt;
        h.vy += 380 * moveDt;
        if (h.y >= floorY - h.radius * 0.6) {
          this.spawnBurst(h.x, floorY - 4, 10, '#64748B', 'shard', 90, 260, 480);
          this.spawnShockwave(h.x, floorY - 2, PALETTE.coral, 20);
          this.sound.playRockImpact();
          this.trauma = Math.min(1, this.trauma + 0.12);
          this.hazards.splice(i, 1);
          continue;
        }
      } else if (h.kind === 'magma') {
        h.x += h.vx * moveDt;
        h.y += h.vy * moveDt;
        h.rotation += h.rotSpeed * moveDt;
        if (h.y >= floorY - h.radius) {
          h.y = floorY - h.radius;
          h.vy = -Math.abs(h.vy);
          h.bouncesLeft -= 1;
          this.sound.playRockImpact();
        } else if (h.y <= ceilingY + h.radius) {
          h.y = ceilingY + h.radius;
          h.vy = Math.abs(h.vy);
          h.bouncesLeft -= 1;
        }
        if (h.x <= marginX + h.radius && h.vx < 0) {
          h.x = marginX + h.radius;
          h.vx = Math.abs(h.vx);
          h.bouncesLeft -= 1;
        } else if (h.x >= width - marginX - h.radius && h.vx > 0) {
          h.x = width - marginX - h.radius;
          h.vx = -Math.abs(h.vx);
          h.bouncesLeft -= 1;
        }
        if (h.bouncesLeft < 0) {
          this.spawnBurst(h.x, h.y, 12, PALETTE.coral, 'shard', 90, 240, 320);
          this.hazards.splice(i, 1);
          continue;
        }
      } else if (h.kind === 'saw_spinner') {
        h.x += h.vx * moveDt;
        h.rotation += h.rotSpeed * moveDt;
        // Gently track player vertically like a menacing mining saw
        h.y = damp(h.y, clamp(p.y, ceilingY + 46, floorY - 46), 1.35, moveDt);
        if (h.x <= marginX + h.radius && h.vx < 0) {
          h.x = marginX + h.radius;
          h.vx = Math.abs(h.vx);
          h.bouncesLeft -= 1;
        } else if (h.x >= width - marginX - h.radius && h.vx > 0) {
          h.x = width - marginX - h.radius;
          h.vx = -Math.abs(h.vx);
          h.bouncesLeft -= 1;
        }
        if (h.bouncesLeft < 0) {
          this.hazards.splice(i, 1);
          continue;
        }
      } else if (h.kind === 'crystal_wasp') {
        h.wobblePhase += moveDt * 5.2;
        h.x += h.vx * moveDt;
        const base = h.baseY ?? h.y;
        h.y = clamp(base + Math.sin(h.wobblePhase) * 68, ceilingY + 42, floorY - 42);
        if (h.x < -80 || h.x > width + 80) {
          this.hazards.splice(i, 1);
          continue;
        }
      } else if (h.kind === 'volt_mine') {
        h.rotation += h.rotSpeed * moveDt;
        const dx = p.x - h.x;
        const dy = p.y - h.y;
        const d = Math.hypot(dx, dy) || 1;
        h.x += (dx / d) * 42 * moveDt;
        h.y = clamp(h.y + (dy / d) * 42 * moveDt, ceilingY + 40, floorY - 40);
        h.fireCooldown = (h.fireCooldown ?? 4.8) - moveDt;
        if (h.fireCooldown <= 0) {
          this.spawnEnemyOrbVolley(h.x, h.y, 4, 210, h.rotation);
          this.spawnShockwave(h.x, h.y, PALETTE.brassBright, 50);
          this.hazards.splice(i, 1);
          continue;
        }
      } else if (h.kind === 'prism_turret') {
        h.rotation += h.rotSpeed * moveDt;
        h.wobblePhase += moveDt * 2.2;
        h.y = (h.baseY ?? h.y) + Math.sin(h.wobblePhase) * 14;
        h.fireCooldown = (h.fireCooldown ?? 1.65) - moveDt;
        if (h.fireCooldown <= 0) {
          h.fireCooldown = 1.9;
          const aim = Math.atan2(p.y - h.y, p.x - h.x);
          this.spawnEnemyOrbAtAngle(h.x, h.y, aim, 275);
          this.spawnShockwave(h.x, h.y, PALETTE.coralBright, 26);
        }
      } else if (h.kind === 'crawler_beetle') {
        h.wobblePhase += moveDt * 12;
        h.x += h.vx * moveDt;
        h.y += Math.sin(h.wobblePhase) * 28 * moveDt;
        if (h.x <= marginX + h.radius && h.vx < 0 && h.bouncesLeft > 0) {
          h.x = marginX + h.radius;
          h.vx = Math.abs(h.vx);
          h.direction = 1;
          h.bouncesLeft -= 1;
        } else if (h.x >= width - marginX - h.radius && h.vx > 0 && h.bouncesLeft > 0) {
          h.x = width - marginX - h.radius;
          h.vx = -Math.abs(h.vx);
          h.direction = -1;
          h.bouncesLeft -= 1;
        } else if (h.x < -80 || h.x > width + 80) {
          this.hazards.splice(i, 1);
          continue;
        }
      } else if (h.kind === 'twin_comet') {
        h.x += h.vx * moveDt;
        h.y += h.vy * moveDt;
        if (Math.random() < 0.45) {
          this.spawnParticle(h.x, h.y, -h.vx * 0.1, -h.vy * 0.1, 3.2, 0.2, PALETTE.coralBright, 'spark', 0, 0.92);
        }
        if (h.y > floorY + 20 || h.x < -80 || h.x > width + 80) {
          this.spawnBurst(h.x, Math.min(h.y, floorY - 4), 8, PALETTE.brassBright, 'shard', 80, 220, 360);
          this.hazards.splice(i, 1);
          continue;
        }
      } else if (h.kind === 'void_wraith') {
        h.wobblePhase += moveDt * 4.2;
        const dx = p.x - h.x;
        const dy = p.y - h.y;
        const d = Math.hypot(dx, dy) || 1;
        const surge = 95 + Math.max(0, Math.sin(h.wobblePhase)) * 135;
        h.vx = damp(h.vx, (dx / d) * surge, 4.5, moveDt);
        h.vy = damp(h.vy, (dy / d) * surge, 4.5, moveDt);
        h.x += h.vx * moveDt;
        h.y = clamp(h.y + h.vy * moveDt, ceilingY + 38, floorY - 38);
        h.direction = h.vx >= 0 ? 1 : -1;
        h.fireCooldown = (h.fireCooldown ?? 8.5) - moveDt;
        if (h.fireCooldown <= 0) {
          this.hazards.splice(i, 1);
          continue;
        }
      } else if (h.kind === 'laser_pylon') {
        h.rotation += h.rotSpeed * moveDt;
        h.wobblePhase += moveDt * 2.5;
        h.y = (h.baseY ?? h.y) + Math.cos(h.wobblePhase) * 16;
        h.fireCooldown = (h.fireCooldown ?? 1.5) - moveDt;
        if (h.fireCooldown <= 0) {
          h.fireCooldown = 2.0;
          this.spawnEnemyOrbVolley(h.x, h.y, 4, 245, h.rotation);
          this.spawnShockwave(h.x, h.y, PALETTE.coralBright, 32);
        }
      } else if (h.kind === 'obsidian_golem') {
        h.rotation += h.rotSpeed * moveDt;
        h.x += h.vx * moveDt;
        h.y = damp(h.y, clamp(p.y, ceilingY + 62, floorY - 62), 0.7, moveDt);
        if (h.x < -100 || h.x > width + 100) {
          this.hazards.splice(i, 1);
          continue;
        }
      } else if (h.kind === 'plasma_reaper') {
        // Tier 5: Lock onto player then execute rapid diagonal blade dash!
        h.rotation += h.rotSpeed * moveDt;
        h.dashLockTimer = (h.dashLockTimer ?? 0) - moveDt;
        if (h.dashLockTimer <= 0) {
          const dx = p.x - h.x;
          const dy = p.y - h.y;
          const d = Math.hypot(dx, dy) || 1;
          h.vx = (dx / d) * 420;
          h.vy = (dy / d) * 420;
          h.direction = h.vx >= 0 ? 1 : -1;
          h.dashLockTimer = 1.45;
          this.spawnShockwave(h.x, h.y, PALETTE.coralBright, 28);
        } else {
          h.vx = damp(h.vx, 0, 1.8, moveDt);
          h.vy = damp(h.vy, 0, 1.8, moveDt);
        }
        h.x = clamp(h.x + h.vx * moveDt, marginX + h.radius, width - marginX - h.radius);
        h.y = clamp(h.y + h.vy * moveDt, ceilingY + h.radius, floorY - h.radius);
      } else if (h.kind === 'burst_hydra') {
        // Tier 5: Hover and unleash brutal 3-way aimed plasma spreads
        h.rotation += h.rotSpeed * moveDt;
        h.wobblePhase += moveDt * 2.8;
        h.y = clamp((h.baseY ?? h.y) + Math.sin(h.wobblePhase) * 32, ceilingY + 52, floorY - 52);
        h.fireCooldown = (h.fireCooldown ?? 1.4) - moveDt;
        if (h.fireCooldown <= 0) {
          h.fireCooldown = 1.75;
          const aim = Math.atan2(p.y - h.y, p.x - h.x);
          for (const off of [-0.26, 0, 0.26]) {
            this.spawnEnemyOrbAtAngle(h.x, h.y, aim + off, 305);
          }
          this.spawnShockwave(h.x, h.y, PALETTE.coralBright, 32);
        }
      } else if (h.kind === 'gravity_orb') {
        // Tier 5: Bouncing gravity core emitting 4-way bursts
        h.rotation += h.rotSpeed * moveDt;
        h.x += h.vx * moveDt;
        h.y += h.vy * moveDt;
        if (h.y <= ceilingY + h.radius || h.y >= floorY - h.radius) {
          h.vy = -h.vy;
          h.y = clamp(h.y, ceilingY + h.radius, floorY - h.radius);
        }
        if (h.x <= marginX + h.radius || h.x >= width - marginX - h.radius) {
          h.vx = -h.vx;
          h.x = clamp(h.x, marginX + h.radius, width - marginX - h.radius);
          h.bouncesLeft -= 1;
        }
        h.fireCooldown = (h.fireCooldown ?? 1.6) - moveDt;
        if (h.fireCooldown <= 0) {
          h.fireCooldown = 2.0;
          this.spawnEnemyOrbVolley(h.x, h.y, 4, 240, h.rotation);
          this.spawnShockwave(h.x, h.y, PALETTE.jadeBright, 34);
        }
        if (h.bouncesLeft < 0) {
          this.hazards.splice(i, 1);
          continue;
        }
      } else if (h.kind === 'chrono_sniper') {
        // Tier 6: Fast lethal aimed sniper twin-shot
        h.wobblePhase += moveDt * 3.1;
        h.y = clamp((h.baseY ?? h.y) + Math.sin(h.wobblePhase) * 26, ceilingY + 48, floorY - 48);
        h.fireCooldown = (h.fireCooldown ?? 1.2) - moveDt;
        if (h.fireCooldown <= 0) {
          h.fireCooldown = 1.55;
          const aim = Math.atan2(p.y - h.y, p.x - h.x);
          this.spawnEnemyOrbAtAngle(h.x, h.y, aim, 420);
          this.spawnEnemyOrbAtAngle(h.x, h.y, aim + (Math.random() < 0.5 ? -0.14 : 0.14), 370);
          this.spawnShockwave(h.x, h.y, PALETTE.brassBright, 28);
        }
      } else if (h.kind === 'storm_monolith') {
        // Tier 6: Armored obelisk unleashing 6-orb crackling rings
        h.rotation += h.rotSpeed * moveDt;
        h.wobblePhase += moveDt * 2.2;
        h.y = clamp((h.baseY ?? h.y) + Math.cos(h.wobblePhase) * 18, ceilingY + 56, floorY - 56);
        h.fireCooldown = (h.fireCooldown ?? 1.5) - moveDt;
        if (h.fireCooldown <= 0) {
          h.fireCooldown = 1.95;
          this.spawnEnemyOrbVolley(h.x, h.y, 6, 265, h.rotation);
          this.spawnShockwave(h.x, h.y, PALETTE.jadeBright, 38);
        }
      } else if (h.kind === 'dread_sentinel') {
        // Tier 6: Brutal advancing juggernaut spraying spiral orbs
        h.rotation += h.rotSpeed * moveDt;
        h.x += h.vx * moveDt;
        h.y = damp(h.y, clamp(p.y, ceilingY + 62, floorY - 62), 1.0, moveDt);
        h.fireCooldown = (h.fireCooldown ?? 1.2) - moveDt;
        if (h.fireCooldown <= 0) {
          h.fireCooldown = 1.45;
          this.spawnEnemyOrbVolley(h.x, h.y, 5, 275, h.rotation);
          this.spawnShockwave(h.x, h.y, PALETTE.coralBright, 36);
        }
        if (h.x < -110 || h.x > width + 110) {
          this.hazards.splice(i, 1);
          continue;
        }
      } else if (h.kind === 'drone' || h.kind === 'boss_orb') {
        h.x += h.vx * moveDt;
        h.y += h.vy * moveDt;
        if (h.x < -80 || h.x > width + 80 || h.y < -80 || h.y > this.bounds.height + 80) {
          this.hazards.splice(i, 1);
          continue;
        }
      }

      const hitRadiusH = h.radius * 0.78;
      const hitRadiusP = p.radius * 0.8;

      // Relic 1/1: Master Escape triggers automatic Dash away just BEFORE collision!
      if (
        this.playerStats.hasMasterEscape &&
        this.masterEscapeCooldown <= 0 &&
        p.invulnTimer <= 0 &&
        p.dashTimer <= 0 &&
        circlesOverlap(
          p.x,
          p.y,
          hitRadiusP + GAME_CONSTANTS.MASTER_ESCAPE_TRIGGER_MARGIN,
          h.x,
          h.y,
          hitRadiusH
        )
      ) {
        if (this.tryMasterEscape()) {
          continue;
        }
      }

      if (circlesOverlap(p.x, p.y, hitRadiusP, h.x, h.y, hitRadiusH)) {
        if (p.invulnTimer <= 0 && p.dashTimer <= 0) {
          this.handlePlayerHit(h.x, h.y, getEnemyDamage(h.kind, this.stage));
          this.hazards.splice(i, 1);
          continue;
        }
      }

      if (!h.nearMissed && p.invulnTimer <= 0 && isNearMiss(p.x, p.y, hitRadiusP, h.x, h.y, hitRadiusH)) {
        h.nearMissed = true;
        this.nearMissCount += 1;
        this.addScore(GAME_CONSTANTS.NEAR_MISS_BONUS);
        this.sound.playNearMiss();
        this.spawnBurst(p.x, p.y, 5, PALETTE.brassBright, 'spark', 90, 180);
        this.spawnFloatingText(p.x, p.y - 26, `NYARIS +${GAME_CONSTANTS.NEAR_MISS_BONUS}`, PALETTE.brassBright, 16);
      }
    }
  }

  private updateParticles(dt: number): void {
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.gravity * dt;
      p.vx *= Math.pow(p.drag, dt * 60);
      p.vy *= Math.pow(p.drag, dt * 60);
      p.rotation += p.rotSpeed * dt;
    }
  }

  private updateAfterimages(dt: number): void {
    for (let i = 0; i < this.afterimages.length; i++) {
      const img = this.afterimages[i];
      if (!img.active) continue;
      img.life -= dt;
      if (img.life <= 0) img.active = false;
    }
  }

  private updateFloatingTexts(dt: number): void {
    for (let i = 0; i < this.floatingTexts.length; i++) {
      const t = this.floatingTexts[i];
      if (!t.active) continue;
      t.life -= dt;
      if (t.life <= 0) {
        t.active = false;
        continue;
      }
      t.y += t.vy * dt;
      t.vy *= Math.pow(0.94, dt * 60);
    }
  }

  private emitHud(force: boolean): void {
    const dashReadyRatio =
      this.player.dashCooldown <= 0
        ? 1
        : 1 - clamp(this.player.dashCooldown / this.player.dashMaxCooldown, 0, 1);
    const masterEscapeReadyRatio = !this.playerStats.hasMasterEscape
      ? 0
      : this.masterEscapeCooldown <= 0
        ? 1
        : 1 - clamp(this.masterEscapeCooldown / GAME_CONSTANTS.MASTER_ESCAPE_COOLDOWN, 0, 1);
    const dashPct = Math.round(dashReadyRatio * 20) * 5;
    const escPct = Math.round(masterEscapeReadyRatio * 10) * 10;
    const maxComboWindow = GAME_CONSTANTS.COMBO_WINDOW + this.playerStats.comboWindowBonus;
    const comboPct = Math.round(clamp(this.comboTimer / maxComboWindow, 0, 1) * 20) * 5;
    const hpInt = Math.round(this.player.hp);
    const ghostHpInt = Math.round(this.player.ghostHp);
    const key = `${this.mode}|${this.dashboardOpen}|${this.score}|${hpInt}|${this.player.maxHp}|${ghostHpInt}|${this.player.shieldActive}|${this.stage}|${this.stageProgress}|${this.boss.active}|${Math.round(this.boss.hp)}|${Math.round(this.boss.ghostHp)}|${this.combo}|${comboPct}|${dashPct}|${escPct}|${this.sound.isMuted()}|${this.scoreTick}|${this.hurtTick}|${this.stageBannerTick}`;
    if (!force && key === this.lastHudKey) return;
    this.lastHudKey = key;

    this.onHudChange({
      mode: this.mode,
      dashboardOpen: this.dashboardOpen,
      score: this.score,
      bestScore: this.career.bestScore,
      hp: hpInt,
      maxHp: this.player.maxHp,
      ghostHp: ghostHpInt,
      shieldActive: this.player.shieldActive,
      stage: this.stage,
      stageProgress: this.stageProgress,
      stageGoal: this.stageGoal,
      isBossStage: isBossStage(this.stage),
      bossActive: this.boss.active,
      bossName: this.boss.name,
      bossHp: Math.round(this.boss.hp),
      bossMaxHp: Math.round(this.boss.maxHp),
      bossGhostHp: Math.round(this.boss.ghostHp),
      bossEvolutionTier: this.boss.evolutionTier ?? getBossEvolutionTier(this.stage),
      savedStage: this.savedProgress?.stage ?? 0,
      savedScore: this.savedProgress?.score ?? 0,
      combo: this.combo,
      comboTimerRatio: clamp(this.comboTimer / maxComboWindow, 0, 1),
      crystalsCollected: this.crystalsCollected,
      enemiesDefeated: this.enemiesDefeated,
      bossesDefeated: this.bossesDefeated,
      nearMissCount: this.nearMissCount,
      dashReadyRatio,
      masterEscapeReadyRatio,
      elapsedSeconds: Math.floor(this.elapsedSeconds),
      isNewRecord: this.isNewRecord,
      muted: this.sound.isMuted(),
      scoreTick: this.scoreTick,
      hurtTick: this.hurtTick,
      stageBannerText: this.stageBannerText,
      stageBannerTick: this.stageBannerTick,
      buffChoices: this.buffChoices,
      activeBuffs: this.activeBuffs,
      playerStats: { ...this.playerStats },
      career: { ...this.career },
    });
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.resizeObserver?.disconnect();
    window.removeEventListener('keydown', this.handleKeyDownBound);
    window.removeEventListener('keyup', this.handleKeyUpBound);
    window.removeEventListener('blur', this.handleBlurBound);
    document.removeEventListener('visibilitychange', this.handleVisibilityBound);
    window.removeEventListener('pagehide', this.handlePageHideBound);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDownBound);
    window.removeEventListener('pointermove', this.handlePointerMoveBound);
    window.removeEventListener('pointerup', this.handlePointerUpBound);
    window.removeEventListener('pointercancel', this.handlePointerUpBound);
    if (this.canvas.parentElement === this.container) {
      this.container.removeChild(this.canvas);
    }
  }
}
