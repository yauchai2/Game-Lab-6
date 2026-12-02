// 360-degree Autonomous Auto-Battler Engine v2.0 — Soft-Body Shape-Morphed Combat!
// Executes Jiggle-Impulse driven skill casting, 4 Shape Morphs (Block AoE / 1x4 Piercing Beam /
// L-Shape Curving Homing / T-Z 360° Overload Burst), Pressure Burst, Swallowed Enchants & Hero Abilities!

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
    this.debugOverlay = false;
    this.fps = 60;
    this.agilityMult = 1.0;
    this.screenShake = 0;

    this.hero = {
      x: 320, y: 260, vx: 0, vy: 0, facing: 1, moveSpeed: 118,
      hp: 100, maxHp: 100, shield: 0, baseAtk: 10, atkTimer: 0,
      hitFlash: 0, slashAnim: 0, wanderX: 320, wanderY: 260, wanderTimer: 0, dustTimer: 0,
      targetEnemy: null, awakening: 0, overdriveTimer: 0, classAbilityTimer: 3.2, whistleBuffTimer: 0
    };

    this.rallyFlag = null;
    this.rallyCooldown = 0;

    this.companions = [];
    this.enemies = [];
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

  bindCanvasInteraction() {
    this.canvas.addEventListener("pointerdown", (e) => {
      if (!this.inBattle || this.rallyCooldown > 0) return;
      const rect = this.canvas.getBoundingClientRect();
      const b = this.getArenaBounds();
      this.rallyFlag = {
        x: Math.max(b.minX, Math.min(b.maxX, e.clientX - rect.left)),
        y: Math.max(b.minY, Math.min(b.maxY, e.clientY - rect.top)),
        life: 3.6
      };
      this.rallyCooldown = 3.5;
      SFX.playRotate();
      this.effects.push({ type: "ring", x: this.rallyFlag.x, y: this.rallyFlag.y, radius: 34, color: "#ffd95a", life: 0.35, maxLife: 0.35 });
    });
  }

  getHeroDef() {
    return this.callbacks.getHero ? this.callbacks.getHero() : GAME_DATA.HEROES[0];
  }

  getArenaBounds() {
    return { minX: 34, maxX: this.width - 34, minY: 56, maxY: this.height - 60 };
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.width = Math.max(300, Math.floor(rect.width));
    this.height = Math.max(220, Math.floor(rect.height));
    this.canvas.width = Math.floor(this.width * dpr);
    this.canvas.height = Math.floor(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const b = this.getArenaBounds();
    this.hero.x = Math.max(b.minX, Math.min(b.maxX, this.hero.x || this.width * 0.5));
    this.hero.y = Math.max(b.minY, Math.min(b.maxY, this.hero.y || this.height * 0.52));
    this.syncCompanionsFromBoard();
  }

  getSlimeRole(def) {
    if (def.element === "leaf" && def.heal) return "support";
    if (def.element === "frost" || def.element === "volt" || def.element === "arcane") return "kiter";
    return "skirmisher";
  }

  syncCompanionsFromBoard() {
    const stats = this.board.boardStats || this.board.evaluateBoard();
    const actives = stats.activeSlimes || [];
    const oldMap = new Map(this.companions.map(c => [c.uid, c]));
    const b = this.getArenaBounds();

    this.companions = actives.map((item, idx) => {
      const existing = oldMap.get(item.uid);
      const role = this.getSlimeRole(item.def);
      if (existing) { existing.item = item; existing.role = role; return existing; }
      const angle = (idx / Math.max(1, actives.length)) * Math.PI * 2;
      const sx = Math.max(b.minX, Math.min(b.maxX, this.hero.x + Math.cos(angle) * 58));
      const sy = Math.max(b.minY, Math.min(b.maxY, this.hero.y + Math.sin(angle) * 52));
      return {
        uid: item.uid, item, role, x: sx, y: sy, vx: 0, vy: 0, facing: 1,
        moveSpeed: role === "kiter" ? 128 : 116,
        prefDist: role === "kiter" ? 180 : role === "support" ? 86 : 135,
        strafeDir: idx % 2 === 0 ? 1 : -1,
        wanderX: sx, wanderY: sy, wanderTimer: Math.random() * 1.4,
        tackleTimer: 0.4, bouncePhase: Math.random() * Math.PI * 2, castPop: 0, targetEnemy: null
      };
    });

    this.rebuildOrbitBlades();
  }

  rebuildOrbitBlades() {
    const stats = this.board.boardStats || this.board.evaluateBoard();
    const orbitItems = (stats.activeSlimes || []).filter(it => it.defId === "slime_orbit_2");
    this.orbitBlades = [];
    for (const item of orbitItems) {
      const c = item.computed;
      const count = Math.min(6, Math.max(2, item.volume + (c.pressure >= 50 ? 1 : 0)));
      for (let i = 0; i < count; i++) {
        this.orbitBlades.push({
          itemUid: item.uid,
          angle: (Math.PI * 2 * i) / count,
          radius: 58,
          speed: 3.1 / Math.max(0.55, c.cooldown * 0.6),
          dmg: c.finalDamage,
          crit: c.crit,
          size: 11 + item.volume * 1.2,
          color: item.def.color,
          accent: item.def.accent,
          hitCooldowns: new Map()
        });
      }
    }
  }

  resetHeroForRun(maxHp, agilityMult = 1.0) {
    this.agilityMult = agilityMult;
    this.hero.maxHp = maxHp; this.hero.hp = maxHp; this.hero.shield = 0;
    this.hero.x = this.width * 0.5; this.hero.y = this.height * 0.52;
    this.hero.vx = 0; this.hero.vy = 0;
    this.hero.awakening = 0; this.hero.overdriveTimer = 0; this.hero.whistleBuffTimer = 0;
    this.killsThisRun = 0;
    this.clearTransientBattleState();
    this.inBattle = false;
  }

  clearTransientBattleState() {
    this.enemies = []; this.projectiles = []; this.enemyProjectiles = [];
    this.groundZones = []; this.vortices = []; this.beams = [];
    this.mines = []; this.decoys = []; this.fieldDrops = [];
    this.effects = []; this.floatingNums = []; this.rallyFlag = null;
  }

  pickEdgeSpawn(kind, indexHint = 0) {
    const def = GAME_DATA.ENEMIES[kind];
    const pad = def.radius + 14;
    const sides = ["top", "right", "bottom", "left"];
    const side = def.isBoss ? sides[Math.floor(Math.random() * 2)] : sides[(indexHint + Math.floor(Math.random() * 4)) % 4];
    let x = 0, y = 0, edgeX = 0, edgeY = 0;
    if (side === "left") { x = -pad; y = 64 + Math.random() * Math.max(40, this.height - 130); edgeX = 16; edgeY = y; }
    else if (side === "right") { x = this.width + pad; y = 64 + Math.random() * Math.max(40, this.height - 130); edgeX = this.width - 16; edgeY = y; }
    else if (side === "top") { x = 50 + Math.random() * Math.max(60, this.width - 100); y = -pad; edgeX = x; edgeY = 18; }
    else { x = 50 + Math.random() * Math.max(60, this.width - 100); y = this.height + pad; edgeX = x; edgeY = this.height - 18; }
    return { side, x, y, edgeX, edgeY };
  }

  startWave(waveDef, baseHeroMaxHp, startShieldBonus = 0, agilityMult = 1.0) {
    this.agilityMult = agilityMult;
    const stats = this.board.evaluateBoard();
    this.syncCompanionsFromBoard();

    const newMaxHp = baseHeroMaxHp + (stats.staminaHpBonus || 0);
    const hpDiff = newMaxHp - this.hero.maxHp;
    this.hero.maxHp = newMaxHp;
    if (hpDiff > 0) this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp + hpDiff);
    this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp + Math.round(this.hero.maxHp * 0.14));
    this.hero.shield = (stats.heroShieldStart || 0) + startShieldBonus;
    this.hero.baseAtk = 10 + (stats.heroAtkBonus || 0);
    this.hero.atkTimer = 0.35;
    this.hero.classAbilityTimer = 2.6;

    this.clearTransientBattleState();
    this.board.impulseQueue = [];
    this.board.waveRings = [];
    this.foodTimers.clear();
    for (const it of this.board.items) { it.charge = 0; it.castLockout = 0; it.lastImpulseAt = 0; it.castCount = 0; it.bubbleCharge = 0; }

    this.spawnQueue = [];
    let idx = 0;
    for (const group of waveDef.enemies) {
      for (let i = 0; i < group.count; i++) {
        const pt = this.pickEdgeSpawn(group.kind, idx++);
        this.spawnQueue.push({ time: 0.75 + i * group.interval + Math.random() * 0.25, kind: group.kind, ...pt });
      }
    }
    this.spawnQueue.sort((a, b) => a.time - b.time);

    this.waveTimer = 0;
    this.inBattle = true;
    this.currentWaveDef = waveDef;
  }

  spawnEnemyFromEntry(entry) {
    const def = GAME_DATA.ENEMIES[entry.kind];
    this.enemies.push({
      kind: entry.kind, def, x: entry.x, y: entry.y, vx: 0, vy: 0,
      facing: entry.x > this.width * 0.5 ? -1 : 1,
      hp: def.hp, maxHp: def.hp, slowTimer: 0, slowFactor: 0, vulnTimer: 0,
      atkTimer: 0.85, hitFlash: 0, wobble: 0, phase: Math.random() * Math.PI * 2, bossSkillTimer: 3.4
    });
  }

  // Triggered by Bubble Slime absorbing 4 resonance impulses!
  triggerBubbleBurst() {
    this.healHero(10);
    this.effects.push({ type: "ring", x: this.hero.x, y: this.hero.y, radius: 135, color: "#d48cff", life: 0.4, maxLife: 0.4 });
    for (const e of [...this.enemies]) {
      if (Math.hypot(e.x - this.hero.x, e.y - this.hero.y) <= 145) {
        this.damageEnemy(e, 28, true, "#f0c4ff");
      }
    }
    SFX.playSynthesize();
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
    if (dtRaw > 0) this.fps = this.fps * 0.9 + (1 / dtRaw) * 0.1;
    const dt = dtRaw * (this.inBattle ? this.speedMult : 1);
    this.time += dt;
    this.screenShake = Math.max(0, this.screenShake - dt * 18);
    this.rallyCooldown = Math.max(0, this.rallyCooldown - dt);
    if (this.rallyFlag) { this.rallyFlag.life -= dt; if (this.rallyFlag.life <= 0) this.rallyFlag = null; }

    this.hero.hitFlash = Math.max(0, this.hero.hitFlash - dt * 4);
    this.hero.slashAnim = Math.max(0, this.hero.slashAnim - dt * 4.5);
    if (this.hero.overdriveTimer > 0) this.hero.overdriveTimer = Math.max(0, this.hero.overdriveTimer - dt);
    if (this.hero.whistleBuffTimer > 0) this.hero.whistleBuffTimer = Math.max(0, this.hero.whistleBuffTimer - dt);

    this.updateHeroAI(dt);
    this.updateCompanionsAI(dt);
    this.updateOrbitBlades(dt);

    if (!this.inBattle) {
      for (const item of this.board.items) item.charge = 0;
      this.updateEffectsAndNumbers(dt);
      return;
    }

    this.waveTimer += dt;
    while (this.spawnQueue.length > 0 && this.spawnQueue[0].time <= this.waveTimer) {
      this.spawnEnemyFromEntry(this.spawnQueue.shift());
    }

    this.updateHeroClassAbility(dt);

    // === JIGGLE-DRIVEN CASTING with Per-Slime Minimum Cast Interval (No Machine-Gun Loops!) ===
    const rate = this.hero.overdriveTimer > 0 ? 1.85 : (this.hero.whistleBuffTimer > 0 ? 1.3 : 1.0);
    const minCastGap = this.hero.overdriveTimer > 0 ? 0.42 : 0.62;
    const stats = this.board.boardStats || this.board.evaluateBoard();
    for (const item of stats.activeSlimes) {
      const c = item.computed;
      if (!c) continue;
      item.castLockout = Math.max(0, (item.castLockout || 0) - dt);
      item.charge = Math.min(1.0, item.charge + (dt * rate) / c.cooldown);
      if (item.charge >= 1.0 && item.castLockout <= 0 && this.enemies.length > 0) {
        item.charge = 0;
        item.castLockout = minCastGap;
        this.castShapeMorphedSkill(item);
      }
    }

    // Food healing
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
    this.updateVortices(dt);
    this.updateBeams(dt);
    this.updateMinesAndDecoys(dt);
    this.updateFieldDrops(dt);
    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    this.updateEffectsAndNumbers(dt);

    if (this.hero.hp <= 0) {
      this.inBattle = false;
      if (this.callbacks.onDefeat) this.callbacks.onDefeat();
    } else if (this.spawnQueue.length === 0 && this.enemies.length === 0) {
      this.inBattle = false;
      if (this.callbacks.onWaveCleared) this.callbacks.onWaveCleared();
    }
  }

  // === EXECUTE SHAPE-MORPHED SKILL + RECOIL IMPULSE + PRESSURE BURST! ===
  castShapeMorphedSkill(item) {
    const c = item.computed;
    const comp = this.companions.find(x => x.uid === item.uid);
    const sx = comp ? comp.x : this.hero.x;
    const sy = comp ? comp.y : this.hero.y;
    if (comp) comp.castPop = 1.0;

    item.castCount = (item.castCount || 0) + 1;

    // Pressure >= 75% every 3rd cast triggers HIGH-PRESSURE JELLY BURST (爆漿)!
    const isPressureBurst = c.pressure >= 75 && item.castCount % 3 === 0;
    this.board.fireRecoil(item, isPressureBurst);

    // Charge Hero Resonance Awakening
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

    const target = this.findNearestEnemy(sx, sy);
    if (!target) return;
    if (comp) comp.facing = target.x >= sx ? 1 : -1;

    SFX.playCast(item.def.element);

    // Swallowed Sword bonus crescent wave!
    if (c.hasSword) {
      const ang = Math.atan2(target.y - sy, target.x - sx);
      this.projectiles.push({
        x: sx, y: sy, vx: Math.cos(ang) * 340, vy: Math.sin(ang) * 340,
        dmg: Math.round(c.finalDamage * 0.7), crit: c.crit, aoe: 24, slow: 0,
        pierceLeft: 2, bouncesLeft: 0, homing: false,
        color: item.def.accent, accent: "#ffffff", radius: 11, life: 1.2, hitSet: new Set()
      });
    }

    // Pressure Burst Banner & Extra AoE Splash!
    if (isPressureBurst) {
      this.screenShake = 5;
      this.floatingNums.push({ x: sx, y: sy - 24, text: "💥 高壓爆漿!", color: "#ff9b5e", scale: 1.15, life: 0.8 });
      this.effects.push({ type: "ring", x: sx, y: sy, radius: 95, color: item.def.color, life: 0.35, maxLife: 0.35 });
      for (const e of [...this.enemies]) {
        if (Math.hypot(e.x - sx, e.y - sy) <= 105) this.damageEnemy(e, Math.round(c.finalDamage * 1.3), true, item.def.accent);
      }
    }

    const shape = c.shapeType;

    // 1. STRETCHED 1x4 / 4x1 BEAM MORPH -> High-Pressure Piercing Element Column!
    if (shape === "beam") {
      const ang = Math.atan2(target.y - sy, target.x - sx);
      this.beams.push({
        casterUid: comp ? comp.uid : -1,
        sx, sy, angle: ang, sweepRate: 0.28,
        length: 280, width: 18,
        color: item.def.color, accent: item.def.accent,
        dmg: Math.round(c.finalDamage * 0.62), crit: c.crit,
        tickTimer: 0.04, life: 0.85, maxLife: 0.85
      });
      return;
    }

    // 2. BENT L-SHAPE MORPH -> Curving Homing Missiles!
    if (shape === "homing") {
      const count = 2 + (isPressureBurst ? 2 : 0);
      const baseAng = Math.atan2(target.y - sy, target.x - sx);
      for (let i = 0; i < count; i++) {
        const ang = baseAng + (i - (count - 1) / 2) * 0.7;
        this.projectiles.push({
          x: sx, y: sy, vx: Math.cos(ang) * 240, vy: Math.sin(ang) * 240,
          dmg: c.finalDamage, crit: c.crit, aoe: 26, slow: c.slow,
          pierceLeft: 0, bouncesLeft: 0, homing: true,
          color: item.def.color, accent: item.def.accent, radius: 9, life: 2.6, hitSet: new Set()
        });
      }
      return;
    }

    // 3. TWISTED T/Z OVERLOAD MORPH -> 360° 8-Way Burst Barrage!
    if (shape === "overload") {
      const count = 8;
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + this.time;
        this.projectiles.push({
          x: sx, y: sy, vx: Math.cos(ang) * 270, vy: Math.sin(ang) * 270,
          dmg: Math.round(c.finalDamage * 0.78), crit: c.crit, aoe: 24, slow: c.slow,
          pierceLeft: 1, bouncesLeft: 0, homing: false,
          color: item.def.color, accent: item.def.accent, radius: 8.5, life: 1.6, hitSet: new Set()
        });
      }
      return;
    }

    // 4. RELAXED BLOCK (2x2) / CAPSULE / ORB -> Classic Signature Forms
    if (item.defId === "slime_acid_4") {
      this.groundZones.push({
        x: target.x, y: target.y, radius: c.aoe, dmg: c.finalDamage, tickTimer: 0.1, life: 4.0, maxLife: 4.0
      });
      return;
    }
    if (item.defId === "slime_vortex_4") {
      this.vortices.push({ x: target.x, y: target.y, radius: c.aoe, dmg: c.finalDamage, life: 1.8, maxLife: 1.8 });
      return;
    }
    if (item.defId === "slime_volt_1") {
      const targets = [target];
      let curr = target;
      for (let j = 0; j < (c.chains || 3); j++) {
        let best = null, bestD = 195;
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
        this.damageEnemy(t, Math.round(c.finalDamage * (isCrit ? 1.65 : 1)), isCrit, "#ffe869");
        this.effects.push({ type: "lightning", x1: px, y1: py, x2: t.x, y2: t.y, life: 0.18, maxLife: 0.18 });
        px = t.x; py = t.y;
      }
      return;
    }

    // Fireball / Frost / Pinball / Leaf / Orbit pulse
    const isPinball = item.defId === "slime_pinball_2";
    const count = Math.max(1, c.projectiles);
    const baseAng = Math.atan2(target.y - sy, target.x - sx);
    for (let i = 0; i < count; i++) {
      const ang = baseAng + (i - (count - 1) / 2) * 0.2;
      const spd = isPinball ? 320 : 285;
      this.projectiles.push({
        x: sx, y: sy, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
        dmg: c.finalDamage, crit: c.crit, aoe: item.defId === "slime_fire_4" ? c.aoe : 0, slow: c.slow,
        pierceLeft: 0, bouncesLeft: isPinball ? (c.bounces || 5) : 0, homing: false,
        color: item.def.color, accent: item.def.accent, radius: 9.5, life: isPinball ? 3.2 : 2.1, hitSet: new Set()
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
      this.effects.push({ type: "ring", x: this.hero.x, y: this.hero.y, radius: 95, color: "#7fe0ff", life: 0.4, maxLife: 0.4 });
      this.floatingNums.push({ x: this.hero.x, y: this.hero.y - 38, text: "🎵 果凍口哨！", color: "#9ee8ff", scale: 1.05, life: 0.9 });
      SFX.playPurr();
    } else if (heroDef.id === "hero_ding") {
      this.hero.classAbilityTimer = 3.2;
      this.mines.push({ x: this.hero.x, y: this.hero.y, dmg: 26 + this.hero.baseAtk, life: 9.0 });
      SFX.playRotate();
    } else if (heroDef.id === "hero_dango") {
      this.hero.classAbilityTimer = 5.5;
      const target = this.findNearestEnemy(this.hero.x, this.hero.y);
      const tx = target ? (this.hero.x + target.x) * 0.5 : this.width * 0.5;
      const ty = target ? (this.hero.y + target.y) * 0.5 : this.height * 0.5;
      this.decoys.push({ x: tx, y: ty, life: 3.6 });
      this.floatingNums.push({ x: tx, y: ty - 20, text: "🍙 飯糰誘餌！", color: "#fff0c2", scale: 1.0, life: 0.85 });
      SFX.playDrop(true, false);
    } else {
      this.hero.classAbilityTimer = 99;
    }
  }

  updateHeroAI(dt) {
    const h = this.hero, b = this.getArenaBounds();
    const maxSpd = h.moveSpeed * this.agilityMult * (h.overdriveTimer > 0 ? 1.25 : 1.0);
    let steerX = 0, steerY = 0;

    if (!this.inBattle || this.enemies.length === 0) {
      h.targetEnemy = null;
      h.wanderTimer -= dt;
      if (h.wanderTimer <= 0 || Math.hypot(h.wanderX - h.x, h.wanderY - h.y) < 18) {
        h.wanderTimer = 1.5 + Math.random() * 2.0;
        h.wanderX = this.width * (0.28 + Math.random() * 0.44);
        h.wanderY = this.height * (0.32 + Math.random() * 0.36);
      }
      const dx = h.wanderX - h.x, dy = h.wanderY - h.y, d = Math.hypot(dx, dy) || 1;
      if (d > 10) { steerX = (dx / d) * maxSpd * 0.52; steerY = (dy / d) * maxSpd * 0.52; }
    } else if (this.rallyFlag) {
      const dx = this.rallyFlag.x - h.x, dy = this.rallyFlag.y - h.y, d = Math.hypot(dx, dy) || 1;
      if (d > 12) { steerX = (dx / d) * maxSpd * 1.15; steerY = (dy / d) * maxSpd * 1.15; }
    } else {
      const nearest = this.findNearestEnemy(h.x, h.y);
      h.targetEnemy = nearest;
      let closeCount = 0, repX = 0, repY = 0;
      for (const e of this.enemies) {
        const dx = h.x - e.x, dy = h.y - e.y, d = Math.hypot(dx, dy) || 1;
        if (d < 105) { closeCount++; const w = (105 - d) / 105; repX += (dx / d) * w; repY += (dy / d) * w; }
      }
      for (const p of this.enemyProjectiles) {
        const dx = h.x - p.x, dy = h.y - p.y, d = Math.hypot(dx, dy) || 1;
        if (d < 115) {
          const ps = Math.hypot(p.vx, p.vy) || 1, px = -p.vy / ps, py = p.vx / ps;
          const side = (dx * px + dy * py) >= 0 ? 1 : -1;
          steerX += px * side * maxSpd * 1.35; steerY += py * side * maxSpd * 1.35;
        }
      }
      let nearestDrop = null, dropDist = 190;
      for (const drop of this.fieldDrops) {
        const d = Math.hypot(drop.x - h.x, drop.y - h.y);
        if (d < dropDist) { dropDist = d; nearestDrop = drop; }
      }
      const lowHp = h.hp / h.maxHp < 0.55;
      const shouldKite = (lowHp && closeCount > 0) || closeCount >= 2;

      if (shouldKite) {
        const rm = Math.hypot(repX, repY) || 1;
        steerX += (repX / rm) * maxSpd; steerY += (repY / rm) * maxSpd;
      } else if (nearestDrop) {
        const dx = nearestDrop.x - h.x, dy = nearestDrop.y - h.y, d = Math.hypot(dx, dy) || 1;
        steerX += (dx / d) * maxSpd; steerY += (dy / d) * maxSpd;
      } else if (nearest) {
        const dx = nearest.x - h.x, dy = nearest.y - h.y, d = Math.hypot(dx, dy) || 1;
        if (d > nearest.def.radius + 32) { steerX += (dx / d) * maxSpd; steerY += (dy / d) * maxSpd; }
        else { steerX += (-dy / d) * maxSpd * 0.55; steerY += (dx / d) * maxSpd * 0.55; }
      }

      const m = 64;
      if (h.x < b.minX + m) steerX += maxSpd * 0.95;
      if (h.x > b.maxX - m) steerX -= maxSpd * 0.95;
      if (h.y < b.minY + m) steerY += maxSpd * 0.95;
      if (h.y > b.maxY - m) steerY -= maxSpd * 0.95;

      h.atkTimer -= dt;
      if (h.atkTimer <= 0 && nearest && Math.hypot(nearest.x - h.x, nearest.y - h.y) <= nearest.def.radius + 58) {
        h.atkTimer = 0.82; h.slashAnim = 1.0; h.facing = nearest.x >= h.x ? 1 : -1;
        this.damageEnemy(nearest, h.baseAtk, false, "#fff2c6");
        this.effects.push({ type: "slash", x: h.x + h.facing * 26, y: h.y, facing: h.facing, life: 0.2, maxLife: 0.2 });
        SFX.playHit();
      }
    }

    h.vx += (steerX - h.vx) * Math.min(1, dt * 7.5);
    h.vy += (steerY - h.vy) * Math.min(1, dt * 7.5);
    const spd = Math.hypot(h.vx, h.vy);
    if (spd > maxSpd) { h.vx = (h.vx / spd) * maxSpd; h.vy = (h.vy / spd) * maxSpd; }
    h.x = Math.max(b.minX, Math.min(b.maxX, h.x + h.vx * dt));
    h.y = Math.max(b.minY, Math.min(b.maxY, h.y + h.vy * dt));
    if (Math.abs(h.vx) > 6) h.facing = h.vx >= 0 ? 1 : -1;
  }

  updateCompanionsAI(dt) {
    const b = this.getArenaBounds();
    const whistleMult = this.hero.whistleBuffTimer > 0 ? 1.32 : 1.0;
    for (const c of this.companions) {
      c.castPop = Math.max(0, c.castPop - dt * 3.5);
      c.tackleTimer = Math.max(0, c.tackleTimer - dt);
      const maxSpd = c.moveSpeed * this.agilityMult * whistleMult;
      let steerX = 0, steerY = 0;

      if (!this.inBattle || this.enemies.length === 0) {
        c.wanderTimer -= dt;
        if (c.wanderTimer <= 0 || Math.hypot(c.wanderX - c.x, c.wanderY - c.y) < 16) {
          c.wanderTimer = 1.2 + Math.random() * 2.0;
          const ang = Math.random() * Math.PI * 2, dist = 42 + Math.random() * 88;
          c.wanderX = Math.max(b.minX + 16, Math.min(b.maxX - 16, this.hero.x + Math.cos(ang) * dist));
          c.wanderY = Math.max(b.minY + 16, Math.min(b.maxY - 16, this.hero.y + Math.sin(ang) * dist));
        }
        const dx = c.wanderX - c.x, dy = c.wanderY - c.y, d = Math.hypot(dx, dy) || 1;
        if (d > 8) { steerX = (dx / d) * maxSpd * 0.62; steerY = (dy / d) * maxSpd * 0.62; }
      } else if (this.rallyFlag) {
        const dx = this.rallyFlag.x - c.x, dy = this.rallyFlag.y - c.y, d = Math.hypot(dx, dy) || 1;
        if (d > 38) { steerX = (dx / d) * maxSpd; steerY = (dy / d) * maxSpd; }
      } else {
        const nearest = this.findNearestEnemy(c.x, c.y);
        if (c.role === "support") {
          const ang = this.time * 1.45 + c.bouncePhase;
          const dx = (this.hero.x + Math.cos(ang) * 70) - c.x, dy = (this.hero.y + Math.sin(ang) * 58) - c.y;
          const d = Math.hypot(dx, dy) || 1;
          steerX += (dx / d) * Math.min(maxSpd, d * 2.5); steerY += (dy / d) * Math.min(maxSpd, d * 2.5);
        } else if (nearest) {
          const dx = nearest.x - c.x, dy = nearest.y - c.y, d = Math.hypot(dx, dy) || 1;
          const pref = c.prefDist + nearest.def.radius;
          if (d > pref + 18) { steerX += (dx / d) * maxSpd; steerY += (dy / d) * maxSpd; }
          else if (d < pref - 22) { steerX -= (dx / d) * maxSpd; steerY -= (dy / d) * maxSpd; }
          else { steerX += (-dy / d) * c.strafeDir * maxSpd * 0.72; steerY += (dx / d) * c.strafeDir * maxSpd * 0.72; }

          if (c.tackleTimer <= 0 && d <= nearest.def.radius + 26) {
            c.tackleTimer = 1.05; c.castPop = 0.85;
            this.damageEnemy(nearest, Math.max(5, Math.round((c.item.computed?.finalDamage || 10) * 0.45)), false, c.item.def.accent);
            SFX.playHit();
          }
        }
        const m = 44;
        if (c.x < b.minX + m) steerX += maxSpd * 0.8; if (c.x > b.maxX - m) steerX -= maxSpd * 0.8;
        if (c.y < b.minY + m) steerY += maxSpd * 0.8; if (c.y > b.maxY - m) steerY -= maxSpd * 0.8;
      }

      for (const other of this.companions) {
        if (other === c) continue;
        const sx = c.x - other.x, sy = c.y - other.y, sd = Math.hypot(sx, sy) || 1;
        if (sd < 38) { steerX += (sx / sd) * 90; steerY += (sy / sd) * 90; }
      }
      c.vx += (steerX - c.vx) * Math.min(1, dt * 6.5);
      c.vy += (steerY - c.vy) * Math.min(1, dt * 6.5);
      const spd = Math.hypot(c.vx, c.vy);
      if (spd > maxSpd) { c.vx = (c.vx / spd) * maxSpd; c.vy = (c.vy / spd) * maxSpd; }
      c.x = Math.max(b.minX, Math.min(b.maxX, c.x + c.vx * dt));
      c.y = Math.max(b.minY, Math.min(b.maxY, c.y + c.vy * dt));
      if (Math.abs(c.vx) > 5) c.facing = c.vx >= 0 ? 1 : -1;
    }
  }

  updateOrbitBlades(dt) {
    const mult = this.hero.overdriveTimer > 0 ? 2.0 : 1.0;
    for (const blade of this.orbitBlades) {
      blade.angle += blade.speed * mult * dt;
      blade.x = this.hero.x + Math.cos(blade.angle) * blade.radius;
      blade.y = this.hero.y + Math.sin(blade.angle) * blade.radius;
      if (!this.inBattle) continue;
      for (const [e, cd] of blade.hitCooldowns.entries()) {
        if (cd - dt <= 0) blade.hitCooldowns.delete(e); else blade.hitCooldowns.set(e, cd - dt);
      }
      for (const e of [...this.enemies]) {
        if (blade.hitCooldowns.has(e)) continue;
        if (Math.hypot(e.x - blade.x, e.y - blade.y) <= e.def.radius + blade.size) {
          blade.hitCooldowns.set(e, 0.35);
          const isCrit = Math.random() < blade.crit;
          this.damageEnemy(e, Math.round(blade.dmg * (isCrit ? 1.65 : 1)), isCrit, blade.accent);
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
        if (d < v.radius * 1.45 && d > 10) {
          const pull = (e.def.isBoss ? 35 : 115) * dt;
          e.x += (dx / d) * pull; e.y += (dy / d) * pull;
        }
      }
      if (v.life <= 0) {
        this.effects.push({ type: "ring", x: v.x, y: v.y, radius: v.radius, color: "#b68cff", life: 0.3, maxLife: 0.3 });
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - v.x, e.y - v.y) <= v.radius + e.def.radius) this.damageEnemy(e, v.dmg, false, "#e4d4ff");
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
      if (comp) { bm.sx = comp.x; bm.sy = comp.y; }
      bm.tickTimer -= dt;
      if (bm.tickTimer <= 0) {
        bm.tickTimer = 0.2;
        const ex = bm.sx + Math.cos(bm.angle) * bm.length, ey = bm.sy + Math.sin(bm.angle) * bm.length;
        for (const e of [...this.enemies]) {
          if (this.pointToSegmentDist(e.x, e.y, bm.sx, bm.sy, ex, ey) <= e.def.radius + bm.width * 0.5) {
            const isCrit = Math.random() < bm.crit;
            this.damageEnemy(e, Math.round(bm.dmg * (isCrit ? 1.6 : 1)), isCrit, bm.accent);
          }
        }
      }
      if (bm.life <= 0) this.beams.splice(i, 1);
    }
  }

  updateMinesAndDecoys(dt) {
    for (let i = this.mines.length - 1; i >= 0; i--) {
      const mn = this.mines[i];
      mn.life -= dt;
      if (this.enemies.some(e => Math.hypot(e.x - mn.x, e.y - mn.y) <= e.def.radius + 20)) {
        this.effects.push({ type: "ring", x: mn.x, y: mn.y, radius: 55, color: "#f5b841", life: 0.28, maxLife: 0.28 });
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - mn.x, e.y - mn.y) <= 55 + e.def.radius) this.damageEnemy(e, mn.dmg, false, "#ffe680");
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
      if (Math.hypot(this.hero.x - d.x, this.hero.y - d.y) <= 32) {
        if (d.kind === "gold") {
          if (this.callbacks.onFieldGold) this.callbacks.onFieldGold(2);
          this.floatingNums.push({ x: d.x, y: d.y - 12, text: "+2💰", color: "#ffe066", scale: 1.05, life: 0.8 });
          SFX.playCoin();
        } else { this.healHero(16); SFX.playPurr(); }
        this.fieldDrops.splice(i, 1);
        continue;
      }
      if (d.life <= 0) this.fieldDrops.splice(i, 1);
    }
  }

  updateEnemies(dt) {
    const decoy = this.decoys[0] || null;
    const heroDef = this.getHeroDef();
    const boboMit = heroDef.id === "hero_bobo" ? Math.min(0.45, this.companions.length * 0.08) : 0;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.hitFlash = Math.max(0, e.hitFlash - dt * 5);
      e.wobble = Math.max(0, e.wobble - dt * 6);
      if (e.slowTimer > 0) e.slowTimer -= dt;
      if (e.vulnTimer > 0) e.vulnTimer -= dt;
      const spd = e.def.speed * (e.slowTimer > 0 ? (1 - e.slowFactor) : 1);

      const targetX = (decoy && Math.hypot(decoy.x - e.x, decoy.y - e.y) < 220) ? decoy.x : this.hero.x;
      const targetY = (decoy && Math.hypot(decoy.x - e.x, decoy.y - e.y) < 220) ? decoy.y : this.hero.y;
      const dx = targetX - e.x, dy = targetY - e.y, dist = Math.hypot(dx, dy) || 1;
      const stopRange = e.def.ranged ? e.def.range : (e.def.radius + 25);

      if (dist > stopRange) {
        e.vx = (dx / dist) * spd; e.vy = (dy / dist) * spd;
        e.x += e.vx * dt; e.y += e.vy * dt;
      } else {
        e.atkTimer -= dt;
        if (e.atkTimer <= 0 && !decoy) {
          e.atkTimer = e.def.isBoss ? 1.45 : (e.def.ranged ? 1.7 : 1.15);
          if (e.def.ranged) {
            this.enemyProjectiles.push({
              x: e.x, y: e.y, vx: (dx / dist) * 210, vy: (dy / dist) * 210,
              dmg: e.def.dmg, color: e.def.isBoss ? "#ff683b" : "#b380f2", radius: e.def.isBoss ? 10 : 6
            });
          } else {
            this.damageHero(Math.max(1, Math.round(e.def.dmg * (1 - boboMit))));
          }
        }
      }
      if (Math.abs(dx) > 4) e.facing = dx >= 0 ? 1 : -1;

      if (e.def.isBoss) {
        e.bossSkillTimer -= dt;
        if (e.bossSkillTimer <= 0) {
          e.bossSkillTimer = 4.2;
          const baseAng = Math.atan2(this.hero.y - e.y, this.hero.x - e.x);
          for (let k = -1; k <= 1; k++) {
            const ang = baseAng + k * 0.24;
            this.enemyProjectiles.push({
              x: e.x, y: e.y, vx: Math.cos(ang) * 225, vy: Math.sin(ang) * 225,
              dmg: 14, color: "#ff9b3d", radius: 9
            });
          }
          SFX.playCast("fire");
        }
      }
    }
  }

  updateProjectiles(dt) {
    const b = this.getArenaBounds();
    const stats = this.board.boardStats || {};

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      // L-Shape Homing Missile mid-air curve steering!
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
          p.vx = Math.cos(nextAng) * spd;
          p.vy = Math.sin(nextAng) * spd;
        }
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
      if (Math.hypot(this.hero.x - p.x, this.hero.y - p.y) < 25 + p.radius) {
        if (stats.reflectProjectiles && Math.random() < 0.35) {
          this.projectiles.push({
            x: p.x, y: p.y, vx: -p.vx * 1.3, vy: -p.vy * 1.3,
            dmg: Math.round(p.dmg * 1.8), crit: 0.2, aoe: 0, slow: 0, pierceLeft: 1, bouncesLeft: 0, homing: false,
            color: "#8ce0ff", accent: "#ffffff", radius: p.radius, life: 1.5, hitSet: new Set()
          });
          this.floatingNums.push({ x: this.hero.x, y: this.hero.y - 34, text: "🛡 盾反!", color: "#8ce0ff", scale: 1.0, life: 0.7 });
          SFX.playClang();
        } else this.damageHero(p.dmg);
        this.enemyProjectiles.splice(i, 1); continue;
      }
      if (p.x < -40 || p.x > this.width + 40 || p.y < -40 || p.y > this.height + 40) this.enemyProjectiles.splice(i, 1);
    }
  }

  onProjectileHit(p, enemy) {
    const isCrit = Math.random() < p.crit;
    const dmg = Math.round(p.dmg * (isCrit ? 1.65 : 1));
    this.damageEnemy(enemy, dmg, isCrit, p.accent);
    SFX.playHit();
    if (p.slow > 0) { enemy.slowTimer = 2.4; enemy.slowFactor = Math.min(0.65, p.slow); }
    if (p.aoe > 0) {
      this.effects.push({ type: "ring", x: enemy.x, y: enemy.y, radius: p.aoe, color: p.color, life: 0.25, maxLife: 0.25 });
      for (const other of [...this.enemies]) {
        if (other === enemy) continue;
        if (Math.hypot(other.x - enemy.x, other.y - enemy.y) <= p.aoe + other.def.radius) {
          this.damageEnemy(other, Math.round(dmg * 0.65), false, p.accent);
        }
      }
    }
  }

  updateEffectsAndNumbers(dt) {
    for (let i = this.effects.length - 1; i >= 0; i--) { this.effects[i].life -= dt; if (this.effects[i].life <= 0) this.effects.splice(i, 1); }
    for (let i = this.floatingNums.length - 1; i >= 0; i--) {
      this.floatingNums[i].life -= dt; this.floatingNums[i].y -= 28 * dt;
      if (this.floatingNums[i].life <= 0) this.floatingNums.splice(i, 1);
    }
  }

  damageEnemy(enemy, rawDmg, isCrit, color) {
    const dmg = Math.round(rawDmg * (enemy.vulnTimer > 0 ? 1.25 : 1));
    enemy.hp -= dmg; enemy.hitFlash = 1.0; enemy.wobble = 1.0;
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
        if (enemy.def.elite || Math.random() < 0.18) {
          this.fieldDrops.push({ x: enemy.x, y: enemy.y, kind: Math.random() < 0.62 ? "gold" : "berry", life: 10.0 });
        }
      }
    }
  }

  damageHero(dmg) {
    this.hero.hitFlash = 1.0;
    let rem = dmg;
    if (this.hero.shield > 0) { const abs = Math.min(this.hero.shield, rem); this.hero.shield -= abs; rem -= abs; }
    if (rem > 0) {
      this.hero.hp = Math.max(0, this.hero.hp - rem);
      this.floatingNums.push({ x: this.hero.x, y: this.hero.y - 34, text: `-${rem}`, color: "#ff7966", scale: 1.15, life: 0.75 });
    }
    SFX.playHit();
  }

  healHero(amount) {
    if (this.hero.hp <= 0) return;
    this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp + amount);
    this.floatingNums.push({ x: this.hero.x, y: this.hero.y - 32, text: `+${amount}`, color: "#9ff078", scale: 1.05, life: 0.75 });
  }

  findNearestEnemy(x, y) {
    let best = null, bestD = Infinity;
    for (const e of this.enemies) { const d = Math.hypot(e.x - x, e.y - y); if (d < bestD) { bestD = d; best = e; } }
    return best;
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

    // 1. 360° Sunlit Meadow Crossroads
    const grassGrad = ctx.createRadialGradient(w * 0.5, h * 0.5, 30, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
    grassGrad.addColorStop(0, "#aed872"); grassGrad.addColorStop(0.7, "#8cc257"); grassGrad.addColorStop(1, "#6ea342");
    ctx.fillStyle = grassGrad; ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = "#e8c88a";
    ctx.beginPath(); ctx.ellipse(w * 0.5, h * 0.52, w * 0.24, h * 0.22, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(0, h * 0.52 - 34, w, 68);
    ctx.fillRect(w * 0.5 - 38, 0, 76, h);

    this.drawBush(ctx, 24, 26, 26, "#5b9646"); this.drawBush(ctx, w - 26, 28, 28, "#568f44");
    this.drawBush(ctx, 28, h - 26, 28, "#5b9646"); this.drawBush(ctx, w - 26, h - 24, 26, "#568f44");
    for (const f of this.flowers) { ctx.fillStyle = f.color; ctx.beginPath(); ctx.arc(f.x * w, f.y * h, f.size, 0, Math.PI * 2); ctx.fill(); }

    // 2. Ground Zones, Vortices, Mines, Decoys, Field Drops, Rally Flag
    for (const z of this.groundZones) {
      ctx.save(); ctx.globalAlpha = Math.min(0.72, z.life);
      ctx.fillStyle = "#8bc936"; ctx.beginPath(); ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#dff77e"; ctx.lineWidth = 2.5; ctx.stroke(); ctx.restore();
    }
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
    for (const d of this.fieldDrops) { ctx.font = "18px sans-serif"; ctx.textAlign = "center"; ctx.fillText(d.kind === "gold" ? "💰" : "🍓", d.x, d.y + Math.sin(this.time * 6 + d.x) * 3); }
    if (this.rallyFlag) {
      ctx.strokeStyle = "#6f4228"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(this.rallyFlag.x, this.rallyFlag.y + 8); ctx.lineTo(this.rallyFlag.x, this.rallyFlag.y - 20); ctx.stroke();
      ctx.fillStyle = "#f26b4e"; ctx.beginPath(); ctx.moveTo(this.rallyFlag.x, this.rallyFlag.y - 20); ctx.lineTo(this.rallyFlag.x + 16, this.rallyFlag.y - 14); ctx.lineTo(this.rallyFlag.x, this.rallyFlag.y - 8); ctx.fill();
    }

    // 3. 4-Way Edge Telegraphs
    if (this.inBattle) {
      for (const entry of this.spawnQueue) {
        const dtLeft = entry.time - this.waveTimer;
        if (dtLeft > 0 && dtLeft <= 0.85) {
          ctx.save(); ctx.globalAlpha = 0.55 + (0.5 + 0.5 * Math.sin(this.time * 22)) * 0.45;
          ctx.fillStyle = GAME_DATA.ENEMIES[entry.kind].isBoss ? "#ff3d2e" : "#f27a3a";
          ctx.beginPath(); ctx.arc(entry.edgeX, entry.edgeY, GAME_DATA.ENEMIES[entry.kind].isBoss ? 14 : 9, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#fff8eb"; ctx.font = "bold 12px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText("!", entry.edgeX, entry.edgeY + 0.5); ctx.restore();
        }
      }
    }

    // 4. High-Pressure Piercing Element Beams!
    for (const bm of this.beams) {
      const ex = bm.sx + Math.cos(bm.angle) * bm.length, ey = bm.sy + Math.sin(bm.angle) * bm.length;
      ctx.save(); ctx.lineCap = "round";
      ctx.strokeStyle = bm.color || "#ff7847"; ctx.globalAlpha = 0.65; ctx.lineWidth = bm.width;
      ctx.beginPath(); ctx.moveTo(bm.sx, bm.sy); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.strokeStyle = bm.accent || "#ffffff"; ctx.globalAlpha = 0.95; ctx.lineWidth = bm.width * 0.42; ctx.stroke();
      ctx.restore();
    }

    // 5. Y-sorted Entities
    const drawList = [
      { y: this.hero.y, fn: () => this.drawHero(ctx) },
      ...this.companions.map(c => ({ y: c.y, fn: () => this.drawBattleSlime(ctx, c) })),
      ...this.enemies.map(e => ({ y: e.y, fn: () => this.drawEnemy(ctx, e) }))
    ];
    drawList.sort((a, b) => a.y - b.y);
    for (const entry of drawList) entry.fn();

    // 6. Orbiting Jelly Blades
    for (const blade of this.orbitBlades) {
      ctx.save(); ctx.translate(blade.x, blade.y);
      ctx.fillStyle = blade.color; ctx.beginPath(); ctx.arc(0, 0, blade.size, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = blade.accent; ctx.lineWidth = 2.5; ctx.stroke(); ctx.restore();
    }

    // 7. Boss Ribbon
    const boss = this.enemies.find(e => e.def.isBoss);
    if (boss) {
      const bw = Math.min(320, w * 0.62), bx = (w - bw) / 2, by = 48;
      ctx.fillStyle = "rgba(68, 42, 26, 0.86)"; this.roundRect(ctx, bx - 4, by - 4, bw + 8, 22, 11); ctx.fill();
      ctx.fillStyle = "#e3533b"; this.roundRect(ctx, bx, by, Math.max(0, bw * (boss.hp / boss.maxHp)), 14, 7); ctx.fill();
      ctx.fillStyle = "#fff8e8"; ctx.font = "bold 11px sans-serif"; ctx.textAlign = "center";
      ctx.fillText(`熔岩魔龍「赤鱗」 ${Math.max(0, Math.ceil(boss.hp))} / ${boss.maxHp}`, w / 2, by + 11);
    }

    // 8. Projectiles & VFX
    for (const p of this.projectiles) {
      ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = p.accent || "#ffffff"; ctx.beginPath(); ctx.arc(p.x - 2, p.y - 2, p.radius * 0.45, 0, Math.PI * 2); ctx.fill();
    }
    for (const p of this.enemyProjectiles) {
      ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#fff4d4"; ctx.lineWidth = 2; ctx.stroke();
    }
    for (const ef of this.effects) {
      const a = Math.max(0, ef.life / ef.maxLife);
      ctx.save(); ctx.globalAlpha = a;
      if (ef.type === "ring") { ctx.strokeStyle = ef.color; ctx.lineWidth = 4 * a; ctx.beginPath(); ctx.arc(ef.x, ef.y, ef.radius * (1.2 - a * 0.4), 0, Math.PI * 2); ctx.stroke(); }
      else if (ef.type === "lightning") { ctx.strokeStyle = "#fff078"; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(ef.x1, ef.y1); ctx.lineTo((ef.x1 + ef.x2) / 2, (ef.y1 + ef.y2) / 2 - 12); ctx.lineTo(ef.x2, ef.y2); ctx.stroke(); }
      else if (ef.type === "bridge") { ctx.globalAlpha = a * 0.32; ctx.strokeStyle = ef.color; ctx.lineWidth = 2; ctx.setLineDash([8, 6]); ctx.beginPath(); ctx.moveTo(ef.x1, ef.y1); ctx.lineTo(ef.x2, ef.y2); ctx.stroke(); }
      else if (ef.type === "puff") { ctx.fillStyle = ef.color; ctx.beginPath(); ctx.arc(ef.x, ef.y, ef.radius * (1.4 - a * 0.6), 0, Math.PI * 2); ctx.fill(); }
      else if (ef.type === "slash") { ctx.strokeStyle = "#fff8dc"; ctx.lineWidth = 5; ctx.beginPath(); if (ef.facing < 0) ctx.arc(ef.x, ef.y, 26, Math.PI - 0.9, Math.PI + 0.9); else ctx.arc(ef.x, ef.y, 26, -0.9, 0.9); ctx.stroke(); }
      ctx.restore();
    }
    for (const fn of this.floatingNums) {
      ctx.save(); ctx.globalAlpha = Math.min(1, fn.life * 2); ctx.font = `800 ${Math.round(14 * fn.scale)}px sans-serif`; ctx.textAlign = "center";
      ctx.strokeStyle = "#443123"; ctx.lineWidth = 3; ctx.strokeText(fn.text, fn.x, fn.y);
      ctx.fillStyle = fn.color; ctx.fillText(fn.text, fn.x, fn.y); ctx.restore();
    }

    if (this.debugOverlay) {
      ctx.fillStyle = "rgba(25, 18, 12, 0.78)"; this.roundRect(ctx, w - 186, 12, 174, 44, 8); ctx.fill();
      ctx.fillStyle = "#9ef590"; ctx.font = "11px monospace"; ctx.textAlign = "left";
      ctx.fillText(`FPS: ${Math.round(this.fps)} | SPD: ${this.speedMult}x`, w - 176, 29);
      ctx.fillText(`AWK: ${Math.round(this.hero.awakening)}% | E: ${this.enemies.length}`, w - 176, 46);
    }
    ctx.restore();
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

    ctx.save(); ctx.translate(h.x, h.y - bob);
    if (h.awakening > 15 || h.overdriveTimer > 0) {
      const ratio = h.overdriveTimer > 0 ? 1 : h.awakening / 100;
      ctx.strokeStyle = `rgba(255, 224, 92, ${0.25 + ratio * 0.7})`; ctx.lineWidth = h.overdriveTimer > 0 ? 5 : 2.5;
      ctx.beginPath(); ctx.arc(0, -2, 28 + ratio * 10, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = "rgba(68, 49, 35, 0.22)"; ctx.beginPath(); ctx.ellipse(0, 22 + bob * 0.6, 20, 7, 0, 0, Math.PI * 2); ctx.fill();
    if (h.shield > 0) {
      ctx.fillStyle = "rgba(130, 210, 250, 0.24)"; ctx.strokeStyle = "rgba(130, 210, 250, 0.78)"; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, -2, 34, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.scale(h.facing, 1);
    ctx.fillStyle = h.hitFlash > 0 ? "#ff9885" : (heroDef.tunic || "#4da2e8"); this.roundRect(ctx, -14, -2, 28, 22, 9); ctx.fill();
    ctx.fillStyle = "#5c3b23"; ctx.fillRect(-14, 10, 28, 4);
    ctx.fillStyle = h.hitFlash > 0 ? "#ffb7a8" : "#f7be94"; ctx.beginPath(); ctx.arc(0, -14, 15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = heroDef.color || "#56a06e"; ctx.beginPath(); ctx.arc(0, -19, 15, Math.PI, 0); ctx.lineTo(15, -17); ctx.lineTo(-15, -17); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(-4.5, -13, 4.6, 0, Math.PI * 2); ctx.arc(6.5, -13, 4.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#3a271b"; ctx.beginPath(); ctx.arc(-3.5, -13, 2.5, 0, Math.PI * 2); ctx.arc(7.5, -13, 2.5, 0, Math.PI * 2); ctx.fill();

    // Sword glows with swallowed slime's element color!
    const enchantColors = { fire: "#ff6b3d", frost: "#66d4ff", volt: "#ffe14d", leaf: "#98e65c", arcane: "#c28cff" };
    ctx.save(); ctx.translate(16, 4); ctx.rotate(-0.4 + h.slashAnim * 1.4);
    ctx.fillStyle = enchantColors[stats.heroEnchantElement] || "#c98549";
    this.roundRect(ctx, -3, -20, 6, 20, 2); ctx.fill();
    ctx.fillStyle = "#7a4a24"; ctx.fillRect(-6, -2, 12, 4); ctx.restore();
    ctx.restore();
  }

  drawBattleSlime(ctx, c) {
    const moving = Math.hypot(c.vx, c.vy) > 10;
    const bounce = Math.abs(Math.sin(this.time * (moving ? 9.5 : 4.8) + c.bouncePhase));
    const pop = (1 + c.castPop * 0.35) * (this.hero.whistleBuffTimer > 0 ? 1.24 : 1.0);
    const sz = 0.8 + c.item.volume * 0.1;

    ctx.save(); ctx.translate(c.x, c.y - bounce * (moving ? 10 : 6));
    ctx.fillStyle = "rgba(68, 49, 35, 0.18)"; ctx.beginPath(); ctx.ellipse(0, 12 + bounce * 6, 14 * sz, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.scale(c.facing * (1 + bounce * 0.1) * pop * sz, (1 - bounce * 0.1) * (2 - pop * 0.85) * sz);

    ctx.fillStyle = c.item.def.color;
    ctx.beginPath(); ctx.moveTo(0, -16); ctx.bezierCurveTo(16, -6, 17, 13, 0, 13); ctx.bezierCurveTo(-17, 13, -16, -6, 0, -16); ctx.fill();
    ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(-3.5, 0, 3.6, 0, Math.PI * 2); ctx.arc(5.5, 0, 3.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#3a271b"; ctx.beginPath(); ctx.arc(-2.5, 0, 1.8, 0, Math.PI * 2); ctx.arc(6.5, 0, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  drawEnemy(ctx, e) {
    const hop = Math.abs(Math.sin(this.time * 5.5 + e.phase)) * (e.def.isBoss ? 5 : 4);
    const wob = Math.sin(this.time * 38) * e.wobble * 4;
    const r = e.def.radius;
    ctx.save(); ctx.translate(e.x + wob, e.y - hop);
    ctx.fillStyle = "rgba(68, 49, 35, 0.2)"; ctx.beginPath(); ctx.ellipse(0, r + hop * 0.5, r * 0.85, r * 0.3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.scale(e.facing || 1, 1);
    ctx.fillStyle = e.hitFlash > 0 ? "#ffffff" : (e.slowTimer > 0 ? "#85d0f2" : e.vulnTimer > 0 ? "#b8db5c" : e.def.color);
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    if (e.def.isBoss) {
      ctx.fillStyle = "#5c4a42";
      ctx.beginPath(); ctx.moveTo(-14, -r + 6); ctx.lineTo(-22, -r - 14); ctx.lineTo(-4, -r + 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(14, -r + 6); ctx.lineTo(22, -r - 14); ctx.lineTo(4, -r + 2); ctx.fill();
      const flap = Math.sin(this.time * 7) * 10;
      ctx.fillStyle = "#e67b57"; ctx.beginPath(); ctx.moveTo(-16, -6); ctx.lineTo(-54, -26 + flap); ctx.lineTo(-44, 10 + flap * 0.5); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(-r * 0.14, -r * 0.12, r * 0.26, 0, Math.PI * 2); ctx.arc(r * 0.32, -r * 0.12, r * 0.26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#3a271b"; ctx.beginPath(); ctx.arc(-r * 0.1, -r * 0.12, r * 0.12, 0, Math.PI * 2); ctx.arc(r * 0.36, -r * 0.12, r * 0.12, 0, Math.PI * 2); ctx.fill();
    if (1 - e.hp / e.maxHp > 0.45) { ctx.fillStyle = "#8ce0ff"; ctx.beginPath(); ctx.arc(-r * 0.55, -r * 0.4 + ((this.time * 14) % 6), 3.2, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }

  roundRect(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath(); ctx.moveTo(x + rad, y); ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad); ctx.arcTo(x, y + h, x, y, rad); ctx.arcTo(x, y, x + w, y, rad); ctx.closePath();
  }
}

window.BattleEngine = BattleEngine;
