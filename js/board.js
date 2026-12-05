// Soft-Body Slime Physics Backpack Engine v4.0 — Diegetic Storybook Minimalist Edition
// Idea A (Physical-Intuition Squish), Idea B (Watercolor Color-Bleed Adjacency),
// Idea C (Omnidirectional Jelly Ripple Resonance), Pop & Deflate High-Pressure Animation,
// Juice-Level Charge Fill, Swaying Mint Empty-Space Grass & Zero-Text Drag Glyphs!

class BoardEngine {
  constructor(canvas, callbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.callbacks = callbacks || {};

    this.cols = GAME_DATA.GRID_COLS;
    this.rows = GAME_DATA.GRID_ROWS;
    this.cellSize = 52;
    this.originX = 16;
    this.originY = 16;

    this.grid = [];
    this.items = [];
    this.nextUid = 1;

    this.dragging = null;
    this.selectedUid = null;
    this.hoveredUid = null;
    this.hoveredSeam = null;
    this.hoveredBelly = null;
    this.hoveredTargetKey = null;
    this.mouseX = 0;
    this.mouseY = 0;

    this.impulseQueue = [];
    this.waveRings = [];
    this.starBeams = []; // v6.1 Board-to-Battle rising starlight energy pillars!
    this.colorBleedSeams = []; // { x1, y1, x2, y2, mx, my, mixColor, kind, icon, itemA, itemB, title, desc }
    this.synergyLinks = [];    // v12.5 { linkType, x1, y1, x2, y2, mx, my, color, accent, icon, fromItem, toItem, title, desc }
    this.emptyHighlightCells = [];
    this.availableRecipes = [];
    this.particles = [];
    this.time = 0;
    this.debugGridInfo = false;

    this.ORTHO_DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
    this.POLY_TEMPLATES = this.buildPolyominoTemplates();

    this.initGrid(0);
    this.bindEvents();
    this.resize();
  }

  buildPolyominoTemplates() {
    const rotate = (pts) => pts.map(([x, y]) => [-y, x]);
    const norm = (pts) => {
      const mx = Math.min(...pts.map(p => p[0]));
      const my = Math.min(...pts.map(p => p[1]));
      return pts.map(([x, y]) => [x - mx, y - my]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    };
    const key = (pts) => pts.map(([x, y]) => `${x},${y}`).join("|");
    const expand = (bases) => {
      const seen = new Set();
      const out = [];
      for (const b of bases) {
        let cur = b;
        for (let r = 0; r < 4; r++) {
          const n = norm(cur);
          const k = key(n);
          if (!seen.has(k)) { seen.add(k); out.push(n); }
          const mir = norm(cur.map(([x, y]) => [-x, y]));
          const mk = key(mir);
          if (!seen.has(mk)) { seen.add(mk); out.push(mir); }
          cur = rotate(cur);
        }
      }
      return out;
    };

    return {
      1: [[[0, 0]]],
      2: expand([[[0, 0], [1, 0]]]),
      3: expand([[[0, 0], [1, 0], [2, 0]], [[0, 0], [1, 0], [0, 1]]]),
      4: expand([
        [[0, 0], [1, 0], [0, 1], [1, 1]],
        [[0, 0], [1, 0], [2, 0], [3, 0]],
        [[0, 0], [0, 1], [0, 2], [1, 2]],
        [[0, 0], [1, 0], [2, 0], [1, 1]],
        [[0, 0], [1, 0], [1, 1], [2, 1]]
      ])
    };
  }

  rotateCells90(cells) {
    const rot = cells.map(([x, y]) => [-y, x]);
    const mx = Math.min(...rot.map(p => p[0]));
    const my = Math.min(...rot.map(p => p[1]));
    return rot.map(([x, y]) => [x - mx, y - my]);
  }

  // Roll a specific lootable shape variant for a slime based on its volume!
  getRandomShapeVariant(def) {
    if (!def || !def.isSlime) return (def?.cells || [[0, 0]]).map(([x, y]) => [x, y]);
    const v = def.volume || (def.cells ? def.cells.length : 1);
    if (v <= 1) return [[0, 0]];
    if (v === 2) return Math.random() < 0.5 ? [[0, 0], [1, 0]] : [[0, 0], [0, 1]];
    if (v === 3) {
      const pool3 = [
        [[0, 0], [1, 0], [2, 0]],         // 1x3 beam
        [[0, 0], [0, 1], [1, 1]],         // L3 bent
        [[0, 0], [1, 0], [1, 1]]          // L3 bent alt
      ];
      let c = pool3[Math.floor(Math.random() * pool3.length)].map(([x, y]) => [x, y]);
      const rots = Math.floor(Math.random() * 4);
      for (let i = 0; i < rots; i++) c = this.rotateCells90(c);
      return c;
    }
    // Volume 4: lootable Block (2x2), Beam (1x4), L4, T4, Z4!
    const r = Math.random();
    let base;
    if (r < 0.30) base = [[0, 0], [1, 0], [0, 1], [1, 1]];           // 2x2 block
    else if (r < 0.54) base = [[0, 0], [1, 0], [2, 0], [3, 0]];      // 1x4 beam
    else if (r < 0.72) base = [[0, 0], [0, 1], [0, 2], [1, 2]];      // L4 bent
    else if (r < 0.87) base = [[0, 0], [1, 0], [2, 0], [1, 1]];      // T4 bent
    else base = [[0, 0], [1, 0], [1, 1], [2, 1]];                    // Z4 bent
    let c = base.map(([x, y]) => [x, y]);
    const rots = Math.floor(Math.random() * 4);
    for (let i = 0; i < rots; i++) c = this.rotateCells90(c);
    return c;
  }

  // Idea A: Physical-Intuition Shape Classification (shapes are now looted & fixed; R only rotates 90°!)
  classifyShape(cells) {
    const v = cells.length;
    if (v <= 1) return { type: "orb", glyph: "•••", label: "細粒快打", shapePressure: 0 };
    const xs = cells.map(p => p[0]);
    const ys = cells.map(p => p[1]);
    const w = Math.max(...xs) - Math.min(...xs) + 1;
    const h = Math.max(...ys) - Math.min(...ys) + 1;

    if (v === 2) return { type: "capsule", glyph: "••", label: "雙格連射", shapePressure: 15 };
    if (w === 1 || h === 1) return { type: "beam", glyph: "⟿", label: "拉長穿透", shapePressure: 52 };
    if (v === 4 && w === 2 && h === 2) return { type: "block", glyph: "◎", label: "圓厚巨爆", shapePressure: 0 };
    return { type: "bent", glyph: "✦", label: "高壓曲擠", shapePressure: 48 };
  }

  // Idea B: Watercolor Color-Bleed Reaction between two touching different-element slimes
  getColorBleedReaction(elA, elB) {
    if (!elA || !elB) return null;
    if (elA === "rainbow" || elB === "rainbow") {
      return { kind: "prism", mixColor: "#ff96dc", icon: "🌈" };
    }
    if (elA === elB) return null;
    const pair = [elA, elB].sort().join("+");
    if (pair === "fire+frost") return { kind: "steam", mixColor: "#e8f4ff", icon: "💨" };
    if (pair === "frost+volt") return { kind: "superconduct", mixColor: "#78ffe0", icon: "⚡" };
    if (pair === "fire+leaf") return { kind: "caramel", mixColor: "#ffbe6b", icon: "🍯" };
    if (pair === "fire+volt") return { kind: "plasma", mixColor: "#ff8c42", icon: "💥" };
    if (pair === "leaf+volt") return { kind: "overgrowth", mixColor: "#b8ff6b", icon: "🌿" };
    if (elA === "arcane" || elB === "arcane" || elA === "wind" || elB === "wind") {
      return { kind: "prism", mixColor: "#f2b8ff", icon: "🌈" };
    }
    return { kind: "blend", mixColor: "#fff2a8", icon: "✨" };
  }

  getColorBleedMeta(kind) {
    const map = {
      steam: { icon: "💨", title: "蒸氣混色（火＋冰）", desc: "傷害 +16%，命中爆開減速蒸氣環（緩速 35%＋範圍傷害）。" },
      superconduct: { icon: "⚡", title: "超導混色（冰＋電）", desc: "傷害 +8%，技能額外觸發 +2 段連鎖電弧跳躍。" },
      caramel: { icon: "🍯", title: "焦糖混色（火＋草）", desc: "傷害 +8%，每次施法額外為全隊回復 +5 生命。" },
      plasma: { icon: "💥", title: "電漿混色（火＋電）", desc: "傷害 +8%，命中引爆高能電漿震波擊傷周圍敵人。" },
      overgrowth: { icon: "🌿", title: "豐茂混色（草＋電）", desc: "傷害 +8%，激發自然生機提升範圍與治療協同。" },
      prism: { icon: "🌈", title: "稜鏡混色（奧術／風／彩虹）", desc: "傷害 +8%，額外折射 +1 枚元素投射物。" },
      blend: { icon: "✨", title: "水彩混色", desc: "異色史萊姆相鄰融合，技能傷害 +8%。" }
    };
    return map[kind] || map.blend;
  }

  getMorphGemShortDesc(morphType, tier = 1) {
    const t = Math.max(1, Math.min(3, tier || 1));
    const g = (GAME_DATA.TIER_CONFIG && GAME_DATA.TIER_CONFIG[t]) || { gemPowerMult: 1, gemPenaltyMult: 1 };
    const map = {
      split: `投射物 +${2 + (t - 1)}`,
      chain: `連鎖彈跳 +${2 + (t - 1)}（傷害 -${Math.round(12 * g.gemPenaltyMult)}%）`,
      fork: "命中分裂出額外飛彈",
      echo: `重放技能（冷卻 +${Math.round(18 * g.gemPenaltyMult)}%）`,
      conc_aoe: `傷害 +${Math.round(45 * g.gemPowerMult)}%（範圍 -${Math.round(35 * g.gemPenaltyMult)}%）`,
      inc_aoe: `範圍 +${Math.round(55 * g.gemPowerMult)}%（冷卻 +${Math.round(12 * g.gemPenaltyMult)}%）`,
      heavy_kb: `擊飛力度 ×${(2.2 * g.gemPowerMult).toFixed(1)}`,
      execute: "對低血量敵人觸發斬殺爆發",
      leech: `命中吸血回療（冷卻 +${Math.round(10 * g.gemPenaltyMult)}%）`,
      homing: `彈道自動追蹤索敵（可對空，傷害 -${Math.round(10 * g.gemPenaltyMult)}%）`,
      haste: `攻速加速 +${Math.round(28 * g.gemPowerMult)}%（傷害 -${Math.round(15 * g.gemPenaltyMult)}%）`,
      orbit: "改為環繞主角旋轉護體彈幕",
      nova: "改為 360° 全方向元素震波",
      bounce: `改為高彈性彈珠（彈射 +${4 + (t - 1) * 2}）`,
      boomerang: "改為穿透折返迴旋彈道",
      meteor: "改為召喚巨型元素隕石轟炸（可對空）",
      turret: "改為部署自動元素砲台（上限 3 座）",
      mine: "改為拋灑 3 顆感應爆破地雷",
      spiral: "改為 6 發螺旋弧線彈幕橫掃",
      beam_conv: "改為超長貫穿元素雷射光束（可對空）"
    };
    return map[morphType] || "強化相鄰／宿主史萊姆技能";
  }

  getItemIconGlyph(defId) {
    const iconMap = {
      item_sword: "🗡️", item_bow: "🏹", item_crossbow: "🎯", item_staff: "🪄", item_chakram: "🪃",
      item_greataxe: "🪓", item_halberd: "🔱", item_tuning_hammer: "🔔", item_magnet_glove: "🧲",
      item_shield: "🛡️", item_tower_shield: "🏰", item_gummy_mail: "🧥", item_wind_boots: "🥾",
      gear_flame_bow: "🔥", gear_phantom_crossbow: "🌟", gear_lunar_staff: "🌙", gear_inferno_blade: "🔥",
      gear_crusader_set: "⚔️", gear_chainsaw_axe: "⚙️", gear_gale_lance: "⚡", gear_mag_hammer: "🔔",
      gear_twin_chakram: "🌪️", gear_holy_fortress: "🏰", gear_magma_aegis: "🌋",
      item_gear: "⚙️", item_onigiri: "🍙", item_chili: "🌶️", item_clover: "🍀", item_wind_chime: "🎐",
      gem_split: "💎", gem_orbit_morph: "🌀", gem_nova_morph: "✴️", gem_bounce_morph: "🟡",
      gem_chain: "⛓️", gem_fork: "🔱", gem_echo: "🔁", gem_conc_aoe: "🎯", gem_inc_aoe: "🌐",
      gem_heavy_kb: "🥊", gem_execute: "💀", gem_leech: "🩸", gem_homing: "🧭", gem_multistrike: "⚡",
      gem_boomerang: "🪃", gem_meteor: "☄️", gem_turret: "🗼", gem_trap_mine: "💣", gem_spiral: "🌪️", gem_beam_prism: "🔦",
      tool_knife: "🔪", tool_fuse: "💊", tool_mold: "🍪",
      slime_pudding: "🍮", slime_metal: "⚪", slime_bubble: "🫧", slime_rainbow_1: "🌈"
    };
    return iconMap[defId] || "✨";
  }

  getGearTierScale(tier = 1) {
    if (tier >= 3) return 2.15;
    if (tier === 2) return 1.50;
    return 1.0;
  }

  matchGearRecipe(idA, idB) {
    if (!idA || !idB || !GAME_DATA.GEAR_RECIPES) return null;
    return GAME_DATA.GEAR_RECIPES.find(r =>
      (r.ingredients[0] === idA && r.ingredients[1] === idB) ||
      (r.ingredients[0] === idB && r.ingredients[1] === idA)
    ) || null;
  }

  pointToSegmentDist(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq <= 0.0001) return Math.hypot(px - x1, py - y1);
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  getUnlockedStage() {
    return this.callbacks.getUnlockedStage ? this.callbacks.getUnlockedStage() : 4;
  }

  getActiveSlimeCount(excludeUid = null) {
    let n = 0;
    for (const it of this.items) {
      if (excludeUid !== null && it.uid === excludeUid) continue;
      if (it.def?.isSlime && it.def.category === "active") n++;
    }
    return n;
  }

  getMaxActiveSlimes() {
    const meta = this.callbacks.getMetaBonuses ? this.callbacks.getMetaBonuses() : null;
    const cap = Number(meta?.maxActiveSlimes);
    if (Number.isFinite(cap) && cap > 0) return Math.min(6, Math.max(2, Math.floor(cap)));
    return 2;
  }

  getDistinctColorFamilies() {
    const fams = new Set();
    for (const it of this.items) {
      if (it.def?.isSlime && it.def.colorFamily && it.def.colorFamily !== "rainbow") {
        fams.add(it.def.colorFamily);
      }
    }
    return fams;
  }

  hasTier3RoyalSlime() {
    return this.items.some(it => it.def?.isSlime && (it.tier || 1) >= 3);
  }

  canAddActiveSlime(def, excludeUid = null) {
    if (!def || !def.isSlime || def.category !== "active") return true;
    return this.getActiveSlimeCount(excludeUid) < this.getMaxActiveSlimes();
  }

  getMaxUnlockedSlots() {
    const maxPossible = this.cols * this.rows;
    const meta = this.callbacks.getMetaBonuses ? this.callbacks.getMetaBonuses() : null;
    const cap = Number(meta?.maxUnlockedSlots);
    if (Number.isFinite(cap) && cap > 0) return Math.min(maxPossible, Math.max(6, Math.floor(cap)));
    return Math.min(maxPossible, 12);
  }

  initGrid(extraSlots = 0) {
    this.grid = [];
    for (let r = 0; r < this.rows; r++) {
      const row = [];
      for (let c = 0; c < this.cols; c++) {
        // v8.0 Progressive Growing Board: start with a cozy 3x2 (6-tile) mini satchel!
        const unlocked = c >= 2 && c <= 4 && r >= 2 && r <= 3;
        row.push({ unlocked, bagType: null, sproutAnim: 0 });
      }
      this.grid.push(row);
    }
    this.items = [];
    this.impulseQueue = [];
    this.waveRings = [];
    this.starBeams = [];
    this.colorBleedSeams = [];
    this.synergyLinks = [];
    this.hoveredSeam = null;
    this.hoveredBelly = null;
    this.hoveredTargetKey = null;
    this.selectedUid = null;
    this.dragging = null;
    if (extraSlots > 0) this.growBoardBy(extraSlots, true);
    this.computeCameraTarget(true);
    this.evaluateBoard();
  }

  growBoardBy(count = 1, silent = false) {
    let grown = 0;
    const maxSlots = this.getMaxUnlockedSlots();
    for (let step = 0; step < count; step++) {
      if (this.getUnlockedCount() >= maxSlots) break;
      let best = null;
      let bestScore = Infinity;
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          if (this.grid[r][c].unlocked) continue;
          let adjUnlocked = 0;
          for (const [ox, oy] of this.ORTHO_DIRS) {
            const nx = c + ox, ny = r + oy;
            if (nx >= 0 && nx < this.cols && ny >= 0 && ny < this.rows && this.grid[ny][nx].unlocked) adjUnlocked++;
          }
          if (adjUnlocked === 0) continue;
          // Prefer compact centered growth (more unlocked neighbors + closer to board center)
          const distCenter = Math.hypot((c - 3.0) * 0.92, (r - 2.5) * 1.08);
          const score = distCenter - adjUnlocked * 0.55;
          if (score < bestScore) { bestScore = score; best = [c, r]; }
        }
      }
      if (!best) break;
      const [bc, br] = best;
      this.grid[br][bc].unlocked = true;
      this.grid[br][bc].sproutAnim = silent ? 0 : 1.0;
      grown++;
      if (!silent) {
        const px = this.originX + (bc + 0.5) * this.cellSize;
        const py = this.originY + (br + 0.5) * this.cellSize;
        this.spawnSparkles(px, py, "#9ef0a8", 8);
      }
    }
    if (grown > 0) {
      this.computeCameraTarget(silent);
      this.evaluateBoard();
      if (!silent && this.callbacks.onBoardChanged) this.callbacks.onBoardChanged();
    }
    return grown;
  }

  computeCameraTarget(snap = false) {
    let minC = this.cols - 1, maxC = 0, minR = this.rows - 1, maxR = 0, any = false;
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (this.grid[r] && this.grid[r][c]?.unlocked) {
          any = true;
          if (c < minC) minC = c;
          if (c > maxC) maxC = c;
          if (r < minR) minR = r;
          if (r > maxR) maxR = r;
        }
      }
    }
    if (!any) { minC = 2; maxC = 4; minR = 2; maxR = 3; }
    // Show unlocked core + 1-tile soft soil border around it (clamped to 7x6)
    this.targetCamMinC = Math.max(0, minC - 1);
    this.targetCamMaxC = Math.min(this.cols - 1, maxC + 1);
    this.targetCamMinR = Math.max(0, minR - 1);
    this.targetCamMaxR = Math.min(this.rows - 1, maxR + 1);
    if (snap || this.camMinC === undefined) {
      this.camMinC = this.targetCamMinC;
      this.camMaxC = this.targetCamMaxC;
      this.camMinR = this.targetCamMinR;
      this.camMaxR = this.targetCamMaxR;
    }
    this.updateCameraGeometry();
  }

  updateCameraGeometry() {
    const w = this.viewW || this.canvas.clientWidth || 340;
    const h = this.viewH || this.canvas.clientHeight || 280;
    const cMinC = this.camMinC !== undefined ? this.camMinC : 0;
    const cMaxC = this.camMaxC !== undefined ? this.camMaxC : (this.cols - 1);
    const cMinR = this.camMinR !== undefined ? this.camMinR : 0;
    const cMaxR = this.camMaxR !== undefined ? this.camMaxR : (this.rows - 1);
    const visCols = Math.max(3, cMaxC - cMinC + 1);
    const visRows = Math.max(3, cMaxR - cMinR + 1);
    this.cellSize = Math.floor(Math.min((w - 18) / visCols, (h - 18) / visRows));
    const leftOfMin = Math.floor((w - visCols * this.cellSize) / 2);
    const topOfMin = Math.floor((h - visRows * this.cellSize) / 2);
    this.originX = Math.round(leftOfMin - cMinC * this.cellSize);
    this.originY = Math.round(topOfMin - cMinR * this.cellSize);
  }

  resize() {
    const cRect = this.canvas.getBoundingClientRect();
    const rect = (cRect.width > 20 && cRect.height > 20) ? cRect : this.canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(240, Math.floor(rect.width));
    const h = Math.max(180, Math.floor(rect.height));
    this.viewW = w;
    this.viewH = h;
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.updateCameraGeometry();
  }

  createItemInstance(defId, gx, gy, customCells = null, options = {}) {
    const def = GAME_DATA.ITEMS[defId];
    const volume = options.volume || def.volume || def.cells.length;
    const relCells = customCells
      ? customCells.map(([x, y]) => [x, y])
      : (this.POLY_TEMPLATES[volume]?.[0] || def.cells).map(([x, y]) => [x, y]);
    const defaultTier = options.evolvedRecipeId
      ? ((GAME_DATA.RECIPES || []).find(r => r.id === options.evolvedRecipeId)?.resultTier || 2)
      : 1;
    const tier = Math.max(1, Math.min(3, Number(options.tier || defaultTier) || 1));

    return {
      uid: this.nextUid++,
      defId,
      gx,
      gy,
      relCells,
      volume,
      tier,
      pumpLevel: Math.max(0, Number(options.pumpLevel || 0) || 0),
      pumpSafeUsed: Boolean(options.pumpSafeUsed || false),
      secondColor: options.secondColor || null,
      secondElement: options.secondElement || null,
      isHybrid: Boolean(options.isHybrid),
      isShiny: Boolean(options.isShiny),
      isFullBelly: false,
      evolvedRecipeId: options.evolvedRecipeId || null,
      evolvedName: options.evolvedName || null,
      evolvedIcon: options.evolvedIcon || null,
      swallowed: options.swallowed ? [...options.swallowed] : [],
      swallowedTiers: options.swallowedTiers ? [...options.swallowedTiers] : (options.swallowed ? options.swallowed.map(() => 1) : []),
      sx: 1.26,
      sy: 0.76,
      vsx: 0,
      vsy: 0,
      tilt: 0,
      jigglePhase: Math.random() * Math.PI * 2,
      castFlash: 0,
      charge: 0,
      castCount: 0,
      bubbleCharge: 0,
      deflateTimer: 0, // Pop & Deflate side-effect animation after 100% high-pressure burst!
      isFallen: false,
      shapeInfo: this.classifyShape(relCells),
      pressure: 0,
      effectiveRigidity: def.baseRigidity || "jelly",
      bleedKinds: [],
      mood: "neutral",
      moodReasons: [],
      computed: null,
      def
    };
  }

  getUnlockedCount() {
    let count = 0;
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) if (this.grid[r][c].unlocked) count++;
    }
    return count;
  }

  getMaxStomach(item) {
    if (!item.def.isSlime) return 0;
    const hero = this.callbacks.getHero ? this.callbacks.getHero() : null;
    const base = item.volume >= 4 ? 2 : 1;
    const tierBonus = Math.max(0, (item.tier || 1) - 1);
    return base + tierBonus + (hero?.id === "hero_dango" ? 1 : 0);
  }

  canSwallow(slime, hardDef) {
    if (this.getUnlockedStage() < 1) return false;
    if (!slime || !slime.def.isSlime || !hardDef.swallowable || hardDef.heroGear) return false;
    return slime.swallowed.length + (hardDef.volume || 1) <= this.getMaxStomach(slime);
  }

  getItemAtCell(cx, cy, ignoreUid = null) {
    for (const item of this.items) {
      if (item.uid === ignoreUid) continue;
      for (const [dx, dy] of item.relCells) {
        if (item.gx + dx === cx && item.gy + dy === cy) return item;
      }
    }
    return null;
  }

  canPlaceCells(gx, gy, relCells, ignoreUid = null) {
    for (const [dx, dy] of relCells) {
      const cx = gx + dx, cy = gy + dy;
      if (cx < 0 || cx >= this.cols || cy < 0 || cy >= this.rows) return false;
      if (!this.grid[cy][cx].unlocked) return false;
      if (this.getItemAtCell(cx, cy, ignoreUid)) return false;
    }
    return true;
  }

  // Find valid placements for a fixed looted slime shape (only 90° rotations, no morphing!)
  findFixedShapePlacements(fixedCells, anchorX, anchorY, ignoreUid = null) {
    const valid = [];
    const seen = new Set();
    let cur = fixedCells.map(p => [...p]);
    for (let rot = 0; rot < 4; rot++) {
      const sig = cur.map(([x, y]) => `${x},${y}`).sort().join(";");
      if (!seen.has(sig)) {
        seen.add(sig);
        if (this.canPlaceCells(anchorX, anchorY, cur, ignoreUid)) {
          valid.push({ gx: anchorX, gy: anchorY, relCells: cur.map(p => [...p]) });
        }
      }
      cur = this.rotateCells90(cur);
    }
    return valid;
  }

  findValidSquishPlacements(volume, anchorX, anchorY, ignoreUid = null) {
    const templates = this.POLY_TEMPLATES[volume] || [[[0, 0]]];
    const results = [];
    const seenAbs = new Set();

    for (const tpl of templates) {
      for (const [ox, oy] of tpl) {
        const gx = anchorX - ox;
        const gy = anchorY - oy;
        if (!this.canPlaceCells(gx, gy, tpl, ignoreUid)) continue;
        const absKey = tpl.map(([dx, dy]) => `${gx + dx},${gy + dy}`).sort().join("|");
        if (!seenAbs.has(absKey)) {
          seenAbs.add(absKey);
          results.push({ gx, gy, relCells: tpl.map(([x, y]) => [x, y]) });
        }
      }
    }
    return results;
  }

  canPlaceBag(bagDef, gx, gy, relCells) {
    if (this.getUnlockedCount() + relCells.length > this.getMaxUnlockedSlots()) return false;
    let touchesUnlocked = false;
    for (const [dx, dy] of relCells) {
      const cx = gx + dx, cy = gy + dy;
      if (cx < 0 || cx >= this.cols || cy < 0 || cy >= this.rows) return false;
      if (this.grid[cy][cx].unlocked) return false;
      for (const [ox, oy] of this.ORTHO_DIRS) {
        const nx = cx + ox, ny = cy + oy;
        if (nx >= 0 && nx < this.cols && ny >= 0 && ny < this.rows && this.grid[ny][nx].unlocked) touchesUnlocked = true;
      }
    }
    return touchesUnlocked;
  }

  placeBag(bagDef, gx, gy, relCells) {
    if (!this.canPlaceBag(bagDef, gx, gy, relCells)) return false;
    for (const [dx, dy] of relCells) {
      const cx = gx + dx, cy = gy + dy;
      this.grid[cy][cx].unlocked = true;
      this.grid[cy][cx].bagType = bagDef.bagType;
      this.grid[cy][cx].sproutAnim = 1.0;
      this.spawnSparkles(this.originX + (cx + 0.5) * this.cellSize, this.originY + (cy + 0.5) * this.cellSize, bagDef.color, 6);
    }
    this.computeCameraTarget(false);

    const hero = this.callbacks.getHero ? this.callbacks.getHero() : null;
    if (hero?.id === "hero_bobo" && this.getUnlockedCount() < this.getMaxUnlockedSlots()) {
      outer: for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          if (this.grid[r][c].unlocked) continue;
          if (this.ORTHO_DIRS.some(([ox, oy]) => this.grid[r + oy]?.[c + ox]?.unlocked)) {
            this.grid[r][c].unlocked = true;
            this.grid[r][c].bagType = bagDef.bagType;
            break outer;
          }
        }
      }
    }

    SFX.playSynthesize();
    this.evaluateBoard();
    if (this.callbacks.onBoardChanged) this.callbacks.onBoardChanged();
    return true;
  }

  tryAutoPlace(defId, options = {}) {
    const def = GAME_DATA.ITEMS[defId];
    if (!def || def.category === "tool" || def.category === "bag") return null;
    if (!options.ignoreSlimeCap && !this.canAddActiveSlime(def)) return null;
    const vol = options.volume || def.volume || def.cells.length;

    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (!this.grid[r][c].unlocked || this.getItemAtCell(c, r)) continue;
        if (def.isSlime) {
          const fits = this.findValidSquishPlacements(vol, c, r);
          if (fits.length > 0) {
            const inst = this.createItemInstance(defId, fits[0].gx, fits[0].gy, fits[0].relCells, options);
            this.items.push(inst);
            this.evaluateBoard();
            if (this.callbacks.onBoardChanged) this.callbacks.onBoardChanged();
            return inst;
          }
        } else if (this.canPlaceCells(c, r, def.cells)) {
          const inst = this.createItemInstance(defId, c, r, def.cells, options);
          this.items.push(inst);
          this.evaluateBoard();
          if (this.callbacks.onBoardChanged) this.callbacks.onBoardChanged();
          return inst;
        }
      }
    }
    return null;
  }

  tryCutSlime(target) {
    if (!target || !target.def.isSlime || target.volume < 2) return false;
    if (target.def.category === "active" && !this.canAddActiveSlime(target.def)) {
      SFX.playShiver();
      if (this.callbacks.onPlacementBlocked) this.callbacks.onPlacementBlocked("slime_cap");
      return false;
    }
    const halfA = Math.floor(target.volume / 2);
    const absCells = target.relCells.map(([dx, dy]) => [target.gx + dx, target.gy + dy]);
    const groupA = [absCells[0]];
    const rest = absCells.slice(1);
    while (groupA.length < halfA && rest.length > 0) {
      const idx = rest.findIndex(([rx, ry]) => groupA.some(([ax, ay]) => Math.abs(rx - ax) + Math.abs(ry - ay) === 1));
      if (idx === -1) break;
      groupA.push(rest.splice(idx, 1)[0]);
    }
    const groupB = rest;
    if (groupA.length === 0 || groupB.length === 0) return false;

    const toInst = (pts, swallowed) => {
      const mx = Math.min(...pts.map(p => p[0]));
      const my = Math.min(...pts.map(p => p[1]));
      const rel = pts.map(([x, y]) => [x - mx, y - my]);
      return this.createItemInstance(target.defId, mx, my, rel, {
        volume: pts.length, tier: target.tier || 1, secondColor: target.secondColor, secondElement: target.secondElement,
        isHybrid: target.isHybrid, isShiny: Boolean(target.isShiny), evolvedRecipeId: target.evolvedRecipeId,
        evolvedName: target.evolvedName, evolvedIcon: target.evolvedIcon, swallowed
      });
    };

    const center = this.getItemCenterPx(target);
    this.items = this.items.filter(i => i.uid !== target.uid);
    const s1 = toInst(groupA, target.swallowed.slice(0, Math.floor(halfA / 2)));
    const s2 = toInst(groupB, []);
    this.items.push(s1, s2);
    this.spawnSparkles(center.x, center.y, "#ffffff", 18);
    SFX.playSlice();
    this.evaluateBoard();
    if (this.callbacks.onBoardChanged) this.callbacks.onBoardChanged();
    return true;
  }

  matchRecipe(method, idA, idB) {
    const recipes = GAME_DATA.RECIPES || [];
    return recipes.find(r =>
      r.method === method &&
      ((r.ingredients[0] === idA && r.ingredients[1] === idB) ||
       (r.ingredients[0] === idB && r.ingredients[1] === idA))
    ) || null;
  }

  // v5.4 Tier 3 Royal Evolution matcher (matches evolved recipe IDs OR Tier >= 2 base slime IDs)
  matchRoyalRecipe(itemA, itemB) {
    if (!itemA || !itemB || !itemA.def?.isSlime || !itemB.def?.isSlime) return null;
    const matchesIng = (it, ing) => it.evolvedRecipeId === ing || (it.defId === ing && (it.tier || 1) >= 2);
    const recipes = GAME_DATA.RECIPES || [];
    return recipes.find(r =>
      r.method === "royal_fuse" &&
      ((matchesIng(itemA, r.ingredients[0]) && matchesIng(itemB, r.ingredients[1])) ||
       (matchesIng(itemA, r.ingredients[1]) && matchesIng(itemB, r.ingredients[0])))
    ) || null;
  }

  // v5.4 + v12.5 Check if dragging `src` onto `target` triggers a free merge (Gear Craft / Royal T3 / Named T2 / Same-kind Tier-Up)
  canMergeItems(src, target) {
    if (!src || !target || !src.def || !target.def || src.uid === target.uid) return null;
    // 0. v12.5 Backpack-style Hero Gear Cross-Recipe Crafting (always unlocked!)
    const gearRec = this.matchGearRecipe(src.defId, target.defId);
    if (gearRec && GAME_DATA.ITEMS[gearRec.resultId]) {
      return { kind: "gear_craft", gearRecipe: gearRec, resultDef: GAME_DATA.ITEMS[gearRec.resultId], nextTier: 1 };
    }
    const srcTier = src.tier || 1;
    const tgtTier = target.tier || 1;
    // 0b. v12.6 ALL Equipment & Items Same-Kind Tier-Up (T1+T1 -> ★2, T2+T2 -> 👑3, always unlocked!)
    if ((target.def.category === "item" || target.def.heroGear) && src.defId === target.defId && srcTier === tgtTier && tgtTier < 3) {
      return { kind: "tier_up", nextTier: tgtTier + 1 };
    }
    if (this.getUnlockedStage() < 1) return null;
    // 1. Tier 3 Royal Cross-Evolution
    const royal = this.matchRoyalRecipe(src, target);
    if (royal) return { kind: "royal", recipe: royal, nextTier: 3 };
    // 2. Tier 2 Named Cross-Recipe (unevolved slimes)
    if (src.def.isSlime && target.def.isSlime && !src.evolvedRecipeId && !target.evolvedRecipeId) {
      const rec = this.matchRecipe("fuse", src.defId, target.defId);
      if (rec) return { kind: "recipe", recipe: rec, nextTier: rec.resultTier || 2 };
    }
    // 3. Same-Kind Same-Tier Free Upgrade (1->2, 2->3) for Slimes AND Support Gems!
    if (
      (target.def.isSlime || target.def.isMorphGem) &&
      src.defId === target.defId &&
      srcTier === tgtTier &&
      tgtTier < 3 &&
      (src.evolvedRecipeId || null) === (target.evolvedRecipeId || null)
    ) {
      return { kind: "tier_up", nextTier: tgtTier + 1 };
    }
    return null;
  }

  // v5.4 + v12.5 Execute merge: supports Gear Crafting, Royal/Named Evolution, and Same-Kind Tier-Up
  mergeItems(src, target, mergeInfo) {
    if (!src || !target || !mergeInfo) return null;

    if (mergeInfo.kind === "gear_craft" && mergeInfo.resultDef) {
      const resDef = mergeInfo.resultDef;
      this.items = this.items.filter(i => i.uid !== src.uid);
      target.defId = resDef.id;
      target.def = resDef;
      target.tier = Math.max(1, Math.min(3, Math.max(src.tier || 1, target.tier || 1)));
      target.volume = resDef.volume || resDef.cells.length;
      target.isShiny = Boolean(target.isShiny || src.isShiny);
      target.relCells = resDef.cells.map(p => [...p]);
      target.rot = 0;

      // Relocate cleanly if crafted gear's footprint differs from target's original cells
      let placed = this.canPlaceCells(target.gx, target.gy, target.relCells, target.uid);
      if (!placed) {
        const offsets = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1], [-2, 0], [0, -2]];
        for (const [ox, oy] of offsets) {
          if (this.canPlaceCells(target.gx + ox, target.gy + oy, target.relCells, target.uid)) {
            target.gx += ox; target.gy += oy; placed = true; break;
          }
        }
      }
      if (!placed) {
        outerScan: for (let r = 0; r < this.rows; r++) {
          for (let c = 0; c < this.cols; c++) {
            if (this.canPlaceCells(c, r, target.relCells, target.uid)) {
              target.gx = c; target.gy = r; placed = true; break outerScan;
            }
          }
        }
      }
      if (!placed) {
        this.items = this.items.filter(i => i.uid !== target.uid);
        if (this.callbacks.onDropToGravityBag) this.callbacks.onDropToGravityBag(target);
      } else {
        this.squishItem(target, 1.44, 0.62);
        const center = this.getItemCenterPx(target);
        this.spawnSparkles(center.x, center.y, "#ffd95a", 34);
        this.selectedUid = target.uid;
      }
      SFX.playSynthesize(3);
      if (this.callbacks.onGearCrafted) this.callbacks.onGearCrafted(mergeInfo.gearRecipe, resDef);
      this.evaluateBoard();
      if (placed && this.callbacks.onSelect) this.callbacks.onSelect(target);
      if (this.callbacks.onBoardChanged) this.callbacks.onBoardChanged();
      return target;
    }

    const newTier = Math.max(1, Math.min(3, mergeInfo.nextTier || 2));
    target.tier = newTier;
    target.isShiny = Boolean(target.isShiny || src.isShiny);
    target.pumpLevel = Math.max(target.pumpLevel || 0, src.pumpLevel || 0);
    target.pumpSafeUsed = Boolean(target.pumpSafeUsed && src.pumpSafeUsed);

    if (mergeInfo.recipe) {
      const recipe = mergeInfo.recipe;
      target.isHybrid = true;
      target.evolvedRecipeId = recipe.id;
      target.evolvedName = recipe.name;
      target.evolvedIcon = recipe.icon;
      target.secondColor = recipe.secondColor;
      if (src.def?.element && src.def.element !== target.def?.element) {
        target.secondElement = src.def.element;
      }
    } else if (target.def.isSlime && !target.evolvedRecipeId) {
      const evo = GAME_DATA.EVOLUTION_TREES?.[target.defId]?.[newTier];
      if (evo) {
        target.evolvedName = evo.name;
        target.evolvedIcon = evo.icon;
        target.evoVisualStyle = evo.visualStyle;
        target.evoColor = evo.color;
        target.evoAccent = evo.accent;
      }
    }

    if (target.def.isSlime) {
      const maxS = this.getMaxStomach(target);
      const tSw = target.swallowed || [];
      const sSw = src.swallowed || [];
      const tTiers = target.swallowedTiers || tSw.map(() => 1);
      const sTiers = src.swallowedTiers || sSw.map(() => 1);
      const combined = [...tSw, ...sSw];
      const combinedTiers = [...tTiers, ...sTiers];
      target.swallowed = combined.slice(0, maxS);
      target.swallowedTiers = combinedTiers.slice(0, maxS);
      const overflow = combined.slice(maxS);
      const overflowTiers = combinedTiers.slice(maxS);
      overflow.forEach((swId, oi) => {
        const swDef = GAME_DATA.ITEMS[swId];
        if (swDef && this.callbacks.onDropToGravityBag) {
          this.callbacks.onDropToGravityBag({ def: swDef, relCells: swDef.cells, isShiny: false, tier: overflowTiers[oi] || 1 });
        }
      });
    }

    this.items = this.items.filter(i => i.uid !== src.uid);
    this.squishItem(target, 1.42, 0.64);
    const center = this.getItemCenterPx(target);
    this.spawnSparkles(center.x, center.y, newTier >= 3 ? "#ffd95a" : "#fff0a8", newTier >= 3 ? 38 : 26);
    SFX.playSynthesize(newTier);
    if (mergeInfo.recipe && this.callbacks.onRecipeDiscovered) {
      this.callbacks.onRecipeDiscovered(mergeInfo.recipe);
    }
    this.selectedUid = target.uid;
    this.evaluateBoard();
    if (this.callbacks.onSelect) this.callbacks.onSelect(target);
    if (this.callbacks.onBoardChanged) this.callbacks.onBoardChanged();
    return target;
  }

  tryFuseSlime(target) {
    if (!target || !target.def.isSlime) return false;
    const adjAll = this.getAdjacentItems(target).filter(nb => nb.def.isSlime);
    const royalPartner = adjAll.find(nb => this.matchRoyalRecipe(target, nb));
    if (royalPartner) {
      const royal = this.matchRoyalRecipe(target, royalPartner);
      return Boolean(this.mergeItems(royalPartner, target, { kind: "royal", recipe: royal, nextTier: 3 }));
    }
    let partner = adjAll.find(nb => this.matchRecipe("fuse", target.defId, nb.defId));
    let recipe = partner ? this.matchRecipe("fuse", target.defId, partner.defId) : null;
    if (!partner) partner = adjAll.find(nb => target.volume + nb.volume <= 4);
    if (!partner) return false;

    let mx, my, rel, vol;
    if (target.volume + partner.volume <= 4) {
      const mergedAbs = [
        ...target.relCells.map(([dx, dy]) => [target.gx + dx, target.gy + dy]),
        ...partner.relCells.map(([dx, dy]) => [partner.gx + dx, partner.gy + dy])
      ];
      mx = Math.min(...mergedAbs.map(p => p[0]));
      my = Math.min(...mergedAbs.map(p => p[1]));
      rel = mergedAbs.map(([x, y]) => [x - mx, y - my]);
      vol = mergedAbs.length;
    } else {
      mx = target.gx; my = target.gy;
      rel = target.relCells.map(([x, y]) => [x, y]);
      vol = rel.length;
    }

    const baseDefId = target.def.category === "active" ? target.defId : partner.defId;
    const other = baseDefId === target.defId ? partner : target;
    const center = this.getItemCenterPx(target);
    const newTier = recipe ? (recipe.resultTier || 2) : Math.max(target.tier || 1, partner.tier || 1);

    this.items = this.items.filter(i => i.uid !== target.uid && i.uid !== partner.uid);
    const hybrid = this.createItemInstance(baseDefId, mx, my, rel, {
      volume: vol,
      tier: newTier,
      secondColor: recipe ? recipe.secondColor : other.def.color,
      secondElement: other.def.element,
      isHybrid: true,
      isShiny: Boolean(target.isShiny || partner.isShiny),
      evolvedRecipeId: recipe ? recipe.id : null,
      evolvedName: recipe ? recipe.name : null,
      evolvedIcon: recipe ? recipe.icon : null,
      swallowed: [...target.swallowed, ...partner.swallowed].slice(0, Math.floor(vol / 2) + 1 + Math.max(0, newTier - 1))
    });
    this.items.push(hybrid);
    this.selectedUid = hybrid.uid;
    this.spawnSparkles(center.x, center.y, "#ffd95a", recipe ? 32 : 24);
    SFX.playSynthesize(newTier);
    if (recipe && this.callbacks.onRecipeDiscovered) this.callbacks.onRecipeDiscovered(recipe);
    this.evaluateBoard();
    if (this.callbacks.onBoardChanged) this.callbacks.onBoardChanged();
    return true;
  }

  // A2: Cookie Mold (🍪 曲奇壓模) — Re-stamp a placed slime into a different valid shape variant!
  tryMoldSlime(target) {
    if (!target || !target.def.isSlime || (target.volume || target.relCells.length) < 2) return false;
    const oldType = this.classifyShape(target.relCells).type;
    const oldSig = target.relCells.map(([x, y]) => `${x},${y}`).sort().join("|");
    const candidates = [];
    for (const [dx, dy] of target.relCells) {
      const found = this.findValidSquishPlacements(target.volume, target.gx + dx, target.gy + dy, target.uid);
      for (const f of found) candidates.push(f);
    }
    // Prefer a different shape family (e.g. block -> beam/bent), fallback to any different orientation
    const diffType = candidates.filter(c => this.classifyShape(c.relCells).type !== oldType);
    const diffSig = candidates.filter(c => c.relCells.map(([x, y]) => `${x},${y}`).sort().join("|") !== oldSig);
    const pool = diffType.length > 0 ? diffType : (diffSig.length > 0 ? diffSig : candidates);
    if (pool.length === 0) {
      SFX.playShiver();
      return false;
    }
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    target.gx = chosen.gx;
    target.gy = chosen.gy;
    target.relCells = chosen.relCells;
    target.shapeInfo = this.classifyShape(target.relCells);
    this.squishItem(target, 1.38, 0.66);
    const center = this.getItemCenterPx(target);
    this.spawnSparkles(center.x, center.y, "#f7c86a", 24);
    SFX.playSynthesize();
    if (this.callbacks.onShapeDiscovered) this.callbacks.onShapeDiscovered(target.defId, target.shapeInfo.type);
    this.selectedUid = target.uid;
    this.evaluateBoard();
    if (this.callbacks.onSelect) this.callbacks.onSelect(target);
    if (this.callbacks.onBoardChanged) this.callbacks.onBoardChanged();
    return true;
  }

  findAvailableRecipes() {
    if (this.getUnlockedStage() < 1) return [];
    const found = [];
    const seenPairs = new Set();
    for (const item of this.items) {
      if (!item.def.isSlime) continue;
      for (const nb of this.getAdjacentItems(item)) {
        if (!nb.def.isSlime) continue;
        const key = [Math.min(item.uid, nb.uid), Math.max(item.uid, nb.uid)].join("-");
        if (seenPairs.has(key)) continue;
        const royal = this.matchRoyalRecipe(item, nb);
        if (royal) {
          seenPairs.add(key);
          found.unshift({ itemA: item, itemB: nb, recipe: royal });
          continue;
        }
        if (item.evolvedRecipeId || nb.evolvedRecipeId) continue;
        const recipe = this.matchRecipe("fuse", item.defId, nb.defId);
        if (recipe) {
          seenPairs.add(key);
          found.push({ itemA: item, itemB: nb, recipe });
        }
      }
    }
    return found;
  }

  synthesizePair(pair) {
    if (!pair || !pair.itemA) return false;
    if (pair.recipe?.method === "royal_fuse" && pair.itemB) {
      return Boolean(this.mergeItems(pair.itemB, pair.itemA, { kind: "royal", recipe: pair.recipe, nextTier: 3 }));
    }
    return this.tryFuseSlime(pair.itemA);
  }

  // v12.6 Direct Equipment Forge Upgrade (T1 -> ★2 -> 👑3 for ALL equipment, weapons, armor, relics, foods & support gems!)
  canForgeUpgradeItem(item) {
    if (!item || !item.def) return false;
    return Boolean((item.def.category === "item" || item.def.isMorphGem) && (item.tier || 1) < 3);
  }

  getEquipmentUpgradeCost(item) {
    if (!item || !item.def) return 999;
    const t = item.tier || 1;
    const base = item.def.price || 5;
    if (t === 1) return Math.min(9, Math.max(4, Math.round(base * 0.85)));
    return Math.min(14, Math.max(7, Math.round(base * 1.35)));
  }

  upgradeSelectedEquipment(spendGoldFn) {
    if (this.selectedUid == null || (this.callbacks.isLocked && this.callbacks.isLocked())) return { ok: false, reason: "locked" };
    const item = this.items.find(i => i.uid === this.selectedUid);
    if (!item || !this.canForgeUpgradeItem(item)) return { ok: false, reason: "invalid", item };
    const cost = this.getEquipmentUpgradeCost(item);
    if (typeof spendGoldFn === "function" && !spendGoldFn(cost)) return { ok: false, reason: "gold", cost, item };
    item.tier = Math.min(3, (item.tier || 1) + 1);
    this.squishItem(item, 1.42, 0.64);
    const pos = this.getItemCenterPx(item);
    this.spawnSparkles(pos.x, pos.y, item.tier >= 3 ? "#ffd95a" : "#fff0a8", item.tier >= 3 ? 34 : 22);
    SFX.playSynthesize(item.tier);
    this.evaluateBoard();
    if (this.callbacks.onSelect) this.callbacks.onSelect(item);
    if (this.callbacks.onBoardChanged) this.callbacks.onBoardChanged();
    return { ok: true, tier: item.tier, cost, item };
  }

  pumpSelected(spendGoldFn) {
    if (this.selectedUid == null || (this.callbacks.isLocked && this.callbacks.isLocked())) return { ok: false, reason: "locked" };
    const item = this.items.find(i => i.uid === this.selectedUid);
    if (!item || !item.def?.isSlime || item.def.category !== "active") return { ok: false, reason: "invalid" };
    const cfg = GAME_DATA.PUMP_CONFIG;
    if (!cfg) return { ok: false, reason: "no_cfg" };
    const curLv = item.pumpLevel || 0;
    if (curLv >= cfg.maxLevel) return { ok: false, reason: "maxed", item };
    const cost = cfg.getCost(curLv);
    if (typeof spendGoldFn === "function" && !spendGoldFn(cost)) return { ok: false, reason: "gold", cost, item };

    const getCardLv = this.callbacks.getCardLevel || (() => 1);
    const cardLv = getCardLv(item.defId);
    const chance = cfg.getSuccessChance(curLv);
    const pos = this.getItemCenterPx(item);

    if (Math.random() < chance) {
      const jump = cardLv >= 5 && Math.random() < cfg.lv5JumpChance && curLv + 2 <= cfg.maxLevel;
      const delta = jump ? 2 : 1;
      item.pumpLevel = Math.min(cfg.maxLevel, curLv + delta);
      this.squishItem(item, 1.38, 0.7);
      this.spawnSparkles(pos.x, pos.y, jump ? "#ffe066" : "#ff99b8", jump ? 22 : 12);
      if (SFX.playPumpInflate) SFX.playPumpInflate(item.pumpLevel, jump);
      else SFX.playSynthesize();
      this.evaluateBoard();
      if (this.callbacks.onSelect) this.callbacks.onSelect(item);
      if (this.callbacks.onBoardChanged) this.callbacks.onBoardChanged();
      return { ok: true, outcome: jump ? "jump" : "up", level: item.pumpLevel, cost, item };
    }

    // Failure: 50% harmless hiss vs 50% Over-Pop!
    if (Math.random() < cfg.burstOnFailChance) {
      if (cardLv >= 3 && !item.pumpSafeUsed) {
        item.pumpSafeUsed = true;
        item.pumpLevel = Math.max(0, curLv - 1);
        this.squishItem(item, 1.22, 0.82);
        this.spawnSparkles(pos.x, pos.y, "#7ce8ff", 16);
        SFX.playClang();
        this.evaluateBoard();
        if (this.callbacks.onSelect) this.callbacks.onSelect(item);
        if (this.callbacks.onBoardChanged) this.callbacks.onBoardChanged();
        return { ok: true, outcome: "protected", level: item.pumpLevel, cost, item };
      }
      item.pumpLevel = 0;
      this.triggerDeflate(item, 1.4);
      this.evaluateBoard();
      if (this.callbacks.onSelect) this.callbacks.onSelect(item);
      if (this.callbacks.onBoardChanged) this.callbacks.onBoardChanged();
      return { ok: true, outcome: "burst", level: 0, cost, item };
    }

    this.squishItem(item, 0.88, 1.14);
    SFX.playShiver();
    return { ok: true, outcome: "hiss", level: curLv, cost, item };
  }

  extractSwallowedItem(slimeUid, swallowIdx, pickToHand = true) {
    if (this.callbacks.isLocked && this.callbacks.isLocked()) return false;
    const slime = this.items.find(i => i.uid === slimeUid);
    if (!slime || !slime.swallowed || swallowIdx < 0 || swallowIdx >= slime.swallowed.length) return false;
    const poppedId = slime.swallowed.splice(swallowIdx, 1)[0];
    const poppedTier = (slime.swallowedTiers && slime.swallowedTiers.length > swallowIdx) ? (slime.swallowedTiers.splice(swallowIdx, 1)[0] || 1) : 1;
    const poppedDef = GAME_DATA.ITEMS[poppedId];
    if (!poppedDef) return false;
    this.squishItem(slime, 1.32, 0.72);
    const pos = this.getItemCenterPx(slime);
    this.spawnSparkles(pos.x, pos.y, poppedDef.color || "#9ee8ff", 10);

    // Try picking directly into user's hand (mouse) or gracefully returning to Gravity Bag (touch/fallback) — NEVER stuck!
    const inst = this.createItemInstance(poppedId, slime.gx, slime.gy, poppedDef.cells, { tier: poppedTier });
    if (pickToHand && !this.dragging) {
      this.dragging = {
        item: inst, isFromShop: false, isBag: false, isTool: false, isTouch: false,
        stickToCursor: true, startedAt: performance.now(), squishVariant: 0,
        origGx: -1, origGy: -1, origRelCells: poppedDef.cells.map(p => [...p]),
        mouseX: this.mouseX || pos.x, mouseY: this.mouseY || pos.y, rawMouseY: this.mouseY || pos.y,
        lastMouseX: this.mouseX || pos.x, lastMouseY: this.mouseY || pos.y, vx: 0, vy: 0
      };
      if (this.callbacks.onDragStateChange) this.callbacks.onDragStateChange(this.dragging);
      SFX.playPickup();
    } else if (!this.tryAutoPlace(poppedId)) {
      if (this.callbacks.onDropToGravityBag) this.callbacks.onDropToGravityBag(inst);
      SFX.playDrop(false, false);
    } else {
      SFX.playDrop(false, false);
    }
    this.evaluateBoard();
    if (this.callbacks.onSelect) this.callbacks.onSelect(slime);
    if (this.callbacks.onBoardChanged) this.callbacks.onBoardChanged();
    return true;
  }

  spitSelectedItem() {
    if (this.selectedUid == null) return false;
    const slime = this.items.find(i => i.uid === this.selectedUid);
    if (!slime || !slime.swallowed || slime.swallowed.length === 0) return false;
    return this.extractSwallowedItem(slime.uid, slime.swallowed.length - 1, false);
  }

  getAdjacentItems(item) {
    const out = new Set();
    for (const [dx, dy] of item.relCells) {
      for (const [ox, oy] of this.ORTHO_DIRS) {
        const nb = this.getItemAtCell(item.gx + dx + ox, item.gy + dy + oy, item.uid);
        if (nb) out.add(nb);
      }
    }
    return [...out];
  }

  squishItem(item, sx = 1.28, sy = 0.72) {
    item.sx = sx;
    item.sy = sy;
  }

  triggerDeflate(item, duration = 2.0) {
    item.deflateTimer = duration;
    item.deflateMax = duration;
    item.sx = 1.44;
    item.sy = 0.40;
    const pos = this.getItemCenterPx(item);
    this.spawnSparkles(pos.x, pos.y, item.def.accent || "#ffffff", 8);
    this.spawnSparkles(pos.x, pos.y, "#ffffff", 6);
    if (typeof SFX !== "undefined" && SFX.playPopDeflate) SFX.playPopDeflate();
  }

  getItemCenterPx(item) {
    let sx = 0, sy = 0;
    for (const [dx, dy] of item.relCells) { sx += item.gx + dx + 0.5; sy += item.gy + dy + 0.5; }
    return {
      x: this.originX + (sx / item.relCells.length) * this.cellSize,
      y: this.originY + (sy / item.relCells.length) * this.cellSize
    };
  }

  // === v10.0 Direct Cast Visuals & Adjacent Support Aura Triggers (Jelly Ripple Resonance Removed!) ===
  fireRecoil(sourceItem, isMegaBurst = false) {
    if (!sourceItem || sourceItem.isFallen) return;
    const srcCenter = this.getItemCenterPx(sourceItem);
    sourceItem.castFlash = 0.55;
    this.squishItem(sourceItem, 1.26, 0.76);

    if (this.waveRings.length < 6) {
      this.waveRings.push({
        x: srcCenter.x, y: srcCenter.y, r: 10, maxR: this.cellSize * (isMegaBurst ? 1.05 : 0.68),
        color: sourceItem.def.accent || "#fff6dc", life: 0.24, maxLife: 0.24
      });
    }

    // Rising Starlight Energy Beams shooting UPWARD from board cells to Battle Arena!
    if (this.starBeams && this.starBeams.length < 18) {
      const cellsToBeam = isMegaBurst ? sourceItem.relCells : [sourceItem.relCells[0]];
      for (const [dx, dy] of cellsToBeam) {
        const bx = this.originX + (sourceItem.gx + dx + 0.5) * this.cellSize;
        const by = this.originY + (sourceItem.gy + dy + 0.5) * this.cellSize;
        this.starBeams.push({
          x: bx, y: by, startY: by,
          color: sourceItem.def.isRainbow ? "#ff99e6" : (sourceItem.def.accent || sourceItem.def.color || "#ffe066"),
          life: isMegaBurst ? 0.62 : 0.44,
          maxLife: isMegaBurst ? 0.62 : 0.44,
          mega: Boolean(isMegaBurst)
        });
      }
    }

    if (this.getUnlockedStage() < 2) return;

    // Direct Adjacent Passive Triggers (Zero hidden hop queues — 100% readable!)
    const hero = this.callbacks.getHero ? this.callbacks.getHero() : null;
    const core = this.callbacks.getCore ? this.callbacks.getCore() : null;
    const equip = this.callbacks.getEquipmentBonuses ? this.callbacks.getEquipmentBonuses() : {};
    const auraMult = 1 + (hero?.id === "hero_bobo" ? 0.30 : 0) + (core?.auraBoost || 0) + (equip.auraBoost || 0);
    const adj = this.getAdjacentItems(sourceItem);

    const getCardLv = this.callbacks.getCardLevel || (() => 1);
    for (const nb of adj) {
      if (!nb.def?.isSlime || nb.isFallen) continue;
      const nbCenter = this.getItemCenterPx(nb);
      const nbLv = getCardLv(nb.defId);
      if (nb.def.adjShieldOnCast) {
        const baseSh = nb.def.adjShieldOnCast + (nbLv >= 3 ? 2 : 0) + (nbLv >= 5 ? 2 : 0);
        const shieldGain = Math.max(1, Math.round(baseSh * auraMult));
        this.squishItem(nb, 1.08, 0.92);
        nb.castFlash = 0.32;
        SFX.playClang();
        if (this.callbacks.onImpulseShield) this.callbacks.onImpulseShield(shieldGain);
        this.spawnSparkles(nbCenter.x, nbCenter.y, "#cceeff", 4);
      }
      if (nb.def.isBubble) {
        const threshold = nbLv >= 3 ? Math.max(2, (nb.def.adjBubbleThreshold || 3) - 1) : (nb.def.adjBubbleThreshold || 3);
        nb.bubbleCharge = (nb.bubbleCharge || 0) + 1;
        this.squishItem(nb, 1.24, 0.8);
        nb.castFlash = 0.34;
        if (nb.bubbleCharge >= threshold) {
          nb.bubbleCharge = 0;
          if (this.callbacks.onBubbleBurst) this.callbacks.onBubbleBurst(nbLv >= 5);
          this.spawnSparkles(nbCenter.x, nbCenter.y, "#e4b3ff", nbLv >= 5 ? 18 : 12);
        }
      }
    }
  }

  processImpulse() {
    // Deprecated in v10.0 (Jelly Ripple Resonance removed in favor of direct Adjacent Passive Auras).
  }

  evaluateBoard(metaBonuses = {}, activeCore = null) {
    this.colorBleedSeams = [];
    this.synergyLinks = [];
    this.hoveredSeam = null;
    this.hoveredBelly = null;
    this.emptyHighlightCells = [];
    const core = activeCore || (this.callbacks.getCore ? this.callbacks.getCore() : null);
    const hero = this.callbacks.getHero ? this.callbacks.getHero() : null;
    const meta = this.callbacks.getMetaBonuses ? this.callbacks.getMetaBonuses() : metaBonuses;
    const equip = this.callbacks.getEquipmentBonuses ? this.callbacks.getEquipmentBonuses() : {};
    const getCardLv = this.callbacks.getCardLevel || (() => 1);

    let cloverLuck = 0, cloverCrit = equip.crit || 0, heroAtkBonus = equip.atk || 0;
    let heroShieldStart = equip.startShield || 0, staminaHpBonus = equip.maxHp || 0;
    let reflectProjectiles = Boolean(equip.reflectBonus);
    let heroEnchantElement = null;
    // v12.0 Hero-Only Arsenal & Armor Loadout
    const heroWeapons = [];
    let heroHpBonus = 0, heroAspdBonus = 0, heroDmgReduction = 0, heroThorns = 0;
    let heroTauntBonus = 0, heroRegenShield = 0, heroDodge = 0, teamGearHaste = 0;
    let heroMagnet = false, heroWakeDeflate = 0, heroStun = 0;
    const isGreenMaster = hero?.id === "hero_green";
    const greenWeaponMult = isGreenMaster ? 1.25 : 1.0;
    if (isGreenMaster) heroAspdBonus += 0.10;

    let emptyUnlockedCount = 0;
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (this.grid[r][c].unlocked && !this.getItemAtCell(c, r)) emptyUnlockedCount++;
      }
    }

    const rowEmptyBoost = new Map();
    const colEmptyBoost = new Map();
    const highlightSet = new Set();
    for (const item of this.items) {
      if (!item.def.isEmptyRelic) continue;
      let emptyAdj = 0;
      for (let ox = -1; ox <= 1; ox++) {
        for (let oy = -1; oy <= 1; oy++) {
          if (ox === 0 && oy === 0) continue;
          const nx = item.gx + ox, ny = item.gy + oy;
          if (nx >= 0 && nx < this.cols && ny >= 0 && ny < this.rows && this.grid[ny][nx].unlocked && !this.getItemAtCell(nx, ny)) {
            emptyAdj++;
            highlightSet.add(`${nx},${ny}`);
          }
        }
      }
      if (emptyAdj > 0) {
        const chimeScale = this.getGearTierScale(item.tier || 1);
        rowEmptyBoost.set(item.gy, (rowEmptyBoost.get(item.gy) || 0) + emptyAdj * chimeScale);
        colEmptyBoost.set(item.gx, (colEmptyBoost.get(item.gx) || 0) + emptyAdj * chimeScale);
      }
    }
    this.emptyHighlightCells = [...highlightSet].map(k => k.split(",").map(Number));

    for (const item of this.items) {
      const gScale = (item.def.heroGear || item.def.category === "item") ? this.getGearTierScale(item.tier || 1) : 1;
      if (item.def.luckBonus) cloverLuck += item.def.luckBonus * gScale;
      if (item.def.critAll) cloverCrit += item.def.critAll * gScale;
      if (item.def.teamCritBonus) cloverCrit += item.def.teamCritBonus * (item.tier >= 3 ? 1.5 : item.tier === 2 ? 1.25 : 1);
      if (item.def.heroAtkBonus) heroAtkBonus += Math.round(item.def.heroAtkBonus * gScale * (item.def.gearSlot === "weapon" ? greenWeaponMult : 1));
      if (item.def.emptySpaceDmgBonus) heroAtkBonus += Math.round(Math.min(12, emptyUnlockedCount) * item.def.emptySpaceDmgBonus * 22 * gScale);
      if (item.def.heroShieldStart) heroShieldStart += Math.round(item.def.heroShieldStart * gScale);
      if (item.def.heroHpBonus) heroHpBonus += Math.round(item.def.heroHpBonus * gScale);
      if (item.def.heroAspdBonus) heroAspdBonus += item.def.heroAspdBonus * (item.tier >= 3 ? 1.35 : item.tier === 2 ? 1.18 : 1);
      if (item.def.heroDmgReduction) heroDmgReduction += item.def.heroDmgReduction * (item.tier >= 3 ? 1.25 : item.tier === 2 ? 1.12 : 1);
      if (item.def.heroThorns) heroThorns += item.def.heroThorns * (item.tier >= 3 ? 1.3 : item.tier === 2 ? 1.15 : 1);
      if (item.def.heroTauntBonus) heroTauntBonus += item.def.heroTauntBonus;
      if (item.def.heroRegenShield) heroRegenShield += Math.round(item.def.heroRegenShield * gScale);
      if (item.def.heroDodge) heroDodge += item.def.heroDodge;
      if (item.def.teamHasteBonus) teamGearHaste += item.def.teamHasteBonus;
      if (item.def.heroMagnet) heroMagnet = true;
      if (item.def.heroWakeDeflate) heroWakeDeflate += item.def.heroWakeDeflate;
      if (item.def.heroStun) heroStun = Math.max(heroStun, item.def.heroStun);
      if (item.def.reflectProjectiles || item.def.heroReflectProj) reflectProjectiles = true;
      if (item.def.heroGear && item.def.gearSlot === "weapon") {
        heroWeapons.push({ ...item.def, _tier: item.tier || 1, _tierScale: gScale });
      }
      for (const swId of item.swallowed) {
        const swDef = GAME_DATA.ITEMS[swId];
        if (!swDef) continue;
        if (swDef.luckBonus) cloverLuck += swDef.luckBonus;
        if (swDef.critAll) cloverCrit += swDef.critAll;
      }
    }
    staminaHpBonus += heroHpBonus;
    heroDmgReduction = Math.min(0.55, heroDmgReduction);
    heroDodge = Math.min(0.42, heroDodge);
    const heroLoadout = {
      weapons: heroWeapons,
      rangedWeapon: heroWeapons.find(w => w.weaponStyle === "ranged") || null,
      midWeapon: heroWeapons.find(w => w.weaponStyle === "mid") || null,
      meleeWeapon: heroWeapons.find(w => w.weaponStyle === "melee") || null,
      atkBonus: heroAtkBonus,
      aspdBonus: heroAspdBonus,
      dmgReduction: heroDmgReduction,
      thorns: heroThorns,
      tauntBonus: heroTauntBonus,
      regenShield: heroRegenShield,
      dodge: heroDodge,
      magnet: heroMagnet,
      wakeDeflate: heroWakeDeflate,
      stun: heroStun,
      reflectProjectiles,
      ignite: this.items.some(i => i.def?.heroIgnite),
      bleed: this.items.some(i => i.def?.heroBleed),
      teamHasteBonus: teamGearHaste
    };

    // Idea B: Compute Watercolor Color-Bleed Seams along shared edges between touching Slimes!
    const seenEdge = new Set();
    const bleedMap = new Map(); // uid -> Set of reaction kinds
    for (const item of this.items) {
      if (!item.def.isSlime) continue;
      for (const [dx, dy] of item.relCells) {
        const cx = item.gx + dx, cy = item.gy + dy;
        for (const [ox, oy] of [[1, 0], [0, 1]]) {
          const nx = cx + ox, ny = cy + oy;
          const nb = this.getItemAtCell(nx, ny, item.uid);
          if (!nb || !nb.def.isSlime) continue;
          const elA = item.def.isRainbow ? "rainbow" : item.def.element;
          const elB = nb.def.isRainbow ? "rainbow" : nb.def.element;
          const react = this.getColorBleedReaction(elA, elB);
          if (!react) continue;
          const ek = `${cx},${cy}-${nx},${ny}`;
          if (seenEdge.has(ek)) continue;
          seenEdge.add(ek);
          const x1 = this.originX + (ox === 1 ? (cx + 1) : cx) * this.cellSize;
          const y1 = this.originY + (oy === 1 ? (cy + 1) : cy) * this.cellSize;
          const x2 = x1 + (ox === 1 ? 0 : this.cellSize);
          const y2 = y1 + (oy === 1 ? 0 : this.cellSize);
          const metaB = this.getColorBleedMeta(react.kind);
          const gx1 = ox === 1 ? (cx + 1) : cx;
          const gy1 = oy === 1 ? (cy + 1) : cy;
          const gx2 = gx1 + (ox === 1 ? 0 : 1);
          const gy2 = gy1 + (oy === 1 ? 0 : 1);
          this.colorBleedSeams.push({
            linkType: "bleed",
            gx1, gy1, gx2, gy2,
            x1, y1, x2, y2,
            mx: (x1 + x2) * 0.5, my: (y1 + y2) * 0.5,
            mixColor: react.mixColor, kind: react.kind, icon: react.icon,
            itemA: item, itemB: nb,
            title: metaB.title, desc: metaB.desc
          });
          if (!bleedMap.has(item.uid)) bleedMap.set(item.uid, new Set());
          if (!bleedMap.has(nb.uid)) bleedMap.set(nb.uid, new Set());
          bleedMap.get(item.uid).add(react.kind);
          bleedMap.get(nb.uid).add(react.kind);
        }
      }
    }

    // v12.5 Compute Support Gem & Support Aura Rune-Links between adjacent items!
    const seenSynergyPair = new Set();
    const auraMultPreview = 1 + (hero?.id === "hero_bobo" ? 0.30 : 0) + (core?.auraBoost || 0) + (equip.auraBoost || 0) + (meta.synergyPower || 0) * 0.45;
    for (const item of this.items) {
      const isGem = Boolean(item.def.isMorphGem && item.def.morphType);
      const isSupAura = Boolean(item.def.adjHasteBonus || item.def.adjShieldOnCast || item.def.isBubble);
      if (!isGem && !isSupAura) continue;
      for (const [dx, dy] of item.relCells) {
        const cx = item.gx + dx, cy = item.gy + dy;
        for (const [ox, oy] of this.ORTHO_DIRS) {
          const nx = cx + ox, ny = cy + oy;
          const nb = this.getItemAtCell(nx, ny, item.uid);
          if (!nb || !nb.def.isSlime || nb.def.category !== "active") continue;
          const pairKey = `${item.uid}->${nb.uid}`;
          if (seenSynergyPair.has(pairKey)) continue;
          seenSynergyPair.add(pairKey);
          const gx1 = ox === 1 ? (cx + 1) : cx;
          const gy1 = oy === 1 ? (cy + 1) : cy;
          const gx2 = gx1 + (ox !== 0 ? 0 : 1);
          const gy2 = gy1 + (oy !== 0 ? 0 : 1);
          const x1 = this.originX + gx1 * this.cellSize;
          const y1 = this.originY + gy1 * this.cellSize;
          const x2 = this.originX + gx2 * this.cellSize;
          const y2 = this.originY + gy2 * this.cellSize;
          const mx = (x1 + x2) * 0.5;
          const my = (y1 + y2) * 0.5;
          if (isGem) {
            const gTier = item.tier || 1;
            const gBadge = gTier >= 3 ? "👑" : gTier === 2 ? "★" : "";
            this.synergyLinks.push({
              linkType: "gem",
              gx1, gy1, gx2, gy2,
              x1, y1, x2, y2, mx, my,
              color: item.def.color || "#9b7cff",
              accent: item.def.accent || "#ffffff",
              icon: this.getItemIconGlyph(item.defId),
              fromItem: item, toItem: nb,
              title: `${this.getItemIconGlyph(item.defId)} ${gBadge}${item.def.name} 連線`,
              desc: this.getMorphGemShortDesc(item.def.morphType, gTier)
            });
          } else {
            const nbLv = getCardLv(item.defId);
            const parts = [];
            if (item.def.adjHasteBonus) {
              const baseH = (item.defId === "slime_pudding" && nbLv >= 5) ? 0.30 : (item.defId === "slime_rainbow_1" && nbLv >= 3) ? 0.20 : item.def.adjHasteBonus;
              parts.push(`充能加速 +${Math.round(baseH * auraMultPreview * 100)}%`);
              if (item.defId === "slime_pudding" && nbLv >= 3) parts.push("漏氣恢復縮短 35%");
            }
            if (item.def.adjShieldOnCast) {
              const sh = nbLv >= 3 ? 6 : 4;
              parts.push(`施法賦予主角 +${sh} 護盾${nbLv >= 5 ? "、壓力增傷 +15%" : ""}`);
            }
            if (item.def.isBubble) {
              const th = nbLv >= 3 ? Math.max(2, (item.def.adjBubbleThreshold || 3) - 1) : (item.def.adjBubbleThreshold || 3);
              parts.push(`每施法 ${th} 次觸發全場紫波治療與傷害`);
            }
            this.synergyLinks.push({
              linkType: "aura",
              gx1, gy1, gx2, gy2,
              x1, y1, x2, y2, mx, my,
              color: item.def.color || "#ffd166",
              accent: item.def.accent || "#fff7d6",
              icon: this.getItemIconGlyph(item.defId),
              fromItem: item, toItem: nb,
              title: `${this.getItemIconGlyph(item.defId)} ${item.def.name} 光環`,
              desc: parts.join("；") || "相鄰光環增益"
            });
          }
        }
      }
    }

    for (const item of this.items) {
      item.shapeInfo = this.classifyShape(item.relCells);
      item.mood = "neutral";
      item.moodReasons = [];
      item.effectiveRigidity = item.def.baseRigidity || "jelly";
      item.bleedKinds = [...(bleedMap.get(item.uid) || [])];

      const adj = this.getAdjacentItems(item);

      let onHaste = false, onStamina = false, onPressureBag = false;
      for (const [dx, dy] of item.relCells) {
        const tile = this.grid[item.gy + dy]?.[item.gx + dx];
        if (tile?.bagType === "haste") onHaste = true;
        if (tile?.bagType === "stamina") onStamina = true;
        if (tile?.bagType === "pressure") onPressureBag = true;
      }
      if (onStamina) staminaHpBonus += 18;

      if (item.def.isSlime) {
        if (this.getUnlockedStage() < 2) {
          item.pressure = 0;
        } else {
          let hardPressSides = 0;
          for (const [dx, dy] of item.relCells) {
            for (const [ox, oy] of this.ORTHO_DIRS) {
              const nx = item.gx + dx + ox, ny = item.gy + dy + oy;
              if (item.relCells.some(([sx, sy]) => item.gx + sx === nx && item.gy + sy === ny)) continue;
              const isOuterBorder = nx < 0 || nx >= this.cols || ny < 0 || ny >= this.rows;
              const isLockedInterior = !isOuterBorder && !this.grid[ny][nx].unlocked;
              const nb = (isOuterBorder || isLockedInterior) ? null : this.getItemAtCell(nx, ny, item.uid);
              if (isOuterBorder || nb?.def.isHard || nb?.effectiveRigidity === "rigid") hardPressSides++;
            }
          }
          const pressPerSide = hero?.id === "hero_ding" ? 15 : 8;
          const chiliPress = item.swallowed.filter(id => id === "item_chili").length * 32;
          item.pressure = Math.min(100, item.shapeInfo.shapePressure + Math.min(44, hardPressSides * pressPerSide) + (onPressureBag ? 22 : 0) + chiliPress);
        }
        if (item.pressure >= 75) item.mood = "pressured";
        else if (item.pressure >= 35 || item.bleedKinds.length > 0 || item.swallowed.length > 0 || item.isHybrid) item.mood = "happy";
      }

      if (item.def.category === "active") {
        const morphs = new Set();
        const morphTiers = new Map();
        const recordMorph = (mType, tierVal) => {
          morphs.add(mType);
          morphTiers.set(mType, Math.max(morphTiers.get(mType) || 1, tierVal || 1));
        };
        for (const nb of adj) if (nb.def.isMorphGem && nb.def.morphType) recordMorph(nb.def.morphType, nb.tier || 1);
        item.swallowed.forEach((swId, swIdx) => {
          const swDef = GAME_DATA.ITEMS[swId];
          const swTier = item.swallowedTiers?.[swIdx] || 1;
          if (swDef?.isMorphGem && swDef.morphType) recordMorph(swDef.morphType, swTier);
        });

        let chimeEmpty = 0;
        const checkedRows = new Set(), checkedCols = new Set();
        for (const [dx, dy] of item.relCells) {
          const r = item.gy + dy, c = item.gx + dx;
          if (!checkedRows.has(r)) { checkedRows.add(r); chimeEmpty += rowEmptyBoost.get(r) || 0; }
          if (!checkedCols.has(c)) { checkedCols.add(c); chimeEmpty += colEmptyBoost.get(c) || 0; }
        }
        const chimeDmgBonus = chimeEmpty * 0.14;
        const chimeHaste = Math.min(0.45, chimeEmpty * 0.08);

        let cloudDmgBonus = 0, cloudAoeBonus = 0;
        if (item.def.emptySpaceScaling || item.evolvedRecipeId === "recipe_storm_cloud" || item.evolvedRecipeId === "recipe_typhoon_king") {
          const cappedEmpty = Math.min(12, emptyUnlockedCount);
          cloudDmgBonus = cappedEmpty * 0.10;
          cloudAoeBonus = cappedEmpty * 4;
        }

        const bleedDmgBonus = item.bleedKinds.includes("steam") ? 0.16 : (item.bleedKinds.length > 0 ? 0.08 : 0);
        const bleedHeal = item.bleedKinds.includes("caramel") ? 5 : 0;
        const bleedProj = item.bleedKinds.includes("prism") ? 1 : 0;
        const bleedSlow = item.bleedKinds.includes("steam") ? 0.35 : 0;
        const bleedChains = item.bleedKinds.includes("superconduct") ? 2 : 0;

        const cardLv = getCardLv(item.defId);
        const cardLvBonus = (cardLv - 1) * 0.08;
        const volScale = 0.56 + item.volume * 0.13;
        const shapeDmgBonus = item.shapeInfo.type === "beam" ? 0.24 : item.shapeInfo.type === "bent" ? 0.16 : 0;
        const blockHpBonus = item.shapeInfo.type === "block" ? 0.25 : 0;
        const pressDmg = item.pressure * (0.0048 + ((core?.pressureDmgBonus || 0) + (equip.pressureBonus || 0)) * 0.003);
        const hybridBonus = item.isHybrid ? (0.22 + (meta.synthMastery || 0)) : 0;

        let swDmg = 0, swHeal = 0, swCrit = 0, hasSword = false;
        const coreSwBonus = core?.swallowDmgBonus || 0;
        const greenSwBonus = hero?.id === "hero_green" ? 0.12 : 0;
        item.swallowed.forEach((swId, swIdx) => {
          const swScale = this.getGearTierScale(item.swallowedTiers?.[swIdx] || 1);
          swDmg += coreSwBonus + greenSwBonus;
          if (swId === "item_sword") { swDmg += (0.22 + (hero?.id === "hero_green" ? 0.16 : 0)) * swScale; hasSword = true; }
          if (swId === "item_chili") swDmg += 0.26 * swScale;
          if (swId === "item_onigiri") swHeal += Math.round(4 * swScale);
          if (swId === "item_clover") swCrit += 0.20 * swScale;
        });

        let evoDmg = 0, evoHeal = 0, evoSlow = 0, evoChains = 0, evoAoeMult = 1.0;
        if (item.evolvedRecipeId === "recipe_flame_blade") evoDmg = 0.18;
        else if (item.evolvedRecipeId === "recipe_feast_jelly") evoHeal = 10;
        else if (item.evolvedRecipeId === "recipe_prism_frost") { evoDmg = 0.25; evoSlow = 0.55; }
        else if (item.evolvedRecipeId === "recipe_steam_burst") { evoDmg = 0.40; evoSlow = 0.50; }
        else if (item.evolvedRecipeId === "recipe_thunder_pinball") { evoDmg = 0.25; evoChains = 2; }
        else if (item.evolvedRecipeId === "recipe_swamp_singularity") { evoDmg = 0.25; evoAoeMult = 1.2; }
        else if (item.evolvedRecipeId === "recipe_storm_cloud") { evoDmg = 0.30; evoChains = 3; }
        else if (item.evolvedRecipeId === "recipe_typhoon_king") { evoDmg = 0.50; evoSlow = 0.55; evoChains = 4; evoAoeMult = 1.25; }
        else if (item.evolvedRecipeId === "recipe_forge_titan") { evoDmg = 0.55; evoAoeMult = 1.2; }
        else if (item.evolvedRecipeId === "recipe_abundance_queen") { evoDmg = 0.25; evoHeal = 18; evoAoeMult = 1.25; }
        else if (item.evolvedRecipeId === "recipe_void_prism") { evoDmg = 0.45; evoAoeMult = 1.2; }
        else if (item.evolvedRecipeId === "recipe_perpetual_pinball") { evoDmg = 0.40; evoChains = 3; }

        // Support Gem Modifiers & Trade-offs (v5.4 scaled by Support Gem Tier 1/2/3!)
        const getGemCfg = (mType) => (GAME_DATA.TIER_CONFIG && GAME_DATA.TIER_CONFIG[morphTiers.get(mType) || 1]) || { gemPowerMult: 1.0, gemPenaltyMult: 1.0 };
        let gemDmgMult = 1.0, gemCdMult = 1.0, gemAoeMult = 1.0;
        if (morphs.has("conc_aoe")) { const g = getGemCfg("conc_aoe"); gemDmgMult *= (1 + 0.45 * g.gemPowerMult); gemAoeMult *= (1 - 0.35 * g.gemPenaltyMult); }
        if (morphs.has("inc_aoe")) { const g = getGemCfg("inc_aoe"); gemAoeMult *= (1 + 0.55 * g.gemPowerMult); gemCdMult *= (1 + 0.12 * g.gemPenaltyMult); }
        if (morphs.has("chain")) { const g = getGemCfg("chain"); gemDmgMult *= (1 - 0.12 * g.gemPenaltyMult); }
        if (morphs.has("echo")) { const g = getGemCfg("echo"); gemCdMult *= (1 + 0.18 * g.gemPenaltyMult); }
        if (morphs.has("leech")) { const g = getGemCfg("leech"); gemCdMult *= (1 + 0.10 * g.gemPenaltyMult); }
        if (morphs.has("homing")) { const g = getGemCfg("homing"); gemDmgMult *= (1 - 0.10 * g.gemPenaltyMult); }
        if (morphs.has("haste")) { const g = getGemCfg("haste"); gemCdMult *= Math.max(0.55, 1 - 0.28 * g.gemPowerMult); gemDmgMult *= (1 - 0.15 * g.gemPenaltyMult); }

        // v5.4 Tier Multiplier + v12.0 True Evolution Tree Transformative Upgrades!
        const tierCfg = (GAME_DATA.TIER_CONFIG && GAME_DATA.TIER_CONFIG[item.tier || 1]) || { dmgMult: 1.0, hpMult: 1.0, extraProj: 0 };
        const evoStage = (!item.evolvedRecipeId && (item.tier || 1) >= 2) ? (GAME_DATA.EVOLUTION_TREES?.[item.defId]?.[item.tier] || null) : null;
        if (evoStage) {
          item.evolvedName = evoStage.name;
          item.evolvedIcon = evoStage.icon;
          item.evoVisualStyle = evoStage.visualStyle;
          item.evoColor = evoStage.color;
          item.evoAccent = evoStage.accent;
        }
        const effTierDmgMult = evoStage?.dmgMult || tierCfg.dmgMult || 1.0;
        const effTierHpMult = evoStage?.hpMult || tierCfg.hpMult || 1.0;

        // A3: Full-Belly Overgrowth (吞滿 ≥ 2 件) & B5: Shiny Slime Mutation (閃光變異)
        item.isFullBelly = item.swallowed && item.swallowed.length >= 2;
        const fullBellyDmg = item.isFullBelly ? 0.20 : 0;
        const shinyDmg = item.isShiny ? 0.25 : 0;
        const shinyHp = item.isShiny ? 0.20 : 0;

        // v10.0 Direct Adjacent Passive Auras + v11.5 Support Lv.3/Lv.5 Milestones
        const auraMult = 1 + (hero?.id === "hero_bobo" ? 0.30 : 0) + (core?.auraBoost || 0) + (equip.auraBoost || 0) + (meta.synergyPower || 0) * 0.45;
        let adjAuraHaste = 0;
        let adjMetalCount = 0;
        let adjBubbleCount = 0;
        let deflateMult = 1.0;
        let adjMetalPressBonus = 0;
        for (const nb of adj) {
          const nbLv = getCardLv(nb.defId);
          if (nb.def?.adjHasteBonus) {
            let h = nb.def.adjHasteBonus;
            if (nb.defId === "slime_pudding" && nbLv >= 5) h = 0.30;
            else if (nb.defId === "slime_rainbow_1" && nbLv >= 3) h = 0.20;
            adjAuraHaste += h * auraMult;
          }
          if (nb.defId === "slime_pudding" && nbLv >= 3) deflateMult = Math.min(deflateMult, 0.65);
          if (nb.def?.adjShieldOnCast) {
            adjMetalCount++;
            if (nbLv >= 5) adjMetalPressBonus += 0.15;
          }
          if (nb.def?.isBubble) adjBubbleCount++;
        }
        adjAuraHaste = Math.min(0.95, adjAuraHaste);
        let gearHaste = teamGearHaste;
        (item.swallowed || []).forEach((id, idx) => {
          if (id === "item_gear") gearHaste += 0.18 * this.getGearTierScale(item.swallowedTiers?.[idx] || 1);
        });

        // v11.5 Card Lv.3 / Lv.5 Mechanical Milestones + Jelly Pump Multiplier!
        let msDmg = 0, msAoeMult = 1.0, msProj = 0, msChains = 0, msBounces = 0, msHeal = 0, msSlow = 0, msCdMult = 1.0, msKbMult = 1.0;
        let msCastShield = 0, msGroundingDur = 3.5, msAcidVuln = 0.25, msHasLavaPool = false, msBleedMult = 1.0;
        let msFrozenCrit = 0, msShieldBreak = false, msPinballNova = false, msTeamCharge = 0, msEmptyHaste = 0;
        if (cardLv >= 3) {
          if (item.defId === "slime_fire_4") { msHasLavaPool = true; }
          else if (item.defId === "slime_frost_4") { msAoeMult *= 1.25; msGroundingDur = 5.0; }
          else if (item.defId === "slime_acid_4") { msAcidVuln = 0.40; msDmg += 0.25; }
          else if (item.defId === "slime_vortex_4") { msAoeMult *= 1.30; msGroundingDur = 5.0; }
          else if (item.defId === "slime_orbit_2") { msProj += 1; }
          else if (item.defId === "slime_pinball_2") { msBounces += 2; msKbMult *= 1.35; }
          else if (item.defId === "slime_leaf_2") { msHeal += Math.round((item.def.heal || 10) * 0.25); msCastShield += 8; }
          else if (item.defId === "slime_volt_1") { msChains += 2; }
          else if (item.defId === "slime_cloud_2") { msEmptyHaste = Math.min(12, emptyUnlockedCount) * 0.05; }
          else if (item.defId === "slime_rainbow_1") { msChains += 2; }
          else if (item.defId === "slime_honey_2") { msAoeMult *= 1.25; msSlow += 0.12; msHeal += 4; }
          else if (item.defId === "slime_magma_3") { msAoeMult *= 1.30; msKbMult *= 1.30; msShieldBreak = true; }
          else if (item.defId === "slime_crystal_2") { msBounces += 2; }
        }
        if (cardLv >= 5) {
          if (item.defId === "slime_fire_4") { msProj += 1; msBleedMult = 1.35; }
          else if (item.defId === "slime_frost_4") { msProj += 1; msFrozenCrit = 0.25; }
          else if (item.defId === "slime_acid_4") { msAoeMult *= 1.30; msHeal += 8; }
          else if (item.defId === "slime_vortex_4") { msDmg += 0.30; msShieldBreak = true; }
          else if (item.defId === "slime_orbit_2") { msCastShield += 6; }
          else if (item.defId === "slime_pinball_2") { msBounces += 1; msPinballNova = true; }
          else if (item.defId === "slime_leaf_2") { msTeamCharge = 0.12; }
          else if (item.defId === "slime_volt_1") { msCastShield += 5; msCdMult *= 0.88; }
          else if (item.defId === "slime_cloud_2") { msProj += 1; }
          else if (item.defId === "slime_rainbow_1") { msProj += 1; msHeal += (item.def.heal || 6); msBleedMult = 1.45; }
          else if (item.defId === "slime_honey_2") { msHeal += 6; msCastShield += 5; }
          else if (item.defId === "slime_magma_3") { msProj += 2; }
          else if (item.defId === "slime_crystal_2") { msProj += 1; }
        }

        // Apply Evolution Stage mechanical breakthroughs
        if (evoStage) {
          if (evoStage.aoeMult) msAoeMult *= evoStage.aoeMult;
          if (evoStage.projAdd) msProj += evoStage.projAdd;
          if (evoStage.chainsAdd) msChains += evoStage.chainsAdd;
          if (evoStage.bouncesAdd) msBounces += evoStage.bouncesAdd;
          if (evoStage.healAdd) msHeal += evoStage.healAdd;
          if (evoStage.slowAdd) msSlow += evoStage.slowAdd;
          if (evoStage.castShield) msCastShield += evoStage.castShield;
          if (evoStage.teamCharge) msTeamCharge += evoStage.teamCharge;
          if (evoStage.groundingDur) msGroundingDur = Math.max(msGroundingDur, evoStage.groundingDur);
          if (evoStage.acidVuln) msAcidVuln = Math.max(msAcidVuln, evoStage.acidVuln);
          if (evoStage.lavaPool) msHasLavaPool = true;
          if (evoStage.shieldBreak) msShieldBreak = true;
          if (evoStage.pinballNova) msPinballNova = true;
        }

        const pumpDmgMult = 1 + (item.pumpLevel || 0) * (GAME_DATA.PUMP_CONFIG?.dmgPerLevel || 0.18);
        const totalMult = (1.0 + (meta.synergyPower || 0) + (equip.slimeDmgPct || 0) + cardLvBonus + shapeDmgBonus + pressDmg + adjMetalPressBonus + hybridBonus + swDmg + evoDmg + chimeDmgBonus + cloudDmgBonus + bleedDmgBonus + fullBellyDmg + shinyDmg + msDmg) * gemDmgMult * effTierDmgMult * pumpDmgMult;
        const baseCd = (item.def.cooldown || 2.1) * (onHaste ? 0.8 : 1.0) * (1 - chimeHaste) * (item.volume <= 1 ? 0.84 : item.volume === 2 ? 0.92 : 1.0) * gemCdMult * msCdMult;
        const cd = baseCd / (1 + adjAuraHaste + gearHaste + msEmptyHaste + (core?.baseHaste || 0));
        const slimeHpMult = (1.0 + (meta.slimeHpPct || 0) + (equip.slimeHpPct || 0) + (hero?.id === "hero_bobo" ? 0.25 : 0) + blockHpBonus + cardLvBonus * 0.5 + shinyHp) * effTierHpMult;
        const maxHp = Math.round(((item.def.baseHp || 75) * (0.72 + item.volume * 0.14) + (onStamina ? 20 : 0)) * slimeHpMult);

        // v8.5 & v10.0 Determine effective attackStyle & Anti-Air capability
        const rangedMorphSet = ["meteor", "boomerang", "spiral", "beam_conv", "turret", "mine"];
        const antiAirMorphSet = ["homing", "meteor", "beam_conv", "turret", "orbit", "spiral"];
        const hasRangedMorph = [...morphs].some(m => rangedMorphSet.includes(m));
        const hasAntiAirMorph = [...morphs].some(m => antiAirMorphSet.includes(m));
        const baseStyle = item.def.attackStyle || "melee";
        const effectiveAttackStyle = (baseStyle === "ranged" || item.shapeInfo.type === "beam" || hasRangedMorph) ? "ranged" : "melee";
        const canHitAir = Boolean(item.def.canHitAir || effectiveAttackStyle === "ranged" || hasAntiAirMorph || item.def.isRainbow);

        // v12.5 Concise Structured Modifier Breakdown for ultra-readable Tooltips!
        const modifierNotes = [];
        if (evoStage) {
          modifierNotes.push({ icon: evoStage.icon || "👑", text: `進化技能：${evoStage.skillTag || evoStage.name}` });
        } else if (item.evolvedRecipeId) {
          const rec = (GAME_DATA.RECIPES || []).find(r => r.id === item.evolvedRecipeId);
          if (rec) modifierNotes.push({ icon: rec.icon || "✨", text: `專屬進化：${rec.name}` });
        }
        if (cardLv >= 3) {
          const m3 = GAME_DATA.CARD_MILESTONES?.[item.defId]?.[3];
          if (m3) modifierNotes.push({ icon: m3.icon || "✨", text: `Lv.3【${m3.title}】` });
        }
        if (cardLv >= 5) {
          const m5 = GAME_DATA.CARD_MILESTONES?.[item.defId]?.[5];
          if (m5) modifierNotes.push({ icon: m5.icon || "✦", text: `Lv.5【${m5.title}】` });
        }
        item.swallowed.forEach((swId, swIdx) => {
          const swDef = GAME_DATA.ITEMS[swId];
          if (!swDef) return;
          const swTier = item.swallowedTiers?.[swIdx] || 1;
          const swScale = this.getGearTierScale(swTier);
          const swPrefix = swTier >= 3 ? "👑" : swTier === 2 ? "★" : "";
          let swEff = "";
          if (swDef.isMorphGem && swDef.morphType) swEff = this.getMorphGemShortDesc(swDef.morphType, swTier);
          else if (swId === "item_chili") swEff = `壓力 +32、傷害 +${Math.round(26 * swScale)}%`;
          else if (swId === "item_gear") swEff = `充能加速 +${Math.round(18 * swScale)}%`;
          else if (swId === "item_onigiri") swEff = `施法額外回血 +${Math.round(4 * swScale)}`;
          else if (swId === "item_clover") swEff = `暴擊 +${Math.round(20 * swScale)}%、全隊幸運`;
          else if (swId === "item_sword") swEff = `傷害 +${Math.round(22 * swScale)}%＋劍氣`;
          else swEff = "肚內強化生效";
          modifierNotes.push({ icon: "🫧", text: `肚內【${swPrefix}${swDef.name}】：${swEff}` });
        });
        const seenAdjGemIds = new Set();
        for (const nb of adj) {
          if (nb.def?.isMorphGem && nb.def.morphType && !seenAdjGemIds.has(nb.uid)) {
            seenAdjGemIds.add(nb.uid);
            const gBadge = (nb.tier || 1) >= 3 ? "👑" : (nb.tier || 1) === 2 ? "★" : "";
            modifierNotes.push({ icon: "💎", text: `鄰接【${gBadge}${nb.def.name}】：${this.getMorphGemShortDesc(nb.def.morphType, nb.tier || 1)}` });
          }
        }
        for (const bk of item.bleedKinds) {
          const bm = this.getColorBleedMeta(bk);
          modifierNotes.push({ icon: "🎨", text: `混色【${bm.icon} ${bm.title.split("（")[0]}】：${bm.desc.replace(/。$/, "")}` });
        }
        if (adjAuraHaste > 0) modifierNotes.push({ icon: "🍮", text: `光環充能加速 +${Math.round(adjAuraHaste * 100)}%` });
        if (adjMetalCount > 0) modifierNotes.push({ icon: "⚪", text: `水銀庇護 ×${adjMetalCount}：施法賦予主角護盾` });
        if (adjBubbleCount > 0) modifierNotes.push({ icon: "🫧", text: `泡泡共振 ×${adjBubbleCount}：累計施法爆紫波` });
        if (chimeEmpty > 0) modifierNotes.push({ icon: "🎐", text: `風鈴留白 ×${chimeEmpty}：傷害 +${Math.round(chimeDmgBonus * 100)}%` });
        if ((item.pumpLevel || 0) > 0) modifierNotes.push({ icon: "🎈", text: `打氣 +${item.pumpLevel}：傷害 +${Math.round(item.pumpLevel * (GAME_DATA.PUMP_CONFIG?.dmgPerLevel || 0.18) * 100)}%` });
        if (item.isFullBelly) modifierNotes.push({ icon: "😋", text: "飽足爆發：傷害 +20% · 擊退 +45%" });
        if (item.isShiny) modifierNotes.push({ icon: "✨", text: "閃光變異：傷害 +25% · 生命 +20%" });

        item.computed = {
          finalDamage: Math.max(4, Math.round((item.def.damage || 12) * volScale * totalMult)),
          maxHp,
          cardLv,
          tier: item.tier || 1,
          pumpLevel: item.pumpLevel || 0,
          deflateMult,
          castShield: msCastShield,
          groundingDur: msGroundingDur,
          acidVuln: msAcidVuln,
          hasLavaPool: msHasLavaPool,
          bleedMult: msBleedMult,
          frozenCrit: msFrozenCrit,
          shieldBreak: msShieldBreak,
          pinballNova: msPinballNova,
          teamCharge: msTeamCharge,
          evoStage,
          tankDR: evoStage?.tankDR || 0,
          thornsPct: evoStage?.thornsPct || 0,
          evoStunDur: evoStage?.stunDur || 0,
          evoMeteorCount: evoStage?.meteorCount || 0,
          evoBlizzard: Boolean(evoStage?.blizzard),
          evoShatterIce: Boolean(evoStage?.shatterIce),
          evoReviveOnce: Boolean(evoStage?.reviveOnce),
          cooldown: Math.max(0.50, cd),
          attackStyle: effectiveAttackStyle,
          baseAttackStyle: baseStyle,
          canHitAir,
          adjAuraHaste,
          adjMetalCount,
          adjBubbleCount,
          meleeRange: item.def.meleeRange || 64,
          shapeType: item.shapeInfo.type,
          pressure: item.pressure,
          projectiles: (item.def.projectiles || 1) + (evoStage ? 0 : (tierCfg.extraProj || 0)) + (morphs.has("split") ? 2 + ((morphTiers.get("split") || 1) - 1) : 0) + bleedProj + msProj,
          aoe: Math.round(((item.def.aoe || 40) + cloudAoeBonus) * (item.shapeInfo.type === "block" ? 1.25 : 0.8 + item.volume * 0.1) * evoAoeMult * gemAoeMult * msAoeMult),
          slow: Math.min(0.82, Math.max(evoSlow, bleedSlow, (item.def.slow || 0) + (core?.frostSlowBonus && item.def.element === "frost" ? core.frostSlowBonus : 0)) + msSlow),
          chains: (item.def.chains || 0) + evoChains + bleedChains + msChains + (morphs.has("chain") ? 2 + ((morphTiers.get("chain") || 1) - 1) : 0),
          bounces: (item.def.bounces || 0) + msBounces + (morphs.has("bounce") ? 4 + ((morphTiers.get("bounce") || 1) - 1) * 2 : 0) + (morphs.has("chain") ? 2 : 0),
          kbMult: (morphs.has("heavy_kb") ? 2.2 * getGemCfg("heavy_kb").gemPowerMult : 1.0) * (item.isFullBelly ? 1.45 : 1.0) * msKbMult,
          heal: (item.def.heal || 0) + swHeal + evoHeal + bleedHeal + msHeal,
          crit: 0.08 + cloverCrit + swCrit,
          hasSword,
          bleedKinds: item.bleedKinds,
          morphs: [...morphs],
          modifierNotes,
          evolvedRecipeId: item.evolvedRecipeId || null
        };
      } else {
        item.computed = null;
      }
    }

    this.availableRecipes = this.findAvailableRecipes();
    this.boardStats = {
      cloverLuck, cloverCrit, heroAtkBonus, heroShieldStart, staminaHpBonus,
      reflectProjectiles, heroEnchantElement, emptyUnlockedCount, heroLoadout,
      availableRecipes: this.availableRecipes,
      activeSlimes: this.items.filter(i => i.def.category === "active"),
      foodItems: this.items.filter(i => i.def.subType === "food")
    };
    return this.boardStats;
  }

  startShopDrag(shopItem, shopIndex, clientX, clientY, bagBody = null, isTouch = false, pointerId = null) {
    const rect = this.canvas.getBoundingClientRect();
    const yOff = isTouch ? -36 : 0;
    const mx = clientX - rect.left, my = clientY - rect.top + yOff;
    const isBag = shopItem.category === "bag";
    const isTool = shopItem.category === "tool";
    const fixedCells = bagBody && bagBody.shapeCells ? bagBody.shapeCells : null;
    const tempItem = (isBag || isTool)
      ? { uid: -1, def: shopItem, relCells: shopItem.cells.map(p => [...p]), rot: 0, sx: 1, sy: 1, tilt: 0, swallowed: [] }
      : this.createItemInstance(shopItem.id, 0, 0, fixedCells, {
          isShiny: Boolean(bagBody && bagBody.isShiny),
          tier: bagBody ? (bagBody.tier || 1) : 1,
          swallowed: bagBody?.swallowed ? [...bagBody.swallowed] : [],
          isHybrid: Boolean(bagBody?.isHybrid),
          evolvedRecipeId: bagBody?.evolvedRecipeId || null,
          evolvedName: bagBody?.evolvedName || null,
          evolvedIcon: bagBody?.evolvedIcon || null,
          secondColor: bagBody?.secondColor || null,
          secondElement: bagBody?.secondElement || null
        });

    this.dragging = {
      item: tempItem, isFromShop: true, shopIndex, bagBody, isBag, isTool, isTouch, pointerId, squishVariant: 0,
      origGx: -1, origGy: -1, origRelCells: null, mouseX: mx, mouseY: my, rawMouseY: clientY - rect.top,
      lastMouseX: mx, lastMouseY: my, vx: 0, vy: 0
    };
    if (this.callbacks.onDragStateChange) this.callbacks.onDragStateChange(this.dragging);
    SFX.playPickup();
  }

  // Rotate any placed 2+ cell slime or equipment 90° clockwise in place!
  morphSelectedInPlace() {
    if (this.selectedUid == null || (this.callbacks.isLocked && this.callbacks.isLocked())) return false;
    const idx = this.items.findIndex(i => i.uid === this.selectedUid);
    if (idx === -1) return false;
    const item = this.items[idx];
    if ((item.relCells?.length || item.volume || 1) < 2) return false;
    const nextCells = this.rotateCells90(item.relCells);
    this.items.splice(idx, 1);
    let applied = false;
    // Try anchor and tiny 1-cell nudge so rotation near edges still feels smooth
    const offsets = [[0, 0], [-1, 0], [0, -1], [1, 0], [0, 1], [-1, -1]];
    for (const [ox, oy] of offsets) {
      if (this.canPlaceCells(item.gx + ox, item.gy + oy, nextCells)) {
        item.gx += ox;
        item.gy += oy;
        item.relCells = nextCells;
        applied = true;
        break;
      }
    }
    this.items.push(item);
    this.squishItem(item, 0.8, 1.26);
    this.evaluateBoard();
    SFX.playRotate();
    if (applied && this.callbacks.onTutorialAction) this.callbacks.onTutorialAction("rotate");
    if (this.callbacks.onSelect) this.callbacks.onSelect(item);
    if (this.callbacks.onBoardChanged) this.callbacks.onBoardChanged();
    return applied;
  }

  rotateActive() {
    if (this.dragging) {
      const d = this.dragging;
      if (d.item.relCells) {
        d.item.relCells = this.rotateCells90(d.item.relCells);
        d.item.shapeInfo = this.classifyShape(d.item.relCells);
      }
      d.item.sx = 0.82; d.item.sy = 1.2;
      SFX.playRotate();
      if (this.callbacks.onTutorialAction) this.callbacks.onTutorialAction("rotate");
      return true;
    }
    return this.morphSelectedInPlace();
  }

  sellSelected() {
    if (this.selectedUid == null) return 0;
    const idx = this.items.findIndex(i => i.uid === this.selectedUid);
    if (idx === -1) return 0;
    const item = this.items[idx];
    const refund = Math.max(1, Math.floor(item.def.price * 0.40) + item.swallowed.length);
    this.items.splice(idx, 1);
    this.selectedUid = null;
    SFX.playCoin();
    this.evaluateBoard();
    if (this.callbacks.onBoardChanged) this.callbacks.onBoardChanged();
    return refund;
  }

  spawnSparkles(x, y, color, count = 8) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.5;
      const spd = 25 + Math.random() * 65;
      this.particles.push({
        x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 15,
        life: 0.45 + Math.random() * 0.3, maxLife: 0.75, size: 3 + Math.random() * 3.5, color
      });
    }
  }

  bindEvents() {
    this.canvas.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      if (this.dragging) { this.rotateActive(); return; }
      const rect = this.canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left, my = e.clientY - rect.top;
      const cx = Math.floor((mx - this.originX) / this.cellSize);
      const cy = Math.floor((my - this.originY) / this.cellSize);
      const hit = this.getItemAtCell(cx, cy);
      if (hit) {
        this.selectedUid = hit.uid;
        if (this.callbacks.onSelect) this.callbacks.onSelect(hit);
        const cells = hit.relCells || hit.def.cells || [[0, 0]];
        const canRotatePiece = cells.length >= 2 && !(cells.length === 4 && Math.max(...cells.map(p => p[0])) === 1 && Math.max(...cells.map(p => p[1])) === 1);
        if (canRotatePiece && !(this.callbacks.isLocked && this.callbacks.isLocked())) {
          this.rotateActive();
        } else if (this.callbacks.onRightClickItem) {
          this.callbacks.onRightClickItem(hit, e.clientX, e.clientY);
        }
      }
    });

    // v12.9 Mobile iOS Safari / Android Chrome non-passive touch guard: never hijack board drags for scroll!
    this.canvas.addEventListener("touchstart", (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
    this.canvas.addEventListener("touchmove", (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
    window.addEventListener("touchmove", (e) => {
      if (this.dragging && e.cancelable) e.preventDefault();
    }, { passive: false });

    this.canvas.addEventListener("pointerdown", (e) => {
      if (e.button === 2) return;
      const isTouch = e.pointerType === "touch";
      if (isTouch && e.cancelable) e.preventDefault();
      const rect = this.canvas.getBoundingClientRect();
      const yOff = isTouch ? -36 : 0;
      const mx = e.clientX - rect.left, my = e.clientY - rect.top;
      this.mouseX = mx; this.mouseY = my;

      if (this.dragging && (this.dragging.isFromShop || this.dragging.stickToCursor)) {
        this.finishDrop(mx, my + yOff, e.clientX, e.clientY);
        return;
      }

      const cx = Math.floor((mx - this.originX) / this.cellSize);
      const cy = Math.floor((my - this.originY) / this.cellSize);
      let hit = this.getItemAtCell(cx, cy);
      // Generous edge-forgiveness on touch so small 1x1 gems on compact phones grab effortlessly!
      if (!hit && isTouch) {
        const probes = [[8, 0], [-8, 0], [0, 8], [0, -8]];
        for (const [px, py] of probes) {
          const pcx = Math.floor((mx + px - this.originX) / this.cellSize);
          const pcy = Math.floor((my + py - this.originY) / this.cellSize);
          const cand = this.getItemAtCell(pcx, pcy);
          if (cand) { hit = cand; break; }
        }
      }
      if (hit) {
        const now = performance.now();
        const isDoubleTap = this._lastTapUid === hit.uid && (now - (this._lastTapTime || 0)) < 320;
        this._lastTapUid = hit.uid;
        this._lastTapTime = now;

        this.selectedUid = hit.uid;
        const boardLocked = Boolean(this.callbacks.isLocked && this.callbacks.isLocked());
        if ((!isTouch || boardLocked) && this.callbacks.onSelect) this.callbacks.onSelect(hit);
        if (boardLocked) {
          this.squishItem(hit, 1.28, 0.74); SFX.playBoing(0); return;
        }
        if (isDoubleTap && (hit.relCells?.length || hit.volume || 1) >= 2) {
          this._lastTapUid = null;
          this.morphSelectedInPlace();
          return;
        }
        this.items = this.items.filter(i => i.uid !== hit.uid);
        this.dragging = {
          item: hit, isFromShop: false, isBag: false, isTool: false, isTouch, pointerId: e.pointerId, squishVariant: 0,
          origGx: hit.gx, origGy: hit.gy, origRelCells: hit.relCells.map(p => [...p]),
          startRawX: mx, startRawY: my, hasMoved: !isTouch,
          mouseX: mx, mouseY: isTouch ? my : my + yOff, rawMouseY: my, lastMouseX: mx, lastMouseY: isTouch ? my : my + yOff, vx: 0, vy: 0
        };
        hit.sx = 0.82; hit.sy = 1.25;
        if (this.callbacks.onDragStateChange) this.callbacks.onDragStateChange(this.dragging);
        SFX.playPickup();
      } else {
        this.selectedUid = null;
        if (this.callbacks.onSelect) this.callbacks.onSelect(null);
      }
    });

    window.addEventListener("pointermove", (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left, my = e.clientY - rect.top;
      this.mouseX = mx; this.mouseY = my;

      if (this.dragging) {
        if (this.dragging.pointerId != null && e.pointerId != null && e.pointerId !== this.dragging.pointerId) return;
        if (!this.dragging.hasMoved && this.dragging.startRawX !== undefined) {
          if (Math.hypot(mx - this.dragging.startRawX, my - this.dragging.startRawY) >= 10) {
            this.dragging.hasMoved = true;
          }
        }
        const yOff = (this.dragging.isTouch && this.dragging.hasMoved !== false) ? -36 : 0;
        const adjY = my + yOff;
        this.dragging.vx = mx - this.dragging.lastMouseX;
        this.dragging.vy = adjY - this.dragging.lastMouseY;
        this.dragging.lastMouseX = mx; this.dragging.lastMouseY = adjY;
        this.dragging.mouseX = mx; this.dragging.mouseY = adjY;
        this.dragging.rawMouseY = my;
        if (this.callbacks.onDragMove) this.callbacks.onDragMove(e.clientX, e.clientY, this.dragging);
        return;
      }

      if (e.pointerType === "touch") return;

      if (mx >= 0 && mx <= rect.width && my >= 0 && my <= rect.height) {
        // v12.5 3-Tier Hover Priority: 1. Seam/Link -> 2. Belly Mini-Bubble -> 3. Item Body
        let hitSeam = null;
        let bestSeamDist = 13;
        const allLinks = [...this.synergyLinks, ...this.colorBleedSeams];
        for (const lk of allLinks) {
          const x1 = this.originX + (lk.gx1 ?? 0) * this.cellSize;
          const y1 = this.originY + (lk.gy1 ?? 0) * this.cellSize;
          const x2 = this.originX + (lk.gx2 ?? 0) * this.cellSize;
          const y2 = this.originY + (lk.gy2 ?? 0) * this.cellSize;
          lk.x1 = x1; lk.y1 = y1; lk.x2 = x2; lk.y2 = y2;
          lk.mx = (x1 + x2) * 0.5; lk.my = (y1 + y2) * 0.5;
          const dMid = Math.hypot(mx - lk.mx, my - lk.my);
          const dSeg = this.pointToSegmentDist(mx, my, x1, y1, x2, y2);
          const score = dMid <= 12.5 ? dMid * 0.7 : (dSeg <= 9.5 ? dSeg + 2 : 999);
          if (score < bestSeamDist) {
            bestSeamDist = score;
            hitSeam = lk;
          }
        }
        if (hitSeam) {
          this.hoveredSeam = hitSeam;
          this.hoveredBelly = null;
          this.hoveredUid = null;
          this.hoveredTargetKey = `seam:${hitSeam.linkType}:${hitSeam.gx1},${hitSeam.gy1}`;
          if (this.callbacks.onHover) this.callbacks.onHover({ hoverType: "seam", seam: hitSeam }, e.clientX, e.clientY);
          return;
        }

        // Priority 2: Swallowed Mini-Bubble inside a Slime's belly!
        let hitBelly = null;
        for (let i = this.items.length - 1; i >= 0; i--) {
          const it = this.items[i];
          if (!it.swallowHitboxes || it.swallowHitboxes.length === 0) continue;
          for (const hb of it.swallowHitboxes) {
            if (Math.hypot(mx - hb.x, my - hb.y) <= hb.r) {
              hitBelly = { host: it, swallowIdx: hb.idx, defId: hb.defId };
              break;
            }
          }
          if (hitBelly) break;
        }
        if (hitBelly) {
          this.hoveredSeam = null;
          this.hoveredBelly = { hostUid: hitBelly.host.uid, idx: hitBelly.swallowIdx, defId: hitBelly.defId };
          this.hoveredUid = hitBelly.host.uid;
          this.hoveredTargetKey = `belly:${hitBelly.host.uid}:${hitBelly.swallowIdx}`;
          if (this.callbacks.onHover) {
            this.callbacks.onHover({
              hoverType: "belly",
              host: hitBelly.host,
              swallowIdx: hitBelly.swallowIdx,
              swDef: GAME_DATA.ITEMS[hitBelly.defId] || null
            }, e.clientX, e.clientY);
          }
          return;
        }

        // Priority 3: Standard Board Item
        this.hoveredSeam = null;
        this.hoveredBelly = null;
        const cx = Math.floor((mx - this.originX) / this.cellSize);
        const cy = Math.floor((my - this.originY) / this.cellSize);
        const hit = this.getItemAtCell(cx, cy);
        const nextKey = hit ? `item:${hit.uid}` : null;
        if (hit && nextKey !== this.hoveredTargetKey) {
          this.hoveredUid = hit.uid;
          this.hoveredTargetKey = nextKey;
          hit.vsx += 1.8; hit.vsy -= 1.8;
          if (this.callbacks.onHover) this.callbacks.onHover(hit, e.clientX, e.clientY);
        } else if (!hit && this.hoveredTargetKey !== null) {
          this.hoveredUid = null;
          this.hoveredTargetKey = null;
          if (this.callbacks.onHover) this.callbacks.onHover(null);
        } else if (hit && this.callbacks.onHover) {
          this.callbacks.onHover(hit, e.clientX, e.clientY);
        }
      } else if (this.hoveredTargetKey !== null || this.hoveredUid !== null || this.hoveredSeam || this.hoveredBelly) {
        this.hoveredUid = null;
        this.hoveredSeam = null;
        this.hoveredBelly = null;
        this.hoveredTargetKey = null;
        if (this.callbacks.onHover) this.callbacks.onHover(null);
      }
    });

    window.addEventListener("pointerup", (e) => {
      if (!this.dragging) return;
      if (this.dragging.pointerId != null && e.pointerId != null && e.pointerId !== this.dragging.pointerId) return;
      // If item was just swapped/extracted into hand, keep it following cursor until next click!
      if (this.dragging.stickToCursor && (performance.now() - (this.dragging.startedAt || 0)) < 220) return;
      // v12.9 Touch quick-tap on board item: snap straight back to original cell & open mobile mini-sheet (no accidental -36px teleport!)
      if (this.dragging.isTouch && !this.dragging.isFromShop && this.dragging.origGx >= 0 && this.dragging.hasMoved === false) {
        const d = this.dragging;
        this.dragging = null;
        d.item.gx = d.origGx; d.item.gy = d.origGy; d.item.relCells = d.origRelCells;
        this.squishItem(d.item, 1.18, 0.84);
        this.items.push(d.item);
        this.selectedUid = d.item.uid;
        this.evaluateBoard();
        if (this.callbacks.onDragStateChange) this.callbacks.onDragStateChange(null);
        if (this.callbacks.onSelect) this.callbacks.onSelect(d.item);
        SFX.playBoing(0);
        return;
      }
      const rect = this.canvas.getBoundingClientRect();
      const yOff = this.dragging.isTouch ? -36 : 0;
      const mx = e.clientX - rect.left, my = e.clientY - rect.top + yOff;
      if (this.dragging.isFromShop && !this.dragging.bagBody && (mx < 0 || my < 0 || mx > rect.width || my > rect.height)) return;
      this.finishDrop(mx, my, e.clientX, e.clientY);
    });

    // v12.9 Safe recovery on iOS/Android system pointercancel — never freeze or lose dragged items!
    window.addEventListener("pointercancel", (e) => {
      if (!this.dragging) return;
      if (this.dragging.pointerId != null && e.pointerId != null && e.pointerId !== this.dragging.pointerId) return;
      const d = this.dragging;
      this.dragging = null;
      if (!d.isFromShop) {
        if (d.origGx >= 0 && this.canPlaceCells(d.origGx, d.origGy, d.origRelCells)) {
          d.item.gx = d.origGx; d.item.gy = d.origGy; d.item.relCells = d.origRelCells;
          this.items.push(d.item);
          this.evaluateBoard();
        } else if (this.callbacks.onDropToGravityBag) {
          this.callbacks.onDropToGravityBag(d.item);
        }
      } else if (d.bagBody && this.callbacks.onCancelGravityDrag) {
        this.callbacks.onCancelGravityDrag(d.bagBody);
      }
      if (this.callbacks.onDragStateChange) this.callbacks.onDragStateChange(null);
    });
  }

  getDragTargetPlacement(d) {
    const cx = Math.floor((d.mouseX - this.originX) / this.cellSize);
    const cy = Math.floor((d.mouseY - this.originY) / this.cellSize);
    d.blockedReason = null;

    if (d.isTool) {
      const target = this.getItemAtCell(cx, cy);
      if (!target || !target.def.isSlime) return null;
      if (d.item.def.toolType === "cut" && target.volume >= 2) {
        if (target.def.category === "active" && !this.canAddActiveSlime(target.def)) {
          d.blockedReason = "slime_cap";
          return null;
        }
        return { mode: "cut", target };
      }
      if (d.item.def.toolType === "mold" && target.volume >= 2) return { mode: "mold", target };
      if (d.item.def.toolType === "fuse" && this.getAdjacentItems(target).some(nb => nb.def.isSlime && (nb.volume + target.volume <= 4 || this.matchRecipe("fuse", target.defId, nb.defId)))) {
        return { mode: "fuse", target };
      }
      return null;
    }

    if (!d.isBag && !d.isTool) {
      const hoverTarget = this.getItemAtCell(cx, cy);
      const mergeInfo = hoverTarget ? this.canMergeItems(d.item, hoverTarget) : null;
      if (mergeInfo) return { mode: "merge", target: hoverTarget, mergeInfo };
    }

    if (!d.isBag && d.item.def.swallowable && !d.item.def.heroGear) {
      const targetSlime = this.getItemAtCell(cx, cy);
      if (targetSlime && this.canSwallow(targetSlime, d.item.def)) return { mode: "swallow", target: targetSlime };
      // v12.5 Swallow-Replace-to-Hand: dragging a swallowable item onto a full-stomach slime swaps out the oldest belly item!
      if (
        targetSlime &&
        targetSlime.def.isSlime &&
        targetSlime.swallowed &&
        targetSlime.swallowed.length > 0 &&
        (d.item.def.volume || 1) <= this.getMaxStomach(targetSlime)
      ) {
        return { mode: "swallow_replace", target: targetSlime, replacedId: targetSlime.swallowed[0] };
      }
    }

    if (d.isBag) {
      if (this.getUnlockedCount() + d.item.relCells.length > this.getMaxUnlockedSlots()) {
        d.blockedReason = "slot_cap";
        return null;
      }
      const valid = this.canPlaceBag(d.item.def, cx, cy, d.item.relCells);
      return valid ? { mode: "bag", gx: cx, gy: cy, relCells: d.item.relCells } : null;
    }

    if (d.item.def.isSlime) {
      // Fixed-Shape Lootable Slime: keeps its exact looted shape (R / ⟳ only rotates 90°!)
      const cells = d.item.relCells;
      const maxX = Math.max(...cells.map(p => p[0]));
      const maxY = Math.max(...cells.map(p => p[1]));
      const baseGx = Math.round((d.mouseX - this.originX) / this.cellSize - (maxX + 1) / 2);
      const baseGy = Math.round((d.mouseY - this.originY) / this.cellSize - (maxY + 1) / 2);
      const tries = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]];
      if (!d.isFromShop || this.canAddActiveSlime(d.item.def)) {
        for (const [ox, oy] of tries) {
          if (this.canPlaceCells(baseGx + ox, baseGy + oy, cells)) {
            return { mode: "place", gx: baseGx + ox, gy: baseGy + oy, relCells: cells.map(p => [...p]) };
          }
        }
      }
      // v12.0 Swap-to-Hand: if overlapping exactly 1 non-mergeable item, swap it into hand!
      const swapPlan = this.findSwapPlacement(d, baseGx, baseGy, cells);
      if (swapPlan) return swapPlan;
      if (d.isFromShop && !this.canAddActiveSlime(d.item.def)) {
        d.blockedReason = "slime_cap";
      }
      return null;
    }

    const cells = d.item.relCells;
    const maxX = Math.max(...cells.map(p => p[0]));
    const maxY = Math.max(...cells.map(p => p[1]));
    const baseGx = cells.length > 1 ? Math.round((d.mouseX - this.originX) / this.cellSize - (maxX + 1) / 2) : cx;
    const baseGy = cells.length > 1 ? Math.round((d.mouseY - this.originY) / this.cellSize - (maxY + 1) / 2) : cy;
    if (this.canPlaceCells(baseGx, baseGy, cells)) return { mode: "place", gx: baseGx, gy: baseGy, relCells: cells.map(p => [...p]) };
    if (this.canPlaceCells(cx, cy, cells)) return { mode: "place", gx: cx, gy: cy, relCells: cells.map(p => [...p]) };
    const swapPlan = this.findSwapPlacement(d, baseGx, baseGy, cells) || this.findSwapPlacement(d, cx, cy, cells);
    if (swapPlan) return swapPlan;
    return null;
  }

  // v12.0 Swap-to-Hand helper: finds if placing `d.item` overlaps exactly 1 existing board piece
  findSwapPlacement(d, gx, gy, relCells) {
    const overlaps = new Set();
    for (const [dx, dy] of relCells) {
      const tx = gx + dx, ty = gy + dy;
      if (tx < 0 || tx >= this.cols || ty < 0 || ty >= this.rows) return null;
      if (!this.grid[ty][tx].unlocked) return null;
      const occ = this.getItemAtCell(tx, ty);
      if (occ) overlaps.add(occ);
    }
    if (overlaps.size !== 1) return null;
    const victim = [...overlaps][0];
    // Respect active slime cap: swapping an active slime for another active slime keeps total unchanged!
    if (d.isFromShop && d.item.def.category === "active" && !this.canAddActiveSlime(d.item.def) && victim.def.category !== "active") {
      return null;
    }
    return { mode: "swap", gx, gy, relCells: relCells.map(p => [...p]), victim };
  }

  finishDrop(mx, my, clientX = null, clientY = null) {
    const d = this.dragging;
    if (!d) return;
    d.mouseX = mx; d.mouseY = my;
    const clearDrag = () => {
      this.dragging = null;
      if (this.callbacks.onDragStateChange) this.callbacks.onDragStateChange(null);
    };

    // v12.7 Check if released directly over Gravity Bag's Miracle Alchemy Pot (2-into-1 Reforge)!
    if (clientX !== null && clientY !== null && this.callbacks.onDropToAlchemyPot && this.callbacks.onDropToAlchemyPot(d, clientX, clientY)) {
      if (!d.isFromShop) {
        this.evaluateBoard();
        if (this.callbacks.onBoardChanged) this.callbacks.onBoardChanged();
      }
      clearDrag();
      return;
    }

    // Check if released directly over Gravity Bag's Coin Sell Chute!
    if (clientX !== null && clientY !== null && this.callbacks.onDropToSellChute && this.callbacks.onDropToSellChute(d, clientX, clientY)) {
      if (!d.isFromShop) {
        this.evaluateBoard();
        if (this.callbacks.onBoardChanged) this.callbacks.onBoardChanged();
      }
      clearDrag();
      return;
    }

    // v10.0 Check if released onto a compatible slime/gem INSIDE the Gravity Bag (In-Bag Synthesis / Swallow)!
    if (clientX !== null && clientY !== null && this.callbacks.onDropToGravityBagTarget && this.callbacks.onDropToGravityBagTarget(d, clientX, clientY)) {
      if (!d.isFromShop) {
        this.evaluateBoard();
        if (this.callbacks.onBoardChanged) this.callbacks.onBoardChanged();
      }
      clearDrag();
      return;
    }

    const plan = this.getDragTargetPlacement(d);

    if (plan) {
      if (d.isFromShop) {
        const cost = d.bagBody ? d.bagBody.price : d.item.def.price;
        if (this.callbacks.onShopPurchase && !this.callbacks.onShopPurchase(d.shopIndex, cost, d.bagBody)) {
          if (d.bagBody && this.callbacks.onCancelGravityDrag) this.callbacks.onCancelGravityDrag(d.bagBody);
          clearDrag(); return;
        }
      }

      if (plan.mode === "merge") {
        this.mergeItems(d.item, plan.target, plan.mergeInfo);
      } else if (plan.mode === "cut") {
        this.tryCutSlime(plan.target);
      } else if (plan.mode === "mold") {
        this.tryMoldSlime(plan.target);
      } else if (plan.mode === "fuse") {
        this.tryFuseSlime(plan.target);
      } else if (plan.mode === "swallow" || plan.mode === "swallow_replace") {
        if (!plan.target.swallowedTiers) plan.target.swallowedTiers = plan.target.swallowed.map(() => 1);
        let poppedId = null;
        let poppedTier = 1;
        if (plan.mode === "swallow_replace" && plan.target.swallowed.length > 0) {
          poppedId = plan.target.swallowed.shift();
          poppedTier = plan.target.swallowedTiers.shift() || 1;
        }
        plan.target.swallowed.push(d.item.defId);
        plan.target.swallowedTiers.push(d.item.tier || 1);
        this.squishItem(plan.target, 1.38, 0.68);
        const pos = this.getItemCenterPx(plan.target);
        const recipe = this.matchRecipe("swallow", plan.target.defId, d.item.defId);
        if (recipe) {
          plan.target.tier = Math.max(plan.target.tier || 1, recipe.resultTier || 2);
          plan.target.evolvedRecipeId = recipe.id;
          plan.target.evolvedName = recipe.name;
          plan.target.evolvedIcon = recipe.icon;
          plan.target.secondColor = recipe.secondColor;
          this.spawnSparkles(pos.x, pos.y, "#ffd95a", 26);
          SFX.playSynthesize(plan.target.tier);
          if (this.callbacks.onRecipeDiscovered) this.callbacks.onRecipeDiscovered(recipe);
        } else {
          this.spawnSparkles(pos.x, pos.y, "#9ee8ff", 14);
          SFX.playSwallow();
        }
        this.selectedUid = plan.target.uid;
        this.evaluateBoard();
        if (this.callbacks.onTutorialAction) this.callbacks.onTutorialAction("swallow");
        if (this.callbacks.onSelect) this.callbacks.onSelect(plan.target);
        if (this.callbacks.onBoardChanged) this.callbacks.onBoardChanged();

        if (poppedId) {
          const poppedInst = this.createItemInstance(poppedId, -1, -1, null, { tier: poppedTier });
          if (poppedInst) {
            if (!d.isTouch) {
              poppedInst.sx = 0.85; poppedInst.sy = 1.22;
              this.dragging = {
                item: poppedInst, isFromShop: false, isBag: false, isTool: false, isTouch: false,
                stickToCursor: true, startedAt: performance.now(), squishVariant: 0,
                origGx: -1, origGy: -1, origRelCells: poppedInst.relCells.map(p => [...p]),
                mouseX: mx, mouseY: my, rawMouseY: my, lastMouseX: mx, lastMouseY: my, vx: 0, vy: 0
              };
              if (this.callbacks.onDragStateChange) this.callbacks.onDragStateChange(this.dragging);
              SFX.playPickup();
              return;
            } else if (this.callbacks.onDropToGravityBag) {
              this.callbacks.onDropToGravityBag(poppedInst);
            }
          }
        }
      } else if (plan.mode === "bag") {
        this.placeBag(d.item.def, plan.gx, plan.gy, plan.relCells);
      } else if (plan.mode === "swap" && plan.victim) {
        // v12.0 Swap-to-Hand: Place new item cleanly & immediately lift old item into player's hand!
        const victim = plan.victim;
        this.items = this.items.filter(i => i.uid !== victim.uid);
        d.item.gx = plan.gx; d.item.gy = plan.gy; d.item.relCells = plan.relCells;
        this.squishItem(d.item, 1.34, 0.68);
        this.items.push(d.item);
        this.selectedUid = d.item.uid;
        this.evaluateBoard();
        SFX.playDrop(false, false);
        const center = this.getItemCenterPx(d.item);
        this.spawnSparkles(center.x, center.y, "#ffe066", 12);
        if (this.callbacks.onSelect) this.callbacks.onSelect(d.item);
        if (this.callbacks.onBoardChanged) this.callbacks.onBoardChanged();

        // Pick up victim into hand seamlessly on desktop; drop smoothly into Gravity Bag on touch (no awkward floating cursor!)
        if (!d.isTouch) {
          victim.sx = 0.84; victim.sy = 1.22;
          this.dragging = {
            item: victim, isFromShop: false, isBag: false, isTool: false, isTouch: false,
            stickToCursor: true, startedAt: performance.now(), squishVariant: 0,
            origGx: -1, origGy: -1, origRelCells: victim.relCells.map(p => [...p]),
            mouseX: mx, mouseY: my, rawMouseY: my, lastMouseX: mx, lastMouseY: my, vx: 0, vy: 0
          };
          if (this.callbacks.onDragStateChange) this.callbacks.onDragStateChange(this.dragging);
          SFX.playPickup();
          return;
        } else if (this.callbacks.onDropToGravityBag) {
          this.callbacks.onDropToGravityBag(victim);
        }
      } else if (plan.mode === "place") {
        d.item.gx = plan.gx; d.item.gy = plan.gy; d.item.relCells = plan.relCells;
        this.squishItem(d.item, 1.34, 0.68);
        this.items.push(d.item);
        this.selectedUid = d.item.uid;
        this.evaluateBoard();
        SFX.playDrop(d.item.pressure >= 35 || d.item.bleedKinds.length > 0, false);
        const center = this.getItemCenterPx(d.item);
        this.spawnSparkles(center.x, center.y, d.item.pressure >= 50 ? "#ff9e70" : "#ffd95a", 9);
        if (this.callbacks.onSelect) this.callbacks.onSelect(d.item);
        if (this.callbacks.onBoardChanged) this.callbacks.onBoardChanged();
      }
      clearDrag();
    } else {
      if (!d.isFromShop) {
        const rect = this.canvas.getBoundingClientRect();
        const dropY = d.rawMouseY !== undefined ? d.rawMouseY : my;
        if ((d.origGx < 0 || dropY > rect.height - 4) && this.callbacks.onDropToGravityBag) {
          this.callbacks.onDropToGravityBag(d.item);
          this.evaluateBoard();
          if (this.callbacks.onBoardChanged) this.callbacks.onBoardChanged();
        } else if (d.origGx >= 0) {
          d.item.gx = d.origGx; d.item.gy = d.origGy; d.item.relCells = d.origRelCells;
          this.squishItem(d.item, 1.2, 0.82);
          this.items.push(d.item);
          this.selectedUid = d.item.uid;
          this.evaluateBoard();
          if (this.callbacks.onSelect) this.callbacks.onSelect(d.item);
          SFX.playDrop(false, false);
        }
      } else {
        if (d.blockedReason && this.callbacks.onPlacementBlocked) {
          this.callbacks.onPlacementBlocked(d.blockedReason);
        }
        if (d.bagBody && this.callbacks.onCancelGravityDrag) {
          this.callbacks.onCancelGravityDrag(d.bagBody);
        }
        SFX.playShiver();
      }
      clearDrag();
    }
  }

  update(dt) {
    this.time += dt;

    // Smoothly zoom/pan dynamic growing board camera
    if (this.camMinC !== undefined && this.targetCamMinC !== undefined) {
      const k = Math.min(1, dt * 6.5);
      const moved =
        Math.abs(this.camMinC - this.targetCamMinC) > 0.005 ||
        Math.abs(this.camMaxC - this.targetCamMaxC) > 0.005 ||
        Math.abs(this.camMinR - this.targetCamMinR) > 0.005 ||
        Math.abs(this.camMaxR - this.targetCamMaxR) > 0.005;
      if (moved) {
        this.camMinC += (this.targetCamMinC - this.camMinC) * k;
        this.camMaxC += (this.targetCamMaxC - this.camMaxC) * k;
        this.camMinR += (this.targetCamMinR - this.camMinR) * k;
        this.camMaxR += (this.targetCamMaxR - this.camMaxR) * k;
        this.updateCameraGeometry();
      }
    }
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (this.grid[r]?.[c]?.sproutAnim > 0) {
          this.grid[r][c].sproutAnim = Math.max(0, this.grid[r][c].sproutAnim - dt * 2.2);
        }
      }
    }

    for (let i = this.impulseQueue.length - 1; i >= 0; i--) {
      this.impulseQueue[i].delay -= dt;
      if (this.impulseQueue[i].delay <= 0) {
        const imp = this.impulseQueue.splice(i, 1)[0];
        this.processImpulse(imp);
      }
    }

    const stiffness = 200, damping = 11.5;
    for (const item of this.items) {
      if (item.deflateTimer > 0) {
        item.deflateTimer = Math.max(0, item.deflateTimer - dt);
        const telegraph = item.deflateTimer < 0.35 ? (1 - item.deflateTimer / 0.35) : 0;
        const targetSx = 1.28 - telegraph * 0.16;
        const targetSy = 0.46 + telegraph * 0.24;
        item.sx += (targetSx - item.sx) * Math.min(1, dt * 11);
        item.sy += (targetSy - item.sy) * Math.min(1, dt * 11);
        if (item.deflateTimer <= 0) {
          // Pop back up with a happy boing!
          item.sx = 0.76; item.sy = 1.34;
          SFX.playBoing(2);
          const pos = this.getItemCenterPx(item);
          this.spawnSparkles(pos.x, pos.y, item.def.accent || "#fff8dc", 6);
        }
      } else {
        const fx = (1 - item.sx) * stiffness;
        const fy = (1 - item.sy) * stiffness;
        item.vsx = (item.vsx + fx * dt) * Math.exp(-damping * dt);
        item.vsy = (item.vsy + fy * dt) * Math.exp(-damping * dt);
        item.sx += item.vsx * dt;
        item.sy += item.vsy * dt;
      }

      item.castFlash = Math.max(0, item.castFlash - dt * 2.8);

      // Phase 3: Step Soft-Body Spring-Mass Jelly Contour
      if (item.def.isSlime && window.Physics2D && this.cellSize > 0) {
        if (!item.softBody) {
          item.softBody = new window.Physics2D.SoftBodyMesh(item.relCells, this.cellSize);
        } else {
          item.softBody.rebuild(item.relCells, this.cellSize);
        }
        item.softBody.step(dt, item.effectiveRigidity, item.pressure || 0, item.deflateTimer > 0);
      }

      // Rising white steam puffs on high-pressure slimes (pure visual diegetic feedback!)
      if (item.def.isSlime && !item.isFallen && item.deflateTimer <= 0 && item.pressure >= 65 && Math.random() < dt * (item.pressure >= 85 ? 4.5 : 2.2)) {
        const pos = this.getItemCenterPx(item);
        this.particles.push({
          x: pos.x + (Math.random() - 0.5) * 18, y: pos.y - 10,
          vx: (Math.random() - 0.5) * 12, vy: -32 - Math.random() * 18,
          life: 0.5, maxLife: 0.5, size: 4.5, color: "rgba(255,255,255,0.88)"
        });
      }
    }

    // Gentle ambient watercolor droplets along active Color-Bleed seams
    if (this.colorBleedSeams.length > 0 && this.particles.length < 55) {
      for (const seam of this.colorBleedSeams) {
        if (Math.random() < dt * 1.4) {
          const t = 0.15 + Math.random() * 0.7;
          this.particles.push({
            x: seam.x1 + (seam.x2 - seam.x1) * t + (Math.random() - 0.5) * 4,
            y: seam.y1 + (seam.y2 - seam.y1) * t + (Math.random() - 0.5) * 4,
            vx: (Math.random() - 0.5) * 10,
            vy: -16 - Math.random() * 14,
            life: 0.45, maxLife: 0.45, size: 3.4, color: seam.mixColor
          });
        }
      }
    }

    if (this.dragging) {
      const d = this.dragging;
      const speed = Math.hypot(d.vx, d.vy);
      const targetSy = Math.min(1.3, 1.06 + speed * 0.014);
      const targetSx = 1 / Math.sqrt(targetSy);
      const targetTilt = Math.max(-0.28, Math.min(0.28, d.vx * 0.018));
      d.item.sx += (targetSx - d.item.sx) * Math.min(1, dt * 16);
      d.item.sy += (targetSy - d.item.sy) * Math.min(1, dt * 16);
      d.item.tilt += (targetTilt - d.item.tilt) * Math.min(1, dt * 14);
      d.vx *= 0.82; d.vy *= 0.82;

      // Phase 3: Live Jelly Indentation — dragging a piece gently pokes nearby slimes!
      if (window.Physics2D && this.cellSize > 0) {
        const pokeR = this.cellSize * 1.15;
        for (const it of this.items) {
          if (!it.softBody) continue;
          const pos = this.getItemCenterPx(it);
          const dist = Math.hypot(d.mouseX - pos.x, d.mouseY - pos.y);
          if (dist < pokeR + this.cellSize * 0.65) {
            it.softBody.applyPoke(d.mouseX - pos.x, d.mouseY - pos.y, pokeR, Math.min(160, 55 + speed * 4.5));
          }
        }
      }
    }

    for (let i = this.waveRings.length - 1; i >= 0; i--) {
      const wr = this.waveRings[i];
      wr.life -= dt;
      wr.r = wr.maxR * (1 - wr.life / wr.maxLife);
      if (wr.life <= 0) this.waveRings.splice(i, 1);
    }

    if (this.starBeams) {
      for (let i = this.starBeams.length - 1; i >= 0; i--) {
        const sb = this.starBeams[i];
        sb.life -= dt;
        sb.y -= (sb.mega ? 380 : 290) * dt;
        if (sb.life <= 0) this.starBeams.splice(i, 1);
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
  }

  previewPlacementPressure(item, gx, gy, relCells) {
    const shapeInfo = this.classifyShape(relCells);
    const hero = this.callbacks.getHero ? this.callbacks.getHero() : null;
    let hardPressSides = 0, onPressureBag = false;
    for (const [dx, dy] of relCells) {
      const cx = gx + dx, cy = gy + dy;
      if (this.grid[cy]?.[cx]?.bagType === "pressure") onPressureBag = true;
      for (const [ox, oy] of this.ORTHO_DIRS) {
        const nx = cx + ox, ny = cy + oy;
        if (relCells.some(([sx, sy]) => gx + sx === nx && gy + sy === ny)) continue;
        const outOrLocked = nx < 0 || nx >= this.cols || ny < 0 || ny >= this.rows || !this.grid[ny][nx].unlocked;
        const nb = outOrLocked ? null : this.getItemAtCell(nx, ny, item.uid);
        if (outOrLocked || nb?.def.isHard || nb?.effectiveRigidity === "rigid") hardPressSides++;
      }
    }
    if (this.getUnlockedStage() < 2) return 0;
    const pressPerSide = hero?.id === "hero_ding" ? 16 : 9;
    const chiliPress = (item.swallowed || []).filter(id => id === "item_chili").length * 35;
    return Math.min(100, shapeInfo.shapePressure + Math.min(48, hardPressSides * pressPerSide) + (onPressureBag ? 25 : 0) + chiliPress);
  }

  render() {
    const ctx = this.ctx;
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    ctx.clearRect(0, 0, w, h);

    // v6.0 Storybook Dark Cocoa Soil Backdrop (makes pastel gouache slimes POP!)
    ctx.fillStyle = "#593f2e";
    ctx.fillRect(0, 0, w, h);

    const emptyHighlightSet = new Set(this.emptyHighlightCells.map(([c, r]) => `${c},${r}`));

    // 1. Dynamic Framed Grid Cells + Sprout Bloom + Swaying Mint Grass
    const drawMinR = this.targetCamMinR !== undefined ? this.targetCamMinR : 0;
    const drawMaxR = this.targetCamMaxR !== undefined ? this.targetCamMaxR : (this.rows - 1);
    const drawMinC = this.targetCamMinC !== undefined ? this.targetCamMinC : 0;
    const drawMaxC = this.targetCamMaxC !== undefined ? this.targetCamMaxC : (this.cols - 1);
    for (let r = drawMinR; r <= drawMaxR; r++) {
      for (let c = drawMinC; c <= drawMaxC; c++) {
        const cell = this.grid[r][c];
        const x = this.originX + c * this.cellSize;
        const y = this.originY + r * this.cellSize;
        const pad = 3;

        if (cell.unlocked) {
          const sp = cell.sproutAnim || 0;
          ctx.save();
          if (sp > 0) {
            const cx = x + this.cellSize / 2, cy = y + this.cellSize / 2;
            const sc = 1 + Math.sin(sp * Math.PI) * 0.16;
            ctx.translate(cx, cy);
            ctx.scale(sc, sc);
            ctx.translate(-cx, -cy);
          }
          this.roundRect(ctx, x + pad, y + pad, this.cellSize - pad * 2, this.cellSize - pad * 2, 10);
          ctx.fillStyle = "#70533f";
          ctx.fill();
          if (sp > 0) {
            ctx.fillStyle = `rgba(176, 245, 168, ${sp * 0.48})`;
            ctx.fill();
          }
          if (cell.bagType) {
            const bagDef = GAME_DATA.CONTAINERS.find(b => b.bagType === cell.bagType);
            ctx.fillStyle = bagDef ? bagDef.tileTint : "rgba(255,215,120,0.28)";
            ctx.fill();
          }
          const isMintEmpty = emptyHighlightSet.has(`${c},${r}`);
          if (isMintEmpty) {
            ctx.fillStyle = `rgba(122, 214, 176, ${0.26 + 0.12 * Math.sin(this.time * 4)})`;
            ctx.fill();
          }
          ctx.strokeStyle = sp > 0 ? "#a9f5a8" : (isMintEmpty ? "#7be3a8" : (cell.bagType ? "#e8b86b" : "#4a3324"));
          ctx.lineWidth = sp > 0 ? 3 : 2;
          ctx.stroke();

          // Diegetic swaying grass tuft inside Wind Chime empty space!
          if (isMintEmpty) {
            const sway = Math.sin(this.time * 5 + c + r) * 3;
            const gx = x + this.cellSize * 0.5, gy = y + this.cellSize * 0.66;
            ctx.strokeStyle = "#8ce99a"; ctx.lineWidth = 2; ctx.lineCap = "round";
            ctx.beginPath();
            ctx.moveTo(gx, gy); ctx.quadraticCurveTo(gx - 4 + sway, gy - 8, gx - 6 + sway, gy - 12);
            ctx.moveTo(gx, gy); ctx.quadraticCurveTo(gx + sway, gy - 10, gx + 1 + sway, gy - 15);
            ctx.moveTo(gx, gy); ctx.quadraticCurveTo(gx + 5 + sway, gy - 7, gx + 7 + sway, gy - 11);
            ctx.stroke();
          }

          if (cell.bagType) {
            ctx.fillStyle = "rgba(255, 245, 224, 0.72)";
            ctx.font = "11px sans-serif"; ctx.textAlign = "right";
            ctx.fillText(cell.bagType === "haste" ? "⚡" : cell.bagType === "stamina" ? "♥" : "🔥", x + this.cellSize - 6, y + 15);
          }
          ctx.restore();
        } else {
          this.roundRect(ctx, x + pad + 2, y + pad + 2, this.cellSize - pad * 2 - 4, this.cellSize - pad * 2 - 4, 8);
          ctx.fillStyle = "rgba(48, 32, 22, 0.34)";
          ctx.fill();
          ctx.setLineDash([4, 4]);
          ctx.strokeStyle = "rgba(244, 232, 207, 0.22)";
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }
    }

    // 2. Zero-Text Diegetic Drag Preview (Magnetic Merge Halos + Shape Glyph + Flame Pips!)
    if (this.dragging) {
      // v5.4 Highlight ALL valid merge targets on the board while dragging!
      if (!this.dragging.isBag && !this.dragging.isTool) {
        const pulse = 0.55 + 0.45 * Math.sin(this.time * 7);
        for (const cand of this.items) {
          const mInfo = this.canMergeItems(this.dragging.item, cand);
          if (!mInfo) continue;
          const pos = this.getItemCenterPx(cand);
          ctx.save();
          ctx.strokeStyle = mInfo.nextTier >= 3
            ? `rgba(255, 206, 64, ${0.65 + pulse * 0.35})`
            : `rgba(255, 224, 112, ${0.55 + pulse * 0.35})`;
          ctx.lineWidth = mInfo.nextTier >= 3 ? 4 : 3;
          ctx.setLineDash([6, 4]);
          ctx.lineDashOffset = -this.time * 26;
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, this.cellSize * (0.58 + pulse * 0.08), 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          const tagText = mInfo.kind === "gear_craft"
            ? `⚒️`
            : (mInfo.recipe ? mInfo.recipe.icon : (mInfo.nextTier >= 3 ? "👑3" : "★2"));
          ctx.fillStyle = "rgba(68, 42, 14, 0.88)";
          this.roundRect(ctx, pos.x - 16, pos.y - this.cellSize * 0.64 - 10, 32, 18, 8);
          ctx.fill();
          ctx.fillStyle = "#ffe680";
          ctx.font = "900 11px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText(tagText, pos.x, pos.y - this.cellSize * 0.64 - 0.5);
          ctx.restore();
        }
      }

      const plan = this.getDragTargetPlacement(this.dragging);
      if (plan) {
        if (plan.mode === "place" || plan.mode === "bag") {
          const shapeInfo = this.classifyShape(plan.relCells);
          const press = this.dragging.item.def.isSlime ? this.previewPlacementPressure(this.dragging.item, plan.gx, plan.gy, plan.relCells) : 0;
          for (const [dx, dy] of plan.relCells) {
            const x = this.originX + (plan.gx + dx) * this.cellSize + 3;
            const y = this.originY + (plan.gy + dy) * this.cellSize + 3;
            this.roundRect(ctx, x, y, this.cellSize - 6, this.cellSize - 6, 12);
            ctx.fillStyle = press >= 75 ? "rgba(245, 120, 66, 0.54)" : "rgba(120, 198, 86, 0.46)";
            ctx.fill();
          }
          if (this.dragging.item.def.isSlime) {
            const px = this.originX + (plan.gx + 0.5) * this.cellSize;
            const py = this.originY + (plan.gy + 0.5) * this.cellSize;
            ctx.fillStyle = "rgba(56, 38, 24, 0.82)";
            ctx.font = "bold 18px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
            ctx.fillText(`${shapeInfo.glyph}${press >= 75 ? "🔥" : ""}`, px, py);
          }
        } else if (plan.mode === "merge") {
          const pos = this.getItemCenterPx(plan.target);
          const m = plan.mergeInfo;
          ctx.save();
          ctx.fillStyle = m.nextTier >= 3 ? "rgba(255, 206, 64, 0.28)" : "rgba(255, 224, 112, 0.24)";
          ctx.strokeStyle = "#ffd95a";
          ctx.lineWidth = 4.5;
          ctx.beginPath(); ctx.arc(pos.x, pos.y, this.cellSize * 0.66, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          const pillLabel = m.kind === "gear_craft" && m.resultDef
            ? `⚒️ 鍛造【${m.resultDef.name}】`
            : (m.recipe ? `${m.recipe.icon} 放手進化` : `✨ 放手合成 ${m.nextTier >= 3 ? "👑3" : "★2"}`);
          ctx.fillStyle = "rgba(74, 46, 18, 0.94)";
          const pw = Math.max(96, pillLabel.length * 10 + 18);
          this.roundRect(ctx, pos.x - pw / 2, pos.y - this.cellSize * 0.64 - 12, pw, 22, 11);
          ctx.fill();
          ctx.strokeStyle = "#ffe066"; ctx.lineWidth = 2; ctx.stroke();
          ctx.font = "900 11px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillStyle = "#ffe680";
          ctx.fillText(pillLabel, pos.x, pos.y - this.cellSize * 0.64 - 1);
          ctx.restore();
        } else if (plan.mode === "swap") {
          for (const [dx, dy] of plan.relCells) {
            const x = this.originX + (plan.gx + dx) * this.cellSize + 3;
            const y = this.originY + (plan.gy + dy) * this.cellSize + 3;
            this.roundRect(ctx, x, y, this.cellSize - 6, this.cellSize - 6, 12);
            ctx.fillStyle = "rgba(255, 206, 84, 0.42)";
            ctx.fill();
            ctx.strokeStyle = "#f2a922";
            ctx.lineWidth = 2.5;
            ctx.stroke();
          }
          const pos = this.getItemCenterPx(plan.victim);
          ctx.save();
          ctx.fillStyle = "rgba(74, 46, 18, 0.92)";
          this.roundRect(ctx, pos.x - 44, pos.y - this.cellSize * 0.58 - 10, 88, 20, 10);
          ctx.fill();
          ctx.font = "900 11px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillStyle = "#ffe680";
          ctx.fillText("🔄 放手換位", pos.x, pos.y - this.cellSize * 0.58);
          ctx.restore();
        } else if (plan.mode === "swallow" || plan.mode === "swallow_replace" || plan.mode === "cut" || plan.mode === "fuse" || plan.mode === "mold") {
          const pos = this.getItemCenterPx(plan.target);
          ctx.save();
          ctx.strokeStyle = plan.mode === "swallow_replace" ? "#ffe066" : (plan.mode === "swallow" ? "#4cc9f0" : "#ffd95a");
          ctx.lineWidth = 4;
          ctx.beginPath(); ctx.arc(pos.x, pos.y, this.cellSize * 0.62, 0, Math.PI * 2); ctx.stroke();
          const oldRepName = plan.replacedId ? (GAME_DATA.ITEMS[plan.replacedId]?.name || "肚內物") : "";
          const actLabel = plan.mode === "swallow_replace"
            ? `🔄 替換【${oldRepName.slice(0, 5)}】`
            : plan.mode === "swallow" ? "🫧 放手吞噬" : plan.mode === "cut" ? "🔪 切開" : plan.mode === "mold" ? "🍪 重壓形狀" : "✨ 融合";
          const rw = Math.max(84, actLabel.length * 10 + 18);
          ctx.fillStyle = "rgba(56, 38, 24, 0.94)";
          this.roundRect(ctx, pos.x - rw / 2, pos.y - this.cellSize * 0.62 - 11, rw, 21, 10);
          ctx.fill();
          ctx.font = "900 11px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillStyle = plan.mode === "swallow_replace" ? "#ffe680" : "#fff8e2";
          ctx.fillText(actLabel, pos.x, pos.y - this.cellSize * 0.62 - 0.5);
          ctx.restore();
        }
      }
    }

    // 3. Placed Pieces
    for (const item of this.items) this.drawPiece(ctx, item, false);

    // 4. Idea B: High-Contrast Watercolor Color-Bleed Seams between touching different-color Slimes!
    for (const seam of this.colorBleedSeams) {
      const x1 = this.originX + (seam.gx1 ?? 0) * this.cellSize;
      const y1 = this.originY + (seam.gy1 ?? 0) * this.cellSize;
      const x2 = this.originX + (seam.gx2 ?? 0) * this.cellSize;
      const y2 = this.originY + (seam.gy2 ?? 0) * this.cellSize;
      seam.x1 = x1; seam.y1 = y1; seam.x2 = x2; seam.y2 = y2;
      const mx = (x1 + x2) * 0.5;
      const my = (y1 + y2) * 0.5;
      seam.mx = mx; seam.my = my;
      const isHov = this.hoveredSeam === seam;

      ctx.save();
      const pulse = 0.72 + 0.26 * Math.sin(this.time * 5.2 + x1 * 0.1);

      // Soft dark storybook ink under-glow for crisp contrast on pastel slimes
      ctx.globalAlpha = isHov ? 0.68 : 0.34 * pulse;
      ctx.strokeStyle = isHov ? "#ffd95a" : "#443123";
      ctx.lineWidth = isHov ? 14 : 10.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      // Vibrant watercolor bleed core
      ctx.globalAlpha = Math.min(1, pulse + (isHov ? 0.28 : 0.1));
      ctx.strokeStyle = seam.mixColor;
      ctx.lineWidth = isHov ? 8 : 6;
      ctx.shadowColor = isHov ? "#ffe066" : seam.mixColor;
      ctx.shadowBlur = isHov ? 16 : 11;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      // Storybook circular stamp badge behind reaction icon
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 0.96;
      ctx.fillStyle = isHov ? "#fff5cc" : "#fff9ed";
      ctx.strokeStyle = isHov ? "#e8981a" : "rgba(68, 49, 35, 0.55)";
      ctx.lineWidth = isHov ? 2.4 : 1.6;
      ctx.beginPath();
      ctx.arc(mx, my, isHov ? 11.2 : 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.font = `${isHov ? 13 : 12}px sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(seam.icon, mx, my + 0.5);
      ctx.restore();
    }

    // 4b. v12.5 Support Gem Crystalline Rune-Links & Support Aura Energy Ribbons!
    for (const lk of this.synergyLinks) {
      const x1 = this.originX + (lk.gx1 ?? 0) * this.cellSize;
      const y1 = this.originY + (lk.gy1 ?? 0) * this.cellSize;
      const x2 = this.originX + (lk.gx2 ?? 0) * this.cellSize;
      const y2 = this.originY + (lk.gy2 ?? 0) * this.cellSize;
      lk.x1 = x1; lk.y1 = y1; lk.x2 = x2; lk.y2 = y2;
      const mx = (x1 + x2) * 0.5;
      const my = (y1 + y2) * 0.5;
      lk.mx = mx; lk.my = my;
      const isHov = this.hoveredSeam === lk;
      const isGem = lk.linkType === "gem";
      const pulse = 0.72 + 0.28 * Math.sin(this.time * 6.0 + mx * 0.08);

      ctx.save();
      // Subtle flowing energy thread between item centers through the shared seam
      if (lk.fromItem && lk.toItem) {
        const pFrom = this.getItemCenterPx(lk.fromItem);
        const pTo = this.getItemCenterPx(lk.toItem);
        ctx.globalAlpha = isHov ? 0.85 : (isGem ? 0.52 : 0.42);
        ctx.strokeStyle = isHov ? "#ffe066" : lk.color;
        ctx.lineWidth = isHov ? 3.5 : (isGem ? 2.4 : 2.0);
        ctx.setLineDash(isGem ? [4, 4] : [6, 4]);
        ctx.lineDashOffset = -this.time * 22;
        ctx.beginPath();
        ctx.moveTo(pFrom.x, pFrom.y);
        ctx.quadraticCurveTo(mx, my, pTo.x, pTo.y);
        ctx.stroke();
        ctx.setLineDash([]);

        // Animated flowing starlight bead traveling from Gem/Support -> Active Slime!
        const tFlow = (this.time * 0.95 + (lk.fromItem.uid * 0.37)) % 1;
        const bx = (1 - tFlow) * (1 - tFlow) * pFrom.x + 2 * (1 - tFlow) * tFlow * mx + tFlow * tFlow * pTo.x;
        const by = (1 - tFlow) * (1 - tFlow) * pFrom.y + 2 * (1 - tFlow) * tFlow * my + tFlow * tFlow * pTo.y;
        ctx.globalAlpha = 0.92;
        ctx.fillStyle = "#fff9d6";
        ctx.shadowColor = lk.color;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(bx, by, isHov ? 3.8 : 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      // Glowing shared-edge seam highlight
      ctx.globalAlpha = isHov ? 0.96 : 0.72 * pulse;
      ctx.strokeStyle = isHov ? "#ffe066" : lk.color;
      ctx.lineWidth = isHov ? 6.5 : 4.2;
      ctx.lineCap = "round";
      ctx.shadowColor = isHov ? "#ffe066" : lk.color;
      ctx.shadowBlur = isHov ? 14 : 8;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Miniature crystalline rune-badge on the shared seam (hover target!)
      ctx.globalAlpha = 0.96;
      ctx.fillStyle = isHov ? "#fff5cc" : (isGem ? "#f7f2ff" : "#fff9eb");
      ctx.strokeStyle = isHov ? "#e8981a" : lk.color;
      ctx.lineWidth = isHov ? 2.4 : 1.8;
      ctx.beginPath();
      if (isGem) {
        const r = isHov ? 10.5 : 8.8;
        ctx.moveTo(mx, my - r);
        ctx.lineTo(mx + r, my);
        ctx.lineTo(mx, my + r);
        ctx.lineTo(mx - r, my);
        ctx.closePath();
      } else {
        ctx.arc(mx, my, isHov ? 10.5 : 8.8, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.stroke();
      ctx.font = `${isHov ? 11.5 : 10}px sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(lk.icon, mx, my + 0.5);
      ctx.restore();
    }

    // 4c. v12.5 Golden Pair Outline when hovering any Seam or Synergy Link!
    if (this.hoveredSeam) {
      const pair = this.hoveredSeam.linkType === "bleed"
        ? [this.hoveredSeam.itemA, this.hoveredSeam.itemB]
        : [this.hoveredSeam.fromItem, this.hoveredSeam.toItem];
      ctx.save();
      ctx.strokeStyle = "rgba(255, 224, 102, 0.92)";
      ctx.lineWidth = 3;
      ctx.shadowColor = "#ffe066";
      ctx.shadowBlur = 10;
      for (const pit of pair) {
        if (!pit || !pit.relCells) continue;
        for (const [dx, dy] of pit.relCells) {
          const rx = this.originX + (pit.gx + dx) * this.cellSize + 3;
          const ry = this.originY + (pit.gy + dy) * this.cellSize + 3;
          this.roundRect(ctx, rx, ry, this.cellSize - 6, this.cellSize - 6, 12);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // 5. Idea C: Soft Omnidirectional Ripple Rings
    for (const wr of this.waveRings) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, (wr.life / wr.maxLife) * 0.45);
      ctx.strokeStyle = wr.color; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(wr.x, wr.y, wr.r, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    // 5b. v6.1 Rising Starlight Energy Pillars (Board -> Battle visual connection!)
    if (this.starBeams && this.starBeams.length > 0) {
      for (const sb of this.starBeams) {
        const ratio = Math.max(0, sb.life / sb.maxLife);
        ctx.save();
        const beamH = Math.max(16, sb.startY - sb.y);
        const beamW = sb.mega ? 12 : 7;
        const grad = ctx.createLinearGradient(sb.x, sb.y, sb.x, sb.startY);
        grad.addColorStop(0, "rgba(255, 252, 224, 0.95)");
        grad.addColorStop(0.45, sb.color);
        grad.addColorStop(1, "rgba(255, 255, 255, 0)");
        ctx.globalAlpha = ratio * 0.92;
        ctx.fillStyle = grad;
        ctx.fillRect(sb.x - beamW * 0.5, sb.y, beamW, beamH);
        ctx.font = `${sb.mega ? 18 : 14}px sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("⭐", sb.x, sb.y);
        ctx.restore();
      }
    }

    // 6. Dragged Piece (+ subtle touch tether line so finger never obscures target!)
    if (this.dragging) {
      if (this.dragging.isTouch && this.dragging.rawMouseY !== undefined) {
        ctx.save();
        ctx.strokeStyle = "rgba(110, 74, 42, 0.36)";
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(this.dragging.mouseX, this.dragging.rawMouseY);
        ctx.lineTo(this.dragging.mouseX, this.dragging.mouseY);
        ctx.stroke();
        ctx.restore();
      }
      this.drawPiece(ctx, this.dragging.item, true, this.dragging.mouseX, this.dragging.mouseY);
    }

    // 7. Sparkles & Steam
    for (const p of this.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // 8. v6.2 Diegetic Idle Merge Cue: connect first mergeable pair on board with a pulsing golden arc!
    if (!this.dragging && !(this.callbacks.isLocked && this.callbacks.isLocked())) {
      let mergePair = null;
      outerMerge: for (let i = 0; i < this.items.length; i++) {
        for (let j = i + 1; j < this.items.length; j++) {
          const mInfo = this.canMergeItems(this.items[i], this.items[j]);
          if (mInfo) { mergePair = { a: this.items[i], b: this.items[j], mInfo }; break outerMerge; }
        }
      }
      if (mergePair) {
        const pA = this.getItemCenterPx(mergePair.a);
        const pB = this.getItemCenterPx(mergePair.b);
        const mx = (pA.x + pB.x) * 0.5;
        const my = (pA.y + pB.y) * 0.5 - 16;
        const pulse = 0.6 + 0.4 * Math.sin(this.time * 5.5);
        ctx.save();
        ctx.strokeStyle = `rgba(255, 224, 102, ${0.55 + pulse * 0.4})`;
        ctx.lineWidth = 3;
        ctx.setLineDash([6, 5]);
        ctx.lineDashOffset = -this.time * 24;
        ctx.beginPath();
        ctx.moveTo(pA.x, pA.y);
        ctx.quadraticCurveTo(mx, my, pB.x, pB.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "rgba(74, 46, 18, 0.92)";
        this.roundRect(ctx, mx - 38, my - 10, 76, 20, 10);
        ctx.fill();
        ctx.strokeStyle = "#ffe066"; ctx.lineWidth = 1.6; ctx.stroke();
        ctx.fillStyle = "#ffe680";
        ctx.font = "900 10.5px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(mergePair.mInfo.kind === "gear_craft" ? "⚒️拖曳鍛造" : "✨拖曳疊合", mx, my);
        ctx.restore();
      }
    }

    // 8b. v4.0 Textless Diegetic Onboarding Gesture Halo (Wave 1 Prep only, disappears after 1 interaction)
    if (this.callbacks.getOnboardingCue) {
      const cue = this.callbacks.getOnboardingCue();
      if (cue) this.drawOnboardingCue(ctx, cue);
    }

    if (this.debugGridInfo) {
      ctx.save(); ctx.font = "9px monospace";
      for (const item of this.items) {
        if (!item.computed) continue;
        const pos = this.getItemCenterPx(item);
        ctx.fillStyle = "rgba(26, 18, 12, 0.84)";
        ctx.fillRect(pos.x - 30, pos.y + 10, 60, 13);
        ctx.fillStyle = "#ffe58f"; ctx.textAlign = "center";
        ctx.fillText(`P${item.pressure}% D${item.computed.finalDamage}`, pos.x, pos.y + 20);
      }
      ctx.restore();
    }
  }

  drawOnboardingCue(ctx, cue) {
    const t = this.time;
    const pulse = 0.55 + 0.45 * Math.sin(t * 4.2);

    if (cue === "reshape") {
      const slime = this.items.find(it => it.def.isSlime && (it.volume || it.relCells.length) >= 2);
      if (!slime && !this.dragging) return;
      const pos = this.dragging
        ? { x: this.dragging.mouseX, y: this.dragging.mouseY }
        : this.getItemCenterPx(slime);

      ctx.save();
      // Soft pulsing golden aura ring
      ctx.strokeStyle = `rgba(255, 212, 74, ${0.45 + pulse * 0.45})`;
      ctx.lineWidth = 3.5;
      ctx.setLineDash([7, 5]);
      ctx.lineDashOffset = -t * 24;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, this.cellSize * (0.72 + pulse * 0.14), 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Floating tactile keycap badge ("R ⟳") — minimal glyph, no sentence
      const bx = pos.x + this.cellSize * 0.56;
      const by = pos.y - this.cellSize * 0.54 - pulse * 4;
      ctx.fillStyle = "rgba(255, 250, 232, 0.96)";
      ctx.strokeStyle = "#b56c08";
      ctx.lineWidth = 2;
      this.roundRect(ctx, bx - 18, by - 12, 36, 24, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#5c3b16";
      ctx.font = "900 12px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("R ⟳", bx, by + 0.5);

      // Gentle animated pointer nudge if not yet dragging
      if (!this.dragging) {
        const hx = pos.x + Math.sin(t * 3.2) * 8;
        const hy = pos.y + this.cellSize * 0.48 + Math.cos(t * 3.2) * 4;
        ctx.font = "19px sans-serif";
        ctx.fillText("👆", hx, hy);
      }
      ctx.restore();
      return;
    }

    if (cue === "swallow") {
      const slime = this.items.find(it => it.def.isSlime && it.def.category === "active");
      if (!slime) return;
      const swallowItem = this.items.find(it => it.def.swallowable && this.canSwallow(slime, it.def));
      const slimePos = this.getItemCenterPx(slime);

      ctx.save();
      // Welcoming cyan target ring around the slime
      ctx.strokeStyle = `rgba(76, 201, 240, ${0.5 + pulse * 0.42})`;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(slimePos.x, slimePos.y, this.cellSize * (0.64 + pulse * 0.12), 0, Math.PI * 2);
      ctx.stroke();
      ctx.font = "16px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("🫧", slimePos.x, slimePos.y - this.cellSize * 0.62 - pulse * 3);

      // If a swallowable item (e.g. Wooden Sword) is on board, draw a curved gesture arc into the slime!
      if (swallowItem && !this.dragging) {
        const srcPos = this.getItemCenterPx(swallowItem);
        ctx.strokeStyle = `rgba(255, 217, 90, ${0.55 + pulse * 0.35})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(srcPos.x, srcPos.y, this.cellSize * (0.46 + pulse * 0.08), 0, Math.PI * 2);
        ctx.stroke();

        const cx = (srcPos.x + slimePos.x) * 0.5;
        const cy = Math.min(srcPos.y, slimePos.y) - this.cellSize * 0.65;
        ctx.strokeStyle = "rgba(76, 201, 240, 0.78)";
        ctx.lineWidth = 2.8;
        ctx.setLineDash([6, 5]);
        ctx.lineDashOffset = -t * 28;
        ctx.beginPath();
        ctx.moveTo(srcPos.x, srcPos.y);
        ctx.quadraticCurveTo(cx, cy, slimePos.x, slimePos.y);
        ctx.stroke();
        ctx.setLineDash([]);

        // Gliding luminous bead + pointer along the Bezier curve
        const u = (t * 0.75) % 1;
        const inv = 1 - u;
        const gx = inv * inv * srcPos.x + 2 * inv * u * cx + u * u * slimePos.x;
        const gy = inv * inv * srcPos.y + 2 * inv * u * cy + u * u * slimePos.y;
        ctx.fillStyle = "#fff8dc";
        ctx.strokeStyle = "#4cc9f0";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(gx, gy, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.font = "18px sans-serif";
        ctx.fillText("👆", gx + 4, gy + 14);
      }
      ctx.restore();
    }
  }

  unlockAllSlots() {
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) this.grid[r][c].unlocked = true;
    }
    this.computeCameraTarget(false);
    this.evaluateBoard();
    if (this.callbacks.onBoardChanged) this.callbacks.onBoardChanged();
  }

  drawPiece(ctx, item, isFloating, floatX = 0, floatY = 0) {
    const cells = item.relCells || item.def.cells;
    const cs = this.cellSize;
    const maxX = Math.max(...cells.map(p => p[0]));
    const maxY = Math.max(...cells.map(p => p[1]));

    let baseX, baseY;
    if (isFloating) {
      baseX = floatX - ((maxX + 1) * cs) / 2;
      baseY = floatY - ((maxY + 1) * cs) / 2;
    } else {
      baseX = this.originX + item.gx * cs;
      baseY = this.originY + item.gy * cs;
    }

    const centerX = baseX + ((maxX + 1) * cs) / 2;
    const centerY = baseY + ((maxY + 1) * cs) / 2;
    const isSlime = Boolean(item.def.isSlime);
    const isDeflated = !isFloating && item.deflateTimer > 0;

    let breathX = 1, breathY = 1, shiverX = 0, bobY = 0;
    if (!isFloating && isSlime && !item.isFallen && !isDeflated) {
      if (item.pressure >= 75) {
        shiverX = Math.sin(this.time * 46 + item.jigglePhase) * 2.2;
        breathX = 1.06; breathY = 0.96;
      } else {
        const spd = item.effectiveRigidity === "pudding" ? 6.5 : item.effectiveRigidity === "rigid" ? 1.5 : 3.4;
        const amp = item.effectiveRigidity === "pudding" ? 0.06 : item.effectiveRigidity === "rigid" ? 0.01 : 0.032;
        const b = Math.sin(this.time * spd + item.jigglePhase);
        breathX = 1 + b * amp; breathY = 1 - b * amp;
        bobY = -Math.abs(b) * (amp * 35);
      }
    }

    ctx.save();
    ctx.translate(centerX + shiverX, centerY + bobY + (isDeflated ? 6 : 0));
    ctx.rotate(item.tilt || 0);
    const pumpSwell = (!isFloating && isSlime && !isDeflated && (item.pumpLevel || 0) > 0)
      ? (1 + Math.min(0.14, item.pumpLevel * 0.02))
      : 1;
    ctx.scale(item.sx * breathX * pumpSwell, item.sy * breathY * pumpSwell);
    if (!isFloating && item.isFallen) ctx.globalAlpha = 0.45;

    ctx.shadowColor = isFloating ? "rgba(68, 49, 35, 0.28)" : "rgba(68, 49, 35, 0.14)";
    ctx.shadowBlur = isFloating ? 14 : 5;
    ctx.shadowOffsetY = isFloating ? 8 : 3;

    const pad = 4;
    const cellSet = new Set(cells.map(([dx, dy]) => `${dx},${dy}`));
    const cornerRad = isSlime ? (item.effectiveRigidity === "rigid" ? 9 : 16) : 9;

    if (item.def.isRainbow) {
      const shift = (this.time * 0.45) % 1;
      const grad = ctx.createLinearGradient(-cs, -cs, cs, cs);
      grad.addColorStop(0, `hsl(${(shift * 360) % 360}, 92%, 70%)`);
      grad.addColorStop(0.33, `hsl(${(shift * 360 + 110) % 360}, 92%, 68%)`);
      grad.addColorStop(0.66, `hsl(${(shift * 360 + 220) % 360}, 92%, 72%)`);
      grad.addColorStop(1, `hsl(${(shift * 360 + 320) % 360}, 92%, 72%)`);
      ctx.fillStyle = grad;
    } else if (item.secondColor) {
      const grad = ctx.createLinearGradient(-cs, -cs, cs, cs);
      grad.addColorStop(0, item.evoColor || item.def.color);
      grad.addColorStop(1, item.secondColor);
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = item.evoColor || item.def.color;
    }

    // Translucent jelly body (Phase 3: True Soft-Body Spring Contour for placed Slimes!)
    ctx.save();
    if (isSlime) ctx.globalAlpha = item.isFallen ? 0.48 : 0.84;
    if (isSlime && !isFloating && item.softBody && item.softBody.nodes.length >= 6) {
      item.softBody.traceSmoothPath(ctx);
      ctx.fill();

      // Diegetic Juice-Level Fill Charge clipped smoothly inside the elastic contour!
      if (item.def.category === "active" && !item.isFallen && !isDeflated && item.charge > 0.02) {
        ctx.save();
        ctx.clip();
        const totalW = (maxX + 1) * cs;
        const totalH = (maxY + 1) * cs;
        const fillH = totalH * Math.min(1, item.charge);
        ctx.fillStyle = "rgba(255, 255, 240, 0.34)";
        ctx.fillRect(-totalW / 2 - 12, totalH / 2 - fillH, totalW + 24, fillH + 12);
        ctx.restore();
      }

      // Soft storybook jelly rim highlight
      ctx.strokeStyle = "rgba(255, 255, 255, 0.32)";
      ctx.lineWidth = 2;
      item.softBody.traceSmoothPath(ctx);
      ctx.stroke();
    } else {
      for (const [dx, dy] of cells) {
        const rx = dx * cs - ((maxX + 1) * cs) / 2;
        const ry = dy * cs - ((maxY + 1) * cs) / 2;
        const extR = cellSet.has(`${dx + 1},${dy}`) ? pad + 3 : 0;
        const extB = cellSet.has(`${dx},${dy + 1}`) ? pad + 3 : 0;
        this.roundRect(ctx, rx + pad, ry + pad, cs - pad * 2 + extR, cs - pad * 2 + extB, cornerRad);
        ctx.fill();

        if (!isFloating && isSlime && item.def.category === "active" && !item.isFallen && !isDeflated && item.charge > 0.02) {
          ctx.save();
          ctx.clip();
          const fillH = (cs - pad * 2) * Math.min(1, item.charge);
          ctx.fillStyle = "rgba(255, 255, 240, 0.34)";
          ctx.fillRect(rx + pad, ry + cs - pad - fillH, cs - pad * 2 + extR, fillH);
          ctx.restore();
        }
      }
    }
    ctx.restore();
    ctx.shadowColor = "transparent";

    // Swallowed items bobbing visibly inside the translucent jelly belly (+ v12.5 direct hover hitboxes!)
    if (!isFloating) item.swallowHitboxes = [];
    if (isSlime && item.swallowed && item.swallowed.length > 0) {
      const scaleX = item.sx * breathX * pumpSwell;
      const scaleY = item.sy * breathY * pumpSwell;
      item.swallowed.forEach((swId, idx) => {
        const cellPt = cells[Math.min(cells.length - 1, idx + (cells.length > 1 ? 1 : 0))];
        // Spread slightly if multiple items share the same single cell
        const multiOffX = (cells.length === 1 && item.swallowed.length > 1) ? (idx === 0 ? -cs * 0.19 : cs * 0.19) : 0;
        const multiOffY = (cells.length === 1) ? cs * 0.17 : 0;
        const srx = cellPt[0] * cs - ((maxX + 1) * cs) / 2 + cs * 0.5 + multiOffX;
        const sry = cellPt[1] * cs - ((maxY + 1) * cs) / 2 + cs * 0.5 + multiOffY + Math.sin(this.time * 4 + idx) * 2.2;
        const bubbleR = Math.max(10.5, cs * 0.26);
        const isBellyHov = !isFloating && this.hoveredBelly && this.hoveredBelly.hostUid === item.uid && this.hoveredBelly.idx === idx;
        if (!isFloating) {
          item.swallowHitboxes.push({
            x: centerX + shiverX + srx * scaleX,
            y: centerY + bobY + (isDeflated ? 6 : 0) + sry * scaleY,
            r: Math.max(13, bubbleR * 1.15),
            idx,
            defId: swId
          });
        }
        ctx.save();
        ctx.fillStyle = isBellyHov ? "rgba(224, 252, 255, 0.72)" : "rgba(255, 255, 255, 0.34)";
        ctx.strokeStyle = isBellyHov ? "#4cc9f0" : "rgba(255, 255, 255, 0.72)";
        ctx.lineWidth = isBellyHov ? 2.6 : 1.4;
        if (isBellyHov) { ctx.shadowColor = "#4cc9f0"; ctx.shadowBlur = 10; }
        ctx.beginPath();
        ctx.arc(srx, sry, isBellyHov ? bubbleR + 2 : bubbleR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.globalAlpha = 0.96;
        ctx.font = `${Math.round(cs * (isBellyHov ? 0.42 : 0.37))}px sans-serif`;
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(this.getItemIconGlyph(swId), srx, sry + 0.5);
        ctx.restore();
      });
    }

    if (!isFloating) {
      let strokeCol = null, lw = 2.5;
      const tier = item.tier || 1;
      if (item.castFlash > 0) { strokeCol = `rgba(255, 248, 195, ${item.castFlash})`; lw = 4; }
      else if (item.uid === this.selectedUid) { strokeCol = "#443123"; lw = 2.6; }
      else if (tier >= 3) { strokeCol = `rgba(255, 206, 64, ${0.82 + 0.18 * Math.sin(this.time * 5.5)})`; lw = 3.8; }
      else if (tier === 2) { strokeCol = "rgba(245, 208, 97, 0.92)"; lw = 3.2; }
      else if (isSlime && item.isShiny) { strokeCol = `rgba(255, 215, 72, ${0.72 + 0.25 * Math.sin(this.time * 6)})`; lw = 3.2; }
      else if (isSlime && item.isFullBelly) { strokeCol = `rgba(255, 184, 77, ${0.65 + 0.25 * Math.sin(this.time * 4.5)})`; lw = 2.8; }
      else if (isSlime && item.effectiveRigidity === "rigid") { strokeCol = "rgba(185, 232, 255, 0.9)"; lw = 3; }
      else if (isSlime && item.pressure >= 75) { strokeCol = "rgba(255, 110, 72, 0.92)"; lw = 3; }
      if (strokeCol) {
        ctx.strokeStyle = strokeCol; ctx.lineWidth = lw;
        for (const [dx, dy] of cells) {
          const rx = dx * cs - ((maxX + 1) * cs) / 2;
          const ry = dy * cs - ((maxY + 1) * cs) / 2;
          this.roundRect(ctx, rx + pad, ry + pad, cs - pad * 2, cs - pad * 2, cornerRad - 1);
          ctx.stroke();
        }
      }
    }

    const [fx, fy] = cells[0];
    const hrx = fx * cs - ((maxX + 1) * cs) / 2;
    const hry = fy * cs - ((maxY + 1) * cs) / 2;
    const faceX = hrx + cs * 0.5, faceY = hry + cs * 0.52;

    if (isSlime) {
      ctx.fillStyle = "rgba(255, 255, 255, 0.42)";
      ctx.beginPath();
      ctx.ellipse(hrx + cs * 0.34, hry + cs * 0.27, cs * 0.16, cs * 0.085, -0.35, 0, Math.PI * 2);
      ctx.fill();

      this.drawDiegeticSlimeFace(ctx, faceX, faceY, item, isFloating);

      // v6.1 Multi-Cell Cute Eyes on every extra cell of a polyomino slime (matches storybook video!)
      if (cells.length > 1 && !item.isFallen && !(item.deflateTimer > 0)) {
        for (let ci = 1; ci < cells.length; ci++) {
          const [cdx, cdy] = cells[ci];
          const cx = cdx * cs - ((maxX + 1) * cs) / 2 + cs * 0.5;
          const cy = cdy * cs - ((maxY + 1) * cs) / 2 + cs * 0.52;
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(cx - 5.2, cy - 1, 3.8, 0, Math.PI * 2);
          ctx.arc(cx + 5.2, cy - 1, 3.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#3c281b";
          ctx.beginPath();
          ctx.arc(cx - 5.2, cy - 1, 1.9, 0, Math.PI * 2);
          ctx.arc(cx + 5.2, cy - 1, 1.9, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "rgba(255, 130, 120, 0.48)";
          ctx.beginPath();
          ctx.ellipse(cx - 8.5, cy + 3.2, 2.5, 1.5, 0, 0, Math.PI * 2);
          ctx.ellipse(cx + 8.5, cy + 3.2, 2.5, 1.5, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // v6.1 Comic white jiggle ticks (\\ //) around lively / pressured slimes!
      if (!isFloating && !item.isFallen && !(item.deflateTimer > 0) && (item.pressure >= 45 || item.castFlash > 0.1 || Math.abs(item.vsx || 0) > 0.6)) {
        ctx.save();
        ctx.strokeStyle = "rgba(255, 252, 240, 0.88)";
        ctx.lineWidth = 2.2;
        ctx.lineCap = "round";
        const tx = hrx + 4, ty = hry + 5;
        ctx.beginPath();
        ctx.moveTo(tx - 6, ty - 2); ctx.lineTo(tx - 2, ty + 2);
        ctx.moveTo(tx - 2, ty - 6); ctx.lineTo(tx + 1, ty - 1);
        ctx.stroke();
        ctx.restore();
      }

      // B5: Shiny Slime Sparkling Gold Star Badge & Rainbow Mythic Crest!
      if (item.def.isRainbow) {
        const spBob = Math.sin(this.time * 6.5 + item.jigglePhase) * 2.2;
        ctx.font = "13px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("🌈", hrx + cs - 10, hry + 9 + spBob);
      } else if (item.isShiny) {
        const spBob = Math.sin(this.time * 6 + item.jigglePhase) * 2;
        ctx.font = "13px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("✨", hrx + cs - 9, hry + 9 + spBob);
      }

      // v10.0 Diegetic Bubble Charge Pips (reflects Lv.3 fast-charge threshold 2 vs 3!)
      if (!isFloating && item.def.isBubble) {
        const bLv = this.callbacks.getCardLevel ? this.callbacks.getCardLevel(item.defId) : 1;
        const thresh = bLv >= 3 ? Math.max(2, (item.def.adjBubbleThreshold || 3) - 1) : (item.def.adjBubbleThreshold || 3);
        const cur = item.bubbleCharge || 0;
        for (let pi = 0; pi < thresh; pi++) {
          const px = faceX + (pi - (thresh - 1) * 0.5) * 8;
          const py = hry + cs - 9;
          ctx.fillStyle = pi < cur ? "#fff3a6" : "rgba(60, 35, 78, 0.35)";
          ctx.beginPath();
          ctx.arc(px, py, 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // v11.5 Diegetic Card Mastery Halo (Lv.3 soft gold sparkle / Lv.5 storybook star crest)
      if (!isFloating && !item.isFallen && !isDeflated) {
        const mLv = this.callbacks.getCardLevel ? this.callbacks.getCardLevel(item.defId) : 1;
        if (mLv >= 5) {
          const haloBob = Math.sin(this.time * 4.5 + item.jigglePhase) * 1.5;
          ctx.fillStyle = "#ffe66d";
          ctx.strokeStyle = "#8a5308";
          ctx.lineWidth = 1.4;
          ctx.font = "900 11px sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.strokeText("✦", faceX, hry + 9 + haloBob);
          ctx.fillText("✦", faceX, hry + 9 + haloBob);
        }
      }

      // v11.5 Diegetic Jelly Pump Balloon Badge (+1..+8)
      if (!isFloating && (item.pumpLevel || 0) > 0) {
        const pl = item.pumpLevel;
        const px = hrx + cs - 25;
        const py = hry + cs - 16;
        ctx.fillStyle = pl >= 5 ? "rgba(186, 48, 36, 0.94)" : "rgba(74, 46, 20, 0.88)";
        ctx.strokeStyle = pl >= 5 ? "#ffe066" : "#ff9fb6";
        ctx.lineWidth = 1.3;
        this.roundRect(ctx, px, py, 22, 13, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = pl >= 5 ? "#fff08a" : "#fff5f7";
        ctx.font = "900 9px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(`+${pl}`, px + 11, py + 6.8);
      }

      // v12.0 Hand-Drawn Evolution Tree Cosmetics (distinct T2 / T3 hats, horns, wings, shields & crowns!)
      if (!isFloating && item.evoVisualStyle && typeof window.drawSlimeEvolutionAccessory === "function") {
        window.drawSlimeEvolutionAccessory(ctx, item.evoVisualStyle, faceX, faceY, cs * 0.42, this.time, item.evoAccent || item.def.accent || "#ffe680");
      }

      // Last-Wave MVP Golden Crown (pure diegetic attribution, zero text wall!)
      if (!isFloating && this.mvpUid === item.uid) {
        const crownBob = Math.sin(this.time * 5) * 2.2;
        ctx.font = "15px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("👑", faceX, hry + 4 + crownBob);
      }
    } else {
      ctx.font = `${Math.round(cs * 0.46)}px sans-serif`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(item.def.category === "bag" ? "🎒" : this.getItemIconGlyph(item.def.id), 0, 1);
      if (item.def.craftOnly) {
        ctx.font = "11px sans-serif";
        ctx.fillText("✦", hrx + cs - 9, hry + 9);
      }
    }

    // v5.4 Tier Badge (★2 / 👑3) on both Slimes AND Support Gems!
    if ((item.tier || 1) >= 2) {
      const isT3 = item.tier >= 3;
      const bx = hrx + 4;
      const by = hry + 4;
      ctx.fillStyle = isT3 ? "rgba(128, 60, 6, 0.92)" : "rgba(68, 49, 35, 0.88)";
      ctx.strokeStyle = isT3 ? "#ffd95a" : "#f5d061";
      ctx.lineWidth = 1.2;
      this.roundRect(ctx, bx, by, 22, 13, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = isT3 ? "#ffe680" : "#fff4cc";
      ctx.font = "800 9px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(isT3 ? "👑3" : "★2", bx + 11, by + 6.8);
    }

    ctx.restore();
  }

  drawDiegeticSlimeFace(ctx, x, y, item, isFloating) {
    if (!isFloating && item.isFallen) {
      ctx.strokeStyle = "#4a3b31"; ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(x - 10, y - 4); ctx.lineTo(x - 4, y + 2); ctx.moveTo(x - 4, y - 4); ctx.lineTo(x - 10, y + 2);
      ctx.moveTo(x + 4, y - 4); ctx.lineTo(x + 10, y + 2); ctx.moveTo(x + 10, y - 4); ctx.lineTo(x + 4, y + 2);
      ctx.stroke();
      return;
    }

    // Pop & Deflate cute dizzy panting face + diegetic refill arc!
    if (!isFloating && item.deflateTimer > 0) {
      const spin = this.time * 8;
      ctx.strokeStyle = "#3c281b"; ctx.lineWidth = 2;
      // Animated swirling dizzy eyes
      ctx.beginPath();
      ctx.arc(x - 7, y - 1, 3.3, spin, spin + Math.PI * 1.45);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x + 7, y - 1, 3.3, -spin, -spin + Math.PI * 1.45);
      ctx.stroke();
      // Cute tongue-out panting
      ctx.fillStyle = "#ff7c8c";
      ctx.beginPath(); ctx.ellipse(x, y + 6.5, 3.6, 4.3, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(60, 40, 27, 0.35)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x, y + 4); ctx.lineTo(x, y + 9); ctx.stroke();

      // Subtle radial refill progress arc around face
      const progress = 1 - Math.max(0, item.deflateTimer / (item.deflateMax || 2.0));
      ctx.strokeStyle = "rgba(255, 250, 232, 0.85)";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(x, y, 16, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
      ctx.stroke();
      return;
    }

    const pressured = !isFloating && item.pressure >= 65;
    const happy = !isFloating && !pressured && (item.mood === "happy" || item.effectiveRigidity === "pudding");

    // Rosy cheeks deepen smoothly with pressure!
    const blushAlpha = Math.min(0.85, 0.35 + (item.pressure || 0) * 0.005);
    ctx.fillStyle = pressured ? `rgba(255, 55, 45, ${blushAlpha})` : `rgba(255, 130, 120, ${blushAlpha})`;
    ctx.beginPath();
    ctx.ellipse(x - 11, y + 4, pressured ? 5.2 : 3.8, pressured ? 3.2 : 2.2, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 11, y + 4, pressured ? 5.2 : 3.8, pressured ? 3.2 : 2.2, 0, 0, Math.PI * 2);
    ctx.fill();

    if (pressured) {
      ctx.strokeStyle = "#3c281b"; ctx.lineWidth = 2.3; ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x - 10, y - 4); ctx.lineTo(x - 5, y); ctx.lineTo(x - 10, y + 3);
      ctx.moveTo(x + 10, y - 4); ctx.lineTo(x + 5, y); ctx.lineTo(x + 10, y + 3);
      ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y + 5, 2.5, 0, Math.PI * 2); ctx.stroke();
    } else if (happy) {
      ctx.strokeStyle = "#3c281b"; ctx.lineWidth = 2.4; ctx.lineCap = "round";
      ctx.beginPath(); ctx.arc(x - 7, y - 1, 4, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
      ctx.beginPath(); ctx.arc(x + 7, y - 1, 4, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y + 3, 3.6, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    } else {
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.arc(x - 7, y - 1, 5.2, 0, Math.PI * 2); ctx.arc(x + 7, y - 1, 5.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#3c281b";
      ctx.beginPath(); ctx.arc(x - 7, y - 1, 2.7, 0, Math.PI * 2); ctx.arc(x + 7, y - 1, 2.7, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#3c281b"; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(x, y + 4.5, 2.3, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke();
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

window.BoardEngine = BoardEngine;

// v12.0 Shared Hand-Drawn Evolution Tree Cosmetics (renders on BOTH 7x6 Board & Live Battlefield!)
window.drawSlimeEvolutionAccessory = function drawSlimeEvolutionAccessory(ctx, style, x, y, r, time = 0, accent = "#ffe680") {
  if (!style) return;
  ctx.save();
  ctx.translate(x, y);
  const bob = Math.sin(time * 4.5) * 1.4;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  const drawCrown = (cy, fill, stroke, spikes = 3) => {
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-r * 0.55, cy);
    ctx.lineTo(-r * 0.62, cy - r * 0.45);
    ctx.lineTo(-r * 0.22, cy - r * 0.16);
    if (spikes >= 3) {
      ctx.lineTo(0, cy - r * 0.58);
      ctx.lineTo(r * 0.22, cy - r * 0.16);
    }
    ctx.lineTo(r * 0.62, cy - r * 0.45);
    ctx.lineTo(r * 0.55, cy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };

  const drawWings = (fill, stroke) => {
    const flap = Math.sin(time * 7.5) * 0.18;
    for (const dir of [-1, 1]) {
      ctx.save();
      ctx.translate(dir * r * 0.78, -r * 0.08 + bob * 0.5);
      ctx.scale(dir, 1);
      ctx.rotate(flap);
      ctx.fillStyle = fill;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(r * 0.55, -r * 0.58, r * 0.78, -r * 0.15);
      ctx.quadraticCurveTo(r * 0.52, r * 0.28, 0, r * 0.24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  };

  if (style === "horned_helm" || style === "obsidian_armor") {
    ctx.fillStyle = style === "obsidian_armor" ? "#4a3b3b" : "#804030";
    ctx.strokeStyle = "#3a2218";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, -r * 0.32, r * 0.62, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = accent;
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(dir * r * 0.44, -r * 0.55);
      ctx.quadraticCurveTo(dir * r * 0.85, -r * 0.95, dir * r * 0.72, -r * 1.05);
      ctx.quadraticCurveTo(dir * r * 0.45, -r * 0.78, dir * r * 0.26, -r * 0.68);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (style === "flame_wings_crown" || style === "titan_halo") {
    drawWings("rgba(255, 130, 56, 0.88)", "#7d2410");
    drawCrown(-r * 0.62 + bob * 0.4, "#ffd447", "#8a4208", 3);
  } else if (style === "ice_crown") {
    drawCrown(-r * 0.58 + bob * 0.4, "#b8f2ff", "#2e6d9c", 3);
  } else if (style === "frost_wings" || style === "storm_wings") {
    drawWings(style === "frost_wings" ? "rgba(184, 242, 255, 0.88)" : "rgba(218, 240, 255, 0.9)", "#3578a8");
    drawCrown(-r * 0.62 + bob * 0.4, "#e8fbff", "#2f6b96", 3);
  } else if (style === "sun_halo" || style === "prism_halo") {
    ctx.strokeStyle = style === "prism_halo" ? `hsl(${(time * 120) % 360}, 90%, 70%)` : "#ffd95a";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.76 + bob, r * 0.56, r * 0.18, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (style === "alchemy_flask") {
    ctx.fillStyle = "#c8ff78";
    ctx.strokeStyle = "#3a6e1c";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(r * 0.55, -r * 0.48 + bob, r * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (style === "hydra_crown") {
    drawCrown(-r * 0.56 + bob * 0.4, "#9ef048", "#2d6614", 3);
  } else if (style === "flower_crown") {
    const colors = ["#ff9ec4", "#ffe382", "#ffb8d6"];
    for (let i = -1; i <= 1; i++) {
      ctx.fillStyle = colors[i + 1];
      ctx.strokeStyle = "#8a4a60";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(i * r * 0.36, -r * 0.62 + Math.abs(i) * 2 + bob * 0.3, r * 0.21, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (style === "world_tree") {
    ctx.strokeStyle = "#7a5228";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.48); ctx.lineTo(0, -r * 0.92);
    ctx.moveTo(0, -r * 0.70); ctx.lineTo(-r * 0.36, -r * 0.96);
    ctx.moveTo(0, -r * 0.70); ctx.lineTo(r * 0.36, -r * 0.96);
    ctx.stroke();
    ctx.fillStyle = "#95f078";
    ctx.beginPath();
    ctx.arc(-r * 0.38, -r * 0.98, r * 0.18, 0, Math.PI * 2);
    ctx.arc(r * 0.38, -r * 0.98, r * 0.18, 0, Math.PI * 2);
    ctx.arc(0, -r * 1.04, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === "spike_helm" || style === "nova_star") {
    ctx.fillStyle = style === "nova_star" ? "#ffe066" : "#d0dae6";
    ctx.strokeStyle = "#4d3820";
    ctx.lineWidth = 1.5;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(i * r * 0.36 - r * 0.14, -r * 0.52);
      ctx.lineTo(i * r * 0.42, -r * 0.96);
      ctx.lineTo(i * r * 0.36 + r * 0.14, -r * 0.52);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (style === "tesla_rings" || style === "void_ring" || style === "prism_ring") {
    ctx.strokeStyle = style === "tesla_rings" ? "#fff080" : style === "void_ring" ? "#d9a8ff" : "#e5d0ff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.12, r * 0.38, Math.sin(time * 2.5) * 0.25, 0, Math.PI * 2);
    ctx.stroke();
  } else if (style === "thunder_crown" || style === "nebula_crown" || style === "hex_halo") {
    drawCrown(-r * 0.64 + bob * 0.5, style === "nebula_crown" ? "#b47fe8" : "#ffe066", "#4e2a70", 3);
  } else if (style === "bear_ears") {
    ctx.fillStyle = "#e6951e";
    ctx.strokeStyle = "#6e4210";
    ctx.lineWidth = 1.5;
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(dir * r * 0.56, -r * 0.58, r * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (style === "queen_bee") {
    drawWings("rgba(255, 250, 224, 0.85)", "#8a6828");
    drawCrown(-r * 0.62 + bob * 0.4, "#ffd447", "#7d4f08", 3);
  } else if (style === "knight_shield" || style === "paladin_wings") {
    if (style === "paladin_wings") drawWings("rgba(255, 246, 196, 0.9)", "#9c7018");
    // Front shiny kite shield on the right side!
    ctx.fillStyle = style === "paladin_wings" ? "#ffe680" : "#dbe6f2";
    ctx.strokeStyle = "#4d5c6e";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(r * 0.46, -r * 0.32);
    ctx.lineTo(r * 0.94, -r * 0.22);
    ctx.lineTo(r * 0.88, r * 0.36);
    ctx.lineTo(r * 0.66, r * 0.54);
    ctx.lineTo(r * 0.44, r * 0.34);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (style === "paladin_wings") drawCrown(-r * 0.62 + bob * 0.4, "#ffd95a", "#8a5a08", 3);
  } else if (style === "rainbow_seraph") {
    drawWings(`hsla(${(time * 90) % 360}, 92%, 75%, 0.88)`, "#a83878");
    drawCrown(-r * 0.66 + bob * 0.4, "#ffe66d", "#a83878", 3);
  }
  ctx.restore();
};
