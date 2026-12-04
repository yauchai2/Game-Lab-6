#!/usr/bin/env node
/**
 * Game-Lab-6 Autonomous AI Long-Run Playtest, Telemetry & Bug Detection Harness
 * -----------------------------------------------------------------------------
 * Runs real game engines (data.js, physics.js, board.js, battle.js, gravity_bag.js,
 * debug_ai.js) in an instrumented headless Node VM at >400x real-time speed.
 *
 * Usage:
 *   node tools/ai_playtest_harness.js --runs=120
 *   node tools/ai_playtest_harness.js --minutes=30
 *   node tools/ai_playtest_harness.js --continuous
 *   node tools/ai_playtest_harness.js --runs=80 --modes=standard,defense --difficulties=normal,hard,nightmare --meta=0,2
 *
 * Outputs (in playtest_logs/):
 *   - telemetry.jsonl  : Per-run structured JSON records (appended)
 *   - bugs.jsonl       : Every crash, NaN, stall, entity leak, or invariant violation
 *   - latest_report.md : Human & Agent-readable diagnostic report with optimization flags
 */

const fs = require("fs");
const vm = require("vm");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");

function parseArgs(argv) {
  const args = {
    runs: 120,
    minutes: 0,
    continuous: false,
    modes: ["standard", "defense", "time_attack", "endless"],
    difficulties: ["normal", "hard", "nightmare"],
    metaLevels: [0, 2],
    outDir: path.join(ROOT, "playtest_logs"),
    fresh: false,
    reportEvery: 20
  };
  for (const raw of argv.slice(2)) {
    if (raw === "--continuous") args.continuous = true;
    else if (raw === "--fresh") args.fresh = true;
    else if (raw.startsWith("--runs=")) args.runs = Math.max(1, parseInt(raw.split("=")[1], 10) || 120);
    else if (raw.startsWith("--minutes=")) args.minutes = Math.max(0, parseFloat(raw.split("=")[1]) || 0);
    else if (raw.startsWith("--modes=")) args.modes = raw.split("=")[1].split(",").filter(Boolean);
    else if (raw.startsWith("--difficulties=")) args.difficulties = raw.split("=")[1].split(",").filter(Boolean);
    else if (raw.startsWith("--meta=")) args.metaLevels = raw.split("=")[1].split(",").map(v => parseInt(v, 10)).filter(v => !Number.isNaN(v));
    else if (raw.startsWith("--out=")) args.outDir = path.resolve(ROOT, raw.split("=")[1]);
    else if (raw.startsWith("--report-every=")) args.reportEvery = Math.max(5, parseInt(raw.split("=")[1], 10) || 20);
  }
  if (args.minutes > 0 || args.continuous) {
    args.runs = Infinity;
  }
  return args;
}

function makeCtxStub() {
  return new Proxy({}, {
    get(target, prop) {
      if (prop === "createLinearGradient" || prop === "createRadialGradient") {
        return () => ({ addColorStop() {} });
      }
      if (prop === "measureText") return () => ({ width: 20 });
      return () => {};
    },
    set() { return true; }
  });
}

function makeCanvasStub(w = 640, h = 420) {
  return {
    width: w,
    height: h,
    clientWidth: w,
    clientHeight: h,
    parentElement: { getBoundingClientRect: () => ({ width: w, height: h }) },
    getBoundingClientRect: () => ({ left: 0, top: 0, width: w, height: h }),
    getContext: () => makeCtxStub(),
    addEventListener() {},
    style: {}
  };
}

function loadGameSandbox() {
  const sandbox = {
    console,
    Math,
    Date,
    Set,
    Map,
    Array,
    Object,
    Number,
    String,
    Boolean,
    JSON,
    Error,
    isFinite,
    isNaN,
    performance: { now: () => Date.now() },
    devicePixelRatio: 1,
    innerWidth: 1280,
    innerHeight: 800,
    addEventListener() {},
    removeEventListener() {},
    setTimeout: () => 0,
    clearTimeout() {},
    window: null,
    document: {
      getElementById: () => null,
      createElement: () => ({
        style: {},
        classList: { add() {}, remove() {}, toggle() {} },
        prepend() {},
        appendChild() {},
        children: []
      })
    },
    SFX: new Proxy({}, { get: () => () => {} })
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);

  const files = [
    "js/data.js",
    "js/physics.js",
    "js/board.js",
    "js/battle.js",
    "js/gravity_bag.js",
    "js/debug_ai.js"
  ];
  for (const file of files) {
    const code = fs.readFileSync(path.join(ROOT, file), "utf8");
    vm.runInContext(code, sandbox, { filename: file });
  }
  return sandbox;
}

function runSingleSimulation(sandbox, cfg, runIndex) {
  const { GAME_DATA, BoardEngine, BattleEngine, GravityBagEngine, AutoTestBot } = sandbox;
  const mode = GAME_DATA.MODES.find(m => m.id === cfg.modeId) || GAME_DATA.MODES[0];
  const diff = GAME_DATA.DIFFICULTIES.find(d => d.id === cfg.diffId) || GAME_DATA.DIFFICULTIES[1];
  const hero = GAME_DATA.HEROES.find(h => h.id === cfg.heroId) || GAME_DATA.HEROES[0];
  const core = GAME_DATA.CORES.find(c => c.id === cfg.coreId) || GAME_DATA.CORES[0];
  const metaTier = cfg.metaLv || 0;

  const meta = {
    heroHp: metaTier * 20,
    slimeHpPct: metaTier * 0.10,
    synergyPower: metaTier * 0.08,
    startGold: metaTier * 2,
    freeRerolls: metaTier >= 1 ? 1 : 0,
    extraSlots: metaTier,
    maxUnlockedSlots: Math.min(42, 12 + metaTier * 6),
    maxBagsPerRun: 1 + metaTier,
    maxActiveSlimes: Math.min(6, 2 + metaTier),
    startShield: metaTier * 10,
    agilityMult: 1 + metaTier * 0.06,
    shopLuck: metaTier * 0.06,
    synthMastery: metaTier * 0.12
  };

  let gold = 3 + meta.startGold;
  let freeBagPicksLeft = 1;
  let freeRerolls = meta.freeRerolls + (core.extraFreeReroll || 0);
  let rerollCountThisWave = 0;
  let bagsBoughtThisRun = 0;
  let bagOfferThisWave = null;
  let pityCounter = 0;
  let waveIndex = 0;
  let runOver = false;
  let victory = false;
  let defeatReason = null;

  const waveDurations = [];
  const bugs = [];
  const bugDedupe = new Set();
  const bleedReactionsSeen = new Set();
  let recipesSynthesized = 0;
  let peakProjectiles = 0;
  let peakParticles = 0;
  let peakEnemies = 0;
  let peakImpulseQueue = 0;
  let waveStartSimSec = 0;
  let simSec = 0;
  const activeEnemySpawns = new Map();
  const ttkSamples = { small: [], medium: [], large: [], boss_king: [], boss_dragon: [] };
  let lastWaveTimer = 0;

  function logBug(type, severity, message, extra = {}) {
    const key = `${type}|${waveIndex}|${message.slice(0, 60)}`;
    if (bugDedupe.has(key)) return;
    bugDedupe.add(key);
    bugs.push({
      ts: new Date().toISOString(),
      runIndex,
      type,
      severity,
      modeId: mode.id,
      diffId: diff.id,
      heroId: hero.id,
      coreId: core.id,
      metaLv: metaTier,
      wave: waveIndex + 1,
      message,
      ...extra
    });
  }

  let battle = null;
  let board = null;
  let gravityBag = null;

  try {
    board = new BoardEngine(makeCanvasStub(440, 380), {
      getCore: () => core,
      getHero: () => hero,
      getMetaBonuses: () => meta,
      getEquipmentBonuses: () => ({}),
      getCardLevel: () => 1,
      isLocked: () => Boolean(battle && battle.inBattle)
    });

    gravityBag = new GravityBagEngine(makeCanvasStub(420, 130), {
      getFreePicksLeft: () => freeBagPicksLeft,
      rollShapeCells: (def) => board.getRandomShapeVariant(def)
    });

    function rollDrops(count, isFree, guaranteeRare) {
      const pool = Object.values(GAME_DATA.ITEMS).filter(it => !it.unbuyable);
      const rarePool = pool.filter(it => it.rarity === "rare" || it.rarity === "epic" || it.isMorphGem || it.category === "tool");
      const rareChance = Math.min(0.45, 0.10 + meta.shopLuck + (board.boardStats?.cloverLuck || 0) + waveIndex * 0.025);
      let pityApplied = false;
      for (let i = 0; i < count; i++) {
        let chosen;
        if (guaranteeRare && !pityApplied && rarePool.length > 0) {
          chosen = rarePool[Math.floor(Math.random() * rarePool.length)];
          pityApplied = true;
        } else {
          const wantRare = Math.random() < rareChance;
          const weighted = pool.map(it => {
            let w = it.rarity === "epic" ? 0.22 : it.rarity === "rare" ? 0.58 : it.rarity === "uncommon" ? 1.0 : 1.55;
            if (it.heroGear) w *= 0.42;
            if (wantRare && (it.rarity === "rare" || it.rarity === "epic")) w *= (it.rarity === "epic" ? 2.4 : 2.2);
            if (!wantRare && it.rarity === "common") w *= 1.5;
            if (core.bias?.element && it.element === core.bias.element) w *= core.bias.weightBonus;
            if (core.bias?.category && it.category === core.bias.category) w *= core.bias.weightBonus;
            return { it, w };
          });
          const totalW = weighted.reduce((s, x) => s + x.w, 0);
          let r = Math.random() * totalW;
          chosen = weighted[0].it;
          for (const e of weighted) {
            r -= e.w;
            if (r <= 0) { chosen = e.it; break; }
          }
        }
        gravityBag.spawnBody(chosen, isFree);
      }
    }

    battle = new BattleEngine(makeCanvasStub(640, 420), board, {
      getCore: () => core,
      getHero: () => hero,
      onFieldGold: (amt) => { gold += amt; },
      onFieldSlimeDrop: (def, shapeCells) => {
        gravityBag.spawnBody(def, true, null, null, false, shapeCells);
      },
      onWaveCleared: (eventMod) => {
        waveDurations.push(Number((battle.waveTimer || 0).toFixed(2)));
        const wd = GAME_DATA.WAVES[waveIndex];
        gold += wd.reward + (eventMod?.bonusGold || 0);
        if (waveIndex + 1 >= mode.maxWaves || waveIndex >= GAME_DATA.WAVES.length - 1) {
          victory = true;
          runOver = true;
          return;
        }
        waveIndex++;
        if ([2, 4, 6].includes(wd.wave) && board.growBoardBy) board.growBoardBy(1, true);
        const nextWaveNum = waveIndex + 1;
        bagOfferThisWave = [3, 5, 7, 9, 11].includes(nextWaveNum)
          ? GAME_DATA.CONTAINERS[Math.floor(Math.random() * GAME_DATA.CONTAINERS.length)]
          : null;
        freeBagPicksLeft = 0;
        freeRerolls = 0;
        rerollCountThisWave = 0;
        waveStartSimSec = simSec;
        rollDrops(2, false, false);
      },
      onDefeat: (reason) => {
        victory = false;
        defeatReason = reason || "hero";
        runOver = true;
      }
    });
    battle.speedMult = 4;

    board.initGrid(meta.extraSlots);
    if (core.starterItem) board.tryAutoPlace(core.starterItem);
    board.evaluateBoard();
    battle.resetHeroForRun(100 + meta.heroHp, meta.agilityMult, mode.id, diff);
    battle.syncCompanionsFromBoard();
    if (hero.starterItem && GAME_DATA.ITEMS[hero.starterItem]) {
      gravityBag.spawnBody(GAME_DATA.ITEMS[hero.starterItem], true);
    }
    rollDrops(2, true, false);

    const bot = new AutoTestBot({
      board,
      battle,
      getActiveCore: () => core,
      getActiveMode: () => mode,
      getRerollCost: () => (freeRerolls > 0 ? 0 : 4 + rerollCountThisWave * 2),
      getGold: () => gold,
      spendGold: (amt) => { gold = Math.max(0, gold - amt); },
      getFreeRerolls: () => freeRerolls,
      getWaveIndex: () => waveIndex,
      getShopSlots: () => gravityBag.bodies.map(b => ({
        def: { ...b.def, price: gravityBag.getEffectivePrice(b) },
        sold: false,
        bagUid: b.uid,
        shapeCells: b.shapeCells,
        isShiny: Boolean(b.isShiny)
      })),
      getSpeedMult: () => 4,
      isModalOpen: () => false,
      triggerSynthesis: () => {
        const avail = board.availableRecipes || [];
        if (avail.length === 0 || gold < 4) return false;
        gold -= 4;
        const ok = board.synthesizePair(avail[0]);
        if (ok) recipesSynthesized++;
        battle.syncCompanionsFromBoard();
        return ok;
      },
      feedShopItemToSlime: (slotIdx, slimeUid) => {
        const body = gravityBag.bodies[slotIdx];
        const slime = board.items.find(i => i.uid === slimeUid);
        const effPrice = body ? gravityBag.getEffectivePrice(body) : 999;
        if (!body || !slime || gold < effPrice || !board.canSwallow(slime, body.def)) return false;
        gold -= effPrice;
        if (!body.stashed && body.free && freeBagPicksLeft > 0) freeBagPicksLeft--;
        gravityBag.removeBody(body.uid);
        slime.swallowed.push(body.def.id);
        board.evaluateBoard();
        battle.syncCompanionsFromBoard();
        return true;
      },
      buyShopItemWithCells: (slotIdx, gx, gy, relCells) => {
        const body = gravityBag.bodies[slotIdx];
        const effPrice = body ? gravityBag.getEffectivePrice(body) : 999;
        if (!body || gold < effPrice || !board.canPlaceCells(gx, gy, relCells)) return false;
        if (board.canAddActiveSlime && !board.canAddActiveSlime(body.def)) return false;
        gold -= effPrice;
        if (!body.stashed && body.free && freeBagPicksLeft > 0) freeBagPicksLeft--;
        gravityBag.removeBody(body.uid);
        const inst = board.createItemInstance(body.def.id, gx, gy, relCells, { isShiny: Boolean(body.isShiny) });
        board.items.push(inst);
        board.evaluateBoard();
        battle.syncCompanionsFromBoard();
        return true;
      },
      mergeShopItemOntoBoard: (slotIdx, targetUid, mergeInfo) => {
        const body = gravityBag.bodies[slotIdx];
        const target = board.items.find(i => i.uid === targetUid);
        const effPrice = body ? gravityBag.getEffectivePrice(body) : 999;
        if (!body || !target || gold < effPrice) return false;
        gold -= effPrice;
        gravityBag.removeBody(body.uid);
        const src = board.createItemInstance(body.def.id, 0, 0, body.shapeCells || body.def.cells, { isShiny: Boolean(body.isShiny), tier: body.tier || 1 });
        board.mergeItems(src, target, mergeInfo);
        battle.syncCompanionsFromBoard();
        return true;
      },
      canBuyBag: () => Boolean(bagOfferThisWave) && bagsBoughtThisRun < meta.maxBagsPerRun && board.getUnlockedCount() < board.getMaxUnlockedSlots(),
      getAvailableBags: () => bagOfferThisWave ? [bagOfferThisWave] : [],
      onBagBought: () => { bagsBoughtThisRun++; bagOfferThisWave = null; },
      triggerReroll: () => {
        const cost = freeRerolls > 0 ? 0 : (4 + rerollCountThisWave * 2);
        if (cost === 0) freeRerolls--;
        else if (gold >= cost) { gold -= cost; rerollCountThisWave++; }
        else return;
        pityCounter++;
        const hitPity = pityCounter >= 3;
        if (hitPity) pityCounter = 0;
        rollDrops(2, false, hitPity);
      },
      startCurrentWave: () => {
        if (!battle.inBattle) {
          waveStartSimSec = simSec;
          activeEnemySpawns.clear();
          lastWaveTimer = 0;
          const wd = GAME_DATA.WAVES[waveIndex];
          const evMod = wd.trialEvent ? GAME_DATA.TRIAL_EVENTS[0].safe : null;
          battle.startWave(wd, 100 + meta.heroHp, meta.startShield, meta.agilityMult, evMod);
        }
      },
      refreshUI: () => {}
    });
    bot.enabled = true;
    bot.autoLoop = false;

    const dt = 1 / 30;
    let steps = 0;
    const maxSteps = 52000;

    while (!runOver && steps < maxSteps) {
      steps++;
      simSec += dt;
      bot.update(dt);
      board.update(dt);
      gravityBag.update(dt);
      battle.update(dt);

      // v8.9 Real 1x Battle-Time TTK & Simultaneous Enemy Density Telemetry
      if (battle.inBattle) {
        const bt = battle.waveTimer || 0;
        lastWaveTimer = bt;
        if (battle.enemies.length > peakEnemies) peakEnemies = battle.enemies.length;
        const aliveSet = new Set(battle.enemies);
        for (const e of battle.enemies) {
          if (!activeEnemySpawns.has(e)) {
            const tier = e.kind === "boss_king_slime"
              ? "boss_king"
              : e.def?.isBoss
                ? "boss_dragon"
                : (e.def?.sizeTier || "small");
            activeEnemySpawns.set(e, { bornAt: bt, tier });
          }
        }
        for (const [e, info] of activeEnemySpawns.entries()) {
          if (!aliveSet.has(e)) {
            if (e.hp <= 0 && ttkSamples[info.tier]) {
              ttkSamples[info.tier].push(Math.max(0.05, Number((bt - info.bornAt).toFixed(2))));
            }
            activeEnemySpawns.delete(e);
          }
        }
      } else if (activeEnemySpawns.size > 0) {
        // Wave just ended (cleared or stopped) -> record final killed enemies cleanly
        for (const [e, info] of activeEnemySpawns.entries()) {
          if (e.hp <= 0 && ttkSamples[info.tier]) {
            ttkSamples[info.tier].push(Math.max(0.05, Number((Math.max(lastWaveTimer, info.bornAt) - info.bornAt).toFixed(2))));
          }
        }
        activeEnemySpawns.clear();
      }

      // Periodic deep invariant & perf watchdog (every 15 ticks = 0.5s)
      if (steps % 15 === 0) {
        if (battle.projectiles.length > peakProjectiles) peakProjectiles = battle.projectiles.length;
        const effCount = (battle.effects ? battle.effects.length : 0) + (board.particles ? board.particles.length : 0);
        if (effCount > peakParticles) peakParticles = effCount;
        if (battle.enemies.length > peakEnemies) peakEnemies = battle.enemies.length;
        if (board.impulseQueue.length > peakImpulseQueue) peakImpulseQueue = board.impulseQueue.length;

        if (!Number.isFinite(battle.hero.hp) || !Number.isFinite(battle.hero.x) || !Number.isFinite(battle.hero.y)) {
          logBug("NAN_HERO", "critical", `Hero NaN/Inf state: hp=${battle.hero.hp}, x=${battle.hero.x}, y=${battle.hero.y}`);
        }
        if (!Number.isFinite(gold) || gold < 0) {
          logBug("INVALID_GOLD", "high", `Invalid gold value: ${gold}`);
        }
        if (battle.projectiles.length > 260) {
          logBug("ENTITY_LEAK_PROJ", "medium", `Projectile spike: ${battle.projectiles.length}`);
        }
        if (effCount > 520) {
          logBug("ENTITY_LEAK_PARTICLES", "low", `Effect/Particle spike: ${effCount}`);
        }
        if (board.impulseQueue.length > 35) {
          logBug("IMPULSE_QUEUE_LEAK", "high", `Impulse queue overflow: ${board.impulseQueue.length}`);
        }
        if (board.getActiveSlimeCount && board.getActiveSlimeCount() > board.getMaxActiveSlimes()) {
          logBug("SLIME_CAP_VIOLATION", "critical", `Active slimes ${board.getActiveSlimeCount()} exceeded cap ${board.getMaxActiveSlimes()}`);
        }
        if (board.getUnlockedCount() > board.getMaxUnlockedSlots()) {
          logBug("SLOT_CAP_VIOLATION", "critical", `Unlocked tiles ${board.getUnlockedCount()} exceeded cap ${board.getMaxUnlockedSlots()}`);
        }
        for (const e of battle.enemies) {
          if (!Number.isFinite(e.hp) || !Number.isFinite(e.x) || !Number.isFinite(e.y)) {
            logBug("NAN_ENEMY", "critical", `Enemy ${e.id} has NaN/Inf state: hp=${e.hp}, x=${e.x}, y=${e.y}`);
            break;
          }
          if (e.x < -120 || e.x > battle.width + 120 || e.y < -120 || e.y > battle.height + 120) {
            logBug("OOB_ENEMY", "high", `Enemy ${e.id} out of bounds: (${e.x.toFixed(1)}, ${e.y.toFixed(1)})`);
            break;
          }
        }
        for (const it of board.items) {
          if (!Number.isFinite(it.charge) || !Number.isFinite(it.pressure) || it.deflateTimer < 0) {
            logBug("INVALID_ITEM_STATE", "high", `Item ${it.defId} invalid state: charge=${it.charge}, pressure=${it.pressure}, deflate=${it.deflateTimer}`);
            break;
          }
          if (it.bleedKinds && it.bleedKinds.length > 0) {
            for (const bk of it.bleedKinds) bleedReactionsSeen.add(bk);
          }
        }
        if (battle.inBattle && battle.waveTimer > 220) {
          logBug("WAVE_STALL", "critical", `Wave ${waveIndex + 1} stalled > 220s (enemies left: ${battle.enemies.length}, spawnQueue: ${battle.spawnQueue?.length || 0})`);
          defeatReason = "stall";
          runOver = true;
          break;
        }
        if (!battle.inBattle && simSec - waveStartSimSec > 18) {
          logBug("PREP_STALL", "high", `AI bot stuck in prep phase > 18s on wave ${waveIndex + 1}`);
          const wd = GAME_DATA.WAVES[waveIndex];
          const evMod = wd.trialEvent ? GAME_DATA.TRIAL_EVENTS[0].safe : null;
          battle.startWave(wd, 100 + meta.heroHp, meta.startShield, meta.agilityMult, evMod);
          waveStartSimSec = simSec;
        }
      }
    }

    if (!runOver) {
      logBug("RUN_TIMEOUT", "high", `Run exceeded ${maxSteps} ticks without ending on wave ${waveIndex + 1}`);
      defeatReason = "sim_timeout";
    }
  } catch (err) {
    logBug("RUNTIME_CRASH", "critical", err && err.message ? err.message : String(err), {
      stack: err && err.stack ? String(err.stack).split("\n").slice(0, 6).join(" | ") : ""
    });
    defeatReason = "crash";
  }

  const rs = battle?.runStats || { wallSlams: 0, bleeds: 0, ailments: 0, mimicsKilled: 0, totalDmgByUid: {} };
  const slimeDmgByDefId = {};
  const boardDefIds = [];
  let shinyCount = 0;
  let fullBellyCount = 0;
  let morphGemsUsed = 0;
  if (board) {
    for (const it of board.items) {
      boardDefIds.push(it.defId);
      if (it.isShiny) shinyCount++;
      if (it.isFullBelly) fullBellyCount++;
      if (it.def.isMorphGem) morphGemsUsed++;
      for (const swId of (it.swallowed || [])) {
        if (GAME_DATA.ITEMS[swId]?.isMorphGem) morphGemsUsed++;
      }
      const dmgMap = rs.totalDmgByUid;
      const d = (dmgMap && typeof dmgMap.get === "function") ? (dmgMap.get(it.uid) || 0) : (dmgMap?.[it.uid] || 0);
      if (d > 0) slimeDmgByDefId[it.defId] = (slimeDmgByDefId[it.defId] || 0) + Math.round(d);
    }
  }

  const avgArr = (arr) => arr.length ? Number((arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(2)) : null;
  const ttkByTier = {
    small: avgArr(ttkSamples.small),
    medium: avgArr(ttkSamples.medium),
    large: avgArr(ttkSamples.large),
    boss_king: avgArr(ttkSamples.boss_king),
    boss_dragon: avgArr(ttkSamples.boss_dragon)
  };

  return {
    record: {
      ts: new Date().toISOString(),
      runIndex,
      modeId: mode.id,
      diffId: diff.id,
      heroId: hero.id,
      coreId: core.id,
      metaLv: metaTier,
      victory,
      defeatReason: victory ? null : (defeatReason || "hero"),
      wavesCleared: victory ? mode.maxWaves : waveIndex,
      maxWaves: mode.maxWaves,
      deathWave: victory ? null : (waveIndex + 1),
      kills: battle?.killsThisRun || 0,
      waveDurations,
      avgWaveSec: waveDurations.length ? Number((waveDurations.reduce((a, b) => a + b, 0) / waveDurations.length).toFixed(1)) : 0,
      ttkByTier,
      wallSlams: rs.wallSlams || 0,
      ailments: rs.ailments || 0,
      mimicsKilled: rs.mimicsKilled || 0,
      shinyCount,
      fullBellyCount,
      recipesSynthesized,
      morphGemsUsed,
      bleedReactions: [...bleedReactionsSeen],
      slimeDmgByDefId,
      boardDefIds,
      peakProjectiles,
      peakParticles,
      peakEnemies,
      peakImpulseQueue,
      bugCount: bugs.length
    },
    bugs
  };
}

function generateMarkdownReport(records, bugs, elapsedSec) {
  const total = records.length;
  const totalWins = records.filter(r => r.victory).length;

  const groupStats = (keyFn) => {
    const map = new Map();
    for (const r of records) {
      const k = keyFn(r);
      if (!map.has(k)) map.set(k, { n: 0, wins: 0, waves: 0, maxWaves: 0, waveSecs: [], kills: 0 });
      const s = map.get(k);
      s.n++;
      if (r.victory) s.wins++;
      s.waves += r.wavesCleared;
      s.maxWaves += r.maxWaves;
      if (r.avgWaveSec > 0) s.waveSecs.push(r.avgWaveSec);
      s.kills += r.kills;
    }
    return map;
  };

  const byModeDiffMeta = groupStats(r => `${r.modeId} | ${r.diffId} | MetaLv.${r.metaLv}`);
  const byHero = groupStats(r => r.heroId);
  const byCore = groupStats(r => r.coreId);

  // Death wave histogram
  const deathWaves = new Map();
  const defeatReasons = new Map();
  for (const r of records) {
    if (!r.victory) {
      deathWaves.set(r.deathWave, (deathWaves.get(r.deathWave) || 0) + 1);
      defeatReasons.set(r.defeatReason || "unknown", (defeatReasons.get(r.defeatReason || "unknown") || 0) + 1);
    }
  }

  // Slime performance aggregation
  const slimeStats = new Map();
  for (const r of records) {
    const seenInRun = new Set();
    for (const [defId, dmg] of Object.entries(r.slimeDmgByDefId || {})) {
      if (!slimeStats.has(defId)) slimeStats.set(defId, { runs: 0, wins: 0, totalDmg: 0 });
      const s = slimeStats.get(defId);
      if (!seenInRun.has(defId)) {
        seenInRun.add(defId);
        s.runs++;
        if (r.victory) s.wins++;
      }
      s.totalDmg += dmg;
    }
  }

  // Bug summary
  const bugsByType = new Map();
  for (const b of bugs) {
    const k = `[${b.severity.toUpperCase()}] ${b.type}`;
    if (!bugsByType.has(k)) bugsByType.set(k, { count: 0, sample: b });
    bugsByType.get(k).count++;
  }

  // Automated diagnostic findings
  const findings = [];
  if (bugs.length > 0) {
    findings.push(`- **[BUG] 偵測到 ${bugs.length} 筆異常／錯誤事件**，請優先檢查下方「異常與 Bug 清單」。`);
  } else {
    findings.push(`- **[STABILITY] 零崩潰、零 NaN、零卡死**（${total} 局全數正常結束）。`);
  }

  for (const [k, s] of byModeDiffMeta.entries()) {
    const wr = s.wins / s.n;
    const avgSec = s.waveSecs.length ? s.waveSecs.reduce((a, b) => a + b, 0) / s.waveSecs.length : 0;
    if (k.includes("| hard | MetaLv.0") && wr > 0.50) {
      findings.push(`- **[BALANCE] 困難難度偏易**：\`${k}\` 勝率 ${(wr * 100).toFixed(0)}%（超過 50% 硬核上限）。`);
    }
    if (k.includes("| normal | MetaLv.0") && wr < 0.25 && s.n >= 8) {
      findings.push(`- **[BALANCE] 普通難度偏難**：\`${k}\` 勝率僅 ${(wr * 100).toFixed(0)}%（新手體驗可能過於挫敗）。`);
    }
    if (avgSec > 0 && (avgSec < 32 || avgSec > 85)) {
      findings.push(`- **[PACING] 波次節奏偏離 38–78s 目標**：\`${k}\` 單波均時 ${avgSec.toFixed(1)}s。`);
    }
  }

  // Check hero disparity
  const heroRates = [...byHero.entries()].filter(([, s]) => s.n >= 5).map(([id, s]) => ({ id, wr: s.wins / s.n, n: s.n }));
  if (heroRates.length >= 2) {
    heroRates.sort((a, b) => b.wr - a.wr);
    const gap = heroRates[0].wr - heroRates[heroRates.length - 1].wr;
    if (gap >= 0.18) {
      findings.push(`- **[HERO_GAP] 主角勝率差距達 ${(gap * 100).toFixed(0)}%**：最強 \`${heroRates[0].id}\` (${(heroRates[0].wr * 100).toFixed(0)}%) vs 最弱 \`${heroRates[heroRates.length - 1].id}\` (${(heroRates[heroRates.length - 1].wr * 100).toFixed(0)}%)。`);
    }
  }

  // Check mechanics engagement & TTK telemetry
  const avgWallSlams = records.reduce((a, r) => a + r.wallSlams, 0) / Math.max(1, total);
  const avgAilments = records.reduce((a, r) => a + r.ailments, 0) / Math.max(1, total);
  const avgMimics = records.reduce((a, r) => a + r.mimicsKilled, 0) / Math.max(1, total);
  const maxProj = Math.max(0, ...records.map(r => r.peakProjectiles));
  const maxPart = Math.max(0, ...records.map(r => r.peakParticles));
  const maxEnem = Math.max(0, ...records.map(r => r.peakEnemies));
  const avgPeakEnem = records.reduce((a, r) => a + (r.peakEnemies || 0), 0) / Math.max(1, total);

  const tierKeys = [
    { key: "small", label: "小型怪（哥布林／小蝠）" },
    { key: "medium", label: "中型怪（紅菇／騎士／術士）" },
    { key: "large", label: "大型精英（重甲衛士／巨像）" },
    { key: "boss_king", label: "中繼 Boss（史萊姆大王）" },
    { key: "boss_dragon", label: "終極 Boss（熔岩／極寒魔龍）" }
  ];
  const ttkSummary = {};
  for (const t of tierKeys) {
    const vals = records.map(r => r.ttkByTier?.[t.key]).filter(v => typeof v === "number" && Number.isFinite(v));
    ttkSummary[t.key] = {
      n: vals.length,
      avg: vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null
    };
  }
  if (ttkSummary.small.avg !== null && ttkSummary.small.avg < 1.2) {
    findings.push(`- **[TTK] 小型怪擊殺過快**：平均存活僅 ${ttkSummary.small.avg.toFixed(2)}s（有秒怪風險）。`);
  }
  if (ttkSummary.boss_king.avg !== null && ttkSummary.boss_king.avg < 10) {
    findings.push(`- **[TTK] 史萊姆大王擊殺過快**：平均存活僅 ${ttkSummary.boss_king.avg.toFixed(1)}s。`);
  }

  if (maxProj > 200 || maxPart > 400) {
    findings.push(`- **[PERF] 實體尖峰偏高**：最高投射物 ${maxProj}、最高粒子 ${maxPart}，手機端可能掉幀。`);
  }

  const lines = [
    `# 🤖 Game-Lab-6 AI 長時間自動試玩診斷報告`,
    ``,
    `- **產生時間**：${new Date().toISOString()}`,
    `- **累計局數**：${total} 局（耗時 ${elapsedSec.toFixed(1)}s，均速 ${(total / Math.max(0.1, elapsedSec)).toFixed(1)} 局/秒）`,
    `- **總勝率**：${totalWins}/${total} (${((totalWins / Math.max(1, total)) * 100).toFixed(1)}%)`,
    `- **異常／Bug 總數**：${bugs.length}`,
    ``,
    `## 1. 自動診斷結論與優化建議`,
    ...findings,
    ``,
    `## 2. 模式 × 難度 × 局外成長 勝率矩陣`,
    `| 組合 (Mode \\| Diff \\| Meta) | 局數 | 勝率 | 平均過波 | 單波均時 (1x) | 平均擊殺 |`,
    `|---|---:|---:|---:|---:|---:|`,
    ...[...byModeDiffMeta.entries()].sort().map(([k, s]) => {
      const avgSec = s.waveSecs.length ? (s.waveSecs.reduce((a, b) => a + b, 0) / s.waveSecs.length).toFixed(1) + "s" : "-";
      return `| ${k} | ${s.n} | ${((s.wins / s.n) * 100).toFixed(1)}% | ${(s.waves / s.n).toFixed(1)}/${(s.maxWaves / s.n).toFixed(0)} | ${avgSec} | ${(s.kills / s.n).toFixed(0)} |`;
    }),
    ``,
    `## 3. 主角與核心平衡性`,
    `### 主角勝率`,
    `| 主角 ID | 局數 | 勝率 | 平均過波 |`,
    `|---|---:|---:|---:|`,
    ...[...byHero.entries()].sort((a, b) => (b[1].wins / b[1].n) - (a[1].wins / a[1].n)).map(([id, s]) =>
      `| \`${id}\` | ${s.n} | ${((s.wins / s.n) * 100).toFixed(1)}% | ${(s.waves / s.n).toFixed(2)} |`
    ),
    ``,
    `### 核心勝率`,
    `| 核心 ID | 局數 | 勝率 | 平均過波 |`,
    `|---|---:|---:|---:|`,
    ...[...byCore.entries()].sort((a, b) => (b[1].wins / b[1].n) - (a[1].wins / a[1].n)).map(([id, s]) =>
      `| \`${id}\` | ${s.n} | ${((s.wins / s.n) * 100).toFixed(1)}% | ${(s.waves / s.n).toFixed(2)} |`
    ),
    ``,
    `## 4. 陣亡波次分布與敗因分析`,
    `- **敗因統計**：${[...defeatReasons.entries()].map(([k, v]) => `\`${k}\`: ${v}`).join(" ｜ ") || "無"}`,
    `- **陣亡波次熱點**：${[...deathWaves.entries()].sort((a, b) => a[0] - b[0]).map(([w, c]) => `W${w}: ${c}次`).join(" ｜ ") || "無"}`,
    ``,
    `## 5. 史萊姆輸出表現排行（場均傷害）`,
    `| 史萊姆 ID | 登場局數 | 登場勝率 | 場均傷害 |`,
    `|---|---:|---:|---:|`,
    ...[...slimeStats.entries()].sort((a, b) => (b[1].totalDmg / b[1].runs) - (a[1].totalDmg / a[1].runs)).map(([id, s]) =>
      `| \`${id}\` | ${s.runs} | ${((s.wins / s.runs) * 100).toFixed(1)}% | ${Math.round(s.totalDmg / s.runs)} |`
    ),
    ``,
    `## 6. 單位存活時間（TTK）與戰場密度遙測`,
    `| 魔物分級 | 有效樣本局數 | 平均存活時間 (1x TTK) |`,
    `|---|---:|---:|`,
    ...tierKeys.map(t => {
      const s = ttkSummary[t.key];
      return `| ${t.label} | ${s.n} | ${s.avg !== null ? `${s.avg.toFixed(2)}s` : "-"} |`;
    }),
    `- 平均同場敵人峰值：**${avgPeakEnem.toFixed(1)}** 隻 ｜ 最高峰值：**${maxEnem}** 隻`,
    ``,
    `## 7. 機制觸發與效能尖峰`,
    `- 場均撞牆（Wall-Slam）：**${avgWallSlams.toFixed(1)}** 次`,
    `- 場均元素異常狀態觸發：**${avgAilments.toFixed(1)}** 次`,
    `- 場均黃金寶箱怪擊殺：**${avgMimics.toFixed(2)}** 隻`,
    `- 實體尖峰：投射物 **${maxProj}** ｜ 粒子 **${maxPart}** ｜ 同場敵人 **${maxEnem}**`,
    ``,
    `## 8. 異常與 Bug 清單`,
    ...(bugsByType.size === 0
      ? [`✅ 本次測試期間未偵測到任何崩潰、NaN、卡死或數值異常。`]
      : [...bugsByType.entries()].map(([k, info]) =>
          `- **${k}** × ${info.count} — 範例：\`${info.sample.message}\`（${info.sample.modeId}/${info.sample.diffId}/W${info.sample.wave}）`
        ))
  ];
  return lines.join("\n") + "\n";
}

function main() {
  const args = parseArgs(process.argv);
  fs.mkdirSync(args.outDir, { recursive: true });

  const telemetryPath = path.join(args.outDir, "telemetry.jsonl");
  const bugsPath = path.join(args.outDir, "bugs.jsonl");
  const reportPath = path.join(args.outDir, "latest_report.md");

  if (args.fresh) {
    if (fs.existsSync(telemetryPath)) fs.unlinkSync(telemetryPath);
    if (fs.existsSync(bugsPath)) fs.unlinkSync(bugsPath);
  }

  const sandbox = loadGameSandbox();
  const { GAME_DATA } = sandbox;
  const heroes = GAME_DATA.HEROES.map(h => h.id);
  const cores = GAME_DATA.CORES.map(c => c.id);

  // Build balanced test matrix combinations
  const combos = [];
  for (const modeId of args.modes) {
    for (const diffId of args.difficulties) {
      for (const metaLv of args.metaLevels) {
        combos.push({ modeId, diffId, metaLv });
      }
    }
  }

  const startMs = Date.now();
  const endMs = args.minutes > 0 ? startMs + args.minutes * 60 * 1000 : Infinity;
  const sessionRecords = [];
  const sessionBugs = [];

  console.log(`[AI Harness] Starting soak test: target=${args.continuous ? "CONTINUOUS" : args.minutes > 0 ? `${args.minutes}m` : `${args.runs} runs`} | combos=${combos.length} | out=${args.outDir}`);

  let runIdx = 0;
  const flushReport = () => {
    const elapsedSec = (Date.now() - startMs) / 1000;
    const md = generateMarkdownReport(sessionRecords, sessionBugs, elapsedSec);
    fs.writeFileSync(reportPath, md, "utf8");
  };

  process.on("SIGINT", () => {
    console.log("\n[AI Harness] Caught SIGINT — flushing final report...");
    flushReport();
    process.exit(0);
  });

  while (runIdx < args.runs && Date.now() < endMs) {
    const combo = combos[runIdx % combos.length];
    const heroId = heroes[runIdx % heroes.length];
    const coreId = cores[Math.floor(runIdx / heroes.length) % cores.length];

    const { record, bugs } = runSingleSimulation(sandbox, { ...combo, heroId, coreId }, runIdx + 1);
    sessionRecords.push(record);
    fs.appendFileSync(telemetryPath, JSON.stringify(record) + "\n", "utf8");

    if (bugs.length > 0) {
      for (const b of bugs) {
        sessionBugs.push(b);
        fs.appendFileSync(bugsPath, JSON.stringify(b) + "\n", "utf8");
      }
    }

    runIdx++;
    if (runIdx % args.reportEvery === 0) {
      flushReport();
      const wins = sessionRecords.filter(r => r.victory).length;
      console.log(`[AI Harness] Progress: ${runIdx} runs | Winrate: ${((wins / runIdx) * 100).toFixed(1)}% | Bugs: ${sessionBugs.length}`);
    }
  }

  flushReport();
  const elapsedSec = (Date.now() - startMs) / 1000;
  console.log(`[AI Harness] Done! ${runIdx} runs in ${elapsedSec.toFixed(1)}s. Report saved to: ${reportPath}`);
}

main();
