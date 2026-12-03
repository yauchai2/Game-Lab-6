// Phaser 3 WebGL GPU FX, Camera Juice & 5-Biome Atmosphere Layer (v5.4)
// Uses official Phaser 3 (https://github.com/phaserjs/phaser) rendered as a transparent
// hardware-accelerated WebGL overlay synced 1:1 with #battle-canvas.
// Gracefully degrades to no-op in headless Node AI soak tests or offline environments.

(function () {
  function hexToInt(color, fallback = 0xffd95a) {
    if (typeof color === "number" && Number.isFinite(color)) return color;
    if (typeof color !== "string") return fallback;
    const m = color.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (!m) return fallback;
    let hex = m[1];
    if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
    const parsed = parseInt(hex, 16);
    return Number.isFinite(parsed) ? parsed : fallback;
  }

  class PhaserFXController {
    constructor() {
      this.game = null;
      this.scene = null;
      this.ready = false;
      this.container = null;
      this.battleW = 640;
      this.battleH = 480;
      this.currentBiomeId = null;
      this.ambientEmitter = null;
      this.pendingBiomeId = null;
      this.isMobile = typeof window !== "undefined" && window.innerWidth <= 768;
      this.enabled = true;
    }

    init(containerId = "phaser-fx-layer") {
      if (typeof window === "undefined" || typeof document === "undefined" || typeof window.Phaser === "undefined") {
        return false;
      }
      const el = document.getElementById(containerId);
      if (!el || this.game) return false;
      this.container = el;
      const rect = el.getBoundingClientRect();
      const w = Math.max(240, Math.floor(rect.width || 640));
      const h = Math.max(160, Math.floor(rect.height || 420));

      const self = this;

      class BattleFXScene extends window.Phaser.Scene {
        constructor() {
          super({ key: "BattleFXScene" });
        }

        create() {
          self.scene = this;
          self.buildGouacheTextures(this);
          self.ready = true;
          self.syncSize(self.battleW, self.battleH);
          if (self.pendingBiomeId) {
            self.setBiome(self.pendingBiomeId);
          } else {
            self.setBiome("meadow");
          }
        }
      }

      try {
        this.game = new window.Phaser.Game({
          type: window.Phaser.AUTO,
          parent: el,
          width: w,
          height: h,
          transparent: true,
          antialias: true,
          powerPreference: "high-performance",
          audio: { noAudio: true },
          banner: false,
          scale: {
            mode: window.Phaser.Scale.RESIZE,
            autoCenter: window.Phaser.Scale.NO_CENTER
          },
          scene: [BattleFXScene]
        });
        return true;
      } catch (err) {
        console.warn("[PhaserFX] Failed to initialize Phaser 3 WebGL layer:", err);
        this.game = null;
        return false;
      }
    }

    buildGouacheTextures(scene) {
      // 1. Soft gouache paint dot
      const dotTex = scene.textures.createCanvas("fx_dot", 24, 24);
      if (dotTex) {
        const ctx = dotTex.getContext();
        const g = ctx.createRadialGradient(12, 12, 1, 12, 12, 11);
        g.addColorStop(0, "rgba(255,255,255,1)");
        g.addColorStop(0.6, "rgba(255,255,255,0.85)");
        g.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(12, 12, 11, 0, Math.PI * 2);
        ctx.fill();
        dotTex.refresh();
      }

      // 2. Storybook 4-point star sparkle
      const sparkTex = scene.textures.createCanvas("fx_spark", 28, 28);
      if (sparkTex) {
        const ctx = sparkTex.getContext();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.moveTo(14, 1);
        ctx.quadraticCurveTo(15, 13, 27, 14);
        ctx.quadraticCurveTo(15, 15, 14, 27);
        ctx.quadraticCurveTo(13, 15, 1, 14);
        ctx.quadraticCurveTo(13, 13, 14, 1);
        ctx.closePath();
        ctx.fill();
        sparkTex.refresh();
      }

      // 3. Expanding crisp shockwave ring
      const ringTex = scene.textures.createCanvas("fx_ring", 96, 96);
      if (ringTex) {
        const ctx = ringTex.getContext();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(48, 48, 41, 0, Math.PI * 2);
        ctx.stroke();
        ringTex.refresh();
      }

      // 4. Diamond frost shard / petal
      const shardTex = scene.textures.createCanvas("fx_shard", 20, 20);
      if (shardTex) {
        const ctx = shardTex.getContext();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.moveTo(10, 1);
        ctx.lineTo(18, 10);
        ctx.lineTo(10, 19);
        ctx.lineTo(2, 10);
        ctx.closePath();
        ctx.fill();
        shardTex.refresh();
      }
    }

    syncSize(battleW, battleH) {
      if (battleW > 10) this.battleW = battleW;
      if (battleH > 10) this.battleH = battleH;
      this.isMobile = typeof window !== "undefined" && window.innerWidth <= 768;
      if (!this.ready || !this.game || !this.game.scale || !this.game.renderer || !this.container) return;
      const rect = this.container.getBoundingClientRect();
      if (rect.width >= 20 && rect.height >= 20) {
        try {
          this.game.scale.resize(Math.floor(rect.width), Math.floor(rect.height));
          if (this.currentBiomeId && this.ready) {
            this.setBiome(this.currentBiomeId, true);
          }
        } catch (err) {
          console.warn("[PhaserFX] syncSize skipped during boot:", err);
        }
      }
    }

    toStage(x, y) {
      if (!this.scene || !this.scene.scale) return { x, y };
      const sw = this.scene.scale.width || this.battleW;
      const sh = this.scene.scale.height || this.battleH;
      return {
        x: (x / Math.max(1, this.battleW)) * sw,
        y: (y / Math.max(1, this.battleH)) * sh
      };
    }

    countScale(n) {
      return this.isMobile ? Math.max(2, Math.round(n * 0.65)) : n;
    }

    // === 5-Biome GPU Ambient Weather ===
    setBiome(biomeId, force = false) {
      if (!biomeId) return;
      if (!this.ready || !this.scene) {
        this.pendingBiomeId = biomeId;
        return;
      }
      if (!force && this.currentBiomeId === biomeId && this.ambientEmitter) return;
      this.currentBiomeId = biomeId;

      if (this.ambientEmitter) {
        this.ambientEmitter.destroy();
        this.ambientEmitter = null;
      }

      const sw = this.scene.scale.width || 640;
      const sh = this.scene.scale.height || 420;
      const freq = this.isMobile ? 420 : 240;

      const presets = {
        meadow: {
          key: "fx_dot",
          x: { min: 0, max: sw },
          y: { min: 0, max: sh * 0.85 },
          speedX: { min: 8, max: 24 },
          speedY: { min: -8, max: 12 },
          scale: { start: 0.28, end: 0.04 },
          alpha: { start: 0.45, end: 0 },
          lifespan: { min: 3200, max: 5200 },
          tint: [0xfff6b8, 0xffe494, 0xd9f99d],
          frequency: freq,
          quantity: 1
        },
        honeywood: {
          key: "fx_spark",
          x: { min: 0, max: sw },
          y: { min: 0, max: sh },
          speedX: { min: -12, max: 12 },
          speedY: { min: -18, max: -4 },
          scale: { start: 0.34, end: 0.05 },
          alpha: { start: 0.65, end: 0 },
          lifespan: { min: 2600, max: 4400 },
          tint: [0xffd166, 0xffb703, 0xfff3b0],
          frequency: freq,
          quantity: 1,
          blendMode: "ADD"
        },
        frostglass: {
          key: "fx_shard",
          x: { min: 0, max: sw },
          y: -8,
          speedX: { min: -16, max: 16 },
          speedY: { min: 28, max: 62 },
          rotate: { min: 0, max: 360 },
          scale: { start: 0.42, end: 0.14 },
          alpha: { start: 0.72, end: 0 },
          lifespan: { min: 3600, max: 5600 },
          tint: [0xffffff, 0xcaf0f8, 0x90e0ef],
          frequency: Math.round(freq * 0.8),
          quantity: 1
        },
        caldera: {
          key: "fx_dot",
          x: { min: 0, max: sw },
          y: sh + 6,
          speedX: { min: -18, max: 18 },
          speedY: { min: -75, max: -32 },
          scale: { start: 0.36, end: 0.04 },
          alpha: { start: 0.82, end: 0 },
          lifespan: { min: 2400, max: 4200 },
          tint: [0xff6b35, 0xffbe0b, 0xff4d6d],
          frequency: Math.round(freq * 0.7),
          quantity: 1,
          blendMode: "ADD"
        },
        rift: {
          key: "fx_spark",
          x: { min: 0, max: sw },
          y: { min: 0, max: sh },
          speedX: { min: -22, max: 22 },
          speedY: { min: -22, max: 22 },
          scale: { start: 0.44, end: 0.04 },
          alpha: { start: 0.78, end: 0 },
          lifespan: { min: 2200, max: 3800 },
          tint: [0xe0aaff, 0xc77dff, 0xffd166],
          frequency: Math.round(freq * 0.7),
          quantity: 1,
          blendMode: "ADD"
        }
      };

      const cfg = presets[biomeId] || presets.meadow;
      const key = cfg.key;
      const emitterCfg = { ...cfg };
      delete emitterCfg.key;

      try {
        this.ambientEmitter = this.scene.add.particles(0, 0, key, emitterCfg);
        this.ambientEmitter.setDepth(1);
      } catch {
        this.ambientEmitter = null;
      }
    }

    // === GPU Particle Burst Helpers ===
    burst(x, y, key, config) {
      if (!this.ready || !this.scene || !this.enabled) return;
      if (typeof document !== "undefined" && document.hidden) return;
      const pt = this.toStage(x, y);
      try {
        const emitter = this.scene.add.particles(pt.x, pt.y, key, {
          emitting: false,
          ...config
        });
        emitter.setDepth(10);
        emitter.explode(this.countScale(config.count || 8), 0, 0);
        this.scene.time.delayedCall((config.lifespan || 450) + 120, () => {
          if (emitter && emitter.active) emitter.destroy();
        });
      } catch {}
    }

    spawnRingTween(x, y, colorHex, startScale, endScale, duration = 320, alpha = 0.78) {
      if (!this.ready || !this.scene || !this.enabled) return;
      if (typeof document !== "undefined" && document.hidden) return;
      const pt = this.toStage(x, y);
      try {
        const img = this.scene.add.image(pt.x, pt.y, "fx_ring");
        img.setTint(hexToInt(colorHex, 0xfff3b0));
        img.setScale(startScale);
        img.setAlpha(alpha);
        img.setDepth(8);
        this.scene.tweens.add({
          targets: img,
          scale: endScale,
          alpha: 0,
          duration,
          ease: "Cubic.easeOut",
          onComplete: () => img.destroy()
        });
      } catch {}
    }

    // === Gameplay Event Hooks ===
    emitHit(x, y, colorHex = "#fff3b0", isCrit = false) {
      if (!this.ready) return;
      const tint = hexToInt(colorHex, 0xfff3b0);
      this.burst(x, y, isCrit ? "fx_spark" : "fx_dot", {
        count: isCrit ? 10 : 5,
        speed: isCrit ? { min: 65, max: 175 } : { min: 35, max: 95 },
        scale: isCrit ? { start: 0.62, end: 0.05 } : { start: 0.36, end: 0.04 },
        alpha: { start: 0.92, end: 0 },
        lifespan: isCrit ? 380 : 240,
        tint: isCrit ? [tint, 0xffe66d, 0xffffff] : tint,
        blendMode: isCrit ? "ADD" : "NORMAL"
      });
      if (isCrit) {
        this.spawnRingTween(x, y, "#ffe66d", 0.16, 0.72, 240, 0.65);
      }
    }

    emitAilment(x, y, kind) {
      if (!this.ready) return;
      const styles = {
        ignite: { key: "fx_dot", tint: [0xff6b35, 0xffbe0b], speedY: { min: -95, max: -35 }, speedX: { min: -35, max: 35 }, count: 6, blend: "ADD" },
        freeze: { key: "fx_shard", tint: [0x90e0ef, 0xffffff], speed: { min: 40, max: 120 }, count: 8, blend: "ADD" },
        shock: { key: "fx_spark", tint: [0x72efdd, 0xfff3b0], speed: { min: 70, max: 160 }, count: 7, blend: "ADD" },
        poison: { key: "fx_dot", tint: [0x70e000, 0x38b000], speedY: { min: -70, max: -20 }, speedX: { min: -25, max: 25 }, count: 5, blend: "NORMAL" },
        bleed: { key: "fx_dot", tint: [0xd90429, 0xff4d6d], speedY: { min: 20, max: 95 }, speedX: { min: -45, max: 45 }, count: 6, blend: "NORMAL" }
      };
      const st = styles[kind];
      if (!st) return;
      this.burst(x, y, st.key, {
        count: st.count,
        speed: st.speed,
        speedX: st.speedX,
        speedY: st.speedY,
        scale: { start: 0.44, end: 0.05 },
        alpha: { start: 0.9, end: 0 },
        lifespan: 360,
        tint: st.tint,
        blendMode: st.blend
      });
    }

    emitWallSlam(x, y, colorHex = "#ffd166") {
      if (!this.ready || !this.scene) return;
      this.spawnRingTween(x, y, colorHex, 0.2, 1.15, 300, 0.85);
      this.burst(x, y, "fx_spark", {
        count: 12,
        speed: { min: 75, max: 210 },
        scale: { start: 0.56, end: 0.05 },
        alpha: { start: 1, end: 0 },
        lifespan: 420,
        tint: [hexToInt(colorHex, 0xffd166), 0xffffff],
        blendMode: "ADD"
      });
      if (this.scene.cameras?.main) {
        this.scene.cameras.main.shake(110, 0.0042);
      }
    }

    emitMegaBurst(x, y, colorHex = "#ff7b54") {
      if (!this.ready || !this.scene) return;
      this.spawnRingTween(x, y, colorHex, 0.22, 1.75, 420, 0.9);
      this.spawnRingTween(x, y, "#fff8dc", 0.12, 1.25, 320, 0.75);
      this.burst(x, y, "fx_spark", {
        count: 20,
        speed: { min: 90, max: 260 },
        scale: { start: 0.72, end: 0.05 },
        alpha: { start: 1, end: 0 },
        lifespan: 520,
        tint: [hexToInt(colorHex, 0xff7b54), 0xffe66d, 0xffffff],
        blendMode: "ADD"
      });
      if (this.scene.cameras?.main) {
        this.scene.cameras.main.shake(170, 0.0065);
        this.scene.cameras.main.flash(110, 255, 244, 210, false);
      }
    }

    emitKillPop(x, y, colorHex = "#a8e6cf", isBoss = false) {
      if (!this.ready || !this.scene) return;
      const tint = hexToInt(colorHex, 0xa8e6cf);
      this.burst(x, y, isBoss ? "fx_spark" : "fx_dot", {
        count: isBoss ? 28 : 9,
        speed: isBoss ? { min: 80, max: 290 } : { min: 45, max: 140 },
        scale: isBoss ? { start: 0.85, end: 0.05 } : { start: 0.48, end: 0.04 },
        alpha: { start: 0.95, end: 0 },
        lifespan: isBoss ? 680 : 380,
        tint: isBoss ? [tint, 0xffd166, 0xffffff] : [tint, 0xfff8dc],
        blendMode: isBoss ? "ADD" : "NORMAL"
      });
      if (isBoss) {
        this.spawnRingTween(x, y, "#ffd166", 0.25, 2.4, 560, 0.95);
        if (this.scene.cameras?.main) {
          this.scene.cameras.main.shake(320, 0.011);
          this.scene.cameras.main.flash(220, 255, 232, 170, false);
        }
      }
    }

    emitMimicJackpot(x, y) {
      if (!this.ready || !this.scene) return;
      this.spawnRingTween(x, y, "#ffd700", 0.2, 1.9, 480, 0.95);
      this.burst(x, y, "fx_spark", {
        count: 26,
        speed: { min: 80, max: 250 },
        gravityY: 180,
        scale: { start: 0.72, end: 0.08 },
        alpha: { start: 1, end: 0 },
        lifespan: 720,
        tint: [0xffd700, 0xfff3b0, 0xff9f1c],
        blendMode: "ADD"
      });
      if (this.scene.cameras?.main) {
        this.scene.cameras.main.flash(180, 255, 235, 150, false);
      }
    }

    emitBossEntrance() {
      if (!this.ready || !this.scene) return;
      const cx = this.battleW * 0.5;
      const cy = this.battleH * 0.5;
      this.spawnRingTween(cx, cy, "#ff4d6d", 0.3, 2.8, 620, 0.85);
      if (this.scene.cameras?.main) {
        this.scene.cameras.main.shake(340, 0.009);
        this.scene.cameras.main.flash(240, 255, 95, 85, false);
      }
    }

    emitWaveCleared() {
      if (!this.ready || !this.scene) return;
      const sw = this.scene.scale.width || 640;
      this.burst(this.battleW * 0.5, this.battleH * 0.18, "fx_spark", {
        count: 26,
        x: { min: -sw * 0.38, max: sw * 0.38 },
        speedY: { min: 45, max: 160 },
        speedX: { min: -70, max: 70 },
        gravityY: 160,
        scale: { start: 0.62, end: 0.08 },
        alpha: { start: 1, end: 0 },
        lifespan: 920,
        tint: [0xffd166, 0x80ed99, 0x90e0ef, 0xff8fab],
        blendMode: "ADD"
      });
    }

    emitVictoryFanfare() {
      if (!this.ready || !this.scene) return;
      this.emitWaveCleared();
      this.burst(this.battleW * 0.5, this.battleH * 0.78, "fx_dot", {
        count: 34,
        speedY: { min: -280, max: -120 },
        speedX: { min: -140, max: 140 },
        gravityY: 320,
        scale: { start: 0.56, end: 0.14 },
        alpha: { start: 1, end: 0 },
        lifespan: 1200,
        tint: [0xffd447, 0xffe885, 0xffae00],
        blendMode: "ADD"
      });
      if (this.scene.cameras?.main) {
        this.scene.cameras.main.flash(200, 255, 245, 195, false);
      }
    }
  }

  window.PhaserFX = new PhaserFXController();
})();
