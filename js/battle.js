// 360-degree Autonomous Auto-Battler Engine v3.0
// Slime Companion Independent HP & Death, Base Defense Mode, Time Attack Mode,
// Transformative Morph Gems (Split / Orbit / Nova / Bounce), 7 Evolution Recipes,
// Trial Risk/Reward Event Modifiers & Frost Dragon Boss!

class BattleEngine {
  constructor(canvas, board, callbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.board = board;
    this.callbacks = callbacks || {};

    this.width = 640;
    this.height = 480;
    this.time = 0;
    this.speedMult = 1;
    this.inBattle = false;
    this.paused = false;
    this.godMode = false;
    this.debugOverlay = false;
    this.fps = 60;
    this.agilityMult = 1.0;
    this.screenShake = 0;

    this.gameMode = "standard";
    this.difficulty = { id: "hard", hpMult: 1.35, dmgMult: 1.25, spdMult: 1.1 };
    this.base = { active: false, x: 320, y: 260, hp: 160, maxHp: 160, hitFlash: 0 };
    this.waveTimeLimit = 0;
    this.waveTimeLeft = 0;
    this.activeEventMod = null;
    this.bossIntro = null;

    this.hero = {
      x: 220, y: 260, homeRatioX: 0.34, homeRatioY: 0.56, vx: 0, vy: 0, facing: 1, moveSpeed: 118,
      hp: 100, maxHp: 100, shield: 0, baseAtk: 10, atkTimer: 0,
      hitFlash: 0, slashAnim: 0, wanderX: 220, wanderY: 260, wanderTimer: 0, dustTimer: 0,
      targetEnemy: null, awakening: 0, overdriveTimer: 0, classAbilityTimer: 3.2, whistleBuffTimer: 0,
      grievousTimer: 0, regenShieldTimer: 4.0, magnetPullTimer: 3.6
    };

    // v12.0 Slotbound Battlefield Drag-and-Drop Formation (Rally Flag completely removed!)
    this.draggingUnit = null;
    this.savedFormations = new Map();
    this.reviveUsedThisWave = false;
    this.rallyFlag = null;
    this.rallySprintTimer = 0;
    this.dodgeFrenzyTimer = 0;
    this.perfectDodgesThisRun = 0;
    this.deathsThisWave = 0;
    this.hoveredEntity = null;

    this.companions = [];
    this.enemies = [];
    this.telegraphs = [];
    this.projectiles = [];
    this.enemyProjectiles = [];
    this.orbitBlades = [];
    this.groundZones = [];
    this.vortices = [];
    this.beams = [];
    this.mines = [];
    this.decoys = [];
    this.fieldDrops = [];
    this.effects = [];
    this.floatingNums = [];
    this.meadowCoins = []; // v6.1 Bouncing golden coins on meadow floor (video juice!)
    this.physics = window.Physics2D ? new window.Physics2D.ArenaPhysics() : null;
    this.physicsFields = [];
    this.bumpers = [];
    this.waveDamageByUid = new Map();
    this.pendingEchoes = [];
    this.meteors = [];
    this.turrets = [];
    this.windStrip = null;
    this.runStats = { wallSlams: 0, bleeds: 0, ailments: 0, mimicsKilled: 0, totalDmgByUid: new Map() };
    this.spawnQueue = [];
    this.waveTimer = 0;
    this.foodTimers = new Map();
    this.killsThisRun = 0;

    this.flowers = [];
    for (let i = 0; i < 30; i++) {
      this.flowers.push({
        x: 0.06 + Math.random() * 0.88, y: 0.14 + Math.random() * 0.78,
        color: ["#fff7d6", "#ff9e8a", "#ffd452", "#ffffff"][i % 4], size: 2.8 + (i % 3)
      });
    }

    this.bindCanvasInteraction();
    this.resize();
  }

  getFormationBounds() {
    const b = this.getArenaBounds();
    return {
      minX: b.minX + 8,
      maxX: Math.max(b.minX + 60, Math.round(this.width * 0.54)),
      minY: b.minY + 10,
      maxY: b.maxY - 10
    };
  }

  getLeashX() {
    return Math.round(this.width * 0.64);
  }

  getAnchorFromRatio(rx, ry) {
    const b = this.getArenaBounds();
    const fb = this.getFormationBounds();
    const x = fb.minX + Math.max(0, Math.min(1, rx)) * (fb.maxX - fb.minX);
    const y = b.minY + 10 + Math.max(0, Math.min(1, ry)) * Math.max(20, b.maxY - b.minY - 20);
    return { x, y };
  }

  ratioFromPoint(x, y) {
    const b = this.getArenaBounds();
    const fb = this.getFormationBounds();
    const rx = Math.max(0, Math.min(1, (x - fb.minX) / Math.max(1, fb.maxX - fb.minX)));
    const ry = Math.max(0, Math.min(1, (y - (b.minY + 10)) / Math.max(1, b.maxY - b.minY - 20)));
    return { rx, ry };
  }

  bindCanvasInteraction() {
    this.canvas.style.cursor = "grab";

    const getCanvasPos = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      return { mx: e.clientX - rect.left, my: e.clientY - rect.top };
    };

    // v12.9 Mobile non-passive touch guard on Battle Arena so dragging Hero/Slimes never scrolls page!
    this.canvas.addEventListener("touchstart", (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
    this.canvas.addEventListener("touchmove", (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });

    // v12.0 + v12.9 Direct Drag-and-Drop Formation Positioning (generous touch pickup radii!)
    this.canvas.addEventListener("pointerdown", (e) => {
      if (this.paused) return;
      const isTouch = e.pointerType === "touch";
      if (isTouch && e.cancelable) e.preventDefault();
      const { mx, my } = getCanvasPos(e);

      // 1. Check Companion Slimes first (so overlapping slimes are easy to grab)
      let picked = null;
      let bestD = isTouch ? 42 : 26;
      for (const c of this.companions) {
        if (!c || c.dead) continue;
        const d = Math.hypot(mx - c.x, my - c.y);
        if (d < bestD) { bestD = d; picked = { kind: "companion", ref: c }; }
      }
      // 2. Check Hero
      if (!picked && this.hero && Math.hypot(mx - this.hero.x, my - this.hero.y) <= (isTouch ? 46 : 30)) {
        picked = { kind: "hero", ref: this.hero };
      }

      if (picked) {
        this.draggingUnit = {
          kind: picked.kind,
          ref: picked.ref,
          isTouch,
          pointerId: e.pointerId,
          offsetX: picked.ref.x - mx,
          offsetY: picked.ref.y - my - (isTouch ? 18 : 0)
        };
        this.canvas.style.cursor = "grabbing";
        this.hoveredEntity = null;
        if (this.callbacks.onHoverEntity) this.callbacks.onHoverEntity(null);
        SFX.playPickup();
        if (this.canvas.setPointerCapture && e.pointerId != null) {
          try { this.canvas.setPointerCapture(e.pointerId); } catch (_) {}
        }
      }
    });

    this.canvas.addEventListener("pointermove", (e) => {
      const { mx, my } = getCanvasPos(e);

      // Active Dragging of Hero or Slime into Frontline / Midline / Backline!
      if (this.draggingUnit) {
        if (this.draggingUnit.pointerId != null && e.pointerId != null && e.pointerId !== this.draggingUnit.pointerId) return;
        const fb = this.getFormationBounds();
        const nx = Math.max(fb.minX, Math.min(fb.maxX, mx + this.draggingUnit.offsetX));
        const ny = Math.max(fb.minY, Math.min(fb.maxY, my + this.draggingUnit.offsetY));
        const u = this.draggingUnit.ref;
        u.x = nx; u.y = ny; u.vx = 0; u.vy = 0;
        const { rx, ry } = this.ratioFromPoint(nx, ny);
        u.homeRatioX = rx; u.homeRatioY = ry;
        if (this.draggingUnit.kind === "companion") {
          this.savedFormations.set(u.uid, { rx, ry });
        }
        return;
      }

      if (e.pointerType === "touch") return;

      let hit = null;
      let bestDist = Infinity;

      // 1. Enemies & Bosses (highest priority, accounting for flying airZ offset)
      for (const en of this.enemies) {
        if (!en || en.hp <= 0) continue;
        const r = (en.radius || en.def?.radius || 16) + 10;
        const d = Math.hypot(mx - en.x, my - (en.y - (en.airZ || 0)));
        if (d <= r && d < bestDist) {
          bestDist = d;
          hit = { type: "enemy", ref: en };
        }
      }

      // 2. Active Companion Slimes
      if (!hit) {
        for (const c of this.companions) {
          if (!c) continue;
          const d = Math.hypot(mx - c.x, my - c.y);
          if (d <= 22 && d < bestDist) {
            bestDist = d;
            hit = { type: "companion", ref: c };
          }
        }
      }

      // 3. Hero
      if (!hit && this.hero) {
        if (Math.hypot(mx - this.hero.x, my - this.hero.y) <= 28) {
          hit = { type: "hero", ref: this.hero };
        }
      }

      // 4. Defense Mode Sanctuary Tree Base
      if (!hit && this.base?.active) {
        if (Math.hypot(mx - this.base.x, my - this.base.y) <= 38) {
          hit = { type: "base", ref: this.base };
        }
      }

      this.hoveredEntity = hit;
      this.canvas.style.cursor = (hit && (hit.type === "hero" || hit.type === "companion")) ? "grab" : "default";
      if (this.callbacks.onHoverEntity) {
        this.callbacks.onHoverEntity(hit, e.clientX, e.clientY);
      }
    });

    const endUnitDrag = () => {
      if (!this.draggingUnit) return;
      const u = this.draggingUnit.ref;
      this.effects.push({ type: "ring", x: u.x, y: u.y, radius: 34, color: "#ffe066", life: 0.3, maxLife: 0.3 });
      SFX.playDrop(false, false);
      this.draggingUnit = null;
      this.canvas.style.cursor = "default";
    };
    this.canvas.addEventListener("pointerup", endUnitDrag);
    this.canvas.addEventListener("pointercancel", endUnitDrag);

    this.canvas.addEventListener("pointerleave", (e) => {
      if (this.draggingUnit && !this.draggingUnit.isTouch) endUnitDrag();
      if (this.hoveredEntity) {
        this.hoveredEntity = null;
        if (this.callbacks.onHoverEntity) this.callbacks.onHoverEntity(null);
      }
    });
  }

  getHeroDef() {
    return this.callbacks.getHero ? this.callbacks.getHero() : GAME_DATA.HEROES[0];
  }

  getArenaBounds() {
    const horizonY = Math.round(this.height * 0.44);
    return { minX: 24, maxX: this.width - 24, minY: horizonY, maxY: this.height - 20 };
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.width = Math.max(280, Math.floor(rect.width));
    this.height = Math.max(190, Math.floor(rect.height));
    this.canvas.width = Math.floor(this.width * dpr);
    this.canvas.height = Math.floor(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const anchor = this.getAnchorFromRatio(this.hero.homeRatioX ?? 0.56, this.hero.homeRatioY ?? 0.56);
    if (!this.inBattle) {
      this.hero.x = anchor.x;
      this.hero.y = anchor.y;
    } else {
      const b = this.getArenaBounds();
      this.hero.x = Math.max(b.minX, Math.min(this.getLeashX(), this.hero.x || anchor.x));
      this.hero.y = Math.max(b.minY, Math.min(b.maxY, this.hero.y || anchor.y));
    }
    this.base.x = this.width * 0.14;
    this.base.y = this.height * 0.70;
    this.syncCompanionsFromBoard();
    if (window.PhaserFX) window.PhaserFX.syncSize(this.width, this.height);
  }

  getSlimeRole(def, computed = null) {
    const style = computed?.attackStyle || def.attackStyle || "melee";
    if (style === "ranged") return "ranged";
    if (def.element === "leaf" && def.heal) return "melee_support";
    return "melee";
  }

  syncCompanionsFromBoard() {
    const stats = this.board.boardStats || this.board.evaluateBoard();
    const maxCap = this.board.getMaxActiveSlimes ? this.board.getMaxActiveSlimes() : 6;
    const actives = (stats.activeSlimes || []).slice(0, maxCap);
    const oldMap = new Map(this.companions.map(c => [c.uid, c]));
    const b = this.getArenaBounds();

    this.companions = actives.map((item, idx) => {
      const existing = oldMap.get(item.uid);
      const role = this.getSlimeRole(item.def, item.computed);
      const maxHp = item.computed?.maxHp || 95;
      const moveSpeed = role === "ranged" ? 122 : role === "melee_support" ? 126 : 134;
      const prefDist = role === "ranged" ? 164 : role === "melee_support" ? 56 : 24;
      const vol = Math.max(1, item.volume || item.relCells?.length || 1);
      const tier = item.tier || 1;
      const tankDR = item.computed?.tankDR || 0;
      const isBlock = item.computed?.shapeType === "block";
      const physRadius = Math.round(12 + Math.min(4, vol) * 2.1 + (tier - 1) * 1.8);
      const mass = Math.max(1.5, vol * 0.92 * (tier >= 3 ? 1.55 : tier === 2 ? 1.24 : 1.0) + (tankDR > 0 ? 2.6 : 0) + (isBlock ? 1.0 : 0));
      if (existing) {
        existing.item = item; existing.role = role; existing.maxHp = maxHp;
        existing.moveSpeed = moveSpeed; existing.prefDist = prefDist;
        existing.physRadius = physRadius; existing.mass = mass;
        const saved = this.savedFormations.get(item.uid);
        if (saved) { existing.homeRatioX = saved.rx; existing.homeRatioY = saved.ry; }
        if (!this.inBattle) {
          existing.hp = maxHp; existing.dead = false; existing.pinballDash = null; existing.lungeTimer = 0;
          existing.kbx = 0; existing.kby = 0; existing.physSquish = 0;
          const pt = this.getAnchorFromRatio(existing.homeRatioX ?? 0.72, existing.homeRatioY ?? 0.5);
          existing.x = pt.x; existing.y = pt.y;
        }
        return existing;
      }
      // Smart initial Slotbound formation placement: Melee/Tanks start Frontline (rx ~0.78), Ranged start Backline (rx ~0.26)!
      const saved = this.savedFormations.get(item.uid);
      const defRx = role === "ranged" ? 0.24 : (role === "melee_support" ? 0.48 : 0.78);
      const defRy = Math.max(0.14, Math.min(0.86, 0.22 + ((idx % 4) * 0.20) + (idx >= 4 ? 0.10 : 0)));
      const rx = saved ? saved.rx : defRx;
      const ry = saved ? saved.ry : defRy;
      this.savedFormations.set(item.uid, { rx, ry });
      const pt = this.getAnchorFromRatio(rx, ry);
      return {
        uid: item.uid, item, role, x: pt.x, y: pt.y, homeRatioX: rx, homeRatioY: ry, vx: 0, vy: 0, facing: 1,
        hp: maxHp, maxHp, dead: false, hitFlash: 0,
        physRadius, mass, restitution: 0.68, baseDrag: 6.6, kbx: 0, kby: 0, physSquish: 0, bumpCd: 0,
        moveSpeed, prefDist,
        strafeDir: idx % 2 === 0 ? 1 : -1,
        wanderX: pt.x, wanderY: pt.y, wanderTimer: Math.random() * 1.4,
        tackleTimer: 0.4, bouncePhase: Math.random() * Math.PI * 2, castPop: 0, targetEnemy: null,
        lungeTimer: 0, lungeVx: 0, lungeVy: 0, closingIn: false, pinballDash: null
      };
    });

    this.rebuildOrbitBlades();
  }

  rebuildOrbitBlades() {
    const stats = this.board.boardStats || this.board.evaluateBoard();
    const orbitItems = (stats.activeSlimes || []).filter(it => it.defId === "slime_orbit_2" || (it.computed?.morphs || []).includes("orbit"));
    this.orbitBlades = [];
    for (const item of orbitItems) {
      const c = item.computed;
      const isMorphOnly = item.defId !== "slime_orbit_2";
      const count = isMorphOnly ? 2 : Math.min(5, Math.max(2, item.volume + (c.pressure >= 50 ? 1 : 0)));
      for (let i = 0; i < count; i++) {
        this.orbitBlades.push({
          itemUid: item.uid,
          orbitHost: isMorphOnly ? "hero" : "self",
          angle: (Math.PI * 2 * i) / count,
          radius: isMorphOnly ? 72 : 42,
          speed: 3.0 / Math.max(0.65, c.cooldown * 0.6),
          dmg: Math.round(c.finalDamage * (isMorphOnly ? 0.55 : 0.72)),
          crit: c.crit,
          size: isMorphOnly ? 9.5 : (10 + item.volume * 1.0),
          color: item.def.color,
          accent: item.def.accent,
          hitCooldowns: new Map()
        });
      }
    }
  }

  resetHeroForRun(maxHp, agilityMult = 1.0, gameMode = "standard", difficulty = null) {
    this.gameMode = gameMode || "standard";
    this.difficulty = difficulty || { id: "hard", hpMult: 1.35, dmgMult: 1.25, spdMult: 1.1 };
    this.agilityMult = agilityMult;
    this.hero.maxHp = maxHp; this.hero.hp = maxHp; this.hero.shield = 0;
    this.hero.homeRatioX = 0.42; this.hero.homeRatioY = 0.54;
    const hAnchor = this.getAnchorFromRatio(this.hero.homeRatioX, this.hero.homeRatioY);
    this.hero.x = hAnchor.x; this.hero.y = hAnchor.y;
    this.hero.vx = 0; this.hero.vy = 0; this.hero.facing = 1;
    this.hero.awakening = 0; this.hero.overdriveTimer = 0; this.hero.whistleBuffTimer = 0;
    this.savedFormations.clear();
    this.draggingUnit = null;
    this.base = { active: this.gameMode === "defense", x: this.width * 0.14, y: this.height * 0.70, hp: 220, maxHp: 220, hitFlash: 0 };
    this.waveTimeLimit = 0; this.waveTimeLeft = 0;
    this.activeEventMod = null;
    this.killsThisRun = 0;
    this.perfectDodgesThisRun = 0;
    this.deathsThisWave = 0;
    this.clearTransientBattleState();
    this.inBattle = false;
    this.runStats = { wallSlams: 0, bleeds: 0, ailments: 0, mimicsKilled: 0, totalDmgByUid: new Map() };
  }

  clearTransientBattleState() {
    this.enemies = []; this.telegraphs = []; this.projectiles = []; this.enemyProjectiles = [];
    this.groundZones = []; this.vortices = []; this.beams = [];
    this.mines = []; this.decoys = []; this.fieldDrops = [];
    this.effects = []; this.floatingNums = []; this.meadowCoins = []; this.rallyFlag = null; this.rallySprintTimer = 0; this.dodgeFrenzyTimer = 0;
    this.physicsFields = [];
    this.pendingEchoes = [];
    this.meteors = [];
    this.turrets = [];
    if (this.hoveredEntity) {
      this.hoveredEntity = null;
      if (this.callbacks.onHoverEntity) this.callbacks.onHoverEntity(null);
    }
  }

  pickEdgeSpawn(kind, indexHint = 0, side = "right") {
    const def = GAME_DATA.ENEMIES[kind];
    const pad = def.radius + 12;
    const b = this.getArenaBounds();
    const laneSpan = Math.max(28, b.maxY - b.minY - 16);
    const y = def.isBoss
      ? (b.minY + laneSpan * 0.52)
      : (b.minY + 8 + ((indexHint * 37 + Math.random() * 60) % 100) / 100 * laneSpan);
    const isLeft = side === "left";
    const x = isLeft ? -pad : (this.width + pad);
    const edgeX = isLeft ? 16 : (this.width - 16);
    return { side: isLeft ? "left" : "right", x, y, edgeX, edgeY: y };
  }

  isEnemyAirborne(enemy) {
    if (!enemy || !enemy.def?.isFlying) return false;
    return (enemy.airZ || 0) > 10 && (enemy.groundedTimer || 0) <= 0 && (enemy.landTimer || 0) <= 0 && (enemy.freezeTimer || 0) <= 0;
  }

  groundEnemy(enemy, duration = 3.5) {
    if (!enemy || !enemy.def?.isFlying) return false;
    const wasAir = this.isEnemyAirborne(enemy);
    enemy.groundedTimer = Math.max(enemy.groundedTimer || 0, duration);
    enemy.airZ = 0;
    enemy.staggerTimer = Math.max(enemy.staggerTimer || 0, 0.9);
    if (wasAir) {
      this.effects.push({ type: "ring", x: enemy.x, y: enemy.y, radius: enemy.def.radius + 22, color: "#9ee8ff", life: 0.34, maxLife: 0.34 });
      this.floatingNums.push({ x: enemy.x, y: enemy.y - enemy.def.radius - 14, text: "⬇️ 擊墜!", color: "#8ee4ff", scale: 1.15, life: 0.95 });
      if (SFX.playClang) SFX.playClang();
    }
    return true;
  }

  startWave(waveDef, baseHeroMaxHp, startShieldBonus = 0, agilityMult = 1.0, eventMod = null) {
    this.agilityMult = agilityMult;
    this.activeEventMod = eventMod || null;
    const stats = this.board.evaluateBoard();
    this.syncCompanionsFromBoard();

    const newMaxHp = baseHeroMaxHp + (stats.staminaHpBonus || 0);
    const hpDiff = newMaxHp - this.hero.maxHp;
    this.hero.maxHp = newMaxHp;
    if (hpDiff > 0) this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp + hpDiff);
    const restHeal = (this.difficulty?.id === "normal") ? 0.18 : 0.12;
    const healPct = restHeal + (this.activeEventMod?.healHeroPct || 0);
    this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp + Math.round(this.hero.maxHp * healPct));
    this.hero.shield = (stats.heroShieldStart || 0) + startShieldBonus + (this.activeEventMod?.heroShieldBonus || 0);
    this.hero.baseAtk = 8 + (stats.heroAtkBonus || 0);
    this.hero.atkTimer = 0.35;
    this.hero.classAbilityTimer = 2.6;
    this.bumpers = [];
    // Biome Wind Strip (W1-W6) & Mimic Chest chance (W3-W7)
    this.windStrip = waveDef.wave <= 6 ? {
      y: (this.height || 420) * (0.28 + Math.random() * 0.42),
      h: 46,
      dir: Math.random() < 0.5 ? 1 : -1
    } : null;

    if (this.gameMode === "defense") {
      this.base.active = true;
      this.base.x = this.width * 0.5; this.base.y = this.height * 0.68;
      this.base.hp = Math.min(this.base.maxHp, this.base.hp + 22);
    }
    this.waveTimeLimit = this.gameMode === "time_attack" ? (waveDef.type === "boss" ? 160 : 115) : 0;
    this.waveTimeLeft = this.waveTimeLimit;

    this.clearTransientBattleState();
    this.deathsThisWave = 0;
    this.board.impulseQueue = [];
    this.board.waveRings = [];
    this.foodTimers.clear();
    this.waveDamageByUid.clear();
    this.hero.grievousTimer = 0;
    this.shapeEggsDroppedThisWave = 0;
    for (const it of this.board.items) { it.charge = 0; it.castLockout = 0; it.lastImpulseAt = 0; it.lastCaramelAt = 0; it.castCount = 0; it.bubbleCharge = 0; it.isFallen = false; it.deflateTimer = 0; }

    const isHardPlus = this.difficulty && this.difficulty.id !== "normal";
    const slimeHpMod = 1 + (this.activeEventMod?.slimeHpBonus || 0);
    for (const c of this.companions) {
      c.maxHp = Math.round((c.item.computed?.maxHp || 80) * slimeHpMod);
      if (c.wasFallenPrevWave) {
        c.hp = Math.round(c.maxHp * (isHardPlus ? 0.40 : 0.60));
      } else if (isHardPlus && c.hp > 0 && c.hp < c.maxHp) {
        c.hp = Math.min(c.maxHp, c.hp + Math.round(c.maxHp * 0.20));
      } else {
        c.hp = c.maxHp;
      }
      c.wasFallenPrevWave = false;
      c.dead = false;
      c.hitFlash = 0;
    }

    this.reviveUsedThisWave = false;
    this.hero.regenShieldTimer = 4.0;
    this.hero.magnetPullTimer = 3.6;
    const hAnchor = this.getAnchorFromRatio(this.hero.homeRatioX ?? 0.54, this.hero.homeRatioY ?? 0.56);
    this.hero.x = hAnchor.x; this.hero.y = hAnchor.y; this.hero.facing = 1;
    // v12.0 Left-vs-Right Arena: ALL enemies strictly enter from the RIGHT side (zero left backstabs, zero spawn-camping!)
    this.spawnQueue = [];
    const spawnRate = this.difficulty?.spawnRateMult || 1.0;
    const isBossWave = waveDef.type === "boss";
    const squadTimes = waveDef.wave === 1
      ? [1.0, 14.0, 27.5]
      : isBossWave
        ? [1.2, 16.5, 32.0, 46.0]
        : [1.0, 14.5, 28.0, 42.0];
    let idx = 0;
    for (const group of waveDef.enemies) {
      const def = GAME_DATA.ENEMIES[group.kind];
      if (def && def.isBoss) {
        for (let i = 0; i < group.count; i++) {
          const pt = this.pickEdgeSpawn(group.kind, idx++, "right");
          const enterAt = i === 0 ? 3.8 : 24.0;
          this.spawnQueue.push({ time: enterAt + i * 3.0, kind: group.kind, ...pt });
        }
        continue;
      }
      const isLargeElite = !!(def && def.elite);
      const isMedium = def && def.sizeTier === "medium";
      const totalCount = isLargeElite
        ? group.count
        : (waveDef.wave <= 2 ? group.count : Math.max(group.count, Math.round(group.count * (isMedium ? 1.15 : 1.25))));
      const numSquads = squadTimes.length;
      for (let i = 0; i < totalCount; i++) {
        const squadIdx = isLargeElite
          ? (totalCount === 1 ? Math.min(1, numSquads - 1) : (1 + (i % Math.max(1, numSquads - 1))))
          : (i % numSquads);
        const withinIdx = Math.floor(i / (isLargeElite ? Math.max(1, numSquads - 1) : numSquads));
        const baseT = squadTimes[squadIdx] / Math.pow(spawnRate, 0.35);
        const t = Math.max(0.8, baseT + withinIdx * (isMedium ? 1.1 : 0.65) + Math.random() * 0.4);
        const pt = this.pickEdgeSpawn(group.kind, idx++, "right");
        this.spawnQueue.push({ time: t, kind: group.kind, ...pt });
      }
    }
    this.spawnQueue.sort((a, b) => a.time - b.time);
    // 45% chance on W3-W7 to spawn a Golden Mimic Chest mid-wave from the right!
    if (waveDef.wave >= 3 && waveDef.wave <= 7 && Math.random() < 0.45) {
      const mpt = this.pickEdgeSpawn("mimic", 99, "right");
      this.spawnQueue.push({ time: 11 + Math.random() * 10, kind: "mimic", ...mpt });
      this.spawnQueue.sort((a, b) => a.time - b.time);
    }

    this.waveTimer = 0;
    this.waveTotalEnemies = Math.max(1, this.spawnQueue.length);
    this.inBattle = true;
    this.currentWaveDef = waveDef;
    if (window.PhaserFX) window.PhaserFX.setBiome(this.getCurrentBiome().id);
    if (waveDef.type === "boss") {
      const hasKingSlime = waveDef.enemies.some(g => g.kind === "boss_king_slime");
      this.bossIntro = { title: waveDef.title, isKingSlime: hasKingSlime, life: 1.75, maxLife: 1.75 };
      this.screenShake = 9;
      if (window.PhaserFX) window.PhaserFX.emitBossEntrance();
      if (SFX.playBossRoar) SFX.playBossRoar();
      if (SFX.setBgmMood) SFX.setBgmMood("boss");
    } else {
      this.bossIntro = null;
      if (SFX.setBgmMood) SFX.setBgmMood("battle");
    }
  }

  spawnEnemyFromEntry(entry) {
    const def = GAME_DATA.ENEMIES[entry.kind];
    const wNum = this.currentWaveDef ? this.currentWaveDef.wave : 1;
    const waveHpScale = def.isBoss ? 1.0 : (1 + (wNum - 1) * 0.19);
    const hpMult = (this.activeEventMod?.enemyHpMult || 1.0) * (this.difficulty?.hpMult || 1.0) * waveHpScale;
    const maxHp = Math.round(def.hp * hpMult);

    // Hard & Nightmare Elite Affixes from W3/W4 onward
    let affix = null;
    const diffId = this.difficulty?.id || "normal";
    const eligibleAffix = entry.kind === "knight" || entry.kind === "golem" || entry.kind === "mage" || entry.kind === "elite_slime_guard" || entry.kind === "wind_griffin";
    if (eligibleAffix && ((diffId === "hard" && wNum >= 4) || (diffId === "nightmare" && wNum >= 3))) {
      const chance = diffId === "nightmare" ? 0.58 : 0.36;
      if (Math.random() < chance) {
        const pool = ["armored", "grievous", "frenzied"];
        affix = pool[Math.floor(Math.random() * pool.length)];
      }
    }

    const startShield = entry.kind === "golem" ? Math.round(maxHp * 0.25) : 0;
    const skillInit = entry.kind === "shroom_brute" ? 2.6 : entry.kind === "knight" ? 2.8 : entry.kind === "mage" ? 2.5 : entry.kind === "hornet_sprite" ? 2.8 : entry.kind === "wind_griffin" ? 3.2 : entry.kind === "elite_slime_guard" ? 3.0 : entry.kind === "golem" ? 3.4 : 99;

    this.enemies.push({
      kind: entry.kind, def, affix, x: entry.x, y: entry.y, vx: 0, vy: 0,
      facing: -1,
      spawnGraceTimer: 0.48,
      hp: maxHp, maxHp, shield: startShield, hadBreakableShield: startShield > 0,
      enraged: false, slowTimer: 0, slowFactor: 0, vulnTimer: 0,
      igniteTimer: 0, igniteDps: 0, freezeGauge: 0, freezeTimer: 0, freezeImmunity: 0,
      shockTimer: 0, poisonStacks: [], bleedTimer: 0, bleedDps: 0, ailmentTick: 0.5,
      mimicLife: def.isMimic ? 20.0 : 0,
      atkTimer: 0.72, hitFlash: 0, wobble: 0, phase: Math.random() * Math.PI * 2,
      skillTimer: skillInit + Math.random() * 1.1,
      skillCount: 0,
      staggerTimer: 0,
      shieldStanceTimer: 0,
      windupTimer: 0,
      chargeState: null,
      leapState: null,
      airZ: def.isFlying ? (def.flyHeight || 30) : 0,
      airCycleTimer: def.isFlying ? ((def.airCooldown || 3.5) * (0.65 + Math.random() * 0.5)) : 0,
      landTimer: 0,
      groundedTimer: 0,
      bossSkillTimer: def.isKingSlime ? 3.0 : 3.2,
      bossPatternIdx: 0,
      bossReinforceIdx: 0
    });
  }

  triggerBubbleBurst(isLv5 = false) {
    this.healHero(isLv5 ? 20 : 12);
    if (isLv5) this.hero.grievousTimer = 0;
    this.effects.push({ type: "ring", x: this.hero.x, y: this.hero.y, radius: isLv5 ? 168 : 138, color: "#d48cff", life: 0.4, maxLife: 0.4 });
    const burstDmg = isLv5 ? 45 : 32;
    for (const e of [...this.enemies]) {
      if (Math.hypot(e.x - this.hero.x, e.y - this.hero.y) <= (isLv5 ? 175 : 150)) {
        this.damageEnemy(e, burstDmg, true, "#f0c4ff");
      }
    }
    SFX.playSynthesize();
  }

  spawnDebugEnemy(kind) {
    const def = GAME_DATA.ENEMIES[kind];
    if (!def) return false;
    const b = this.getArenaBounds();
    const x = Math.max(b.minX + 40, b.maxX - Math.max(36, def.radius * 0.9));
    const y = b.minY + (b.maxY - b.minY) * (0.32 + Math.random() * 0.36);
    this.spawnEnemyFromEntry({ kind, x, y, edgeX: this.width - 14, edgeY: y });
    this.waveTotalEnemies = Math.max(this.waveTotalEnemies || 0, this.enemies.length + this.spawnQueue.length);
    return true;
  }

  clearAllEnemies() {
    this.spawnQueue = [];
    for (const e of this.enemies) {
      this.killsThisRun++;
      this.effects.push({ type: "puff", x: e.x, y: e.y, color: "#fff8e7", radius: e.def.radius * 1.2, life: 0.35, maxLife: 0.35 });
    }
    this.enemies = [];
    this.enemyProjectiles = [];
  }

  update(dtRaw) {
    if (this.paused) return;
    if (dtRaw > 0) this.fps = this.fps * 0.9 + (1 / dtRaw) * 0.1;
    const dt = dtRaw * (this.inBattle ? this.speedMult : 1);
    this.time += dt;
    this.screenShake = Math.max(0, this.screenShake - dt * 18);
    if (this.bossIntro) { this.bossIntro.life -= dtRaw; if (this.bossIntro.life <= 0) this.bossIntro = null; }
    if (this.rallyFlag) {
      this.rallyFlag.life -= dt;
      this.rallyFlag.pop = Math.max(0, (this.rallyFlag.pop || 0) - dt * 5.5);
      if (this.rallyFlag.life <= 0) this.rallyFlag = null;
    }
    if (this.rallySprintTimer > 0) this.rallySprintTimer = Math.max(0, this.rallySprintTimer - dt);
    if (this.dodgeFrenzyTimer > 0) this.dodgeFrenzyTimer = Math.max(0, this.dodgeFrenzyTimer - dt);

    this.hero.hitFlash = Math.max(0, this.hero.hitFlash - dt * 4);
    this.hero.slashAnim = Math.max(0, this.hero.slashAnim - dt * 4.5);
    if (this.hero.overdriveTimer > 0) this.hero.overdriveTimer = Math.max(0, this.hero.overdriveTimer - dt);
    if (this.hero.whistleBuffTimer > 0) this.hero.whistleBuffTimer = Math.max(0, this.hero.whistleBuffTimer - dt);
    if (this.base.active) this.base.hitFlash = Math.max(0, this.base.hitFlash - dt * 4);

    this.updateHeroAI(dt);
    this.updateCompanionsAI(dt);
    this.updateOrbitBlades(dt);

    if (!this.inBattle) {
      this.stepArenaPhysics(dt);
      for (const item of this.board.items) item.charge = 0;
      this.updateEffectsAndNumbers(dt);
      return;
    }

    if (this.waveTimeLimit > 0) {
      this.waveTimeLeft = Math.max(0, this.waveTimeLeft - dt);
      if (this.waveTimeLeft <= 0 && (this.enemies.length > 0 || this.spawnQueue.length > 0)) {
        this.inBattle = false;
        if (this.callbacks.onDefeat) this.callbacks.onDefeat("timeout");
        return;
      }
    }

    this.waveTimer += dt;
    // Zero Dead-Air Trigger: if arena is completely cleared, pull next squad in promptly!
    if (this.enemies.length === 0 && this.spawnQueue.length > 0 && this.spawnQueue[0].time > this.waveTimer + 1.1) {
      const shift = this.spawnQueue[0].time - (this.waveTimer + 0.85);
      for (const entry of this.spawnQueue) entry.time -= shift;
    }
    while (this.spawnQueue.length > 0 && this.spawnQueue[0].time <= this.waveTimer) {
      this.spawnEnemyFromEntry(this.spawnQueue.shift());
    }

    this.updateHeroClassAbility(dt);

    const evHaste = 1 + (this.activeEventMod?.hasteBonus || 0);
    const dodgeHaste = this.dodgeFrenzyTimer > 0 ? 1.22 : 1.0;
    const rate = (this.hero.overdriveTimer > 0 ? 1.7 : (this.hero.whistleBuffTimer > 0 ? 1.25 : 1.0)) * evHaste * dodgeHaste;
    const minCastGap = this.hero.overdriveTimer > 0 ? 0.55 : 0.78;
    const stats = this.board.boardStats || this.board.evaluateBoard();
    for (const item of stats.activeSlimes) {
      const c = item.computed;
      if (!c || item.isFallen || (item.deflateTimer || 0) > 0) continue;
      item.castLockout = Math.max(0, (item.castLockout || 0) - dt);
      item.charge = Math.min(1.0, item.charge + (dt * rate) / c.cooldown);
      const comp = this.companions.find(x => x.uid === item.uid);
      if (comp) comp.closingIn = false;
      if (item.charge >= 1.0 && item.castLockout <= 0 && this.enemies.length > 0) {
        if (comp && comp.dead) continue;
        // v8.5 & v10.0 Melee Slimes MUST close into melee strike range (and wait for airborne foes to land/be grounded unless canHitAir!)
        if (c.attackStyle === "melee" && comp) {
          const tgt = this.findNearestEnemy(comp.x, comp.y, Boolean(c.canHitAir));
          if (!tgt) continue;
          if (!c.canHitAir && this.isEnemyAirborne(tgt)) {
            comp.closingIn = true;
            item.charge = 0.99;
            continue;
          }
          const strikeReach = (c.meleeRange || 64) + (tgt.def?.radius || 16) + 12;
          const dist = Math.hypot(tgt.x - comp.x, tgt.y - comp.y);
          if (dist > strikeReach) {
            comp.closingIn = true;
            item.charge = 0.99; // Hold full charge & sprint into melee!
            continue;
          }
        }
        item.charge = 0;
        item.castLockout = minCastGap;
        this.castShapeMorphedSkill(item);
      }
    }

    const heroDef = this.getHeroDef();
    const foodRate = heroDef.id === "hero_dango" ? 1.25 : 1.0;
    for (const food of stats.foodItems) {
      let t = (this.foodTimers.get(food.uid) || 0) + dt * foodRate;
      if (t >= (food.def.foodCooldown || 3.8)) {
        t = 0;
        this.healHero(food.def.foodHeal || 8);
        this.board.squishItem(food, 1.3, 0.72);
      }
      this.foodTimers.set(food.uid, t);
    }

    this.updateGroundZones(dt);
    // Spell Echo delayed repeat casts
    for (let i = this.pendingEchoes.length - 1; i >= 0; i--) {
      this.pendingEchoes[i].delay -= dt;
      if (this.pendingEchoes[i].delay <= 0) {
        const ec = this.pendingEchoes.splice(i, 1)[0];
        if (ec.item && !ec.item.isFallen && this.enemies.length > 0) {
          this.castShapeMorphedSkill(ec.item, true);
        }
      }
    }
    this.updateVortices(dt);
    this.updateBeams(dt);
    this.updateMeteorsAndTurrets(dt);
    this.updateMinesAndDecoys(dt);
    this.updateFieldDrops(dt);
    this.updateTelegraphs(dt);
    this.updateEnemies(dt);
    this.stepArenaPhysics(dt);
    this.updateProjectiles(dt);
    this.updateEffectsAndNumbers(dt);

    if (this.hero.hp <= 0) {
      this.inBattle = false;
      if (SFX.setBgmMood) SFX.setBgmMood("prep");
      if (this.callbacks.onDefeat) this.callbacks.onDefeat("hero");
    } else if (this.base.active && this.base.hp <= 0) {
      this.inBattle = false;
      if (SFX.setBgmMood) SFX.setBgmMood("prep");
      if (this.callbacks.onDefeat) this.callbacks.onDefeat("base");
    } else if (this.spawnQueue.length === 0 && this.enemies.length === 0) {
      this.inBattle = false;
      this.rallyFlag = null;
      if (window.PhaserFX) window.PhaserFX.emitWaveCleared();
      // Auto-collect any remaining Slime Shape Eggs left on the battlefield at wave clear!
      for (const d of this.fieldDrops) {
        if (d.kind === "slime_egg" && d.slimeDef && this.callbacks.onFieldSlimeDrop) {
          this.callbacks.onFieldSlimeDrop(d.slimeDef, d.shapeCells);
        }
      }
      this.fieldDrops = [];
      if (SFX.setBgmMood) SFX.setBgmMood("prep");
      // Compute Last-Wave MVP Crown & Damage Share!
      let totalWaveDmg = 0;
      let mvpUid = null;
      let bestDmg = 0;
      for (const [uid, d] of this.waveDamageByUid.entries()) {
        totalWaveDmg += d;
        if (d > bestDmg) { bestDmg = d; mvpUid = uid; }
      }
      this.board.mvpUid = mvpUid;
      for (const it of this.board.items) {
        it.isFallen = false;
        const d = this.waveDamageByUid.get(it.uid) || 0;
        it.lastWaveDmgShare = totalWaveDmg > 0 ? Math.round((d / totalWaveDmg) * 100) : 0;
      }
      for (const c of this.companions) {
        if (c.dead) { c.wasFallenPrevWave = true; c.dead = false; }
      }
      if (this.callbacks.onWaveCleared) this.callbacks.onWaveCleared(this.activeEventMod);
    }
  }

  castShapeMorphedSkill(item, isEcho = false) {
    this._activeCastUid = item.uid;
    this._activeCastItem = item;
    const c = item.computed;
    const comp = this.companions.find(x => x.uid === item.uid);
    if (comp && comp.dead) return;
    const sx = comp ? comp.x : this.hero.x;
    const sy = comp ? comp.y : this.hero.y;
    if (comp) comp.castPop = 1.0;

    const evDmgMult = 1 + (this.activeEventMod?.slimeDmgBonus || 0);
    const dmgVal = Math.max(4, Math.round(c.finalDamage * evDmgMult * (isEcho ? 0.75 : 1.0)));
    const morphs = c.morphs || [];
    const kbMult = c.kbMult || 1.0;
    const hasHoming = morphs.includes("homing");
    const hasFork = morphs.includes("fork");
    if (!isEcho && morphs.includes("echo") && this.pendingEchoes.length < 10) {
      this.pendingEchoes.push({ delay: 0.24, item });
    }

    item.castCount = (item.castCount || 0) + 1;
    const isPressureBurst = c.pressure >= 75 && item.castCount % 3 === 0;
    this.board.fireRecoil(item, isPressureBurst);

    if (this.hero.overdriveTimer <= 0) {
      this.hero.awakening = Math.min(100, this.hero.awakening + (c.pressure >= 40 ? 12 : 7));
      if (this.hero.awakening >= 100) {
        this.hero.awakening = 0;
        this.hero.overdriveTimer = 3.5;
        this.screenShake = 5;
        this.effects.push({ type: "ring", x: this.hero.x, y: this.hero.y, radius: 130, color: "#ffd95a", life: 0.5, maxLife: 0.5 });
        this.floatingNums.push({ x: this.hero.x, y: this.hero.y - 42, text: "✦ 果凍大共振！", color: "#ffe46b", scale: 1.3, life: 1.2 });
        SFX.playSynthesize();
      }
    }

    this.effects.push({ type: "bridge", x1: this.width, y1: sy, x2: sx, y2: sy, color: item.def.accent || "#ffe985", life: 0.16, maxLife: 0.16 });
    if (c.heal > 0) this.healHero(c.heal);

    const target = this.findNearestEnemy(sx, sy, Boolean(c.canHitAir));
    if (!target) return;
    if (comp) comp.facing = target.x >= sx ? 1 : -1;

    SFX.playCast(item.def.element);

    // v10.0 Mythic Rainbow Slime Signature: Homing Prismatic Air+Ground Orbs + Random Dual Ailments!
    if (item.def.isRainbow) {
      const count = Math.max(2, c.projectiles || 2);
      const baseAng = Math.atan2(target.y - sy, target.x - sx);
      const rainbowPalette = ["#ff6b9d", "#ffd166", "#66e0a3", "#5ec4ff", "#b88cff"];
      for (let i = 0; i < count; i++) {
        const ang = baseAng + (i - (count - 1) / 2) * 0.28;
        this.projectiles.push({
          sourceUid: item.uid, sourceItem: item,
          x: sx, y: sy, vx: Math.cos(ang) * 305, vy: Math.sin(ang) * 305,
          dmg: dmgVal, crit: c.crit + 0.12, aoe: Math.max(44, c.aoe || 54), slow: 0.3,
          pierceLeft: 1, bouncesLeft: c.bounces || 1, homing: true, canHitAir: true, isRainbowProj: true,
          forkLeft: hasFork ? 1 : 0, knockback: Math.round(145 * kbMult),
          color: rainbowPalette[(i + Math.floor(this.time * 4)) % rainbowPalette.length],
          accent: "#ffffff", radius: 10, life: 2.4, hitSet: new Set()
        });
      }
      this.effects.push({ type: "ring", x: sx, y: sy, radius: 56, color: "#ff9ce3", life: 0.32, maxLife: 0.32 });
      return;
    }

    // Morph Gem: Nova triggers 8-way 360° Elemental Nova radiating from 22px outside target (prevents point-blank Boss shotgunning!)
    if (morphs.includes("nova")) {
      for (let i = 0; i < 8; i++) {
        const ang = (Math.PI * 2 * i) / 8 + this.time;
        this.projectiles.push({
          x: target.x + Math.cos(ang) * 22, y: target.y + Math.sin(ang) * 22,
          vx: Math.cos(ang) * 235, vy: Math.sin(ang) * 235,
          dmg: Math.round(dmgVal * 0.36), crit: c.crit, aoe: 0, slow: c.slow,
          pierceLeft: 0, bouncesLeft: c.bounces > 0 ? 2 : 0, homing: false,
          color: item.def.color, accent: item.def.accent, radius: 7.5, life: 1.1, hitSet: new Set([target])
        });
      }
    }

    if (c.hasSword) {
      const ang = Math.atan2(target.y - sy, target.x - sx);
      if (c.attackStyle === "melee") {
        // Close-range fiery/elemental sword cleave arc!
        this.effects.push({ type: "slash", x: sx + Math.cos(ang) * 26, y: sy + Math.sin(ang) * 18, facing: target.x >= sx ? 1 : -1, life: 0.22, maxLife: 0.22 });
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - target.x, e.y - target.y) <= 52 + e.def.radius) {
            this.damageEnemy(e, Math.round(dmgVal * 0.45), false, item.def.accent);
          }
        }
      } else {
        this.projectiles.push({
          x: sx, y: sy, vx: Math.cos(ang) * 320, vy: Math.sin(ang) * 320,
          dmg: Math.round(dmgVal * 0.48), crit: c.crit, aoe: 20, slow: 0,
          pierceLeft: 1, bouncesLeft: 0, homing: false,
          color: item.def.accent, accent: "#ffffff", radius: 10, life: 1.0, hitSet: new Set()
        });
      }
    }

    // 7 Named Evolution Recipe Signature Triggers!
    if (c.evolvedRecipeId === "recipe_flame_blade") {
      const baseAng = Math.atan2(target.y - sy, target.x - sx);
      for (const offset of [-0.22, 0.22]) {
        const ang = baseAng + offset;
        this.projectiles.push({
          x: sx, y: sy, vx: Math.cos(ang) * 350, vy: Math.sin(ang) * 350,
          dmg: Math.round(dmgVal * 0.65), crit: c.crit, aoe: 36, slow: 0,
          pierceLeft: 2, bouncesLeft: 0, homing: false,
          color: "#ff6a2e", accent: "#ffe885", radius: 10.5, life: 1.25, hitSet: new Set()
        });
      }
    } else if (c.evolvedRecipeId === "recipe_feast_jelly") {
      this.effects.push({ type: "ring", x: this.hero.x, y: this.hero.y, radius: 105, color: "#8be068", life: 0.36, maxLife: 0.36 });
      for (const e of [...this.enemies]) {
        if (Math.hypot(e.x - this.hero.x, e.y - this.hero.y) <= 112) this.damageEnemy(e, Math.round(dmgVal * 0.85), false, "#d4ff9c");
      }
    } else if (c.evolvedRecipeId === "recipe_prism_frost") {
      const baseAng = Math.atan2(target.y - sy, target.x - sx);
      for (let i = -2; i <= 2; i++) {
        const ang = baseAng + i * 0.22;
        this.projectiles.push({
          x: sx, y: sy, vx: Math.cos(ang) * 310, vy: Math.sin(ang) * 310,
          dmg: Math.round(dmgVal * 0.6), crit: c.crit, aoe: 22, slow: 0.55,
          pierceLeft: 1, bouncesLeft: c.bounces, homing: false,
          color: "#6ad1ff", accent: "#ffb3d9", radius: 8.5, life: 1.8, hitSet: new Set()
        });
      }
    } else if (c.evolvedRecipeId === "recipe_steam_burst") {
      this.effects.push({ type: "ring", x: target.x, y: target.y, radius: 108, color: "#d4f0ff", life: 0.38, maxLife: 0.38 });
      for (const e of [...this.enemies]) {
        if (Math.hypot(e.x - target.x, e.y - target.y) <= 112) {
          e.slowTimer = 2.6; e.slowFactor = 0.5;
          this.damageEnemy(e, Math.round(dmgVal * 0.8), false, "#fff0c2");
        }
      }
    } else if (c.evolvedRecipeId === "recipe_thunder_pinball" || c.evolvedRecipeId === "recipe_storm_cloud") {
      const hops = c.evolvedRecipeId === "recipe_storm_cloud" ? 3 : 2;
      const chainTargets = [target];
      let cur = target;
      for (let j = 0; j < hops; j++) {
        let best = null, bestD = 195;
        for (const cand of this.enemies) {
          if (chainTargets.includes(cand)) continue;
          const d = Math.hypot(cand.x - cur.x, cand.y - cur.y);
          if (d < bestD) { bestD = d; best = cand; }
        }
        if (best) { chainTargets.push(best); cur = best; }
      }
      let lx = sx, ly = sy;
      for (const t of chainTargets) {
        this.damageEnemy(t, Math.round(dmgVal * 0.58), false, "#ffe869");
        this.effects.push({ type: "lightning", x1: lx, y1: ly, x2: t.x, y2: t.y, life: 0.18, maxLife: 0.18 });
        lx = t.x; ly = t.y;
      }
    } else if (c.evolvedRecipeId === "recipe_swamp_singularity") {
      this.groundZones.push({
        x: target.x, y: target.y, radius: Math.max(66, c.aoe * 0.85), dmg: Math.round(dmgVal * 0.55), tickTimer: 0.12, life: 4.0, maxLife: 4.0, physKind: "vortex"
      });
    } else if (c.evolvedRecipeId === "recipe_plasma_cannon") {
      const ang = Math.atan2(target.y - sy, target.x - sx);
      this.projectiles.push({
        x: sx, y: sy, vx: Math.cos(ang) * 350, vy: Math.sin(ang) * 350,
        dmg: Math.round(dmgVal * 1.15), crit: c.crit + 0.12, aoe: 66, slow: 0,
        pierceLeft: 3, bouncesLeft: 0, homing: false, knockback: 340,
        color: "#ff6a33", accent: "#ffe45e", radius: 13, life: 1.9, hitSet: new Set()
      });
    } else if (c.evolvedRecipeId === "recipe_royal_honey") {
      this.healHero(Math.max(10, Math.round(dmgVal * 0.35)));
      this.groundZones.push({
        x: target.x, y: target.y, radius: Math.max(76, c.aoe || 72), dmg: Math.round(dmgVal * 0.4), tickTimer: 0.15, life: 4.5, maxLife: 4.5, physKind: "caramel", color: "#f5b841"
      });
    } else if (c.evolvedRecipeId === "recipe_typhoon_king") {
      // v5.4 Tier 3 Royal: Typhoon Elemental King (giant steam-frost vortex + 4-hop chain thunder)
      this.effects.push({ type: "ring", x: target.x, y: target.y, radius: 138, color: "#8ce0ff", life: 0.44, maxLife: 0.44 });
      if (this.physics) this.physics.applyRadialImpulse(this.enemies, target.x, target.y, 145, 290);
      for (const e of [...this.enemies]) {
        if (Math.hypot(e.x - target.x, e.y - target.y) <= 140) {
          e.slowTimer = 3.0; e.slowFactor = 0.55;
          this.damageEnemy(e, Math.round(dmgVal * 0.85), false, "#d4f5ff", true);
        }
      }
      const chainTargets = [target];
      let cur = target;
      for (let j = 0; j < 4; j++) {
        let best = null, bestD = 220;
        for (const cand of this.enemies) {
          if (chainTargets.includes(cand)) continue;
          const d = Math.hypot(cand.x - cur.x, cand.y - cur.y);
          if (d < bestD) { bestD = d; best = cand; }
        }
        if (best) { chainTargets.push(best); cur = best; }
      }
      let lx = sx, ly = sy;
      for (const t of chainTargets) {
        this.damageEnemy(t, Math.round(dmgVal * 0.62), false, "#ffe869");
        this.effects.push({ type: "lightning", x1: lx, y1: ly, x2: t.x, y2: t.y, color: "#ffe869", life: 0.22, maxLife: 0.22 });
        lx = t.x; ly = t.y;
      }
    } else if (c.evolvedRecipeId === "recipe_forge_titan") {
      // v5.4 Tier 3 Royal: Forge Titan (twin giant flame waves + earthshattering magma slam)
      const baseAng = Math.atan2(target.y - sy, target.x - sx);
      for (const off of [-0.2, 0.2]) {
        const ang = baseAng + off;
        this.projectiles.push({
          sourceUid: item.uid, sourceItem: item,
          x: sx, y: sy, vx: Math.cos(ang) * 340, vy: Math.sin(ang) * 340,
          dmg: Math.round(dmgVal * 0.85), crit: c.crit + 0.1, aoe: 58, slow: 0,
          pierceLeft: 3, bouncesLeft: 0, homing: false, knockback: 360,
          color: "#d93b1c", accent: "#ffd166", radius: 13.5, life: 1.5, hitSet: new Set()
        });
      }
      this.effects.push({ type: "ring", x: target.x, y: target.y, radius: 118, color: "#ff6a2e", life: 0.38, maxLife: 0.38 });
      if (this.physics) this.physics.applyRadialImpulse(this.enemies, target.x, target.y, 128, 380);
    } else if (c.evolvedRecipeId === "recipe_abundance_queen") {
      // v5.4 Tier 3 Royal: Golden Abundance Queen (massive healing sanctuary + radial shockwave)
      this.healHero(Math.max(16, Math.round(dmgVal * 0.45)));
      this.effects.push({ type: "ring", x: this.hero.x, y: this.hero.y, radius: 128, color: "#f2c94c", life: 0.42, maxLife: 0.42 });
      this.groundZones.push({
        x: target.x, y: target.y, radius: Math.max(96, (c.aoe || 72) * 1.2), dmg: Math.round(dmgVal * 0.55), tickTimer: 0.14, life: 5.0, maxLife: 5.0, physKind: "caramel", color: "#f2b830"
      });
    } else if (c.evolvedRecipeId === "recipe_void_prism") {
      // v5.4 Tier 3 Royal: Void Prism Overlord (acid vortex + 6 bouncing prism orbs)
      this.groundZones.push({
        x: target.x, y: target.y, radius: Math.max(82, c.aoe || 76), dmg: Math.round(dmgVal * 0.6), tickTimer: 0.14, life: 4.5, maxLife: 4.5, physKind: "vortex", color: "#6b47c9"
      });
      for (let i = 0; i < 6; i++) {
        const ang = (Math.PI * 2 * i) / 6 + this.time;
        this.projectiles.push({
          sourceUid: item.uid, sourceItem: item,
          x: sx, y: sy, vx: Math.cos(ang) * 295, vy: Math.sin(ang) * 295,
          dmg: Math.round(dmgVal * 0.52), crit: c.crit, aoe: 24, slow: 0,
          pierceLeft: 0, bouncesLeft: 4, homing: false,
          color: "#a874f2", accent: "#f3d9ff", radius: 9, life: 2.4, hitSet: new Set()
        });
      }
    } else if (c.evolvedRecipeId === "recipe_perpetual_pinball") {
      // v5.4 Tier 3 Royal: Perpetual Pinball Automaton (3 high-speed bouncing thunder orbs + chain)
      const baseAng = Math.atan2(target.y - sy, target.x - sx);
      for (const off of [-0.26, 0, 0.26]) {
        const ang = baseAng + off;
        this.projectiles.push({
          sourceUid: item.uid, sourceItem: item,
          x: sx, y: sy, vx: Math.cos(ang) * 355, vy: Math.sin(ang) * 355,
          dmg: Math.round(dmgVal * 0.68), crit: c.crit, aoe: 26, slow: 0,
          pierceLeft: 0, bouncesLeft: 6, homing: false, knockback: 185,
          color: "#f5a623", accent: "#78ffe0", radius: 9.5, life: 3.0, hitSet: new Set()
        });
      }
    }

    // v11.5 Card Lv.3 / Lv.5 Cast-Trigger Passives (Shield, Team Charge, Lava Pool, Pinball Shockwave)
    if (c.castShield > 0) {
      this.hero.shield += c.castShield;
    }
    if (c.teamCharge > 0 && this.board?.items) {
      for (const ally of this.board.items) {
        if (ally.def?.category === "active" && !ally.isFallen && !(ally.deflateTimer > 0) && ally.uid !== item.uid) {
          ally.charge = Math.min(0.98, (ally.charge || 0) + c.teamCharge);
        }
      }
    }
    if (c.hasLavaPool && this.groundZones.length < 10) {
      this.groundZones.push({
        x: target.x, y: target.y, radius: Math.max(46, (c.aoe || 52) * 0.85),
        dmg: Math.max(6, Math.round(dmgVal * 0.32)), tickTimer: 0.25, life: 3.0, maxLife: 3.0,
        color: "#ff6b35"
      });
    }
    if (c.pinballNova) {
      this.effects.push({ type: "ring", x: target.x, y: target.y, radius: 74, color: "#ffe066", life: 0.3, maxLife: 0.3 });
      for (const e of [...this.enemies]) {
        if (Math.hypot(e.x - target.x, e.y - target.y) <= 76) {
          this.damageEnemy(e, Math.round(dmgVal * 0.35), false, "#ffe066", true);
        }
      }
    }

    // v12.0 Evolution Tree T2/T3 Signature Skills (Meteors, Blizzard, Ice Shatter, Stun, World-Tree Revive!)
    if (c.evoMeteorCount > 0) {
      for (let m = 0; m < c.evoMeteorCount; m++) {
        const tx = target.x + (m === 0 ? 0 : (Math.random() - 0.5) * 110);
        const ty = target.y + (m === 0 ? 0 : (Math.random() - 0.5) * 75);
        this.meteors.push({
          sourceUid: item.uid, sourceItem: item,
          x: tx, y: ty, radius: Math.max(58, (c.aoe || 54)),
          dmg: Math.round(dmgVal * 0.72), crit: c.crit, kb: Math.round(240 * kbMult),
          color: item.evoColor || item.def.color, accent: item.evoAccent || "#ffe066",
          life: 0.42 + m * 0.14, maxLife: 0.42 + m * 0.14
        });
      }
    }
    if (c.evoBlizzard) {
      this.effects.push({ type: "ring", x: target.x, y: target.y, radius: 165, color: "#9ee8ff", life: 0.48, maxLife: 0.48 });
      for (const e of [...this.enemies]) {
        if (Math.hypot(e.x - target.x, e.y - target.y) <= 175) {
          e.slowTimer = Math.max(e.slowTimer, 3.0); e.slowFactor = Math.max(e.slowFactor, 0.55);
          if (e.def?.isFlying) this.groundEnemy(e, 5.0);
          this.damageEnemy(e, Math.round(dmgVal * 0.42), false, "#dff6ff", true);
        }
      }
    } else if (c.evoShatterIce) {
      for (let si = 0; si < 4; si++) {
        const ang = (Math.PI * 2 * si) / 4 + 0.4;
        this.projectiles.push({
          sourceUid: item.uid, sourceItem: item,
          x: target.x, y: target.y, vx: Math.cos(ang) * 260, vy: Math.sin(ang) * 260,
          dmg: Math.round(dmgVal * 0.36), crit: c.crit, aoe: 0, slow: 0.35,
          pierceLeft: 1, bouncesLeft: 0, homing: false, color: "#7ce8ff", accent: "#ffffff", radius: 6, life: 0.7, hitSet: new Set([target])
        });
      }
    }
    if (c.evoStunDur > 0 && !target.def?.isBoss) {
      target.stunTimer = Math.max(target.stunTimer || 0, c.evoStunDur);
    }
    if (c.evoReviveOnce && !this.reviveUsedThisWave) {
      const fallen = this.companions.find(ally => ally.dead);
      if (fallen) {
        this.reviveUsedThisWave = true;
        fallen.dead = false;
        fallen.hp = Math.round(fallen.maxHp * 0.70);
        fallen.item.isFallen = false;
        this.effects.push({ type: "ring", x: fallen.x, y: fallen.y, radius: 52, color: "#95f078", life: 0.45, maxLife: 0.45 });
        this.floatingNums.push({ x: fallen.x, y: fallen.y - 28, text: "🌳 聖樹復活!", color: "#a8ff8a", scale: 1.2, life: 1.2 });
        SFX.playSynthesize();
      }
    }

    // Idea B: Watercolor Color-Bleed Adjacency Reactions (Dedicated Battlefield VFX + Micro-SFX)
    const bleeds = c.bleedKinds || [];
    const bleedDmgBase = Math.round(dmgVal * (c.bleedMult || 1.0));
    const canSpawnFx = this.effects.length < 140;
    if (bleeds.includes("steam")) {
      if (SFX.playBleed) SFX.playBleed("steam");
      if (this.physicsFields.length < 8) {
        this.physicsFields.push({ kind: "steam_push", x: target.x, y: target.y, radius: 96, strength: 250, life: 0.75, maxLife: 0.75 });
      }
      this.effects.push({ type: "ring", x: target.x, y: target.y, radius: 92, color: "#d4f0ff", life: 0.34, maxLife: 0.34 });
      if (canSpawnFx) {
        for (let k = 0; k < 5; k++) {
          const a = (Math.PI * 2 * k) / 5 + Math.random() * 0.4;
          this.effects.push({
            type: "mist", x: target.x + Math.cos(a) * 16, y: target.y + Math.sin(a) * 14,
            vx: Math.cos(a) * 28, vy: -22 + Math.sin(a) * 14,
            radius: 16 + Math.random() * 8, color: "#e8f6ff", life: 0.55, maxLife: 0.55
          });
        }
      }
      for (const e of [...this.enemies]) {
        if (Math.hypot(e.x - target.x, e.y - target.y) <= 95) {
          e.slowTimer = Math.max(e.slowTimer, 2.0); e.slowFactor = Math.max(e.slowFactor, 0.36);
          this.damageEnemy(e, Math.round(bleedDmgBase * 0.26), false, "#e8f8ff", true);
        }
      }
    }
    if (bleeds.includes("superconduct")) {
      if (SFX.playBleed) SFX.playBleed("superconduct");
      const chainTargets = [target];
      let cur = target;
      for (let j = 0; j < 2; j++) {
        let best = null, bestD = 175;
        for (const cand of this.enemies) {
          if (chainTargets.includes(cand)) continue;
          const d = Math.hypot(cand.x - cur.x, cand.y - cur.y);
          if (d < bestD) { bestD = d; best = cand; }
        }
        if (best) { chainTargets.push(best); cur = best; }
      }
      let lx = sx, ly = sy;
      for (const t of chainTargets) {
        this.damageEnemy(t, Math.round(dmgVal * 0.24), false, "#7fe8ff");
        this.effects.push({ type: "lightning", x1: lx, y1: ly, x2: t.x, y2: t.y, color: "#78ffe0", life: 0.18, maxLife: 0.18 });
        if (canSpawnFx) {
          for (let k = 0; k < 3; k++) {
            const a = Math.random() * Math.PI * 2;
            const spd = 45 + Math.random() * 55;
            this.effects.push({
              type: "spark", x: t.x, y: t.y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
              radius: 3.8, color: k % 2 === 0 ? "#78ffe0" : "#d8f8ff", life: 0.28, maxLife: 0.28
            });
          }
        }
        lx = t.x; ly = t.y;
      }
    }
    if (bleeds.includes("caramel")) {
      if (!item.lastCaramelAt || this.time - item.lastCaramelAt >= 2.4) {
        item.lastCaramelAt = this.time;
        if (SFX.playBleed) SFX.playBleed("caramel");
        this.healHero(Math.min(5, Math.max(2, Math.round(2 + dmgVal * 0.04))));
        this.effects.push({ type: "ring", x: this.hero.x, y: this.hero.y, radius: 42, color: "#ffbe6b", life: 0.34, maxLife: 0.34 });
        if (canSpawnFx) {
          const dx = this.hero.x - sx, dy = this.hero.y - sy;
          for (let k = 0; k < 4; k++) {
            this.effects.push({
              type: "droplet", x: sx + (Math.random() - 0.5) * 14, y: sy + (Math.random() - 0.5) * 14,
              vx: dx * 1.9 + (Math.random() - 0.5) * 30, vy: dy * 1.9 - 20 + (Math.random() - 0.5) * 24,
              radius: 4.5, color: k % 2 === 0 ? "#ffbe6b" : "#ffe699", life: 0.42, maxLife: 0.42
            });
          }
        }
      }
    }
    if (bleeds.includes("prism")) {
      if (SFX.playBleed) SFX.playBleed("prism");
      const ang = Math.atan2(target.y - sy, target.x - sx);
      this.projectiles.push({
        x: sx, y: sy, vx: Math.cos(ang) * 255, vy: Math.sin(ang) * 255,
        dmg: Math.round(dmgVal * 0.30), crit: c.crit, aoe: 18, slow: 0,
        pierceLeft: 1, bouncesLeft: 0, homing: true,
        color: "#e6a8ff", accent: "#fff3b0", radius: 7.5, life: 1.8, hitSet: new Set()
      });
      if (canSpawnFx) {
        const prismColors = ["#ff9ce3", "#9ce6ff", "#ffe885", "#c8a2ff"];
        for (let k = 0; k < 4; k++) {
          const a = ang + (Math.random() - 0.5) * 1.1;
          const spd = 55 + Math.random() * 65;
          this.effects.push({
            type: "spark", x: sx, y: sy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
            radius: 4.2, color: prismColors[k], life: 0.34, maxLife: 0.34
          });
        }
      }
    }
    if (bleeds.includes("plasma")) {
      if (SFX.playBleed) SFX.playBleed("plasma");
      this.effects.push({ type: "ring", x: target.x, y: target.y, radius: 92, color: "#ff8c42", life: 0.32, maxLife: 0.32 });
      if (this.physics) this.physics.applyRadialImpulse(this.enemies, target.x, target.y, 102, 210);
      for (const e of [...this.enemies]) {
        if (Math.hypot(e.x - target.x, e.y - target.y) <= 92) {
          this.damageEnemy(e, Math.round(dmgVal * 0.28), false, "#ffbe6b", true);
        }
      }
      if (canSpawnFx) {
        for (let k = 0; k < 5; k++) {
          const a = (Math.PI * 2 * k) / 5 + Math.random() * 0.3;
          this.effects.push({
            type: "spark", x: target.x, y: target.y, vx: Math.cos(a) * 90, vy: Math.sin(a) * 90,
            radius: 4.5, color: k % 2 === 0 ? "#ff8c42" : "#ffe878", life: 0.3, maxLife: 0.3
          });
        }
      }
    }
    if (bleeds.includes("overgrowth")) {
      if (SFX.playBleed) SFX.playBleed("overgrowth");
      this.effects.push({ type: "ring", x: target.x, y: target.y, radius: 84, color: "#b8ff6b", life: 0.34, maxLife: 0.34 });
      for (const e of [...this.enemies]) {
        if (Math.hypot(e.x - target.x, e.y - target.y) <= 86) {
          e.vulnTimer = Math.max(e.vulnTimer || 0, 2.4);
          this.damageEnemy(e, Math.round(dmgVal * 0.24), false, "#c8ff82", true);
        }
      }
      if (canSpawnFx) {
        for (let k = 0; k < 4; k++) {
          const a = Math.random() * Math.PI * 2;
          this.effects.push({
            type: "droplet", x: target.x, y: target.y, vx: Math.cos(a) * 55, vy: Math.sin(a) * 55 - 15,
            radius: 4.2, color: k % 2 === 0 ? "#a4f056" : "#fff080", life: 0.36, maxLife: 0.36
          });
        }
      }
    }
    if (bleeds.includes("blend") && bleeds.length === 1) {
      if (SFX.playBleed) SFX.playBleed("blend");
      if (canSpawnFx) {
        for (let k = 0; k < 3; k++) {
          const a = Math.random() * Math.PI * 2;
          this.effects.push({
            type: "spark", x: target.x, y: target.y, vx: Math.cos(a) * 42, vy: Math.sin(a) * 42,
            radius: 3.6, color: "#fff2a8", life: 0.3, maxLife: 0.3
          });
        }
      }
    }

    // High-Pressure Pop & Deflate (200% Giant Burst -> shorter nap for higher tiers!)
    if (isPressureBurst) {
      this.screenShake = 6;
      if (window.PhaserFX) window.PhaserFX.emitMegaBurst(sx, sy, item.def.color);
      const tierCfg = (GAME_DATA.TIER_CONFIG && GAME_DATA.TIER_CONFIG[item.tier || 1]) || { deflateDur: 2.0 };
      const finalDeflateDur = Math.max(0.65, (tierCfg.deflateDur || 2.0) * (c.deflateMult || 1.0));
      if (this.board.triggerDeflate) this.board.triggerDeflate(item, finalDeflateDur);
      this.effects.push({ type: "ring", x: sx, y: sy, radius: 118, color: item.def.color, life: 0.42, maxLife: 0.42 });
      this.effects.push({ type: "ring", x: sx, y: sy, radius: 74, color: "#fff3c4", life: 0.3, maxLife: 0.3 });
      if (canSpawnFx) {
        for (let k = 0; k < 8; k++) {
          const a = (Math.PI * 2 * k) / 8 + Math.random() * 0.25;
          const spd = 85 + Math.random() * 65;
          this.effects.push({
            type: "droplet", x: sx, y: sy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
            radius: 5.2, color: k % 2 === 0 ? item.def.color : (item.def.accent || "#fff3c4"),
            life: 0.4, maxLife: 0.4
          });
        }
      }
      if (this.physics) this.physics.applyRadialImpulse(this.enemies, sx, sy, 132, 320);
      for (const e of [...this.enemies]) {
        if (Math.hypot(e.x - sx, e.y - sy) <= 116) this.damageEnemy(e, Math.round(dmgVal * 1.65), true, item.def.accent, true);
      }
    }

    const shape = c.shapeType;

    // === v4.9 TRUE SKILL-MORPHING GEMS (Rewrite attack form completely!) ===

    // A. Meteor Fall Morph (☄️): Delayed giant sky-fall impact + shockwave + heavy knockback!
    if (morphs.includes("meteor")) {
      const mCount = morphs.includes("split") ? 2 : 1;
      for (let i = 0; i < mCount; i++) {
        const tx = target.x + (i > 0 ? (Math.random() - 0.5) * 90 : 0);
        const ty = target.y + (i > 0 ? (Math.random() - 0.5) * 70 : 0);
        this.meteors.push({
          sourceUid: item.uid, sourceItem: item,
          x: tx, y: ty, radius: Math.max(64, (c.aoe || 58) * 1.15),
          dmg: Math.round(dmgVal * 1.45), crit: c.crit, kb: Math.round(310 * kbMult),
          color: item.def.color, accent: item.def.accent || "#ffe699",
          life: 0.55 + i * 0.16, maxLife: 0.55 + i * 0.16
        });
      }
      return;
    }

    // B. Jelly Turret Morph (🗼): Deploy autonomous elemental totem on the battlefield!
    if (morphs.includes("turret")) {
      const b = this.getArenaBounds();
      const tx = Math.max(b.minX + 26, Math.min(b.maxX - 26, sx + (Math.random() - 0.5) * 64));
      const ty = Math.max(b.minY + 26, Math.min(b.maxY - 26, sy + (Math.random() - 0.5) * 54));
      if (this.turrets.length >= 3) this.turrets.shift();
      this.turrets.push({
        sourceUid: item.uid, sourceItem: item,
        x: tx, y: ty, dmg: Math.max(6, Math.round(dmgVal * 0.52)), crit: c.crit,
        aoe: Math.round((c.aoe || 0) * 0.5), slow: c.slow, bounces: c.bounces,
        homing: hasHoming, fork: hasFork, kb: Math.round(115 * kbMult),
        color: item.def.color, accent: item.def.accent || "#ffffff",
        fireTimer: 0.2, life: 6.5, maxLife: 6.5, squish: 1.0
      });
      this.effects.push({ type: "ring", x: tx, y: ty, radius: 34, color: item.def.color, life: 0.3, maxLife: 0.3 });
      return;
    }

    // C. Boomerang Morph (🪃): Piercing outbound + returning crescent boomerang!
    if (morphs.includes("boomerang")) {
      const bCount = morphs.includes("split") ? 3 : 1;
      const baseAng = Math.atan2(target.y - sy, target.x - sx);
      for (let i = 0; i < bCount; i++) {
        const ang = baseAng + (i - (bCount - 1) / 2) * 0.34;
        this.projectiles.push({
          sourceUid: item.uid, sourceItem: item,
          x: sx, y: sy, vx: Math.cos(ang) * 320, vy: Math.sin(ang) * 320,
          dmg: Math.round(dmgVal * 0.85), crit: c.crit, aoe: 0, slow: c.slow,
          pierceLeft: 99, bouncesLeft: 0, homing: false, forkLeft: 0,
          isBoomerang: true, age: 0, returnTime: 0.44, turned: false, ownerComp: comp || null,
          knockback: Math.round(145 * kbMult),
          color: item.def.color, accent: item.def.accent, radius: 11, life: 2.2, hitSet: new Set()
        });
      }
      return;
    }

    // D. Blast Mine Morph (💣): Scatter 3 elemental proximity mines around the arena!
    if (morphs.includes("mine")) {
      const mCount = morphs.includes("split") ? 5 : 3;
      const b = this.getArenaBounds();
      for (let i = 0; i < mCount; i++) {
        const ang = (Math.PI * 2 * i) / mCount + Math.random() * 0.4;
        const dist = 34 + Math.random() * 58;
        const mx = Math.max(b.minX + 18, Math.min(b.maxX - 18, (sx + target.x) * 0.5 + Math.cos(ang) * dist));
        const my = Math.max(b.minY + 18, Math.min(b.maxY - 18, (sy + target.y) * 0.5 + Math.sin(ang) * dist));
        if (this.mines.length < 14) {
          this.mines.push({
            x: mx, y: my, dmg: Math.round(dmgVal * 0.82), radius: Math.max(58, (c.aoe || 54)),
            kb: Math.round(250 * kbMult), color: item.def.color, accent: item.def.accent, life: 10.0
          });
        }
      }
      return;
    }

    // E. Spiral Vortex Morph (🌪️): 6 sweeping spiral-curve galaxy projectiles!
    if (morphs.includes("spiral")) {
      const sCount = morphs.includes("split") ? 8 : 6;
      const baseAng = this.time * 2.5;
      for (let i = 0; i < sCount; i++) {
        const ang = baseAng + (Math.PI * 2 * i) / sCount;
        this.projectiles.push({
          sourceUid: item.uid, sourceItem: item,
          x: sx, y: sy, vx: Math.cos(ang) * 230, vy: Math.sin(ang) * 230,
          dmg: Math.round(dmgVal * 0.62), crit: c.crit, aoe: 22, slow: c.slow,
          pierceLeft: 2, bouncesLeft: c.bounces, homing: false, forkLeft: hasFork ? 1 : 0,
          spiralRate: 2.6, knockback: Math.round(130 * kbMult),
          color: item.def.color, accent: item.def.accent, radius: 8.5, life: 2.1, hitSet: new Set()
        });
      }
      return;
    }

    // 1. Idea A Stretched (1x3 / 1x4) OR Beam Conversion Morph (🔦): Piercing Long-Range Jet
    if (shape === "beam" || morphs.includes("beam_conv")) {
      const baseAng = Math.atan2(target.y - sy, target.x - sx);
      const offsets = morphs.includes("split") ? [-0.18, 0.18] : [0];
      for (const off of offsets) {
        this.beams.push({
          casterUid: comp ? comp.uid : -1,
          sx, sy, angle: baseAng + off, sweepRate: 0.26,
          length: 300, width: 18, kb: Math.round(145 * kbMult),
          color: item.def.color, accent: item.def.accent,
          dmg: Math.round(dmgVal * 0.65), crit: c.crit,
          tickTimer: 0.04, life: 0.85, maxLife: 0.85
        });
      }
      return;
    }

    // === v8.5 TRUE MELEE SLIME BRAWLING SKILLS (8 Melee Frontliners vs 4 Ranged Specialists!) ===
    if (c.attackStyle === "melee") {
      const ang = Math.atan2(target.y - sy, target.x - sx);
      if (comp) {
        comp.lungeTimer = 0.24;
        comp.lungeVx = Math.cos(ang) * 210;
        comp.lungeVy = Math.sin(ang) * 165;
        comp.castPop = 1.15;
      }

      // 1. Living Pinball Body-Dash (slime_pinball_2 launches ITSELF through up to 3 enemies!)
      if (item.defId === "slime_pinball_2" && comp) {
        const dashTargets = [target];
        let cur = target;
        const maxHops = Math.min(3, Math.max(2, Math.floor((c.bounces || 3) * 0.85)));
        for (let h = 1; h < maxHops; h++) {
          let best = null, bestD = 150;
          for (const cand of this.enemies) {
            if (dashTargets.includes(cand)) continue;
            const d = Math.hypot(cand.x - cur.x, cand.y - cur.y);
            if (d < bestD) { bestD = d; best = cand; }
          }
          if (best) { dashTargets.push(best); cur = best; }
        }
        comp.pinballDash = {
          targets: dashTargets,
          idx: 0,
          dmg: Math.round(dmgVal * 0.85),
          crit: c.crit,
          kb: Math.round(130 * kbMult),
          color: item.def.color,
          accent: item.def.accent || "#fff0c2",
          life: 0.72
        };
        if (SFX.playBoing) SFX.playBoing(1.3);
        return;
      }

      // 2. Acid Belly-Splash (drops bubbling pool right at the melee clash!)
      if (item.defId === "slime_acid_4") {
        const ix = (sx + target.x) * 0.5, iy = (sy + target.y) * 0.5;
        this.effects.push({ type: "ring", x: ix, y: iy, radius: Math.max(54, c.aoe * 0.85), color: "#92c938", life: 0.3, maxLife: 0.3 });
        this.groundZones.push({ x: ix, y: iy, radius: Math.max(54, c.aoe * 0.9), dmg: Math.max(4, Math.round(dmgVal * 0.68)), tickTimer: 0.12, life: 3.8, maxLife: 3.8 });
        SFX.playHit();
        return;
      }

      // 3. Sticky Honey Pounce (melee squish + caramel slow puddle + small heal!)
      if (item.defId === "slime_honey_2") {
        const ix = (sx + target.x) * 0.5, iy = (sy + target.y) * 0.5;
        this.healHero(Math.max(3, Math.round(dmgVal * 0.16)));
        this.effects.push({ type: "ring", x: ix, y: iy, radius: 52, color: "#f5b841", life: 0.3, maxLife: 0.3 });
        this.damageEnemy(target, Math.round(dmgVal * 0.75), Math.random() < c.crit, "#fff0b3");
        this.groundZones.push({ x: ix, y: iy, radius: Math.max(54, c.aoe || 54), dmg: Math.max(3, Math.round(dmgVal * 0.42)), tickTimer: 0.16, life: 3.5, maxLife: 3.5, physKind: "caramel", color: "#f5b841" });
        SFX.playBoing(1.0);
        return;
      }

      // 4. Heavy Magma Hammer Smash (frontline melee shockwave + +55% bonus damage vs enemy shields!)
      if (item.defId === "slime_magma_3") {
        const rad = Math.max(60, c.aoe || 60);
        const ix = sx + Math.cos(ang) * 26, iy = sy + Math.sin(ang) * 22;
        this.screenShake = Math.max(this.screenShake, 3.5);
        this.effects.push({ type: "ring", x: ix, y: iy, radius: rad, color: "#d94826", life: 0.34, maxLife: 0.34 });
        this.effects.push({ type: "slash", x: ix, y: iy, facing: target.x >= sx ? 1 : -1, life: 0.24, maxLife: 0.24 });
        if (this.physics) this.physics.applyRadialImpulse(this.enemies, ix, iy, rad + 12, Math.round(240 * kbMult));
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - ix, e.y - iy) <= rad + e.def.radius) {
            const isCrit = Math.random() < c.crit;
            const shieldBonus = (e.shield || 0) > 0 ? 1.55 : 1.0;
            this.damageEnemy(e, Math.round(dmgVal * 1.12 * shieldBonus * (isCrit ? 1.55 : 1)), isCrit, "#ffb84d", e !== target);
          }
        }
        SFX.playClang();
        return;
      }

      // 5. Frontline Gravity Pull Vortex
      if (item.defId === "slime_vortex_4") {
        const ix = sx + Math.cos(ang) * 34, iy = sy + Math.sin(ang) * 28;
        this.vortices.push({ x: ix, y: iy, radius: Math.max(76, c.aoe || 82), dmg: Math.round(dmgVal * 0.92), life: 1.6, maxLife: 1.6 });
        SFX.playCast("arcane");
        return;
      }

      // 6. Whirling Blade Melee Burst (slime_orbit_2)
      if (item.defId === "slime_orbit_2") {
        const rad = 64;
        this.effects.push({ type: "ring", x: sx, y: sy, radius: rad, color: "#52c4b0", life: 0.28, maxLife: 0.28 });
        this.effects.push({ type: "slash", x: sx + Math.cos(ang) * 22, y: sy + Math.sin(ang) * 16, facing: target.x >= sx ? 1 : -1, life: 0.22, maxLife: 0.22 });
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - sx, e.y - sy) <= rad + e.def.radius) {
            const isCrit = Math.random() < c.crit;
            this.damageEnemy(e, Math.round(dmgVal * 0.9 * (isCrit ? 1.55 : 1)), isCrit, "#d9fff7", e !== target);
          }
        }
        SFX.playHit();
        return;
      }

      // 7. Leaf Slap & Close-Range Healing Pulse (slime_leaf_2)
      if (item.defId === "slime_leaf_2") {
        const ix = sx + Math.cos(ang) * 26, iy = sy + Math.sin(ang) * 20;
        const rad = 58;
        this.effects.push({ type: "ring", x: ix, y: iy, radius: rad, color: "#8be068", life: 0.3, maxLife: 0.3 });
        this.effects.push({ type: "slash", x: ix, y: iy, facing: target.x >= sx ? 1 : -1, life: 0.22, maxLife: 0.22 });
        if (this.physics) this.physics.applyRadialImpulse(this.enemies, sx, sy, rad + 12, Math.round(145 * kbMult));
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - ix, e.y - iy) <= rad + e.def.radius) {
            this.damageEnemy(e, Math.round(dmgVal * 0.92), false, "#dff7c6", e !== target);
          }
        }
        SFX.playHit();
        return;
      }

      // 8. Fire Belly-Flop Slam & General Melee Cleave (slime_fire_4 / bent melee cleave)
      const rad = shape === "block" ? Math.max(58, c.aoe || 58) : Math.max(50, c.aoe || 50);
      const ix = sx + Math.cos(ang) * 24, iy = sy + Math.sin(ang) * 18;
      this.effects.push({ type: "ring", x: ix, y: iy, radius: rad, color: item.def.color, life: 0.3, maxLife: 0.3 });
      this.effects.push({ type: "slash", x: ix, y: iy, facing: target.x >= sx ? 1 : -1, life: 0.22, maxLife: 0.22 });
      if (shape === "bent") {
        // Bent melee slimes do a wide twin crescent swipe!
        this.effects.push({ type: "ring", x: sx, y: sy, radius: rad * 1.15, color: item.def.accent || "#fff0c2", life: 0.26, maxLife: 0.26 });
      }
      if (this.physics) this.physics.applyRadialImpulse(this.enemies, ix, iy, rad + 10, Math.round((shape === "block" ? 165 : 115) * kbMult));
      for (const e of [...this.enemies]) {
        if (Math.hypot(e.x - ix, e.y - iy) <= rad + e.def.radius) {
          const isCrit = Math.random() < c.crit;
          const mult = e === target ? 1.0 : 0.72;
          this.damageEnemy(e, Math.round(dmgVal * mult * (isCrit ? 1.55 : 1)), isCrit, item.def.accent, e !== target);
        }
      }
      SFX.playHit();
      return;
    }

    // 2. Idea A Bent (L / T / Z) on Ranged Slimes: Heavy Piercing Splash
    if (shape === "bent") {
      const count = 2 + (morphs.includes("split") ? 2 : 0);
      const baseAng = Math.atan2(target.y - sy, target.x - sx);
      for (let i = 0; i < count; i++) {
        const ang = baseAng + (i - (count - 1) / 2) * 0.32;
        this.projectiles.push({
          sourceUid: item.uid, sourceItem: item,
          x: sx, y: sy, vx: Math.cos(ang) * 280, vy: Math.sin(ang) * 280,
          dmg: Math.round(dmgVal * 0.85), crit: c.crit, aoe: 34, slow: c.slow,
          pierceLeft: 2, bouncesLeft: c.bounces, homing: false, knockback: 145,
          color: item.def.color, accent: item.def.accent, radius: 10, life: 2.0, hitSet: new Set()
        });
      }
      return;
    }

    // 4. Classic Ranged Signature Forms
    if (item.defId === "slime_volt_1") {
      const targets = [target];
      let curr = target;
      for (let j = 0; j < (c.chains || 2); j++) {
        let best = null, bestD = 185;
        for (const cand of this.enemies) {
          if (targets.includes(cand)) continue;
          const d = Math.hypot(cand.x - curr.x, cand.y - curr.y);
          if (d < bestD) { bestD = d; best = cand; }
        }
        if (best) { targets.push(best); curr = best; }
      }
      let px = sx, py = sy;
      for (const t of targets) {
        const isCrit = Math.random() < c.crit;
        this.damageEnemy(t, Math.round(dmgVal * (isCrit ? 1.55 : 1)), isCrit, "#ffe869");
        this.effects.push({ type: "lightning", x1: px, y1: py, x2: t.x, y2: t.y, life: 0.18, maxLife: 0.18 });
        px = t.x; py = t.y;
      }
      return;
    }

    const isPinball = c.bounces > 0;
    const count = Math.max(1, c.projectiles);
    const baseAng = Math.atan2(target.y - sy, target.x - sx);
    for (let i = 0; i < count; i++) {
      const ang = baseAng + (i - (count - 1) / 2) * 0.22;
      const spd = isPinball ? 305 : 275;
      const blockAoe = shape === "block" ? Math.max(c.aoe || 0, 48) : (item.defId === "slime_cloud_2" ? c.aoe : 0);
      this.projectiles.push({
        sourceUid: item.uid,
        sourceItem: item,
        x: sx, y: sy, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
        dmg: dmgVal, crit: c.crit, aoe: blockAoe, slow: c.slow,
        pierceLeft: 0, bouncesLeft: c.bounces, homing: hasHoming, forkLeft: hasFork ? 1 : 0,
        knockback: Math.round((shape === "block" ? 165 : (isPinball ? 120 : 60)) * kbMult),
        color: item.def.color, accent: item.def.accent, radius: shape === "block" ? 11 : 9, life: (isPinball ? 2.8 : 2.0) * (hasHoming ? 1.35 : 1.0), hitSet: new Set()
      });
    }
  }

  updateHeroClassAbility(dt) {
    const heroDef = this.getHeroDef();
    this.hero.classAbilityTimer -= dt;
    if (this.hero.classAbilityTimer > 0) return;
    if (heroDef.id === "hero_bobo") {
      this.hero.classAbilityTimer = 6.0;
      this.hero.whistleBuffTimer = 2.6;
      this.hero.shield = Math.min(32, this.hero.shield + 4);
      for (const c of this.companions) {
        if (!c.dead) c.hp = Math.min(c.maxHp, c.hp + Math.round(c.maxHp * 0.15));
      }
      this.effects.push({ type: "ring", x: this.hero.x, y: this.hero.y, radius: 95, color: "#7fe0ff", life: 0.4, maxLife: 0.4 });
      this.floatingNums.push({ x: this.hero.x, y: this.hero.y - 38, text: "🎵 果凍口哨！", color: "#9ee8ff", scale: 1.05, life: 0.9 });
      SFX.playPurr();
    } else if (heroDef.id === "hero_green") {
      this.hero.classAbilityTimer = 4.6;
      const target = this.findNearestEnemy(this.hero.x, this.hero.y);
      const dmg = 16 + Math.round(this.hero.baseAtk * 1.05);
      const elem = this.board.boardStats?.heroEnchantElement || "leaf";
      this.hero.shield = Math.min(34, this.hero.shield + 5);
      this.healHero(4);
      if (target) {
        const ang = Math.atan2(target.y - this.hero.y, target.x - this.hero.x);
        this.projectiles.push({
          x: this.hero.x, y: this.hero.y,
          vx: Math.cos(ang) * 320, vy: Math.sin(ang) * 320,
          dmg, crit: 0.14, aoe: 38, slow: 0, pierceLeft: 2, bouncesLeft: 0, homing: false, knockback: 95,
          markVuln: 2.8, element: elem, color: "#69db7c", accent: "#d8f5a2", radius: 9.5, life: 0.9,
          hitSet: new Set(), sourceUid: null
        });
      }
      this.effects.push({ type: "ring", x: this.hero.x, y: this.hero.y, radius: 44, color: "#69db7c", life: 0.28, maxLife: 0.28 });
      SFX.playCast(elem);
    } else if (heroDef.id === "hero_ding") {
      this.hero.classAbilityTimer = 3.5;
      const target = this.findNearestEnemy(this.hero.x, this.hero.y);
      const mx = target ? this.hero.x + Math.max(-56, Math.min(56, (target.x - this.hero.x) * 0.55)) : this.hero.x;
      const my = target ? this.hero.y + Math.max(-38, Math.min(38, (target.y - this.hero.y) * 0.55)) : this.hero.y;
      this.mines.push({ x: mx, y: my, dmg: 36 + Math.round(this.hero.baseAtk * 1.2), life: 11.0 });
      this.hero.shield = Math.min(48, this.hero.shield + 11);
      for (const c of this.companions) {
        if (!c.dead) c.hp = Math.min(c.maxHp, c.hp + 8);
      }
      SFX.playRotate();
    } else if (heroDef.id === "hero_dango") {
      this.hero.classAbilityTimer = 5.6;
      const target = this.findNearestEnemy(this.hero.x, this.hero.y);
      const tx = target ? (this.hero.x + target.x) * 0.5 : this.width * 0.5;
      const ty = target ? (this.hero.y + target.y) * 0.5 : this.height * 0.5;
      this.decoys.push({ x: tx, y: ty, hp: 96, maxHp: 96, life: 2.6 });
      this.healHero(6);
      for (const c of this.companions) {
        if (!c.dead) c.hp = Math.min(c.maxHp, c.hp + 10);
      }
      this.floatingNums.push({ x: tx, y: ty - 20, text: "🍙 飯糰誘餌！", color: "#fff0c2", scale: 1.0, life: 0.85 });
      SFX.playDrop(true, false);
    } else {
      this.hero.classAbilityTimer = 99;
    }
  }

  // v12.0 Slotbound Formation Hero AI + 13-Item Hero Arsenal + Strict Anti-Spawn-Camp Leash!
  getActiveHeroWeapon(loadout) {
    if (!loadout) return null;
    const isFrontlineTank = (this.hero.homeRatioX ?? 0.42) >= 0.68;
    if (!isFrontlineTank && loadout.rangedWeapon) return loadout.rangedWeapon;
    if (loadout.midWeapon && !loadout.meleeWeapon) return loadout.midWeapon;
    if (!loadout.meleeWeapon && loadout.rangedWeapon) return loadout.rangedWeapon;
    return loadout.meleeWeapon || loadout.midWeapon || loadout.rangedWeapon || null;
  }

  updateHeroAI(dt) {
    const h = this.hero, b = this.getArenaBounds();
    const leashX = this.getLeashX();
    const stats = this.board.boardStats || {};
    const loadout = stats.heroLoadout || {};
    const activeWeapon = this.getActiveHeroWeapon(loadout);
    const isRanged = activeWeapon?.weaponStyle === "ranged";
    const isMid = activeWeapon?.weaponStyle === "mid";
    const home = this.getAnchorFromRatio(h.homeRatioX ?? 0.42, h.homeRatioY ?? 0.54);

    // v12.8 Sync Hero physical collision radius & tank mass dynamically from equipped armor/shields!
    if (this.physics) {
      const heavyShield = (loadout.dmgReduction || 0) >= 0.20 || (loadout.tauntBonus || 0) > 0;
      this.physics.initAllyBody(h, {
        physRadius: heavyShield ? 22 : 19,
        mass: 3.4 + (loadout.dmgReduction || 0) * 6.0 + (loadout.tauntBonus ? 1.5 : 0),
        restitution: 0.36
      });
    }

    // Pause AI motion while player is dragging the hero directly
    if (this.draggingUnit && this.draggingUnit.kind === "hero") {
      h.vx = 0; h.vy = 0; h.facing = 1;
      return;
    }

    // Gummy Mail periodic shield regen & Magnet Glove automatic loot pull!
    if (this.inBattle) {
      if ((loadout.regenShield || 0) > 0) {
        h.regenShieldTimer = (h.regenShieldTimer ?? 4.0) - dt;
        if (h.regenShieldTimer <= 0) {
          h.regenShieldTimer = 4.0;
          h.shield += loadout.regenShield;
          this.effects.push({ type: "ring", x: h.x, y: h.y, radius: 34, color: "#8ee4ff", life: 0.3, maxLife: 0.3 });
        }
      }
      if (loadout.magnet) {
        for (const drop of this.fieldDrops) {
          const ddx = h.x - drop.x, ddy = h.y - drop.y, dd = Math.hypot(ddx, ddy) || 1;
          drop.x += (ddx / dd) * 210 * dt;
          drop.y += (ddy / dd) * 210 * dt;
        }
        h.magnetPullTimer = (h.magnetPullTimer ?? 3.6) - dt;
        if (h.magnetPullTimer <= 0 && this.enemies.length > 0) {
          h.magnetPullTimer = 3.8;
          for (const e of this.enemies) {
            if (!e.def?.isBoss && e.x > leashX + 20 && e.x < this.width * 0.90) {
              if (this.physics) {
                const mdx = h.x - e.x, mdy = h.y - e.y, md = Math.hypot(mdx, mdy) || 1;
                this.physics.applyImpulse(e, (mdx / md) * 145, (mdy / md) * 145);
              } else {
                e.x -= 28;
              }
            }
          }
        }
      }
    }

    const maxSpd = h.moveSpeed * this.agilityMult * (h.overdriveTimer > 0 ? 1.22 : 1.0);
    let steerX = 0, steerY = 0;

    // Filter to enemies that have actually stepped into the active arena (never chase off-screen right!)
    const engageable = this.enemies.filter(e => e.x <= this.width * 0.86);
    const nearest = engageable.length > 0
      ? engageable.reduce((best, e) => (!best || Math.hypot(e.x - h.x, e.y - h.y) < Math.hypot(best.x - h.x, best.y - h.y)) ? e : best, null)
      : null;
    h.targetEnemy = nearest;

    if (!this.inBattle || !nearest) {
      // Hold formation cleanly right on the player's dragged anchor!
      const dx = home.x - h.x, dy = home.y - h.y, d = Math.hypot(dx, dy) || 1;
      if (d > 5) {
        const pull = Math.min(maxSpd * 0.95, d * 4.2);
        steerX = (dx / d) * pull; steerY = (dy / d) * pull;
      }
      h.facing = 1;
    } else if (isRanged) {
      // Backline / Ranged Hero: firmly holds formation spot, sidesteps incoming shots & snipes foes!
      const dx = home.x - h.x, dy = home.y - h.y, d = Math.hypot(dx, dy) || 1;
      if (d > 8) {
        const pull = Math.min(maxSpd * 0.9, d * 3.8);
        steerX = (dx / d) * pull; steerY = (dy / d) * pull;
      }
      // Subtle vertical projectile sidestep within lane
      for (const p of this.enemyProjectiles) {
        const pdx = h.x - p.x, pdy = h.y - p.y, pd = Math.hypot(pdx, pdy) || 1;
        if (pd < 84) { steerY += (pdy >= 0 ? 1 : -1) * maxSpd * 0.65; }
      }
      h.facing = nearest.x >= h.x ? 1 : -1;
    } else {
      // Frontline / Midline Hero: advances up to Leash Line (MAX 64% arena width!) to clash, sidesteps shots, & retreats slightly if low HP & non-tank!
      const strikeDist = isMid ? (activeWeapon.heroRange || 148) : (nearest.def.radius + 44);
      const distToEnemy = Math.hypot(nearest.x - h.x, nearest.y - h.y);
      const isTankHero = (loadout.dmgReduction || 0) >= 0.20 || (h.homeRatioX ?? 0.42) >= 0.68;
      const closeEnemies = engageable.filter(e => Math.hypot(e.x - h.x, e.y - h.y) < 76).length;

      if (!isTankHero && h.hp < h.maxHp * 0.48 && closeEnemies >= 2) {
        // Non-tank hero briefly steps back toward formation anchor to let frontline slimes peel!
        const dx = (home.x - 24) - h.x, dy = home.y - h.y, d = Math.hypot(dx, dy) || 1;
        steerX += (dx / d) * maxSpd * 0.85; steerY += (dy / d) * maxSpd * 0.85;
      } else if (nearest.x <= this.width * 0.80 && distToEnemy > strikeDist - 6) {
        const targetX = Math.min(leashX, nearest.x - (isMid ? 96 : nearest.def.radius + 26));
        const targetY = Math.max(b.minY + 12, Math.min(b.maxY - 12, nearest.y));
        const dx = targetX - h.x, dy = targetY - h.y, d = Math.hypot(dx, dy) || 1;
        if (d > 6) { steerX = (dx / d) * maxSpd * 0.95; steerY = (dy / d) * maxSpd * 0.95; }
      } else if (nearest.x > this.width * 0.80) {
        const dx = home.x - h.x, dy = home.y - h.y, d = Math.hypot(dx, dy) || 1;
        if (d > 8) { steerX = (dx / d) * maxSpd * 0.85; steerY = (dy / d) * maxSpd * 0.85; }
      }
      for (const p of this.enemyProjectiles) {
        const pdx = h.x - p.x, pdy = h.y - p.y, pd = Math.hypot(pdx, pdy) || 1;
        if (pd < 80) { steerY += (pdy >= 0 ? 1 : -1) * maxSpd * 0.55; }
      }
      h.facing = nearest.x >= h.x ? 1 : -1;
    }

    // Hero Weapon Combat Execution
    if (this.inBattle && nearest) {
      const aspdMult = 1 + (loadout.aspdBonus || 0) + (h.overdriveTimer > 0 ? 0.35 : 0);
      h.atkTimer -= dt * aspdMult;
      const effRange = isRanged
        ? (activeWeapon.heroRange || 350)
        : isMid
          ? (activeWeapon.heroRange || 150)
          : (nearest.def.radius + 58);

      if (h.atkTimer <= 0 && Math.hypot(nearest.x - h.x, nearest.y - h.y) <= effRange) {
        h.atkTimer = isRanged ? 0.78 : (isMid ? 0.86 : 0.78);
        h.slashAnim = 1.0;
        h.facing = nearest.x >= h.x ? 1 : -1;
        this._activeCastUid = null;
        this._activeCastItem = null;

        if (isRanged) {
          const baseAng = Math.atan2((nearest.y - (nearest.airZ || 0)) - h.y, nearest.x - h.x);
          const shots = activeWeapon.heroMultiShot || 1;
          const pSpeed = activeWeapon.heroProjSpeed || (activeWeapon.heroBoomerang ? 320 : 380);
          const antiAirMult = (nearest.airZ > 8 && activeWeapon.heroAntiAir) ? (1 + activeWeapon.heroAntiAir) : 1;
          for (let si = 0; si < shots; si++) {
            const ang = baseAng + (si - (shots - 1) / 2) * 0.14;
            this.projectiles.push({
              sourceUid: null, sourceItem: { def: activeWeapon, computed: { canHitAir: true } },
              x: h.x + h.facing * 14, y: h.y - 4,
              vx: Math.cos(ang) * pSpeed,
              vy: Math.sin(ang) * pSpeed,
              dmg: Math.max(4, Math.round(h.baseAtk * antiAirMult * (shots > 1 ? 0.78 : 1.0))),
              crit: 0.12 + (activeWeapon.teamCritBonus || 0),
              aoe: activeWeapon.heroAoe || 0,
              slow: 0,
              ignite: Boolean(activeWeapon.heroIgnite || loadout.ignite),
              pierceLeft: activeWeapon.heroBoomerang ? 99 : 0,
              bouncesLeft: 0, homing: Boolean(activeWeapon.heroHoming),
              isBoomerang: Boolean(activeWeapon.heroBoomerang),
              age: 0, returnTime: 0.45, turned: false, ownerComp: null,
              color: activeWeapon.color || "#ffe08a", accent: activeWeapon.accent || "#fff8dc",
              radius: activeWeapon.heroBoomerang ? 10 : (activeWeapon.heroAoe ? 8 : 6.5), life: 2.0, hitSet: new Set()
            });
          }
          if (SFX.playCast) SFX.playCast(activeWeapon.heroIgnite ? "fire" : "wind");
        } else if (isMid) {
          // Halberd / Gale Lance piercing line thrust!
          const ang = Math.atan2(nearest.y - h.y, nearest.x - h.x);
          const tx = h.x + Math.cos(ang) * effRange;
          const ty = h.y + Math.sin(ang) * effRange;
          this.effects.push({ type: "lightning", x1: h.x, y1: h.y, x2: tx, y2: ty, color: activeWeapon.accent || "#fff1c7", life: 0.2, maxLife: 0.2 });
          let pierced = 0;
          for (const e of [...this.enemies]) {
            if (pierced >= (activeWeapon.heroPierce || 3)) break;
            if (this.pointToSegmentDist(e.x, e.y, h.x, h.y, tx, ty) <= (e.def?.radius || 16) + 18) {
              this.damageEnemy(e, h.baseAtk, false, activeWeapon.accent || "#fff1c7");
              if (activeWeapon.heroIgnite || loadout.ignite) e.burnTimer = Math.max(e.burnTimer || 0, 2.5);
              pierced++;
            }
          }
          SFX.playHit();
        } else {
          // Melee Weapon: Sword / Inferno Blade / Crusader Set / Greataxe / Chainsaw Axe / Tuning Hammer / Mag Hammer / Magnet Glove
          const cleaveR = activeWeapon?.heroAoe || 0;
          const isFire = Boolean(activeWeapon?.heroIgnite || loadout.ignite);
          const isBleed = Boolean(activeWeapon?.heroBleed || loadout.bleed);
          if (cleaveR > 0) {
            this.effects.push({ type: "ring", x: nearest.x, y: nearest.y, radius: cleaveR, color: isFire ? "#ff7b3b" : (activeWeapon.color || "#ffd199"), life: 0.28, maxLife: 0.28 });
            if (this.physics) this.physics.applyRadialImpulse(this.enemies, h.x, h.y, cleaveR + 30, 210 * (activeWeapon.heroKbMult || 1));
            for (const e of [...this.enemies]) {
              if (Math.hypot(e.x - nearest.x, e.y - nearest.y) <= cleaveR) {
                this.damageEnemy(e, h.baseAtk, false, isFire ? "#ff9852" : "#ffd199", true);
                if (isFire) { e.burnTimer = Math.max(e.burnTimer || 0, 3.0); e.burnDps = Math.max(e.burnDps || 0, Math.max(4, Math.round(h.baseAtk * 0.28))); }
                if (isBleed) { e.burnTimer = Math.max(e.burnTimer || 0, 3.0); e.burnDps = Math.max(e.burnDps || 0, Math.max(5, Math.round(h.baseAtk * 0.30))); }
              }
            }
          } else {
            this.damageEnemy(nearest, h.baseAtk, false, isFire ? "#ff9852" : "#fff2c6");
            if (isFire) { nearest.burnTimer = Math.max(nearest.burnTimer || 0, 3.0); nearest.burnDps = Math.max(nearest.burnDps || 0, Math.max(4, Math.round(h.baseAtk * 0.28))); }
            if (this.physics && nearest.hp > 0) {
              const kdx = nearest.x - h.x, kdy = nearest.y - h.y, kd = Math.hypot(kdx, kdy) || 1;
              this.physics.applyImpulse(nearest, (kdx / kd) * 115, (kdy / kd) * 115);
            }
          }
          if ((loadout.stun || 0) > 0 && !nearest.def?.isBoss) {
            nearest.stunTimer = Math.max(nearest.stunTimer || 0, loadout.stun);
            this.effects.push({ type: "ring", x: nearest.x, y: nearest.y, radius: 42, color: "#fff080", life: 0.25, maxLife: 0.25 });
          }
          if ((loadout.wakeDeflate || 0) > 0 && this.board?.items) {
            for (const it of this.board.items) {
              if (it.deflateTimer > 0) it.deflateTimer = Math.max(0, it.deflateTimer - loadout.wakeDeflate);
            }
          }
          this.effects.push({ type: "slash", x: h.x + h.facing * 26, y: h.y, facing: h.facing, life: 0.2, maxLife: 0.2 });
          SFX.playHit();
        }
      }
    }

    h.vx += (steerX - h.vx) * Math.min(1, dt * 8.0);
    h.vy += (steerY - h.vy) * Math.min(1, dt * 8.0);
    const spd = Math.hypot(h.vx, h.vy);
    if (spd > maxSpd) { h.vx = (h.vx / spd) * maxSpd; h.vy = (h.vy / spd) * maxSpd; }
    h.x = Math.max(b.minX, Math.min(leashX, h.x + h.vx * dt));
    h.y = Math.max(b.minY, Math.min(b.maxY, h.y + h.vy * dt));
  }

  updateCompanionsAI(dt) {
    const b = this.getArenaBounds();
    const leashX = this.getLeashX();
    const whistleMult = this.hero.whistleBuffTimer > 0 ? 1.28 : 1.0;
    for (const c of this.companions) {
      c.hitFlash = Math.max(0, (c.hitFlash || 0) - dt * 4);
      c.castPop = Math.max(0, c.castPop - dt * 3.5);
      if (c.dead) { c.pinballDash = null; continue; }
      if (this.draggingUnit && this.draggingUnit.kind === "companion" && this.draggingUnit.ref === c) {
        c.vx = 0; c.vy = 0; c.facing = 1;
        continue;
      }
      c.tackleTimer = Math.max(0, c.tackleTimer - dt);

      // v8.5 Living Pinball Body-Dash (clamped inside active arena so it never camps the right spawn edge!)
      if (c.pinballDash) {
        const pd = c.pinballDash;
        pd.life -= dt;
        const tgt = pd.targets[pd.idx];
        if (!tgt || tgt.hp <= 0 || tgt.x > this.width * 0.86 || pd.life <= 0) {
          pd.idx++;
          if (pd.idx >= pd.targets.length || pd.life <= 0) { c.pinballDash = null; }
        } else {
          const dx = tgt.x - c.x, dy = tgt.y - c.y, d = Math.hypot(dx, dy) || 1;
          const dashSpd = 420;
          c.vx = (dx / d) * dashSpd; c.vy = (dy / d) * dashSpd;
          c.x = Math.max(b.minX, Math.min(this.width * 0.80, c.x + c.vx * dt));
          c.y = Math.max(b.minY, Math.min(b.maxY, c.y + c.vy * dt));
          c.facing = c.vx >= 0 ? 1 : -1;
          c.castPop = 0.85;
          if (Math.random() < 0.45 && this.effects.length < 140) {
            this.effects.push({ type: "droplet", x: c.x, y: c.y, vx: 0, vy: 0, radius: 4.5, color: pd.color, life: 0.22, maxLife: 0.22 });
          }
          if (d <= (tgt.def?.radius || 16) + 18) {
            this._activeCastUid = c.uid;
            this._activeCastItem = c.item;
            const isCrit = Math.random() < pd.crit;
            this.damageEnemy(tgt, Math.round(pd.dmg * (isCrit ? 1.55 : 1)), isCrit, pd.accent);
            if (this.physics) this.physics.applyImpulse(tgt, (dx / d) * pd.kb, (dy / d) * pd.kb);
            this.effects.push({ type: "ring", x: tgt.x, y: tgt.y, radius: 28, color: pd.accent, life: 0.2, maxLife: 0.2 });
            if (SFX.playBoing) SFX.playBoing(1.5);
            pd.idx++;
            if (pd.idx >= pd.targets.length) c.pinballDash = null;
          }
          continue;
        }
      }

      // Juicy melee lunge impulse decay (clamped at leashX!)
      if ((c.lungeTimer || 0) > 0) {
        c.lungeTimer = Math.max(0, c.lungeTimer - dt);
        c.x = Math.max(b.minX, Math.min(leashX, c.x + (c.lungeVx || 0) * dt));
        c.y = Math.max(b.minY, Math.min(b.maxY, c.y + (c.lungeVy || 0) * dt));
        c.lungeVx *= Math.exp(-8 * dt);
        c.lungeVy *= Math.exp(-8 * dt);
      }

      const approachBoost = c.closingIn ? 1.35 : 1.0;
      const maxSpd = c.moveSpeed * this.agilityMult * whistleMult * approachBoost;
      const home = this.getAnchorFromRatio(c.homeRatioX ?? 0.65, c.homeRatioY ?? 0.50);
      let steerX = 0, steerY = 0;

      const engageable = this.enemies.filter(e => e.x <= this.width * 0.85);
      const nearest = engageable.length > 0
        ? this.findNearestEnemyInList(engageable, c.x, c.y, Boolean(c.item?.computed?.canHitAir))
        : null;

      if (!this.inBattle || !nearest) {
        // Return cleanly to the player's Slotbound formation position!
        const dx = home.x - c.x, dy = home.y - c.y, d = Math.hypot(dx, dy) || 1;
        if (d > 5) {
          const pull = Math.min(maxSpd * 0.9, d * 4.0);
          steerX = (dx / d) * pull; steerY = (dy / d) * pull;
        }
        c.facing = 1;
      } else if (c.role === "ranged") {
        // Ranged Slimes hold their backline anchor faithfully!
        const dx = home.x - c.x, dy = home.y - c.y, d = Math.hypot(dx, dy) || 1;
        if (d > 8) {
          const pull = Math.min(maxSpd * 0.88, d * 3.8);
          steerX = (dx / d) * pull; steerY = (dy / d) * pull;
        }
        c.facing = nearest.x >= c.x ? 1 : -1;
      } else {
        // Melee / Tank Slimes step up to clash within Leash Line (never spawn-camping right edge!)
        const dist = Math.hypot(nearest.x - c.x, nearest.y - c.y);
        if (nearest.x <= this.width * 0.78) {
          const targetX = Math.min(leashX, nearest.x - (nearest.def.radius + 18));
          const targetY = Math.max(b.minY + 12, Math.min(b.maxY - 12, nearest.y));
          const dx = targetX - c.x, dy = targetY - c.y, d = Math.hypot(dx, dy) || 1;
          if (d > 8) { steerX = (dx / d) * maxSpd; steerY = (dy / d) * maxSpd; }
        } else {
          const dx = home.x - c.x, dy = home.y - c.y, d = Math.hypot(dx, dy) || 1;
          if (d > 8) { steerX = (dx / d) * maxSpd * 0.85; steerY = (dy / d) * maxSpd * 0.85; }
        }

        if (c.tackleTimer <= 0 && dist <= nearest.def.radius + (c.physRadius || 16) + 14 && (!this.isEnemyAirborne(nearest) || c.item?.computed?.canHitAir)) {
          c.tackleTimer = 1.15; c.castPop = 0.85;
          this._activeCastUid = c.uid;
          this._activeCastItem = c.item;
          this.damageEnemy(nearest, Math.max(4, Math.round((c.item.computed?.finalDamage || 10) * 0.38)), false, c.item.def.accent);
          if (this.physics && nearest.hp > 0) {
            const kdx = nearest.x - c.x, kdy = nearest.y - c.y, kd = Math.hypot(kdx, kdy) || 1;
            this.physics.applyImpulse(nearest, (kdx / kd) * 105, (kdy / kd) * 105);
          }
          SFX.playHit();
        }
        c.facing = nearest.x >= c.x ? 1 : -1;
      }

      c.vx += (steerX - c.vx) * Math.min(1, dt * 7.5);
      c.vy += (steerY - c.vy) * Math.min(1, dt * 7.5);
      const spd = Math.hypot(c.vx, c.vy);
      if (spd > maxSpd) { c.vx = (c.vx / spd) * maxSpd; c.vy = (c.vy / spd) * maxSpd; }
      c.x = Math.max(b.minX, Math.min(leashX, c.x + c.vx * dt));
      c.y = Math.max(b.minY, Math.min(b.maxY, c.y + c.vy * dt));
    }
  }

  findNearestEnemyInList(list, x, y, canHitAir = true) {
    let best = null, bestD = Infinity, fallback = null, fallbackD = Infinity;
    for (const e of list) {
      const d = Math.hypot(e.x - x, e.y - y);
      if (d < fallbackD) { fallbackD = d; fallback = e; }
      if (!canHitAir && this.isEnemyAirborne(e)) continue;
      if (d < bestD) { bestD = d; best = e; }
    }
    return best || fallback;
  }

  updateOrbitBlades(dt) {
    const mult = this.hero.overdriveTimer > 0 ? 1.85 : 1.0;
    for (const blade of this.orbitBlades) {
      const owner = this.companions.find(c => c.uid === blade.itemUid);
      if (owner && owner.dead) continue;
      const hostX = (blade.orbitHost === "self" && owner) ? owner.x : this.hero.x;
      const hostY = (blade.orbitHost === "self" && owner) ? owner.y : this.hero.y;
      blade.angle += blade.speed * mult * dt;
      blade.x = hostX + Math.cos(blade.angle) * blade.radius;
      blade.y = hostY + Math.sin(blade.angle) * blade.radius;
      if (!this.inBattle) continue;
      for (const [e, cd] of blade.hitCooldowns.entries()) {
        if (cd - dt <= 0) blade.hitCooldowns.delete(e); else blade.hitCooldowns.set(e, cd - dt);
      }
      for (const e of [...this.enemies]) {
        if (blade.hitCooldowns.has(e)) continue;
        if (Math.hypot(e.x - blade.x, e.y - blade.y) <= e.def.radius + blade.size) {
          blade.hitCooldowns.set(e, 0.42);
          const isCrit = Math.random() < blade.crit;
          this.damageEnemy(e, Math.round(blade.dmg * (isCrit ? 1.55 : 1)), isCrit, blade.accent);
          SFX.playHit();
        }
      }
    }
  }

  updateGroundZones(dt) {
    for (let i = this.groundZones.length - 1; i >= 0; i--) {
      const z = this.groundZones[i];
      z.life -= dt; z.tickTimer -= dt;
      if (z.tickTimer <= 0) {
        z.tickTimer = 0.48;
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - z.x, e.y - z.y) <= z.radius + e.def.radius) {
            e.vulnTimer = 1.6;
            this.damageEnemy(e, z.dmg, false, "#d8ff78");
          }
        }
      }
      if (z.life <= 0) this.groundZones.splice(i, 1);
    }
  }

  updateVortices(dt) {
    for (let i = this.vortices.length - 1; i >= 0; i--) {
      const v = this.vortices[i];
      v.life -= dt;
      for (const e of this.enemies) {
        const dx = v.x - e.x, dy = v.y - e.y, d = Math.hypot(dx, dy) || 1;
        if (d < v.radius * 1.45) {
          // v10.0 Gravity Vortex slams airborne enemies to the ground!
          if (e.def?.isFlying && this.isEnemyAirborne(e)) {
            this.groundEnemy(e, 3.5);
          }
          if (!this.physics && d > 10) {
            const pull = (e.def.isBoss ? 35 : 115) * dt;
            e.x += (dx / d) * pull; e.y += (dy / d) * pull;
          }
        }
      }
      if (v.life <= 0) {
        this.effects.push({ type: "ring", x: v.x, y: v.y, radius: v.radius, color: "#b68cff", life: 0.3, maxLife: 0.3 });
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - v.x, e.y - v.y) <= v.radius + e.def.radius) {
            if (e.def?.isFlying) this.groundEnemy(e, 3.5);
            this.damageEnemy(e, v.dmg, false, "#e4d4ff");
          }
        }
        SFX.playCast("volt");
        this.vortices.splice(i, 1);
      }
    }
  }

  updateBeams(dt) {
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const bm = this.beams[i];
      bm.life -= dt; bm.angle += bm.sweepRate * dt;
      const comp = this.companions.find(c => c.uid === bm.casterUid);
      if (comp && !comp.dead) { bm.sx = comp.x; bm.sy = comp.y; }
      bm.tickTimer -= dt;
      if (bm.tickTimer <= 0) {
        bm.tickTimer = 0.2;
        const ex = bm.sx + Math.cos(bm.angle) * bm.length, ey = bm.sy + Math.sin(bm.angle) * bm.length;
        for (const e of [...this.enemies]) {
          if (this.pointToSegmentDist(e.x, e.y, bm.sx, bm.sy, ex, ey) <= e.def.radius + bm.width * 0.5) {
            const isCrit = Math.random() < bm.crit;
            this.damageEnemy(e, Math.round(bm.dmg * (isCrit ? 1.6 : 1)), isCrit, bm.accent);
            if (this.physics) this.physics.applyImpulse(e, Math.cos(bm.angle) * 145, Math.sin(bm.angle) * 145);
          }
        }
      }
      if (bm.life <= 0) this.beams.splice(i, 1);
    }
  }

  updateMeteorsAndTurrets(dt) {
    // 1. Meteor Fall impacts
    for (let i = this.meteors.length - 1; i >= 0; i--) {
      const m = this.meteors[i];
      m.life -= dt;
      if (m.life <= 0) {
        this._activeCastUid = m.sourceUid ?? null;
        this._activeCastItem = m.sourceItem ?? null;
        this.screenShake = Math.max(this.screenShake, 5);
        this.effects.push({ type: "ring", x: m.x, y: m.y, radius: m.radius, color: m.color, life: 0.36, maxLife: 0.36 });
        this.effects.push({ type: "ring", x: m.x, y: m.y, radius: m.radius * 0.55, color: m.accent, life: 0.26, maxLife: 0.26 });
        if (this.physics) this.physics.applyRadialImpulse(this.enemies, m.x, m.y, m.radius + 18, m.kb || 300);
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - m.x, e.y - m.y) <= m.radius + e.def.radius) {
            const isCrit = Math.random() < m.crit;
            this.damageEnemy(e, Math.round(m.dmg * (isCrit ? 1.6 : 1)), isCrit, m.accent, true);
          }
        }
        SFX.playCast("fire");
        SFX.playClang();
        this.meteors.splice(i, 1);
      }
    }

    // 2. Autonomous Jelly Turrets
    for (let i = this.turrets.length - 1; i >= 0; i--) {
      const t = this.turrets[i];
      t.life -= dt;
      if (t.squish > 0) t.squish = Math.max(0, t.squish - dt * 5);
      t.fireTimer -= dt;
      if (t.fireTimer <= 0 && this.enemies.length > 0) {
        t.fireTimer = 0.78;
        const target = this.findNearestEnemy(t.x, t.y);
        if (target) {
          t.squish = 0.85;
          const ang = Math.atan2(target.y - t.y, target.x - t.x);
          this.projectiles.push({
            sourceUid: t.sourceUid, sourceItem: t.sourceItem,
            x: t.x, y: t.y - 6, vx: Math.cos(ang) * 300, vy: Math.sin(ang) * 300,
            dmg: t.dmg, crit: t.crit, aoe: t.aoe, slow: t.slow,
            pierceLeft: 0, bouncesLeft: t.bounces, homing: t.homing, forkLeft: t.fork ? 1 : 0,
            knockback: t.kb, color: t.color, accent: t.accent, radius: 7.5, life: 1.7, hitSet: new Set()
          });
        }
      }
      if (t.life <= 0) this.turrets.splice(i, 1);
    }
  }

  updateMinesAndDecoys(dt) {
    for (let i = this.mines.length - 1; i >= 0; i--) {
      const mn = this.mines[i];
      mn.life -= dt;
      const rad = mn.radius || 55;
      if (this.enemies.some(e => Math.hypot(e.x - mn.x, e.y - mn.y) <= e.def.radius + 22)) {
        this.effects.push({ type: "ring", x: mn.x, y: mn.y, radius: rad, color: mn.color || "#f5b841", life: 0.28, maxLife: 0.28 });
        if (this.physics) this.physics.applyRadialImpulse(this.enemies, mn.x, mn.y, rad + 12, mn.kb || 210);
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - mn.x, e.y - mn.y) <= rad + e.def.radius) this.damageEnemy(e, mn.dmg, false, mn.accent || "#ffe680", true);
        }
        SFX.playCast("fire");
        this.mines.splice(i, 1);
      } else if (mn.life <= 0) this.mines.splice(i, 1);
    }
    for (let i = this.decoys.length - 1; i >= 0; i--) {
      this.decoys[i].life -= dt;
      if (this.decoys[i].life <= 0) this.decoys.splice(i, 1);
    }
  }

  updateFieldDrops(dt) {
    for (let i = this.fieldDrops.length - 1; i >= 0; i--) {
      const d = this.fieldDrops[i];
      d.life -= dt;
      if (Math.hypot(this.hero.x - d.x, this.hero.y - d.y) <= 34) {
        if (d.kind === "slime_egg" && d.slimeDef) {
          if (this.callbacks.onFieldSlimeDrop) this.callbacks.onFieldSlimeDrop(d.slimeDef, d.shapeCells);
          const shp = this.board.classifyShape(d.shapeCells || d.slimeDef.cells);
          this.floatingNums.push({ x: d.x, y: d.y - 14, text: `🥚 ${shp.glyph}${shp.label}!`, color: "#ffe878", scale: 1.15, life: 1.1 });
          SFX.playSynthesize();
        } else if (d.kind === "gold") {
          if (this.callbacks.onFieldGold) this.callbacks.onFieldGold(1);
          this.floatingNums.push({ x: d.x, y: d.y - 12, text: "+1💰", color: "#ffe066", scale: 1.0, life: 0.8 });
          SFX.playCoin();
        } else { this.healHero(8); SFX.playPurr(); }
        this.fieldDrops.splice(i, 1);
        continue;
      }
      if (d.life <= 0) this.fieldDrops.splice(i, 1);
    }
  }

  getCurrentBiome() {
    const w = this.currentWaveDef ? this.currentWaveDef.wave : 1;
    const biomes = GAME_DATA.BIOMES || [];
    return biomes.find(b => w >= b.minWave && w <= b.maxWave) || biomes[0] || { id: "meadow", bgTop: "#d7e8b8", bgBot: "#b7d392", bushA: "#8db86c", bushB: "#76a256", border: "#91b06c" };
  }

  applyAilment(enemy, element, baseDmg = 15, fromWallSlam = false) {
    if (!enemy || enemy.hp <= 0) return;
    const biome = this.getCurrentBiome();
    if (element === "fire" || (fromWallSlam && biome.id === "caldera")) {
      enemy.igniteTimer = Math.max(enemy.igniteTimer || 0, 3.5);
      enemy.igniteDps = Math.max(enemy.igniteDps || 0, Math.max(4, Math.round(baseDmg * 0.28)));
      if (window.PhaserFX) window.PhaserFX.emitAilment(enemy.x, enemy.y, "ignite");
      if (this.runStats) this.runStats.ailments++;
    } else if (element === "frost") {
      if ((enemy.freezeTimer || 0) <= 0 && (enemy.freezeImmunity || 0) <= 0) {
        const gain = (enemy.def?.isBoss ? 18 : 22) * (biome.id === "frostglass" ? 1.15 : 1.0);
        enemy.freezeGauge = (enemy.freezeGauge || 0) + gain;
        if (enemy.freezeGauge >= 100) {
          enemy.freezeGauge = 0;
          enemy.freezeTimer = enemy.def?.isBoss ? 0.75 : 1.65;
          enemy.freezeImmunity = enemy.def?.isBoss ? 9.0 : 6.5;
          if (enemy.def?.isFlying) this.groundEnemy(enemy, 3.5);
          this.effects.push({ type: "ring", x: enemy.x, y: enemy.y, radius: enemy.def.radius + 16, color: "#9ee8ff", life: 0.35, maxLife: 0.35 });
          this.floatingNums.push({ x: enemy.x, y: enemy.y - enemy.def.radius - 12, text: "❄️凍結!", color: "#a8ecff", scale: 1.05, life: 0.85 });
          if (window.PhaserFX) window.PhaserFX.emitAilment(enemy.x, enemy.y, "freeze");
          if (SFX.playClang) SFX.playClang();
          if (this.runStats) this.runStats.ailments++;
        }
      }
    } else if (element === "volt") {
      enemy.shockTimer = Math.max(enemy.shockTimer || 0, 3.5);
      if (window.PhaserFX) window.PhaserFX.emitAilment(enemy.x, enemy.y, "shock");
      if (this.runStats) this.runStats.ailments++;
    } else if (element === "leaf") {
      if (!enemy.poisonStacks) enemy.poisonStacks = [];
      if (enemy.poisonStacks.length < 5) {
        enemy.poisonStacks.push({ life: 4.0, dps: Math.max(3, Math.round(baseDmg * 0.14)) });
      } else {
        enemy.poisonStacks[0].life = 4.0;
      }
      if (window.PhaserFX) window.PhaserFX.emitAilment(enemy.x, enemy.y, "poison");
      if (this.runStats) this.runStats.ailments++;
    } else if (element === "rock" || fromWallSlam) {
      enemy.bleedTimer = Math.max(enemy.bleedTimer || 0, 3.5);
      enemy.bleedDps = Math.max(enemy.bleedDps || 0, Math.max(4, Math.round(baseDmg * 0.20)));
      if (window.PhaserFX) window.PhaserFX.emitAilment(enemy.x, enemy.y, "bleed");
      if (this.runStats) this.runStats.ailments++;
    }
  }

  isPointInTelegraph(px, py) {
    for (const tg of this.telegraphs) {
      if (tg.kind === "circle") {
        if (Math.hypot(px - tg.x, py - tg.y) <= tg.radius + 14) return true;
      } else if (tg.kind === "line" || tg.kind === "breath") {
        const ex = tg.x + Math.cos(tg.angle) * tg.length;
        const ey = tg.y + Math.sin(tg.angle) * tg.length;
        if (this.pointToSegmentDist(px, py, tg.x, tg.y, ex, ey) <= (tg.width || 44) * 0.5 + 14) return true;
      }
    }
    return false;
  }

  applyTelegraphHitCircle(x, y, radius, dmg, color, slowSec = 0) {
    const heroDef = this.getHeroDef();
    const livingComps = this.companions.filter(c => !c.dead);
    const boboMit = heroDef.id === "hero_bobo" ? Math.min(0.28, livingComps.length * 0.06) : 0;
    this.effects.push({ type: "ring", x, y, radius, color: color || "#ff785a", life: 0.38, maxLife: 0.38 });
    this.screenShake = Math.max(this.screenShake, radius >= 75 ? 6 : 3.5);
    const heroDist = Math.hypot(this.hero.x - x, this.hero.y - y);
    if (heroDist <= radius + 18) {
      this.damageHero(Math.max(1, Math.round(dmg * (1 - boboMit))));
    } else if (this.rallySprintTimer > 0 && heroDist <= radius + 135) {
      // ✨ PERFECT RALLY DODGE! Reward active flag dodging with +22% counter-attack frenzy!
      this.dodgeFrenzyTimer = 2.2;
      this.perfectDodgesThisRun = (this.perfectDodgesThisRun || 0) + 1;
      this.effects.push({ type: "ring", x: this.hero.x, y: this.hero.y, radius: 46, color: "#ffe570", life: 0.35, maxLife: 0.35 });
      this.floatingNums.push({ x: this.hero.x, y: this.hero.y - 38, text: "✨ 完美閃避！+1⭐", color: "#ffe570", scale: 1.15, life: 0.95 });
      if (this.callbacks.onEarnStarDust) this.callbacks.onEarnStarDust(1, "dodge", this.hero.x, this.hero.y);
      if (SFX.playPurr) SFX.playPurr();
    }
    if (this.base.active && Math.hypot(this.base.x - x, this.base.y - y) <= radius + 28) {
      this.damageBase(dmg);
    }
    for (const c of livingComps) {
      if (Math.hypot(c.x - x, c.y - y) <= radius + 16) {
        this.damageCompanion(c, Math.max(1, Math.round(dmg * 0.85)));
      }
    }
    if (slowSec > 0) {
      this.effects.push({ type: "mist", x, y, vx: 0, vy: -8, radius: radius * 0.72, color: "#f5c2d1", life: 0.65, maxLife: 0.65 });
    }
  }

  updateTelegraphs(dt) {
    for (let i = this.telegraphs.length - 1; i >= 0; i--) {
      const tg = this.telegraphs[i];
      // Cancel caster-bound telegraph if caster died or froze (except landed meteors/arcane strikes)
      if (tg.cancelOnCasterDeath && (!tg.caster || tg.caster.hp <= 0 || !this.enemies.includes(tg.caster))) {
        this.telegraphs.splice(i, 1);
        continue;
      }

      if (tg.kind === "breath") {
        if (!tg.active) {
          tg.life -= dt;
          if (tg.caster && tg.caster.hp > 0) { tg.x = tg.caster.x; tg.y = tg.caster.y; }
          if (tg.life <= 0) {
            tg.active = true;
            tg.activeLife = tg.burstDuration || 1.25;
            tg.tickTimer = 0.02;
            this.screenShake = Math.max(this.screenShake, 5);
            if (SFX.playCast) SFX.playCast(tg.isFrost ? "frost" : "fire");
          }
        } else {
          tg.activeLife -= dt;
          tg.tickTimer -= dt;
          if (tg.caster && tg.caster.hp > 0) { tg.x = tg.caster.x; tg.y = tg.caster.y; }
          if (tg.tickTimer <= 0) {
            tg.tickTimer = 0.42;
            const ex = tg.x + Math.cos(tg.angle) * tg.length;
            const ey = tg.y + Math.sin(tg.angle) * tg.length;
            const hitW = (tg.width || 54) * 0.5;
            const heroDef = this.getHeroDef();
            const livingComps = this.companions.filter(c => !c.dead);
            const boboMit = heroDef.id === "hero_bobo" ? Math.min(0.28, livingComps.length * 0.06) : 0;
            if (this.pointToSegmentDist(this.hero.x, this.hero.y, tg.x, tg.y, ex, ey) <= hitW + 14) {
              this.damageHero(Math.max(1, Math.round(tg.dmg * (1 - boboMit))));
            }
            if (this.base.active && this.pointToSegmentDist(this.base.x, this.base.y, tg.x, tg.y, ex, ey) <= hitW + 24) {
              this.damageBase(tg.dmg);
            }
            for (const c of livingComps) {
              if (this.pointToSegmentDist(c.x, c.y, tg.x, tg.y, ex, ey) <= hitW + 14) {
                this.damageCompanion(c, Math.max(1, Math.round(tg.dmg * 0.78)));
              }
            }
          }
          if (tg.activeLife <= 0) this.telegraphs.splice(i, 1);
        }
        continue;
      }

      tg.life -= dt;
      if (tg.followCaster && tg.caster && tg.caster.hp > 0) {
        tg.x = tg.caster.x; tg.y = tg.caster.y;
      }
      if (tg.life <= 0) {
        if (tg.kind === "circle") {
          this.applyTelegraphHitCircle(tg.x, tg.y, tg.radius, tg.dmg, tg.color, tg.slowSec || 0);
          if (tg.onImpact) tg.onImpact(tg);
          if (SFX.playClang) SFX.playClang();
        } else if (tg.kind === "line") {
          if (tg.onImpact) tg.onImpact(tg);
        }
        this.telegraphs.splice(i, 1);
      }
    }
  }

  updateEnemies(dt) {
    const decoy = this.decoys[0] || null;
    const heroDef = this.getHeroDef();
    const livingComps = this.companions.filter(c => !c.dead);
    const boboMit = heroDef.id === "hero_bobo" ? Math.min(0.28, livingComps.length * 0.06) : 0;
    const wNum = this.currentWaveDef ? this.currentWaveDef.wave : 1;
    const waveSpdScale = Math.min(1.36, 1 + (wNum - 1) * 0.028);
    const waveDmgScale = 1 + (wNum - 1) * 0.055;
    const enrageStart = this.currentWaveDef?.type === "boss" ? 135 : 95;
    const enrageStacks = this.waveTimer > enrageStart ? Math.min(10, Math.floor((this.waveTimer - enrageStart) / 3)) : 0;
    const enrageSpd = 1 + enrageStacks * 0.12;
    const enrageDmg = 1 + enrageStacks * 0.14;
    const atkSpdMult = this.difficulty?.atkSpeedMult || 1.0;
    const evSpdMult = (this.activeEventMod?.enemySpeedMult || 1.0) * (this.difficulty?.spdMult || 1.0) * waveSpdScale * enrageSpd;
    const evDmgMult = (this.activeEventMod?.enemyDmgMult || 1.0) * (this.difficulty?.dmgMult || 1.0) * waveDmgScale * enrageDmg;
    const b = this.getArenaBounds();
    if (this.hero.grievousTimer > 0) this.hero.grievousTimer = Math.max(0, this.hero.grievousTimer - dt);

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.hitFlash = Math.max(0, e.hitFlash - dt * 5);
      e.wobble = Math.max(0, e.wobble - dt * 6);
      if (e.slowTimer > 0) e.slowTimer -= dt;
      if (e.vulnTimer > 0) e.vulnTimer -= dt;
      if (e.shockTimer > 0) e.shockTimer = Math.max(0, e.shockTimer - dt);
      if (e.freezeImmunity > 0) e.freezeImmunity = Math.max(0, e.freezeImmunity - dt);
      if (e.freezeTimer > 0) e.freezeTimer = Math.max(0, e.freezeTimer - dt);
      if (e.igniteTimer > 0) e.igniteTimer = Math.max(0, e.igniteTimer - dt);
      if (e.bleedTimer > 0) e.bleedTimer = Math.max(0, e.bleedTimer - dt);
      if ((e.staggerTimer || 0) > 0) e.staggerTimer = Math.max(0, e.staggerTimer - dt);
      if ((e.shieldStanceTimer || 0) > 0) e.shieldStanceTimer = Math.max(0, e.shieldStanceTimer - dt);
      if ((e.windupTimer || 0) > 0) e.windupTimer = Math.max(0, e.windupTimer - dt);

      // v10.0 Aerial Enemy Flight / Dive-Land / Grounded Cycle (Prevents pure-melee soft-locks!)
      if (e.def.isFlying && !e.leapState) {
        if ((e.groundedTimer || 0) > 0) {
          e.groundedTimer = Math.max(0, e.groundedTimer - dt);
          e.airZ = Math.max(0, (e.airZ || 0) - 180 * dt);
        } else if ((e.landTimer || 0) > 0) {
          e.landTimer = Math.max(0, e.landTimer - dt);
          e.airZ = Math.max(0, (e.airZ || 0) - 150 * dt);
          if (e.landTimer <= 0) {
            e.airCycleTimer = e.def.airCooldown || 3.6;
          }
        } else if ((e.freezeTimer || 0) > 0 || (e.staggerTimer || 0) > 0) {
          e.airZ = Math.max(0, (e.airZ || 0) - 180 * dt);
        } else {
          const targetZ = e.def.flyHeight || 30;
          e.airZ = (e.airZ || 0) + (targetZ - (e.airZ || 0)) * Math.min(1, dt * 6);
          e.airCycleTimer = (e.airCycleTimer || 3.5) - dt;
          if (e.airCycleTimer <= 0) {
            e.landTimer = e.def.landDuration || 1.85;
          }
        }
      }
      if (e.poisonStacks && e.poisonStacks.length > 0) {
        for (let ps = e.poisonStacks.length - 1; ps >= 0; ps--) {
          e.poisonStacks[ps].life -= dt;
          if (e.poisonStacks[ps].life <= 0) e.poisonStacks.splice(ps, 1);
        }
      }
      // Ailment DoT Tick (every 0.5s)
      e.ailmentTick = (e.ailmentTick ?? 0.5) - dt;
      if (e.ailmentTick <= 0) {
        e.ailmentTick = 0.5;
        let dotDmg = 0;
        let dotColor = "#ff9642";
        if (e.igniteTimer > 0) { dotDmg += Math.round((e.igniteDps || 4) * 0.5); dotColor = "#ff8238"; }
        if (e.poisonStacks && e.poisonStacks.length > 0) {
          const pSum = e.poisonStacks.reduce((s, st) => s + st.dps, 0);
          dotDmg += Math.round(pSum * 0.5);
          dotColor = "#8ef060";
        }
        if (e.bleedTimer > 0) {
          const moving = Math.hypot((e.vx || 0) + (e.kbx || 0), (e.vy || 0) + (e.kby || 0)) > 24;
          dotDmg += Math.round((e.bleedDps || 4) * 0.5 * (moving ? 1.8 : 1.0));
          dotColor = "#ff5e78";
        }
        if (dotDmg > 0) {
          this.damageEnemy(e, dotDmg, false, dotColor, false, true);
          if (e.hp <= 0) continue;
        }
      }
      // Golden Mimic Chest flees across arena and vanishes after 20s if not killed!
      if (e.def.isMimic) {
        e.mimicLife -= dt;
        if (e.mimicLife <= 0) { this.enemies.splice(i, 1); continue; }
      }
      if ((e.freezeTimer || 0) > 0) { e.vx = 0; e.vy = 0; continue; }

      // King Slime Leap Slam parabolic aerial arc!
      if (e.leapState) {
        const ls = e.leapState;
        ls.elapsed += dt;
        const p = Math.min(1, ls.elapsed / ls.dur);
        e.x = ls.sx + (ls.tx - ls.sx) * p;
        e.y = ls.sy + (ls.ty - ls.sy) * p;
        e.airZ = Math.sin(p * Math.PI) * 105;
        e.vx = 0; e.vy = 0;
        if (p >= 1) {
          e.airZ = 0;
          e.leapState = null;
          // Pancake Stagger Window (1.6s, +35% dmg taken!)
          e.staggerTimer = 1.6;
          this.floatingNums.push({ x: e.x, y: e.y - e.def.radius - 12, text: "💫 壓扁破綻！", color: "#ffe570", scale: 1.15, life: 1.1 });
        }
        continue;
      }

      // Heavy Slime Guard High-Speed Bull Rush Charge!
      if (e.chargeState) {
        const cs = e.chargeState;
        cs.life -= dt;
        const rushSpd = 295;
        e.vx = Math.cos(cs.angle) * rushSpd;
        e.vy = Math.sin(cs.angle) * rushSpd;
        e.x = Math.max(b.minX + 12, Math.min(b.maxX - 12, e.x + e.vx * dt));
        e.y = Math.max(b.minY + 12, Math.min(b.maxY - 12, e.y + e.vy * dt));
        e.facing = e.vx >= 0 ? 1 : -1;
        if (!cs.hitHero && Math.hypot(this.hero.x - e.x, this.hero.y - e.y) <= e.def.radius + 22) {
          cs.hitHero = true;
          this.damageHero(Math.max(1, Math.round(cs.dmg * (1 - boboMit))));
        }
        for (const comp of livingComps) {
          if (!cs.hitComps.has(comp.uid) && Math.hypot(comp.x - e.x, comp.y - e.y) <= e.def.radius + 18) {
            cs.hitComps.add(comp.uid);
            this.damageCompanion(comp, Math.max(1, Math.round(cs.dmg * 0.85)));
          }
        }
        if (cs.life <= 0) {
          e.chargeState = null;
          // Exhausted dizzy stagger window after bull rush!
          e.staggerTimer = 1.8;
          this.floatingNums.push({ x: e.x, y: e.y - e.def.radius - 10, text: "💫 衝撞破綻！", color: "#ffe570", scale: 1.05, life: 1.0 });
        }
        continue;
      }

      // Dizzy Stagger Punish Window (cannot move or attack, takes +35% dmg!)
      if ((e.staggerTimer || 0) > 0) {
        e.vx = 0; e.vy = 0;
        continue;
      }

      // Boss HP Milestone Escorts & 50% Enrage Dragon-Scale Shield!
      if (e.def.isKingSlime) {
        const pct = e.hp / Math.max(1, e.maxHp);
        if ((e.bossReinforceIdx === 0 && pct <= 0.65) || (e.bossReinforceIdx === 1 && pct <= 0.32)) {
          e.bossReinforceIdx++;
          this.floatingNums.push({ x: e.x, y: e.y - e.def.radius - 14, text: "👑 王族分裂！", color: "#8ee4ff", scale: 1.2, life: 1.1 });
          if (SFX.playBoing) SFX.playBoing(1.5);
          for (let k = -1; k <= 1; k += 2) {
            const sy = Math.max(b.minY + 14, Math.min(b.maxY - 14, e.y + k * 42));
            this.spawnEnemyFromEntry({ kind: "goblin", x: Math.min(b.maxX - 18, e.x + 24), y: sy, edgeX: this.width - 14, edgeY: sy });
          }
        }
      } else if (e.def.isBoss && !e.enraged && e.hp <= e.maxHp * 0.5) {
        e.enraged = true;
        e.shield = Math.round(e.maxHp * 0.25);
        e.hadBreakableShield = true;
        e.slowTimer = 0; e.vulnTimer = 0;
        this.screenShake = 9;
        if (SFX.playBossRoar) SFX.playBossRoar();
        this.floatingNums.push({ x: e.x, y: e.y - e.def.radius - 14, text: "🔥 魔龍狂暴·龍鱗護盾!", color: "#ff5e3a", scale: 1.35, life: 1.35 });
        this.effects.push({ type: "ring", x: e.x, y: e.y, radius: 138, color: e.def.isFrostBoss ? "#66d4ff" : "#ff5238", life: 0.45, maxLife: 0.45 });
        for (let k = 0; k < 8; k++) {
          const ang = (Math.PI * 2 * k) / 8;
          this.enemyProjectiles.push({
            x: e.x, y: e.y, vx: Math.cos(ang) * 205, vy: Math.sin(ang) * 205,
            dmg: Math.round(14 * (this.difficulty?.dmgMult || 1.0)),
            color: e.def.isFrostBoss ? "#8ee4ff" : "#ff883d", radius: 9.5, grievous: true
          });
        }
        // Summon 2 elite guards with Dragon roar
        for (let k = -1; k <= 1; k += 2) {
          const sy = Math.max(b.minY + 18, Math.min(b.maxY - 18, e.y + k * 54));
          this.spawnEnemyFromEntry({ kind: "knight", x: this.width + 18, y: sy, edgeX: this.width - 14, edgeY: sy });
        }
      }

      if ((e.spawnGraceTimer || 0) > 0) e.spawnGraceTimer = Math.max(0, e.spawnGraceTimer - dt);
      if ((e.burnTimer || 0) > 0) {
        e.burnTimer -= dt;
        e.burnTick = (e.burnTick || 0) + dt;
        if (e.burnTick >= 0.5) {
          e.burnTick -= 0.5;
          const bDmg = Math.max(2, Math.round((e.burnDps || 6) * 0.5));
          this.damageEnemy(e, bDmg, false, "#ff8c42", true);
          if (e.hp <= 0) continue;
        }
      }
      const frenzied = e.affix === "frenzied" && e.hp <= e.maxHp * 0.5;
      const rageSpd = (e.enraged ? 1.24 : 1.0) * (frenzied ? 1.35 : 1.0) * ((e.shieldStanceTimer || 0) > 0 ? 0.72 : 1.0);
      const maxSlow = e.def.isBoss ? 0.30 : (e.def.elite ? 0.45 : 0.60);
      const effSlow = e.slowTimer > 0 ? Math.min(maxSlow, e.slowFactor) : 0;
      const spd = e.def.speed * evSpdMult * rageSpd * (1 - effSlow);

      // Select Target: Decoy -> Base (Defense Mode) or Nearest Living Companion / Hero
      const heroRad = this.hero.physRadius || 20;
      let targetObj = { kind: "hero", x: this.hero.x, y: this.hero.y, radius: heroRad };
      if (decoy && (decoy.hp === undefined || decoy.hp > 0) && Math.hypot(decoy.x - e.x, decoy.y - e.y) < 220) {
        targetObj = { kind: "decoy", ref: decoy, x: decoy.x, y: decoy.y, radius: 14 };
      } else if (this.base.active) {
        const dBase = Math.hypot(this.base.x - e.x, this.base.y - e.y);
        const dHero = Math.hypot(this.hero.x - e.x, this.hero.y - e.y);
        if (dHero < 88 && dHero < dBase) targetObj = { kind: "hero", x: this.hero.x, y: this.hero.y, radius: heroRad };
        else targetObj = { kind: "base", x: this.base.x, y: this.base.y, radius: 32 };
        for (const comp of livingComps) {
          const dc = Math.hypot(comp.x - e.x, comp.y - e.y);
          if (dc < 78 && dc < dBase) { targetObj = { kind: "comp", ref: comp, x: comp.x, y: comp.y, radius: comp.physRadius || 16 }; break; }
        }
      } else {
        // v12.0 Slotbound Position-Based Frontline Tank Aggro! Frontline unit (highest X) intercepts enemies first!
        const heroTaunt = (this.board.boardStats?.heroLoadout?.tauntBonus || 0) + ((this.hero.homeRatioX ?? 0.42) >= 0.68 ? 35 : 0);
        let bestScore = Math.hypot(this.hero.x - e.x, this.hero.y - e.y) - this.hero.x * 0.65 - heroTaunt;
        for (const comp of livingComps) {
          const dc = Math.hypot(comp.x - e.x, comp.y - e.y);
          const compFrontBonus = ((comp.homeRatioX ?? 0.5) >= 0.55 || comp.role === "melee") ? 46 : 0;
          const compTankTaunt = (comp.item?.computed?.tankDR || 0) > 0 ? 38 : 0;
          const score = dc - comp.x * 0.65 - compFrontBonus - compTankTaunt;
          if (score < bestScore) {
            bestScore = score;
            targetObj = { kind: "comp", ref: comp, x: comp.x, y: comp.y, radius: comp.physRadius || 16 };
          }
        }
      }

      const dx = targetObj.x - e.x, dy = targetObj.y - e.y, dist = Math.hypot(dx, dy) || 1;
      const stopRange = e.def.ranged ? e.def.range : ((e.physRadius || e.def.radius) + targetObj.radius + 8);
      const kbSpd = Math.hypot(e.kbx || 0, e.kby || 0);

      // Pause walking while winding up a telegraphed skill!
      if ((e.stunTimer || 0) > 0 || (e.windupTimer || 0) > 0) {
        e.vx = 0; e.vy = 0;
      } else if (dist > stopRange) {
        const steerScale = kbSpd > 140 ? 0.25 : 1.0;
        e.vx = (dx / dist) * spd * steerScale; e.vy = (dy / dist) * spd * steerScale;
        e.x += e.vx * dt; e.y += e.vy * dt;
      } else {
        e.atkTimer -= dt * atkSpdMult * (frenzied ? 1.35 : 1.0);
        if (e.atkTimer <= 0) {
          e.atkTimer = e.def.isBoss ? 1.55 : (e.def.ranged ? 1.85 : 1.32);
          const dealt = Math.max(1, Math.round(e.def.dmg * evDmgMult));
          if (targetObj.kind === "decoy" && targetObj.ref) {
            targetObj.ref.hp = (targetObj.ref.hp ?? 75) - dealt;
            if (targetObj.ref.hp <= 0) targetObj.ref.life = 0;
          } else if (e.def.ranged) {
            this.enemyProjectiles.push({
              x: e.x, y: e.y, vx: (dx / dist) * 215, vy: (dy / dist) * 215,
              dmg: dealt, color: e.def.isFrostBoss ? "#7ee0ff" : (e.def.isBoss ? "#ff683b" : "#b380f2"),
              radius: e.def.isBoss ? 10 : 6.5, grievous: e.affix === "grievous"
            });
          } else if (targetObj.kind === "base") {
            this.damageBase(dealt);
          } else if (targetObj.kind === "comp" && targetObj.ref) {
            this.damageCompanion(targetObj.ref, dealt, e);
            if (e.affix === "grievous") this.hero.grievousTimer = Math.max(this.hero.grievousTimer || 0, 4.0);
          } else {
            this.damageHero(Math.max(1, Math.round(dealt * (1 - boboMit))), e);
            if (e.affix === "grievous") this.hero.grievousTimer = Math.max(this.hero.grievousTimer || 0, 4.0);
          }
        }
      }
      if (Math.abs(dx) > 4) e.facing = dx >= 0 ? 1 : -1;

      // === v8.5 SIGNATURE TELEGRAPHED MONSTER SKILLS (Medium / Large Elites) ===
      if (!e.def.isBoss && !e.def.isMimic && e.x < this.width - 14 && (e.windupTimer || 0) <= 0) {
        e.skillTimer = (e.skillTimer ?? 99) - dt;
        if (e.skillTimer <= 0) {
          const skillDmg = Math.max(6, Math.round(e.def.dmg * evDmgMult * 1.55));
          if (e.kind === "shroom_brute" && dist <= 135) {
            // 🍄 Spore Slam: 1.15s chalk red circle around itself!
            e.skillTimer = 5.4;
            e.windupTimer = 1.15;
            this.telegraphs.push({
              kind: "circle", x: e.x, y: e.y, radius: 76, dmg: skillDmg,
              life: 1.15, maxLife: 1.15, color: "#e85a4f", slowSec: 2.0,
              caster: e, followCaster: true, cancelOnCasterDeath: true
            });
          } else if (e.kind === "knight") {
            // 🛡️ Raised Shield Stance (2.6s frontal 55% DR + knockback immunity)
            e.skillTimer = 6.4;
            e.shieldStanceTimer = 2.6;
            this.effects.push({ type: "ring", x: e.x, y: e.y, radius: e.def.radius + 14, color: "#dce6f2", life: 0.3, maxLife: 0.3 });
            if (SFX.playClang) SFX.playClang();
          } else if (e.kind === "mage") {
            // 🔮 Arcane Strike Circle under hero/ally + Shield nearby frontline ally every 2nd cast!
            e.skillTimer = 5.6;
            e.skillCount = (e.skillCount || 0) + 1;
            e.windupTimer = 0.55;
            this.telegraphs.push({
              kind: "circle", x: targetObj.x, y: targetObj.y, radius: 54, dmg: skillDmg,
              life: 1.3, maxLife: 1.3, color: "#a06cd5", caster: e, cancelOnCasterDeath: false
            });
            if (e.skillCount % 2 === 0) {
              const ally = this.enemies.find(a => a !== e && a.hp > 0 && !a.def.ranged && (a.shield || 0) < a.maxHp * 0.15);
              if (ally) {
                ally.shield = (ally.shield || 0) + Math.round(ally.maxHp * 0.22);
                this.effects.push({ type: "ring", x: ally.x, y: ally.y, radius: ally.def.radius + 12, color: "#d4b3ff", life: 0.32, maxLife: 0.32 });
              }
            }
          } else if (e.kind === "hornet_sprite" && dist <= 240) {
            // 🐝 Aerial Stinger Dive Bomb: 1.05s red circle -> swoops down & lands 1.7s!
            e.skillTimer = 5.4;
            e.windupTimer = 0.85;
            const tx = targetObj.x, ty = targetObj.y;
            this.telegraphs.push({
              kind: "circle", x: tx, y: ty, radius: 48, dmg: skillDmg,
              life: 1.05, maxLife: 1.05, color: "#e8b339", caster: e, cancelOnCasterDeath: true,
              onImpact: () => {
                if (!e || e.hp <= 0) return;
                e.x = Math.max(b.minX + 18, Math.min(b.maxX - 18, tx));
                e.y = Math.max(b.minY + 14, Math.min(b.maxY - 14, ty));
                e.landTimer = 1.75;
                e.airZ = 0;
              }
            });
          } else if (e.kind === "wind_griffin") {
            // 🦅 Large Aerial Elite Wind Griffin: Twin Wind Blades OR Dive Slam (-> 1.6s Stagger!)
            e.skillTimer = 5.6;
            e.skillCount = (e.skillCount || 0) + 1;
            if (e.skillCount % 2 === 1) {
              e.windupTimer = 1.05;
              const baseAng = Math.atan2(targetObj.y - e.y, targetObj.x - e.x);
              this.telegraphs.push({
                kind: "line", x: e.x, y: e.y, angle: baseAng, length: 240, width: 42,
                dmg: Math.round(skillDmg * 0.9), life: 1.05, maxLife: 1.05, color: "#5cb8e4", caster: e, cancelOnCasterDeath: true,
                onImpact: () => {
                  if (!e || e.hp <= 0) return;
                  for (const off of [-0.18, 0.18]) {
                    const a = baseAng + off;
                    this.enemyProjectiles.push({
                      x: e.x, y: e.y, vx: Math.cos(a) * 235, vy: Math.sin(a) * 235,
                      dmg: Math.round(e.def.dmg * evDmgMult * 0.9), color: "#9ee8ff", radius: 9
                    });
                  }
                }
              });
            } else {
              // Aerial Dive Slam -> Lands with 1.6s Stagger Punish Window!
              const tx = Math.max(b.minX + 30, Math.min(b.maxX - 30, targetObj.x));
              const ty = Math.max(b.minY + 20, Math.min(b.maxY - 20, targetObj.y));
              e.leapState = { sx: e.x, sy: e.y, tx, ty, elapsed: 0, dur: 1.15 };
              this.telegraphs.push({
                kind: "circle", x: tx, y: ty, radius: 74, dmg: Math.round(skillDmg * 1.1),
                life: 1.15, maxLife: 1.15, color: "#6ea8d6", caster: e, cancelOnCasterDeath: true,
                onImpact: () => {
                  if (!e || e.hp <= 0) return;
                  e.landTimer = 2.0;
                  e.airZ = 0;
                }
              });
            }
          } else if (e.kind === "elite_slime_guard" && dist <= 250) {
            // 🔵 Bull Rush Charge Arrow (1.05s) -> Rocket Charge -> 1.8s Dizzy Stagger Window!
            e.skillTimer = 6.8;
            e.windupTimer = 1.05;
            const ang = Math.atan2(targetObj.y - e.y, targetObj.x - e.x);
            this.telegraphs.push({
              kind: "line", x: e.x, y: e.y, angle: ang, length: 195, width: 44, dmg: Math.round(skillDmg * 1.1),
              life: 1.05, maxLife: 1.05, color: "#e85a4f", caster: e, cancelOnCasterDeath: true,
              onImpact: (tg) => {
                if (!e || e.hp <= 0) return;
                e.chargeState = { angle: tg.angle, life: 0.62, dmg: tg.dmg, hitHero: false, hitComps: new Set() };
                if (SFX.playBoing) SFX.playBoing(1.2);
              }
            });
          } else if (e.kind === "golem") {
            // 🗿 3-Way Seismic Wave Fan!
            e.skillTimer = 6.4;
            e.windupTimer = 1.0;
            const baseAng = Math.atan2(targetObj.y - e.y, targetObj.x - e.x);
            this.telegraphs.push({
              kind: "circle", x: e.x, y: e.y, radius: 66, dmg: Math.round(skillDmg * 0.85),
              life: 1.0, maxLife: 1.0, color: "#d49b38", caster: e, followCaster: true, cancelOnCasterDeath: true,
              onImpact: () => {
                if (!e || e.hp <= 0) return;
                for (const off of [-0.36, 0, 0.36]) {
                  const a = baseAng + off;
                  this.enemyProjectiles.push({
                    x: e.x, y: e.y, vx: Math.cos(a) * 195, vy: Math.sin(a) * 195,
                    dmg: Math.round(e.def.dmg * evDmgMult * 0.85), color: "#c9a87c", radius: 10
                  });
                }
              }
            });
          }
        }
      }

      // === v8.5 BOSS MULTI-PATTERN TELEGRAPH SHOWDOWN ===
      if (e.def.isBoss && (e.windupTimer || 0) <= 0) {
        e.bossSkillTimer -= dt;
        if (e.bossSkillTimer <= 0) {
          const baseCd = e.def.isKingSlime ? 4.4 : (e.def.isFrostBoss ? 4.2 : 4.0);
          e.bossSkillTimer = e.enraged ? baseCd * 0.78 : baseCd;
          e.bossPatternIdx = (e.bossPatternIdx || 0) + 1;
          const bossDmg = Math.max(10, Math.round(e.def.dmg * evDmgMult * 1.45));

          if (e.def.isKingSlime) {
            if (e.bossPatternIdx % 2 === 1) {
              // 👑 Pattern A: Royal Leap Slam (1.25s red circle -> airborne leap -> 1.6s Pancake Stagger!)
              const tx = Math.max(b.minX + 36, Math.min(b.maxX - 36, this.hero.x));
              const ty = Math.max(b.minY + 24, Math.min(b.maxY - 24, this.hero.y));
              e.leapState = { sx: e.x, sy: e.y, tx, ty, elapsed: 0, dur: 1.25 };
              this.telegraphs.push({
                kind: "circle", x: tx, y: ty, radius: 86, dmg: Math.round(bossDmg * 1.15),
                life: 1.25, maxLife: 1.25, color: "#ff5c4d", caster: e, cancelOnCasterDeath: true
              });
              if (SFX.playBoing) SFX.playBoing(1.6);
            } else {
              // 👑 Pattern B: 5-Orb Readable Royal Jelly Spread
              const baseAng = Math.atan2(targetObj.y - e.y, targetObj.x - e.x);
              for (const k of [-2, -1, 0, 1, 2]) {
                const ang = baseAng + k * 0.28;
                this.enemyProjectiles.push({
                  x: e.x, y: e.y, vx: Math.cos(ang) * 178, vy: Math.sin(ang) * 178,
                  dmg: Math.round(bossDmg * 0.65), color: "#6ecbff", radius: 10.5
                });
              }
              if (SFX.playBoing) SFX.playBoing(1.3);
            }
          } else {
            // 🐉 Lava / Frost Dragon 3-Pattern Cycle: Sweeping Breath -> Meteor/Icicle Rain -> Orb Volley
            const pat = e.bossPatternIdx % 3;
            const isFrost = !!e.def.isFrostBoss;
            if (pat === 1) {
              // Breath Lane Telegraph (1.4s windup -> 1.25s roaring breath beam!)
              const ang = Math.atan2(this.hero.y - e.y, this.hero.x - e.x);
              e.windupTimer = 2.4;
              this.telegraphs.push({
                kind: "breath", x: e.x, y: e.y, angle: ang, length: 340, width: 54,
                dmg: Math.round(bossDmg * 0.34), life: 1.4, maxLife: 1.4, burstDuration: 1.25,
                active: false, isFrost, color: isFrost ? "#4fc3f7" : "#ff5733", caster: e, cancelOnCasterDeath: true
              });
              if (SFX.playBossRoar) SFX.playBossRoar();
            } else if (pat === 2) {
              // 4-Circle Sky Meteor / Icicle Rain!
              e.windupTimer = 0.8;
              for (let k = 0; k < 4; k++) {
                const cx = k === 0 ? this.hero.x : (b.minX + 45 + Math.random() * (b.maxX - b.minX - 90));
                const cy = k === 0 ? this.hero.y : (b.minY + 25 + Math.random() * (b.maxY - b.minY - 50));
                this.telegraphs.push({
                  kind: "circle", x: cx, y: cy, radius: 52, dmg: Math.round(bossDmg * 0.85),
                  life: 1.2 + k * 0.14, maxLife: 1.2 + k * 0.14,
                  color: isFrost ? "#5bc8f5" : "#ff6b3d", caster: e, cancelOnCasterDeath: false
                });
              }
              if (SFX.playCast) SFX.playCast(isFrost ? "frost" : "fire");
            } else {
              // Spread Volley
              const baseAng = Math.atan2(targetObj.y - e.y, targetObj.x - e.x);
              const spread = isFrost ? [-2, -1, 0, 1, 2] : [-1, 0, 1];
              for (const k of spread) {
                const ang = baseAng + k * 0.24;
                this.enemyProjectiles.push({
                  x: e.x, y: e.y, vx: Math.cos(ang) * 215, vy: Math.sin(ang) * 215,
                  dmg: Math.round(bossDmg * 0.62), color: isFrost ? "#8ee4ff" : "#ff9b3d", radius: 9.5
                });
              }
              if (SFX.playCast) SFX.playCast(isFrost ? "frost" : "fire");
            }
          }
        }
      }
    }
  }

  updateProjectiles(dt) {
    const b = this.getArenaBounds();
    const stats = this.board.boardStats || {};

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      // Spiral curve trajectory
      if (p.spiralRate) {
        const ang = Math.atan2(p.vy, p.vx) + p.spiralRate * dt;
        const spd = Math.hypot(p.vx, p.vy) || 220;
        p.vx = Math.cos(ang) * spd;
        p.vy = Math.sin(ang) * spd;
      }
      // Boomerang outbound -> turnaround -> return to caster!
      if (p.isBoomerang) {
        p.age = (p.age || 0) + dt;
        if (p.age >= (p.returnTime || 0.44)) {
          if (!p.turned) {
            p.turned = true;
            p.hitSet.clear(); // Allow hitting enemies again on return!
          }
          const ox = (p.ownerComp && !p.ownerComp.dead) ? p.ownerComp.x : this.hero.x;
          const oy = (p.ownerComp && !p.ownerComp.dead) ? p.ownerComp.y : this.hero.y;
          const dx = ox - p.x, dy = oy - p.y, d = Math.hypot(dx, dy) || 1;
          if (d < 22) { this.projectiles.splice(i, 1); continue; }
          p.vx += (dx / d) * 980 * dt;
          p.vy += (dy / d) * 980 * dt;
          const spd = Math.hypot(p.vx, p.vy);
          if (spd > 360) { p.vx = (p.vx / spd) * 360; p.vy = (p.vy / spd) * 360; }
        }
      }
      if (p.homing && this.enemies.length > 0) {
        const nearest = this.findNearestEnemy(p.x, p.y);
        if (nearest) {
          const desired = Math.atan2(nearest.y - p.y, nearest.x - p.x);
          const spd = Math.hypot(p.vx, p.vy) || 240;
          const cur = Math.atan2(p.vy, p.vx);
          let diff = desired - cur;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const nextAng = cur + Math.max(-5.5 * dt, Math.min(5.5 * dt, diff));
          p.vx = Math.cos(nextAng) * spd; p.vy = Math.sin(nextAng) * spd;
        }
      }

      // Wind Strip accelerates passing projectiles (+35%!)
      if (this.windStrip && Math.abs(p.y - this.windStrip.y) <= this.windStrip.h * 0.5) {
        p.vx += this.windStrip.dir * 260 * dt;
      }
      p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;

      if (p.bouncesLeft > 0) {
        if (p.x < b.minX || p.x > b.maxX) { p.vx *= -1; p.x = Math.max(b.minX, Math.min(b.maxX, p.x)); p.bouncesLeft--; p.hitSet.clear(); }
        if (p.y < b.minY || p.y > b.maxY) { p.vy *= -1; p.y = Math.max(b.minY, Math.min(b.maxY, p.y)); p.bouncesLeft--; p.hitSet.clear(); }
      }

      if (p.life <= 0 || p.x > this.width + 60 || p.x < -60 || p.y < -60 || p.y > this.height + 60) {
        this.projectiles.splice(i, 1); continue;
      }

      for (const e of this.enemies) {
        if (p.hitSet.has(e)) continue;
        if (Math.hypot(e.x - p.x, e.y - p.y) <= e.def.radius + p.radius) {
          p.hitSet.add(e);
          this.onProjectileHit(p, e);
          if (p.bouncesLeft > 0) {
            p.bouncesLeft--;
            const other = this.enemies.find(cand => cand !== e);
            const spd = Math.hypot(p.vx, p.vy) * 1.05;
            const ang = other ? Math.atan2(other.y - p.y, other.x - p.x) : Math.atan2(-p.vy, -p.vx);
            p.vx = Math.cos(ang) * spd; p.vy = Math.sin(ang) * spd;
            p.hitSet.clear(); p.hitSet.add(e);
            break;
          } else if (p.pierceLeft > 0) p.pierceLeft--;
          else { this.projectiles.splice(i, 1); break; }
        }
      }
    }

    for (let i = this.enemyProjectiles.length - 1; i >= 0; i--) {
      const p = this.enemyProjectiles[i];
      p.x += p.vx * dt; p.y += p.vy * dt;
      let consumed = false;

      if (Math.hypot(this.hero.x - p.x, this.hero.y - p.y) < (this.hero.physRadius || 20) + p.radius + 2) {
        if (stats.reflectProjectiles && Math.random() < 0.25) {
          this.projectiles.push({
            x: p.x, y: p.y, vx: -p.vx * 1.3, vy: -p.vy * 1.3,
            dmg: Math.round(p.dmg * 1.8), crit: 0.2, aoe: 0, slow: 0, pierceLeft: 1, bouncesLeft: 0, homing: false,
            color: "#8ce0ff", accent: "#ffffff", radius: p.radius, life: 1.5, hitSet: new Set()
          });
          this.floatingNums.push({ x: this.hero.x, y: this.hero.y - 34, text: "🛡 盾反!", color: "#8ce0ff", scale: 1.0, life: 0.7 });
          SFX.playClang();
        } else {
          this.damageHero(p.dmg);
          if (p.grievous) this.hero.grievousTimer = Math.max(this.hero.grievousTimer || 0, 4.0);
        }
        consumed = true;
      }

      if (!consumed && this.base.active && Math.hypot(this.base.x - p.x, this.base.y - p.y) < 32 + p.radius) {
        this.damageBase(p.dmg);
        consumed = true;
      }

      if (!consumed) {
        for (const comp of this.companions) {
          if (comp.dead) continue;
          if (Math.hypot(comp.x - p.x, comp.y - p.y) < (comp.physRadius || 16) + p.radius + 1) {
            this.damageCompanion(comp, p.dmg, p);
            consumed = true;
            break;
          }
        }
      }

      if (consumed || p.x < -40 || p.x > this.width + 40 || p.y < -40 || p.y > this.height + 40) {
        this.enemyProjectiles.splice(i, 1);
      }
    }
  }

  stepArenaPhysics(dt) {
    if (!this.physics) return;
    for (let i = this.physicsFields.length - 1; i >= 0; i--) {
      this.physicsFields[i].life -= dt;
      if (this.physicsFields[i].life <= 0) this.physicsFields.splice(i, 1);
    }

    const fields = [...this.physicsFields];
    for (const v of this.vortices) {
      fields.push({ kind: "vortex", x: v.x, y: v.y, radius: v.radius * 1.5, strength: 420 });
    }
    for (const z of this.groundZones) {
      fields.push({ kind: z.physKind || "caramel", x: z.x, y: z.y, radius: z.radius, strength: 300 });
    }

    // Static solid arena obstacles (Defense Sacred Tree Base + deployed Jelly Turrets)
    const obstacles = [];
    if (this.base && this.base.active && this.base.hp > 0) {
      obstacles.push({ x: this.base.x, y: this.base.y, radius: 32, kind: "base" });
    }
    for (const t of (this.turrets || [])) {
      if (t.life > 0) obstacles.push({ x: t.x, y: t.y, radius: 13, kind: "turret" });
    }

    this.physics.stepAll(dt, {
      hero: this.hero,
      companions: this.companions,
      enemies: this.enemies,
      obstacles,
      fields,
      bumpers: this.bumpers,
      bounds: this.getArenaBounds(),
      leashX: this.getLeashX(),
      draggingUnit: this.draggingUnit,
      callbacks: {
        onWallSlam: (e, impactSpeed) => {
          if (window.PhaserFX) window.PhaserFX.emitWallSlam(e.x, e.y, "#ffd166");
          const slamDmg = Math.max(3, Math.round(impactSpeed * 0.055));
          if (this.runStats) this.runStats.wallSlams++;
          this.applyAilment(e, "rock", slamDmg, true);
          this.damageEnemy(e, slamDmg, false, "#fff0a8", true);
          this.floatingNums.push({ x: e.x, y: e.y - e.def.radius - 10, text: `💥撞牆 ${slamDmg}`, color: "#ffe478", scale: 0.95, life: 0.65 });
          this.effects.push({ type: "ring", x: e.x, y: e.y, radius: e.def.radius + 18, color: "#fff4c2", life: 0.24, maxLife: 0.24 });
          this.screenShake = Math.max(this.screenShake, 3);
          SFX.playClang();
        },
        onDominoHit: (a, b, impactSpeed) => {
          const hitDmg = Math.max(3, Math.round(impactSpeed * 0.06));
          this.damageEnemy(a, hitDmg, false, "#ffd88a");
          this.damageEnemy(b, hitDmg, false, "#ffd88a");
          const mx = (a.x + b.x) * 0.5, my = (a.y + b.y) * 0.5;
          this.effects.push({ type: "spark", x: mx, y: my, vx: 0, vy: -18, radius: 5, color: "#fff099", life: 0.22, maxLife: 0.22 });
          SFX.playHit();
        },
        onBumperHit: (e, bmp, boost) => {
          const bmpDmg = Math.max(4, Math.round(boost * 0.065));
          this.damageEnemy(e, bmpDmg, false, "#ff9ec4");
          this.effects.push({ type: "ring", x: bmp.x, y: bmp.y, radius: bmp.radius + 22, color: "#ffb8d2", life: 0.26, maxLife: 0.26 });
          SFX.playBoing(2);
        },
        onBodyBump: (a, b, impact) => {
          const mx = (a.ref.x + b.ref.x) * 0.5, my = (a.ref.y + b.ref.y) * 0.5;
          if (this.effects.length < 70 && impact >= 95) {
            this.effects.push({ type: "puff", x: mx, y: my, color: "#fff8e7", radius: 7, life: 0.18, maxLife: 0.18 });
          }
        }
      }
    });
  }

  onProjectileHit(p, enemy) {
    this._activeCastUid = p.sourceUid ?? null;
    this._activeCastItem = p.sourceItem ?? null;
    const isCrit = Math.random() < p.crit;
    const dmg = Math.round(p.dmg * (isCrit ? 1.65 : 1));
    this.damageEnemy(enemy, dmg, isCrit, p.accent);
    // v10.0 Mythic Rainbow Slime projectile applies 2 random elemental ailments on hit!
    if (p.isRainbowProj && enemy && enemy.hp > 0) {
      const els = ["fire", "frost", "volt", "leaf", "rock"];
      const i1 = Math.floor(Math.random() * els.length);
      const i2 = (i1 + 1 + Math.floor(Math.random() * (els.length - 1))) % els.length;
      this.applyAilment(enemy, els[i1], dmg, false);
      this.applyAilment(enemy, els[i2], dmg, false);
    }
    SFX.playHit();
    // Fork Support Gem: split into 2 angled child projectiles on first hit!
    if ((p.forkLeft || 0) > 0 && this.projectiles.length < 90) {
      p.forkLeft--;
      const baseAng = Math.atan2(p.vy, p.vx);
      const spd = Math.hypot(p.vx, p.vy) || 260;
      for (const off of [-0.61, 0.61]) {
        const hitSet = new Set([enemy]);
        this.projectiles.push({
          sourceUid: p.sourceUid, sourceItem: p.sourceItem,
          x: enemy.x, y: enemy.y, vx: Math.cos(baseAng + off) * spd, vy: Math.sin(baseAng + off) * spd,
          dmg: Math.max(4, Math.round(p.dmg * 0.7)), crit: p.crit, aoe: Math.round((p.aoe || 0) * 0.65), slow: p.slow,
          pierceLeft: 0, bouncesLeft: Math.max(0, (p.bouncesLeft || 0) - 1), homing: p.homing, forkLeft: 0,
          knockback: Math.round((p.knockback || 0) * 0.7),
          color: p.color, accent: p.accent, radius: Math.max(6, p.radius * 0.8), life: 1.4, hitSet
        });
      }
    }
    if (this.physics && (p.knockback || 0) > 0) {
      const pSpd = Math.hypot(p.vx, p.vy) || 1;
      this.physics.applyImpulse(enemy, (p.vx / pSpd) * p.knockback, (p.vy / pSpd) * p.knockback);
    }
    if (p.markVuln > 0) {
      enemy.vulnTimer = Math.max(enemy.vulnTimer || 0, p.markVuln);
    }
    if (p.slow > 0) {
      const slowCap = enemy.def?.isBoss ? 0.30 : (enemy.def?.elite ? 0.45 : 0.55);
      enemy.slowTimer = 2.2; enemy.slowFactor = Math.min(slowCap, p.slow);
      if (p.slow >= 0.32 && this.physicsFields.filter(f => f.kind === "ice").length < 4) {
        this.physicsFields.push({ kind: "ice", x: enemy.x, y: enemy.y, radius: 66, life: 3.0, maxLife: 3.0 });
      }
    }
    if (p.ignite) {
      enemy.burnTimer = Math.max(enemy.burnTimer || 0, 3.0);
      enemy.burnDps = Math.max(enemy.burnDps || 0, Math.max(4, Math.round(dmg * 0.25)));
    }
    if (p.aoe > 0) {
      this.effects.push({ type: "ring", x: enemy.x, y: enemy.y, radius: p.aoe, color: p.color, life: 0.25, maxLife: 0.25 });
      if (this.physics && p.aoe >= 36) {
        this.physics.applyRadialImpulse(this.enemies, enemy.x, enemy.y, p.aoe + 14, p.knockback || 180);
      }
      for (const other of [...this.enemies]) {
        if (other === enemy) continue;
        if (Math.hypot(other.x - enemy.x, other.y - enemy.y) <= p.aoe + other.def.radius) {
          this.damageEnemy(other, Math.round(dmg * 0.65), false, p.accent, true);
          if (p.ignite) {
            other.burnTimer = Math.max(other.burnTimer || 0, 2.5);
            other.burnDps = Math.max(other.burnDps || 0, Math.max(4, Math.round(dmg * 0.2)));
          }
        }
      }
    }
  }

  updateEffectsAndNumbers(dt) {
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const ef = this.effects[i];
      ef.life -= dt;
      if (ef.vx) ef.x += ef.vx * dt;
      if (ef.vy) ef.y += ef.vy * dt;
      if (ef.life <= 0) this.effects.splice(i, 1);
    }
    for (let i = this.floatingNums.length - 1; i >= 0; i--) {
      this.floatingNums[i].life -= dt; this.floatingNums[i].y -= 28 * dt;
      if (this.floatingNums[i].life <= 0) this.floatingNums.splice(i, 1);
    }
  }

  damageEnemy(enemy, rawDmg, isCrit, color, isAoeOrWall = false, isDot = false) {
    if (!enemy || !Number.isFinite(rawDmg) || rawDmg <= 0) return;
    // v12.0 Anti-Spawn-Camp Entry Protection: enemies stepping in from right edge cannot be instant-killed off-screen!
    if ((enemy.spawnGraceTimer || 0) > 0 && enemy.x > this.width * 0.86) return;
    let mult = (enemy.vulnTimer > 0 ? 1.22 : 1) * ((enemy.shockTimer || 0) > 0 ? 1.22 : 1);
    if ((enemy.staggerTimer || 0) > 0) {
      mult *= 1.35;
      color = "#ffe570";
    }
    const blockedByShieldStance = (enemy.shieldStanceTimer || 0) > 0 && !isDot;
    if (blockedByShieldStance) {
      mult *= (enemy.vulnTimer > 0 ? 0.65 : 0.45);
      if (Math.random() < 0.35 && this.effects.length < 140) {
        this.effects.push({ type: "spark", x: enemy.x + (enemy.facing || 1) * 14, y: enemy.y, vx: (enemy.facing || 1) * 45, vy: -25, radius: 4.2, color: "#e3f2ff", life: 0.22, maxLife: 0.22 });
      }
    }
    if (isAoeOrWall && enemy.affix === "armored") mult *= 0.6;
    const caster = this._activeCastItem;
    const casterMorphs = caster?.computed?.morphs || [];
    // v10.0 Anti-Air Bonus (+25% dmg when ranged/anti-air hits an airborne enemy!)
    if (!isDot && this.isEnemyAirborne(enemy)) {
      if (caster?.computed?.canHitAir || caster?.def?.canHitAir || caster?.def?.isRainbow) {
        mult *= 1.25;
        if (!isCrit) color = "#9ee8ff";
      } else if (!caster) {
        // Hero melee swipe vs airborne target deals reduced 65% damage (never soft-locks)
        mult *= 0.65;
      }
    }
    if (!isDot && caster && caster.def?.element) {
      this.applyAilment(enemy, caster.def.element, rawDmg, false);
    }
    // Execute Support Gem: +55% dmg below 35% HP, instant cull non-Boss <= 10% HP!
    let executed = false;
    if (casterMorphs.includes("execute") && enemy.hp > 0) {
      const hpRatio = enemy.hp / (enemy.maxHp || 1);
      if (!enemy.def?.isBoss && !enemy.def?.elite && hpRatio <= 0.10) {
        executed = true;
      } else if (hpRatio <= 0.35) {
        mult *= 1.55;
      }
    }
    let dmg = executed ? enemy.hp + (enemy.shield || 0) : Math.max(1, Math.round(rawDmg * mult));
    // v8.5 Anti-Oneshot Soft Cap on Bosses (10% maxHp) and Large Elites (22% maxHp)
    if (!executed && !isDot) {
      if (enemy.def?.isBoss) dmg = Math.min(dmg, Math.max(25, Math.round(enemy.maxHp * 0.10)));
      else if (enemy.def?.sizeTier === "large") dmg = Math.min(dmg, Math.max(20, Math.round(enemy.maxHp * 0.22)));
    }
    if (this._activeCastUid != null) {
      this.waveDamageByUid.set(this._activeCastUid, (this.waveDamageByUid.get(this._activeCastUid) || 0) + dmg);
      if (this.runStats) {
        this.runStats.totalDmgByUid.set(this._activeCastUid, (this.runStats.totalDmgByUid.get(this._activeCastUid) || 0) + dmg);
      }
    }
    // Life Leech Support Gem (throttled 1.2s per slime)
    if (caster && casterMorphs.includes("leech") && (!caster.lastLeechAt || this.time - caster.lastLeechAt >= 1.2)) {
      caster.lastLeechAt = this.time;
      this.healHero(Math.max(2, Math.round(dmg * 0.06)));
    }
    let rem = dmg;
    const prevShield = enemy.shield || 0;
    if (prevShield > 0) {
      const abs = Math.min(prevShield, rem);
      enemy.shield -= abs;
      rem -= abs;
      // v8.5 Shield Break Stagger Punish Window (Golem Rock Armor / Dragon Scale Shield)!
      if (enemy.shield <= 0 && enemy.hadBreakableShield) {
        enemy.hadBreakableShield = false;
        enemy.staggerTimer = Math.max(enemy.staggerTimer || 0, enemy.def?.isBoss ? 2.2 : 1.6);
        this.screenShake = Math.max(this.screenShake, 7);
        this.effects.push({ type: "ring", x: enemy.x, y: enemy.y, radius: enemy.def.radius + 42, color: "#ffe570", life: 0.44, maxLife: 0.44 });
        this.floatingNums.push({ x: enemy.x, y: enemy.y - enemy.def.radius - 18, text: "💥 破盾暈眩！", color: "#ffe570", scale: 1.3, life: 1.2 });
        if (SFX.playClang) SFX.playClang();
      }
    }
    enemy.hp -= rem; enemy.hitFlash = 1.0; enemy.wobble = 1.0;
    if (!isDot && window.PhaserFX) window.PhaserFX.emitHit(enemy.x, enemy.y, color || "#fff3b0", isCrit);
    // v6.1 Sweeping Rainbow/Elemental Hero Attack Arc on Crit or Boss Hit!
    if (!isDot && (isCrit || (enemy.def.isBoss && Math.random() < 0.25)) && this.effects.length < 40) {
      this.effects.push({
        type: "arc_slash",
        x1: this.hero.x + 12, y1: this.hero.y - 6,
        x2: enemy.x, y2: enemy.y - 4,
        color: color || "#ffe066",
        life: 0.34, maxLife: 0.34
      });
    }
    // v6.1 Bouncing Meadow Gold Coins on Crit / Boss Hit / Kill!
    if (!isDot && (isCrit || enemy.def.isBoss || enemy.hp <= 0) && this.meadowCoins && this.meadowCoins.length < 36) {
      const coinCount = enemy.hp <= 0 ? (enemy.def.isBoss ? 10 : 3) : (isCrit ? 2 : 1);
      for (let k = 0; k < coinCount; k++) {
        this.meadowCoins.push({
          x: enemy.x + (Math.random() - 0.5) * 16,
          y: enemy.y - 6,
          vx: (Math.random() - 0.5) * 110,
          vy: -(90 + Math.random() * 95),
          floorY: enemy.y + enemy.def.radius * 0.65 + (Math.random() - 0.5) * 10,
          life: 1.8 + Math.random() * 0.8
        });
      }
    }
    if (executed) {
      this.floatingNums.push({ x: enemy.x, y: enemy.y - enemy.def.radius - 16, text: "💀處決!", color: "#ff85a2", scale: 1.15, life: 0.85 });
    }
    this.floatingNums.push({
      x: enemy.x + (Math.random() - 0.5) * 14, y: enemy.y - enemy.def.radius - 4,
      text: isCrit ? `${dmg}!` : `${dmg}`, color: isCrit ? "#ffe156" : (color || "#ffffff"),
      scale: isCrit ? 1.25 : 1.0, life: 0.6
    });
    if (enemy.hp <= 0) {
      const idx = this.enemies.indexOf(enemy);
      if (idx !== -1) {
        this.enemies.splice(idx, 1);
        this.killsThisRun++;
        this.effects.push({ type: "puff", x: enemy.x, y: enemy.y, color: "#fff8e7", radius: enemy.def.radius * 1.2, life: 0.35, maxLife: 0.35 });
        if (window.PhaserFX) {
          if (enemy.def.isMimic) window.PhaserFX.emitMimicJackpot(enemy.x, enemy.y);
          else window.PhaserFX.emitKillPop(enemy.x, enemy.y, enemy.def.color, Boolean(enemy.def.isBoss));
        }
        if (enemy.def.isBoss && this.callbacks.onEarnStarDust) {
          this.callbacks.onEarnStarDust(2, "boss", enemy.x, enemy.y);
          this.floatingNums.push({ x: enemy.x, y: enemy.y - 34, text: "+2⭐ 星屑", color: "#ffe66d", scale: 1.18, life: 1.1 });
        } else if (enemy.def.elite && this.callbacks.onEarnStarDust) {
          this.callbacks.onEarnStarDust(1, "elite", enemy.x, enemy.y);
          this.floatingNums.push({ x: enemy.x, y: enemy.y - 28, text: "+1⭐ 星屑", color: "#ffe66d", scale: 1.08, life: 0.95 });
        }
        if (enemy.def.isMimic) {
          if (this.runStats) this.runStats.mimicsKilled++;
          const morphGems = Object.values(GAME_DATA.ITEMS).filter(it => it.isMorphGem);
          const pick = morphGems[Math.floor(Math.random() * morphGems.length)];
          if (pick && this.callbacks.onFieldSlimeDrop) {
            this.callbacks.onFieldSlimeDrop(pick, pick.cells);
            this.floatingNums.push({ x: enemy.x, y: enemy.y - 20, text: `🎁掉落 ${pick.name}!`, color: "#ffe570", scale: 1.25, life: 1.4 });
          }
        } else if ((enemy.def.elite || enemy.def.isBoss || (this.waveTimer > 22 && Math.random() < 0.05)) && this.shapeEggsDroppedThisWave < 1) {
          const multiSlimes = Object.values(GAME_DATA.ITEMS).filter(it => it.isSlime && (it.volume || 1) >= 2);
          if (multiSlimes.length > 0) {
            this.shapeEggsDroppedThisWave++;
            const pick = multiSlimes[Math.floor(Math.random() * multiSlimes.length)];
            const shapeCells = this.board.getRandomShapeVariant ? this.board.getRandomShapeVariant(pick) : pick.cells;
            this.fieldDrops.push({ x: enemy.x, y: enemy.y, kind: "slime_egg", slimeDef: pick, shapeCells, life: 35.0 });
          }
        } else if (enemy.def.elite || Math.random() < 0.07) {
          this.fieldDrops.push({ x: enemy.x, y: enemy.y, kind: Math.random() < 0.62 ? "gold" : "berry", life: 12.0 });
        }
      }
    }
  }

  damageCompanion(comp, dmg, attacker = null) {
    if (comp.dead) return;
    if (this.godMode) { comp.hitFlash = 0.5; return; }
    const tankDR = comp.item?.computed?.tankDR || 0;
    const baseTaken = (comp.item && comp.item.deflateTimer > 0) ? Math.round(dmg * 1.25) : dmg;
    const taken = Math.max(1, Math.round(baseTaken * (1 - tankDR)));
    comp.hp = Math.max(0, comp.hp - taken);
    comp.hitFlash = 1.0;
    if (this.physics && attacker && attacker.x !== undefined) {
      const kdx = comp.x - attacker.x, kdy = comp.y - attacker.y, kd = Math.hypot(kdx, kdy) || 1;
      const force = attacker.def?.isBoss ? 220 : (attacker.def?.elite ? 150 : 95);
      this.physics.applyAllyImpulse(comp, (kdx / kd) * force, (kdy / kd) * force);
    } else {
      comp.physSquish = Math.max(comp.physSquish || 0, 0.55);
    }
    this.floatingNums.push({ x: comp.x, y: comp.y - 18, text: tankDR > 0 ? `🛡-${taken}` : `-${taken}`, color: tankDR > 0 ? "#a6e1ff" : "#ff9b85", scale: 0.9, life: 0.6 });
    const thorns = comp.item?.computed?.thornsPct || 0;
    if (thorns > 0 && attacker && attacker.hp > 0) {
      this.damageEnemy(attacker, Math.max(3, Math.round(dmg * thorns)), false, "#dbe6f2", false, true);
    }
    SFX.playHit();
    if (comp.hp <= 0) {
      comp.dead = true;
      comp.wasFallenPrevWave = true;
      this.deathsThisWave = (this.deathsThisWave || 0) + 1;
      comp.item.isFallen = true;
      comp.item.charge = 0;
      this.effects.push({ type: "puff", x: comp.x, y: comp.y, color: comp.item.def.accent || "#ffffff", radius: 22, life: 0.4, maxLife: 0.4 });
      this.floatingNums.push({ x: comp.x, y: comp.y - 26, text: "💫 史萊姆暈厥!", color: "#ffcf70", scale: 1.05, life: 1.0 });
      SFX.playShiver();
    }
  }

  damageBase(dmg) {
    if (!this.base.active) return;
    if (this.godMode) { this.base.hitFlash = 0.5; return; }
    this.base.hp = Math.max(0, this.base.hp - dmg);
    this.base.hitFlash = 1.0;
    this.floatingNums.push({ x: this.base.x, y: this.base.y - 42, text: `基地 -${dmg}`, color: "#ff6b57", scale: 1.1, life: 0.8 });
    SFX.playHit();
  }

  damageHero(dmg, attacker = null) {
    if (this.godMode) { this.hero.hitFlash = 0.4; return; }
    const loadout = this.board.boardStats?.heroLoadout || {};
    if ((loadout.dodge || 0) > 0 && Math.random() < loadout.dodge) {
      this.floatingNums.push({ x: this.hero.x, y: this.hero.y - 34, text: "💨 閃避!", color: "#a8ffcf", scale: 1.05, life: 0.7 });
      return;
    }
    this.hero.hitFlash = 1.0;
    if (this.physics && attacker && attacker.x !== undefined) {
      const kdx = this.hero.x - attacker.x, kdy = this.hero.y - attacker.y, kd = Math.hypot(kdx, kdy) || 1;
      const force = attacker.def?.isBoss ? 230 : (attacker.def?.elite ? 155 : 90);
      this.physics.applyAllyImpulse(this.hero, (kdx / kd) * force, (kdy / kd) * force);
    } else {
      this.hero.physSquish = Math.max(this.hero.physSquish || 0, 0.45);
    }
    const dr = loadout.dmgReduction || 0;
    let rem = Math.max(1, Math.round(dmg * (1 - dr)));
    if ((loadout.thorns || 0) > 0 && attacker && attacker.hp > 0) {
      this.damageEnemy(attacker, Math.max(4, Math.round(dmg * loadout.thorns)), false, "#ffd685", false, true);
    }
    if (this.hero.shield > 0) { const abs = Math.min(this.hero.shield, rem); this.hero.shield -= abs; rem -= abs; }
    if (rem > 0) {
      this.hero.hp = Math.max(0, this.hero.hp - rem);
      this.floatingNums.push({ x: this.hero.x, y: this.hero.y - 34, text: `-${rem}`, color: "#ff7966", scale: 1.15, life: 0.75 });
    }
    SFX.playHit();
  }

  healHero(amount) {
    if (this.hero.hp <= 0) return;
    const mult = (this.hero.grievousTimer || 0) > 0 ? 0.45 : 1.0;
    const eff = Math.max(1, Math.round(amount * mult));
    this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp + eff);
    this.floatingNums.push({ x: this.hero.x, y: this.hero.y - 32, text: mult < 1 ? `+${eff}🩸` : `+${eff}`, color: mult < 1 ? "#f2a472" : "#9ff078", scale: 1.05, life: 0.75 });
    const compHeal = Math.max(2, Math.round(eff * 0.85));
    for (const c of this.companions) {
      if (!c.dead && c.hp < c.maxHp) c.hp = Math.min(c.maxHp, c.hp + compHeal);
    }
  }

  findNearestEnemy(x, y, canHitAir = true) {
    let best = null, bestD = Infinity;
    let fallback = null, fallbackD = Infinity;
    for (const e of this.enemies) {
      const d = Math.hypot(e.x - x, e.y - y);
      if (d < fallbackD) { fallbackD = d; fallback = e; }
      if (!canHitAir && this.isEnemyAirborne(e)) continue;
      if (d < bestD) { bestD = d; best = e; }
    }
    return best || fallback;
  }

  pointToSegmentDist(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1, lenSq = dx * dx + dy * dy || 1;
    let t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  render() {
    const ctx = this.ctx, w = this.width, h = this.height;
    ctx.save();
    if (this.screenShake > 0) ctx.translate((Math.random() - 0.5) * this.screenShake, (Math.random() - 0.5) * this.screenShake);
    ctx.clearRect(-10, -10, w + 20, h + 20);

    const biome = this.getCurrentBiome();
    const horizonY = Math.round(h * 0.44);

    // 1. Storybook Side-View Sky (Biome-themed!)
    const skyMap = {
      meadow: ["#68bff7", "#c4ebff"],
      honeywood: ["#f4b362", "#ffebc0"],
      frostglass: ["#8acdf2", "#e4f6ff"],
      caldera: ["#b04a3b", "#f2a06b"],
      rift: ["#4b367a", "#a17cd4"]
    };
    const [skyTop, skyBot] = skyMap[biome.id] || skyMap.meadow;
    const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
    skyGrad.addColorStop(0, skyTop);
    skyGrad.addColorStop(1, skyBot);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, horizonY + 8);

    // Fluffy gouache storybook clouds drifting slowly
    ctx.fillStyle = "rgba(255, 252, 244, 0.85)";
    const cShift = (this.time * 6) % (w + 120);
    const drawCloud = (cx, cy, sc) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 16 * sc, 0, Math.PI * 2);
      ctx.arc(cx + 14 * sc, cy - 5 * sc, 14 * sc, 0, Math.PI * 2);
      ctx.arc(cx + 27 * sc, cy, 13 * sc, 0, Math.PI * 2);
      ctx.fill();
    };
    drawCloud((w * 0.28 + cShift) % (w + 120) - 60, horizonY * 0.42, 1.0);
    drawCloud((w * 0.78 + cShift * 0.7) % (w + 120) - 60, horizonY * 0.34, 0.85);

    // Distant rolling storybook hills
    ctx.fillStyle = biome.bushB || "#76a256";
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.moveTo(0, horizonY + 4);
    ctx.quadraticCurveTo(w * 0.25, horizonY - 36, w * 0.54, horizonY - 8);
    ctx.quadraticCurveTo(w * 0.82, horizonY - 42, w, horizonY - 6);
    ctx.lineTo(w, horizonY + 12);
    ctx.lineTo(0, horizonY + 12);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;

    // Ancient stone arch ruin silhouette in background
    const rx = w * 0.34, ry = horizonY - 32;
    ctx.fillStyle = "rgba(148, 152, 162, 0.78)";
    ctx.fillRect(rx - 18, ry, 10, 34);
    ctx.fillRect(rx + 8, ry, 10, 34);
    ctx.beginPath();
    ctx.arc(rx, ry + 2, 18, Math.PI, 0);
    ctx.lineTo(rx + 8, ry + 2);
    ctx.arc(rx, ry + 2, 8, 0, Math.PI, true);
    ctx.closePath();
    ctx.fill();

    // Cute red slime banner flag on the left meadow edge
    const fx = 24, fy = horizonY - 24;
    ctx.strokeStyle = "#7a5136"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(fx, fy + 28); ctx.lineTo(fx, fy - 14); ctx.stroke();
    ctx.fillStyle = "#d95b4b";
    ctx.beginPath();
    ctx.moveTo(fx + 1, fy - 12);
    ctx.lineTo(fx + 22, fy - 7 + Math.sin(this.time * 4) * 2);
    ctx.lineTo(fx + 1, fy + 4);
    ctx.closePath();
    ctx.fill();

    // 2. Lush Painterly Meadow Ground Lane (horizonY .. h)
    const grassGrad = ctx.createLinearGradient(0, horizonY, 0, h);
    grassGrad.addColorStop(0, biome.bgTop);
    grassGrad.addColorStop(1, biome.bgBot);
    ctx.fillStyle = grassGrad;
    ctx.fillRect(0, horizonY, w, h - horizonY);

    // Subtle sunlit horizontal dirt trail where party & monsters clash
    ctx.fillStyle = "rgba(232, 200, 138, 0.32)";
    ctx.beginPath();
    ctx.ellipse(w * 0.5, horizonY + (h - horizonY) * 0.52, w * 0.48, (h - horizonY) * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();

    // Meadow bushes & wildflowers confined to ground plane
    this.drawBush(ctx, 18, horizonY + 8, 20, biome.bushA);
    this.drawBush(ctx, w - 18, horizonY + 6, 22, biome.bushB);
    this.drawBush(ctx, 20, h - 14, 18, biome.bushA);
    this.drawBush(ctx, w - 20, h - 14, 18, biome.bushB);
    for (const f of this.flowers) {
      const fyPos = horizonY + 10 + f.y * (h - horizonY - 22);
      ctx.fillStyle = f.color;
      ctx.beginPath(); ctx.arc(f.x * w, fyPos, f.size, 0, Math.PI * 2); ctx.fill();
    }

    // Wind Strip environmental mechanic (W1-W6)
    if (this.windStrip) {
      const ws = this.windStrip;
      ctx.save();
      ctx.fillStyle = "rgba(230, 255, 245, 0.16)";
      ctx.fillRect(0, ws.y - ws.h * 0.5, w, ws.h);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
      ctx.lineWidth = 2;
      ctx.setLineDash([14, 16]);
      ctx.lineDashOffset = -this.time * 55 * ws.dir;
      ctx.beginPath();
      ctx.moveTo(0, ws.y - 8); ctx.lineTo(w, ws.y - 8);
      ctx.moveTo(0, ws.y + 8); ctx.lineTo(w, ws.y + 8);
      ctx.stroke();
      ctx.restore();
    }

    // Defense Mode Sanctuary Tree Base!
    if (this.base.active) {
      const bx = this.base.x, by = this.base.y;
      ctx.save();
      ctx.fillStyle = this.base.hitFlash > 0 ? "#ff9b85" : "rgba(120, 210, 145, 0.35)";
      ctx.beginPath(); ctx.arc(bx, by, 38, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#5ba85e"; ctx.lineWidth = 3; ctx.stroke();
      ctx.font = "34px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("🌳", bx, by - 4);
      // Base HP bar
      const bw = 72;
      ctx.fillStyle = "rgba(52, 34, 22, 0.85)";
      this.roundRect(ctx, bx - bw / 2, by + 24, bw, 9, 4); ctx.fill();
      ctx.fillStyle = "#6ed46e";
      this.roundRect(ctx, bx - bw / 2 + 1, by + 25, Math.max(0, (bw - 2) * (this.base.hp / this.base.maxHp)), 7, 3); ctx.fill();
      ctx.fillStyle = "#fff8eb"; ctx.font = "bold 9.5px sans-serif";
      ctx.fillText(`聖樹 ${Math.ceil(this.base.hp)}`, bx, by + 42);
      ctx.restore();
    }

    // Phase 2: Render Elemental Physics Fields (Ice Slippery Patches & Steam Gusts)
    for (const fld of this.physicsFields) {
      const a = Math.max(0, Math.min(1, fld.life / (fld.maxLife || 1)));
      ctx.save();
      if (fld.kind === "ice") {
        ctx.globalAlpha = a * 0.34;
        ctx.fillStyle = "#b8ecff";
        ctx.beginPath(); ctx.arc(fld.x, fld.y, fld.radius, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = a * 0.65;
        ctx.strokeStyle = "#e8f9ff"; ctx.lineWidth = 2; ctx.setLineDash([8, 6]);
        ctx.beginPath(); ctx.arc(fld.x, fld.y, fld.radius - 2, 0, Math.PI * 2); ctx.stroke();
      } else if (fld.kind === "steam_push") {
        ctx.globalAlpha = a * 0.28;
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(fld.x, fld.y, fld.radius * (1.15 - a * 0.45), 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    }

    for (const z of this.groundZones) {
      ctx.save(); ctx.globalAlpha = Math.min(0.68, z.life);
      ctx.fillStyle = z.color || "#8bc936"; ctx.beginPath(); ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = z.color ? "#fff0b3" : "#dff77e"; ctx.lineWidth = 2.5; ctx.stroke(); ctx.restore();
    }
    this.drawTelegraphs(ctx);
    for (const v of this.vortices) {
      ctx.save(); ctx.translate(v.x, v.y); ctx.rotate(this.time * 5);
      ctx.fillStyle = "rgba(92, 54, 178, 0.48)"; ctx.beginPath(); ctx.arc(0, 0, v.radius * 0.72, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#d9c2ff"; ctx.lineWidth = 3; ctx.setLineDash([12, 8]);
      ctx.beginPath(); ctx.arc(0, 0, v.radius * 0.5, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    }
    for (const mn of this.mines) {
      ctx.fillStyle = "#c98b32"; ctx.beginPath(); ctx.arc(mn.x, mn.y, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = Math.sin(this.time * 12) > 0 ? "#ff5240" : "#ffd95a"; ctx.beginPath(); ctx.arc(mn.x, mn.y, 3.5, 0, Math.PI * 2); ctx.fill();
    }
    for (const dc of this.decoys) { ctx.font = "22px sans-serif"; ctx.textAlign = "center"; ctx.fillText("🍙", dc.x, dc.y + 6); }
    for (const d of this.fieldDrops) {
      if (d.kind === "slime_egg") {
        const p = 0.55 + 0.45 * Math.sin(this.time * 7 + d.x);
        ctx.save();
        ctx.strokeStyle = `rgba(255, 224, 102, ${p})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(d.x, d.y, 14 + p * 3, 0, Math.PI * 2); ctx.stroke();
        ctx.font = "20px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("🥚", d.x, d.y + Math.sin(this.time * 6 + d.x) * 2.5);
        ctx.restore();
      } else {
        ctx.font = "18px sans-serif"; ctx.textAlign = "center";
        ctx.fillText(d.kind === "gold" ? "💰" : "🍓", d.x, d.y + Math.sin(this.time * 6 + d.x) * 3);
      }
    }
    // v12.0 Slotbound Formation Zone Guides (softly shown during Prep or while dragging a unit!)
    if (!this.inBattle || this.draggingUnit) {
      const fb = this.getFormationBounds();
      const span = fb.maxX - fb.minX;
      const backX = fb.minX + span * 0.44;
      const midX = fb.minX + span * 0.76;
      const alpha = this.draggingUnit ? 0.58 : 0.22;
      ctx.save();
      ctx.setLineDash([6, 6]);
      ctx.strokeStyle = `rgba(92, 62, 34, ${alpha})`;
      ctx.lineWidth = 1.8;
      // Frontline Shield Boundary
      ctx.beginPath();
      ctx.moveTo(fb.maxX + 6, fb.minY);
      ctx.lineTo(fb.maxX + 6, fb.maxY);
      ctx.stroke();
      if (this.draggingUnit) {
        ctx.strokeStyle = "rgba(92, 62, 34, 0.34)";
        ctx.beginPath();
        ctx.moveTo(backX, fb.minY); ctx.lineTo(backX, fb.maxY);
        ctx.moveTo(midX, fb.minY); ctx.lineTo(midX, fb.maxY);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = "900 11px sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = "rgba(74, 48, 24, 0.78)";
        ctx.fillText("🏹 後排", (fb.minX + backX) * 0.5, fb.minY + 12);
        ctx.fillText("✨ 中排", (backX + midX) * 0.5, fb.minY + 12);
        ctx.fillText("🛡️ 前排坦克", (midX + fb.maxX) * 0.5, fb.minY + 12);
      }
      ctx.restore();
    }

    if (this.inBattle) {
      for (const entry of this.spawnQueue) {
        const dtLeft = entry.time - this.waveTimer;
        if (dtLeft > 0 && dtLeft <= 0.95) {
          const eDef = GAME_DATA.ENEMIES[entry.kind] || {};
          const isLeft = entry.side === "left";
          ctx.save(); ctx.globalAlpha = 0.58 + (0.5 + 0.5 * Math.sin(this.time * 22)) * 0.42;
          ctx.fillStyle = eDef.isBoss ? "#ff3d2e" : (eDef.isFlying ? "#52a8e8" : "#f27a3a");
          ctx.beginPath(); ctx.arc(entry.edgeX, entry.edgeY, eDef.isBoss ? 15 : 10, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#fff8eb"; ctx.font = "bold 11px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText(eDef.isFlying ? "🪽" : (isLeft ? "▶" : "◀"), entry.edgeX, entry.edgeY + 0.5); ctx.restore();
        }
      }
    }

    for (const bm of this.beams) {
      const ex = bm.sx + Math.cos(bm.angle) * bm.length, ey = bm.sy + Math.sin(bm.angle) * bm.length;
      ctx.save(); ctx.lineCap = "round";
      ctx.strokeStyle = bm.color || "#ff7847"; ctx.globalAlpha = 0.65; ctx.lineWidth = bm.width;
      ctx.beginPath(); ctx.moveTo(bm.sx, bm.sy); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.strokeStyle = bm.accent || "#ffffff"; ctx.globalAlpha = 0.95; ctx.lineWidth = bm.width * 0.42; ctx.stroke();
      ctx.restore();
    }

    // v8.8 Subtle pulsing golden ground halo under hovered battlefield entity
    if (this.hoveredEntity) {
      const h = this.hoveredEntity;
      let valid = true;
      let hx = 0, hy = 0, hr = 18;
      if (h.type === "enemy") {
        if (!this.enemies.includes(h.ref) || h.ref.hp <= 0) valid = false;
        else { hx = h.ref.x; hy = h.ref.y; hr = h.ref.radius || h.ref.def?.radius || 16; }
      } else if (h.type === "companion") {
        if (!this.companions.includes(h.ref)) valid = false;
        else { hx = h.ref.x; hy = h.ref.y; hr = 15; }
      } else if (h.type === "hero") {
        hx = this.hero.x; hy = this.hero.y; hr = 20;
      } else if (h.type === "base") {
        if (!this.base.active) valid = false;
        else { hx = this.base.x; hy = this.base.y; hr = 30; }
      }
      if (!valid) {
        this.hoveredEntity = null;
        if (this.callbacks.onHoverEntity) this.callbacks.onHoverEntity(null);
      } else {
        const pulse = 1 + Math.sin(this.time * 8) * 0.08;
        ctx.save();
        ctx.translate(hx, hy + hr * 0.72);
        ctx.fillStyle = "rgba(255, 224, 102, 0.24)";
        ctx.beginPath();
        ctx.ellipse(0, 0, (hr + 9) * pulse, (hr + 9) * 0.44 * pulse, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#ffd95a";
        ctx.lineWidth = 2.4;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.ellipse(0, 0, (hr + 9) * pulse, (hr + 9) * 0.44 * pulse, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    const drawList = [
      { y: this.hero.y, fn: () => this.drawHero(ctx) },
      ...this.companions.map(c => ({ y: c.y, fn: () => this.drawBattleSlime(ctx, c) })),
      ...this.enemies.map(e => ({ y: e.y, fn: () => this.drawEnemy(ctx, e) }))
    ];
    drawList.sort((a, b) => a.y - b.y);
    for (const entry of drawList) entry.fn();

    for (const blade of this.orbitBlades) {
      const owner = this.companions.find(c => c.uid === blade.itemUid);
      if (owner && owner.dead) continue;
      ctx.save(); ctx.translate(blade.x, blade.y);
      ctx.fillStyle = blade.color; ctx.beginPath(); ctx.arc(0, 0, blade.size, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = blade.accent; ctx.lineWidth = 2.5; ctx.stroke(); ctx.restore();
    }

    // Time Attack Countdown Pill
    if (this.inBattle && this.waveTimeLimit > 0) {
      const urgent = this.waveTimeLeft <= 10;
      ctx.save();
      ctx.fillStyle = urgent ? "rgba(184, 38, 28, 0.92)" : "rgba(56, 38, 24, 0.86)";
      this.roundRect(ctx, w / 2 - 58, 12, 116, 26, 13); ctx.fill();
      ctx.fillStyle = urgent ? "#ffe680" : "#fff8eb";
      ctx.font = "bold 13px sans-serif"; ctx.textAlign = "center";
      ctx.fillText(`⏱ ${this.waveTimeLeft.toFixed(1)}s`, w / 2, 29);
      ctx.restore();
    }

    // Boss Ribbons (supports Twin Bosses in Wave 12!)
    const bosses = this.enemies.filter(e => e.def.isBoss);
    bosses.forEach((boss, bi) => {
      const bw = Math.min(300, w * 0.58), bx = (w - bw) / 2, by = 56 + bi * 26;
      ctx.fillStyle = "rgba(68, 42, 26, 0.86)"; this.roundRect(ctx, bx - 4, by - 4, bw + 8, 21, 10); ctx.fill();
      ctx.fillStyle = boss.def.isFrostBoss ? "#49a8df" : "#e3533b";
      this.roundRect(ctx, bx, by, Math.max(0, bw * (boss.hp / boss.maxHp)), 13, 6); ctx.fill();
      ctx.fillStyle = "#fff8e8"; ctx.font = "bold 11px sans-serif"; ctx.textAlign = "center";
      ctx.fillText(`${boss.def.name} ${Math.max(0, Math.ceil(boss.hp))} / ${boss.maxHp}`, w / 2, by + 10.5);
    });

    // Render Meteor Fall telegraph rings & sky-fall streaks
    for (const m of this.meteors) {
      const prog = 1 - Math.max(0, m.life / (m.maxLife || 0.55));
      ctx.save();
      ctx.strokeStyle = m.color; ctx.globalAlpha = 0.45 + prog * 0.45; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(m.x, m.y, m.radius, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = m.color; ctx.globalAlpha = 0.14 + prog * 0.22;
      ctx.beginPath(); ctx.arc(m.x, m.y, m.radius * prog, 0, Math.PI * 2); ctx.fill();
      // Falling meteor orb descending from sky
      const my = m.y - (1 - prog) * 190;
      const mx = m.x + (1 - prog) * 45;
      ctx.globalAlpha = 0.95;
      ctx.fillStyle = m.color; ctx.beginPath(); ctx.arc(mx, my, 14, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = m.accent; ctx.beginPath(); ctx.arc(mx - 2, my - 2, 7, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // Render Autonomous Jelly Turrets
    for (const t of this.turrets) {
      const sq = t.squish || 0;
      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.scale(1 + sq * 0.2, 1 - sq * 0.18);
      ctx.fillStyle = "#8a603c"; ctx.strokeStyle = "#443123"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0, 8, 13, 6, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = t.color;
      ctx.beginPath(); ctx.arc(0, -2, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = t.accent;
      ctx.beginPath(); ctx.arc(-3, -5, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    for (const p of this.projectiles) {
      if (p.isBoomerang) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(this.time * 16);
        ctx.strokeStyle = p.color; ctx.lineWidth = 5; ctx.lineCap = "round";
        ctx.beginPath(); ctx.arc(0, 0, p.radius, -1.1, 1.1); ctx.stroke();
        ctx.strokeStyle = p.accent || "#ffffff"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, p.radius - 1, -0.8, 0.8); ctx.stroke();
        ctx.restore();
      } else {
        ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = p.accent || "#ffffff"; ctx.beginPath(); ctx.arc(p.x - 2, p.y - 2, p.radius * 0.45, 0, Math.PI * 2); ctx.fill();
      }
    }
    for (const p of this.enemyProjectiles) {
      ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#fff4d4"; ctx.lineWidth = 2; ctx.stroke();
    }
    for (const ef of this.effects) {
      const a = Math.max(0, ef.life / ef.maxLife);
      ctx.save(); ctx.globalAlpha = a;
      if (ef.type === "ring") { ctx.strokeStyle = ef.color; ctx.lineWidth = 4 * a; ctx.beginPath(); ctx.arc(ef.x, ef.y, ef.radius * (1.2 - a * 0.4), 0, Math.PI * 2); ctx.stroke(); }
      else if (ef.type === "lightning") { ctx.strokeStyle = ef.color || "#fff078"; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(ef.x1, ef.y1); ctx.lineTo((ef.x1 + ef.x2) / 2, (ef.y1 + ef.y2) / 2 - 12); ctx.lineTo(ef.x2, ef.y2); ctx.stroke(); }
      else if (ef.type === "bridge") { ctx.globalAlpha = a * 0.32; ctx.strokeStyle = ef.color; ctx.lineWidth = 2; ctx.setLineDash([8, 6]); ctx.beginPath(); ctx.moveTo(ef.x1, ef.y1); ctx.lineTo(ef.x2, ef.y2); ctx.stroke(); }
      else if (ef.type === "puff") { ctx.fillStyle = ef.color; ctx.beginPath(); ctx.arc(ef.x, ef.y, ef.radius * (1.4 - a * 0.6), 0, Math.PI * 2); ctx.fill(); }
      else if (ef.type === "mist") { ctx.globalAlpha = a * 0.48; ctx.fillStyle = ef.color; ctx.beginPath(); ctx.arc(ef.x, ef.y, ef.radius * (1.35 - a * 0.45), 0, Math.PI * 2); ctx.fill(); }
      else if (ef.type === "droplet") { ctx.fillStyle = ef.color; ctx.strokeStyle = "rgba(68, 49, 35, 0.35)"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(ef.x, ef.y, ef.radius * (0.45 + a * 0.65), 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
      else if (ef.type === "spark") {
        const r = ef.radius * (0.5 + a * 0.8);
        ctx.fillStyle = ef.color;
        ctx.beginPath();
        ctx.moveTo(ef.x, ef.y - r * 1.5); ctx.lineTo(ef.x + r * 0.6, ef.y);
        ctx.lineTo(ef.x, ef.y + r * 1.5); ctx.lineTo(ef.x - r * 0.6, ef.y);
        ctx.closePath(); ctx.fill();
      }
      else if (ef.type === "slash") { ctx.strokeStyle = "#fff8dc"; ctx.lineWidth = 5; ctx.beginPath(); if (ef.facing < 0) ctx.arc(ef.x, ef.y, 26, Math.PI - 0.9, Math.PI + 0.9); else ctx.arc(ef.x, ef.y, 26, -0.9, 0.9); ctx.stroke(); }
      else if (ef.type === "arc_slash") {
        // v6.1 Sweeping Storybook Rainbow/Elemental Crescent Energy Arc!
        const cx = (ef.x1 + ef.x2) * 0.5;
        const cy = Math.min(ef.y1, ef.y2) - 34;
        ctx.lineCap = "round";
        ctx.strokeStyle = ef.color || "#ffe066";
        ctx.lineWidth = 10 * a;
        ctx.beginPath(); ctx.moveTo(ef.x1, ef.y1); ctx.quadraticCurveTo(cx, cy, ef.x2, ef.y2); ctx.stroke();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 4 * a;
        ctx.beginPath(); ctx.moveTo(ef.x1, ef.y1); ctx.quadraticCurveTo(cx, cy - 3, ef.x2, ef.y2); ctx.stroke();
      }
      ctx.restore();
    }

    // v6.1 Bouncing Golden Coins on Meadow Floor!
    if (this.meadowCoins && this.meadowCoins.length > 0) {
      for (let i = this.meadowCoins.length - 1; i >= 0; i--) {
        const mc = this.meadowCoins[i];
        mc.life -= 0.016;
        mc.vy += 420 * 0.016;
        mc.x += mc.vx * 0.016;
        mc.y += mc.vy * 0.016;
        if (mc.y >= mc.floorY) {
          mc.y = mc.floorY;
          mc.vy = -mc.vy * 0.42;
          mc.vx *= 0.72;
          if (Math.abs(mc.vy) < 18) mc.vy = 0;
        }
        if (mc.life <= 0) { this.meadowCoins.splice(i, 1); continue; }
        ctx.save();
        ctx.globalAlpha = Math.min(1, mc.life * 2);
        ctx.fillStyle = "#ffd447";
        ctx.strokeStyle = "#8a5a14";
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.ellipse(mc.x, mc.y, 5.2, 4.2, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#fff5b8";
        ctx.beginPath(); ctx.arc(mc.x - 1.4, mc.y - 1.2, 1.5, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }

    for (const fn of this.floatingNums) {
      ctx.save(); ctx.globalAlpha = Math.min(1, fn.life * 2); ctx.font = `900 ${Math.round(15 * fn.scale)}px sans-serif`; ctx.textAlign = "center";
      ctx.strokeStyle = "#4a2f1b"; ctx.lineWidth = 4; ctx.lineJoin = "round"; ctx.strokeText(fn.text, fn.x, fn.y);
      ctx.fillStyle = fn.color; ctx.fillText(fn.text, fn.x, fn.y); ctx.restore();
    }

    if (this.bossIntro) {
      const prog = 1 - this.bossIntro.life / this.bossIntro.maxLife;
      const alpha = prog < 0.15 ? prog / 0.15 : prog > 0.78 ? Math.max(0, (1 - prog) / 0.22) : 1;
      ctx.save();
      ctx.globalAlpha = alpha * 0.42;
      ctx.fillStyle = "#24110c";
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = alpha;
      const cy = h * 0.44;
      const bandH = 82;
      const grad = ctx.createLinearGradient(0, cy - bandH / 2, w, cy + bandH / 2);
      grad.addColorStop(0, "#6e1b18"); grad.addColorStop(0.5, "#b33622"); grad.addColorStop(1, "#6e1b18");
      ctx.fillStyle = grad;
      ctx.fillRect(0, cy - bandH / 2, w, bandH);
      ctx.strokeStyle = "#ffd966"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, cy - bandH / 2); ctx.lineTo(w, cy - bandH / 2); ctx.moveTo(0, cy + bandH / 2); ctx.lineTo(w, cy + bandH / 2); ctx.stroke();
      ctx.fillStyle = "#ffe899"; ctx.font = "800 13px sans-serif"; ctx.textAlign = "center";
      ctx.fillText(this.bossIntro.isKingSlime ? "⚠ WARNING · GIANT KING SLIME APPROACHING ⚠" : "⚠ WARNING · DRAGON BOSS APPROACHING ⚠", w / 2, cy - 14);
      ctx.fillStyle = "#ffffff"; ctx.font = "900 22px sans-serif";
      ctx.fillText(`${this.bossIntro.isKingSlime ? "👑" : "🐉"} ${this.bossIntro.title}`, w / 2, cy + 16);
      ctx.restore();
    }

    if (this.debugOverlay) {
      // v12.8 Draw solid collision volume rings & knockback vectors for ALL entities (Hero + Companions + Enemies + Base)!
      ctx.save();
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      if (this.hero && this.hero.hp > 0) {
        ctx.strokeStyle = "#7aff9c";
        ctx.beginPath(); ctx.arc(this.hero.x, this.hero.y, this.hero.physRadius || 19, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.strokeStyle = "#66e0ff";
      for (const c of this.companions) {
        if (c.dead) continue;
        ctx.beginPath(); ctx.arc(c.x, c.y, c.physRadius || 16, 0, Math.PI * 2); ctx.stroke();
      }
      for (const e of this.enemies) {
        ctx.strokeStyle = (e.airZ || 0) >= 14 ? "#ffe066" : "#ff857a";
        ctx.beginPath(); ctx.arc(e.x, e.y, e.physRadius || e.def?.radius || 16, 0, Math.PI * 2); ctx.stroke();
      }
      if (this.base && this.base.active && this.base.hp > 0) {
        ctx.strokeStyle = "#ffffff";
        ctx.beginPath(); ctx.arc(this.base.x, this.base.y, 32, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.setLineDash([]);
      // Draw physical knockback velocity vectors on enemies & allies
      ctx.strokeStyle = "#78ffe0";
      ctx.lineWidth = 2;
      for (const u of [this.hero, ...this.companions.filter(c => !c.dead), ...this.enemies]) {
        if (!u) continue;
        const kbs = Math.hypot(u.kbx || 0, u.kby || 0);
        if (kbs > 18) {
          ctx.beginPath();
          ctx.moveTo(u.x, u.y);
          ctx.lineTo(u.x + u.kbx * 0.22, u.y + u.kby * 0.22);
          ctx.stroke();
        }
      }
      ctx.restore();

      ctx.fillStyle = "rgba(25, 18, 12, 0.78)"; this.roundRect(ctx, w - 186, 56, 174, 42, 8); ctx.fill();
      ctx.fillStyle = "#9ef590"; ctx.font = "11px monospace"; ctx.textAlign = "left";
      ctx.fillText(`FPS: ${Math.round(this.fps)} | SPD: ${this.speedMult}x`, w - 176, 72);
      ctx.fillText(`AWK: ${Math.round(this.hero.awakening)}% | E: ${this.enemies.length}`, w - 176, 89);
    }
    ctx.restore();
  }

  drawTelegraphs(ctx) {
    if (!this.telegraphs || this.telegraphs.length === 0) return;
    for (const tg of this.telegraphs) {
      ctx.save();
      if (tg.kind === "circle") {
        const prog = 1 - Math.max(0, tg.life / Math.max(0.01, tg.maxLife));
        // Soft watercolor chalk warning ring + expanding inner fill
        ctx.fillStyle = tg.color || "#e85a4f";
        ctx.globalAlpha = 0.14 + prog * 0.22;
        ctx.beginPath(); ctx.arc(tg.x, tg.y, tg.radius * Math.max(0.18, prog), 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 0.72 + prog * 0.28;
        ctx.strokeStyle = tg.color || "#e85a4f";
        ctx.lineWidth = 2.8;
        ctx.setLineDash([8, 5]);
        ctx.beginPath(); ctx.arc(tg.x, tg.y, tg.radius, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = "#fff4d9";
        ctx.lineWidth = 1.6;
        ctx.globalAlpha = 0.65;
        ctx.beginPath(); ctx.arc(tg.x, tg.y, tg.radius * (1 - prog * 0.82), 0, Math.PI * 2); ctx.stroke();
      } else if (tg.kind === "line") {
        const prog = 1 - Math.max(0, tg.life / Math.max(0.01, tg.maxLife));
        const w = tg.width || 44;
        ctx.translate(tg.x, tg.y);
        ctx.rotate(tg.angle);
        ctx.fillStyle = tg.color || "#e85a4f";
        ctx.globalAlpha = 0.16 + prog * 0.2;
        this.roundRect(ctx, 0, -w * 0.5, tg.length * Math.max(0.15, prog), w, 10); ctx.fill();
        ctx.globalAlpha = 0.82;
        ctx.strokeStyle = tg.color || "#e85a4f"; ctx.lineWidth = 2.6; ctx.setLineDash([9, 6]);
        this.roundRect(ctx, 0, -w * 0.5, tg.length, w, 10); ctx.stroke();
        ctx.setLineDash([]);
        // Arrowhead tip
        ctx.fillStyle = "#fff4d9";
        ctx.beginPath();
        ctx.moveTo(tg.length - 4, 0); ctx.lineTo(tg.length - 18, -10); ctx.lineTo(tg.length - 18, 10); ctx.closePath(); ctx.fill();
      } else if (tg.kind === "breath") {
        const w = tg.width || 54;
        ctx.translate(tg.x, tg.y);
        ctx.rotate(tg.angle);
        if (!tg.active) {
          const prog = 1 - Math.max(0, tg.life / Math.max(0.01, tg.maxLife));
          ctx.fillStyle = tg.color || "#ff5733";
          ctx.globalAlpha = 0.16 + prog * 0.24;
          this.roundRect(ctx, 0, -w * 0.5, tg.length * Math.max(0.12, prog), w, 14); ctx.fill();
          ctx.globalAlpha = 0.88;
          ctx.strokeStyle = tg.color || "#ff5733"; ctx.lineWidth = 3; ctx.setLineDash([12, 7]);
          this.roundRect(ctx, 0, -w * 0.5, tg.length, w, 14); ctx.stroke();
        } else {
          // Roaring active Flame / Frost Dragon Breath Beam!
          const pulse = 0.85 + 0.15 * Math.sin(this.time * 28);
          ctx.fillStyle = tg.color || "#ff5733";
          ctx.globalAlpha = 0.68 * pulse;
          this.roundRect(ctx, 0, -w * 0.52, tg.length, w * 1.04, 18); ctx.fill();
          ctx.fillStyle = tg.isFrost ? "#e8faff" : "#fff0a8";
          ctx.globalAlpha = 0.88;
          this.roundRect(ctx, 0, -w * 0.24, tg.length, w * 0.48, 10); ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  drawBush(ctx, x, y, r, color) {
    ctx.fillStyle = color; ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2); ctx.arc(x + r * 0.65, y + 4, r * 0.72, 0, Math.PI * 2); ctx.arc(x - r * 0.55, y + 6, r * 0.68, 0, Math.PI * 2);
    ctx.fill();
  }

  drawHero(ctx) {
    const h = this.hero, heroDef = this.getHeroDef(), stats = this.board.boardStats || {};
    const moving = Math.hypot(h.vx, h.vy) > 12;
    const bob = Math.abs(Math.sin(this.time * (moving ? 11 : 4.5))) * (moving ? 5 : 2.2);
    const inDanger = this.inBattle && this.isPointInTelegraph(h.x, h.y);
    const shiverX = (inDanger && this.rallySprintTimer <= 0) ? Math.sin(this.time * 48) * 1.9 : 0;

    ctx.save(); ctx.translate(h.x + shiverX, h.y - bob);
    if (h.awakening > 15 || h.overdriveTimer > 0) {
      const ratio = h.overdriveTimer > 0 ? 1 : h.awakening / 100;
      ctx.strokeStyle = `rgba(255, 224, 92, ${0.25 + ratio * 0.7})`; ctx.lineWidth = h.overdriveTimer > 0 ? 5 : 2.5;
      ctx.beginPath(); ctx.arc(0, -2, 28 + ratio * 10, 0, Math.PI * 2); ctx.stroke();
    }
    const hSq = h.physSquish || 0;
    const hRad = h.physRadius || 19;
    ctx.fillStyle = "rgba(68, 49, 35, 0.22)"; ctx.beginPath(); ctx.ellipse(0, 22 + bob * 0.6, hRad * 1.02, 7, 0, 0, Math.PI * 2); ctx.fill();
    if (h.shield > 0) {
      ctx.fillStyle = "rgba(130, 210, 250, 0.24)"; ctx.strokeStyle = "rgba(130, 210, 250, 0.78)"; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, -2, 34, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.scale(h.facing * (1 + hSq * 0.22), Math.max(0.76, 1 - hSq * 0.18));
    ctx.fillStyle = h.hitFlash > 0 ? "#ff9885" : (heroDef.tunic || "#4da2e8"); this.roundRect(ctx, -14, -2, 28, 22, 9); ctx.fill();
    ctx.fillStyle = "#5c3b23"; ctx.fillRect(-14, 10, 28, 4);
    ctx.fillStyle = h.hitFlash > 0 ? "#ffb7a8" : "#f7be94"; ctx.beginPath(); ctx.arc(0, -14, 15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = heroDef.color || "#56a06e"; ctx.beginPath(); ctx.arc(0, -19, 15, Math.PI, 0); ctx.lineTo(15, -17); ctx.lineTo(-15, -17); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(-4.5, -13, 4.6, 0, Math.PI * 2); ctx.arc(6.5, -13, 4.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#3a271b"; ctx.beginPath(); ctx.arc(-3.5, -13, 2.5, 0, Math.PI * 2); ctx.arc(7.5, -13, 2.5, 0, Math.PI * 2); ctx.fill();

    const loadout = stats.heroLoadout || {};
    const activeW = this.getActiveHeroWeapon(loadout);
    // Draw Hero's Equipped Shield on left/front if carrying Tower Shield or Wood Shield!
    if ((loadout.dmgReduction || 0) > 0 || loadout.reflectProjectiles) {
      ctx.fillStyle = (loadout.dmgReduction || 0) >= 0.2 ? "#69778a" : "#9c724d";
      ctx.strokeStyle = "#ffe08a";
      ctx.lineWidth = 1.6;
      this.roundRect(ctx, -20, -4, 10, 18, 4);
      ctx.fill();
      ctx.stroke();
    }
    // Draw Hero's Active Weapon (Bow / Staff / Crossbow / Axe / Halberd / Sword!)
    ctx.save(); ctx.translate(16, 4); ctx.rotate(-0.35 + h.slashAnim * 1.35);
    if (activeW?.weaponStyle === "ranged") {
      if (activeW.id === "item_staff") {
        ctx.fillStyle = "#6d48a8"; this.roundRect(ctx, -2, -22, 4, 24, 2); ctx.fill();
        ctx.fillStyle = "#ffe680"; ctx.beginPath(); ctx.arc(0, -23, 5.2, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.strokeStyle = "#8a5628"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(-4, -8, 12, -Math.PI * 0.45, Math.PI * 0.45); ctx.stroke();
        ctx.strokeStyle = "#fff5d6"; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(-2, -19); ctx.lineTo(-2, 3); ctx.stroke();
      }
    } else if (activeW?.id === "item_greataxe") {
      ctx.fillStyle = "#7a4a24"; this.roundRect(ctx, -2, -22, 4, 24, 2); ctx.fill();
      ctx.fillStyle = "#b84b34"; ctx.beginPath(); ctx.arc(4, -18, 9, -1.2, 1.2); ctx.closePath(); ctx.fill();
    } else if (activeW?.id === "item_halberd") {
      ctx.fillStyle = "#7a4a24"; this.roundRect(ctx, -2, -28, 3.5, 30, 1.5); ctx.fill();
      ctx.fillStyle = "#dce6f2"; ctx.beginPath(); ctx.moveTo(0, -35); ctx.lineTo(5, -24); ctx.lineTo(-5, -24); ctx.closePath(); ctx.fill();
    } else {
      ctx.fillStyle = activeW?.color || "#c98549";
      this.roundRect(ctx, -3, -20, 6, 20, 2); ctx.fill();
      ctx.fillStyle = "#7a4a24"; ctx.fillRect(-6, -2, 12, 4);
    }
    ctx.restore();
    ctx.restore();

    // Diegetic Danger Sweat Drop + pulsing "!" when hero stands inside an active enemy telegraph!
    if (inDanger) {
      ctx.save();
      const swY = h.y - bob - 38 + ((this.time * 22) % 8);
      ctx.fillStyle = "#66d4ff";
      ctx.strokeStyle = "#2b6aa8"; ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(h.x + 14, swY - 6);
      ctx.quadraticCurveTo(h.x + 20, swY + 2, h.x + 14, swY + 5);
      ctx.quadraticCurveTo(h.x + 8, swY + 2, h.x + 14, swY - 6);
      ctx.fill(); ctx.stroke();
      if (this.rallySprintTimer <= 0) {
        const pulse = 0.85 + 0.2 * Math.sin(this.time * 18);
        ctx.font = `900 ${Math.round(14 * pulse)}px sans-serif`;
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.strokeStyle = "#5c1a12"; ctx.lineWidth = 3;
        ctx.strokeText("!", h.x - 14, h.y - bob - 38);
        ctx.fillStyle = "#ffe066";
        ctx.fillText("!", h.x - 14, h.y - bob - 38);
      }
      ctx.restore();
    }
  }

  drawBattleSlime(ctx, c) {
    const sz = 0.8 + c.item.volume * 0.1;
    if (c.dead) {
      ctx.save(); ctx.translate(c.x, c.y + 4); ctx.globalAlpha = 0.45;
      ctx.fillStyle = c.item.def.color;
      ctx.beginPath(); ctx.ellipse(0, 4, 15 * sz, 7 * sz, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fff8eb"; ctx.font = "bold 11px sans-serif"; ctx.textAlign = "center";
      ctx.fillText("zZ", 0, -6);
      ctx.restore();
      return;
    }

    const moving = Math.hypot(c.vx, c.vy) > 10;
    const bounce = Math.abs(Math.sin(this.time * (moving ? 9.5 : 4.8) + c.bouncePhase));
    const pop = (1 + c.castPop * 0.35) * (this.hero.whistleBuffTimer > 0 ? 1.24 : 1.0);
    const slimeInDanger = this.inBattle && this.isPointInTelegraph(c.x, c.y);
    const slimeShiver = (slimeInDanger && this.rallySprintTimer <= 0) ? Math.sin(this.time * 46 + c.bouncePhase) * 1.5 : 0;

    ctx.save(); ctx.translate(c.x + slimeShiver, c.y - bounce * (moving ? 10 : 6));
    const cSq = c.physSquish || 0;
    const cRad = c.physRadius || (14 * sz);
    ctx.fillStyle = "rgba(68, 49, 35, 0.18)"; ctx.beginPath(); ctx.ellipse(0, 12 + bounce * 6, cRad * 0.92, 5.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    ctx.scale(c.facing * (1 + bounce * 0.1 + cSq * 0.24) * pop * sz, Math.max(0.68, (1 - bounce * 0.1 - cSq * 0.18)) * (2 - pop * 0.85) * sz);
    if (c.hitFlash > 0) {
      ctx.fillStyle = "#ffffff";
    } else if (c.item.def.isRainbow) {
      const sh = (this.time * 0.6) % 1;
      const rg = ctx.createLinearGradient(-16, -16, 16, 14);
      rg.addColorStop(0, `hsl(${(sh * 360) % 360}, 95%, 68%)`);
      rg.addColorStop(0.5, `hsl(${(sh * 360 + 130) % 360}, 95%, 68%)`);
      rg.addColorStop(1, `hsl(${(sh * 360 + 250) % 360}, 95%, 70%)`);
      ctx.fillStyle = rg;
    } else {
      ctx.fillStyle = c.item.evoColor || c.item.def.color;
    }
    ctx.beginPath(); ctx.moveTo(0, -16); ctx.bezierCurveTo(16, -6, 17, 13, 0, 13); ctx.bezierCurveTo(-17, 13, -16, -6, 0, -16); ctx.fill();
    ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(-3.5, 0, 3.6, 0, Math.PI * 2); ctx.arc(5.5, 0, 3.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#3a271b"; ctx.beginPath(); ctx.arc(-2.5, 0, 1.8, 0, Math.PI * 2); ctx.arc(6.5, 0, 1.8, 0, Math.PI * 2); ctx.fill();
    if (c.item.evoVisualStyle && typeof window.drawSlimeEvolutionAccessory === "function") {
      window.drawSlimeEvolutionAccessory(ctx, c.item.evoVisualStyle, 0, 0, 14, this.time, c.item.evoAccent || c.item.def.accent || "#ffe680");
    }
    ctx.restore();

    // v10.0 Rainbow Halo OR Tier indicator (★ for Tier 2, 👑 for Tier 3 Royal) floating above battle slime
    if (c.item.def.isRainbow) {
      ctx.font = "13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("🌈", 0, -25 * sz);
    } else if ((c.item.tier || 1) >= 2) {
      ctx.font = c.item.tier >= 3 ? "13px sans-serif" : "11px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#ffe46b";
      ctx.fillText(c.item.tier >= 3 ? "👑" : "★", 0, -25 * sz);
    }

    // Subtle mini HP bar only when injured
    if (this.inBattle && c.hp < c.maxHp) {
      const bw = 26;
      ctx.fillStyle = "rgba(52, 34, 22, 0.72)";
      ctx.fillRect(-bw / 2, -22 * sz, bw, 4);
      ctx.fillStyle = c.hp / c.maxHp < 0.35 ? "#ff6b57" : "#8be068";
      ctx.fillRect(-bw / 2, -22 * sz, Math.max(0, bw * (c.hp / c.maxHp)), 4);
    }
    if (slimeInDanger) {
      const sy = -18 * sz + ((this.time * 18) % 6);
      ctx.fillStyle = "#66d4ff"; ctx.strokeStyle = "#2b6aa8"; ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(11 * sz, sy - 4);
      ctx.quadraticCurveTo(15 * sz, sy + 1, 11 * sz, sy + 3.5);
      ctx.quadraticCurveTo(7 * sz, sy + 1, 11 * sz, sy - 4);
      ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  drawEnemy(ctx, e) {
    const r = e.def.radius;
    const isBoss = !!e.def.isBoss;
    const isKing = !!e.def.isKingSlime;
    const isLarge = e.def.sizeTier === "large";
    const isMedium = e.def.sizeTier === "medium";
    const hopFreq = isBoss ? 3.8 : isLarge ? 4.2 : (e.kind === "bat" ? 9.5 : 5.6);
    const hopAmp = e.kind === "bat" ? 8 : isBoss ? 6 : isLarge ? 3.5 : 4.5;
    const hop = (e.staggerTimer || 0) > 0 ? 0 : Math.abs(Math.sin(this.time * hopFreq + e.phase)) * hopAmp;
    const airZ = e.airZ || 0;
    const isStaggered = (e.staggerTimer || 0) > 0;
    const isWindup = (e.windupTimer || 0) > 0;
    const squash = isStaggered
      ? 0.28
      : isWindup
        ? (0.14 + Math.sin(this.time * 26) * 0.05)
        : (isBoss || isKing || e.kind === "elite_slime_guard" ? Math.sin(this.time * hopFreq * 2 + e.phase) * 0.05 : 0);
    const wob = Math.sin(this.time * 38) * (e.wobble + (isWindup ? 0.5 : 0)) * 4;
    const bodyFill = e.hitFlash > 0 ? "#ffffff" : (e.slowTimer > 0 ? "#85d0f2" : e.vulnTimer > 0 ? "#b8db5c" : e.def.color);

    ctx.save();
    ctx.translate(e.x + wob, e.y - hop - airZ);

    // 1. Ground Shadow & Golden Elite Aura Ring
    if ((e.def.elite || e.affix) && !isBoss) {
      ctx.save();
      ctx.strokeStyle = `rgba(255, 214, 92, ${0.55 + 0.25 * Math.sin(this.time * 6 + e.phase)})`;
      ctx.lineWidth = isLarge ? 3 : 2.2;
      ctx.beginPath();
      ctx.ellipse(0, r * 0.85 + hop * 0.5 + airZ, r * 1.12, r * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    const shScale = Math.max(0.45, 1 - airZ / 160);
    ctx.fillStyle = isBoss ? "rgba(56, 38, 24, 0.28)" : "rgba(68, 49, 35, 0.22)";
    ctx.beginPath();
    ctx.ellipse(0, r * 0.88 + hop * 0.5 + airZ, r * (isKing ? 1.08 : 0.9) * shScale, r * 0.34 * shScale, 0, 0, Math.PI * 2);
    ctx.fill();

    const physSq = (e.physSquish || 0) * 0.24;
    ctx.scale((e.facing || 1) * (1 + squash + physSq), Math.max(0.55, 1 - squash - physSq * 0.82));

    // 2. Monster-Specific Storybook Gouache Silhouettes
    if (isKing) {
      // 👑 COLOSSAL KING SLIME (Amelicart Storybook Centerpiece!)
      // Billowing crimson royal velvet cape with cream ermine trim
      const capeWave = Math.sin(this.time * 4.5) * 4;
      ctx.fillStyle = "#9c2f3b";
      ctx.strokeStyle = "#5c1b24"; ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-r * 0.45, -r * 0.32);
      ctx.quadraticCurveTo(-r * 1.38, -r * 0.05 + capeWave, -r * 1.12, r * 0.65);
      ctx.quadraticCurveTo(-r * 0.65, r * 0.85, -r * 0.2, r * 0.62);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(r * 0.45, -r * 0.32);
      ctx.quadraticCurveTo(r * 1.32, -r * 0.05 - capeWave, r * 1.08, r * 0.65);
      ctx.quadraticCurveTo(r * 0.62, r * 0.85, r * 0.2, r * 0.62);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // Fluffy cream ermine fur collar arcs
      ctx.fillStyle = "#fff6e3";
      for (const side of [-1, 1]) {
        for (let k = 0; k < 4; k++) {
          const ang = -0.35 + k * 0.32;
          ctx.beginPath();
          ctx.arc(side * (r * 0.78 + k * 5), -r * 0.16 + k * r * 0.22, 8.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // Huge wide squishy blue jelly dome
      ctx.fillStyle = bodyFill;
      ctx.strokeStyle = "#2b6aa8"; ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-r * 1.02, r * 0.42);
      ctx.bezierCurveTo(-r * 1.06, -r * 0.78, r * 1.06, -r * 0.78, r * 1.02, r * 0.42);
      ctx.quadraticCurveTo(0, r * 0.92, -r * 1.02, r * 0.42);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // Soft gouache specular jelly shine
      ctx.fillStyle = "rgba(255, 255, 255, 0.36)";
      ctx.beginPath(); ctx.ellipse(-r * 0.38, -r * 0.36, r * 0.26, r * 0.13, -0.45, 0, Math.PI * 2); ctx.fill();
      // Oversized Jeweled Royal Gold Crown
      ctx.fillStyle = "#ffd447"; ctx.strokeStyle = "#8a5a14"; ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-24, -r * 0.56);
      ctx.lineTo(-30, -r * 1.02); ctx.lineTo(-11, -r * 0.8);
      ctx.lineTo(0, -r * 1.12); ctx.lineTo(11, -r * 0.8);
      ctx.lineTo(30, -r * 1.02); ctx.lineTo(24, -r * 0.56);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // Crown jewel gems
      ctx.fillStyle = "#e6485b"; ctx.beginPath(); ctx.arc(0, -r * 0.74, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#4cc9f0"; ctx.beginPath(); ctx.arc(-14, -r * 0.72, 3.2, 0, Math.PI * 2); ctx.arc(14, -r * 0.72, 3.2, 0, Math.PI * 2); ctx.fill();
    } else if (isBoss) {
      // 🐉 COLOSSAL LAVA / FROST DRAGON BOSS (r=60–62!)
      const flap = Math.sin(this.time * 5.8) * 16;
      const wingColor = e.def.isFrostBoss ? "#6ec3f0" : "#a8332c";
      const wingEdge = e.def.isFrostBoss ? "#34729e" : "#5e1c17";
      // Sweeping Twin Dragon Wings
      ctx.fillStyle = wingColor; ctx.strokeStyle = wingEdge; ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-r * 0.25, -r * 0.15);
      ctx.lineTo(-r * 1.48, -r * 0.72 + flap);
      ctx.lineTo(-r * 1.28, r * 0.28 + flap * 0.5);
      ctx.lineTo(-r * 0.65, r * 0.35);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(r * 0.15, -r * 0.2);
      ctx.lineTo(r * 1.15, -r * 0.78 - flap * 0.7);
      ctx.lineTo(r * 1.02, r * 0.12 - flap * 0.3);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // Massive Dragon Body + Belly Scales
      ctx.fillStyle = bodyFill; ctx.strokeStyle = wingEdge; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(0, r * 0.06, r * 1.0, r * 0.9, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = e.def.isFrostBoss ? "rgba(220, 245, 255, 0.52)" : "rgba(255, 214, 128, 0.45)";
      ctx.beginPath(); ctx.ellipse(r * 0.14, r * 0.34, r * 0.52, r * 0.4, 0, 0, Math.PI * 2); ctx.fill();
      // Thick Curved Dragon Horns
      ctx.fillStyle = e.def.isFrostBoss ? "#d9f4ff" : "#4d3832";
      ctx.beginPath(); ctx.moveTo(-22, -r * 0.7); ctx.lineTo(-38, -r * 1.18); ctx.lineTo(-8, -r * 0.8); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(22, -r * 0.7); ctx.lineTo(38, -r * 1.18); ctx.lineTo(8, -r * 0.8); ctx.closePath(); ctx.fill();
      // Boss Gold Crown
      ctx.fillStyle = "#ffd447"; ctx.strokeStyle = "#8a5a14"; ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-20, -r * 0.78); ctx.lineTo(-24, -r * 1.12); ctx.lineTo(-9, -r * 0.94);
      ctx.lineTo(0, -r * 1.2); ctx.lineTo(9, -r * 0.94); ctx.lineTo(24, -r * 1.12); ctx.lineTo(20, -r * 0.78);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (e.kind === "golem") {
      // 🪨 LARGE ELITE RUIN GOLEM (r=38): Broad stone shoulders + glowing cyan rune!
      ctx.fillStyle = e.hitFlash > 0 ? "#ffffff" : "#9c8f7d";
      ctx.strokeStyle = "#5c4e3e"; ctx.lineWidth = 2.6;
      // Wide boulder shoulders
      this.roundRect(ctx, -r * 1.14, -r * 0.42, r * 2.28, r * 0.84, 14);
      ctx.fill(); ctx.stroke();
      // Main chunky torso/head block
      ctx.fillStyle = bodyFill;
      this.roundRect(ctx, -r * 0.84, -r * 0.9, r * 1.68, r * 1.68, 18);
      ctx.fill(); ctx.stroke();
      // Glowing cyan forehead rune crystal
      ctx.fillStyle = "#7be8ff";
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.76); ctx.lineTo(r * 0.22, -r * 0.48); ctx.lineTo(0, -r * 0.26); ctx.lineTo(-r * 0.22, -r * 0.48);
      ctx.closePath(); ctx.fill();
    } else if (e.kind === "elite_slime_guard") {
      // 🛡️ LARGE ELITE ARMORED SLIME GUARD (r=34): Towering armored jelly knight!
      ctx.fillStyle = bodyFill; ctx.strokeStyle = "#2b5682"; ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-r * 0.96, r * 0.55);
      ctx.bezierCurveTo(-r * 1.0, -r * 0.85, r * 1.0, -r * 0.85, r * 0.96, r * 0.55);
      ctx.quadraticCurveTo(0, r * 0.95, -r * 0.96, r * 0.55);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // Royal iron helmet with gold crest
      ctx.fillStyle = "#95a8bf"; ctx.strokeStyle = "#48596e"; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(0, -r * 0.28, r * 0.76, Math.PI, Math.PI * 2); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ffd447";
      ctx.beginPath(); ctx.moveTo(-6, -r * 0.96); ctx.lineTo(0, -r * 1.32); ctx.lineTo(8, -r * 0.96); ctx.closePath(); ctx.fill();
      // Heavy iron shield in front
      ctx.fillStyle = "#7a8ea6"; ctx.strokeStyle = "#ffe17d"; ctx.lineWidth = 2.2;
      this.roundRect(ctx, r * 0.42, -r * 0.1, r * 0.46, r * 0.74, 8); ctx.fill(); ctx.stroke();
    } else if (e.kind === "shroom_brute") {
      // 🍄 MEDIUM MUSHROOM BRUISER (r=26): Plump polka-dot mushroom monster!
      // Cream stalk body
      ctx.fillStyle = e.hitFlash > 0 ? "#ffffff" : "#f7ead0";
      ctx.strokeStyle = "#6e4b32"; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.ellipse(0, r * 0.28, r * 0.68, r * 0.62, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // Huge overhanging coral-red polka-dot cap
      ctx.fillStyle = bodyFill;
      ctx.beginPath();
      ctx.arc(0, -r * 0.08, r * 1.02, Math.PI, Math.PI * 2);
      ctx.quadraticCurveTo(r * 1.02, r * 0.26, 0, r * 0.22);
      ctx.quadraticCurveTo(-r * 1.02, r * 0.26, -r * 1.02, -r * 0.08);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fff6e3";
      ctx.beginPath();
      ctx.arc(-r * 0.44, -r * 0.34, r * 0.2, 0, Math.PI * 2);
      ctx.arc(r * 0.42, -r * 0.28, r * 0.17, 0, Math.PI * 2);
      ctx.arc(0, -r * 0.64, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === "knight") {
      // ⚔️ MEDIUM IRON KNIGHT (r=25): Helmet visor + red plume + shield!
      ctx.fillStyle = bodyFill; ctx.strokeStyle = "#3f5773"; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // Steel helmet dome + plume
      ctx.fillStyle = "#b9c9db";
      ctx.beginPath(); ctx.arc(0, -r * 0.14, r * 0.94, Math.PI, Math.PI * 2); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#e05347";
      ctx.beginPath(); ctx.ellipse(-r * 0.18, -r * 1.05, r * 0.38, r * 0.18, -0.35, 0, Math.PI * 2); ctx.fill();
      // Round shield
      ctx.fillStyle = "#a8764c"; ctx.strokeStyle = "#dce6f2"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(r * 0.62, r * 0.18, r * 0.46, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (e.kind === "mage") {
      // 🧙 MEDIUM WIZARD MAGE (r=21): Tall crooked witch hat + glowing orb!
      ctx.fillStyle = bodyFill; ctx.strokeStyle = "#4b2e6e"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, r * 0.08, r * 0.92, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // Crooked wizard hat brim + cone
      ctx.fillStyle = "#5f398a";
      ctx.beginPath(); ctx.ellipse(0, -r * 0.56, r * 1.15, r * 0.28, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-r * 0.72, -r * 0.6); ctx.lineTo(-r * 0.12, -r * 1.62); ctx.lineTo(r * 0.68, -r * 0.6); ctx.closePath(); ctx.fill(); ctx.stroke();
      // Gold star hat band & floating orb
      ctx.fillStyle = "#ffd966";
      ctx.fillRect(-r * 0.55, -r * 0.72, r * 1.1, 4);
      ctx.beginPath(); ctx.arc(r * 0.96, -r * 0.2 + Math.sin(this.time * 7) * 3, 5.5, 0, Math.PI * 2); ctx.fill();
    } else if (e.kind === "hornet_sprite") {
      // 🐝 MEDIUM AERIAL HORNET SPRITE (r=18): Buzzing wings + amber-black striped wasp body + stinger!
      const wf = Math.sin(this.time * 28 + e.phase) * 7;
      ctx.fillStyle = "rgba(232, 248, 255, 0.78)";
      ctx.strokeStyle = "#5c7a8f"; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.ellipse(-r * 0.35, -r * 0.72 + wf * 0.4, r * 0.78, r * 0.36, -0.45, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(r * 0.15, -r * 0.68 - wf * 0.35, r * 0.68, r * 0.32, 0.35, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // Striped bee oval body
      ctx.fillStyle = bodyFill; ctx.strokeStyle = "#3d2f24"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0, 0, r * 1.08, r * 0.78, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#3d2f24";
      ctx.fillRect(-r * 0.55, -r * 0.68, 4.5, r * 1.36);
      ctx.fillRect(-r * 0.1, -r * 0.74, 4.5, r * 1.48);
      // Tail stinger
      ctx.beginPath(); ctx.moveTo(-r * 1.0, 0); ctx.lineTo(-r * 1.42, 2); ctx.lineTo(-r * 0.96, 5); ctx.closePath(); ctx.fill();
    } else if (e.kind === "wind_griffin") {
      // 🦅 LARGE AERIAL ELITE WIND GRIFFIN (r=33): Majestic sky-blue feathered wings + golden eagle beak!
      const wf = Math.sin(this.time * 12 + e.phase) * 14;
      ctx.fillStyle = "#d9f0ff"; ctx.strokeStyle = "#3b6e94"; ctx.lineWidth = 2.4;
      // Sweeping feathered wings
      ctx.beginPath();
      ctx.moveTo(-r * 0.2, -r * 0.12);
      ctx.lineTo(-r * 1.45, -r * 0.85 + wf);
      ctx.lineTo(-r * 1.18, r * 0.22 + wf * 0.45);
      ctx.lineTo(-r * 0.48, r * 0.25);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(r * 0.12, -r * 0.2);
      ctx.lineTo(r * 1.05, -r * 0.9 - wf * 0.7);
      ctx.lineTo(r * 0.88, r * 0.08 - wf * 0.3);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // Sky-blue lion-eagle body + cream chest
      ctx.fillStyle = bodyFill; ctx.strokeStyle = "#2b5682"; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.ellipse(0, r * 0.05, r * 0.96, r * 0.84, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fff6d6";
      ctx.beginPath(); ctx.ellipse(r * 0.22, r * 0.24, r * 0.46, r * 0.4, 0, 0, Math.PI * 2); ctx.fill();
      // Golden eagle beak + feather crest
      ctx.fillStyle = "#f2b830"; ctx.strokeStyle = "#8a5a14"; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(r * 0.72, -r * 0.14); ctx.lineTo(r * 1.24, r * 0.06); ctx.lineTo(r * 0.72, r * 0.2); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ffe580";
      ctx.beginPath(); ctx.moveTo(-r * 0.22, -r * 0.72); ctx.lineTo(0, -r * 1.18); ctx.lineTo(r * 0.28, -r * 0.74); ctx.closePath(); ctx.fill();
    } else if (e.kind === "bat") {
      // 🦇 SMALL NIGHT BAT (r=13): Flapping bat wings!
      const wf = Math.sin(this.time * 18 + e.phase) * 7;
      ctx.fillStyle = "#3c3447";
      ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(-r * 1.65, -r * 0.55 + wf); ctx.lineTo(-r * 1.1, r * 0.45 + wf * 0.4); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(r * 1.65, -r * 0.55 + wf); ctx.lineTo(r * 1.1, r * 0.45 + wf * 0.4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = bodyFill;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      // Pointed ears
      ctx.beginPath(); ctx.moveTo(-r * 0.6, -r * 0.5); ctx.lineTo(-r * 0.85, -r * 1.25); ctx.lineTo(-r * 0.15, -r * 0.8); ctx.fill();
      ctx.beginPath(); ctx.moveTo(r * 0.6, -r * 0.5); ctx.lineTo(r * 0.85, -r * 1.25); ctx.lineTo(r * 0.15, -r * 0.8); ctx.fill();
    } else {
      // 🌿 SMALL GOBLIN / MIMIC: Round body + cute leafy ears/cap!
      ctx.fillStyle = bodyFill;
      ctx.strokeStyle = "rgba(58, 39, 27, 0.35)"; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      if (e.kind === "goblin") {
        // Pointed goblin ears + top leaf sprout
        ctx.fillStyle = "#488743";
        ctx.beginPath(); ctx.moveTo(-r * 0.78, -2); ctx.lineTo(-r * 1.32, -r * 0.38); ctx.lineTo(-r * 0.55, -r * 0.58); ctx.fill();
        ctx.beginPath(); ctx.ellipse(-2, -r * 1.04, 5, 3, -0.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#8bc957";
        ctx.beginPath(); ctx.ellipse(4, -r * 1.06, 5, 3, 0.5, 0, Math.PI * 2); ctx.fill();
      }
    }

    // 3. Expressive Storybook Eyes & Hit Wincing (> <)
    const eyeY = e.kind === "shroom_brute" ? r * 0.3 : (isKing ? -r * 0.04 : -r * 0.1);
    const eyeR = isKing ? r * 0.21 : (e.kind === "shroom_brute" ? r * 0.18 : r * 0.24);
    if (!e.def.isMimic) {
      if (e.hitFlash > 0.08) {
        ctx.strokeStyle = "#3a271b"; ctx.lineWidth = Math.max(2.2, r * 0.09); ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(-r * 0.32, eyeY - eyeR * 0.55); ctx.lineTo(-r * 0.06, eyeY); ctx.lineTo(-r * 0.32, eyeY + eyeR * 0.55);
        ctx.moveTo(r * 0.48, eyeY - eyeR * 0.55); ctx.lineTo(r * 0.22, eyeY); ctx.lineTo(r * 0.48, eyeY + eyeR * 0.55);
        ctx.stroke();
      } else {
        ctx.fillStyle = e.kind === "bat" ? "#ffe47a" : "#ffffff";
        ctx.beginPath();
        ctx.ellipse(-r * 0.14, eyeY, eyeR * 0.9, eyeR * (isKing ? 1.18 : 1.0), 0, 0, Math.PI * 2);
        ctx.ellipse(r * 0.28, eyeY, eyeR * 0.9, eyeR * (isKing ? 1.18 : 1.0), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#3a271b";
        ctx.beginPath();
        ctx.arc(-r * 0.1, eyeY, eyeR * 0.48, 0, Math.PI * 2);
        ctx.arc(r * 0.32, eyeY, eyeR * 0.48, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Rosy cheeks + cheerful open mouth on Giant Bosses
    if (isBoss) {
      ctx.fillStyle = "rgba(255, 130, 145, 0.62)";
      ctx.beginPath();
      ctx.ellipse(-r * 0.42, eyeY + r * 0.26, r * 0.15, r * 0.09, 0, 0, Math.PI * 2);
      ctx.ellipse(r * 0.56, eyeY + r * 0.26, r * 0.15, r * 0.09, 0, 0, Math.PI * 2);
      ctx.fill();
      if (isKing && e.hitFlash <= 0.08) {
        ctx.fillStyle = "#d95b6a";
        ctx.beginPath(); ctx.arc(r * 0.09, eyeY + r * 0.26, r * 0.12, 0, Math.PI); ctx.fill();
      }
    }

    if (1 - e.hp / e.maxHp > 0.45) { ctx.fillStyle = "#8ce0ff"; ctx.beginPath(); ctx.arc(-r * 0.55, -r * 0.4 + ((this.time * 14) % 6), 3.2, 0, Math.PI * 2); ctx.fill(); }
    // Boss Dragon-Scale / Golem Rock-Armor Shield Aura & Knight Raised Shield Arc!
    if ((e.shield || 0) > 0) {
      ctx.strokeStyle = e.kind === "golem" ? "#8ee4ff" : "#ffe580"; ctx.lineWidth = 3.8;
      ctx.beginPath(); ctx.arc(0, 0, r + 6, 0, Math.PI * 2); ctx.stroke();
    }
    if ((e.shieldStanceTimer || 0) > 0) {
      ctx.strokeStyle = "#e8f4ff"; ctx.lineWidth = 5; ctx.lineCap = "round";
      ctx.beginPath(); ctx.arc(4, 0, r + 8, -0.95, 0.95); ctx.stroke();
      ctx.strokeStyle = "#8cb8e8"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(4, 0, r + 11, -0.8, 0.8); ctx.stroke();
    }
    if ((e.freezeTimer || 0) > 0) {
      ctx.fillStyle = "rgba(158, 232, 255, 0.52)";
      ctx.strokeStyle = "#e8faff"; ctx.lineWidth = 2;
      this.roundRect(ctx, -r - 3, -r - 3, (r + 3) * 2, (r + 3) * 2, 8);
      ctx.fill(); ctx.stroke();
    }
    if ((e.shockTimer || 0) > 0) {
      ctx.strokeStyle = "#fff078"; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-r, -4); ctx.lineTo(-r - 5, 0); ctx.lineTo(-r + 2, 5);
      ctx.moveTo(r, -5); ctx.lineTo(r + 5, 1); ctx.lineTo(r - 2, 6);
      ctx.stroke();
    }
    if ((e.igniteTimer || 0) > 0) {
      ctx.fillStyle = "rgba(255, 110, 42, 0.72)";
      ctx.beginPath(); ctx.arc(Math.sin(this.time * 18) * 5, -r - 2, 4.5, 0, Math.PI * 2); ctx.fill();
    }
    if (e.poisonStacks && e.poisonStacks.length > 0) {
      ctx.fillStyle = "rgba(130, 235, 85, 0.78)";
      for (let k = 0; k < Math.min(3, e.poisonStacks.length); k++) {
        ctx.beginPath(); ctx.arc(-6 + k * 6, -r + 2 - ((this.time * 16 + k * 4) % 8), 2.8, 0, Math.PI * 2); ctx.fill();
      }
    }
    if ((e.bleedTimer || 0) > 0) {
      ctx.fillStyle = "rgba(225, 48, 72, 0.85)";
      ctx.beginPath(); ctx.arc(r * 0.45, ((this.time * 18) % 10), 3, 0, Math.PI * 2); ctx.fill();
    }
    if (e.def.isMimic) {
      ctx.font = "22px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("🎁", 0, 1);
    }
    ctx.restore();

    // Slim diegetic HP pill underneath damaged Medium / Large Elites (keeps tiny mobs clean!)
    if (!isBoss && (isLarge || isMedium) && e.hp < e.maxHp) {
      const bw = Math.max(28, r * 1.45), bh = isLarge ? 6 : 4.5;
      const bx = e.x - bw / 2, by = e.y + r * 0.98;
      ctx.save();
      ctx.fillStyle = "rgba(62, 40, 24, 0.76)";
      this.roundRect(ctx, bx - 1.5, by - 1.5, bw + 3, bh + 3, 4); ctx.fill();
      ctx.fillStyle = isLarge ? "#f6b93b" : "#e56b58";
      this.roundRect(ctx, bx, by, Math.max(0, bw * (e.hp / Math.max(1, e.maxHp))), bh, 3); ctx.fill();
      ctx.restore();
    }

    // Spinning Golden Dizzy Stars during Stagger Punish Window!
    if ((e.staggerTimer || 0) > 0) {
      ctx.save();
      for (let k = 0; k < 3; k++) {
        const a = this.time * 6.5 + (k * Math.PI * 2) / 3;
        const sx = e.x + Math.cos(a) * (r * 0.72);
        const sy = e.y - r * 0.78 - airZ + Math.sin(a) * 6;
        ctx.fillStyle = "#ffe45e";
        ctx.strokeStyle = "#8a5a14"; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(sx, sy, 4.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    }

    // Elite Affix Diegetic Badge (upright, unflipped) & Airborne / Grounded Indicator
    if (e.affix) {
      const icon = e.affix === "armored" ? "🛡️" : e.affix === "grievous" ? "🩸" : "⚡";
      ctx.save();
      ctx.font = "14px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(icon, e.x, e.y - r - hop - airZ - 11);
      ctx.restore();
    }
    if (e.def.isFlying && !isBoss) {
      const airborne = this.isEnemyAirborne(e);
      ctx.save();
      if (airborne && airZ > 12) {
        ctx.strokeStyle = "rgba(82, 168, 232, 0.34)";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(e.x, e.y - airZ + r * 0.6);
        ctx.lineTo(e.x, e.y + r * 0.6);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.font = "11px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(airborne ? "🪽" : ((e.groundedTimer || 0) > 0 ? "⬇️" : ""), e.x + r * 0.78, e.y - r * 0.68 - airZ);
      ctx.restore();
    }
  }

  roundRect(ctx, x, y, w, h, r) {
    if (w <= 0 || h <= 0) { ctx.beginPath(); return; }
    const rad = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }
}

window.BattleEngine = BattleEngine;
