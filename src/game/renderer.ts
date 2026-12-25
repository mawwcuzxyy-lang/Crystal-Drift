import { PALETTE, clamp } from './rules';
import type {
  Afterimage,
  Boss,
  Companion,
  Crystal,
  FloatingJoystickState,
  FloatingText,
  Hazard,
  Particle,
  Player,
  Projectile,
  WorldBounds,
} from './types';

interface BgSpire {
  x: number;
  width: number;
  height: number;
  layer: 0 | 1;
  hasCrystal: boolean;
  crystalSide: -1 | 1;
  crystalHue: 'jade' | 'brass';
  seed: number;
}

interface DustMote {
  x: number;
  y: number;
  size: number;
  speedX: number;
  speedY: number;
  alpha: number;
  phase: number;
  color: string;
}

export interface RenderScene {
  bounds: WorldBounds;
  player: Player;
  companion: Companion;
  wingman: Companion | null;
  assistantLevel: number;
  boss: Boss;
  projectiles: Projectile[];
  crystals: Crystal[];
  hazards: Hazard[];
  particles: Particle[];
  afterimages: Afterimage[];
  floatingTexts: FloatingText[];
  time: number;
  shakeX: number;
  shakeY: number;
  stage: number;
  isTitle: boolean;
  orbitBlades: Array<{ x: number; y: number }>;
  joystick: FloatingJoystickState;
}

export class CavernRenderer {
  private spires: BgSpire[] = [];
  private dust: DustMote[] = [];
  private bgCache: HTMLCanvasElement | null = null;
  private vignetteCache: HTMLCanvasElement | null = null;
  private cachedW = 0;
  private cachedH = 0;

  constructor() {
    this.initBackdrop();
  }

  private ensureCaches(width: number, height: number): void {
    if (this.cachedW === width && this.cachedH === height && this.bgCache && this.vignetteCache) {
      return;
    }
    this.cachedW = width;
    this.cachedH = height;

    const bg = document.createElement('canvas');
    bg.width = Math.max(1, Math.round(width));
    bg.height = Math.max(1, Math.round(height));
    const bctx = bg.getContext('2d');
    if (bctx) {
      const bgGrad = bctx.createLinearGradient(0, 0, 0, height);
      bgGrad.addColorStop(0, '#0D121A');
      bgGrad.addColorStop(0.35, '#141B27');
      bgGrad.addColorStop(0.78, '#1B2535');
      bgGrad.addColorStop(1, '#121822');
      bctx.fillStyle = bgGrad;
      bctx.fillRect(0, 0, width, height);

      // Subtle architectural mineral grid strata etched into far cavern wall
      bctx.strokeStyle = 'rgba(71, 85, 105, 0.09)';
      bctx.lineWidth = 1;
      for (let y = 84; y < height - 60; y += 76) {
        bctx.beginPath();
        bctx.moveTo(0, y);
        bctx.lineTo(width, y);
        bctx.stroke();
      }
    }
    this.bgCache = bg;

    const vig = document.createElement('canvas');
    vig.width = Math.max(1, Math.round(width));
    vig.height = Math.max(1, Math.round(height));
    const vctx = vig.getContext('2d');
    if (vctx) {
      const r = Math.max(width, height) * 0.72;
      const g = vctx.createRadialGradient(width * 0.5, height * 0.5, r * 0.36, width * 0.5, height * 0.5, r);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, 'rgba(7, 10, 16, 0.58)');
      vctx.fillStyle = g;
      vctx.fillRect(0, 0, width, height);
    }
    this.vignetteCache = vig;
  }

  private initBackdrop(): void {
    // Deterministic seeded spires so layout looks curated on every load
    const seeded = (n: number) => {
      const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
      return s - Math.floor(s);
    };

    for (let i = 0; i < 16; i++) {
      const layer: 0 | 1 = i < 9 ? 0 : 1;
      const r1 = seeded(i * 3 + 1);
      const r2 = seeded(i * 3 + 2);
      const r3 = seeded(i * 3 + 3);
      this.spires.push({
        x: i / (layer === 0 ? 9 : 7) + r1 * 0.06,
        width: layer === 0 ? 0.075 + r2 * 0.065 : 0.055 + r2 * 0.05,
        height: layer === 0 ? 0.3 + r3 * 0.24 : 0.18 + r3 * 0.19,
        layer,
        hasCrystal: r2 > 0.32,
        crystalSide: r1 > 0.5 ? 1 : -1,
        crystalHue: r3 > 0.72 ? 'brass' : 'jade',
        seed: r1,
      });
    }

    for (let i = 0; i < 30; i++) {
      const r1 = seeded(i * 7 + 19);
      const r2 = seeded(i * 7 + 23);
      const r3 = seeded(i * 7 + 29);
      this.dust.push({
        x: r1,
        y: r2,
        size: 1.2 + r3 * 2.2,
        speedX: 0.008 + r3 * 0.015,
        speedY: -0.006 - r1 * 0.01,
        alpha: 0.16 + r2 * 0.35,
        phase: r1 * Math.PI * 2,
        color: r3 > 0.7 ? PALETTE.brassBright : PALETTE.jadeBright,
      });
    }
  }

  public render(ctx: CanvasRenderingContext2D, scene: RenderScene): void {
    const { bounds, time, shakeX, shakeY } = scene;
    const { width, height } = bounds;

    this.ensureCaches(width, height);

    ctx.save();
    // Blit cached background gradient
    if (this.bgCache) {
      ctx.drawImage(this.bgCache, 0, 0, width, height);
    }

    // Subtle cavern skylight shafts
    this.drawLightShafts(ctx, width, height, time);

    // Camera shake offset applied to world elements
    ctx.translate(shakeX, shakeY);

    // Far & mid parallax basalt spires + embedded crystals
    this.drawParallaxSpires(ctx, bounds, time, 0);
    this.drawParallaxSpires(ctx, bounds, time, 1);

    // Ambient drifting dust motes
    this.drawDust(ctx, bounds, time);

    // Cavern ceiling & rock floor + mining rails
    this.drawCeilingAndFloor(ctx, bounds, time, scene.stage);

    // Wall hazard framing columns
    this.drawSideWalls(ctx, bounds);

    // Floor contact shadow under player robot
    this.drawPlayerShadow(ctx, bounds, scene.player);

    // Boss laser warning lane / active beam behind actors for clarity
    if (scene.boss.active) {
      this.drawBossLaser(ctx, bounds, scene.boss, time);
    }

    // Telegraph markers behind active entities for clean readability
    for (let i = 0; i < scene.hazards.length; i++) {
      const h = scene.hazards[i];
      if (h.phase === 'telegraph') {
        this.drawHazardTelegraph(ctx, bounds, h, time);
      }
    }

    // Magnet tether lines from robot to magnetized crystals
    for (let i = 0; i < scene.crystals.length; i++) {
      const c = scene.crystals[i];
      if (c.magnetized) {
        this.drawMagnetTether(ctx, scene.player, c, time);
      }
    }

    // Dash afterimages
    for (let i = 0; i < scene.afterimages.length; i++) {
      const img = scene.afterimages[i];
      if (img.active) {
        this.drawAfterimage(ctx, img);
      }
    }

    // Crystals (collectibles)
    for (let i = 0; i < scene.crystals.length; i++) {
      this.drawCrystal(ctx, scene.crystals[i], time);
    }

    // Auto-attack projectiles
    this.drawProjectiles(ctx, scene.projectiles);

    // Active hazards & enemies
    for (let i = 0; i < scene.hazards.length; i++) {
      const h = scene.hazards[i];
      if (h.phase !== 'telegraph' || h.kind !== 'stalactite') {
        this.drawHazard(ctx, h, time);
      }
    }

    // Boss fortress unit
    if (scene.boss.active) {
      this.drawBoss(ctx, scene.boss, time);
    }

    // Orbiting assistant drone(s) (BIT-01 & BIT-02 Wingman Relic)
    this.drawCompanion(ctx, scene.companion, scene.assistantLevel, time);
    if (scene.wingman) {
      this.drawCompanion(ctx, scene.wingman, Math.max(2, scene.assistantLevel), time);
    }

    // Player articulated miner robot (DRILL-09)
    this.drawPlayer(ctx, scene.player, time, scene.isTitle);

    // Protective Twin Orbit crystal blades (Relic 1/1)
    if (scene.orbitBlades.length > 0) {
      this.drawOrbitBlades(ctx, scene.player, scene.orbitBlades, time);
    }

    // Pooled particles (shards, sparks, shockwaves)
    this.drawParticles(ctx, scene.particles);

    // Floating score/callout texts
    this.drawFloatingTexts(ctx, scene.floatingTexts);

    ctx.restore();

    // Blit cached atmospheric edge vignette framing the cavern
    if (this.vignetteCache) {
      ctx.drawImage(this.vignetteCache, 0, 0, width, height);
    }

    // Floating virtual joystick overlay rendered crisp on screen space (zero React overhead)
    if (!scene.isTitle && scene.joystick.active) {
      this.drawFloatingJoystick(ctx, scene.joystick);
    }
  }

  private drawLightShafts(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    time: number
  ): void {
    ctx.save();
    const sway = Math.sin(time * 0.25) * 18;
    const shafts = [
      { x: width * 0.22 + sway, w: width * 0.14, alpha: 0.045, color: '126, 232, 217' },
      { x: width * 0.62 - sway * 0.7, w: width * 0.18, alpha: 0.05, color: '244, 206, 122' },
      { x: width * 0.85 + sway * 0.5, w: width * 0.1, alpha: 0.035, color: '45, 212, 191' },
    ];

    for (const s of shafts) {
      const g = ctx.createLinearGradient(s.x, 0, s.x - 90, height);
      g.addColorStop(0, `rgba(${s.color}, ${s.alpha})`);
      g.addColorStop(0.55, `rgba(${s.color}, ${s.alpha * 0.45})`);
      g.addColorStop(1, `rgba(${s.color}, 0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(s.x - s.w * 0.4, 0);
      ctx.lineTo(s.x + s.w * 0.5, 0);
      ctx.lineTo(s.x - s.w * 0.15 - 120, height);
      ctx.lineTo(s.x - s.w * 1.15 - 120, height);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  private drawParallaxSpires(
    ctx: CanvasRenderingContext2D,
    bounds: WorldBounds,
    time: number,
    layer: 0 | 1
  ): void {
    const { width, floorY } = bounds;
    const speed = layer === 0 ? 0.008 : 0.017;
    const fill = layer === 0 ? '#182130' : '#1E293B';
    const rim = layer === 0 ? '#243147' : '#2E3D55';

    ctx.save();
    for (let i = 0; i < this.spires.length; i++) {
      const sp = this.spires[i];
      if (sp.layer !== layer) continue;

      const wrap = ((sp.x - time * speed) % 1.2 + 1.2) % 1.2 - 0.1;
      const cx = wrap * width;
      const halfW = sp.width * width * 0.5;
      const h = sp.height * floorY;

      // Basalt column polygon
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(cx - halfW, floorY);
      ctx.lineTo(cx - halfW * 0.72, floorY - h * 0.62);
      ctx.lineTo(cx - halfW * 0.15, floorY - h);
      ctx.lineTo(cx + halfW * 0.28, floorY - h * 0.86);
      ctx.lineTo(cx + halfW * 0.82, floorY - h * 0.42);
      ctx.lineTo(cx + halfW, floorY);
      ctx.closePath();
      ctx.fill();

      // Lit ridge facet
      ctx.fillStyle = rim;
      ctx.beginPath();
      ctx.moveTo(cx - halfW * 0.15, floorY - h);
      ctx.lineTo(cx + halfW * 0.28, floorY - h * 0.86);
      ctx.lineTo(cx + halfW * 0.2, floorY);
      ctx.lineTo(cx - halfW * 0.08, floorY);
      ctx.closePath();
      ctx.fill();

      // Embedded background crystal vein cluster
      if (sp.hasCrystal) {
        const pulse = 0.45 + 0.2 * Math.sin(time * 1.4 + sp.seed * 12);
        const cx2 = cx + sp.crystalSide * halfW * 0.42;
        const cy2 = floorY - h * 0.48;
        const cLen = layer === 0 ? 18 : 26;
        const color =
          sp.crystalHue === 'jade'
            ? `rgba(45, 212, 191, ${pulse * (layer === 0 ? 0.35 : 0.55)})`
            : `rgba(229, 169, 60, ${pulse * (layer === 0 ? 0.3 : 0.48)})`;

        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(cx2, cy2 + 6);
        ctx.lineTo(cx2 + sp.crystalSide * cLen * 0.65, cy2 - cLen * 0.7);
        ctx.lineTo(cx2 + sp.crystalSide * cLen * 0.9, cy2 - cLen * 0.25);
        ctx.lineTo(cx2 + sp.crystalSide * 5, cy2 + 12);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawDust(ctx: CanvasRenderingContext2D, bounds: WorldBounds, time: number): void {
    const { width, ceilingY, floorY } = bounds;
    const spanY = floorY - ceilingY;
    ctx.save();
    for (let i = 0; i < this.dust.length; i++) {
      const m = this.dust[i];
      const x = (((m.x - time * m.speedX) % 1) + 1) % 1 * width;
      const y = ceilingY + ((((m.y + time * m.speedY) % 1) + 1) % 1) * spanY;
      const twinkle = 0.6 + 0.4 * Math.sin(time * 2.1 + m.phase);
      ctx.globalAlpha = m.alpha * twinkle;
      ctx.fillStyle = m.color;
      ctx.beginPath();
      ctx.arc(x, y, m.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawCeilingAndFloor(
    ctx: CanvasRenderingContext2D,
    bounds: WorldBounds,
    time: number,
    sector: number
  ): void {
    const { width, height, ceilingY, floorY } = bounds;

    // Rocky cavern ceiling ridge
    ctx.save();
    const ceilGrad = ctx.createLinearGradient(0, 0, 0, ceilingY + 14);
    ceilGrad.addColorStop(0, '#0B0F17');
    ceilGrad.addColorStop(1, '#1E2839');
    ctx.fillStyle = ceilGrad;
    ctx.beginPath();
    ctx.moveTo(-20, -20);
    ctx.lineTo(width + 20, -20);
    ctx.lineTo(width + 20, ceilingY);
    const toothCount = Math.max(12, Math.floor(width / 72));
    for (let i = toothCount; i >= 0; i--) {
      const tx = (i / toothCount) * (width + 40) - 20;
      const dip = Math.sin(i * 2.7 + sector * 0.4) * 8 + (i % 3 === 0 ? 7 : -2);
      ctx.lineTo(tx, ceilingY + dip);
    }
    ctx.closePath();
    ctx.fill();

    // Subtle brass rim under ceiling girder
    ctx.strokeStyle = 'rgba(71, 85, 105, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, ceilingY - 2);
    ctx.lineTo(width, ceilingY - 2);
    ctx.stroke();

    // Floor bedrock slab
    const floorGrad = ctx.createLinearGradient(0, floorY, 0, height);
    floorGrad.addColorStop(0, '#273244');
    floorGrad.addColorStop(0.28, '#1B2331');
    floorGrad.addColorStop(1, '#0C1018');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(-20, floorY, width + 40, height - floorY + 24);

    // Floor top metallic rail track
    ctx.fillStyle = '#38465E';
    ctx.fillRect(-20, floorY, width + 40, 8);
    ctx.fillStyle = PALETTE.brassDark;
    ctx.fillRect(-20, floorY + 8, width + 40, 3);

    // Scrolling rail sleepers & subtle crystal seam markers
    const sleeperSpacing = 64;
    const scrollOffset = (time * 36) % sleeperSpacing;
    ctx.fillStyle = '#141B27';
    for (let x = -sleeperSpacing - scrollOffset; x < width + sleeperSpacing; x += sleeperSpacing) {
      ctx.fillRect(x, floorY + 12, 18, 8);
      ctx.fillStyle = 'rgba(229, 169, 60, 0.22)';
      ctx.fillRect(x + 2, floorY + 12, 14, 2);
      ctx.fillStyle = '#141B27';
    }

    // Crisp rim highlight line on floor edge
    ctx.strokeStyle = 'rgba(244, 206, 122, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, floorY);
    ctx.lineTo(width, floorY);
    ctx.stroke();

    // Subtle mineral strata chevrons in lower bedrock
    ctx.strokeStyle = 'rgba(71, 85, 105, 0.22)';
    ctx.lineWidth = 2;
    const lowerY = floorY + 32;
    if (height - lowerY > 10) {
      for (let x = -30; x < width + 40; x += 90) {
        ctx.beginPath();
        ctx.moveTo(x, lowerY);
        ctx.lineTo(x + 24, lowerY + 10);
        ctx.lineTo(x + 48, lowerY);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  private drawSideWalls(ctx: CanvasRenderingContext2D, bounds: WorldBounds): void {
    const { width, ceilingY, floorY } = bounds;
    ctx.save();
    // Subtle slim edge rails flush against screen borders (no heavy gap frame!)
    const lw = 5;
    ctx.fillStyle = '#10151F';
    ctx.fillRect(0, ceilingY, lw, floorY - ceilingY);
    ctx.fillRect(width - lw, ceilingY, lw, floorY - ceilingY);

    ctx.strokeStyle = 'rgba(71, 85, 105, 0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(lw, ceilingY);
    ctx.lineTo(lw, floorY);
    ctx.moveTo(width - lw, ceilingY);
    ctx.lineTo(width - lw, floorY);
    ctx.stroke();

    // Small brass anchor ticks at vertical intervals
    const stepY = Math.max(76, Math.round((floorY - ceilingY) / 4));
    ctx.fillStyle = PALETTE.brassDark;
    for (let y = ceilingY + 34; y < floorY - 24; y += stepY) {
      ctx.fillRect(0, y, 5, 10);
      ctx.fillRect(width - 5, y, 5, 10);
    }
    ctx.restore();
  }

  private drawPlayerShadow(
    ctx: CanvasRenderingContext2D,
    bounds: WorldBounds,
    player: Player
  ): void {
    const distFromFloor = clamp(bounds.floorY - player.y, 0, bounds.floorY - bounds.ceilingY);
    const ratio = 1 - distFromFloor / Math.max(1, bounds.floorY - bounds.ceilingY);
    const rx = 20 + ratio * 22;
    const alpha = 0.08 + ratio * 0.34;
    ctx.save();
    ctx.fillStyle = `rgba(8, 11, 18, ${alpha})`;
    ctx.beginPath();
    ctx.ellipse(player.x, bounds.floorY + 3, rx, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawMagnetTether(
    ctx: CanvasRenderingContext2D,
    player: Player,
    crystal: Crystal,
    time: number
  ): void {
    ctx.save();
    const isRelic = crystal.kind === 'relic';
    const isHeart = crystal.kind === 'heart';
    ctx.strokeStyle = isHeart
      ? 'rgba(243, 149, 134, 0.56)'
      : isRelic
        ? 'rgba(244, 206, 122, 0.52)'
        : 'rgba(126, 232, 217, 0.48)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.lineDashOffset = -time * 90;
    ctx.beginPath();
    ctx.moveTo(player.x, player.y);
    ctx.lineTo(crystal.x, crystal.y);
    ctx.stroke();
    ctx.restore();
  }

  private drawAfterimage(ctx: CanvasRenderingContext2D, img: Afterimage): void {
    const alpha = clamp(img.life / img.maxLife, 0, 1) * 0.38;
    ctx.save();
    ctx.translate(img.x, img.y);
    ctx.rotate(img.tilt);
    ctx.scale(img.scaleX, img.scaleY);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = PALETTE.jadeBright;
    this.traceChassisPath(ctx);
    ctx.fill();
    ctx.restore();
  }

  private traceChassisPath(ctx: CanvasRenderingContext2D): void {
    ctx.beginPath();
    ctx.moveTo(-18, -14);
    ctx.lineTo(18, -14);
    ctx.lineTo(24, 2);
    ctx.lineTo(16, 14);
    ctx.lineTo(-16, 14);
    ctx.lineTo(-24, 2);
    ctx.closePath();
  }

  private drawPlayer(
    ctx: CanvasRenderingContext2D,
    player: Player,
    time: number,
    isTitle: boolean
  ): void {
    const blinkHidden =
      player.invulnTimer > 0 &&
      player.dashTimer <= 0 &&
      Math.floor(player.invulnTimer * 18) % 2 === 0;
    if (blinkHidden) return;

    const bobY = isTitle ? Math.sin(time * 2.4) * 7 : Math.sin(player.bobPhase) * 2.2;
    const isDashing = player.dashTimer > 0;
    const isFlashing = player.hurtFlashTimer > 0;

    ctx.save();
    ctx.translate(player.x, player.y + bobY);
    if (isTitle) {
      ctx.scale(1.32, 1.32);
    }

    // Diegetic Dash cooldown ring hugging robot (gaze routing!)
    if (!isTitle && player.dashCooldown > 0) {
      const progress = 1 - clamp(player.dashCooldown / player.dashMaxCooldown, 0, 1);
      ctx.save();
      ctx.strokeStyle = 'rgba(14, 18, 26, 0.55)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 34, Math.PI * 0.72, Math.PI * 0.28, false);
      ctx.stroke();

      ctx.strokeStyle = PALETTE.jade;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      const span = Math.PI * 1.56 * progress;
      ctx.arc(0, 0, 34, Math.PI * 0.72, Math.PI * 0.72 + span, false);
      ctx.stroke();
      ctx.restore();
    }

    // Active Shield energy shell
    if (player.shieldActive) {
      ctx.save();
      const shieldPulse = 1 + Math.sin(time * 5) * 0.045;
      ctx.scale(shieldPulse, shieldPulse);
      ctx.fillStyle = 'rgba(45, 212, 191, 0.14)';
      ctx.strokeStyle = PALETTE.jadeBright;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i + time * 0.65;
        const px = Math.cos(a) * 35;
        const py = Math.sin(a) * 35;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    ctx.rotate(player.tilt);
    ctx.scale(player.scaleX, player.scaleY);

    // Subtle soft ambient glow beneath thruster
    const glowR = isDashing ? 42 : 28;
    const glowGrad = ctx.createRadialGradient(0, 14, 2, 0, 14, glowR);
    glowGrad.addColorStop(
      0,
      isDashing ? 'rgba(126, 232, 217, 0.42)' : 'rgba(229, 169, 60, 0.28)'
    );
    glowGrad.addColorStop(1, 'rgba(229, 169, 60, 0)');
    ctx.fillStyle = glowGrad;
    ctx.beginPath();
    ctx.arc(0, 14, glowR, 0, Math.PI * 2);
    ctx.fill();

    // Twin side thrusters + animated flame plumes
    const flameLen = (isDashing ? 26 : 11 + player.thrustIntensity * 12) * (0.88 + Math.random() * 0.22);
    const thrusterXs = [-14, 14];
    for (const tx of thrusterXs) {
      // Nozzle housing
      ctx.fillStyle = '#2A3548';
      ctx.strokeStyle = '#0E121A';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(tx - 4.5, 11);
      ctx.lineTo(tx + 4.5, 11);
      ctx.lineTo(tx + 6, 18);
      ctx.lineTo(tx - 6, 18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Outer flame
      ctx.fillStyle = isDashing ? PALETTE.jade : PALETTE.coral;
      ctx.beginPath();
      ctx.moveTo(tx - 4.5, 18);
      ctx.lineTo(tx + 4.5, 18);
      ctx.lineTo(tx, 18 + flameLen);
      ctx.closePath();
      ctx.fill();

      // Inner bright core
      ctx.fillStyle = isDashing ? PALETTE.alabaster : PALETTE.brassBright;
      ctx.beginPath();
      ctx.moveTo(tx - 2.2, 18);
      ctx.lineTo(tx + 2.2, 18);
      ctx.lineTo(tx, 18 + flameLen * 0.56);
      ctx.closePath();
      ctx.fill();
    }

    // Bottom central spinning mining drill bit
    ctx.fillStyle = isFlashing ? PALETTE.alabaster : '#64748B';
    ctx.strokeStyle = '#0E121A';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6, 13);
    ctx.lineTo(6, 13);
    ctx.lineTo(0, 26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Drill spiral grooves
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1.2;
    const grooveOffset = (time * 14) % 4;
    ctx.beginPath();
    ctx.moveTo(-4, 15 + grooveOffset * 0.6);
    ctx.lineTo(4, 17 + grooveOffset * 0.6);
    ctx.stroke();

    // Articulated side caliper arms / antennae
    ctx.strokeStyle = '#0E121A';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-21, 0);
    ctx.lineTo(-28, 7);
    ctx.moveTo(21, 0);
    ctx.lineTo(28, 7);
    ctx.stroke();

    ctx.strokeStyle = isFlashing ? PALETTE.alabaster : PALETTE.brassBright;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-21, 0);
    ctx.lineTo(-28, 7);
    ctx.moveTo(21, 0);
    ctx.lineTo(28, 7);
    ctx.stroke();

    // Main armored brass chassis
    if (isFlashing) {
      ctx.fillStyle = PALETTE.alabaster;
    } else {
      const bodyGrad = ctx.createLinearGradient(-22, -16, 22, 16);
      bodyGrad.addColorStop(0, PALETTE.brassBright);
      bodyGrad.addColorStop(0.42, PALETTE.brass);
      bodyGrad.addColorStop(1, PALETTE.brassDark);
      ctx.fillStyle = bodyGrad;
    }
    ctx.strokeStyle = '#0E121A';
    ctx.lineWidth = 2.8;
    this.traceChassisPath(ctx);
    ctx.fill();
    ctx.stroke();

    // Shoulder armor accent plates
    if (!isFlashing) {
      ctx.fillStyle = '#2B3648';
      ctx.fillRect(-19, -9, 6, 12);
      ctx.fillRect(13, -9, 6, 12);

      // Corner rivets
      ctx.fillStyle = '#141923';
      ctx.beginPath();
      ctx.arc(-13, -10, 1.4, 0, Math.PI * 2);
      ctx.arc(13, -10, 1.4, 0, Math.PI * 2);
      ctx.arc(-12, 10, 1.4, 0, Math.PI * 2);
      ctx.arc(12, 10, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Top antenna beacon
    ctx.strokeStyle = '#0E121A';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(0, -23);
    ctx.stroke();
    ctx.fillStyle = isDashing ? PALETTE.jadeBright : PALETTE.jade;
    ctx.beginPath();
    ctx.arc(0, -24, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0E121A';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Curved glass dome visor
    const visorGrad = ctx.createLinearGradient(-12, -10, 12, 8);
    visorGrad.addColorStop(0, '#0B1018');
    visorGrad.addColorStop(1, '#1E293B');
    ctx.fillStyle = visorGrad;
    ctx.strokeStyle = '#0E121A';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-11, -8, 22, 15, 6);
    ctx.fill();
    ctx.stroke();

    // Animated optical eye tracking movement / target crystal
    const eyeOffX = Math.cos(player.eyeAngle) * 3.8;
    const eyeOffY = Math.sin(player.eyeAngle) * 2.2;
    ctx.fillStyle = isFlashing ? PALETTE.coral : isDashing ? PALETTE.alabaster : PALETTE.jadeBright;
    ctx.beginPath();
    ctx.ellipse(eyeOffX, -0.5 + eyeOffY, 4.5, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Specular highlight dot on visor
    ctx.fillStyle = 'rgba(242, 239, 233, 0.55)';
    ctx.beginPath();
    ctx.ellipse(-6, -5, 3.2, 1.3, -0.35, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawCrystal(ctx: CanvasRenderingContext2D, c: Crystal, time: number): void {
    const bob = Math.sin(time * 3.4 + c.bobOffset) * 5;
    const isHeart = c.kind === 'heart';
    const urgentBlink = isHeart && c.life < 1.8;
    const fadeOut = isHeart
      ? c.life < 0.7
        ? clamp(c.life / 0.7, 0.35, 1)
        : 1
      : c.life < 1.5
        ? clamp(c.life / 1.5, 0.25, 1)
        : 1;
    const blink =
      urgentBlink
        ? Math.floor(time * 14) % 2 === 0
          ? 0.58
          : 1
        : c.life < 1.5 && Math.floor(time * 12) % 2 === 0
          ? 0.55
          : 1;

    ctx.save();
    ctx.translate(c.x, c.y + bob);
    ctx.globalAlpha = fadeOut * blink;

    // Soft glow halo matching crystal archetype
    const haloRadius = isHeart ? 35 : c.kind === 'relic' ? 36 : c.kind === 'shield' ? 34 : 28;
    const haloColor = isHeart
      ? 'rgba(224, 90, 71, 0.42)'
      : c.kind === 'relic'
        ? 'rgba(244, 206, 122, 0.34)'
        : c.kind === 'shield'
          ? 'rgba(126, 232, 217, 0.38)'
          : 'rgba(45, 212, 191, 0.28)';
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, haloRadius);
    g.addColorStop(0, haloColor);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, haloRadius, 0, Math.PI * 2);
    ctx.fill();

    // Nameless Heart Orb: crisp pulsing heart + draining 5-second circular timer ring (NO text label!)
    if (isHeart) {
      const ratio = clamp(c.life / Math.max(0.01, c.maxLife), 0, 1);
      const beat = 1 + Math.sin(time * (urgentBlink ? 16 : 6.5)) * (urgentBlink ? 0.12 : 0.07);

      // Background track ring
      ctx.strokeStyle = 'rgba(14, 18, 26, 0.72)';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.stroke();

      // Draining 5s countdown ring
      ctx.strokeStyle = urgentBlink ? PALETTE.brassBright : PALETTE.coralBright;
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, 22, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * ratio, false);
      ctx.stroke();

      // Dark crystal orb backing
      ctx.fillStyle = 'rgba(28, 19, 25, 0.88)';
      ctx.strokeStyle = '#0E121A';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 15.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Procedural faceted heart icon inside orb
      ctx.save();
      ctx.scale(beat, beat);
      ctx.translate(0, 1.2);
      const hGrad = ctx.createLinearGradient(0, -10, 0, 10);
      hGrad.addColorStop(0, PALETTE.coralBright);
      hGrad.addColorStop(0.55, PALETTE.coral);
      hGrad.addColorStop(1, PALETTE.coralDeep);
      ctx.fillStyle = hGrad;
      ctx.strokeStyle = '#0E121A';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, 8.8);
      ctx.bezierCurveTo(-11.5, 1.2, -11.5, -8.8, -5.2, -8.8);
      ctx.bezierCurveTo(-2.1, -8.8, -0.5, -6.5, 0, -4.6);
      ctx.bezierCurveTo(0.5, -6.5, 2.1, -8.8, 5.2, -8.8);
      ctx.bezierCurveTo(11.5, -8.8, 11.5, 1.2, 0, 8.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Specular glint
      ctx.fillStyle = 'rgba(242, 239, 233, 0.78)';
      ctx.beginPath();
      ctx.ellipse(-4.1, -4.2, 2.2, 1.3, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.restore();
      return;
    }

    ctx.rotate(c.rotation);

    if (c.kind === 'jade') {
      // Faceted hexagonal crystal shard
      ctx.fillStyle = PALETTE.jade;
      ctx.strokeStyle = '#0E121A';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(0, -17);
      ctx.lineTo(11, -5);
      ctx.lineTo(9, 12);
      ctx.lineTo(0, 17);
      ctx.lineTo(-9, 12);
      ctx.lineTo(-11, -5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner dark facet
      ctx.fillStyle = PALETTE.jadeDeep;
      ctx.beginPath();
      ctx.moveTo(0, -17);
      ctx.lineTo(11, -5);
      ctx.lineTo(9, 12);
      ctx.lineTo(0, 17);
      ctx.lineTo(2, 0);
      ctx.closePath();
      ctx.fill();

      // Bright specular face
      ctx.fillStyle = PALETTE.jadeBright;
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(-8, -4);
      ctx.lineTo(-2, 4);
      ctx.lineTo(2, -5);
      ctx.closePath();
      ctx.fill();
    } else if (c.kind === 'relic') {
      // Rotating brass relic diamond + inner starburst
      ctx.save();
      ctx.rotate(-c.rotation * 2);
      ctx.strokeStyle = 'rgba(244, 206, 122, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(-14, -14, 28, 28);
      ctx.restore();

      ctx.fillStyle = PALETTE.brass;
      ctx.strokeStyle = '#0E121A';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(0, -21);
      ctx.lineTo(15, 0);
      ctx.lineTo(0, 21);
      ctx.lineTo(-15, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = PALETTE.brassBright;
      ctx.beginPath();
      ctx.moveTo(0, -17);
      ctx.lineTo(-11, 0);
      ctx.lineTo(0, 4);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = PALETTE.alabaster;
      ctx.beginPath();
      ctx.arc(0, -2, 3.4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Shield energy prism
      ctx.strokeStyle = PALETTE.jadeBright;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 19, time * 2, time * 2 + Math.PI * 1.4);
      ctx.stroke();

      ctx.fillStyle = '#14333A';
      ctx.strokeStyle = '#0E121A';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(0, -15);
      ctx.lineTo(13, -8);
      ctx.lineTo(10, 8);
      ctx.lineTo(0, 16);
      ctx.lineTo(-10, 8);
      ctx.lineTo(-13, -8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = PALETTE.jadeBright;
      ctx.beginPath();
      ctx.moveTo(0, -9);
      ctx.lineTo(7, -4);
      ctx.lineTo(5, 5);
      ctx.lineTo(0, 10);
      ctx.lineTo(-5, 5);
      ctx.lineTo(-7, -4);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  private drawHazardTelegraph(
    ctx: CanvasRenderingContext2D,
    bounds: WorldBounds,
    h: Hazard,
    time: number
  ): void {
    const progress = clamp(1 - h.timer / Math.max(0.01, h.telegraphDuration), 0, 1);
    const pulse = 0.6 + 0.4 * Math.sin(time * 24);

    ctx.save();
    if (h.kind === 'stalactite') {
      // Vertical warning lane
      const laneW = h.radius * 1.4;
      const laneGrad = ctx.createLinearGradient(h.x, bounds.ceilingY, h.x, bounds.floorY);
      laneGrad.addColorStop(0, `rgba(224, 90, 71, ${0.14 + progress * 0.16})`);
      laneGrad.addColorStop(1, `rgba(224, 90, 71, ${0.04 + progress * 0.1})`);
      ctx.fillStyle = laneGrad;
      ctx.fillRect(h.x - laneW * 0.5, bounds.ceilingY, laneW, bounds.floorY - bounds.ceilingY);

      // Dashed guide line
      ctx.strokeStyle = `rgba(243, 149, 134, ${0.45 + pulse * 0.4})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.moveTo(h.x, bounds.ceilingY + 12);
      ctx.lineTo(h.x, bounds.floorY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Emerging stalactite tip shaking gently at ceiling
      const jitter = Math.sin(time * 48) * (1 + progress * 3);
      ctx.save();
      ctx.translate(h.x + jitter, bounds.ceilingY + 8 + progress * 14);
      ctx.fillStyle = PALETTE.coralDeep;
      ctx.strokeStyle = '#0E121A';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-h.radius * 0.85, -18);
      ctx.lineTo(h.radius * 0.85, -18);
      ctx.lineTo(0, h.radius * 1.25);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = PALETTE.coralBright;
      ctx.beginPath();
      ctx.moveTo(-h.radius * 0.28, -14);
      ctx.lineTo(h.radius * 0.12, -14);
      ctx.lineTo(0, h.radius * 0.8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Floor impact chevron indicator
      ctx.fillStyle = `rgba(224, 90, 71, ${0.5 + progress * 0.5})`;
      ctx.beginPath();
      ctx.moveTo(h.x, bounds.floorY - 12 - pulse * 4);
      ctx.lineTo(h.x - 10, bounds.floorY - 2);
      ctx.lineTo(h.x + 10, bounds.floorY - 2);
      ctx.closePath();
      ctx.fill();
    } else if (h.kind === 'drone') {
      // Horizontal laser lock sightline across arena
      ctx.strokeStyle = `rgba(224, 90, 71, ${0.35 + pulse * 0.45})`;
      ctx.lineWidth = 2 + progress * 2;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.moveTo(h.x, h.y);
      ctx.lineTo(h.direction === 1 ? bounds.width : 0, h.y);
      ctx.stroke();
      ctx.setLineDash([]);

      // Draw drone itself charging up
      this.drawHazard(ctx, h, time);
    } else if (
      h.kind === 'magma' ||
      h.kind === 'volt_mine' ||
      h.kind === 'prism_turret' ||
      h.kind === 'laser_pylon' ||
      h.kind === 'obsidian_golem' ||
      h.kind === 'void_wraith' ||
      h.kind === 'plasma_reaper' ||
      h.kind === 'burst_hydra' ||
      h.kind === 'gravity_orb' ||
      h.kind === 'chrono_sniper' ||
      h.kind === 'storm_monolith' ||
      h.kind === 'dread_sentinel'
    ) {
      // Pulsing entry spawn ring scaled by enemy tier
      ctx.strokeStyle =
        h.enemyTier && h.enemyTier >= 6
          ? `rgba(244, 206, 122, ${0.65 + pulse * 0.35})`
          : h.enemyTier && h.enemyTier >= 5
            ? `rgba(224, 90, 71, ${0.62 + pulse * 0.38})`
            : h.enemyTier && h.enemyTier >= 4
              ? `rgba(126, 232, 217, ${0.55 + pulse * 0.4})`
              : h.enemyTier === 3
                ? `rgba(244, 206, 122, ${0.55 + pulse * 0.4})`
                : `rgba(243, 149, 134, ${0.55 + pulse * 0.4})`;
      ctx.lineWidth = h.enemyTier && h.enemyTier >= 5 ? 3.8 : 3;
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.radius * (1.58 - progress * 0.48), 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 0.45 + progress * 0.55;
      this.drawHazard(ctx, h, time);
    } else if (h.kind === 'twin_comet') {
      // Diagonal entry warning streak
      ctx.strokeStyle = `rgba(244, 206, 122, ${0.42 + pulse * 0.4})`;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.moveTo(h.x, h.y);
      ctx.lineTo(h.x + h.vx * 0.85, h.y + h.vy * 0.85);
      ctx.stroke();
      ctx.setLineDash([]);
      this.drawHazard(ctx, h, time);
    } else if (h.kind === 'saw_spinner' || h.kind === 'crystal_wasp' || h.kind === 'crawler_beetle') {
      // Short horizontal direction lock sightline
      ctx.strokeStyle = `rgba(244, 206, 122, ${0.32 + pulse * 0.4})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([9, 8]);
      ctx.beginPath();
      ctx.moveTo(h.x, h.y);
      ctx.lineTo(h.direction === 1 ? h.x + 220 : h.x - 220, h.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 0.5 + progress * 0.5;
      this.drawHazard(ctx, h, time);
    }
    ctx.restore();
  }

  private drawHazard(ctx: CanvasRenderingContext2D, h: Hazard, time: number): void {
    const isKo = h.phase === 'ko';
    const isFlash = h.flashTimer > 0;
    const koScale = isKo ? clamp(h.koTimer / 0.25, 0.05, 1) : 1;

    ctx.save();
    ctx.translate(h.x, h.y);
    if (isKo) {
      ctx.globalAlpha = koScale;
      ctx.scale(1 + (1 - koScale) * 0.25, koScale);
      ctx.rotate((1 - koScale) * 0.8 * h.direction);
    }

    if (h.kind === 'stalactite') {
      const r = h.radius;
      const trailGrad = ctx.createLinearGradient(0, -r * 3.4, 0, 0);
      trailGrad.addColorStop(0, 'rgba(224, 90, 71, 0)');
      trailGrad.addColorStop(1, 'rgba(224, 90, 71, 0.34)');
      ctx.fillStyle = trailGrad;
      ctx.beginPath();
      ctx.moveTo(-r * 0.75, -r * 0.8);
      ctx.lineTo(r * 0.75, -r * 0.8);
      ctx.lineTo(0, -r * 3.4);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = isFlash ? PALETTE.alabaster : '#2A303E';
      ctx.strokeStyle = '#0E121A';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-r * 0.88, -r * 0.9);
      ctx.lineTo(0, -r * 1.25);
      ctx.lineTo(r * 0.88, -r * 0.9);
      ctx.lineTo(r * 0.52, r * 0.35);
      ctx.lineTo(0, r * 1.48);
      ctx.lineTo(-r * 0.56, r * 0.25);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (!isFlash) {
        ctx.fillStyle = PALETTE.coral;
        ctx.beginPath();
        ctx.moveTo(-r * 0.36, -r * 0.75);
        ctx.lineTo(r * 0.14, -r * 0.95);
        ctx.lineTo(r * 0.18, r * 0.45);
        ctx.lineTo(0, r * 1.22);
        ctx.lineTo(-r * 0.24, r * 0.18);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = PALETTE.coralBright;
        ctx.beginPath();
        ctx.moveTo(-r * 0.12, -r * 0.5);
        ctx.lineTo(r * 0.08, -r * 0.5);
        ctx.lineTo(0, r * 0.9);
        ctx.closePath();
        ctx.fill();
      }
    } else if (h.kind === 'magma') {
      ctx.rotate(h.rotation);
      const r = h.radius;

      const aura = ctx.createRadialGradient(0, 0, r * 0.4, 0, 0, r * 1.5);
      aura.addColorStop(0, 'rgba(224, 90, 71, 0.38)');
      aura.addColorStop(1, 'rgba(224, 90, 71, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isFlash ? PALETTE.alabaster : '#332429';
      ctx.strokeStyle = '#0E121A';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI / 4) * i;
        const rad = i % 2 === 0 ? r * 1.06 : r * 0.88;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (!isFlash) {
        ctx.strokeStyle = PALETTE.coral;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-r * 0.55, -r * 0.25);
        ctx.lineTo(0, 0);
        ctx.lineTo(r * 0.5, -r * 0.35);
        ctx.moveTo(0, 0);
        ctx.lineTo(r * 0.2, r * 0.55);
        ctx.stroke();

        ctx.fillStyle = PALETTE.brassBright;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (h.kind === 'drone') {
      ctx.scale(h.direction, 1);
      const r = h.radius;

      if (h.phase === 'active') {
        ctx.fillStyle = PALETTE.coral;
        ctx.beginPath();
        ctx.moveTo(-r * 0.8, -6);
        ctx.lineTo(-r * 0.8, 6);
        ctx.lineTo(-r * 2.1 - Math.random() * 8, 0);
        ctx.closePath();
        ctx.fill();
      }

      ctx.fillStyle = isFlash ? PALETTE.alabaster : '#475569';
      ctx.strokeStyle = '#0E121A';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-r * 0.65, -r * 0.92);
      ctx.lineTo(r * 0.35, -r * 0.62);
      ctx.lineTo(-r * 0.45, -r * 0.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-r * 0.65, r * 0.92);
      ctx.lineTo(r * 0.35, r * 0.62);
      ctx.lineTo(-r * 0.45, r * 0.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isFlash ? PALETTE.alabaster : '#263142';
      ctx.strokeStyle = '#0E121A';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(r * 1.15, 0);
      ctx.lineTo(0, -r * 0.72);
      ctx.lineTo(-r * 0.92, -r * 0.38);
      ctx.lineTo(-r * 0.72, 0);
      ctx.lineTo(-r * 0.92, r * 0.38);
      ctx.lineTo(0, r * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (!isFlash) {
        ctx.fillStyle = PALETTE.coral;
        ctx.beginPath();
        ctx.moveTo(r * 0.48, 0);
        ctx.lineTo(-r * 0.12, -r * 0.36);
        ctx.lineTo(-r * 0.28, 0);
        ctx.lineTo(-r * 0.12, r * 0.36);
        ctx.closePath();
        ctx.fill();

        const blink = 0.75 + 0.25 * Math.sin(time * 18);
        ctx.fillStyle = PALETTE.coralBright;
        ctx.globalAlpha = blink;
        ctx.beginPath();
        ctx.arc(r * 0.45, 0, 5.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (h.kind === 'saw_spinner') {
      // Tier 2: Armored toothed mining saw wheel
      ctx.rotate(h.rotation);
      const r = h.radius;
      const teeth = 8;
      ctx.fillStyle = isFlash ? PALETTE.alabaster : '#334155';
      ctx.strokeStyle = '#0E121A';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let i = 0; i < teeth * 2; i++) {
        const a = (Math.PI / teeth) * i;
        const rad = i % 2 === 0 ? r * 1.18 : r * 0.72;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (!isFlash) {
        ctx.fillStyle = PALETTE.brass;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.54, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = PALETTE.coralBright;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (h.kind === 'crystal_wasp') {
      // Tier 2: Nimble winged zig-zag striker
      ctx.scale(h.direction, 1);
      const r = h.radius;
      const wingFlap = Math.sin(time * 28) * 0.28;
      ctx.save();
      ctx.rotate(wingFlap);
      ctx.fillStyle = isFlash ? PALETTE.alabaster : 'rgba(126, 232, 217, 0.78)';
      ctx.strokeStyle = '#0E121A';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(-2, -r * 0.65, r * 0.62, r * 0.34, -0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = isFlash ? PALETTE.alabaster : PALETTE.brass;
      ctx.strokeStyle = '#0E121A';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(r * 1.15, 0);
      ctx.lineTo(0, -r * 0.55);
      ctx.lineTo(-r * 1.15, 0.1 * r);
      ctx.lineTo(-r * 0.1, r * 0.55);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (!isFlash) {
        ctx.fillStyle = PALETTE.coral;
        ctx.beginPath();
        ctx.arc(r * 0.42, -2, 3.8, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (h.kind === 'volt_mine') {
      // Tier 2: Hexagonal proximity mine pulsing brass-coral
      ctx.rotate(h.rotation);
      const r = h.radius;
      const pulse = 0.8 + 0.2 * Math.sin(time * 14);
      ctx.strokeStyle = PALETTE.brassBright;
      ctx.lineWidth = 2.2;
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.65, Math.sin(a) * r * 0.65);
        ctx.lineTo(Math.cos(a) * r * 1.16, Math.sin(a) * r * 1.16);
        ctx.stroke();
      }
      ctx.fillStyle = isFlash ? PALETTE.alabaster : '#252E3D';
      ctx.strokeStyle = '#0E121A';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i + Math.PI / 6;
        const px = Math.cos(a) * r * 0.84;
        const py = Math.sin(a) * r * 0.84;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (!isFlash) {
        ctx.fillStyle = pulse > 0.9 ? PALETTE.coralBright : PALETTE.brassBright;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.36 * pulse, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (h.kind === 'prism_turret') {
      // Tier 3: Floating brass-edged obelisk turret
      const r = h.radius;
      ctx.save();
      ctx.rotate(h.rotation);
      ctx.strokeStyle = 'rgba(244, 206, 122, 0.52)';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(-r * 0.92, -r * 0.92, r * 1.84, r * 1.84);
      ctx.restore();

      ctx.fillStyle = isFlash ? PALETTE.alabaster : '#1E2A3B';
      ctx.strokeStyle = PALETTE.brassBright;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.12);
      ctx.lineTo(r * 0.88, 0);
      ctx.lineTo(0, r * 1.12);
      ctx.lineTo(-r * 0.88, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (!isFlash) {
        ctx.fillStyle = PALETTE.coral;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.38, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = PALETTE.alabaster;
        ctx.beginPath();
        ctx.arc(-2, -2, r * 0.14, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (h.kind === 'crawler_beetle') {
      // Tier 3: Heavy armored ramming beetle
      ctx.scale(h.direction, 1);
      const r = h.radius;
      ctx.fillStyle = isFlash ? PALETTE.alabaster : '#2E3A4E';
      ctx.strokeStyle = '#0E121A';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.08, r * 0.78, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (!isFlash) {
        // Armored brass horn plates
        ctx.fillStyle = PALETTE.brass;
        ctx.beginPath();
        ctx.moveTo(r * 0.72, -r * 0.45);
        ctx.lineTo(r * 1.32, -r * 0.18);
        ctx.lineTo(r * 0.85, 0);
        ctx.lineTo(r * 1.32, r * 0.18);
        ctx.lineTo(r * 0.72, r * 0.45);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = PALETTE.coralBright;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-r * 0.65, -r * 0.28);
        ctx.lineTo(r * 0.45, -r * 0.28);
        ctx.moveTo(-r * 0.65, r * 0.28);
        ctx.lineTo(r * 0.45, r * 0.28);
        ctx.stroke();
      }
    } else if (h.kind === 'twin_comet') {
      // Tier 3: Diagonal blazing comet spear
      ctx.rotate(h.rotation);
      const r = h.radius;
      const tail = ctx.createLinearGradient(-r * 2.8, 0, 0, 0);
      tail.addColorStop(0, 'rgba(224, 90, 71, 0)');
      tail.addColorStop(1, 'rgba(244, 206, 122, 0.52)');
      ctx.fillStyle = tail;
      ctx.beginPath();
      ctx.moveTo(-r * 2.8, 0);
      ctx.lineTo(0, -r * 0.65);
      ctx.lineTo(0, r * 0.65);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = isFlash ? PALETTE.alabaster : PALETTE.brassBright;
      ctx.strokeStyle = '#0E121A';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(r * 1.25, 0);
      ctx.lineTo(-r * 0.45, -r * 0.62);
      ctx.lineTo(-r * 0.15, 0);
      ctx.lineTo(-r * 0.45, r * 0.62);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (h.kind === 'void_wraith') {
      // Tier 4: Ethereal homing phantom with jade core
      const r = h.radius;
      const aura = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.7);
      aura.addColorStop(0, 'rgba(45, 212, 191, 0.34)');
      aura.addColorStop(1, 'rgba(45, 212, 191, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.7, 0, Math.PI * 2);
      ctx.fill();

      ctx.scale(h.direction, 1);
      ctx.fillStyle = isFlash ? PALETTE.alabaster : '#141B29';
      ctx.strokeStyle = PALETTE.jadeBright;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(r * 1.15, 0);
      ctx.lineTo(r * 0.1, -r * 0.96);
      ctx.lineTo(-r * 1.05, -r * 0.52);
      ctx.lineTo(-r * 0.55, 0);
      ctx.lineTo(-r * 1.05, r * 0.52);
      ctx.lineTo(r * 0.1, r * 0.96);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (!isFlash) {
        ctx.fillStyle = PALETTE.jadeBright;
        ctx.beginPath();
        ctx.ellipse(r * 0.25, 0, 5.2, 3.2, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (h.kind === 'laser_pylon') {
      // Tier 4: Rotating cross-volley sniper pylon
      ctx.rotate(h.rotation);
      const r = h.radius;
      ctx.fillStyle = isFlash ? PALETTE.alabaster : '#2A3447';
      ctx.strokeStyle = PALETTE.brassBright;
      ctx.lineWidth = 2.2;
      ctx.fillRect(-r * 1.12, -5.5, r * 2.24, 11);
      ctx.strokeRect(-r * 1.12, -5.5, r * 2.24, 11);
      ctx.fillRect(-5.5, -r * 1.12, 11, r * 2.24);
      ctx.strokeRect(-5.5, -r * 1.12, 11, r * 2.24);

      if (!isFlash) {
        ctx.fillStyle = PALETTE.coral;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.44, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = PALETTE.alabaster;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.18, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (h.kind === 'obsidian_golem') {
      // Tier 4: Massive armored basalt juggernaut (splits on KO!)
      ctx.rotate(h.rotation);
      const r = h.radius;
      const glow = ctx.createRadialGradient(0, 0, r * 0.35, 0, 0, r * 1.55);
      glow.addColorStop(0, 'rgba(224, 90, 71, 0.34)');
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.55, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isFlash ? PALETTE.alabaster : '#1E2430';
      ctx.strokeStyle = '#0E121A';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI / 4) * i + Math.PI / 8;
        const rad = r * (i % 2 === 0 ? 1.08 : 0.88);
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (!isFlash) {
        ctx.strokeStyle = PALETTE.brass;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.66, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = PALETTE.coralBright;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (h.kind === 'plasma_reaper') {
      const r = h.radius;
      ctx.rotate(h.rotation * 0.35);
      // Twin swept coral scythe blades
      ctx.fillStyle = isFlash ? PALETTE.alabaster : PALETTE.coral;
      ctx.strokeStyle = '#0E121A';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.15);
      ctx.lineTo(r * 0.85, -r * 0.15);
      ctx.lineTo(0, r * 0.3);
      ctx.lineTo(-r * 0.85, -r * 0.15);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.95, r * 0.25);
      ctx.lineTo(0, r * 1.15);
      ctx.lineTo(r * 0.95, r * 0.25);
      ctx.lineTo(0, r * 0.55);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Glowing predator eye
      ctx.fillStyle = PALETTE.brassBright;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2);
      ctx.fill();
    } else if (h.kind === 'burst_hydra') {
      const r = h.radius;
      // Heavy hexagonal armored triple-emitter
      ctx.fillStyle = isFlash ? PALETTE.alabaster : '#2A3346';
      ctx.strokeStyle = '#0E121A';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i + h.rotation * 0.25;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Three orbiting coral emitters
      for (let i = 0; i < 3; i++) {
        const a = h.rotation + (Math.PI * 2 * i) / 3;
        ctx.fillStyle = PALETTE.coralBright;
        ctx.strokeStyle = '#0E121A';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = PALETTE.brassBright;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
    } else if (h.kind === 'gravity_orb') {
      const r = h.radius;
      ctx.fillStyle = isFlash ? PALETTE.alabaster : '#141923';
      ctx.strokeStyle = PALETTE.jadeBright;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.rotate(h.rotation);
      ctx.strokeStyle = PALETTE.brass;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.18, r * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = PALETTE.jade;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2);
      ctx.fill();
    } else if (h.kind === 'chrono_sniper') {
      const r = h.radius;
      ctx.fillStyle = isFlash ? PALETTE.alabaster : '#263142';
      ctx.strokeStyle = '#0E121A';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(-r * 1.15, 0);
      ctx.lineTo(0, -r * 0.92);
      ctx.lineTo(r * 1.05, 0);
      ctx.lineTo(0, r * 0.92);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = PALETTE.brassBright;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = PALETTE.coralBright;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2);
      ctx.fill();
    } else if (h.kind === 'storm_monolith') {
      const r = h.radius;
      ctx.fillStyle = isFlash ? PALETTE.alabaster : '#1B2331';
      ctx.strokeStyle = PALETTE.jadeBright;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.2);
      ctx.lineTo(r * 0.72, -r * 0.35);
      ctx.lineTo(r * 0.58, r * 0.95);
      ctx.lineTo(-r * 0.58, r * 0.95);
      ctx.lineTo(-r * 0.72, -r * 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Orbiting crackling storm ring
      ctx.rotate(h.rotation);
      ctx.strokeStyle = PALETTE.brassBright;
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.08, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = PALETTE.jadeBright;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2);
      ctx.fill();
    } else if (h.kind === 'dread_sentinel') {
      const r = h.radius;
      // Colossal Tier 6 mini-boss juggernaut
      ctx.rotate(h.rotation * 0.2);
      ctx.fillStyle = isFlash ? PALETTE.alabaster : '#1B2331';
      ctx.strokeStyle = PALETTE.brassBright;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI / 4) * i;
        const rad = r * (i % 2 === 0 ? 1.06 : 0.86);
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = PALETTE.coral;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = PALETTE.coralBright;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.alabaster;
      ctx.beginPath();
      ctx.arc(-4, -3, r * 0.1, 0, Math.PI * 2);
      ctx.fill();
    } else if (h.kind === 'boss_orb') {
      const r = h.radius;
      ctx.fillStyle = isFlash ? PALETTE.alabaster : PALETTE.coral;
      ctx.strokeStyle = '#0E121A';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = PALETTE.brassBright;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.48, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle brass armor rim indicating elevated DEF plating (DEF >= 25%)
    if (!isKo && (h.def ?? 0) >= 0.25 && h.kind !== 'boss_orb') {
      ctx.save();
      ctx.strokeStyle = 'rgba(244, 206, 122, 0.42)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, h.radius + 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Subtle frosted jade ring when slowed by Frost Pulse relic
    if (!isKo && (h.slowTimer ?? 0) > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(126, 232, 217, 0.72)';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, h.radius + 5.5, time * 1.6, time * 1.6 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Subtle diegetic HP bar only when enemy is damaged & still alive
    if (!isKo && h.hp < h.maxHp && h.maxHp > 0) {
      const barW = Math.max(28, h.radius * 1.6);
      const barY = -h.radius - 13;
      const ratio = clamp(h.hp / h.maxHp, 0, 1);
      ctx.fillStyle = '#0E121A';
      ctx.fillRect(-barW * 0.5 - 1, barY - 1, barW + 2, 6);
      ctx.fillStyle = '#334155';
      ctx.fillRect(-barW * 0.5, barY, barW, 4);
      ctx.fillStyle = PALETTE.coralBright;
      ctx.fillRect(-barW * 0.5, barY, barW * ratio, 4);
    }

    ctx.restore();
  }

  private drawProjectiles(ctx: CanvasRenderingContext2D, projectiles: Projectile[]): void {
    ctx.save();
    for (let i = 0; i < projectiles.length; i++) {
      const pr = projectiles[i];
      if (!pr.active) continue;
      ctx.save();
      ctx.translate(pr.x, pr.y);
      ctx.rotate(pr.angle);

      const len = pr.fromCompanion ? 12 : pr.isCrit ? 22 : 17;
      const w = pr.fromCompanion ? 3.5 : pr.isCrit ? 6 : 4.6;
      const outer = pr.isCrit
        ? PALETTE.brassBright
        : pr.fromCompanion
          ? PALETTE.jade
          : PALETTE.jadeBright;

      // Soft energy streak tail
      ctx.fillStyle = outer;
      ctx.globalAlpha = 0.32;
      ctx.beginPath();
      ctx.ellipse(-len * 0.45, 0, len * 0.9, w * 0.85, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = 1;
      ctx.fillStyle = outer;
      ctx.strokeStyle = '#0E121A';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-len * 0.5, -w * 0.5, len, w, w * 0.5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = PALETTE.alabaster;
      ctx.beginPath();
      ctx.roundRect(-len * 0.2, -w * 0.24, len * 0.55, w * 0.48, w * 0.25);
      ctx.fill();

      ctx.restore();
    }
    ctx.restore();
  }

  private drawCompanion(
    ctx: CanvasRenderingContext2D,
    comp: Companion,
    level: number,
    time: number
  ): void {
    ctx.save();
    ctx.translate(comp.x, comp.y);

    // Subtle orbit aura matching level
    ctx.strokeStyle =
      level >= 3 ? 'rgba(244, 206, 122, 0.42)' : 'rgba(126, 232, 217, 0.34)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 17 + Math.sin(time * 4) * 1.5, time * 2.2, time * 2.2 + Math.PI * 1.35);
    ctx.stroke();

    // Small thruster flicker
    ctx.fillStyle = PALETTE.jade;
    ctx.beginPath();
    ctx.moveTo(-4, 9);
    ctx.lineTo(4, 9);
    ctx.lineTo(0, 15 + Math.random() * 5);
    ctx.closePath();
    ctx.fill();

    // Side stabilizing wings (grow with upgrade level!)
    ctx.fillStyle = level >= 2 ? PALETTE.brass : '#475569';
    ctx.strokeStyle = '#0E121A';
    ctx.lineWidth = 1.8;
    const wingSpan = 12 + level * 1.5;
    ctx.beginPath();
    ctx.moveTo(-8, -3);
    ctx.lineTo(-wingSpan, 3);
    ctx.lineTo(-7, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(8, -3);
    ctx.lineTo(wingSpan, 3);
    ctx.lineTo(7, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Hexagonal compact assistant chassis
    ctx.fillStyle = level >= 4 ? PALETTE.brassBright : PALETTE.jade;
    ctx.strokeStyle = '#0E121A';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.lineTo(10, -5);
    ctx.lineTo(10, 5);
    ctx.lineTo(0, 11);
    ctx.lineTo(-10, 5);
    ctx.lineTo(-10, -5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Aiming lens turret
    ctx.rotate(comp.aimAngle);
    ctx.fillStyle = '#0E121A';
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = comp.muzzleFlashTimer > 0 ? PALETTE.alabaster : PALETTE.jadeBright;
    ctx.beginPath();
    ctx.arc(2.2, 0, 2.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawBossLaser(
    ctx: CanvasRenderingContext2D,
    bounds: WorldBounds,
    boss: Boss,
    time: number
  ): void {
    if (boss.phase === 'telegraph_laser') {
      const pulse = 0.55 + 0.45 * Math.sin(time * 28);
      ctx.save();
      const lanes = typeof boss.extraLaserY === 'number' ? [boss.laserY, boss.extraLaserY] : [boss.laserY];
      for (const ly of lanes) {
        ctx.fillStyle = `rgba(224, 90, 71, ${0.14 + pulse * 0.14})`;
        ctx.fillRect(0, ly - boss.laserThickness * 0.5, boss.x, boss.laserThickness);
        ctx.strokeStyle = PALETTE.coralBright;
        ctx.lineWidth = 2;
        ctx.setLineDash([14, 10]);
        ctx.beginPath();
        ctx.moveTo(0, ly);
        ctx.lineTo(boss.x, ly);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.restore();
    } else if (boss.phase === 'firing_laser') {
      ctx.save();
      const lanes = typeof boss.extraLaserY === 'number' ? [boss.laserY, boss.extraLaserY] : [boss.laserY];
      for (const ly of lanes) {
        const th = boss.laserThickness * (0.94 + Math.random() * 0.14);
        ctx.fillStyle = PALETTE.coral;
        ctx.fillRect(0, ly - th * 0.5, boss.x, th);
        ctx.fillStyle = PALETTE.brassBright;
        ctx.fillRect(0, ly - th * 0.28, boss.x, th * 0.56);
        ctx.fillStyle = PALETTE.alabaster;
        ctx.fillRect(0, ly - th * 0.12, boss.x, th * 0.24);
      }
      ctx.restore();
    } else if (boss.phase === 'telegraph_charge') {
      const cy = boss.chargeY ?? boss.y;
      const pulse = 0.55 + 0.45 * Math.sin(time * 32);
      ctx.save();
      ctx.fillStyle = `rgba(244, 206, 122, ${0.12 + pulse * 0.14})`;
      ctx.fillRect(0, cy - boss.radius * 0.85, boss.x, boss.radius * 1.7);
      ctx.strokeStyle = PALETTE.brassBright;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([16, 10]);
      ctx.beginPath();
      ctx.moveTo(0, cy - boss.radius * 0.85);
      ctx.lineTo(boss.x, cy - boss.radius * 0.85);
      ctx.moveTo(0, cy + boss.radius * 0.85);
      ctx.lineTo(boss.x, cy + boss.radius * 0.85);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
  }

  private drawBoss(ctx: CanvasRenderingContext2D, boss: Boss, time: number): void {
    const isFlash = boss.flashTimer > 0;
    const isKo = boss.phase === 'ko';
    const koScale = isKo ? clamp(boss.koTimer / 1.1, 0.2, 1) : 1;

    ctx.save();
    ctx.translate(boss.x, boss.y);
    if (isKo) {
      ctx.globalAlpha = koScale;
      ctx.translate((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14);
    }

    const r = boss.radius;
    const evo = boss.evolutionTier ?? 0;

    // Ambient boss reactor glow (intensifies dramatically every 50 stages!)
    const glow = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, r * (1.9 + evo * 0.25));
    glow.addColorStop(
      0,
      evo >= 2
        ? 'rgba(126, 232, 217, 0.46)'
        : evo === 1
          ? 'rgba(244, 206, 122, 0.42)'
          : boss.enraged
            ? 'rgba(224, 90, 71, 0.44)'
            : 'rgba(229, 169, 60, 0.28)'
    );
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, r * (1.9 + evo * 0.25), 0, Math.PI * 2);
    ctx.fill();

    // Stage 50+ Evolved Boss Halo Rings & Corona Wings
    if (evo >= 1) {
      ctx.save();
      ctx.rotate(time * (0.75 + evo * 0.22));
      ctx.strokeStyle = evo >= 2 ? PALETTE.jadeBright : PALETTE.brassBright;
      ctx.lineWidth = 2.8;
      ctx.setLineDash([14, 9]);
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.38, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      // Orbiting evolved pylon crystals
      const pylons = Math.min(6, 2 + evo * 2);
      for (let i = 0; i < pylons; i++) {
        const a = (Math.PI * 2 * i) / pylons;
        ctx.save();
        ctx.translate(Math.cos(a) * r * 1.38, Math.sin(a) * r * 1.38);
        ctx.rotate(a);
        ctx.fillStyle = i % 2 === 0 ? PALETTE.jadeBright : PALETTE.coralBright;
        ctx.strokeStyle = '#0E121A';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -10);
        ctx.lineTo(14, 0);
        ctx.lineTo(0, 10);
        ctx.lineTo(-8, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }

    // Stage 100+ Counter-Rotating Crown Halo & Wing Blades
    if (evo >= 2) {
      ctx.save();
      ctx.rotate(-time * 1.1);
      ctx.strokeStyle = PALETTE.coralBright;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i;
        const rad = r * (i % 2 === 0 ? 1.58 : 1.18);
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }

    // Twin front colossal rotating drill arms
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(-r * 0.65, side * r * (0.68 + evo * 0.06));
      ctx.fillStyle = isFlash ? PALETTE.alabaster : evo >= 1 ? '#334155' : '#475569';
      ctx.strokeStyle = evo >= 2 ? PALETTE.jadeBright : '#0E121A';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(14, -14);
      ctx.lineTo(14, 14);
      ctx.lineTo(-42 - evo * 6, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Spinning drill ribs
      const shift = ((boss.drillRotation * 12) % 10) * 0.8;
      ctx.strokeStyle = evo >= 1 ? PALETTE.jadeBright : PALETTE.brassBright;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(4 - shift, -10);
      ctx.lineTo(4 - shift, 10);
      ctx.moveTo(-12 - shift, -6);
      ctx.lineTo(-12 - shift, 6);
      ctx.stroke();
      ctx.restore();
    }

    // Main octagonal obsidian fortress hull (shifts trim per 50-stage evolution)
    ctx.fillStyle = isFlash ? PALETTE.alabaster : evo >= 2 ? '#141923' : '#212A3A';
    ctx.strokeStyle = evo >= 3 ? PALETTE.brassBright : evo >= 1 ? PALETTE.jadeBright : '#0E121A';
    ctx.lineWidth = evo >= 1 ? 4.2 : 4;
    ctx.beginPath();
    const sides = evo >= 2 ? 12 : 8;
    for (let i = 0; i < sides; i++) {
      const a = ((Math.PI * 2) / sides) * i + Math.PI / sides;
      const rad = r * (i % 2 === 0 ? 1.08 : 0.94);
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Armored crown trim
    if (!isFlash) {
      ctx.strokeStyle =
        evo >= 2
          ? PALETTE.jadeBright
          : evo === 1
            ? PALETTE.brassBright
            : boss.enraged
              ? PALETTE.coral
              : PALETTE.brass;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.72, -Math.PI * 0.7, Math.PI * 0.7);
      ctx.stroke();

      // Back exhaust vents
      ctx.fillStyle = evo >= 1 ? PALETTE.jadeDeep : PALETTE.brassDark;
      ctx.fillRect(r * 0.7, -22, 14, 14);
      ctx.fillRect(r * 0.7, 8, 14, 14);

      // Glowing reactor core eye
      const eyePulse = 0.85 + 0.15 * Math.sin(time * (boss.enraged ? 18 : 7));
      ctx.fillStyle = '#0E121A';
      ctx.beginPath();
      ctx.arc(-r * 0.16, 0, r * 0.36, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle =
        boss.phase === 'telegraph_laser' || boss.phase === 'firing_laser'
          ? PALETTE.brassBright
          : evo >= 2
            ? PALETTE.jadeBright
            : boss.enraged
              ? PALETTE.coral
              : PALETTE.coralBright;
      ctx.beginPath();
      ctx.arc(-r * 0.18, 0, r * 0.24 * eyePulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = PALETTE.alabaster;
      ctx.beginPath();
      ctx.arc(-r * 0.24, -4, r * 0.08, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]): void {
    ctx.save();
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      if (!p.active) continue;
      const ratio = clamp(p.life / p.maxLife, 0, 1);

      ctx.save();
      ctx.globalAlpha = ratio;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);

      if (p.shape === 'ring') {
        const radius = p.size * (1.85 - ratio * 1.1);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1.2, 4.5 * ratio);
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.shape === 'shard') {
        ctx.fillStyle = p.color;
        const s = p.size * (0.4 + ratio * 0.6);
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.lineTo(s * 0.75, 0);
        ctx.lineTo(0, s);
        ctx.lineTo(-s * 0.65, 0.2 * s);
        ctx.closePath();
        ctx.fill();
      } else if (p.shape === 'spark') {
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size * 1.2, -p.size * 0.28, p.size * 2.4 * ratio, Math.max(1.5, p.size * 0.56));
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, p.size * ratio, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  private drawFloatingTexts(ctx: CanvasRenderingContext2D, texts: FloatingText[]): void {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < texts.length; i++) {
      const t = texts[i];
      if (!t.active) continue;
      const ratio = clamp(t.life / t.maxLife, 0, 1);
      const scale = ratio > 0.8 ? 0.8 + (1 - ratio) * 2.2 : 1.0;
      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.scale(scale, scale);
      ctx.globalAlpha = Math.min(1, ratio * 1.5);
      ctx.font = `700 ${t.size}px "Chakra Petch", system-ui, sans-serif`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#0E121A';
      ctx.lineJoin = 'round';
      ctx.strokeText(t.text, 0, 0);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, 0, 0);
      ctx.restore();
    }
    ctx.restore();
  }

  private drawOrbitBlades(
    ctx: CanvasRenderingContext2D,
    player: Player,
    blades: Array<{ x: number; y: number }>,
    time: number
  ): void {
    ctx.save();
    // Faint orbital ring around DRILL-09
    ctx.strokeStyle = 'rgba(244, 206, 122, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.arc(player.x, player.y, 62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    for (let i = 0; i < blades.length; i++) {
      const b = blades[i];
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(time * 7 + i * Math.PI);
      ctx.fillStyle = PALETTE.brass;
      ctx.strokeStyle = '#0E121A';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, -13);
      ctx.lineTo(8, 0);
      ctx.lineTo(0, 13);
      ctx.lineTo(-8, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = PALETTE.brassBright;
      ctx.beginPath();
      ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  private drawFloatingJoystick(ctx: CanvasRenderingContext2D, joy: FloatingJoystickState): void {
    const { originX, originY, knobX, knobY, radius, vecX, vecY } = joy;
    const mag = Math.hypot(vecX, vecY);

    ctx.save();
    // Outer translucent slate ring base
    ctx.fillStyle = 'rgba(20, 25, 35, 0.42)';
    ctx.strokeStyle = 'rgba(244, 206, 122, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(originX, originY, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Subtle 4-way cardinal anchor ticks
    ctx.strokeStyle = 'rgba(126, 232, 217, 0.45)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const a = (Math.PI * 0.5) * i;
      ctx.beginPath();
      ctx.moveTo(originX + Math.cos(a) * (radius - 9), originY + Math.sin(a) * (radius - 9));
      ctx.lineTo(originX + Math.cos(a) * (radius - 2), originY + Math.sin(a) * (radius - 2));
      ctx.stroke();
    }

    // Active directional jade arc showing push vector
    if (mag > 0.12) {
      const angle = Math.atan2(vecY, vecX);
      ctx.strokeStyle = PALETTE.jadeBright;
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(originX, originY, radius, angle - 0.55, angle + 0.55);
      ctx.stroke();

      // Tether line from center to thumb knob
      ctx.strokeStyle = 'rgba(126, 232, 217, 0.4)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(originX, originY);
      ctx.lineTo(knobX, knobY);
      ctx.stroke();
    }

    // Inner tactile brass-rimmed thumb knob
    const knobR = Math.max(16, radius * 0.38);
    ctx.fillStyle = mag > 0.1 ? 'rgba(45, 212, 191, 0.88)' : 'rgba(38, 49, 66, 0.85)';
    ctx.strokeStyle = '#F4CE7A';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(knobX, knobY, knobR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#0E121A';
    ctx.beginPath();
    ctx.arc(knobX, knobY, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

}
