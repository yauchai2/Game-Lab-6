// Main Game Controller v3.0 — Complete Soft-Body + Morph Gems + Empty-Space +
// Progressive Modes + Hero Equipment + Card Pool & Leveling + Gacha Shop + Milestone & Trial Events

(function () {
  const SAVE_KEY = "slime_grid_proto_v4";
  const PACK_COST = 60;
  const FORGE_COST = 50;
  const getCardUpgradeCost = (lv) => 35 + lv * 25;

  const defaultSave = {
    crystals: 0,
    upgrades: {
      root_pact: 0, slime_cap: 0, start_gold: 0, free_reroll: 0, extra_slots: 0,
      hero_hp: 0, start_shield: 0, hero_agility: 0,
      synergy_power: 0, shop_luck: 0, synth_mastery: 0
    },
    progress: { runsCompleted: 0, bestWave: 0, victories: 0, nightmareVictories: 0 },
    unlockedCards: [],
    cardLevels: {},
    ownedEquipment: {},
    equipped: { weapon: null, armor: null, trinket: null },
    discoveredRecipes: [],
    discoveredShapes: [],
    codexSpoilerMode: false,
    tutorialDone: false,
    onboardingReshapeDone: false,
    onboardingSwallowDone: false,
    metaStage: 0,
    unlockAllOverride: false
  };

  function deriveStageFromProgress(prog) {
    const bw = Number(prog?.bestWave || 0);
    const rc = Number(prog?.runsCompleted || 0);
    if (bw >= 8) return 4;
    if (bw >= 6 || rc >= 3) return 3;
    if (bw >= 4 || rc >= 2) return 2;
    if (bw >= 2 || rc >= 1) return 1;
    return 0;
  }

  function loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return structuredClone(defaultSave);
      const parsed = JSON.parse(raw);
      const prog = { ...defaultSave.progress, ...(parsed.progress || {}) };
      const derived = deriveStageFromProgress(prog);
      const savedStage = parsed.metaStage !== undefined ? Math.max(derived, Math.min(4, Number(parsed.metaStage) || 0)) : derived;
      return {
        crystals: Number(parsed.crystals || 0),
        upgrades: { ...defaultSave.upgrades, ...(parsed.upgrades || {}) },
        progress: prog,
        unlockedCards: Array.isArray(parsed.unlockedCards) ? parsed.unlockedCards : [],
        cardLevels: parsed.cardLevels && typeof parsed.cardLevels === "object" ? parsed.cardLevels : {},
        ownedEquipment: parsed.ownedEquipment && typeof parsed.ownedEquipment === "object" ? parsed.ownedEquipment : {},
        equipped: { ...defaultSave.equipped, ...(parsed.equipped || {}) },
        discoveredRecipes: Array.isArray(parsed.discoveredRecipes) ? parsed.discoveredRecipes : [],
        discoveredShapes: Array.isArray(parsed.discoveredShapes) ? parsed.discoveredShapes : [],
        codexSpoilerMode: Boolean(parsed.codexSpoilerMode),
        tutorialDone: Boolean(parsed.tutorialDone),
        onboardingReshapeDone: parsed.onboardingReshapeDone !== undefined ? Boolean(parsed.onboardingReshapeDone) : Boolean(parsed.tutorialDone),
        onboardingSwallowDone: parsed.onboardingSwallowDone !== undefined ? Boolean(parsed.onboardingSwallowDone) : Boolean(parsed.tutorialDone),
        metaStage: savedStage,
        unlockAllOverride: Boolean(parsed.unlockAllOverride)
      };
    } catch { return structuredClone(defaultSave); }
  }

  function writeSave(save) {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch {}
  }

  const initialSave = loadSave();
  const state = {
    save: initialSave,
    selectedDifficultyId: (initialSave.unlockAllOverride || initialSave.metaStage >= 3) ? "hard" : "normal",
    selectedModeId: "standard",
    selectedHeroId: GAME_DATA.HEROES[0].id,
    selectedCoreId: GAME_DATA.CORES[0].id,
    waveIndex: 0,
    gold: 3,
    freeBagPicksLeft: 0,
    rerollCountThisWave: 0,
    bagsBoughtThisRun: 0,
    bagsDroppedThisRun: 0,
    rainbowDroppedThisRun: false,
    bagOfferThisWave: null,
    alchemyPotItem: null,
    shopMode: "items",
    shopSlots: [],
    pendingTrialWave: false,
    pityCounter: 0,
    tutorialStep: 0
  };

  // DOM References
  const elWave = document.getElementById("wave-indicator");
  const elCore = document.getElementById("core-indicator");
  const elGold = document.getElementById("gold-indicator");
  const elCrystal = document.getElementById("crystal-indicator");
  const elSlotsCounter = document.getElementById("slots-counter");
  const elSlimesCapCounter = document.getElementById("slimes-cap-counter");
  const elHeroHp = document.getElementById("hero-hp-text");
  const elHeroShield = document.getElementById("hero-shield-badge");
  const elWaveBanner = document.getElementById("wave-banner");
  const elSynergySummary = document.getElementById("synergy-summary");
  const elInspector = document.getElementById("inspector-bar");
  const elShopTray = document.getElementById("shop-tray");
  const elOddsBadge = document.getElementById("odds-badge");
  const elPityBadge = document.getElementById("pity-badge");
  const elTooltip = document.getElementById("tooltip");
  const elSynthBar = document.getElementById("synthesis-bar");
  const elSynthText = document.getElementById("synthesis-text");
  const btnSynthesize = document.getElementById("btn-synthesize");

  const btnStartWave = document.getElementById("btn-start-wave");
  const btnRotate = document.getElementById("btn-rotate");
  const btnSpit = document.getElementById("btn-spit");
  const btnSell = document.getElementById("btn-sell");
  const btnReroll = document.getElementById("btn-reroll");
  const btnBuyBag = document.getElementById("btn-buy-bag");
  const btnSpeed = document.getElementById("btn-speed");
  const btnMute = document.getElementById("btn-mute");
  const btnUpgrades = document.getElementById("btn-upgrades");
  const btnDeck = document.getElementById("btn-deck");
  const btnRestart = document.getElementById("btn-restart");

  const modalStart = document.getElementById("modal-start");
  const modalUpgrades = document.getElementById("modal-upgrades");
  const modalDeck = document.getElementById("modal-deck");
  const modalMilestone = document.getElementById("modal-milestone");
  const modalTrialEvent = document.getElementById("modal-trial-event");
  const modalGameOver = document.getElementById("modal-gameover");

  let bot = null;

  function getUnlockedStage() {
    if (state.save.unlockAllOverride) return 4;
    if (bot && bot.enabled) return 4;
    return Math.max(0, Math.min(4, Number(state.save.metaStage || 0)));
  }

  let stageToastTimer = null;
  function showStageUnlockToast(stage) {
    const toast = document.getElementById("stage-unlock-toast");
    const info = (GAME_DATA.PROGRESSIVE_STAGES || []).find(s => s.stage === stage);
    if (!toast || !info) return;
    toast.innerHTML = `
      <div class="sut-icon">${info.icon}</div>
      <div class="sut-body">
        <strong>✨ 新章節解鎖：${info.title}</strong>
        <small>${info.shortHint}</small>
      </div>
    `;
    toast.classList.remove("hidden");
    toast.onclick = () => toast.classList.add("hidden");
    if (stageToastTimer) clearTimeout(stageToastTimer);
    stageToastTimer = setTimeout(() => toast.classList.add("hidden"), 5600);
  }

  function maybeAdvanceMetaStage() {
    const nextStage = deriveStageFromProgress(state.save.progress);
    if (nextStage > (state.save.metaStage || 0)) {
      state.save.metaStage = nextStage;
      writeSave(state.save);
      if (!(typeof bot !== "undefined" && bot.enabled)) {
        showStageUnlockToast(nextStage);
        SFX.playSynthesize();
      }
      return true;
    }
    return false;
  }

  function isHeroUnlocked(hero) {
    if (!hero) return false;
    return Boolean(state.save.unlockAllOverride) || getUnlockedStage() >= (hero.unlockStage || 0);
  }
  function getActiveDifficulty() { return (GAME_DATA.DIFFICULTIES || []).find(d => d.id === state.selectedDifficultyId) || { id: "normal", name: "普通", icon: "🌿", hpMult: 1.0, dmgMult: 1.0, spdMult: 1.0, crystalMult: 1.0 }; }
  function getActiveMode() { return GAME_DATA.MODES.find(m => m.id === state.selectedModeId) || GAME_DATA.MODES[0]; }
  function getActiveHero() {
    const found = GAME_DATA.HEROES.find(h => h.id === state.selectedHeroId);
    if (found && isHeroUnlocked(found)) return found;
    return GAME_DATA.HEROES.find(h => isHeroUnlocked(h)) || GAME_DATA.HEROES[0];
  }
  function getActiveCore() { return GAME_DATA.CORES.find(c => c.id === state.selectedCoreId) || GAME_DATA.CORES[0]; }
  function isCardUnlocked(def) { return !def.lockable || state.save.unlockedCards.includes(def.id) || state.save.unlockAllOverride; }
  function getCardLevel(defId) { return Math.max(1, Number(state.save.cardLevels[defId] || 1)); }
  function isDeckUnlocked() { return getUnlockedStage() >= 3 || (state.save.progress.runsCompleted || 0) >= 1 || (state.save.progress.bestWave || 0) >= 3; }

  function getEquipmentBonuses() {
    const out = { atk: 0, crit: 0, maxHp: 0, startShield: 0, pressureBonus: 0, slimeDmgPct: 0, slimeHpPct: 0, agilityBonus: 0, startGold: 0, rerollDiscount: 0, impulseBoost: 0, auraBoost: 0, reflectBonus: false };
    for (const slot of ["weapon", "armor", "trinket"]) {
      const eqId = state.save.equipped[slot];
      const eq = eqId ? GAME_DATA.HERO_EQUIPMENT[eqId] : null;
      const lv = eqId ? (state.save.ownedEquipment[eqId] || 0) : 0;
      if (!eq || lv <= 0) continue;
      const extra = lv - 1;
      out.atk += (eq.atk || 0) + (eq.atk ? extra * 3 : 0);
      out.crit += (eq.crit || 0);
      out.maxHp += (eq.maxHp || 0) + (eq.maxHp ? extra * 10 : 0);
      out.startShield += (eq.startShield || 0) + (eq.startShield ? extra * 4 : 0);
      out.pressureBonus += (eq.pressureBonus || 0) + (eq.pressureBonus ? extra * 0.04 : 0);
      out.slimeDmgPct += (eq.slimeDmgPct || 0) + (eq.slimeDmgPct ? extra * 0.05 : 0);
      out.slimeHpPct += (eq.slimeHpPct || 0) + (eq.slimeHpPct ? extra * 0.08 : 0);
      out.agilityBonus += (eq.agilityBonus || 0);
      out.startGold += (eq.startGold || 0);
      out.rerollDiscount += (eq.rerollDiscount || eq.freeReroll || 0);
      out.impulseBoost += (eq.impulseBoost || 0);
      out.auraBoost += (eq.auraBoost || 0);
      if (eq.reflectBonus) out.reflectBonus = true;
    }
    return out;
  }

  function getMetaBonuses() {
    const u = state.save.upgrades;
    const eq = getEquipmentBonuses();
    const root = u.root_pact || 0;
    return {
      startGold: root * 2 + (u.start_gold || 0) * 3 + eq.startGold,
      heroHp: root * 15 + (u.hero_hp || 0) * 22,
      slimeHpPct: (u.hero_hp || 0) * 0.12,
      startShield: (u.start_shield || 0) * 12,
      agilityMult: 1 + (u.hero_agility || 0) * 0.1 + eq.agilityBonus,
      synergyPower: (u.synergy_power || 0) * 0.12,
      shopLuck: (u.shop_luck || 0) * 0.08,
      synthMastery: (u.synth_mastery || 0) * 0.18,
      rerollDiscount: (u.free_reroll || 0) + eq.rerollDiscount,
      waveBonusGold: (u.free_reroll || 0),
      extraSlots: (u.extra_slots || 0),
      maxUnlockedSlots: Math.min(42, 12 + (u.extra_slots || 0) * 6),
      maxBagsPerRun: 1 + (u.extra_slots || 0),
      maxActiveSlimes: Math.min(6, 2 + (u.slime_cap || 0))
    };
  }

  const gachaAnim = typeof GachaAnimator !== "undefined" ? new GachaAnimator() : null;

  function isNodeUnlocked(node) {
    if (!node.requires || node.requires.length === 0) return true;
    return node.requires.every(reqId => (state.save.upgrades[reqId] || 0) >= 1);
  }

  const satchelPanel = document.querySelector(".satchel-panel");
  const tabBoard = document.getElementById("tab-board");
  const tabShop = document.getElementById("tab-shop");

  function setMobileTab(which) {
    if (!satchelPanel) return;
    satchelPanel.classList.toggle("mobile-show-board", which === "board");
    satchelPanel.classList.toggle("mobile-show-shop", which === "shop");
    if (tabBoard) tabBoard.classList.toggle("active", which === "board");
    if (tabShop) tabShop.classList.toggle("active", which === "shop");
    if (which === "board") setTimeout(() => board.resize(), 30);
    if (which === "shop" && typeof gravityBag !== "undefined") setTimeout(() => gravityBag.resize(), 30);
  }

  const board = new BoardEngine(document.getElementById("board-canvas"), {
    getHero: getActiveHero,
    getCore: getActiveCore,
    getMetaBonuses,
    getEquipmentBonuses,
    getCardLevel,
    getUnlockedStage,
    isLocked: () => battle.inBattle,
    onImpulseShield: (amt) => { battle.hero.shield += amt; },
    onBubbleBurst: (isLv5) => battle.triggerBubbleBurst(isLv5),
    onTutorialAction: (act) => advanceTutorial(act),
    getOnboardingCue: () => getOnboardingCue(),
    onRecipeDiscovered: (recipe) => {
      if (!recipe) return;
      const isNew = !state.save.discoveredRecipes.includes(recipe.id);
      if (isNew) {
        state.save.discoveredRecipes.push(recipe.id);
        writeSave(state.save);
      }
      const prefix = isNew ? "📖 新配方收錄編年史！" : "👑 配方進化成功：";
      showWaveBanner(`${prefix} ${recipe.icon} ${recipe.name}`, "boss");
    },
    onGearCrafted: (gearRec, resDef) => {
      if (!resDef) return;
      const gIcon = board.getItemIconGlyph ? board.getItemIconGlyph(resDef.id) : "⚒️";
      showWaveBanner(`⚒️ 傳說鍛造成功！${gIcon} ${resDef.name} 已裝配給主角！`, "boss");
    },
    onBoardChanged: () => {
      battle.syncCompanionsFromBoard();
      refreshUI();
    },
    onSelect: (item) => {
      disarmSellConfirm();
      updateInspector(item);
    },
    onRightClickItem: (item, cx, cy) => {
      if (!item || !item.def) return;
      recipeSidePinned = !recipeSidePinned;
      SFX.playRotate();
      showTooltip(item.def, item, cx, cy);
    },
    onHover: (payload, cx, cy) => {
      if (!payload) { hideTooltip(); return; }
      if (payload.hoverType === "seam" && payload.seam) {
        showSeamTooltip(payload.seam, cx, cy);
        return;
      }
      if (payload.hoverType === "belly" && payload.swDef) {
        showTooltip(payload.swDef, { def: payload.swDef, tier: 1, _bellyHost: payload.host, _swallowIdx: payload.swallowIdx }, cx, cy);
        return;
      }
      showTooltip(payload.def, payload, cx, cy);
    },
    onShopPurchase: (shopIndex, price, bagBody) => {
      const actualCost = bagBody ? gravityBag.getEffectivePrice(bagBody) : price;
      if (state.gold < actualCost) { SFX.playShiver(); return false; }
      state.gold -= actualCost;
      if (bagBody && !bagBody.stashed && bagBody.free && state.freeBagPicksLeft > 0) {
        state.freeBagPicksLeft--;
      }
      if (bagBody && bagBody.def?.isSlime) {
        recordDiscoveredShape(bagBody.def, bagBody.shapeCells);
      }
      if (!bagBody && state.shopSlots[shopIndex]) {
        state.shopSlots[shopIndex].sold = true;
        state.shopSlots[shopIndex].locked = false;
        state.bagsBoughtThisRun++;
        state.bagOfferThisWave = null;
      }
      if (actualCost > 0) SFX.playCoin();
      renderShop(false);
      refreshUI();
      return true;
    },
    onPlacementBlocked: (reason) => {
      if (reason === "slime_cap") {
        const cur = board.getActiveSlimeCount();
        const max = board.getMaxActiveSlimes();
        showWaveBanner(`🫧 場上史萊姆已達上限（${cur}/${max} 隻）！可拖曳同種合成升階，或至天賦樹升級席位（最高 6 隻）！`, "trial");
      } else if (reason === "slot_cap") {
        const cur = board.getUnlockedCount();
        const max = board.getMaxUnlockedSlots();
        showWaveBanner(`🎒 已達棋盤開格上限（${cur}/${max} 格）！可將多餘背包拖進 💰 回收換 +3 金幣，或至天賦樹擴充上限！`, "trial");
      }
    },
    onCancelGravityDrag: (bagBody) => {
      if (typeof gravityBag !== "undefined" && bagBody && bagBody.def) {
        const respawned = gravityBag.spawnBody(bagBody.def, bagBody.free, bagBody.x ?? null, bagBody.y ?? null, Boolean(bagBody.stashed), bagBody.shapeCells || null, Boolean(bagBody.isShiny), bagBody.tier || 1, Boolean(bagBody.earned), {
          swallowed: bagBody.swallowed, isHybrid: bagBody.isHybrid,
          evolvedRecipeId: bagBody.evolvedRecipeId, evolvedName: bagBody.evolvedName, evolvedIcon: bagBody.evolvedIcon,
          secondColor: bagBody.secondColor, secondElement: bagBody.secondElement
        });
        if (respawned) {
          respawned.locked = Boolean(bagBody.locked);
          respawned.vx *= 0.25;
          respawned.vy = Math.min(respawned.vy, 18);
        }
      }
    },
    onDropToGravityBag: (boardItem) => {
      if (typeof gravityBag !== "undefined" && boardItem && boardItem.def) {
        gravityBag.spawnBody(boardItem.def, true, null, null, true, boardItem.relCells || null, Boolean(boardItem.isShiny), boardItem.tier || 1, true, {
          swallowed: boardItem.swallowed, isHybrid: boardItem.isHybrid,
          evolvedRecipeId: boardItem.evolvedRecipeId, evolvedName: boardItem.evolvedName, evolvedIcon: boardItem.evolvedIcon,
          secondColor: boardItem.secondColor, secondElement: boardItem.secondElement
        });
        SFX.playDrop(false, false);
      }
    },
    onShapeDiscovered: (defId, shapeType) => {
      const def = GAME_DATA.ITEMS[defId];
      if (def) recordDiscoveredShape(def, null, shapeType);
    },
    onDragStateChange: (dragging) => {
      if (dragging) {
        if (elMiniSheet) elMiniSheet.classList.add("hidden");
        hideTooltip();
      }
      const fab = document.getElementById("btn-touch-morph");
      if (fab) {
        const dragCells = dragging?.item?.relCells || dragging?.item?.def?.cells;
        const canDragRotate = Boolean(dragCells && dragCells.length >= 2 && !(dragCells.length === 4 && Math.max(...dragCells.map(p => p[0])) === 1 && Math.max(...dragCells.map(p => p[1])) === 1));
        const show = Boolean(dragging && (dragging.item?.def?.isSlime || canDragRotate) && (dragging.isTouch || window.innerWidth <= 768));
        fab.classList.toggle("hidden", !show);
      }
      const ghost = document.getElementById("mobile-drag-ghost");
      if (ghost) {
        if (!dragging) {
          ghost.classList.add("hidden");
        } else {
          const def = dragging.item.def;
          const elIcon = { fire: "🔥", frost: "❄️", volt: "⚡", leaf: "🌿", arcane: "🔮", wind: "💨", rock: "🪨" }[def.element];
          const itemIcon = { item_sword: "🗡️", item_gear: "⚙️", item_onigiri: "🍙", item_chili: "🌶️", item_clover: "🍀", item_shield: "🛡️", gem_split: "💎", gem_orbit_morph: "🌀", gem_nova_morph: "✴️", gem_bounce_morph: "🟡", gem_chain: "⛓️", gem_fork: "🔱", gem_echo: "🔁", gem_conc_aoe: "🎯", gem_inc_aoe: "🌐", gem_heavy_kb: "🥊", gem_execute: "💀", gem_leech: "🩸", gem_homing: "🧭", gem_multistrike: "⚡", gem_boomerang: "🪃", gem_meteor: "☄️", gem_turret: "🗼", gem_trap_mine: "💣", gem_spiral: "🌪️", gem_beam_prism: "🔦", relic_windchime: "🎐", tool_knife: "🔪", tool_fuse: "💊", tool_mold: "🍪" }[def.id];
          ghost.style.background = def.color || "#fff4d9";
          ghost.textContent = itemIcon || elIcon || "🫧";
        }
      }
      if (!dragging && typeof gravityBag !== "undefined") {
        gravityBag.sellChuteHighlight = false;
        gravityBag.alchemyPotHighlight = false;
        if (gravityBag.updateDragHover) gravityBag.updateDragHover(null, 0, 0);
      }
    },
    onDragMove: (clientX, clientY, dragging) => {
      // Show floating cross-canvas ghost whenever pointer is outside #board-canvas (e.g. crossing from Gravity Bag!)
      const ghost = document.getElementById("mobile-drag-ghost");
      const yOff = dragging?.isTouch ? -36 : 0;
      if (ghost && dragging) {
        const bRect = board.canvas.getBoundingClientRect();
        const gx = clientX;
        const gy = clientY + yOff;
        const insideBoard = gx >= bRect.left && gx <= bRect.right && gy >= bRect.top && gy <= bRect.bottom;
        if (insideBoard) {
          ghost.classList.add("hidden");
        } else {
          ghost.style.left = `${gx}px`;
          ghost.style.top = `${gy}px`;
          ghost.classList.remove("hidden");
        }
      }
      if (typeof gravityBag === "undefined" || !gravityBag.canvas) return;
      const rect = gravityBag.canvas.getBoundingClientRect();
      const px = clientX - rect.left;
      const pyRaw = clientY - rect.top;
      const pyGhost = clientY + yOff - rect.top;
      const hitZone = (fn) =>
        (px >= 0 && px <= rect.width && pyRaw >= 0 && pyRaw <= rect.height && fn(px, pyRaw)) ||
        (dragging?.isTouch && px >= 0 && px <= rect.width && pyGhost >= 0 && pyGhost <= rect.height && fn(px, pyGhost));
      gravityBag.sellChuteHighlight = hitZone((x, y) => gravityBag.isInSellChute(x, y));
      gravityBag.alchemyPotHighlight = hitZone((x, y) => gravityBag.isInAlchemyPot(x, y));
      if (gravityBag.updateDragHover) {
        gravityBag.updateDragHover(dragging?.item || null, clientX, clientY);
      }
    },
    onDropToGravityBagTarget: (dragObj, clientX, clientY) => {
      if (typeof gravityBag === "undefined" || !gravityBag.findInteractionAtClient) return false;
      const inter = gravityBag.findInteractionAtClient(dragObj.item, clientX, clientY);
      if (!inter) return false;
      const tgt = inter.targetBody;
      const srcCost = (dragObj.isFromShop && dragObj.bagBody) ? gravityBag.getEffectivePrice(dragObj.bagBody) : 0;
      const tgtCost = gravityBag.getEffectivePrice(tgt);
      const totalCost = srcCost + tgtCost;
      if (state.gold < totalCost) {
        SFX.playShiver();
        showWaveBanner(`金幣不足以在行囊內合成（共需 ${totalCost}💰）！`, "normal");
        return false;
      }
      if (totalCost > 0) {
        state.gold -= totalCost;
        SFX.playCoin();
      }
      tgt.stashed = true;
      tgt.earned = true;
      tgt.free = true;
      tgt.price = 0;

      if (inter.mode === "bag_merge" && inter.mergeInfo) {
        const m = inter.mergeInfo;
        const newTier = Math.max(1, Math.min(3, m.nextTier || 2));
        tgt.tier = newTier;
        tgt.isShiny = Boolean(tgt.isShiny || dragObj.item.isShiny);
        if (m.recipe) {
          tgt.isHybrid = true;
          tgt.evolvedRecipeId = m.recipe.id;
          tgt.evolvedName = m.recipe.name;
          tgt.evolvedIcon = m.recipe.icon;
          tgt.secondColor = m.recipe.secondColor;
          if (dragObj.item.def?.element && dragObj.item.def.element !== tgt.def?.element) {
            tgt.secondElement = dragObj.item.def.element;
          }
          const isNew = !state.save.discoveredRecipes.includes(m.recipe.id);
          if (isNew) {
            state.save.discoveredRecipes.push(m.recipe.id);
            writeSave(state.save);
          }
        }
        if (tgt.def.isSlime) {
          const maxS = board.getMaxStomach({ def: tgt.def, volume: tgt.def.volume || 1, tier: tgt.tier || 1 });
          tgt.swallowed = [...(tgt.swallowed || []), ...(dragObj.item.swallowed || [])].slice(0, maxS);
        }
        tgt.sx = 1.38; tgt.sy = 0.68; tgt.vy = -120;
        SFX.playSynthesize(newTier);
        const label = m.recipe ? `${m.recipe.icon} ${m.recipe.name}` : `${newTier >= 3 ? "👑3階" : "★2階"} ${tgt.def.name}`;
        showWaveBanner(`✨ 行囊內合成成功：${label}！`, newTier >= 3 ? "boss" : "trial");
      } else if (inter.mode === "bag_swallow") {
        if (!tgt.swallowed) tgt.swallowed = [];
        tgt.swallowed.push(dragObj.item.defId || dragObj.item.def.id);
        tgt.sx = 1.35; tgt.sy = 0.72; tgt.vy = -95;
        const rec = board.matchRecipe("swallow", tgt.def.id, dragObj.item.defId || dragObj.item.def.id);
        if (rec) {
          tgt.tier = Math.max(tgt.tier || 1, rec.resultTier || 2);
          tgt.isHybrid = true;
          tgt.evolvedRecipeId = rec.id;
          tgt.evolvedName = rec.name;
          tgt.evolvedIcon = rec.icon;
          tgt.secondColor = rec.secondColor;
          if (!state.save.discoveredRecipes.includes(rec.id)) {
            state.save.discoveredRecipes.push(rec.id);
            writeSave(state.save);
          }
          SFX.playSynthesize(tgt.tier);
          showWaveBanner(`👑 行囊內吞噬進化：${rec.icon} ${rec.name}！`, "boss");
        } else {
          SFX.playSwallow();
          showWaveBanner(`🫧 行囊內吞噬成功：「${tgt.def.name}」已吞下「${dragObj.item.def.name}」！`, "normal");
        }
      }
      if (gravityBag.updateDragHover) gravityBag.updateDragHover(null, 0, 0);
      refreshUI();
      return true;
    },
    onDropToAlchemyPot: (dragObj, clientX, clientY) => {
      if (typeof gravityBag === "undefined" || !gravityBag.canvas) return false;
      const rect = gravityBag.canvas.getBoundingClientRect();
      const px = clientX - rect.left;
      const pyRaw = clientY - rect.top;
      const pyGhost = clientY + (dragObj.isTouch ? -36 : 0) - rect.top;
      const inPot =
        (px >= 0 && px <= rect.width && pyRaw >= 0 && pyRaw <= rect.height && gravityBag.isInAlchemyPot(px, pyRaw)) ||
        (dragObj.isTouch && px >= 0 && px <= rect.width && pyGhost >= 0 && pyGhost <= rect.height && gravityBag.isInAlchemyPot(px, pyGhost));
      if (!inPot) {
        return false;
      }
      gravityBag.alchemyPotHighlight = false;
      const def = dragObj.item?.def;
      if (!def) return false;
      const isFreePick = Boolean(dragObj.bagBody && !dragObj.bagBody.stashed && dragObj.bagBody.free && state.freeBagPicksLeft > 0);
      if (dragObj.isFromShop && dragObj.bagBody && !dragObj.bagBody.stashed && !dragObj.bagBody.earned && !isFreePick) {
        SFX.playShiver();
        showWaveBanner("尚未購買的商店貨品無法投入煉金鍋！", "normal");
        return false;
      }
      if (def.category === "bag" || def.category === "tool") {
        SFX.playShiver();
        showWaveBanner("擴張背包與手術耗材無法投入煉金鍋重鑄！", "normal");
        return false;
      }
      if (isFreePick) state.freeBagPicksLeft--;
      const packed = {
        def,
        tier: dragObj.item.tier || 1,
        isShiny: Boolean(dragObj.item.isShiny),
        swallowed: [...(dragObj.item.swallowed || [])],
        swallowedTiers: [...(dragObj.item.swallowedTiers || [])],
        shapeCells: dragObj.item.relCells ? dragObj.item.relCells.map(p => [...p]) : (def.cells || [[0, 0]]).map(p => [...p]),
        evolvedRecipeId: dragObj.item.evolvedRecipeId || null,
        evolvedName: dragObj.item.evolvedName || null,
        evolvedIcon: dragObj.item.evolvedIcon || null,
        isHybrid: Boolean(dragObj.item.isHybrid),
        secondColor: dragObj.item.secondColor || null,
        secondElement: dragObj.item.secondElement || null
      };
      if (!state.alchemyPotItem) {
        state.alchemyPotItem = packed;
        gravityBag.alchemyStored = packed;
        SFX.playSwallow();
        showWaveBanner(`🍲 已投入【${packed.evolvedName || def.name}】(1/2)！再拖入 1 件即可重鑄 3 選 1（點擊鍋子可取出）`, "normal");
        refreshUI();
        return true;
      }
      const firstItem = state.alchemyPotItem;
      state.alchemyPotItem = null;
      gravityBag.alchemyStored = null;
      openAlchemyModal(firstItem, packed);
      refreshUI();
      return true;
    },
    onDropToSellChute: (dragObj, clientX, clientY) => {
      if (typeof gravityBag === "undefined" || !gravityBag.canvas) return false;
      const rect = gravityBag.canvas.getBoundingClientRect();
      const px = clientX - rect.left;
      const pyRaw = clientY - rect.top;
      const pyGhost = clientY + (dragObj.isTouch ? -36 : 0) - rect.top;
      const inChute =
        (px >= 0 && px <= rect.width && pyRaw >= 0 && pyRaw <= rect.height && gravityBag.isInSellChute(px, pyRaw)) ||
        (dragObj.isTouch && px >= 0 && px <= rect.width && pyGhost >= 0 && pyGhost <= rect.height && gravityBag.isInSellChute(px, pyGhost));
      if (inChute) {
        gravityBag.sellChuteHighlight = false;
        const def = dragObj.item.def;
        const isAtSlotCap = board.getUnlockedCount() >= board.getMaxUnlockedSlots();
        const isCapBag = def?.category === "bag" && isAtSlotCap;
        // v8.0 Exploit Fix: Never allow recycling unbought shop offers for free gold (except cap-blocked free bags)!
        if (!isCapBag && dragObj.isFromShop && dragObj.bagBody && !dragObj.bagBody.stashed && !dragObj.bagBody.earned) {
          SFX.playShiver();
          showWaveBanner("尚未購買的貨品無法回收變現！", "normal");
          return false;
        }
        const refund = isCapBag ? 3 : Math.max(1, Math.floor((def.price || 4) * 0.40) + ((dragObj.item.swallowed || []).length));
        const restoreItem = () => {
          if (dragObj.isFromShop && dragObj.bagBody) {
            gravityBag.dropItems([{
              def: dragObj.bagBody.def,
              free: dragObj.bagBody.free,
              stashed: dragObj.bagBody.stashed,
              earned: dragObj.bagBody.earned,
              shapeCells: dragObj.bagBody.shapeCells,
              isShiny: dragObj.bagBody.isShiny,
              tier: dragObj.bagBody.tier,
              swallowed: dragObj.bagBody.swallowed
            }]);
          } else if (!dragObj.isFromShop && dragObj.origGx >= 0 && board.canPlaceCells(dragObj.origGx, dragObj.origGy, dragObj.origRelCells)) {
            dragObj.item.gx = dragObj.origGx;
            dragObj.item.gy = dragObj.origGy;
            dragObj.item.relCells = dragObj.origRelCells;
            board.items.push(dragObj.item);
            board.evaluateBoard();
            battle.syncCompanionsFromBoard();
          } else if (!dragObj.isFromShop) {
            gravityBag.dropItems([{
              def: dragObj.item.def,
              stashed: true,
              free: true,
              shapeCells: dragObj.item.relCells,
              isShiny: Boolean(dragObj.item.isShiny),
              tier: dragObj.item.tier || 1,
              swallowed: dragObj.item.swallowed || []
            }]);
          }
          refreshUI();
        };
        const doConfirmSell = () => {
          state.gold += refund;
          SFX.playCoin();
          showWaveBanner(`💰 已回收「${dragObj.item.evolvedName || def.name}」獲得 +${refund} 金幣！`, "normal");
          board.evaluateBoard();
          battle.syncCompanionsFromBoard();
          refreshUI();
        };
        openSellConfirmModal({
          item: dragObj.item,
          def,
          refund,
          isCapBag,
          onConfirm: doConfirmSell,
          onCancel: restoreItem
        });
        return true;
      }
      return false;
    }
  });

  function recordDiscoveredShape(def, shapeCells, forcedShapeType = null) {
    if (!def || !def.isSlime) return;
    const shape = shapeCells ? board.classifyShape(shapeCells) : { type: forcedShapeType, glyph: "✨", label: forcedShapeType || "" };
    if (!shape.type) return;
    const key = `${def.id}::${shape.type}`;
    if (!state.save.discoveredShapes.includes(key)) {
      state.save.discoveredShapes.push(key);
      writeSave(state.save);
      showWaveBanner(`✨ 新形狀收錄！${def.name}（${shape.glyph} ${shape.label}）`, "trial");
    }
  }

  const elGravityBagWrap = document.getElementById("gravity-bag-wrap");
  const gravityBag = new GravityBagEngine(document.getElementById("gravity-bag-canvas"), {
    getFreePicksLeft: () => state.freeBagPicksLeft,
    rollShapeCells: (def) => board.getRandomShapeVariant(def),
    onHover: (body, cx, cy) => {
      if (!body) { hideTooltip(); return; }
      const previewInst = (body.def.isSlime || (body.tier || 1) >= 2)
        ? {
            def: body.def, shapeInfo: body.shapeCells ? board.classifyShape(body.shapeCells) : null,
            pressure: 0, swallowed: body.swallowed || [], computed: null, isShiny: Boolean(body.isShiny),
            tier: body.tier || 1, evolvedName: body.evolvedName || null, evolvedIcon: body.evolvedIcon || null, isHybrid: Boolean(body.isHybrid)
          }
        : null;
      showTooltip(body.def, previewInst, cx, cy);
    },
    onHoverAlchemyPot: (cx, cy) => {
      const stored = state.alchemyPotItem;
      const catLabel = stored ? getAlchemyCategoryLabel(classifyAlchemyCategory(stored.def)) : null;
      showTooltip({
        id: "hud_alchemy_pot",
        demoKind: "ui_synthesize",
        name: stored ? `🍲 奇蹟煉金鍋（熬煮中 1/2）` : "🍲 奇蹟煉金鍋（2 合 1 定向重鑄）",
        customChips: stored
          ? [`鍋內：${stored.evolvedName || stored.def.name}`, `建議再丟 1 件${catLabel}`, "點擊鍋子可取出"]
          : ["💎 2寶石➔換新寶石", "⚔️ 2裝備➔配方偏向", "🫧 2史萊姆➔25%閃光", "✨ 20%大成功升階"],
        desc: stored
          ? `鍋裡正熬煮著「${stored.evolvedName || stored.def.name}」！再拖入 1 件已擁有物品即可觸發 3 選 1 定向重鑄（保底繼承最高階數，20% 機率大成功再升 1 階）；反悔直接點擊鍋子即可取出！`
          : "拖入任意 2 件多餘的已擁有物品（輔助寶石、裝備、史萊姆或配件），即可煉金 3 選 1 重鑄成同類全新好物（必排除原物、裝備優先偏向場上缺件配方、20% 機率大成功升階）！"
      }, null, cx, cy);
    },
    onClickAlchemyPot: () => {
      if (battle.inBattle) {
        SFX.playShiver();
        showWaveBanner("戰鬥中無法操作煉金鍋，請等本波結束！", "normal");
        return;
      }
      if (state.alchemyPotItem) {
        const st = state.alchemyPotItem;
        state.alchemyPotItem = null;
        gravityBag.alchemyStored = null;
        gravityBag.spawnBody(st.def, true, null, null, true, st.shapeCells, st.isShiny, st.tier || 1, true, {
          swallowed: st.swallowed, isHybrid: st.isHybrid,
          evolvedRecipeId: st.evolvedRecipeId, evolvedName: st.evolvedName, evolvedIcon: st.evolvedIcon,
          secondColor: st.secondColor, secondElement: st.secondElement
        });
        SFX.playBoing(0);
        showWaveBanner(`🍲 已從煉金鍋取出「${st.evolvedName || st.def.name}」放回行囊！`, "normal");
        refreshUI();
      } else {
        SFX.playRotate();
        showWaveBanner("🍲 拖入 2 件已擁有物品（寶石／裝備／史萊姆／配件）至此鍋，即可 3 選 1 定向重鑄！", "normal");
      }
    },
    onTapBody: (body) => openBagMiniSheet(body),
    canMergeBodies: (dragItem, targetBody) => {
      if (!dragItem || !targetBody || battle.inBattle) return null;
      const fakeTgt = {
        uid: -200 - targetBody.uid, defId: targetBody.def.id, def: targetBody.def,
        tier: targetBody.tier || 1, evolvedRecipeId: targetBody.evolvedRecipeId || null
      };
      return board.canMergeItems ? board.canMergeItems(dragItem, fakeTgt) : null;
    },
    canSwallowInBag: (dragItem, targetBody) => {
      if (!dragItem || !targetBody || battle.inBattle || getUnlockedStage() < 1) return false;
      if (!targetBody.def?.isSlime || !dragItem.def?.swallowable || dragItem.def?.heroGear) return false;
      const maxS = board.getMaxStomach({ def: targetBody.def, volume: targetBody.def.volume || 1, tier: targetBody.tier || 1 });
      return (targetBody.swallowed?.length || 0) + (dragItem.def.volume || 1) <= maxS;
    },
    canMergeWithBoard: (body) => {
      if (!body || !body.def || battle.inBattle) return false;
      const fakeSrc = { uid: -1, defId: body.def.id, def: body.def, tier: body.tier || 1, evolvedRecipeId: body.evolvedRecipeId || null };
      return board.items.some(it => board.canMergeItems && board.canMergeItems(fakeSrc, it));
    },
    onRightClickBody: (body) => {
      if (battle.inBattle || !body || !body.def) return;
      const isOwned = Boolean(body.stashed || body.earned || (body.free && state.freeBagPicksLeft > 0));
      if (!isOwned && body.def.category !== "bag") {
        // Unbought shop offer -> Toggle Lock so it persists across rerolls!
        body.locked = !body.locked;
        SFX.playRotate();
        showWaveBanner(
          body.locked
            ? `🔒 已鎖定「${body.def.name}」，下次重抽時將保留於行囊！`
            : `🔓 已解除鎖定「${body.def.name}」`,
          "normal"
        );
        return;
      }
      if (body.def.category === "bag") {
        const atCap = board.getUnlockedCount() >= board.getMaxUnlockedSlots();
        SFX.playRotate();
        showWaveBanner(
          atCap
            ? "🎒 已達開格上限！請拖曳至右下「💰 回收」換取 +3 金幣！"
            : "🎒 請直接拖曳擴張背包至棋盤邊界開墾新格！",
          "normal"
        );
        return;
      }
      // Owned / Free item -> Quick Auto-Place onto an open Board slot!
      if (body.def.category === "active" && !board.canAddActiveSlime(body.def)) {
        SFX.playShiver();
        showWaveBanner("🫧 場上史萊姆已達上限！請直接拖曳到同種身上合成升階！", "trial");
        return;
      }
      const placed = board.tryAutoPlace(body.def.id, {
        relCells: body.shapeCells,
        isShiny: Boolean(body.isShiny),
        tier: body.tier || 1,
        swallowed: body.swallowed || [],
        evolvedRecipeId: body.evolvedRecipeId || null,
        evolvedName: body.evolvedName || null,
        evolvedIcon: body.evolvedIcon || null,
        isHybrid: Boolean(body.isHybrid),
        secondColor: body.secondColor || null,
        secondElement: body.secondElement || null
      });
      if (placed) {
        if (!body.stashed && body.free && state.freeBagPicksLeft > 0) state.freeBagPicksLeft--;
        gravityBag.removeBody(body.uid);
        SFX.playDrop(false, false);
        battle.syncCompanionsFromBoard();
        refreshUI();
      } else {
        SFX.playShiver();
        showWaveBanner("棋盤暫無足夠空位，請調整擺位或拖曳重疊換位／合成！", "normal");
      }
    },
    onGrab: (body, clientX, clientY, isTouch = false, pointerId = null) => {
      if (battle.inBattle) { showWaveBanner("戰鬥中無法更動行囊，請等待本波結束！", "normal"); return; }
      const effPrice = gravityBag.getEffectivePrice(body);
      if (state.gold < effPrice) {
        SFX.playShiver();
        if (isTouch || window.innerWidth <= 768) {
          openBagMiniSheet(body);
        } else {
          showWaveBanner(`金幣不足（需要 ${effPrice}💰，可右鍵 🔒 鎖定留到下次重抽）！`, "normal");
        }
        return;
      }
      hideTooltip();
      if (elMiniSheet) elMiniSheet.classList.add("hidden");
      gravityBag.removeBody(body.uid);
      board.startShopDrag(body.def, -1, clientX, clientY, body, isTouch, pointerId);
      const ghost = document.getElementById("mobile-drag-ghost");
      if (ghost) {
        ghost.style.left = `${clientX}px`;
        ghost.style.top = `${clientY + (isTouch ? -36 : 0)}px`;
        ghost.classList.remove("hidden");
      }
    },
    shouldPulseSwallow: () => getOnboardingCue() === "swallow" && !board.items.some(it => it.def.swallowable)
  });

  const ENEMY_HOVER_TIPS = {
    goblin: "輕巧快速的雜兵前鋒，成群結隊從右側湧向我方左側陣地。",
    bat: "高速突襲的空中魔物：會飄浮在半空並定期俯衝落地；弓箭主角與遠程史萊姆可對空 +25% 增傷！",
    hornet_sprite: "中型空中單位：盤旋射擊並施放『毒刺俯衝』紅圈！可用對空史萊姆、弓箭主角或重力漩渦／冰凍擊墜！",
    wind_griffin: "大型空中精英：輪流施放『雙翼風刃』與『高空俯衝重擊』！閃開俯衝後會露出 1.6 秒落地破綻！",
    shroom_brute: "中型重擊手：蓄力畫出紅圈施放『孢子重砸』，可拖曳硬坦頂前排或將脆皮拉開紅圈！",
    knight: "中型鐵盾前排：定期舉盾獲得『60% 減傷』姿態，可用元素異常或高壓爆發擊破！",
    mage: "後排法師：召喚紅色落雷法陣並為隊友施加護盾，可拖曳單位微調站位避開落雷！",
    elite_slime_guard: "大型精英衝鋒手：直線鎖定猛撞！閃開衝撞將令牠撞牆暈眩 1.8 秒（受擊 +35%）！",
    golem: "巨型岩石守衛：自帶厚重岩殼護盾！擊破護盾會觸發 1.6 秒『💫 碎甲破綻』任你反打！",
    boss_king_slime: "巨型頭目：躍起施放『泰山壓頂』紅圈巨砸！閃出紅圈後大王將扁成煎餅暈眩 1.6 秒！",
    boss_dragon: "巨龍頭目：施放熔岩吐息與隕石雨，半血張開龍鱗護盾；擊破護盾可觸發 2.2 秒重創破綻！",
    boss_frost_dragon: "雙龍頭目：施放寒霜吐息與冰隕雨，半血張開寒冰龍鱗護盾；破盾後觸發 2.2 秒破防暈眩！",
    mimic: "罕見逃跑寶箱怪！趁牠溜出戰場前擊破即可爆出大量金幣與免費史萊姆蛋！"
  };

  function handleBattleEntityHover(hit, cx, cy) {
    if (!hit) { hideTooltip(); return; }
    if (hit.type === "enemy" && hit.ref) {
      const en = hit.ref;
      const affixLabel = en.affix === "armored" ? "🛡️ 堅韌詞綴" : en.affix === "grievous" ? "🩸 裂傷詞綴" : en.affix === "frenzied" ? "⚡ 狂怒詞綴" : "";
      const liveDmg = Math.round((en.def?.dmg || 0) * (battle.difficulty?.dmgMult || 1) * (battle.activeEventMod?.enemyDmgMult || 1));
      const chips = [
        `❤ ${Math.max(0, Math.ceil(en.hp))} / ${Math.ceil(en.maxHp)}`,
        `⚔ 攻 ${liveDmg}`
      ];
      if ((en.shield || 0) > 0) chips.push(`🛡 護盾 ${Math.ceil(en.shield)}`);
      if ((en.staggerTimer || 0) > 0) chips.push(`💫 破綻暈眩 (+35%受擊)`);
      if ((en.shieldStanceTimer || 0) > 0) chips.push(`🛡 舉盾減傷 60%`);
      if (affixLabel) chips.push(affixLabel);
      showTooltip({
        id: `live_enemy_${en.kind}`,
        kind: en.kind,
        demoKind: `monster_${en.kind}`,
        name: `${en.def?.isBoss ? "👑 " : en.def?.elite ? "⭐ " : ""}${en.def?.name || en.kind}`,
        color: en.def?.color,
        accent: en.def?.accent,
        customChips: chips,
        desc: ENEMY_HOVER_TIPS[en.kind] || "戰場魔物：從右側推進，善用左側前後排拖曳排陣迎戰！"
      }, null, cx, cy);
      return;
    }
    if (hit.type === "companion" && hit.ref?.item) {
      const c = hit.ref;
      const item = c.item;
      const extraChips = c.dead ? ["💤 倒地（下波恢復）"] : [`❤ 戰場 ${Math.max(0, Math.ceil(c.hp))} / ${Math.ceil(c.maxHp)}`, (c.homeRatioX ?? 0.5) >= 0.5 ? "🛡️ 前排站位" : "🏹 後排站位"];
      showTooltip({ ...item.def, customChips: extraChips }, item, cx, cy);
      return;
    }
    if (hit.type === "hero") {
      const hero = getActiveHero();
      const chips = [
        `❤ ${Math.ceil(battle.hero.hp)} / ${battle.hero.maxHp}`,
        `⚔ 普攻 ${battle.hero.baseAtk}`,
        `⭐ 覺醒 ${Math.round(battle.hero.awakening || 0)}%`
      ];
      if (battle.hero.shield > 0) chips.splice(1, 0, `🛡 護盾 ${Math.ceil(battle.hero.shield)}`);
      if ((battle.dodgeFrenzyTimer || 0) > 0) chips.push("✨ 完美閃避反打中!");
      showTooltip({
        ...hero,
        demoKind: hero.id,
        name: `${hero.icon} ${hero.name} · ${hero.title}`,
        customChips: chips,
        desc: hero.battleRule
      }, null, cx, cy);
      return;
    }
    if (hit.type === "base") {
      showTooltip({
        id: "live_sanctuary_base",
        demoKind: "mode_defense",
        name: "🌳 史萊姆聖樹基地",
        customChips: [`❤ ${Math.max(0, Math.ceil(battle.base.hp))} / ${battle.base.maxHp}`],
        desc: "聖樹防衛模式核心據點！位於左側後方，將前排坦克與盾衛拖到聖樹前方築起防線！"
      }, null, cx, cy);
    }
  }

  const battle = new BattleEngine(document.getElementById("battle-canvas"), board, {
    getHero: getActiveHero,
    onHoverEntity: handleBattleEntityHover,
    onFieldGold: (amt) => { state.gold += amt; refreshUI(); },
    onEarnStarDust: (amt, reason) => earnStarDust(amt, reason),
    onFieldSlimeDrop: (def, shapeCells) => {
      gravityBag.dropItems([{ def, free: true, earned: true, shapeCells }]);
      recordDiscoveredShape(def, shapeCells);
      SFX.playSynthesize();
    },
    onWaveCleared: handleWaveCleared,
    onDefeat: (reason) => handleRunEnd(false, reason)
  });

  // v8.9 Lightweight star-comet arc from popped Supply Chest bubble -> Gravity Bag!
  function spawnLootComet(originRect, def, isShiny = false) {
    if (!originRect || !elGravityBagWrap || typeof document === "undefined") return;
    const targetRect = elGravityBagWrap.getBoundingClientRect();
    if (!targetRect || targetRect.width <= 0) return;
    const sx = originRect.left + originRect.width * 0.5;
    const sy = originRect.top + originRect.height * 0.5;
    const tx = targetRect.left + targetRect.width * 0.5;
    const ty = targetRect.top + targetRect.height * 0.45;
    const mx = (sx + tx) * 0.5;
    const my = Math.min(sy, ty) - 54;

    const orb = document.createElement("div");
    orb.className = `loot-comet-orb${isShiny ? " shiny" : ""}`;
    orb.style.background = def?.color || "#ffd447";
    orb.style.left = `${sx}px`;
    orb.style.top = `${sy}px`;
    orb.textContent = isShiny ? "✨" : "⭐";
    document.body.appendChild(orb);

    const start = performance.now();
    const dur = 340;
    const step = (now) => {
      const t = Math.min(1, (now - start) / dur);
      const u = 1 - t;
      const x = u * u * sx + 2 * u * t * mx + t * t * tx;
      const y = u * u * sy + 2 * u * t * my + t * t * ty;
      orb.style.left = `${x}px`;
      orb.style.top = `${y}px`;
      orb.style.transform = `translate(-50%, -50%) scale(${1.15 - t * 0.45}) rotate(${t * 360}deg)`;
      orb.style.opacity = t > 0.8 ? String(Math.max(0, (1 - t) * 5)) : "1";
      if (t < 1) requestAnimationFrame(step);
      else orb.remove();
    };
    requestAnimationFrame(step);
  }

  // v8.0 Zero-Blocking Storybook Supply Chest Toys (lives strictly inside #battle-pane!)
  const chestStage = typeof ChestStageController !== "undefined"
    ? new ChestStageController(document.getElementById("chest-stage-overlay"), {
        getUnlockedStage,
        getGold: () => state.gold,
        spendGold: (amt) => {
          if (state.gold < amt) return false;
          state.gold -= amt;
          refreshUI();
          return true;
        },
        getLootPool: (upgraded) => getEligibleLootPool(true, upgraded),
        renderMiniPolyominoSVG: (def) => renderMiniPolyominoSVG(def),
        onShowTooltip: (def, isShiny, cx, cy) => showTooltip(def, isShiny ? { def, isShiny: true, tier: 1 } : null, cx, cy),
        onHideTooltip: () => hideTooltip(),
        onResizeNeeded: () => { if (typeof scheduleAllResizes === "function") scheduleAllResizes(); },
        onClaim: (chosen, bonusGold, originRect = null) => {
          state.shopMode = "items";
          if (elGravityBagWrap) elGravityBagWrap.classList.remove("hidden");
          elShopTray.classList.add("hidden");
          spawnLootComet(originRect, chosen.def, Boolean(chosen.isShiny));
          gravityBag.dropItems([{ def: chosen.def, free: true, earned: true, isShiny: Boolean(chosen.isShiny) }]);
          if (bonusGold > 0) state.gold += bonusGold;
          if (SFX.playChestBurst) SFX.playChestBurst();
          else SFX.playSynthesize();
          const coinTxt = bonusGold > 0 ? `（餘下氣泡化作 +${bonusGold}💰）` : "";
          showWaveBanner(`🎁 「${chosen.isShiny ? "✨ " : ""}${chosen.def.name}」已飛入行囊${coinTxt}！`, "trial");
          refreshUI();
        },
        onSkipGold: (amt) => {
          state.gold += amt;
          SFX.playCoin();
          showWaveBanner(`💰 已改領 +${amt} 金幣！`, "normal");
          refreshUI();
        }
      })
    : null;

  if (tabBoard && tabShop) {
    setMobileTab("board");
    tabBoard.addEventListener("click", () => setMobileTab("board"));
    tabShop.addEventListener("click", () => setMobileTab("shop"));
  }

  function getEligibleLootPool(excludeTools = false, allowNextWave = false) {
    const stage = getUnlockedStage();
    const waveNum = state.waveIndex + 1 + (allowNextWave ? 1 : 0);
    let pool = Object.values(GAME_DATA.ITEMS).filter(it => {
      if (it.unbuyable) return false;
      if (excludeTools && it.category === "tool") return false;
      if (!isCardUnlocked(it)) return false;
      if ((it.unlockStage || 0) > stage) return false;
      if ((it.minWave || 1) > waveNum) return false;
      return true;
    });
    if (pool.length < 3) {
      pool = Object.values(GAME_DATA.ITEMS).filter(it => !it.unbuyable && (!excludeTools || it.category !== "tool") && isCardUnlocked(it) && (it.unlockStage || 0) <= stage);
    }
    return pool.length > 0 ? pool : Object.values(GAME_DATA.ITEMS).filter(it => !it.unbuyable && it.category !== "tool");
  }

  function startNewRun() {
    const stage = getUnlockedStage();
    const meta = getMetaBonuses();
    const core = getActiveCore();
    const hero = getActiveHero();
    const mode = getActiveMode();

    const diff = getActiveDifficulty();
    state.waveIndex = 0;
    state.gold = 3 + meta.startGold;
    state.stardust = 0;
    state.freeBagPicksLeft = 0;
    state.rerollCountThisWave = 0;
    state.bagsBoughtThisRun = 0;
    state.bagsDroppedThisRun = 0;
    state.rainbowDroppedThisRun = false;
    state.bagOfferThisWave = null;
    state.alchemyPotItem = null;
    if (typeof gravityBag !== "undefined") gravityBag.alchemyStored = null;
    state.pityCounter = 0;
    state.shopMode = "items";
    hideTooltip();
    if (chestStage && chestStage.isOpen()) chestStage.close();

    // v8.0 Progressive Growing Board: starts compact at 3x2 (6 tiles) + meta extraSlots!
    board.initGrid(meta.extraSlots);
    const starterId = stage < 2 ? "slime_fire_4" : (core.starterItem || "slime_fire_4");
    board.tryAutoPlace(starterId);
    board.evaluateBoard();

    battle.resetHeroForRun(100 + meta.heroHp, meta.agilityMult, mode.id, diff);
    battle.syncCompanionsFromBoard();

    gravityBag.clear();
    if (hero.starterItem && GAME_DATA.ITEMS[hero.starterItem]) {
      gravityBag.dropItems([{ def: GAME_DATA.ITEMS[hero.starterItem], free: true, earned: true }]);
    }
    rollShop(true, true, false, 1, false);
    state.tutorialStep = state.save.tutorialDone ? 3 : 0;
    renderTutorialBubble();
    document.body.classList.remove("in-camp");
    modalStart.classList.add("hidden");
    const modalCoreDraft = document.getElementById("modal-core-draft");
    if (modalCoreDraft) modalCoreDraft.classList.add("hidden");
    if (modalUpgrades) modalUpgrades.classList.add("hidden");
    if (modalDeck) modalDeck.classList.add("hidden");
    if (typeof codex !== "undefined" && codex.isOpen()) codex.close();
    modalGameOver.classList.add("hidden");
    battle.paused = false;
    refreshUI();
    if (typeof scheduleAllResizes === "function") scheduleAllResizes();
    const introMsg = stage === 0
      ? `${mode.icon} 第 1 波開始！把裝備或史萊姆放進棋盤，並可拖曳左側主角與史萊姆排前後排！`
      : `${mode.icon} ${mode.name}開始！直接拖曳左側主角與史萊姆分配前排坦克／後排遠程！`;
    showWaveBanner(introMsg, "normal");
  }

  function getRareChance() {
    const meta = getMetaBonuses();
    const cloverLuck = board.boardStats?.cloverLuck || 0;
    // v6.2 Strict Scarcity: Rare slimes & morph gems are truly scarce!
    return Math.min(0.45, 0.10 + meta.shopLuck + cloverLuck + state.waveIndex * 0.025);
  }

  function getMaxRerollsThisWave() {
    return state.waveIndex < 3 ? 1 : 2;
  }

  function getRerollCost() {
    const meta = getMetaBonuses();
    const core = getActiveCore();
    const discount = (meta.rerollDiscount || 0) + (getUnlockedStage() >= 2 ? (core.rerollDiscount || 0) : 0);
    // v8.0 Strict Scarcity: Never 0-gold free reroll spam! Floor is strictly 2 gold!
    return Math.max(2, 4 + state.rerollCountThisWave * 2 - discount);
  }

  function rollShop(ignoreLocks = false, animate = true, guaranteeRare = false, dropCount = 2, isFreeDrop = false) {
    const core = getActiveCore();
    const meta = getMetaBonuses();
    const rareChance = getRareChance();

    state.shopMode = "items";
    if (elGravityBagWrap) elGravityBagWrap.classList.remove("hidden");
    elShopTray.classList.add("hidden");
    // v6.2 Scarcity: Clear old unbought shop offers so items never pile up in the bag!
    if (gravityBag.clearUnboughtOffers) gravityBag.clearUnboughtOffers();

    const pool = getEligibleLootPool(false, false);
    const rarePool = pool.filter(it => it.rarity === "rare" || it.rarity === "epic" || it.isMorphGem || it.category === "tool");
    const drops = [];
    let pityApplied = false;
    for (let i = 0; i < dropCount; i++) {
      if (guaranteeRare && !pityApplied && rarePool.length > 0) {
        const chosen = rarePool[Math.floor(Math.random() * rarePool.length)];
        drops.push({ def: chosen, free: false });
        pityApplied = true;
        continue;
      }
      const wantRare = Math.random() < rareChance;
      const weighted = pool.map(it => {
        // v10.0 Smaller = Rarer natural weight hierarchy + v12.0 Hero Gear balanced category weight (prevents diluting Slimes!)
        let w = it.rarity === "epic" ? 0.22 : it.rarity === "rare" ? 0.58 : it.rarity === "uncommon" ? 1.0 : 1.55;
        if (it.heroGear) w *= 0.42;
        if (wantRare && (it.rarity === "rare" || it.rarity === "epic")) w *= (it.rarity === "epic" ? 2.4 : 2.2);
        if (!wantRare && it.rarity === "common") w *= 1.5;
        if (getUnlockedStage() >= 2 && core.bias?.element && it.element === core.bias.element) w *= core.bias.weightBonus;
        if (getUnlockedStage() >= 2 && core.bias?.category && it.category === core.bias.category) w *= core.bias.weightBonus;
        return { it, w };
      });
      const totalW = weighted.reduce((s, x) => s + x.w, 0);
      let r = Math.random() * totalW, chosen = weighted[0].it;
      for (const entry of weighted) { r -= entry.w; if (r <= 0) { chosen = entry.it; break; } }
      drops.push({ def: chosen, free: false });
    }

    // v10.0 + v12.5 Unified Low-Chance Free Expansion Bag Drop — 0% when board slot cap reached!
    const canDropBag =
      state.waveIndex >= 1 &&
      getUnlockedStage() >= 2 &&
      board.getUnlockedCount() < board.getMaxUnlockedSlots() &&
      board.getUnlockedCount() < 42 &&
      state.bagsDroppedThisRun < meta.maxBagsPerRun &&
      !gravityBag.bodies.some(b => b.def?.category === "bag");
    const bagChance = Math.min(0.18, 0.095 + (meta.shopLuck || 0) * 0.25);
    let droppedBag = null;
    if (canDropBag && Math.random() < bagChance) {
      const bags = GAME_DATA.CONTAINERS || [];
      if (bags.length > 0) {
        const bRoll = Math.random();
        droppedBag = bRoll < 0.44 ? bags[0] : bRoll < 0.84 ? (bags[1] || bags[0]) : (bags[2] || bags[0]);
        state.bagsDroppedThisRun++;
        drops.push({ def: droppedBag, free: true, earned: true });
      }
    }

    gravityBag.dropItems(drops);

    // Subtle greybox drop flash for exciting Epic 1-tile slimes or rare Free Expansion Bags!
    if (gachaAnim && !(typeof bot !== "undefined" && bot.enabled)) {
      if (droppedBag) {
        gachaAnim.playDropFlash({ icon: "🎒", label: `免費擴張背包掉入行囊：${droppedBag.name}！`, rarity: droppedBag.rarity || "rare" });
      } else {
        const epicHit = drops.find(d => d.def?.rarity === "epic");
        if (epicHit) {
          gachaAnim.playDropFlash({ icon: "⚡", label: `史詩單格現身：${epicHit.def.name}`, rarity: "epic" });
        }
      }
    }
    renderShop(false);
  }

  function renderShop(animate = false) {
    elShopTray.innerHTML = "";
    if (elOddsBadge) elOddsBadge.textContent = `稀有率 ${Math.round(getRareChance() * 100)}%`;
    if (elPityBadge) {
      const dots = state.pityCounter >= 2 ? "✨" : "●".repeat(state.pityCounter) + "○".repeat(3 - state.pityCounter);
      elPityBadge.textContent = dots;
      elPityBadge.removeAttribute("title");
      elPityBadge.classList.toggle("ready", state.pityCounter >= 2);
    }

    const onboardingSwallowShop = getOnboardingCue() === "swallow" && !board.items.some(it => it.def.swallowable);
    let pulsedOne = false;
    if (state.shopMode === "bags" && state.shopSlots.length === 0) {
      const meta = getMetaBonuses();
      const atSlotCap = board.getUnlockedCount() >= board.getMaxUnlockedSlots();
      const atBagQuota = state.bagsBoughtThisRun >= meta.maxBagsPerRun;
      const msgTitle = atSlotCap
        ? `🔒 已達棋盤開格上限（${board.getUnlockedCount()}/${board.getMaxUnlockedSlots()} 格）`
        : atBagQuota
          ? `🎒 本局擴張背包配額已用盡（${state.bagsBoughtThisRun}/${meta.maxBagsPerRun}）`
          : "🎒 本波暫無擴張背包進貨";
      const msgSub = (atSlotCap || atBagQuota)
        ? "至營地天賦樹升級「雙層行囊上限」可提升格數與購袋上限！"
        : "擴張背包極度稀缺，僅於第 3 / 5 / 7 波起限量上架 1 個（10–14💰）！";
      elShopTray.innerHTML = `<div class="bag-empty-notice"><strong>${msgTitle}</strong><span>${msgSub}</span></div>`;
    }
    state.shopSlots.forEach((slot, idx) => {
      const def = slot.def;
      const lv = getCardLevel(def.id);
      const card = document.createElement("div");
      const shouldPulse = onboardingSwallowShop && !pulsedOne && !slot.sold && def.swallowable && state.gold >= def.price;
      if (shouldPulse) pulsedOne = true;
      card.className = `shop-card minimal-card rarity-${def.rarity || "common"}${slot.locked ? " locked" : ""}${slot.sold ? " sold" : ""}${animate && !slot.locked ? " gacha-spin" : ""}${shouldPulse ? " onboarding-pulse" : ""}`;

      card.innerHTML = `
        ${lv > 1 ? `<span class="shop-lv-corner">Lv.${lv}</span>` : ""}
        ${def.category !== "bag" ? `<button class="shop-lock-btn" title="鎖定此商品">${slot.locked ? "🔒" : "🔓"}</button>` : ""}
        <div class="shop-preview">${renderMiniPolyominoSVG(def)}</div>
        <div class="shop-price">💰 ${def.price}</div>
      `;

      const lockBtn = card.querySelector(".shop-lock-btn");
      if (lockBtn) {
        lockBtn.addEventListener("pointerdown", (e) => {
          e.stopPropagation();
          slot.locked = !slot.locked;
          SFX.playRotate();
          renderShop(false);
        });
      }

      card.addEventListener("pointerenter", (e) => { if (e.pointerType !== "touch") showTooltip(def, null, e.clientX, e.clientY); });
      card.addEventListener("pointermove", (e) => { if (e.pointerType !== "touch") showTooltip(def, null, e.clientX, e.clientY); });
      card.addEventListener("pointerleave", () => hideTooltip());

      card.addEventListener("pointerdown", (e) => {
        if (e.button !== 0 || slot.sold) return;
        if (battle.inBattle) { showWaveBanner("戰鬥中無法更動行囊，請等待本波結束！", "normal"); return; }
        if (state.gold < def.price) { SFX.playShiver(); showWaveBanner("金幣不足！可出售多餘道具或完成波次賺取金幣。", "normal"); return; }
        if (window.innerWidth <= 640) setMobileTab("board");
        board.startShopDrag(def, idx, e.clientX, e.clientY);
      });

      elShopTray.appendChild(card);
    });

    const cost = getRerollCost();
    const maxedReroll = state.rerollCountThisWave >= getMaxRerollsThisWave();
    const rerollTag = document.getElementById("reroll-cost-tag");
    if (rerollTag) rerollTag.textContent = maxedReroll ? "已上限" : `${cost}💰`;
    else btnReroll.textContent = `🎲 ${maxedReroll ? "已上限" : `${cost}💰`}`;
    btnReroll.disabled = battle.inBattle || maxedReroll;
    if (btnBuyBag) {
      btnBuyBag.classList.add("hidden");
    }
    const mStart = document.getElementById("btn-mobile-start-wave");
    if (mStart) mStart.textContent = `▶ 第${state.waveIndex + 1}波`;
  }

  function renderMiniPolyominoSVG(def) {
    if (def.category === "tool") return `<div style="font-size:30px">${def.toolType === "cut" ? "🔪" : def.toolType === "mold" ? "🍪" : "💊"}</div>`;
    if (def.isMorphGem) {
      const mIcon = {
        split: "💎", orbit: "🌀", nova: "✴️", bounce: "🟡",
        chain: "⛓️", fork: "🔱", echo: "🔁", conc_aoe: "🎯", inc_aoe: "🌐",
        heavy_kb: "🥊", execute: "💀", leech: "🩸", homing: "🧭", haste: "⚡",
        boomerang: "🪃", meteor: "☄️", turret: "🗼", mine: "💣", spiral: "🌪️", beam_conv: "🔦"
      }[def.morphType] || "💎";
      return `<div style="font-size:28px">${mIcon}</div>`;
    }
    if (def.isEmptyRelic) return `<div style="font-size:28px">🎐</div>`;
    if (!def.isSlime && def.category === "item") {
      const itemIcon = {
        item_sword: "🗡️", item_onigiri: "🍙", item_shield: "🛡️",
        item_chili: "🌶️", item_gear: "⚙️", item_clover: "🍀"
      }[def.id];
      if (itemIcon) return `<div style="font-size:28px;line-height:1;">${itemIcon}</div>`;
    }
    const cells = def.cells || [[0, 0]];
    const minX = Math.min(...cells.map(p => p[0])), maxX = Math.max(...cells.map(p => p[0]));
    const minY = Math.min(...cells.map(p => p[1])), maxY = Math.max(...cells.map(p => p[1]));
    const cols = maxX - minX + 1, rows = maxY - minY + 1;
    const s = Math.min(20, Math.floor(48 / Math.max(cols, rows)));
    const w = cols * s + 4, h = rows * s + 4;
    let rects = "";
    for (const [cx, cy] of cells) {
      const x = (cx - minX) * s + 2, y = (cy - minY) * s + 2;
      rects += `<rect x="${x + 1}" y="${y + 1}" width="${s - 2}" height="${s - 2}" rx="${def.isSlime ? 7 : 3}" fill="${def.color}" stroke="#593d28" stroke-width="1.2"/>`;
    }
    return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${rects}</svg>`;
  }

  const tooltipDemo = typeof TooltipDemoEngine !== "undefined" ? new TooltipDemoEngine() : null;
  const sheetDemo = typeof TooltipDemoEngine !== "undefined" ? new TooltipDemoEngine() : null;
  let lastTooltipKey = "";
  let recipeSideKeyHeld = false;
  let recipeSidePinned = false;
  let lastHoverArgs = null;

  function hideTooltip() {
    lastTooltipKey = "";
    lastHoverArgs = null;
    recipeSidePinned = false;
    if (tooltipDemo) tooltipDemo.stop();
    if (elTooltip) {
      elTooltip.classList.add("hidden");
      elTooltip.classList.remove("has-recipe-pane");
    }
  }

  // v12.6 Hold Alt or Shift to expand the complete Recipe & Upgrade Side-Page right next to Tooltip!
  window.addEventListener("keydown", (e) => {
    if (e.key === "Alt" || e.key === "Shift") {
      if (!recipeSideKeyHeld) {
        recipeSideKeyHeld = true;
        if (lastHoverArgs && elTooltip && !elTooltip.classList.contains("hidden")) {
          showTooltip(lastHoverArgs.def, lastHoverArgs.instance, lastHoverArgs.cx, lastHoverArgs.cy);
        }
      }
    }
  });
  window.addEventListener("keyup", (e) => {
    if (e.key === "Alt" || e.key === "Shift") {
      if (recipeSideKeyHeld) {
        recipeSideKeyHeld = false;
        if (lastHoverArgs && elTooltip && !elTooltip.classList.contains("hidden")) {
          showTooltip(lastHoverArgs.def, lastHoverArgs.instance, lastHoverArgs.cx, lastHoverArgs.cy);
        }
      }
    }
  });
  window.addEventListener("blur", () => {
    recipeSideKeyHeld = false;
    recipeSidePinned = false;
  });

  function hasItemInPlay(defId) {
    if (!defId) return false;
    if (board?.items?.some(it => it.defId === defId)) return true;
    if (gravityBag?.bodies?.some(b => b.def?.id === defId)) return true;
    return false;
  }

  function getRecipesForItem(def) {
    const out = { crafts: [], sources: [], upgradePath: null, total: 0 };
    if (!def || !def.id) return out;
    const id = def.id;

    // 1. Cross-Equipment Recipes (as ingredient)
    for (const gr of (GAME_DATA.GEAR_RECIPES || [])) {
      if (gr.ingredients.includes(id)) {
        const partnerId = gr.ingredients[0] === id ? gr.ingredients[1] : gr.ingredients[0];
        const partnerDef = GAME_DATA.ITEMS[partnerId];
        const resDef = GAME_DATA.ITEMS[gr.resultId];
        if (partnerDef && resDef) {
          out.crafts.push({
            kind: "gear",
            badge: "⚒️ 裝備鍛造",
            partnerId,
            partnerName: partnerDef.name,
            partnerIcon: board.getItemIconGlyph ? board.getItemIconGlyph(partnerId) : "✨",
            resultName: resDef.name,
            resultIcon: board.getItemIconGlyph ? board.getItemIconGlyph(resDef.id) : "⚒️",
            summary: gr.summary,
            hasPartner: hasItemInPlay(partnerId)
          });
        }
      }
      if (gr.resultId === id) {
        const ingA = GAME_DATA.ITEMS[gr.ingredients[0]];
        const ingB = GAME_DATA.ITEMS[gr.ingredients[1]];
        if (ingA && ingB) {
          out.sources.push({
            ingAName: ingA.name,
            ingAIcon: board.getItemIconGlyph ? board.getItemIconGlyph(ingA.id) : "✨",
            ingBName: ingB.name,
            ingBIcon: board.getItemIconGlyph ? board.getItemIconGlyph(ingB.id) : "✨"
          });
        }
      }
    }

    // 2. Slime Fusion & Swallow Recipes (as ingredient)
    for (const r of (GAME_DATA.RECIPES || [])) {
      if (r.ingredients.includes(id)) {
        const partnerId = r.ingredients[0] === id ? r.ingredients[1] : r.ingredients[0];
        const partnerDef = GAME_DATA.ITEMS[partnerId];
        const partnerRec = !partnerDef ? (GAME_DATA.RECIPES || []).find(x => x.id === partnerId) : null;
        const partnerName = partnerDef ? partnerDef.name : (partnerRec ? partnerRec.name : partnerId);
        const partnerIcon = partnerDef
          ? (partnerDef.isSlime ? "🫧" : (board.getItemIconGlyph ? board.getItemIconGlyph(partnerId) : "✨"))
          : (partnerRec?.icon || "✨");
        out.crafts.push({
          kind: r.method === "swallow" ? "swallow" : "slime",
          badge: r.method === "swallow" ? "🫧 吞噬進化" : (r.resultTier === 3 ? "👑 3階王族" : "✨ 融合進化"),
          partnerId,
          partnerName,
          partnerIcon,
          resultName: r.name,
          resultIcon: r.icon || "✨",
          summary: r.bonusDesc,
          hasPartner: hasItemInPlay(partnerId)
        });
      }
    }

    // 3. Same-Kind Upgrade / Evolution Path
    const evoTree = GAME_DATA.EVOLUTION_TREES?.[id];
    if (evoTree && evoTree[2] && evoTree[3]) {
      out.upgradePath = {
        kind: "evo",
        t2: `★ ${evoTree[2].name}（${evoTree[2].skillTag}）`,
        t3: `👑 ${evoTree[3].name}（${evoTree[3].skillTag}）`,
        how: "兩隻同階重疊即可免費質變進化！"
      };
    } else if (def.category === "item" || def.isMorphGem || def.isSlime) {
      out.upgradePath = {
        kind: "tier",
        t2: def.isMorphGem ? "★ 2 階：效果 +30%、代價 -30%" : "★ 2 階精鍛：核心數值 +50%",
        t3: def.isMorphGem ? "👑 3 階：效果 +65%、代價 -65%" : "👑 3 階神鑄：核心數值 +115%",
        how: (def.category === "item" || def.isMorphGem)
          ? "同款重疊免費升階，或點選後按底部「⚒️ 升級」直接鍛造！"
          : "同階重疊即可免費升階！"
      };
    }

    out.total = out.crafts.length + out.sources.length + (out.upgradePath ? 1 : 0);
    return out;
  }

  function renderRecipeSidePaneHtml(def, recData) {
    if (!recData || recData.total === 0) return "";
    const parts = [];
    if (recData.sources.length > 0) {
      parts.push(`
        <div class="tt-rp-sec">
          <div class="tt-rp-sec-title">🧩 鍛造來源</div>
          ${recData.sources.map(s => `
            <div class="tt-rp-card source">
              <div class="tt-rp-formula">${s.ingAIcon} ${s.ingAName} ＋ ${s.ingBIcon} ${s.ingBName} ➔ <strong>${def.name}</strong></div>
            </div>
          `).join("")}
        </div>
      `);
    }
    if (recData.crafts.length > 0) {
      parts.push(`
        <div class="tt-rp-sec">
          <div class="tt-rp-sec-title">⚒️ 可參與的合成配方（${recData.crafts.length}）</div>
          ${recData.crafts.map(c => `
            <div class="tt-rp-card${c.hasPartner ? " ready" : ""}">
              <div class="tt-rp-head">
                <span class="tt-rp-badge">${c.badge}</span>
                ${c.hasPartner ? `<span class="tt-rp-owned">✓ 已有材料</span>` : ""}
              </div>
              <div class="tt-rp-formula">＋ ${c.partnerIcon} <span>${c.partnerName}</span> ➔ <strong>${c.resultIcon} ${c.resultName}</strong></div>
              <div class="tt-rp-desc">${c.summary}</div>
            </div>
          `).join("")}
        </div>
      `);
    }
    if (recData.upgradePath) {
      const u = recData.upgradePath;
      parts.push(`
        <div class="tt-rp-sec">
          <div class="tt-rp-sec-title">⬆️ 升級與進化路線</div>
          <div class="tt-rp-card upgrade">
            <div class="tt-rp-up-row">${u.t2}</div>
            <div class="tt-rp-up-row">${u.t3}</div>
            <div class="tt-rp-how">${u.how}</div>
          </div>
        </div>
      `);
    }
    return `
      <aside class="tt-recipe-pane">
        <div class="tt-rp-header">📖 「${def.name}」合成與升級表</div>
        ${parts.join("")}
      </aside>
    `;
  }

  function bindHoverDemo(el, getDef, getInst = null) {
    if (!el) return;
    el.removeAttribute("title");
    el.addEventListener("pointerenter", (e) => {
      if (e.pointerType === "touch" || (window.innerWidth <= 768 && window.matchMedia?.("(pointer: coarse)").matches)) return;
      const def = typeof getDef === "function" ? getDef() : getDef;
      if (!def) return;
      const inst = typeof getInst === "function" ? getInst() : getInst;
      showTooltip(def, inst, e.clientX, e.clientY);
    });
    el.addEventListener("pointermove", (e) => {
      if (e.pointerType === "touch" || (window.innerWidth <= 768 && window.matchMedia?.("(pointer: coarse)").matches)) return;
      const def = typeof getDef === "function" ? getDef() : getDef;
      if (!def) return;
      const inst = typeof getInst === "function" ? getInst() : getInst;
      showTooltip(def, inst, e.clientX, e.clientY);
    });
    el.addEventListener("pointerleave", () => hideTooltip());
    el.addEventListener("click", () => hideTooltip());
  }

  // v12.5 Safe Sell Confirmation Modal & 2-Tap Inline Arming
  const elModalSellConfirm = document.getElementById("modal-sell-confirm");
  const elSellConfirmTitle = document.getElementById("sell-confirm-title");
  const elSellConfirmPreview = document.getElementById("sell-confirm-preview");
  const elSellConfirmDesc = document.getElementById("sell-confirm-desc");
  const btnSellCancel = document.getElementById("btn-sell-cancel");
  const btnSellOk = document.getElementById("btn-sell-ok");
  let pendingSellAction = null;
  let sellArmTarget = null;
  let sellArmTimer = null;

  function disarmSellConfirm() {
    sellArmTarget = null;
    if (sellArmTimer) { clearTimeout(sellArmTimer); sellArmTimer = null; }
    if (btnSell) { btnSell.classList.remove("confirm-arm"); btnSell.textContent = "💰 回收"; }
    if (btnMiniSell) { btnMiniSell.classList.remove("confirm-arm"); btnMiniSell.textContent = "💰 回收"; }
  }

  function closeSellConfirmModal(cancelled = true) {
    if (elModalSellConfirm) elModalSellConfirm.classList.add("hidden");
    const act = pendingSellAction;
    pendingSellAction = null;
    if (cancelled && act && act.onCancel) act.onCancel();
  }

  function openSellConfirmModal({ item, def, refund, isCapBag = false, onConfirm, onCancel }) {
    if (typeof bot !== "undefined" && bot.enabled) {
      if (onConfirm) onConfirm();
      return;
    }
    if (!elModalSellConfirm) {
      if (onConfirm) onConfirm();
      return;
    }
    pendingSellAction = { onConfirm, onCancel };
    const tier = item?.tier || 1;
    const tierPrefix = tier >= 3 ? "👑 " : tier === 2 ? "★ " : "";
    const dispName = `${tierPrefix}${item?.evolvedName || def?.name || "物品"}`;
    const pumpLv = item?.pumpLevel || 0;
    const swCount = (item?.swallowed || []).length;
    const warnings = [];
    if (tier >= 2) warnings.push(`⚠️ 已升至 ${tier} 階進化`);
    if (pumpLv > 0) warnings.push(`🎈 已打氣 +${pumpLv}`);
    if (swCount > 0) warnings.push(`🫧 肚內含 ${swCount} 件吞噬物（將一併回收）`);
    if (def?.craftOnly) warnings.push(`⚒️ 傳說合成神兵`);
    if (isCapBag) warnings.push(`🎒 棋盤已達格數上限，回收享補償 +3💰`);

    if (elSellConfirmTitle) elSellConfirmTitle.textContent = `💰 確認回收「${dispName}」？`;
    if (elSellConfirmPreview) {
      elSellConfirmPreview.innerHTML = `
        <div class="sell-preview-svg">${renderMiniPolyominoSVG(def)}</div>
        <div class="sell-preview-meta">
          <strong>${dispName}</strong>
          <span class="sell-refund-pill">預計獲得 +${refund} 💰</span>
        </div>
      `;
    }
    if (elSellConfirmDesc) {
      elSellConfirmDesc.innerHTML = warnings.length > 0
        ? warnings.map(w => `<div>${w}</div>`).join("")
        : "回收後物品將換成金幣且無法復原；按「取消」可完好放回原位。";
    }
    if (btnSellOk) btnSellOk.textContent = `💰 確認回收 (+${refund}💰)`;
    elModalSellConfirm.classList.remove("hidden");
    SFX.playRotate();
  }

  if (btnSellCancel) btnSellCancel.addEventListener("click", () => { SFX.playDrop(false, false); closeSellConfirmModal(true); });
  if (btnSellOk) btnSellOk.addEventListener("click", () => {
    const act = pendingSellAction;
    pendingSellAction = null;
    if (elModalSellConfirm) elModalSellConfirm.classList.add("hidden");
    if (act && act.onConfirm) act.onConfirm();
  });
  if (elModalSellConfirm) {
    elModalSellConfirm.addEventListener("click", (e) => {
      if (e.target === elModalSellConfirm) closeSellConfirmModal(true);
    });
  }

  // ================================================================
  // v12.7 Miracle Alchemy Pot Engine (2-into-1 Targeted 3-Choose-1 Reforge)
  // ================================================================
  const elModalAlchemy = document.getElementById("modal-alchemy");
  const elAlchemyTitle = document.getElementById("alchemy-title");
  const elAlchemyInputs = document.getElementById("alchemy-inputs-bar");
  const elAlchemyJackpot = document.getElementById("alchemy-jackpot-badge");
  const elAlchemyChoices = document.getElementById("alchemy-choices-grid");
  const btnAlchemyCancel = document.getElementById("btn-alchemy-cancel");
  let pendingAlchemyPair = null;

  function classifyAlchemyCategory(def) {
    if (!def) return "misc";
    if (def.isMorphGem) return "gem";
    if (def.heroGear) return "gear";
    if (def.isSlime) return "slime";
    if (def.category === "item") return "accessory";
    return "misc";
  }

  function getAlchemyCategoryLabel(cat) {
    return {
      gem: "💎 輔助／質變寶石",
      gear: "⚔️ 主角裝備",
      slime: "🫧 史萊姆",
      accessory: "🌶️ 配件／食物",
      misc: "✨ 物品"
    }[cat] || "✨ 物品";
  }

  function findRecipeHelperCandidates(excludeSet) {
    const ownedIds = new Set();
    for (const it of (board?.items || [])) ownedIds.add(it.defId);
    for (const b of (gravityBag?.bodies || [])) {
      if (b.stashed || b.earned) ownedIds.add(b.def?.id);
    }
    const helpers = [];
    for (const gr of (GAME_DATA.GEAR_RECIPES || [])) {
      const [a, b] = gr.ingredients;
      if (ownedIds.has(a) && !ownedIds.has(b) && !excludeSet.has(b) && GAME_DATA.ITEMS[b]) {
        helpers.push({ def: GAME_DATA.ITEMS[b], targetName: GAME_DATA.ITEMS[gr.resultId]?.name || "" });
      }
      if (ownedIds.has(b) && !ownedIds.has(a) && !excludeSet.has(a) && GAME_DATA.ITEMS[a]) {
        helpers.push({ def: GAME_DATA.ITEMS[a], targetName: GAME_DATA.ITEMS[gr.resultId]?.name || "" });
      }
    }
    return helpers;
  }

  function generateAlchemyChoices(itemA, itemB) {
    const catA = classifyAlchemyCategory(itemA.def);
    const catB = classifyAlchemyCategory(itemB.def);
    const sameCat = catA === catB ? catA : "mixed";
    const exclude = new Set([itemA.def.id, itemB.def.id]);
    const baseTier = Math.max(1, Math.min(3, Math.max(itemA.tier || 1, itemB.tier || 1)));
    const isJackpot = Math.random() < 0.20;
    const outTier = isJackpot ? Math.min(3, baseTier + 1) : baseTier;
    const bonusGoldOnMaxJackpot = isJackpot && baseTier >= 3 ? 3 : 0;

    const allItems = Object.values(GAME_DATA.ITEMS || {}).filter(d => !d.unbuyable && !d.craftOnly && d.category !== "tool" && d.category !== "bag" && !d.isRainbow);
    const gemPool = allItems.filter(d => d.isMorphGem && !exclude.has(d.id));
    const gearPool = allItems.filter(d => d.heroGear && !exclude.has(d.id));
    const slimePool = allItems.filter(d => d.isSlime && !exclude.has(d.id));
    const accPool = allItems.filter(d => d.category === "item" && !d.heroGear && !exclude.has(d.id));

    const shuffle = (arr) => {
      const copy = [...arr];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    };

    const choices = [];
    const usedIds = new Set(exclude);
    const pushChoice = (def, extra = {}) => {
      if (!def || usedIds.has(def.id)) return false;
      usedIds.add(def.id);
      const isShiny = Boolean(extra.isShiny || (def.isSlime && (isJackpot || Math.random() < 0.25)));
      choices.push({
        def,
        tier: extra.tier || outTier,
        isShiny,
        recipeTag: extra.recipeTag || null
      });
      return true;
    };

    let title = "🍲 奇蹟大雜燴（3 選 1）";
    if (sameCat === "gem") {
      title = "💎 寶石定向重鑄（3 選 1）";
      for (const g of shuffle(gemPool)) {
        if (choices.length >= 3) break;
        pushChoice(g);
      }
    } else if (sameCat === "gear") {
      title = "⚒️ 裝備定向重鑄（3 選 1）";
      // Smart Recipe-Helper Bias for Slot 1 (75% chance if a needed crafting partner exists!)
      const helpers = shuffle(findRecipeHelperCandidates(usedIds));
      if (helpers.length > 0 && Math.random() < 0.75) {
        pushChoice(helpers[0].def, { recipeTag: `🔥 可鍛造【${helpers[0].targetName}】` });
      }
      // If both inputs were T2+, offer a rare direct Legend Gear option!
      if ((itemA.tier || 1) >= 2 && (itemB.tier || 1) >= 2 && choices.length < 3) {
        const legends = shuffle(Object.values(GAME_DATA.ITEMS || {}).filter(d => d.craftOnly && !usedIds.has(d.id)));
        if (legends.length > 0) pushChoice(legends[0], { tier: Math.min(3, baseTier), recipeTag: "⚒️ 傳說神兵奇蹟" });
      }
      for (const g of shuffle(gearPool)) {
        if (choices.length >= 3) break;
        pushChoice(g);
      }
    } else if (sameCat === "slime") {
      title = "🫧 史萊姆孵化重鑄（3 選 1）";
      // Slot 1 favors a slime species already on board (helps chase ★2 / 👑3 Evolution Trees!)
      const boardSlimeIds = new Set((board?.items || []).filter(i => i.def?.isSlime && !usedIds.has(i.defId)).map(i => i.defId));
      const matchSlimes = shuffle(slimePool.filter(s => boardSlimeIds.has(s.id)));
      if (matchSlimes.length > 0) {
        pushChoice(matchSlimes[0], { recipeTag: "✨ 場上已有同種可進化" });
      }
      for (const s of shuffle(slimePool)) {
        if (choices.length >= 3) break;
        pushChoice(s);
      }
    } else if (sameCat === "accessory") {
      title = "🌶️ 配件與寶石煉金（3 選 1）";
      const helpers = shuffle(findRecipeHelperCandidates(usedIds));
      if (helpers.length > 0) {
        pushChoice(helpers[0].def, { recipeTag: `🔥 可鍛造【${helpers[0].targetName}】` });
      }
      for (const a of shuffle(accPool)) {
        if (choices.length >= 2) break;
        pushChoice(a);
      }
      for (const g of shuffle(gemPool)) {
        if (choices.length >= 3) break;
        pushChoice(g, { recipeTag: "💎 煉金昇華寶石" });
      }
    } else {
      title = "🌈 跨類奇蹟大雜燴（3 選 1）";
      const sPick = shuffle(slimePool)[0];
      const gPick = shuffle(gearPool)[0];
      const mPick = shuffle(gemPool)[0];
      if (sPick) pushChoice(sPick);
      if (gPick) pushChoice(gPick);
      if (mPick) pushChoice(mPick);
    }

    // Fallback fill to always guarantee 3 distinct choices
    for (const f of shuffle(allItems)) {
      if (choices.length >= 3) break;
      pushChoice(f);
    }

    return { title, choices, isJackpot, bonusGoldOnMaxJackpot };
  }

  function returnAlchemyItemToBag(entry) {
    if (!entry || !entry.def) return;
    gravityBag.spawnBody(entry.def, true, null, null, true, entry.shapeCells, Boolean(entry.isShiny), entry.tier || 1, true, {
      swallowed: entry.swallowed || [],
      isHybrid: Boolean(entry.isHybrid),
      evolvedRecipeId: entry.evolvedRecipeId || null,
      evolvedName: entry.evolvedName || null,
      evolvedIcon: entry.evolvedIcon || null,
      secondColor: entry.secondColor || null,
      secondElement: entry.secondElement || null
    });
  }

  function openAlchemyModal(itemA, itemB) {
    const res = generateAlchemyChoices(itemA, itemB);
    if (typeof bot !== "undefined" && bot.enabled) {
      const pick = res.choices[0];
      if (pick) {
        gravityBag.dropItems([{ def: pick.def, free: true, earned: true, tier: pick.tier, isShiny: pick.isShiny }]);
      }
      if (res.bonusGoldOnMaxJackpot > 0) state.gold += res.bonusGoldOnMaxJackpot;
      refreshUI();
      return;
    }
    if (!elModalAlchemy || !elAlchemyChoices) return;
    pendingAlchemyPair = { itemA, itemB, res };
    const tLabel = (it) => `${(it.tier || 1) >= 3 ? "👑" : (it.tier || 1) === 2 ? "★" : ""}${it.evolvedName || it.def.name}`;
    if (elAlchemyTitle) elAlchemyTitle.textContent = res.title;
    if (elAlchemyInputs) elAlchemyInputs.textContent = `${tLabel(itemA)} ＋ ${tLabel(itemB)} ➔ 免費任選 1 件帶走`;
    if (elAlchemyJackpot) {
      elAlchemyJackpot.classList.toggle("hidden", !res.isJackpot);
      elAlchemyJackpot.textContent = res.bonusGoldOnMaxJackpot > 0
        ? `✨ 煉金大成功！滿階回饋 +${res.bonusGoldOnMaxJackpot}💰！`
        : "✨ 煉金大成功！產出自動升階！";
    }
    elAlchemyChoices.innerHTML = "";
    res.choices.forEach((ch) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = `alchemy-choice-card${ch.recipeTag ? " recipe-match" : ""}`;
      const tierBadge = ch.tier >= 3 ? `<span class="tag-tier">👑 3階</span>` : ch.tier === 2 ? `<span class="tag-tier">★ 2階</span>` : "";
      const shinyBadge = ch.isShiny ? `<span class="tag-shiny">✨ 閃光</span>` : "";
      const recBadge = ch.recipeTag ? `<span class="tag-recipe">${ch.recipeTag}</span>` : "";
      const volBadge = `<span>${ch.def.volume || (ch.def.cells || [[0, 0]]).length}格</span>`;
      const tierPrefix = ch.tier >= 3 ? "👑 " : ch.tier === 2 ? "★ " : "";
      card.innerHTML = `
        <div class="alchemy-choice-svg">${renderMiniPolyominoSVG(ch.def)}</div>
        <div class="alchemy-choice-body">
          <div class="alchemy-choice-title">${tierPrefix}${ch.def.name}</div>
          <div class="alchemy-choice-tags">${recBadge}${tierBadge}${shinyBadge}${volBadge}</div>
          <p class="alchemy-choice-desc">${ch.def.desc || ""}</p>
        </div>
      `;
      card.addEventListener("pointerenter", (e) => {
        if (e.pointerType !== "touch") showTooltip(ch.def, { def: ch.def, tier: ch.tier, isShiny: ch.isShiny }, e.clientX, e.clientY);
      });
      card.addEventListener("pointermove", (e) => {
        if (e.pointerType !== "touch") showTooltip(ch.def, { def: ch.def, tier: ch.tier, isShiny: ch.isShiny }, e.clientX, e.clientY);
      });
      card.addEventListener("pointerleave", () => hideTooltip());
      card.addEventListener("click", () => {
        hideTooltip();
        pendingAlchemyPair = null;
        elModalAlchemy.classList.add("hidden");
        gravityBag.dropItems([{ def: ch.def, free: true, earned: true, tier: ch.tier, isShiny: ch.isShiny }]);
        if (res.bonusGoldOnMaxJackpot > 0) state.gold += res.bonusGoldOnMaxJackpot;
        SFX.playSynthesize(ch.tier >= 2 ? 3 : 2);
        showWaveBanner(`🍲 煉金成功！【${tierPrefix}${ch.def.name}】已掉入重力行囊！`, res.isJackpot ? "trial" : "normal");
        refreshUI();
      });
      elAlchemyChoices.appendChild(card);
    });
    elModalAlchemy.classList.remove("hidden");
    SFX.playSynthesize(res.isJackpot ? 3 : 1);
  }

  function cancelAlchemyModal() {
    if (!pendingAlchemyPair) return;
    const { itemA, itemB } = pendingAlchemyPair;
    pendingAlchemyPair = null;
    if (elModalAlchemy) elModalAlchemy.classList.add("hidden");
    hideTooltip();
    returnAlchemyItemToBag(itemA);
    returnAlchemyItemToBag(itemB);
    SFX.playDrop(false, false);
    showWaveBanner("↩ 已取消煉金，兩件材料已完好退回重力行囊！", "normal");
    refreshUI();
  }

  if (btnAlchemyCancel) btnAlchemyCancel.addEventListener("click", cancelAlchemyModal);
  if (elModalAlchemy) {
    elModalAlchemy.addEventListener("click", (e) => {
      if (e.target === elModalAlchemy) cancelAlchemyModal();
    });
  }

  function clampTooltipPosition(cx, cy) {
    if (!elTooltip) return;
    const rectW = elTooltip.offsetWidth || 256;
    const rectH = elTooltip.offsetHeight || 220;
    let left = cx + 16;
    if (left + rectW > window.innerWidth - 10) left = Math.max(10, cx - rectW - 16);
    let top = cy - 18;
    if (top + rectH > window.innerHeight - 10) top = Math.max(10, window.innerHeight - rectH - 12);
    elTooltip.style.left = `${Math.round(left)}px`;
    elTooltip.style.top = `${Math.round(Math.max(10, top))}px`;
  }

  // v12.5 Seam / Support Gem Rune-Link Hover Tooltip!
  function showSeamTooltip(seam, cx, cy) {
    if (!seam || !elTooltip) { hideTooltip(); return; }
    lastHoverArgs = null;
    elTooltip.classList.remove("has-recipe-pane");
    if (tooltipDemo) tooltipDemo.stop();
    const isBleed = seam.linkType === "bleed";
    const nameA = isBleed
      ? (seam.itemA?.evolvedName || seam.itemA?.def?.name || "史萊姆")
      : (seam.fromItem?.evolvedName || seam.fromItem?.def?.name || "輔助");
    const nameB = isBleed
      ? (seam.itemB?.evolvedName || seam.itemB?.def?.name || "史萊姆")
      : (seam.toItem?.evolvedName || seam.toItem?.def?.name || "史萊姆");
    const pairLabel = isBleed ? `${nameA} ＋ ${nameB}` : `${nameA} ➔ ${nameB}`;
    const badgeLabel = isBleed ? "🎨 水彩混色接縫" : (seam.linkType === "gem" ? "💎 輔助寶石連線" : "✨ 光環連結");
    const renderKey = `seam|${seam.linkType}|${seam.title}|${pairLabel}|${seam.desc}`;
    if (renderKey !== lastTooltipKey || elTooltip.classList.contains("hidden")) {
      lastTooltipKey = renderKey;
      elTooltip.innerHTML = `
        <div class="tt-host-bar tt-seam-bar"><span>🔗 ${badgeLabel}</span><strong>${pairLabel}</strong></div>
        <h4>${seam.icon || "✨"} ${seam.title}</h4>
        <div class="tt-desc">${seam.desc}</div>
      `;
      elTooltip.classList.remove("hidden");
    }
    clampTooltipPosition(cx, cy);
  }

  function showTooltip(def, instance, cx, cy) {
    if (!def || !elTooltip) { hideTooltip(); return; }
    if (window.innerWidth <= 768 && window.matchMedia?.("(pointer: coarse)").matches) { hideTooltip(); return; }
    lastHoverArgs = { def, instance, cx, cy };
    const chips = Array.isArray(def.customChips) ? [...def.customChips] : [];
    const tier = instance?.tier || 1;
    if (def.colorFamily && GAME_DATA.COLOR_FAMILIES?.[def.colorFamily]) {
      const cf = GAME_DATA.COLOR_FAMILIES[def.colorFamily];
      chips.push(`${cf.icon} ${cf.name}`);
    }
    if (def.canHitAir || instance?.computed?.canHitAir) chips.push("🪽 對空+25%");
    if (tier >= 3) chips.push(def.category === "item" ? "👑 3階神鑄 (+115%)" : "👑 3階王族");
    else if (tier === 2) chips.push(def.category === "item" ? "★ 2階精鍛 (+50%)" : "★ 2階");
    if (instance && instance.def?.isSlime) {
      if (instance.shapeInfo) chips.push(`${instance.shapeInfo.glyph || "◎"} ${instance.shapeInfo.label || ""}`);
      if (instance.pressure > 0) chips.push(`${instance.pressure >= 75 ? "🔥" : "🫧"} ${instance.pressure}%`);
      if (instance.swallowed?.length) chips.push(`🍽 ${instance.swallowed.length}/${board.getMaxStomach(instance)}`);
    } else if (def.isSlime && def.category === "active") {
      chips.push(def.attackStyle === "ranged" ? "🏹 遠程" : "⚔️ 近戰");
    }
    if (instance && instance.computed) {
      const c = instance.computed;
      const styleChip = c.attackStyle === "ranged" ? "🏹 遠程" : "⚔️ 近戰";
      chips.push(styleChip);
      chips.push(`⚔ ${c.finalDamage}`);
      chips.push(`❤ ${c.maxHp}`);
      chips.push(`⏱ ${c.cooldown.toFixed(1)}s`);
    }
    if (def.heroGear) {
      chips.push(def.craftOnly ? "⚒️ 傳說鍛造神兵" : (def.gearSlot === "weapon" ? "⚔️ 主角專屬武器" : "🛡️ 主角專屬防具"));
      if (tier >= 2 && def.heroAtkBonus) chips.push(`⚔ 攻 +${Math.round(def.heroAtkBonus * board.getGearTierScale(tier))}`);
      if (tier >= 2 && def.heroHpBonus) chips.push(`❤ 血 +${Math.round(def.heroHpBonus * board.getGearTierScale(tier))}`);
    }
    if (instance?.pumpLevel > 0) {
      const pct = Math.round(instance.pumpLevel * (GAME_DATA.PUMP_CONFIG?.dmgPerLevel || 0.18) * 100);
      chips.push(`🎈 打氣 +${instance.pumpLevel} (+${pct}%)`);
    }
    if (instance?.isShiny) chips.push("✨ 閃光");
    const chipHtml = chips.length ? `<div class="tt-chips">${chips.map(x => `<span>${x}</span>`).join("")}</div>` : "";
    const tierPrefix = tier >= 3 ? "👑 " : tier === 2 ? "★ " : "";
    const displayTitle = instance?.evolvedName ? `${tierPrefix}${instance.evolvedName}` : `${tierPrefix}${instance?.isShiny ? "✨ " : ""}${def.name || ""}${instance?.isHybrid ? " ✨" : ""}`;
    const descText = instance?.computed?.evoStage?.desc || def.desc || def.battleRule || def.bonusDesc || "";

    // v12.5 Dual-Focus Host Slime Summary Bar when hovering a Swallowed Mini-Bubble inside belly!
    let hostBarHtml = "";
    const bellyHost = instance?._bellyHost;
    if (bellyHost) {
      const hTier = bellyHost.tier || 1;
      const hPrefix = hTier >= 3 ? "👑" : hTier === 2 ? "★" : "";
      const hName = `${hPrefix}${bellyHost.evolvedName || bellyHost.def?.name || "史萊姆"}`;
      const hc = bellyHost.computed;
      const hStats = hc ? `⚔${hc.finalDamage} · ❤${hc.maxHp}` : `${bellyHost.swallowed?.length || 0}/${board.getMaxStomach(bellyHost)} 肚`;
      hostBarHtml = `<div class="tt-host-bar"><span>🫧 肚內宿主：<strong>${hName}</strong></span><small>${hStats}</small></div>`;
    }

    // v12.5 Concise Structured Modifier Breakdown (swallowed, adjacent gems, bleeds, auras, pump, evo)
    const modNotes = instance?.computed?.modifierNotes || [];
    let modHtml = "";
    if (modNotes.length > 0) {
      modHtml = `<div class="tt-mod-list"><div class="tt-mod-title">✨ 生效能力與加成</div>${modNotes.map(m => `<div class="tt-mod-row"><span>${m.icon}</span><span>${m.text}</span></div>`).join("")}</div>`;
    }

    const ms = (!bellyHost && def.id && GAME_DATA.CARD_MILESTONES) ? GAME_DATA.CARD_MILESTONES[def.id] : null;
    let msHtml = "";
    if (ms && modNotes.length === 0) {
      const curCardLv = getCardLevel(def.id);
      msHtml = `<div class="tt-milestones">
        ${ms[3] ? `<div class="tt-ms-row${curCardLv >= 3 ? " unlocked" : ""}"><span>${curCardLv >= 3 ? "✓" : "🔒"} Lv.3 ${ms[3].icon}${ms[3].title}</span><small>${ms[3].desc}</small></div>` : ""}
        ${ms[5] ? `<div class="tt-ms-row${curCardLv >= 5 ? " unlocked" : ""}"><span>${curCardLv >= 5 ? "✓" : "🔒"} Lv.5 ${ms[5].icon}${ms[5].title}</span><small>${ms[5].desc}</small></div>` : ""}
      </div>`;
    }
    const bellyHintHtml = bellyHost ? `<div class="tt-belly-tip">💡 點選宿主後點底部膠囊即可取出；拖入新可吞物可直接替換！</div>` : "";

    // v12.6 Hold-Key (Alt / Shift) Expandable Recipe Side-Page!
    const recData = getRecipesForItem(def);
    const showSidePane = recData.total > 0 && (recipeSideKeyHeld || recipeSidePinned);
    const recipeHintHtml = recData.total > 0
      ? `<div class="tt-recipe-hint${showSidePane ? " active" : ""}">${showSidePane ? "📖 已展開合成表（放開 Alt/Shift 收合）" : `⌨️ 按住 <kbd>Alt</kbd> 或 <kbd>Shift</kbd> 查看完整合成表（${recData.total}）▸`}</div>`
      : "";
    const sidePaneHtml = showSidePane ? renderRecipeSidePaneHtml(def, recData) : "";

    const renderKey = `${def.id || def.demoKind || displayTitle}|${tier}|${instance?.pumpLevel || 0}|${instance?.shapeInfo?.type || ""}|${chips.join(",")}|${modNotes.map(m => m.text).join(";")}|${bellyHost ? bellyHost.uid : ""}|${descText}|${ms ? getCardLevel(def.id) : 0}|side:${showSidePane ? "1" : "0"}|r:${recData.crafts.filter(c => c.hasPartner).length}`;
    if (renderKey !== lastTooltipKey || elTooltip.classList.contains("hidden")) {
      lastTooltipKey = renderKey;
      elTooltip.classList.toggle("has-recipe-pane", showSidePane);
      const mainInner = `${hostBarHtml}<h4>${displayTitle}</h4>${chipHtml}<div class="tt-demo-wrap"><canvas class="tt-demo-canvas"></canvas></div>${descText ? `<div class="tt-desc">${descText}</div>` : ""}${modHtml}${msHtml}${bellyHintHtml}${recipeHintHtml}`;
      elTooltip.innerHTML = showSidePane
        ? `<div class="tt-layout"><div class="tt-main-col">${mainInner}</div>${sidePaneHtml}</div>`
        : mainInner;
      elTooltip.classList.remove("hidden");
      const demoCanvas = elTooltip.querySelector(".tt-demo-canvas");
      if (tooltipDemo && demoCanvas) tooltipDemo.attach(demoCanvas, def, instance);
    }
    clampTooltipPosition(cx, cy);
  }

  const elMiniSheet = document.getElementById("mobile-mini-sheet");
  const elMiniName = document.getElementById("mini-sheet-name");
  const elMiniChips = document.getElementById("mini-sheet-chips");
  const elMiniDesc = document.getElementById("mini-sheet-desc");
  const elMiniMods = document.getElementById("mini-sheet-mods");
  const elMiniBellyPills = document.getElementById("mini-belly-pills");
  const elMiniRecipes = document.getElementById("mini-sheet-recipes");
  const btnMiniRecipes = document.getElementById("mini-btn-recipes");
  const btnMiniLock = document.getElementById("mini-btn-lock");
  const btnMiniQuickPlace = document.getElementById("mini-btn-quickplace");
  const btnMiniPump = document.getElementById("mini-btn-pump");
  const btnMiniMorph = document.getElementById("mini-btn-morph");
  const btnMiniSpit = document.getElementById("mini-btn-spit");
  const btnMiniSell = document.getElementById("mini-btn-sell");
  const btnMiniClose = document.getElementById("mini-btn-close");
  const elMiniDemo = document.getElementById("mini-sheet-demo");
  let selectedBagBodyUid = null;
  let activeMiniDef = null;

  function syncMiniRecipesToggle(def) {
    activeMiniDef = def || null;
    if (elMiniRecipes) { elMiniRecipes.classList.add("hidden"); elMiniRecipes.innerHTML = ""; }
    if (!btnMiniRecipes) return;
    const recData = def ? getRecipesForItem(def) : { total: 0 };
    btnMiniRecipes.classList.toggle("hidden", recData.total === 0);
    btnMiniRecipes.textContent = `📖 合成表 (${recData.total})`;
  }

  if (btnMiniRecipes) {
    btnMiniRecipes.addEventListener("click", () => {
      if (!activeMiniDef || !elMiniRecipes) return;
      const willOpen = elMiniRecipes.classList.contains("hidden");
      if (willOpen) {
        const recData = getRecipesForItem(activeMiniDef);
        elMiniRecipes.innerHTML = renderRecipeSidePaneHtml(activeMiniDef, recData);
        elMiniRecipes.classList.remove("hidden");
        btnMiniRecipes.textContent = "📖 收合合成表";
      } else {
        elMiniRecipes.classList.add("hidden");
        const recData = getRecipesForItem(activeMiniDef);
        btnMiniRecipes.textContent = `📖 合成表 (${recData.total})`;
      }
      SFX.playRotate();
    });
  }

  if (btnMiniLock) {
    btnMiniLock.addEventListener("click", () => {
      if (battle.inBattle || selectedBagBodyUid === null) return;
      const body = gravityBag.bodies.find(b => b.uid === selectedBagBodyUid);
      if (!body) return;
      body.locked = !body.locked;
      SFX.playRotate();
      showWaveBanner(
        body.locked ? `🔒 已鎖定「${body.def.name}」，重抽不會消失！` : `🔓 已解除鎖定「${body.def.name}」`,
        "normal"
      );
      openBagMiniSheet(body);
    });
  }

  if (btnMiniQuickPlace) {
    btnMiniQuickPlace.addEventListener("click", () => {
      if (battle.inBattle || selectedBagBodyUid === null) return;
      const body = gravityBag.bodies.find(b => b.uid === selectedBagBodyUid);
      if (!body) return;
      const effPrice = gravityBag.getEffectivePrice(body);
      if (state.gold < effPrice) {
        SFX.playShiver();
        showWaveBanner(`💰 金幣不足（需 ${effPrice}💰）！`, "normal");
        return;
      }
      if (body.def.category === "active" && !board.canAddActiveSlime(body.def)) {
        SFX.playShiver();
        showWaveBanner("🫧 場上史萊姆已達上限！請直接拖曳到同種身上合成升階！", "trial");
        return;
      }
      const placed = board.tryAutoPlace(body.def.id, {
        relCells: body.shapeCells,
        isShiny: Boolean(body.isShiny),
        tier: body.tier || 1,
        swallowed: body.swallowed || [],
        evolvedRecipeId: body.evolvedRecipeId || null,
        evolvedName: body.evolvedName || null,
        evolvedIcon: body.evolvedIcon || null,
        isHybrid: Boolean(body.isHybrid),
        secondColor: body.secondColor || null,
        secondElement: body.secondElement || null
      });
      if (placed) {
        if (effPrice > 0) state.gold -= effPrice;
        else if (!body.stashed && body.free && state.freeBagPicksLeft > 0) state.freeBagPicksLeft--;
        gravityBag.removeBody(body.uid);
        selectedBagBodyUid = null;
        if (sheetDemo) sheetDemo.stop();
        if (elMiniSheet) elMiniSheet.classList.add("hidden");
        SFX.playDrop(false, false);
        battle.syncCompanionsFromBoard();
        refreshUI();
      } else {
        SFX.playShiver();
        showWaveBanner("棋盤暫無足夠空位，請調整擺位或拖曳換位／合成！", "normal");
      }
    });
  }

  function openBagMiniSheet(body) {
    if (!body || !elMiniSheet || battle.inBattle) return;
    selectedBagBodyUid = body.uid;
    board.selectedUid = null;
    const def = body.def;
    const effPrice = gravityBag.getEffectivePrice(body);
    const isAtCapBag = def.category === "bag" && board.getUnlockedCount() >= board.getMaxUnlockedSlots();
    const refund = isAtCapBag ? 3 : Math.max(1, Math.floor((def.price || 4) * 0.40) + (body.swallowed || []).length);
    const canRecycle = Boolean(body.stashed || body.earned || isAtCapBag);
    const isUnboughtOffer = Boolean(!body.stashed && !body.earned && effPrice > 0 && def.category !== "bag");
    const canQuickPlace = def.category !== "bag" && def.category !== "tool";
    elMiniName.textContent = `${body.locked ? "🔒 " : ""}${body.isShiny ? "✨ " : ""}${def.name}`;
    const chips = [];
    if (def.isSlime && body.shapeCells) {
      const sh = board.classifyShape(body.shapeCells);
      chips.push(def.attackStyle === "ranged" ? "🏹 遠程" : "⚔️ 近戰");
      chips.push(`${sh.glyph} ${sh.label}`);
      if (body.isShiny) chips.push("✨ 閃光");
    } else if (def.isMorphGem) {
      chips.push("💎 質變寶石");
    } else if (def.heroGear) {
      chips.push(def.gearSlot === "weapon" ? "⚔️ 主角武器" : "🛡️ 主角防具");
    } else if (def.swallowable) {
      chips.push("🫧 可吞噬");
    }
    chips.push(effPrice > 0 ? `購買 ${effPrice}💰` : "🎁 戰利品");
    if (canRecycle) chips.push(`回收 +${refund}💰`);
    elMiniChips.innerHTML = chips.map(t => `<span>${t}</span>`).join("");
    if (elMiniDesc) elMiniDesc.textContent = def.desc || "";
    if (elMiniMods) elMiniMods.classList.add("hidden");
    if (elMiniBellyPills) elMiniBellyPills.classList.add("hidden");
    if (btnMiniLock) {
      btnMiniLock.classList.toggle("hidden", !isUnboughtOffer);
      btnMiniLock.textContent = body.locked ? "🔓 解鎖" : "🔒 鎖定";
    }
    if (btnMiniQuickPlace) {
      btnMiniQuickPlace.classList.toggle("hidden", !canQuickPlace);
      btnMiniQuickPlace.disabled = state.gold < effPrice;
      btnMiniQuickPlace.textContent = effPrice > 0 ? `📥 買並上場 (${effPrice}💰)` : "📥 一鍵上場";
    }
    if (btnMiniUpgradeGear) btnMiniUpgradeGear.classList.add("hidden");
    if (btnMiniPump) btnMiniPump.classList.add("hidden");
    if (btnMiniMorph) btnMiniMorph.classList.add("hidden");
    if (btnMiniSpit) btnMiniSpit.classList.add("hidden");
    if (btnMiniSell) btnMiniSell.classList.toggle("hidden", !canRecycle);
    syncMiniRecipesToggle(def);
    if (elMiniDemo && sheetDemo) {
      elMiniDemo.classList.remove("hidden");
      sheetDemo.attach(elMiniDemo, def, body.shapeCells ? { def, shapeInfo: board.classifyShape(body.shapeCells) } : null);
    }
    elMiniSheet.classList.remove("hidden");
  }

  function handlePumpAction() {
    if (battle.inBattle) return;
    const res = board.pumpSelected((cost) => {
      if (state.gold < cost) return false;
      state.gold -= cost;
      return true;
    });
    if (!res.ok) {
      SFX.playShiver();
      if (res.reason === "gold") showWaveBanner(`💰 金幣不足（本次打氣需 ${res.cost}💰）！`, "normal");
      else if (res.reason === "maxed") showWaveBanner("🎈 已達打氣最高等級 +8！", "normal");
      return;
    }
    const name = res.item?.evolvedName || res.item?.def?.name || "史萊姆";
    if (res.outcome === "jump") showWaveBanner(`👑 Lv.5 奧義暴擊！「${name}」打氣連跳至 +${res.level}！`, "trial");
    else if (res.outcome === "up") showWaveBanner(`🎈 打氣成功！「${name}」強化至 +${res.level}（傷害 +${res.level * 18}%）！`, "normal");
    else if (res.outcome === "protected") showWaveBanner(`🛡️ Lv.3 覺醒護體生效！「${name}」擋下爆氣，僅降至 +${res.level}！`, "trial");
    else if (res.outcome === "burst") showWaveBanner(`💥 啪！「${name}」過度充氣爆成暈眩扁餅，打氣歸零！`, "boss");
    else showWaveBanner(`💨 嘶—— 漏了一點氣！「${name}」維持 +${res.level}！`, "normal");
    refreshUI();
    updateInspector(res.item);
  }

  function handleUpgradeGearAction() {
    if (battle.inBattle) return;
    const res = board.upgradeSelectedEquipment((cost) => {
      if (state.gold < cost) return false;
      state.gold -= cost;
      return true;
    });
    if (!res.ok) {
      SFX.playShiver();
      if (res.reason === "gold") showWaveBanner(`💰 金幣不足（鍛造升級需 ${res.cost}💰）！`, "normal");
      return;
    }
    const tierTxt = res.tier >= 3 ? "👑 3階神鑄 (+115%)" : "★ 2階精鍛 (+50%)";
    showWaveBanner(`⚒️ 裝備升級成功！「${res.item.def.name}」進階為 ${tierTxt}！`, "trial");
    refreshUI();
    updateInspector(res.item);
  }

  const btnUpgradeGear = document.getElementById("btn-upgrade-gear");
  const btnMiniUpgradeGear = document.getElementById("mini-btn-upgrade-gear");
  if (btnUpgradeGear) btnUpgradeGear.addEventListener("click", handleUpgradeGearAction);
  if (btnMiniUpgradeGear) btnMiniUpgradeGear.addEventListener("click", handleUpgradeGearAction);

  const btnPump = document.getElementById("btn-pump");
  if (btnPump) btnPump.addEventListener("click", handlePumpAction);
  if (btnMiniPump) btnMiniPump.addEventListener("click", handlePumpAction);
  if (btnMiniMorph) btnMiniMorph.addEventListener("click", () => board.morphSelectedInPlace());
  if (btnMiniSpit) btnMiniSpit.addEventListener("click", () => { if (!battle.inBattle) board.spitSelectedItem(); });
  if (btnMiniSell) btnMiniSell.addEventListener("click", () => {
    if (battle.inBattle) return;
    if (selectedBagBodyUid !== null) {
      const body = gravityBag.bodies.find(b => b.uid === selectedBagBodyUid);
      const isCapBag = body?.def?.category === "bag" && board.getUnlockedCount() >= board.getMaxUnlockedSlots();
      if (!body || (!isCapBag && !body.stashed && !body.earned)) return;
      const refund = isCapBag ? 3 : Math.max(1, Math.floor((body.def.price || 4) * 0.40) + ((body.swallowed || []).length));
      const armKey = `bag:${body.uid}`;
      if (sellArmTarget !== armKey) {
        sellArmTarget = armKey;
        btnMiniSell.classList.add("confirm-arm");
        btnMiniSell.textContent = `⚠️ 確認 (+${refund}💰)`;
        if (sellArmTimer) clearTimeout(sellArmTimer);
        sellArmTimer = setTimeout(disarmSellConfirm, 3200);
        SFX.playRotate();
        return;
      }
      disarmSellConfirm();
      selectedBagBodyUid = null;
      if (sheetDemo) sheetDemo.stop();
      if (elMiniSheet) elMiniSheet.classList.add("hidden");
      gravityBag.removeBody(body.uid);
      state.gold += refund;
      SFX.playCoin();
      showWaveBanner(`💰 已回收「${body.def.name}」獲得 +${refund} 金幣！`, "normal");
      refreshUI();
      return;
    }
    const sel = board.items.find(it => it.uid === board.selectedUid);
    if (!sel) return;
    const refund = Math.max(1, Math.floor((sel.def.price || 4) * 0.40) + (sel.swallowed || []).length);
    const armKey = `board:${sel.uid}`;
    if (sellArmTarget !== armKey) {
      sellArmTarget = armKey;
      btnMiniSell.classList.add("confirm-arm");
      btnMiniSell.textContent = `⚠️ 確認 (+${refund}💰)`;
      if (sellArmTimer) clearTimeout(sellArmTimer);
      sellArmTimer = setTimeout(disarmSellConfirm, 3200);
      SFX.playRotate();
      return;
    }
    disarmSellConfirm();
    const g = board.sellSelected();
    if (g > 0) { state.gold += g; refreshUI(); }
  });
  if (btnMiniClose) btnMiniClose.addEventListener("click", () => {
    selectedBagBodyUid = null; board.selectedUid = null;
    if (sheetDemo) sheetDemo.stop();
    updateInspector(null);
  });

  const btnTouchMorph = document.getElementById("btn-touch-morph");
  if (btnTouchMorph) {
    btnTouchMorph.addEventListener("pointerdown", (e) => {
      e.stopPropagation();
      e.preventDefault();
      board.rotateActive();
    });
  }

  const btnMobileMenu = document.getElementById("btn-mobile-menu");
  const elTopSecondary = document.getElementById("top-secondary-actions");
  if (btnMobileMenu && elTopSecondary) {
    btnMobileMenu.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = !elTopSecondary.classList.contains("open");
      elTopSecondary.classList.toggle("open", willOpen);
      if (battle.inBattle) battle.paused = willOpen;
    });
    elTopSecondary.addEventListener("click", (e) => {
      if (e.target.closest("summary")) return;
      if (e.target.closest("button")) {
        elTopSecondary.classList.remove("open");
        if (battle.inBattle) battle.paused = false;
      }
    });
    document.addEventListener("pointerdown", (e) => {
      const gearBtn = document.getElementById("btn-camp-settings");
      if (!elTopSecondary.contains(e.target) && e.target !== btnMobileMenu && e.target !== gearBtn) {
        if (elTopSecondary.classList.contains("open")) {
          elTopSecondary.classList.remove("open");
          if (battle.inBattle) battle.paused = false;
        }
      }
    });
  }

  function updateInspector(item) {
    selectedBagBodyUid = null;
    const ctxBar = document.getElementById("board-context-actions");
    if (!item || battle.inBattle) {
      if (elInspector) elInspector.innerHTML = "";
      if (ctxBar) ctxBar.classList.add("hidden");
      if (btnSell) btnSell.disabled = true;
      if (btnSpit) btnSpit.disabled = true;
      if (sheetDemo) sheetDemo.stop();
      if (elMiniSheet) elMiniSheet.classList.add("hidden");
      return;
    }
    const canRot = Boolean((item.relCells?.length || item.volume || 1) >= 2 && !(item.relCells?.length === 4 && Math.max(...item.relCells.map(p => p[0])) === 1 && Math.max(...item.relCells.map(p => p[1])) === 1));
    const canSpit = getUnlockedStage() >= 1 && Boolean(item.swallowed && item.swallowed.length > 0);
    const canPump = Boolean(item.def?.isSlime && item.def.category === "active" && GAME_DATA.PUMP_CONFIG);
    const isEquipUpgradeable = Boolean(item.def?.category === "item" || item.def?.isMorphGem);
    if (ctxBar) ctxBar.classList.remove("hidden");
    if (btnUpgradeGear) {
      btnUpgradeGear.classList.toggle("hidden", !isEquipUpgradeable);
      if (isEquipUpgradeable) {
        const curT = item.tier || 1;
        const isMaxT = curT >= 3;
        const cost = board.getEquipmentUpgradeCost(item);
        btnUpgradeGear.disabled = isMaxT || state.gold < cost;
        btnUpgradeGear.textContent = isMaxT ? "👑 3階 MAX" : `⚒️ 升${curT === 1 ? "★2" : "👑3"} ${cost}💰`;
      }
    }
    // v12.0 Swallowing 2.0: Direct 1-tap clickable pills for EACH swallowed item inside the slime's belly!
    const bellyWrap = document.getElementById("belly-extract-pills");
    if (bellyWrap) {
      bellyWrap.innerHTML = "";
      if (canSpit) {
        bellyWrap.classList.remove("hidden");
        const isNarrowTouch = window.innerWidth <= 768;
        item.swallowed.forEach((swId, swIdx) => {
          const swDef = GAME_DATA.ITEMS[swId];
          if (!swDef) return;
          const bBtn = document.createElement("button");
          bBtn.type = "button";
          bBtn.className = "sb-mini-chip belly-extract-btn";
          bBtn.textContent = `🫧 ${swDef.name.replace(/輔助|寶石/g, "")} ↗`;
          bBtn.addEventListener("pointerenter", (ev) => {
            if (ev.pointerType !== "touch") showTooltip(swDef, { def: swDef, tier: 1, _bellyHost: item, _swallowIdx: swIdx }, ev.clientX, ev.clientY);
          });
          bBtn.addEventListener("pointermove", (ev) => {
            if (ev.pointerType !== "touch") showTooltip(swDef, { def: swDef, tier: 1, _bellyHost: item, _swallowIdx: swIdx }, ev.clientX, ev.clientY);
          });
          bBtn.addEventListener("pointerleave", () => hideTooltip());
          bBtn.addEventListener("click", (ev) => {
            ev.stopPropagation();
            if (battle.inBattle) return;
            hideTooltip();
            board.extractSwallowedItem(item.uid, swIdx, !isNarrowTouch);
            refreshUI();
          });
          bellyWrap.appendChild(bBtn);
        });
      } else {
        bellyWrap.classList.add("hidden");
      }
    }
    if (btnPump) {
      btnPump.classList.toggle("hidden", !canPump);
      if (canPump) {
        const pCfg = GAME_DATA.PUMP_CONFIG;
        const pLv = item.pumpLevel || 0;
        const isMax = pLv >= pCfg.maxLevel;
        const cost = pCfg.getCost(pLv);
        const pct = Math.round(pCfg.getSuccessChance(pLv) * 100);
        btnPump.disabled = isMax || state.gold < cost;
        btnPump.textContent = isMax ? "🎈 +8 MAX" : `🎈 ${pLv > 0 ? `+${pLv}→` : ""}${pct}% ${cost}💰`;
      }
    }
    if (btnRotate) btnRotate.classList.toggle("hidden", !canRot);
    if (btnSpit) {
      btnSpit.classList.toggle("hidden", !canSpit);
      btnSpit.disabled = !canSpit;
    }
    if (btnSell) btnSell.disabled = false;

    // Compact Tap Mini-Sheet for Mobile / Touch Viewports (full feature parity without hover/right-click/Alt!)
    if (elMiniSheet && window.innerWidth <= 768) {
      const c = item.computed;
      const tierPrefix = (item.tier || 1) >= 3 ? "👑 " : (item.tier || 1) === 2 ? "★ " : "";
      elMiniName.textContent = item.evolvedName ? `${tierPrefix}${item.evolvedIcon || ""} ${item.evolvedName}` : `${tierPrefix}${item.def.name}`;
      const chips = [];
      if ((item.tier || 1) >= 2) chips.push(item.tier >= 3 ? "👑3階" : "★2階");
      if (c && item.def.isSlime) {
        chips.push(`${item.shapeInfo?.glyph || "●"} ${item.shapeInfo?.label || ""}`);
        if (item.def.category === "active") chips.push(`⚔ ${c.finalDamage} · ❤ ${c.maxHp}`);
        chips.push(`⚡${item.pressure}%`);
        if (item.lastWaveDmgShare > 0) chips.push(`${board.mvpUid === item.uid ? "👑" : "📊"}${item.lastWaveDmgShare}%`);
      } else {
        chips.push(item.def.heroGear ? (item.def.gearSlot === "weapon" ? "⚔️ 主角武器" : "🛡️ 主角防具") : (item.def.swallowable ? "🫧 可吞噬" : "道具"));
      }
      elMiniChips.innerHTML = chips.map(t => `<span>${t}</span>`).join("");
      if (elMiniDesc) elMiniDesc.textContent = item.computed?.evoStage?.desc || item.def.desc || "";
      if (elMiniMods) {
        const notes = c?.modifierNotes || [];
        if (notes.length > 0) {
          elMiniMods.innerHTML = notes.map(m => `<div>${m.icon} ${m.text}</div>`).join("");
          elMiniMods.classList.remove("hidden");
        } else {
          elMiniMods.classList.add("hidden");
        }
      }
      if (elMiniBellyPills) {
        elMiniBellyPills.innerHTML = "";
        if (canSpit) {
          elMiniBellyPills.classList.remove("hidden");
          item.swallowed.forEach((swId, swIdx) => {
            const swDef = GAME_DATA.ITEMS[swId];
            if (!swDef) return;
            const pb = document.createElement("button");
            pb.type = "button";
            pb.className = "sb-mini-chip belly-extract-btn";
            pb.textContent = `🫧 取出 ${swDef.name.replace(/輔助|寶石/g, "")} ↗`;
            pb.addEventListener("click", (ev) => {
              ev.stopPropagation();
              if (battle.inBattle) return;
              board.extractSwallowedItem(item.uid, swIdx, false);
              refreshUI();
            });
            elMiniBellyPills.appendChild(pb);
          });
        } else {
          elMiniBellyPills.classList.add("hidden");
        }
      }
      if (btnMiniLock) btnMiniLock.classList.add("hidden");
      if (btnMiniQuickPlace) btnMiniQuickPlace.classList.add("hidden");
      if (btnMiniUpgradeGear) {
        btnMiniUpgradeGear.classList.toggle("hidden", battle.inBattle || !isEquipUpgradeable);
        if (isEquipUpgradeable) {
          const curT = item.tier || 1;
          const cost = board.getEquipmentUpgradeCost(item);
          btnMiniUpgradeGear.disabled = curT >= 3 || state.gold < cost;
          btnMiniUpgradeGear.textContent = curT >= 3 ? "👑 3階 MAX" : `⚒️ 升${curT === 1 ? "★2" : "👑3"} ${cost}💰`;
        }
      }
      if (btnMiniPump) {
        btnMiniPump.classList.toggle("hidden", battle.inBattle || !canPump);
        if (canPump) {
          const pCfg = GAME_DATA.PUMP_CONFIG;
          const pLv = item.pumpLevel || 0;
          const cost = pCfg.getCost(pLv);
          btnMiniPump.disabled = pLv >= pCfg.maxLevel || state.gold < cost;
          btnMiniPump.textContent = pLv >= pCfg.maxLevel ? "🎈 MAX" : `🎈 打氣 ${cost}💰`;
        }
      }
      if (btnMiniMorph) btnMiniMorph.classList.toggle("hidden", battle.inBattle || !canRot);
      if (btnMiniSpit) btnMiniSpit.classList.add("hidden");
      if (btnMiniSell) btnMiniSell.classList.toggle("hidden", battle.inBattle);
      syncMiniRecipesToggle(item.def);
      if (elMiniDemo && sheetDemo) {
        elMiniDemo.classList.remove("hidden");
        sheetDemo.attach(elMiniDemo, item.def, item);
      }
      elMiniSheet.classList.remove("hidden");
    }
  }

  // === Wave Milestone 3-Choose-1 Reward Modal ===
  function openMilestoneModal(waveNum, forcedKind = null) {
    if (typeof bot !== "undefined" && bot.enabled) {
      // Auto-pick for AI bot so auto-testing never stalls
      state.gold += 6; refreshUI(); return;
    }
    if (chestStage) {
      chestStage.open(waveNum, forcedKind);
      return;
    }
    const pool = getEligibleLootPool(true, true);
    const picks = [];
    const used = new Set();
    while (picks.length < 3 && used.size < pool.length) {
      const cand = pool[Math.floor(Math.random() * pool.length)];
      if (!used.has(cand.id)) { used.add(cand.id); picks.push(cand); }
    }
    document.getElementById("milestone-title").textContent = `🎁 第 ${waveNum} 波補給寶箱（3 選 1）`;
    const wrap = document.getElementById("milestone-choices");
    wrap.innerHTML = "";
    picks.forEach(def => {
      const card = document.createElement("div");
      card.className = `milestone-card rarity-${def.rarity || "common"}`;
      card.innerHTML = `
        <div class="shop-preview">${renderMiniPolyominoSVG(def)}</div>
        <h4>${def.name}</h4>
        <p>${def.desc}</p>
        <button type="button" class="btn btn-primary btn-mini" style="width:100%">免費領取</button>
      `;
      card.addEventListener("click", () => {
        hideTooltip();
        modalMilestone.classList.add("hidden");
        state.shopMode = "items";
        if (elGravityBagWrap) elGravityBagWrap.classList.remove("hidden");
        elShopTray.classList.add("hidden");
        gravityBag.dropItems([{ def, free: true, earned: true }]);
        SFX.playSynthesize();
        showWaveBanner(`🎁 「${def.name}」已跌入重力背包！`, "normal");
        refreshUI();
      });
      bindHoverDemo(card, def);
      wrap.appendChild(card);
    });
    modalMilestone.classList.remove("hidden");
  }

  // === Pre-Trial Risk/Reward Event Modal ===
  function openTrialEventModal(waveDef, onChosen) {
    if (typeof bot !== "undefined" && bot.enabled) {
      onChosen(GAME_DATA.TRIAL_EVENTS[0].safe);
      return;
    }
    const ev = GAME_DATA.TRIAL_EVENTS[Math.floor(Math.random() * GAME_DATA.TRIAL_EVENTS.length)];
    document.getElementById("trial-event-title").textContent = `⚖️ ${ev.title}`;
    document.getElementById("trial-event-desc").textContent = `${waveDef.title} · 二選一契約`;
    const wrap = document.getElementById("trial-event-choices");
    const riskTags = [];
    if (ev.risk.enemySpeedMult) riskTags.push(`<span class="ev-tag neg">🔴 敵速 +${Math.round((ev.risk.enemySpeedMult - 1) * 100)}%</span>`);
    if (ev.risk.enemyHpMult) riskTags.push(`<span class="ev-tag neg">🔴 敵血 +${Math.round((ev.risk.enemyHpMult - 1) * 100)}%</span>`);
    if (ev.risk.enemyDmgMult) riskTags.push(`<span class="ev-tag neg">🔴 敵攻 +${Math.round((ev.risk.enemyDmgMult - 1) * 100)}%</span>`);
    if (ev.risk.slimeDmgBonus) riskTags.push(`<span class="ev-tag pos">🟢 傷 +${Math.round(ev.risk.slimeDmgBonus * 100)}%</span>`);
    if (ev.risk.hasteBonus) riskTags.push(`<span class="ev-tag pos">🟢 充能 +${Math.round(ev.risk.hasteBonus * 100)}%</span>`);
    if (ev.risk.bonusGold) riskTags.push(`<span class="ev-tag pos">💰 +${ev.risk.bonusGold}</span>`);
    if (ev.risk.bonusCrystals) riskTags.push(`<span class="ev-tag pos">💎 +${ev.risk.bonusCrystals}</span>`);
    const safeTags = [];
    if (ev.safe.heroShieldBonus) safeTags.push(`<span class="ev-tag pos">🛡 +${ev.safe.heroShieldBonus}</span>`);
    if (ev.safe.slimeHpBonus) safeTags.push(`<span class="ev-tag pos">💚 同伴血 +${Math.round(ev.safe.slimeHpBonus * 100)}%</span>`);
    if (ev.safe.healHeroPct) safeTags.push(`<span class="ev-tag pos">🍓 回血 +${Math.round(ev.safe.healHeroPct * 100)}%</span>`);
    if (ev.safe.enemySpeedMult) safeTags.push(`<span class="ev-tag pos">❄️ 敵速 -${Math.round((1 - ev.safe.enemySpeedMult) * 100)}%</span>`);
    if (ev.safe.bonusGold) safeTags.push(`<span class="ev-tag pos">💰 +${ev.safe.bonusGold}</span>`);

    wrap.innerHTML = `
      <div class="event-card risk" id="ev-pick-risk">
        <h4>${ev.risk.label}</h4>
        <div class="ev-tag-row">${riskTags.join("")}</div>
        <button type="button" class="btn btn-danger" style="width:100%">接受高風險契約 🔥</button>
      </div>
      <div class="event-card safe" id="ev-pick-safe">
        <h4>${ev.safe.label}</h4>
        <div class="ev-tag-row">${safeTags.join("")}</div>
        <button type="button" class="btn btn-primary" style="width:100%">領取穩健祝福 🛡️</button>
      </div>
    `;
    const riskCard = wrap.querySelector("#ev-pick-risk");
    const safeCard = wrap.querySelector("#ev-pick-safe");
    bindHoverDemo(riskCard, {
      id: `trial_risk_${ev.id || ev.title}`,
      demoKind: "hud_trial_risk",
      name: `🔥 ${ev.risk.label}`,
      customChips: ["高風險", "豐厚金幣與結晶"],
      desc: ev.risk.effectText
    });
    bindHoverDemo(safeCard, {
      id: `trial_safe_${ev.id || ev.title}`,
      demoKind: "hud_trial_safe",
      name: `🛡️ ${ev.safe.label}`,
      customChips: ["穩健防禦", "護盾／回復"],
      desc: ev.safe.effectText
    });
    riskCard.addEventListener("click", () => {
      hideTooltip();
      modalTrialEvent.classList.add("hidden");
      SFX.playSynthesize();
      onChosen(ev.risk);
    });
    safeCard.addEventListener("click", () => {
      hideTooltip();
      modalTrialEvent.classList.add("hidden");
      SFX.playPurr();
      onChosen(ev.safe);
    });
    modalTrialEvent.classList.remove("hidden");
  }

  function handleWaveCleared(eventMod) {
    const mode = getActiveMode();
    const waveDef = GAME_DATA.WAVES[state.waveIndex];
    const meta = getMetaBonuses();
    const extraGold = (eventMod?.bonusGold || 0) + (meta.waveBonusGold || 0);
    const extraCrystals = eventMod?.bonusCrystals || 0;
    state.gold += waveDef.reward + extraGold;
    if (extraCrystals > 0) { state.save.crystals += extraCrystals; }
    state.save.progress.bestWave = Math.max(state.save.progress.bestWave || 0, state.waveIndex + 1);
    writeSave(state.save);
    maybeAdvanceMetaStage();

    SFX.playSynthesize();
    if (state.waveIndex + 1 >= mode.maxWaves || state.waveIndex >= GAME_DATA.WAVES.length - 1) {
      showStageClearCelebration("VICTORY!", true);
      handleRunEnd(true, "victory");
      return;
    }
    showStageClearCelebration(`STAGE ${waveDef.wave} CLEAR!`, false);

    const clearedWaveDef = waveDef;
    // v10.0 Strengthened Mythic Rainbow Slime Miracle Trigger (ALL 4 strict requirements simultaneously!)
    // 1) >= 5 distinct color families on board
    // 2) >= 1 Tier-3 Royal Slime (👑) on board
    // 3) Hard/Nightmare Wave >= 7 OR Standard/Endless Wave >= 8
    // 4) Zero companion deaths this wave AND >= 3 Perfect Rally Dodges this run!
    const diff = getActiveDifficulty();
    const distinctColors = board.getDistinctColorFamilies ? board.getDistinctColorFamilies().size : 0;
    const hasRoyal = board.hasTier3RoyalSlime ? board.hasTier3RoyalSlime() : false;
    const waveQualifies = (diff.id !== "normal" && clearedWaveDef.wave >= 7) || clearedWaveDef.wave >= 8;
    const combatQualifies = (battle.deathsThisWave || 0) === 0;
    if (!state.rainbowDroppedThisRun && distinctColors >= 5 && hasRoyal && waveQualifies && combatQualifies) {
      const rainbowDef = GAME_DATA.ITEMS.slime_rainbow_1;
      if (rainbowDef) {
        state.rainbowDroppedThisRun = true;
        if (!state.save.unlockedCards.includes(rainbowDef.id)) {
          state.save.unlockedCards.push(rainbowDef.id);
          writeSave(state.save);
        }
        gravityBag.dropItems([{ def: rainbowDef, free: true, earned: true, isShiny: true }]);
        if (gachaAnim && !(typeof bot !== "undefined" && bot.enabled)) {
          gachaAnim.playReveal({
            kind: "rainbow",
            rarity: "mythic",
            title: "🌈 神話降臨：彩虹史萊姆！",
            badgeText: "五色王族無傷奇蹟",
            subtitle: "達成 5 色齊聚＋3 階王族＋零陣亡＋3 次完美閃避！極稀有 1 格神話彩虹史萊姆已降臨重力行囊！",
            previewHtml: renderMiniPolyominoSVG(rainbowDef)
          });
        }
      }
    }

    // v11.5 Flawless wave clear bonus: +1 ⭐ Star Dust!
    if ((battle.deathsThisWave || 0) === 0) {
      earnStarDust(1, "flawless");
    }

    state.waveIndex++;
    // v9.0/v10.0 Scarce Board Growth: +1 free tile on W2/W4/W6 (strictly capped by maxUnlockedSlots!)
    const grownTiles = [2, 4, 6].includes(clearedWaveDef.wave) ? board.growBoardBy(1, false) : 0;
    state.bagOfferThisWave = null;
    state.freeBagPicksLeft = 0;
    state.rerollCountThisWave = 0;
    state.shopMode = "items";
    rollShop(false, true, false, 2, false);
    refreshUI();

    const nextWave = GAME_DATA.WAVES[state.waveIndex];
    const bannerType = nextWave.type === "boss" ? "boss" : nextWave.type === "trial" ? "trial" : "normal";
    const growText = grownTiles > 0 ? ` · 🌱 棋盤長大 +${grownTiles} 格` : "";
    showWaveBanner(`波次通過！+${clearedWaveDef.reward + extraGold}💰${growText} · 下一波：${nextWave.title}`, bannerType);

    if (clearedWaveDef.milestone) {
      openMilestoneModal(clearedWaveDef.wave);
    } else if (getUnlockedStage() >= 3 && [5, 7].includes(clearedWaveDef.wave)) {
      openEncounterModal(clearedWaveDef.wave);
    }
  }

  // B7: Wave Intermission Random Encounter Modal (W2 / W5 / W7)
  function openEncounterModal(waveNum) {
    if (typeof bot !== "undefined" && bot.enabled) return;
    const encs = GAME_DATA.ENCOUNTERS || [];
    if (encs.length === 0) return;
    document.getElementById("milestone-title").textContent = `⛺ 第 ${waveNum} 波行旅奇遇（3 選 1）`;
    const wrap = document.getElementById("milestone-choices");
    wrap.innerHTML = "";
    encs.forEach(enc => {
      const card = document.createElement("div");
      card.className = "milestone-card rarity-rare";
      card.innerHTML = `
        <div class="shop-preview" style="font-size:30px;display:flex;align-items:center;justify-content:center;">${enc.icon}</div>
        <h4>${enc.title}</h4>
        <p>${enc.desc}</p>
        <button type="button" class="btn btn-primary btn-mini" style="width:100%">接受奇遇</button>
      `;
      card.addEventListener("click", () => {
        modalMilestone.classList.add("hidden");
        if (enc.id === "enc_smith") {
          const targets = board.items.filter(it => it.def.isSlime && !it.isShiny);
          if (targets.length > 0) {
            const pick = targets[Math.floor(Math.random() * targets.length)];
            pick.isShiny = true;
            board.evaluateBoard();
            battle.syncCompanionsFromBoard();
            const pos = board.getItemCenterPx(pick);
            board.spawnSparkles(pos.x, pos.y, "#ffd95a", 28);
            SFX.playSynthesize();
            showWaveBanner(`⚒️ 「${pick.def.name}」覺醒為 ✨ 閃光變異！`, "trial");
          } else {
            state.gold += 4;
            SFX.playCoin();
            showWaveBanner("⚒️ 全員皆已閃光！鐵匠贈予 +4 金幣！", "normal");
          }
        } else if (enc.id === "enc_gem_dealer") {
          const morphGems = Object.values(GAME_DATA.ITEMS).filter(it => it.isMorphGem && it.rarity === "rare");
          const gem = morphGems[Math.floor(Math.random() * morphGems.length)] || GAME_DATA.ITEMS.gem_boomerang;
          if (gem) {
            gravityBag.dropItems([{ def: gem, free: true, earned: true }]);
            SFX.playSynthesize();
            showWaveBanner(`🧙 流浪商人贈送「${gem.name}」入袋！`, "trial");
          }
        } else if (enc.id === "enc_mold_pot") {
          const mold = GAME_DATA.ITEMS.tool_mold;
          if (mold) gravityBag.dropItems([{ def: mold, free: true, earned: true }]);
          state.gold += 2;
          SFX.playSynthesize();
          showWaveBanner("🍪 獲得「曲奇壓模」與 +2 金幣！", "normal");
        }
        hideTooltip();
        refreshUI();
      });
      const encDemo = enc.id === "enc_smith" ? "ui_synthesize" : enc.id === "enc_gem_dealer" ? "gem_boomerang" : "tool_mold";
      bindHoverDemo(card, {
        id: enc.id,
        demoKind: encDemo,
        name: `${enc.icon} ${enc.title}`,
        customChips: ["波間免費奇遇"],
        desc: enc.desc
      });
      wrap.appendChild(card);
    });
    modalMilestone.classList.remove("hidden");
  }

  function awardRunEquipment(victory, wavesCleared) {
    if (!victory && wavesCleared < 4) return null;
    const pool = Object.values(GAME_DATA.HERO_EQUIPMENT);
    const weighted = pool.map(eq => {
      let w = eq.rarity === "common" ? 3 : eq.rarity === "rare" ? (victory ? 3.5 : 1.8) : (victory ? 2.5 : 0.7);
      if (!state.save.ownedEquipment[eq.id]) w *= 1.6;
      return { eq, w };
    });
    const total = weighted.reduce((s, x) => s + x.w, 0);
    let r = Math.random() * total, picked = weighted[0].eq;
    for (const x of weighted) { r -= x.w; if (r <= 0) { picked = x.eq; break; } }

    const prevLv = state.save.ownedEquipment[picked.id] || 0;
    const nextLv = Math.min(5, prevLv + 1);
    state.save.ownedEquipment[picked.id] = nextLv;
    if (!state.save.equipped[picked.slot]) {
      state.save.equipped[picked.slot] = picked.id;
    }
    return { eq: picked, prevLv, nextLv };
  }

  function handleRunEnd(victory, reason = "hero") {
    const mode = getActiveMode();
    const diff = getActiveDifficulty();
    const wavesCleared = victory ? mode.maxWaves : state.waveIndex;
    // v9.0 Tight Crystal Economy: every booster pack (60💎) & talent upgrade is earned over real runs!
    const baseReward = Math.max(2, Math.floor(wavesCleared * 2.5) + Math.floor(battle.killsThisRun * 0.06) + (victory ? 12 : 0));
    const reward = Math.round(baseReward * (mode.crystalMult || 1) * (diff.crystalMult || 1));

    state.save.crystals += reward;
    state.save.progress.runsCompleted = (state.save.progress.runsCompleted || 0) + 1;
    state.save.progress.bestWave = Math.max(state.save.progress.bestWave || 0, wavesCleared);
    if (victory) {
      state.save.progress.victories = (state.save.progress.victories || 0) + 1;
      if (diff.id === "nightmare") {
        state.save.progress.nightmareVictories = (state.save.progress.nightmareVictories || 0) + 1;
      }
    }

    const loot = awardRunEquipment(victory, wavesCleared);
    if (chestStage && chestStage.isOpen()) chestStage.close();
    writeSave(state.save);
    maybeAdvanceMetaStage();

    const defeatText = reason === "base" ? "史萊姆聖樹基地已遭攻破！" : reason === "timeout" ? "討伐時間耗盡，未能於限時內清場！" : `英雄力竭，止步於第 ${state.waveIndex + 1} 波`;
    document.getElementById("gameover-kicker").textContent = victory ? "VICTORY · RUN COMPLETE" : "RUN ENDED · KEEP GROWING";
    document.getElementById("gameover-title").textContent = victory ? `恭喜通關「${mode.name}」！` : defeatText;
    document.getElementById("gameover-summary").textContent =
      `本局共通過 ${wavesCleared} / ${mode.maxWaves} 波，擊退 ${battle.killsThisRun} 隻魔物。已將史萊姆結晶與主角戰利品帶回祭壇！`;
    document.getElementById("gameover-reward").textContent = `+${reward} 💎`;

    const lootBox = document.getElementById("gameover-loot-box");
    if (loot && lootBox) {
      lootBox.classList.remove("hidden");
      document.getElementById("gameover-loot-label").textContent = loot.prevLv > 0 ? "✨ 主角裝備重複強化" : "🎁 獲得新主角裝備";
      document.getElementById("gameover-loot-name").textContent = `${loot.eq.icon} ${loot.eq.name} (Lv.${loot.nextLv})`;
    } else if (lootBox) {
      lootBox.classList.add("hidden");
    }

    // B8: Post-Run Detailed Stats & One-Click Share Report
    const rs = battle.runStats || { wallSlams: 0, bleeds: 0, ailments: 0, mimicsKilled: 0, totalDmgByUid: {} };
    const biome = battle.getCurrentBiome ? battle.getCurrentBiome() : { icon: "🌿", name: "晨露花圃" };
    let mvpName = "無";
    let mvpDmg = 0;
    const dmgEntries = rs.totalDmgByUid instanceof Map
      ? [...rs.totalDmgByUid.entries()]
      : Object.entries(rs.totalDmgByUid || {});
    for (const [uidKey, dmg] of dmgEntries) {
      if (dmg > mvpDmg) {
        mvpDmg = dmg;
        const found = board.items.find(it => String(it.uid) === String(uidKey));
        if (found) mvpName = `${found.isShiny ? "✨" : ""}${found.evolvedName || found.def.name}`;
      }
    }
    const statsGrid = document.getElementById("gameover-stats-grid");
    if (statsGrid) {
      statsGrid.innerHTML = `
        <span>${biome.icon} ${biome.name}</span>
        <span>👑 MVP：${mvpName}</span>
        <span>💥 撞牆 ${rs.wallSlams || 0}</span>
        <span>🔥 異常 ${rs.ailments || 0}</span>
        <span>🎁 寶箱怪 ${rs.mimicsKilled || 0}</span>
      `;
    }
    const btnShare = document.getElementById("btn-share-run");
    if (btnShare) {
      btnShare.textContent = "📋 複製戰報";
      btnShare.onclick = () => {
        const hero = getActiveHero();
        const report = [
          `《史萊姆拼圖防衛戰 v11.0》${victory ? "🏆 通關戰報" : "⚔️ 冒險紀錄"}`,
          `難度：${diff.icon} ${diff.name} ｜ 模式：${mode.icon} ${mode.name} ｜ 英雄：${hero.icon} ${hero.name}`,
          `進度：第 ${wavesCleared}/${mode.maxWaves} 波（${biome.icon} ${biome.name}）｜ 擊殺：${battle.killsThisRun}`,
          `MVP：👑 ${mvpName} ｜ 撞牆：${rs.wallSlams || 0} ｜ 異常狀態：${rs.ailments || 0} ｜ 寶箱怪：${rs.mimicsKilled || 0}`,
          `遊玩連結：https://yauchai2.github.io/Game-Lab-6/`
        ].join("\n");
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(report).then(() => {
            btnShare.textContent = "✅ 已複製戰報！";
            SFX.playPurr();
          }).catch(() => {
            btnShare.textContent = "📋 複製失敗";
          });
        }
      };
    }

    modalGameOver.classList.remove("hidden");
    refreshUI();
    if (typeof bot !== "undefined") bot.onRunEnded(victory, wavesCleared, battle.killsThisRun, reward);
  }

  let bannerTimer = null;
  function showWaveBanner(text, type = "normal") {
    elWaveBanner.textContent = text;
    elWaveBanner.className = type === "normal" ? "" : type;
    elWaveBanner.classList.remove("hidden");
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => elWaveBanner.classList.add("hidden"), 3400);
  }

  let clearBannerTimer = null;
  function showStageClearCelebration(titleText = "STAGE CLEAR!", isVictory = false) {
    if (typeof bot !== "undefined" && bot.enabled) return;
    const ov = document.getElementById("stage-clear-overlay");
    const titleEl = document.getElementById("stage-clear-title");
    if (!ov || !titleEl) return;
    titleEl.textContent = titleText;
    ov.classList.remove("hidden");
    // Restart CSS pop animation cleanly
    ov.style.animation = "none";
    void ov.offsetWidth;
    ov.style.animation = "";
    if (window.PhaserFX) {
      if (isVictory) window.PhaserFX.emitVictoryFanfare();
      else window.PhaserFX.emitWaveCleared();
    }
    if (isVictory && SFX.playVictoryFanfare) SFX.playVictoryFanfare();
    clearTimeout(clearBannerTimer);
    clearBannerTimer = setTimeout(() => ov.classList.add("hidden"), 1850);
  }

  let _lastMobileBattleFlag = false;
  function refreshUI() {
    const appEl = document.getElementById("app");
    if (appEl) {
      appEl.classList.toggle("in-battle", Boolean(battle.inBattle));
      if (Boolean(battle.inBattle) !== _lastMobileBattleFlag) {
        _lastMobileBattleFlag = Boolean(battle.inBattle);
        if (battle.inBattle && elMiniSheet) elMiniSheet.classList.add("hidden");
        setTimeout(() => { board.resize(); battle.resize(); gravityBag.resize(); }, 300);
      }
    }
    const mode = getActiveMode();
    const waveDef = GAME_DATA.WAVES[state.waveIndex] || GAME_DATA.WAVES[GAME_DATA.WAVES.length - 1];
    const hero = getActiveHero(), core = getActiveCore();
    const stats = board.boardStats || board.evaluateBoard();

    elWave.textContent = `${mode.icon} Stage ${state.waveIndex + 1} / ${mode.maxWaves}`;
    const elStageSub = document.getElementById("stage-sub-label");
    if (elStageSub) {
      elStageSub.textContent = waveDef.type === "boss" ? "BOSS BATTLE" : waveDef.type === "trial" ? "TRIAL WAVE" : "ADVENTURE";
    }
    const elProgIcon = document.getElementById("stage-progress-icon");
    const elProgLabel = document.getElementById("stage-progress-label");
    const elProgCount = document.getElementById("stage-progress-count");
    const elProgFill = document.getElementById("stage-progress-fill");
    if (!battle.inBattle && elProgLabel) {
      const biome = battle.getCurrentBiome ? battle.getCurrentBiome() : { icon: "🌿", name: "晨露花圃" };
      if (elProgIcon) elProgIcon.textContent = waveDef.type === "boss" ? "👑" : biome.icon;
      elProgLabel.textContent = waveDef.title.split(" · ")[1] || biome.name;
      if (elProgCount) elProgCount.textContent = "備戰";
      if (elProgFill) elProgFill.style.width = "100%";
    }
    elCore.textContent = `${hero.icon} ${core.icon}`;
    elCore.removeAttribute("title");
    elGold.textContent = `💰 ${state.gold}`;
    elCrystal.textContent = `💎 ${state.save.crystals}`;
    const unlockedSlots = board.getUnlockedCount();
    const maxSlots = board.getMaxUnlockedSlots();
    const isAtMaxSlots = unlockedSlots >= maxSlots || unlockedSlots >= 42;
    elSlotsCounter.textContent = isAtMaxSlots ? `${unlockedSlots} / ${maxSlots} 格 MAX` : `${unlockedSlots} / ${maxSlots} 格`;
    elSlotsCounter.classList.toggle("at-cap", isAtMaxSlots);
    if (elSlimesCapCounter) {
      const curSlimes = board.getActiveSlimeCount();
      const maxSlimes = board.getMaxActiveSlimes();
      elSlimesCapCounter.textContent = `🫧 ${curSlimes} / ${maxSlimes} 隻`;
      elSlimesCapCounter.classList.toggle("at-cap", curSlimes >= maxSlimes);
    }

    elHeroHp.textContent = `${Math.ceil(battle.hero.hp)} / ${battle.hero.maxHp}`;
    if (battle.hero.shield > 0) { elHeroShield.textContent = `🛡 ${Math.ceil(battle.hero.shield)}`; elHeroShield.classList.remove("hidden"); }
    else elHeroShield.classList.add("hidden");

    if (elSynergySummary) {
      const activeCount = stats.activeSlimes.length;
      elSynergySummary.textContent = activeCount === 0 ? "拖曳史萊姆進棋盤" : "";
    }

    // Live Synthesis Bar
    const avail = stats.availableRecipes || [];
    if (!battle.inBattle && avail.length > 0 && elSynthBar) {
      const pair = avail[0];
      const isRoyal = pair.recipe?.method === "royal_fuse";
      elSynthText.textContent = `${pair.recipe.icon} ${pair.recipe.name}`;
      btnSynthesize.disabled = !isRoyal && state.gold < 4;
      btnSynthesize.textContent = isRoyal ? "👑 免費王族合成 ✨" : "合成 (4💰) ✨";
      elSynthBar.classList.remove("hidden");
    } else if (elSynthBar) {
      elSynthBar.classList.add("hidden");
    }

    if (btnDeck) {
      btnDeck.textContent = isDeckUnlocked() ? "🃏 卡池" : "🔒 卡池";
    }

    btnStartWave.disabled = battle.inBattle;
    btnStartWave.textContent = battle.inBattle ? "⚔️ 戰鬥中" : "✓ 開戰!";
    const maxedReroll = state.rerollCountThisWave >= getMaxRerollsThisWave();
    btnReroll.disabled = battle.inBattle || maxedReroll;
    const rerollTag = document.getElementById("reroll-cost-tag");
    if (rerollTag) rerollTag.textContent = maxedReroll ? "已上限" : `${getRerollCost()}💰`;
    if (btnBuyBag) {
      btnBuyBag.disabled = battle.inBattle;
      btnBuyBag.classList.add("hidden");
    }
    if (btnSell) btnSell.disabled = battle.inBattle || board.selectedUid == null;
    const ctxBar = document.getElementById("board-context-actions");
    if (ctxBar && (battle.inBattle || board.selectedUid == null)) ctxBar.classList.add("hidden");
    const btnSd = document.getElementById("btn-stardust-gacha");
    if (btnSd) {
      const sd = state.stardust || 0;
      btnSd.textContent = `⭐ ${sd} 扭蛋`;
      btnSd.classList.toggle("hidden", sd <= 0);
      btnSd.disabled = battle.inBattle || sd <= 0;
    }
    syncSandboxToggleUI();

    document.getElementById("start-crystal-count").textContent = state.save.crystals;
    document.getElementById("tree-crystal-count").textContent = state.save.crystals;
    const deckCrys = document.getElementById("deck-crystal-count");
    if (deckCrys) deckCrys.textContent = state.save.crystals;
    syncCampActionDots();
  }

  // === Start Altar Renderers (v11.0 Minimalist Launchpad & Single-Purpose Tabs) ===
  function updateCampSelectionSub() {
    const el = document.getElementById("camp-selection-sub");
    if (!el) return;
    const diff = getActiveDifficulty();
    const mode = getActiveMode();
    const mult = Math.round((diff.crystalMult || 1) * (mode.crystalMult || 1) * 100) / 100;
    el.textContent = `${diff.icon} ${diff.name} · ${mode.icon} ${mode.name}（${mode.maxWaves} 波）· 結晶 ×${mult}`;
  }

  function renderModeChoices() {
    const wrap = document.getElementById("mode-choices");
    if (!wrap) return;
    wrap.innerHTML = "";
    GAME_DATA.MODES.forEach(mode => {
      const unlocked = Boolean(state.save.unlockAllOverride) || mode.isUnlocked(state.save.progress);
      if (!unlocked && state.selectedModeId === mode.id) state.selectedModeId = "standard";
      const pill = document.createElement("button");
      pill.type = "button";
      pill.className = `camp-seg-pill mode-card${mode.id === state.selectedModeId ? " selected" : ""}${!unlocked ? " locked" : ""}`;
      const shortName = mode.name.replace(/\s*\(.*?\)/g, "");
      pill.innerHTML = `<span>${unlocked ? mode.icon : "🔒"}</span><strong>${shortName}</strong>`;
      pill.addEventListener("click", () => {
        if (!unlocked) { SFX.playShiver(); return; }
        state.selectedModeId = mode.id;
        SFX.playRotate();
        renderModeChoices();
      });
      bindHoverDemo(pill, {
        ...mode,
        demoKind: `mode_${mode.id}`,
        name: `${mode.icon} ${mode.name}`,
        customChips: [`共 ${mode.maxWaves} 波`, `結晶 ×${mode.crystalMult}`, unlocked ? "✓ 已解鎖" : "🔒 未解鎖"],
        desc: unlocked ? mode.desc : `解鎖條件：${mode.unlockText}（${mode.desc}）`
      });
      wrap.appendChild(pill);
    });
    updateCampSelectionSub();
  }

  function renderHeroChoices() {
    const wrap = document.getElementById("hero-choices");
    if (!wrap) return;
    if (!isHeroUnlocked(GAME_DATA.HEROES.find(h => h.id === state.selectedHeroId))) {
      state.selectedHeroId = (GAME_DATA.HEROES.find(h => isHeroUnlocked(h)) || GAME_DATA.HEROES[0]).id;
    }
    wrap.innerHTML = "";
    GAME_DATA.HEROES.forEach(hero => {
      const unlocked = isHeroUnlocked(hero);
      const pill = document.createElement("button");
      pill.type = "button";
      pill.className = `hero-avatar-pill hero-card${hero.id === state.selectedHeroId ? " selected" : ""}${!unlocked ? " locked" : ""}`;
      pill.innerHTML = `
        <span class="hero-card-icon" style="background:${hero.color}">${unlocked ? hero.icon : "🔒"}</span>
        <strong>${hero.name.replace(/.*「|」/g, "") || hero.name}</strong>
      `;
      pill.addEventListener("click", () => {
        if (!unlocked) { SFX.playShiver(); return; }
        state.selectedHeroId = hero.id;
        SFX.playRotate();
        renderHeroChoices();
      });
      bindHoverDemo(pill, unlocked
        ? hero
        : {
            ...hero,
            name: `🔒 ${hero.name}（未解鎖）`,
            customChips: [hero.unlockHint || `第 ${hero.unlockStage || 0} 章解鎖`],
            desc: `${hero.unlockHint || ""}｜棋盤：${hero.boardRule} 戰場：${hero.battleRule}`
          });
      wrap.appendChild(pill);
    });

    // Render Focused Selected-Hero Spotlight Card (clean, 1 hero at a time!)
    const curHero = getActiveHero();
    const spot = document.getElementById("hero-spotlight-card");
    if (spot && curHero) {
      const starterDef = curHero.starterItem ? GAME_DATA.ITEMS[curHero.starterItem] : null;
      spot.innerHTML = `
        <div class="hs-head">
          <div class="hs-avatar" style="background:${curHero.color}">${curHero.icon}</div>
          <div class="hs-title">
            <h3>${curHero.name}</h3>
            <small>${curHero.title}</small>
          </div>
          ${starterDef ? `<div class="hs-starter" title="開局附贈">${renderMiniPolyominoSVG(starterDef)}<small>開局附贈</small></div>` : ""}
        </div>
        <div class="hs-rules">
          <div class="hs-rule-chip"><span>🧩 棋盤</span><p>${curHero.boardRule}</p></div>
          <div class="hs-rule-chip"><span>⚔️ 戰場</span><p>${curHero.battleRule}</p></div>
        </div>
      `;
    }

    // Sync Camp Launchpad Hero Spotlight + Mini Equipped Gear Dots
    const hIcon = document.getElementById("camp-hero-preview-icon");
    const hName = document.getElementById("camp-hero-preview-name");
    const hSub = document.getElementById("camp-hero-preview-sub");
    const cProg = document.getElementById("camp-progress-sub");
    const gearDots = document.getElementById("camp-home-gear-dots");
    if (hIcon) hIcon.textContent = curHero.icon;
    if (hName) hName.textContent = curHero.name;
    if (hSub) hSub.textContent = `${curHero.title} · 點擊更換勇者與裝備`;
    if (gearDots) {
      const slots = [
        { k: "weapon", fallback: "🗡️" },
        { k: "armor", fallback: "🛡️" },
        { k: "trinket", fallback: "💍" }
      ];
      gearDots.innerHTML = slots.map(s => {
        const id = state.save.equipped[s.k];
        const eq = id && state.save.ownedEquipment[id] ? GAME_DATA.HERO_EQUIPMENT[id] : null;
        return `<span class="mini-gear-dot${eq ? " filled" : ""}">${eq ? eq.icon : s.fallback}</span>`;
      }).join("");
    }
    if (cProg) {
      const best = state.save.progress.bestWave || 0;
      const vic = state.save.progress.victories || 0;
      cProg.textContent = best > 0 ? `最高第 ${best} 波 · 通關 ${vic} 次` : "冒險營地 · 首次出擊";
    }
  }

  function renderHeroEquipmentRow() {
    const wrap = document.getElementById("hero-equip-row");
    if (!wrap) return;
    const slots = [
      { key: "weapon", label: "武器槽", emptyIcon: "🗡️" },
      { key: "armor", label: "護甲槽", emptyIcon: "🛡️" },
      { key: "trinket", label: "飾品槽", emptyIcon: "💍" }
    ];
    wrap.innerHTML = "";
    slots.forEach(s => {
      const ownedForSlot = Object.values(GAME_DATA.HERO_EQUIPMENT).filter(eq => eq.slot === s.key && (state.save.ownedEquipment[eq.id] || 0) > 0);
      const curId = state.save.equipped[s.key];
      const curEq = curId && state.save.ownedEquipment[curId] ? GAME_DATA.HERO_EQUIPMENT[curId] : null;
      const curLv = curEq ? state.save.ownedEquipment[curEq.id] : 0;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `equip-slot-btn${curEq ? ` rarity-${curEq.rarity}` : " empty"}`;
      btn.innerHTML = `
        <span class="eq-icon">${curEq ? curEq.icon : s.emptyIcon}</span>
        <div class="eq-text">
          <small>${s.label} (${ownedForSlot.length} 件可用)</small>
          <strong>${curEq ? `${curEq.name} Lv.${curLv}` : "尚未獲得（完成 1 場掉落）"}</strong>
        </div>
      `;
      btn.addEventListener("click", () => {
        if (ownedForSlot.length === 0) { SFX.playShiver(); return; }
        const curIdx = ownedForSlot.findIndex(e => e.id === curId);
        const nextEq = ownedForSlot[(curIdx + 1) % ownedForSlot.length];
        state.save.equipped[s.key] = nextEq.id;
        writeSave(state.save);
        SFX.playRotate();
        renderHeroEquipmentRow();
        renderHeroChoices();
        syncCampActionDots();
      });
      bindHoverDemo(btn, () => curEq
        ? {
            ...curEq,
            demoKind: "hud_equip",
            name: `${curEq.icon} ${curEq.name} (Lv.${curLv})`,
            customChips: [s.label, `${curEq.rarity.toUpperCase()}`, ownedForSlot.length > 1 ? "點擊切換同部位裝備" : "永久加成"],
            desc: curEq.desc
          }
        : {
            id: `empty_slot_${s.key}`,
            demoKind: "hud_equip",
            name: `${s.emptyIcon} ${s.label}（空）`,
            customChips: ["尚未穿戴裝備"],
            desc: "完成一場冒險或點擊上方「⚒️ 鍛造裝備」即可獲得永久穿戴的主角裝備！"
          });
      wrap.appendChild(btn);
    });
  }

  function renderCoreChoices() {
    const wrap = document.getElementById("core-choices");
    wrap.innerHTML = "";
    GAME_DATA.CORES.forEach(core => {
      const card = document.createElement("div");
      card.className = `core-card${core.id === state.selectedCoreId ? " selected" : ""}`;
      const starter1 = core.starterItem ? GAME_DATA.ITEMS[core.starterItem] : null;
      card.innerHTML = `
        <div class="core-top-row">
          <div class="core-medallion" style="background:${core.color}">${core.icon}</div>
          <span class="core-playstyle-tag">${core.tag || "構築核心"}</span>
        </div>
        <h4>${core.name}</h4>
        <div class="core-odds-chip">${core.oddsLabel || "均衡掉落"}</div>
        <div class="core-starter-strip">
          ${starter1 ? renderMiniPolyominoSVG(starter1) : ""}
          <span>${starter1 ? starter1.name : ""}</span>
        </div>
      `;
      card.addEventListener("click", () => { state.selectedCoreId = core.id; SFX.playRotate(); renderCoreChoices(); });
      bindHoverDemo(card, core);
      wrap.appendChild(card);
    });
  }

  function syncCampActionDots() {
    const btns = document.querySelectorAll("[data-camp-tab]");
    if (!btns || btns.length === 0) return;
    const stage = getUnlockedStage();
    const crys = state.save.crystals || 0;
    const canForge = stage >= 2 && crys >= FORGE_COST;
    const hasEmptyEquippableSlot = stage >= 2 && ["weapon", "armor", "trinket"].some(slot => {
      if (state.save.equipped[slot]) return false;
      return Object.values(GAME_DATA.HERO_EQUIPMENT || {}).some(eq => eq.slot === slot && (state.save.ownedEquipment[eq.id] || 0) > 0);
    });
    const canTalent = stage >= 1 && (GAME_DATA.META_UPGRADES || []).some(node => {
      const lv = state.save.upgrades[node.id] || 0;
      return lv < node.maxLevel && isNodeUnlocked(node) && crys >= (node.baseCost + lv * node.stepCost);
    });
    const canSummon = (stage >= 2 && canForge) || (stage >= 3 && (
      crys >= PACK_COST ||
      Object.values(GAME_DATA.ITEMS || {}).some(def => {
        if (def.category === "tool" || def.unbuyable || !isCardUnlocked(def)) return false;
        const lv = getCardLevel(def.id);
        return lv < 5 && crys >= getCardUpgradeCost(lv);
      })
    ));
    const dotMap = { heroes: hasEmptyEquippableSlot, talents: canTalent, deck: canSummon };
    btns.forEach(btn => {
      const tab = btn.dataset.campTab;
      const show = Boolean(dotMap[tab]);
      let dot = btn.querySelector(".camp-nav-dot");
      if (show && !dot) {
        dot = document.createElement("span");
        dot.className = "camp-nav-dot";
        dot.setAttribute("aria-hidden", "true");
        btn.appendChild(dot);
      } else if (!show && dot) {
        dot.remove();
      }
    });
  }

  function syncCampStageLocks() {
    const stage = getUnlockedStage();
    const tabReq = { home: 0, codex: 0, talents: 1, heroes: 2, deck: 2 };
    campNavBtns.forEach(btn => {
      const req = tabReq[btn.dataset.campTab] || 0;
      const locked = stage < req;
      btn.classList.toggle("locked", locked);
      btn.removeAttribute("title");
    });
    syncCampActionDots();
    const cProg = document.getElementById("camp-progress-sub");
    if (cProg) {
      const stInfo = (GAME_DATA.PROGRESSIVE_STAGES || [])[stage];
      const best = state.save.progress.bestWave || 0;
      cProg.textContent = state.save.unlockAllOverride
        ? `🔓 全機制沙盒 · 最高第 ${best} 波`
        : `${stInfo ? stInfo.title : "冒險營地"} · 最高第 ${best} 波`;
    }
  }

  function syncSandboxToggleUI() {
    const isAll = Boolean(state.save.unlockAllOverride);
    const btnSandbox = document.getElementById("btn-toggle-sandbox");
    if (btnSandbox) {
      btnSandbox.textContent = isAll ? "🔓 全機制沙盒" : `🌱 第 ${getUnlockedStage()} 章漸進`;
    }
    const chkDbg = document.getElementById("dbg-unlock-all-stages");
    if (chkDbg) chkDbg.checked = isAll;
  }

  function openAltarModal(initialTab = "home") {
    const stage = getUnlockedStage();
    const onboardHint = document.getElementById("altar-onboarding-hint");
    const btnForge = document.getElementById("btn-forge-equip");
    if (btnForge) btnForge.disabled = state.save.crystals < FORGE_COST;
    if (onboardHint) {
      const stInfo = (GAME_DATA.PROGRESSIVE_STAGES || [])[stage];
      onboardHint.classList.toggle("hidden", stage >= 4);
      if (stInfo && stage < 4) {
        onboardHint.textContent = `${stInfo.icon} 目前進度：${stInfo.title} — ${stInfo.shortHint}`;
      }
    }
    if (chestStage && chestStage.isOpen()) chestStage.close();
    hideTooltip();
    document.body.classList.add("in-camp");
    battle.inBattle = false;
    battle.paused = false;
    renderDifficultyChoices();
    renderModeChoices();
    renderHeroChoices();
    renderHeroEquipmentRow();
    renderCoreChoices();
    syncCampStageLocks();
    syncSandboxToggleUI();
    modalStart.classList.remove("hidden");
    const modalCoreDraft = document.getElementById("modal-core-draft");
    if (modalCoreDraft) modalCoreDraft.classList.add("hidden");
    switchCampTab(initialTab, true);
  }

  function renderDifficultyChoices() {
    const wrap = document.getElementById("difficulty-choices");
    if (!wrap || !GAME_DATA.DIFFICULTIES) return;
    const stage = getUnlockedStage();
    const diffReq = { normal: 0, hard: 3, nightmare: 4 };
    if (stage < (diffReq[state.selectedDifficultyId] || 0)) {
      state.selectedDifficultyId = "normal";
    }
    wrap.innerHTML = "";
    GAME_DATA.DIFFICULTIES.forEach(d => {
      const req = diffReq[d.id] || 0;
      const unlocked = stage >= req;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `camp-seg-pill diff-pill${d.id === state.selectedDifficultyId ? " selected" : ""}${!unlocked ? " locked" : ""}`;
      btn.innerHTML = `<span>${unlocked ? d.icon : "🔒"}</span><strong>${d.name}</strong>`;
      btn.addEventListener("click", () => {
        if (!unlocked) { SFX.playShiver(); return; }
        state.selectedDifficultyId = d.id;
        SFX.playRotate();
        renderDifficultyChoices();
      });
      bindHoverDemo(btn, {
        ...d,
        demoKind: `diff_${d.id}`,
        name: `${d.icon} 難度：${d.name}`,
        customChips: [`敵血 ×${d.hpMult}`, `敵攻 ×${d.dmgMult}`, `結晶 ×${d.crystalMult}`, unlocked ? "✓ 已解鎖" : `🔒 第 ${req} 章解鎖`],
        desc: unlocked ? d.desc : `推進至第 ${req} 章（通關第 ${req * 2} 波）或於設定開啟「全機制沙盒」解鎖。${d.desc}`
      });
      wrap.appendChild(btn);
    });
    updateCampSelectionSub();
  }

  function getOnboardingCue() {
    if (state.waveIndex > 0 || (typeof battle !== "undefined" && battle.inBattle)) return null;
    if (typeof bot !== "undefined" && bot.enabled) return null;
    if (state.save.tutorialDone) return null;
    if (!state.save.onboardingReshapeDone) return "reshape";
    if (!state.save.onboardingSwallowDone) return "swallow";
    return null;
  }

  function renderTutorialBubble() {
    const wrap = document.getElementById("tutorial-bubble");
    if (!wrap) return;
    wrap.classList.add("hidden");
  }

  function advanceTutorial(action) {
    if (state.save.tutorialDone) return;
    let changed = false;
    if (action === "rotate" && !state.save.onboardingReshapeDone) {
      state.save.onboardingReshapeDone = true;
      state.tutorialStep = Math.max(state.tutorialStep, 1);
      changed = true;
    } else if (action === "swallow" && !state.save.onboardingSwallowDone) {
      state.save.onboardingSwallowDone = true;
      state.tutorialStep = Math.max(state.tutorialStep, 2);
      changed = true;
    } else if (action === "wave_start") {
      state.save.tutorialDone = true;
      state.save.onboardingReshapeDone = true;
      state.save.onboardingSwallowDone = true;
      state.tutorialStep = 3;
      changed = true;
    }
    if (state.save.onboardingReshapeDone && state.save.onboardingSwallowDone && !state.save.tutorialDone) {
      state.save.tutorialDone = true;
      state.tutorialStep = 3;
      changed = true;
    }
    if (changed) {
      writeSave(state.save);
      renderShop(false);
    }
  }

  const btnSkipTut = document.getElementById("btn-skip-tutorial");
  if (btnSkipTut) {
    btnSkipTut.addEventListener("click", () => {
      state.tutorialStep = 3; state.save.tutorialDone = true; writeSave(state.save); renderTutorialBubble();
    });
  }

  // === Unified Summon Altar & Card Upgrade Shelf (v11.0 🎁 召喚) ===
  let activeDeckFilter = "all";
  document.querySelectorAll("#deck-filter-pills .deck-filter-pill").forEach(pill => {
    pill.addEventListener("click", () => {
      activeDeckFilter = pill.dataset.df || "all";
      document.querySelectorAll("#deck-filter-pills .deck-filter-pill").forEach(p => p.classList.toggle("active", p === pill));
      SFX.playRotate();
      renderDeckModal();
    });
  });

  function renderDeckModal(pullMessage = null) {
    document.getElementById("deck-crystal-count").textContent = state.save.crystals;
    const resBox = document.getElementById("deck-pack-result");
    if (pullMessage && resBox) {
      resBox.textContent = pullMessage;
      resBox.classList.remove("hidden");
    } else if (resBox) {
      resBox.classList.add("hidden");
    }

    const packBtn = document.getElementById("btn-open-pack");
    const deckUnlocked = isDeckUnlocked();
    if (packBtn) {
      packBtn.disabled = !deckUnlocked || state.save.crystals < PACK_COST;
      packBtn.textContent = deckUnlocked ? `開啟卡包 (${PACK_COST}💎)` : "🔒 第 3 波解鎖";
    }
    const forgeBtn = document.getElementById("btn-forge-equip");
    if (forgeBtn) {
      const forgeUnlocked = getUnlockedStage() >= 2;
      forgeBtn.disabled = !forgeUnlocked || state.save.crystals < FORGE_COST;
      forgeBtn.textContent = forgeUnlocked ? `鍛造裝備 (${FORGE_COST}💎)` : "🔒 第 2 章解鎖";
    }

    const packSub = document.getElementById("summon-pack-sub");
    if (packSub) {
      const lockables = Object.values(GAME_DATA.ITEMS).filter(it => it.lockable && !it.unbuyable);
      const ownedLock = lockables.filter(it => state.save.unlockedCards.includes(it.id)).length;
      const rainbowReady = (state.save.progress.nightmareVictories || 0) >= 1 || (state.save.discoveredRecipes || []).length >= 12;
      packSub.textContent = rainbowReady
        ? `已解鎖 ${ownedLock}/${lockables.length} · 🌈 0.5% 神話開啟`
        : `解鎖新卡 (${ownedLock}/${lockables.length}) 或自動升星`;
    }
    const forgeSub = document.getElementById("summon-forge-sub");
    if (forgeSub) {
      const totalEq = Object.keys(GAME_DATA.HERO_EQUIPMENT || {}).length;
      const ownedEq = Object.values(state.save.ownedEquipment || {}).filter(lv => lv > 0).length;
      forgeSub.textContent = `已收集 ${ownedEq} / ${totalEq} 件永久裝備`;
    }

    const grid = document.getElementById("deck-grid");
    grid.innerHTML = "";
    const cards = Object.values(GAME_DATA.ITEMS).filter(it => {
      if (it.category === "tool") return false;
      if (activeDeckFilter === "slime") return Boolean(it.isSlime);
      if (activeDeckFilter === "gem") return Boolean(it.isMorphGem);
      if (activeDeckFilter === "item") return it.category === "item";
      return true;
    });
    cards.forEach(def => {
      const unlocked = isCardUnlocked(def);
      const lv = getCardLevel(def.id);
      const isMax = lv >= 5;
      const upgCost = getCardUpgradeCost(lv);
      const cf = def.colorFamily && GAME_DATA.COLOR_FAMILIES?.[def.colorFamily];
      const ms = GAME_DATA.CARD_MILESTONES?.[def.id];
      let msTag = "";
      if (ms && unlocked) {
        if (lv >= 5) msTag = `<span class="deck-ms-tag maxed">👑 奧義已開</span>`;
        else if (lv === 4) msTag = `<span class="deck-ms-tag next">👑 升5解奧義</span>`;
        else if (lv >= 3) msTag = `<span class="deck-ms-tag active">✨ 覺醒已開</span>`;
        else if (lv === 2) msTag = `<span class="deck-ms-tag next">✨ 升3解覺醒</span>`;
      }
      const el = document.createElement("div");
      el.className = `deck-card${unlocked ? "" : " locked"} rarity-${def.rarity || "common"}`;
      el.innerHTML = `
        <div class="deck-card-top">
          ${cf ? `<span class="deck-color-dot">${cf.icon}</span>` : ""}
          <span class="deck-lv-pill">${unlocked ? `Lv.${lv}` : "🔒"}</span>
        </div>
        <div class="codex-svg-box small">${renderMiniPolyominoSVG(def)}</div>
        <strong class="deck-card-name">${def.name.replace(/\s*\(.*?\)/g, "")}</strong>
        ${msTag}
        ${unlocked
          ? `<button type="button" class="btn btn-warm btn-mini deck-upg-btn" ${isMax || state.save.crystals < upgCost ? "disabled" : ""}>${isMax ? "✨滿級" : `⬆️ ${upgCost}💎`}</button>`
          : `<span class="deck-lock-tag">${def.isRainbow ? "🌈奇蹟限定" : "卡包解鎖"}</span>`}
      `;
      const btn = el.querySelector("button");
      if (btn && unlocked && !isMax) {
        btn.addEventListener("click", () => {
          if (state.save.crystals < upgCost) return;
          state.save.crystals -= upgCost;
          state.save.cardLevels[def.id] = lv + 1;
          writeSave(state.save);
          SFX.playSynthesize();
          board.evaluateBoard();
          refreshUI();
          renderDeckModal(`✨ 「${def.name}」已永久強化至 Lv.${lv + 1}！`);
        });
      }
      bindHoverDemo(el, def);
      grid.appendChild(el);
    });
  }

  function openDeckModal() {
    battle.paused = true;
    renderDeckModal();
    modalDeck.classList.remove("hidden");
  }

  document.getElementById("btn-open-pack").addEventListener("click", () => {
    if (state.save.crystals < PACK_COST) { SFX.playShiver(); return; }
    state.save.crystals -= PACK_COST;

    // v10.0 Strengthened Secret Rainbow Pull: ONLY eligible after Nightmare Victory OR >= 12 discovered recipes, at 0.5% chance!
    const rainbowDef = GAME_DATA.ITEMS.slime_rainbow_1;
    const canRollRainbow = Boolean(
      rainbowDef &&
      ((state.save.progress.nightmareVictories || 0) >= 1 || (state.save.discoveredRecipes || []).length >= 12)
    );
    let picked = null;
    let msg = "";
    let badgeText = "";

    if (canRollRainbow && Math.random() < 0.005) {
      picked = rainbowDef;
      if (!state.save.unlockedCards.includes(picked.id)) {
        state.save.unlockedCards.push(picked.id);
        msg = `🌈 神話奇蹟解鎖：【${picked.name}】已收錄圖鑑與卡池！`;
        badgeText = "0.5% 神話奇蹟";
      } else {
        const nextLv = Math.min(5, getCardLevel(picked.id) + 1);
        state.save.cardLevels[picked.id] = nextLv;
        msg = `🌈 神話強化：【${picked.name}】提升至 Lv.${nextLv}！`;
        badgeText = `Lv.${nextLv}`;
      }
    } else {
      const lockedPool = Object.values(GAME_DATA.ITEMS).filter(it => it.lockable && !it.unbuyable && !state.save.unlockedCards.includes(it.id));
      if (lockedPool.length > 0) {
        picked = lockedPool[Math.floor(Math.random() * lockedPool.length)];
        state.save.unlockedCards.push(picked.id);
        msg = `🎉 解鎖新卡片進商店卡池：【${picked.name}】！`;
        badgeText = "NEW 解鎖";
      } else {
        const upgradePool = Object.values(GAME_DATA.ITEMS).filter(it => !it.unbuyable && it.category !== "tool" && getCardLevel(it.id) < 5);
        if (upgradePool.length > 0) {
          picked = upgradePool[Math.floor(Math.random() * upgradePool.length)];
          const nextLv = getCardLevel(picked.id) + 1;
          state.save.cardLevels[picked.id] = nextLv;
          msg = `✨ 卡包重複強化：【${picked.name}】提升至 Lv.${nextLv}！`;
          badgeText = `Lv.${nextLv}`;
        } else {
          state.save.crystals += PACK_COST;
          msg = `所有卡片皆已解鎖並滿級，已退回 ${PACK_COST} 結晶！`;
        }
      }
    }

    writeSave(state.save);
    board.evaluateBoard();
    refreshUI();
    renderDeckModal(msg);

    if (picked && gachaAnim && !(typeof bot !== "undefined" && bot.enabled)) {
      gachaAnim.playReveal({
        kind: picked.isRainbow ? "rainbow" : "pack",
        rarity: picked.rarity || "rare",
        title: picked.name,
        badgeText,
        subtitle: msg,
        previewHtml: renderMiniPolyominoSVG(picked)
      });
    } else {
      SFX.playSynthesize();
    }
  });

  document.getElementById("btn-close-deck").addEventListener("click", () => {
    modalDeck.classList.add("hidden");
    battle.paused = false;
  });

  // === Constellation Talent Tree ===
  let selectedTalentId = "root_pact";
  const branchNames = { root: "起源核心", econ: "經濟與行囊分支", vital: "勇者與防衛分支", arcane: "星象與共鳴分支" };

  function renderUpgradeTree() {
    const svgLines = document.getElementById("talent-tree-lines");
    const nodesWrap = document.getElementById("talent-tree-nodes");
    svgLines.innerHTML = ""; nodesWrap.innerHTML = "";
    document.getElementById("tree-crystal-count").textContent = state.save.crystals;
    const nodeMap = new Map(GAME_DATA.META_UPGRADES.map(n => [n.id, n]));

    GAME_DATA.META_UPGRADES.forEach(node => {
      (node.requires || []).forEach(reqId => {
        const parent = nodeMap.get(reqId); if (!parent) return;
        const parentLv = state.save.upgrades[parent.id] || 0, nodeLv = state.save.upgrades[node.id] || 0;
        const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
        line.setAttribute("x1", parent.x); line.setAttribute("y1", parent.y);
        line.setAttribute("x2", node.x); line.setAttribute("y2", node.y);
        if (nodeLv > 0) { line.setAttribute("stroke", "#ffd95a"); line.setAttribute("stroke-width", "1.4"); }
        else if (parentLv > 0) { line.setAttribute("stroke", "rgba(244, 201, 93, 0.72)"); line.setAttribute("stroke-width", "1.1"); line.setAttribute("stroke-dasharray", "2.5 2"); }
        else { line.setAttribute("stroke", "rgba(150, 140, 175, 0.3)"); line.setAttribute("stroke-width", "0.9"); line.setAttribute("stroke-dasharray", "2 2"); }
        svgLines.appendChild(line);
      });
    });

    GAME_DATA.META_UPGRADES.forEach(node => {
      const lv = state.save.upgrades[node.id] || 0, reqMet = isNodeUnlocked(node), isMax = lv >= node.maxLevel;
      const el = document.createElement("button");
      el.type = "button";
      el.className = `tree-node ${isMax ? "maxed" : lv > 0 ? "unlocked" : reqMet ? "available" : "locked"}${node.id === selectedTalentId ? " selected" : ""}`;
      el.style.left = `${node.x}%`; el.style.top = `${node.y}%`;
      el.innerHTML = `<span class="tree-node-icon">${node.icon}</span><span class="tree-node-lvl">${lv}/${node.maxLevel}</span><span class="tree-node-name">${node.name}</span>`;
      el.addEventListener("click", () => { selectedTalentId = node.id; SFX.playRotate(); renderUpgradeTree(); });
      const nodeCost = node.baseCost + lv * node.stepCost;
      bindHoverDemo(el, {
        ...node,
        demoKind: "hud_talent",
        name: `${node.icon} ${node.name}`,
        customChips: [
          branchNames[node.branch] || "天賦",
          `Lv.${lv} / ${node.maxLevel}`,
          isMax ? "✨ 已滿級" : !reqMet ? "🔒 需先點亮前置" : `升級需 ${nodeCost}💎`
        ],
        desc: node.desc
      });
      nodesWrap.appendChild(el);
    });

    const sel = nodeMap.get(selectedTalentId) || GAME_DATA.META_UPGRADES[0];
    const lv = state.save.upgrades[sel.id] || 0, isMax = lv >= sel.maxLevel, reqMet = isNodeUnlocked(sel);
    const cost = sel.baseCost + lv * sel.stepCost;

    document.getElementById("ti-icon").textContent = sel.icon;
    document.getElementById("ti-branch").textContent = branchNames[sel.branch] || "天賦節點";
    document.getElementById("ti-name").textContent = sel.name;
    document.getElementById("ti-level").textContent = `目前等級：Lv. ${lv} / ${sel.maxLevel}`;
    document.getElementById("ti-desc").textContent = sel.desc;
    document.getElementById("ti-req").textContent = !reqMet ? `🔒 需先點亮前置：${sel.requires.map(id => nodeMap.get(id)?.name || id).join("、")}` : isMax ? "✨ 已達最高等級" : "";

    const upgBtn = document.getElementById("btn-upgrade-node");
    upgBtn.disabled = isMax || !reqMet || state.save.crystals < cost;
    upgBtn.textContent = isMax ? "已滿級 ✨" : !reqMet ? "尚未解鎖前置" : `注入結晶升級 (${cost} 💎)`;
    upgBtn.onclick = () => {
      if (isMax || !reqMet || state.save.crystals < cost) return;
      state.save.crystals -= cost; state.save.upgrades[sel.id] = lv + 1;
      writeSave(state.save); SFX.playSynthesize(); renderUpgradeTree(); refreshUI();
    };
  }

  // === Controls ===
  function launchWave(waveDef, eventMod = null) {
    advanceTutorial("wave_start");
    const meta = getMetaBonuses();
    battle.startWave(waveDef, 100 + meta.heroHp, meta.startShield, meta.agilityMult, eventMod);
    showWaveBanner(waveDef.title, waveDef.type === "boss" ? "boss" : waveDef.type === "trial" ? "trial" : "normal");
    refreshUI();
  }

  btnStartWave.addEventListener("click", () => {
    if (battle.inBattle) return;
    if (chestStage && chestStage.isOpen()) {
      SFX.playShiver();
      showWaveBanner("🎁 請先在草地上領取補給箱戰利品（或點擊右上角改領金幣）再出戰！", "trial");
      return;
    }
    const waveDef = GAME_DATA.WAVES[state.waveIndex];
    if (waveDef.trialEvent && getUnlockedStage() >= 2) {
      openTrialEventModal(waveDef, (chosenMod) => launchWave(waveDef, chosenMod));
    } else {
      launchWave(waveDef, null);
    }
  });
  const btnMobileStartWave = document.getElementById("btn-mobile-start-wave");
  if (btnMobileStartWave) btnMobileStartWave.addEventListener("click", () => btnStartWave.click());

  if (btnSynthesize) {
    btnSynthesize.addEventListener("click", () => {
      if (battle.inBattle) return;
      const avail = board.availableRecipes || [];
      if (avail.length === 0) { SFX.playShiver(); return; }
      const isRoyal = avail[0].recipe?.method === "royal_fuse";
      if (!isRoyal && state.gold < 4) { SFX.playShiver(); return; }
      if (!isRoyal) state.gold -= 4;
      board.synthesizePair(avail[0]);
      refreshUI();
    });
  }

  btnRotate.addEventListener("click", () => board.rotateActive());
  if (btnSpit) btnSpit.addEventListener("click", () => { if (!battle.inBattle) board.spitSelectedItem(); });
  btnSell.addEventListener("click", () => {
    if (battle.inBattle) return;
    const sel = board.items.find(it => it.uid === board.selectedUid);
    if (!sel) return;
    const refund = Math.max(1, Math.floor((sel.def.price || 4) * 0.40) + (sel.swallowed || []).length);
    const armKey = `desktop:${sel.uid}`;
    if (sellArmTarget !== armKey && !(typeof bot !== "undefined" && bot.enabled)) {
      sellArmTarget = armKey;
      btnSell.classList.add("confirm-arm");
      btnSell.textContent = `⚠️ 確認賣 (+${refund}💰)?`;
      if (sellArmTimer) clearTimeout(sellArmTimer);
      sellArmTimer = setTimeout(disarmSellConfirm, 3200);
      SFX.playRotate();
      return;
    }
    disarmSellConfirm();
    const g = board.sellSelected();
    if (g > 0) { state.gold += g; refreshUI(); }
  });

  btnReroll.addEventListener("click", () => {
    if (battle.inBattle) return;
    if (state.shopMode === "bags") state.shopMode = "items";
    const maxRerolls = getMaxRerollsThisWave();
    if (state.rerollCountThisWave >= maxRerolls) {
      SFX.playShiver();
      showWaveBanner(`本波最多可重抽 ${maxRerolls} 次，請進入下一波再補給！`, "normal");
      return;
    }
    const cost = getRerollCost();
    if (state.gold < cost) {
      SFX.playShiver();
      showWaveBanner(`金幣不足（本次重抽需 ${cost}💰）！`, "normal");
      return;
    }
    state.gold -= cost;
    state.rerollCountThisWave++;
    SFX.playCoin();
    state.pityCounter++;
    const hitPity = state.pityCounter >= 3;
    if (hitPity) {
      state.pityCounter = 0;
      showWaveBanner("✨ 抽獎 3 次保底觸發！本輪必出稀有道具！", "trial");
    }
    rollShop(false, true, hitPity, 2, false);
    refreshUI();
  });

  if (btnBuyBag) {
    btnBuyBag.addEventListener("click", () => {});
  }
  const btnRallyHint = document.getElementById("battle-rally-hint");
  if (btnRallyHint) {
    btnRallyHint.addEventListener("click", () => {
      if (battle.rallyFlag) {
        battle.rallyFlag = null;
        SFX.playRotate();
      }
    });
  }
  btnSpeed.addEventListener("click", () => {
    battle.speedMult = battle.speedMult === 1 ? 2 : battle.speedMult === 2 ? 4 : 1;
    btnSpeed.textContent = `⚡ ${battle.speedMult}x`;
    SFX.playRotate();
  });
  btnMute.addEventListener("click", () => { btnMute.textContent = SFX.toggleMute() ? "🔇 靜音" : "🔊 音效"; });
  const btnBgm = document.getElementById("btn-bgm");
  if (btnBgm) btnBgm.addEventListener("click", () => { btnBgm.textContent = SFX.toggleBgm() ? "🎵 音樂" : "🎵 關閉"; });

  // v11.0 Progressive 5-Tab Single-Purpose Camp Hub Router
  const campNavBtns = document.querySelectorAll("[data-camp-tab]");
  const campTabReq = { home: 0, codex: 0, talents: 1, heroes: 2, deck: 2 };
  function switchCampTab(target, silent = false) {
    hideTooltip();
    const req = campTabReq[target] || 0;
    if (!silent && getUnlockedStage() < req) {
      SFX.playShiver();
      const info = (GAME_DATA.PROGRESSIVE_STAGES || [])[req];
      const toast = document.getElementById("stage-unlock-toast");
      if (toast && info) {
        toast.innerHTML = `<div class="sut-icon">🔒</div><div class="sut-body"><strong>尚未解鎖（${info.title}）</strong><small>通關第 ${req * 2} 波（或於右上角 ⚙️ 開啟「全機制沙盒」）即可解鎖！</small></div>`;
        toast.classList.remove("hidden");
        toast.onclick = () => toast.classList.add("hidden");
        if (stageToastTimer) clearTimeout(stageToastTimer);
        stageToastTimer = setTimeout(() => toast.classList.add("hidden"), 3200);
      }
      return;
    }
    campNavBtns.forEach(b => b.classList.toggle("active", b.dataset.campTab === target));
    document.querySelectorAll(".camp-page").forEach(p => p.classList.remove("active"));
    if (modalUpgrades) modalUpgrades.classList.add("hidden");
    if (modalDeck) modalDeck.classList.add("hidden");
    if (typeof codex !== "undefined" && codex.isOpen()) codex.close();

    if (target === "home" || target === "heroes") {
      const page = document.getElementById(`camp-page-${target}`);
      if (page) page.classList.add("active");
    } else if (target === "talents") {
      renderUpgradeTree();
      if (modalUpgrades) modalUpgrades.classList.remove("hidden");
    } else if (target === "deck") {
      openDeckModal();
    } else if (target === "codex") {
      if (typeof codex !== "undefined") codex.open("items");
    }
    if (!silent) SFX.playRotate();
  }

  campNavBtns.forEach(btn => {
    btn.addEventListener("click", () => switchCampTab(btn.dataset.campTab));
  });

  const modalCoreDraft = document.getElementById("modal-core-draft");
  const btnGoCoreDraft = document.getElementById("btn-go-core-draft");
  const btnBackToCamp = document.getElementById("btn-back-to-camp");
  if (btnGoCoreDraft && modalCoreDraft) {
    btnGoCoreDraft.addEventListener("click", () => {
      // Stage 0-1: Zero friction! Launch straight into Wave 1 mini board without Core Draft overwhelm!
      if (getUnlockedStage() < 2) {
        startNewRun();
        SFX.playSynthesize();
        return;
      }
      renderCoreChoices();
      modalCoreDraft.classList.remove("hidden");
      SFX.playRotate();
    });
  }

  const btnToggleSandbox = document.getElementById("btn-toggle-sandbox");
  function setSandboxUnlockAll(enable) {
    state.save.unlockAllOverride = Boolean(enable);
    writeSave(state.save);
    syncCampStageLocks();
    syncSandboxToggleUI();
    renderDifficultyChoices();
    renderModeChoices();
    renderHeroChoices();
    board.evaluateBoard();
    refreshUI();
    SFX.playSynthesize();
    showWaveBanner(enable ? "🔓 已切換為「全機制沙盒模式」！" : `🌱 已切回「漸進解鎖模式（目前第 ${getUnlockedStage()} 章）」！`, "trial");
  }
  if (btnToggleSandbox) {
    btnToggleSandbox.addEventListener("click", () => setSandboxUnlockAll(!state.save.unlockAllOverride));
  }
  if (btnBackToCamp && modalCoreDraft) {
    btnBackToCamp.addEventListener("click", () => {
      modalCoreDraft.classList.add("hidden");
      SFX.playRotate();
    });
  }

  const btnCampSettings = document.getElementById("btn-camp-settings");
  if (btnCampSettings && elTopSecondary) {
    btnCampSettings.addEventListener("click", (e) => {
      e.stopPropagation();
      elTopSecondary.classList.toggle("open");
      SFX.playRotate();
    });
  }

  const btnResumeBattle = document.getElementById("btn-resume-battle");
  if (btnResumeBattle && elTopSecondary) {
    btnResumeBattle.addEventListener("click", () => {
      elTopSecondary.classList.remove("open");
      battle.paused = false;
      SFX.playRotate();
    });
  }

  const btnGameOverAgain = document.getElementById("btn-gameover-again");
  if (btnGameOverAgain) {
    btnGameOverAgain.addEventListener("click", () => {
      modalGameOver.classList.add("hidden");
      if (modalCoreDraft) {
        renderCoreChoices();
        modalCoreDraft.classList.remove("hidden");
      } else {
        startNewRun();
      }
      SFX.playRotate();
    });
  }
  const btnCampHeroStage = document.getElementById("camp-hero-stage-btn");
  if (btnCampHeroStage) {
    btnCampHeroStage.addEventListener("click", () => switchCampTab("heroes"));
  }
  const btnGoSummonForge = document.getElementById("btn-go-summon-forge");
  if (btnGoSummonForge) {
    btnGoSummonForge.addEventListener("click", () => switchCampTab("deck"));
  }

  const btnForgeEquip = document.getElementById("btn-forge-equip");
  if (btnForgeEquip) {
    btnForgeEquip.addEventListener("click", () => {
      if (state.save.crystals < FORGE_COST) { SFX.playShiver(); return; }
      state.save.crystals -= FORGE_COST;
      const loot = awardRunEquipment(true, 8);
      writeSave(state.save);
      renderHeroEquipmentRow();
      renderHeroChoices();
      renderDeckModal(loot ? `⚒️ 鍛造成功：${loot.eq.icon} ${loot.eq.name} (Lv.${loot.nextLv})！` : null);
      refreshUI();
      if (loot && gachaAnim && !(typeof bot !== "undefined" && bot.enabled)) {
        gachaAnim.playReveal({
          kind: "forge",
          rarity: loot.eq.rarity || "rare",
          title: `${loot.eq.icon} ${loot.eq.name}`,
          badgeText: loot.prevLv > 0 ? `強化至 Lv.${loot.nextLv}` : "新裝備鑄成",
          subtitle: loot.eq.desc,
          icon: loot.eq.icon
        });
      } else if (loot) {
        SFX.playSynthesize();
        showWaveBanner(`⚒️ 鍛造成功：${loot.eq.icon} ${loot.eq.name} (Lv.${loot.nextLv})！`, "boss");
      }
    });
  }
  if (btnUpgrades) btnUpgrades.addEventListener("click", () => switchCampTab("talents"));
  if (btnDeck) btnDeck.addEventListener("click", () => switchCampTab("deck"));
  document.getElementById("btn-close-upgrades").addEventListener("click", () => {
    modalUpgrades.classList.add("hidden");
    if (document.body.classList.contains("in-camp")) switchCampTab("home", true);
  });
  let resetConfirmArm = false;
  let resetConfirmTimer = null;
  const btnResetSave = document.getElementById("btn-reset-save");
  if (btnResetSave) {
    btnResetSave.addEventListener("click", (e) => {
      if (!resetConfirmArm) {
        e.stopPropagation();
        resetConfirmArm = true;
        btnResetSave.textContent = "⚠️ 再點一次確認重置";
        clearTimeout(resetConfirmTimer);
        resetConfirmTimer = setTimeout(() => {
          resetConfirmArm = false;
          btnResetSave.textContent = "🔄 重置存檔";
        }, 3200);
        SFX.playShiver();
        return;
      }
      resetConfirmArm = false;
      clearTimeout(resetConfirmTimer);
      btnResetSave.textContent = "🔄 重置存檔";
      state.save = structuredClone(defaultSave);
      writeSave(state.save);
      renderUpgradeTree();
      openAltarModal("home");
      refreshUI();
      SFX.playRotate();
    });
  }
  btnRestart.addEventListener("click", () => openAltarModal("home"));
  document.getElementById("btn-begin-run").addEventListener("click", startNewRun);
  document.getElementById("btn-gameover-retry").addEventListener("click", () => { modalGameOver.classList.add("hidden"); openAltarModal("home"); });
  document.getElementById("btn-gameover-tree").addEventListener("click", () => { modalGameOver.classList.add("hidden"); openAltarModal("talents"); });

  // 《史萊姆編年史》
  const codex = new CodexController({
    getDiscoveredRecipes: () => state.save.discoveredRecipes || [],
    getDiscoveredShapes: () => state.save.discoveredShapes || [],
    getUnlockedCards: () => state.save.unlockedCards || [],
    getCardLevel,
    getOwnedEquipment: () => state.save.ownedEquipment || {},
    isSpoilerMode: () => Boolean(state.save.codexSpoilerMode),
    setSpoilerMode: (val) => { state.save.codexSpoilerMode = Boolean(val); writeSave(state.save); },
    renderMiniPolyominoSVG,
    onShowTooltip: (def, inst, cx, cy) => showTooltip(def, inst, cx, cy),
    onHideTooltip: () => hideTooltip(),
    onOpenChange: (isOpen) => {
      if (!isOpen) hideTooltip();
      if (!document.body.classList.contains("in-camp")) battle.paused = isOpen;
    }
  });

  // v8.6 + v8.8 Universal Hover Demo Animations across ALL Action Buttons, HUD Gauges & Camp Controls!
  bindHoverDemo(document.getElementById("battle-rally-hint"), {
    demoKind: "ui_rally",
    name: "🚩 戰場插旗與完美閃避",
    customChips: ["點擊草地插旗", "+25% 衝刺", "✨ 完美閃避 +22%充能"],
    desc: "點擊草地插旗即獲 +25% 戰術衝刺！在怪物紅圈引爆前靠插旗及時撤出，將觸發「✨ 完美閃避」令全隊 2.2 秒充能加速 +22% 反打！"
  });
  bindHoverDemo(document.getElementById("btn-pump"), () => {
    const it = board.items.find(i => i.uid === board.selectedUid);
    const cfg = GAME_DATA.PUMP_CONFIG;
    const pLv = it?.pumpLevel || 0;
    const pct = Math.round((cfg ? cfg.getSuccessChance(pLv) : 0.95) * 100);
    const cost = cfg ? cfg.getCost(pLv) : 2;
    return {
      id: "hud_jelly_pump",
      demoKind: "mech_pressure",
      name: "🎈 果凍打氣（高風險強化）",
      customChips: [`目前 +${pLv} / +8`, `成功率 ${pct}%`, `每級傷害 +18%`],
      desc: `花費 ${cost}💰 為選中史萊姆打氣增傷！失敗有一半機率「啪！」過度充氣爆成扁餅歸零（不銷毀史萊姆）；卡池 Lv.3 享首爆護體、Lv.5 有 25% 機率連跳 +2 級！`
    };
  });
  bindHoverDemo(document.getElementById("btn-stardust-gacha"), () => ({
    id: "hud_stardust",
    demoKind: "hud_pack",
    name: "⭐ 幸運星屑扭蛋（副幣博弈）",
    customChips: [`目前 ⭐ ${state.stardust || 0}`, "不耗金幣", "1⭐輕抽 / 2⭐豪賭"],
    desc: "擊殺精英（+1⭐）、頭目（+2⭐）、完美閃避（+1⭐）或無傷過波（+1⭐）即可累積星屑，隨時點擊免費抽稀有／史詩史萊姆、擴張背包或直出 ★2 階進化體！"
  }));
  bindHoverDemo(document.getElementById("btn-rotate"), {
    demoKind: "ui_rotate",
    name: "↻ 旋轉與塑形 (快捷鍵 R)",
    customChips: ["快捷鍵 R", "靈活卡位"],
    desc: "拖曳或選取多格史萊姆／裝備時點擊旋轉，靈活貼合棋盤空位；把 4 格史萊姆壓成 1×4 長條更可變身為穿透雷射光柱！"
  });
  bindHoverDemo(document.getElementById("btn-spit"), {
    demoKind: "ui_spit",
    name: "🫧 吐出肚內裝備",
    customChips: ["無損重配", "零佔格插槽"],
    desc: "選取肚裡裝有武器、食物或寶石的史萊姆後點擊，即可將裝備重新吐回棋盤空位，自由重新搭配！"
  });
  bindHoverDemo(document.getElementById("btn-synthesize"), {
    demoKind: "ui_synthesize",
    name: "✨ 史萊姆雙色合成進化",
    customChips: ["相鄰配方進化", "同款免費升階"],
    desc: "當相鄰兩隻史萊姆符合隱藏配方（或兩隻同種同階直接拖曳重疊）即可搓合升級為更強大的 2 階／3 階王族形態！"
  });

  // In-Game HUD Gauges & Prep/Battle Buttons
  bindHoverDemo(document.getElementById("hero-diegetic-badge"), () => {
    const hero = getActiveHero();
    const chips = [`❤ ${Math.ceil(battle.hero.hp)} / ${battle.hero.maxHp}`, `⚔ 英雄普攻 ${battle.hero.baseAtk}`];
    if (battle.hero.shield > 0) chips.splice(1, 0, `🛡 護盾 ${Math.ceil(battle.hero.shield)}`);
    return {
      id: "hud_hero_hp",
      demoKind: "hud_hp",
      name: `❤️ 英雄生命與護盾（${hero.name}）`,
      customChips: chips,
      desc: "英雄生命歸零即結束本局！過波自動小幅休整回復，鐵盾或金屬史萊姆可在開戰時疊加護盾吸收傷害。"
    };
  });
  bindHoverDemo(document.querySelector(".sb-star-gauge"), () => {
    const pct = Math.round(battle.hero.awakening || 0);
    const over = (battle.hero.overdriveTimer || 0) > 0;
    return {
      id: "hud_hero_awake",
      demoKind: "hud_awakening",
      name: "⭐ 英雄覺醒過載能量",
      customChips: [over ? "🔥 覺醒過載啟動中!" : `累積 ${pct}% / 100%`, "全隊加速與爆發"],
      desc: "史萊姆施法與擊敗魔物會持續注入覺醒星能；蓄滿 100% 自動進入過載爆發，全隊攻速與充能大幅躍升！"
    };
  });
  bindHoverDemo(document.getElementById("gold-indicator"), () => ({
    id: "hud_gold_pill",
    demoKind: "hud_gold",
    name: `💰 冒險金幣（持有 ${state.gold}）`,
    customChips: [`本次重抽 ${getRerollCost()}💰`, `剩餘重抽 ${Math.max(0, getMaxRerollsThisWave() - state.rerollCountThisWave)} 次`],
    desc: "用於購買行囊新戰利品、重抽補給或進行雙色合成！通關波次與擊殺寶箱怪可獲得豐厚金幣。"
  }));
  bindHoverDemo(document.getElementById("stage-progress-pill"), () => {
    const waveDef = GAME_DATA.WAVES[state.waveIndex] || GAME_DATA.WAVES[0];
    const primaryEnemy = waveDef.enemies?.find(e => GAME_DATA.ENEMIES[e.kind]?.isBoss)
      || waveDef.enemies?.find(e => GAME_DATA.ENEMIES[e.kind]?.elite)
      || waveDef.enemies?.[0];
    const roster = (waveDef.enemies || []).map(e => `${GAME_DATA.ENEMIES[e.kind]?.name || e.kind}×${e.count}`).join("、");
    return {
      id: `hud_wave_${waveDef.wave}`,
      demoKind: primaryEnemy ? `monster_${primaryEnemy.kind}` : `mode_${getActiveMode().id}`,
      name: `${waveDef.title}`,
      customChips: [`通關 +${waveDef.reward}💰`, waveDef.type === "boss" ? "👑 頭目戰" : waveDef.type === "trial" ? "⚖️ 審判波" : "⚔️ 冒險波"],
      desc: `本波登場魔物：${roster}。所有魔物將從右側推進，請於左側排好前排坦克與後排輸出！`
    };
  });
  bindHoverDemo(document.getElementById("slots-counter"), () => {
    const unlocked = board.getUnlockedCount();
    const cap = board.getMaxUnlockedSlots();
    const meta = getMetaBonuses();
    const atCap = unlocked >= cap || unlocked >= 42;
    return {
      id: "hud_slots_chip",
      demoKind: "hud_slots",
      name: atCap ? `🔒 棋盤已達開格上限（${unlocked} / ${cap} 格 MAX）` : `🌱 棋盤格數上限（${unlocked} / ${cap} 格）`,
      customChips: [
        atCap ? "🚫 已自動停止抽取擴張背包" : `本局免費掉落背包 ${state.bagsDroppedThisRun}/${meta.maxBagsPerRun}`,
        `最高上限 42 格`,
        `留白空格 ${board.boardStats?.emptyUnlockedCount || 0} 格`
      ],
      desc: atCap
        ? "已達目前開格上限！商店與星屑扭蛋將不再出現擴張背包（改抽稀有史萊姆或寶石）；行囊中多餘背包可回收換 +3💰，或至營地「🌳 天賦」擴充上限！"
        : "新手初始棋盤開格上限為 12 格（W2/W4/W6 各長 +1 格）；擴張背包無需購買，每回合有機率免費掉入行囊，直接拖至邊界開墾！"
    };
  });
  bindHoverDemo(document.getElementById("slimes-cap-counter"), () => {
    const cur = board.getActiveSlimeCount();
    const max = board.getMaxActiveSlimes();
    return {
      id: "hud_slime_cap_chip",
      demoKind: "ui_synthesize",
      name: `🫧 場上史萊姆上場上限（${cur} / ${max} 隻）`,
      customChips: [cur >= max ? "🔥 已滿員（可在棋盤或行囊合成升階！）" : `還可上場 ${max - cur} 隻`, "天賦最高解鎖 6 隻"],
      desc: "限制同時出戰的主動史萊姆數量（新手上限 2 隻，至天賦樹點亮「👑 史萊姆編隊席位」最高擴充至 6 隻）；滿員時可在棋盤或重力行囊直接拖曳同款合成升階！"
    };
  });
  bindHoverDemo(document.getElementById("pity-badge"), () => ({
    id: "hud_pity_chip",
    demoKind: "hud_pity",
    name: "✨ 稀有保底計數器",
    customChips: [`進度 ${state.pityCounter} / 3`, `當前稀有率 ${Math.round(getRareChance() * 100)}%`],
    desc: "每重抽補給達第 3 次（✨ 亮燈）必定空投稀有史萊姆、質變寶石或手術耗材，絕不空手而歸！"
  }));
  bindHoverDemo(document.getElementById("btn-reroll"), () => {
    const left = Math.max(0, getMaxRerollsThisWave() - state.rerollCountThisWave);
    return {
      id: "hud_reroll_btn",
      demoKind: "hud_reroll",
      name: "🎲 重抽行囊補給",
      customChips: [left > 0 ? `花費 ${getRerollCost()}💰` : "本波重抽已達上限", `本波剩餘 ${left} 次`],
      desc: "替換目前尚未購買的行囊貨品並推進稀有保底進度（每波限重抽 1～2 次，確保經濟稀缺與決策張力）。"
    };
  });
  bindHoverDemo(document.getElementById("btn-buy-bag"), () => {
    const meta = getMetaBonuses();
    const left = Math.max(0, meta.maxBagsPerRun - state.bagsBoughtThisRun);
    return {
      id: "hud_bag_btn",
      demoKind: "bag_container",
      name: state.shopMode === "bags" ? "🧺 返回重力行囊" : "🎒 稀缺擴張背包專櫃",
      customChips: [`本局剩餘配額 ${left}/${meta.maxBagsPerRun}`, state.bagOfferThisWave ? `本波限量：${state.bagOfferThisWave.name} (${state.bagOfferThisWave.price}💰)` : "W3/W5/W7 限量進貨"],
      desc: "擴張背包極度稀缺且高價（10–14💰），僅於第 3 / 5 / 7 波起限量上架 1 個，且不可超過目前棋盤開格上限！"
    };
  });
  bindHoverDemo(document.getElementById("btn-sell"), () => {
    const sel = board.items.find(it => it.uid === board.selectedUid);
    const refund = sel ? Math.max(1, Math.floor((sel.def.price || 4) * 0.5)) : null;
    return {
      id: "hud_sell_btn",
      demoKind: "hud_sell",
      name: sel ? `💰 出售「${sel.evolvedName || sel.def.name}」` : "💰 出售選中棋子",
      customChips: [refund ? `回收 +${refund}💰` : "請先點選棋盤上的史萊姆"],
      desc: "將不再需要的已購買史萊姆或裝備賣回換取金幣（備戰期間亦可直接拖回行囊暫存或回收）。"
    };
  });
  bindHoverDemo(document.getElementById("btn-speed"), () => ({
    id: "hud_speed_btn",
    demoKind: "hud_speed",
    name: `⚡ 戰鬥倍速切換（目前 ${battle.speedMult}x）`,
    customChips: ["支援 1x / 2x / 4x", "隨時可切回 1x 精細走位"],
    desc: "快速切換戰鬥流逝速度（1x / 2x / 4x），隨時拖曳左側單位微調前排與後排站位！"
  }));
  bindHoverDemo(document.getElementById("btn-start-wave"), () => {
    const waveDef = GAME_DATA.WAVES[state.waveIndex] || GAME_DATA.WAVES[0];
    const primaryEnemy = waveDef.enemies?.find(e => GAME_DATA.ENEMIES[e.kind]?.isBoss)
      || waveDef.enemies?.find(e => GAME_DATA.ENEMIES[e.kind]?.elite)
      || waveDef.enemies?.[0];
    return {
      id: `hud_start_w${waveDef.wave}`,
      demoKind: primaryEnemy ? `monster_${primaryEnemy.kind}` : "ui_rally",
      name: battle.inBattle ? "⚔️ 戰鬥進行中" : `⚔️ 出戰：${waveDef.title}`,
      customChips: [`通關獎勵 +${waveDef.reward}💰`, waveDef.milestone ? "🎁 過波開補給玩具!" : "🌱 W2/4/6 棋盤 +1 格"],
      desc: battle.inBattle
        ? "可直接拖曳左側主角與史萊姆調整前排坦克／後排遠程站位！"
        : "確認棋盤擺陣後點擊開戰！過波將領取金幣並於指定波次成長棋盤或限量進貨擴張背包。"
    };
  });
  bindHoverDemo(document.getElementById("core-indicator"), () => getActiveCore());

  // Camp Hub Hero Spotlight, Forge, Booster Pack & 5 Navigation Tabs
  bindHoverDemo(document.querySelector(".camp-hero-stage"), () => getActiveHero());
  bindHoverDemo(document.getElementById("btn-forge-equip"), () => ({
    id: "hud_forge_btn",
    demoKind: "hud_equip",
    name: `⚒️ 鍛造主角永久裝備 (${FORGE_COST}💎)`,
    customChips: [`持有 ${state.save.crystals}💎`, "重複鍛造自動升等"],
    desc: `消耗 ${FORGE_COST} 顆史萊姆結晶鍛造隨機武器／護甲／飾品，為全場所有冒險提供永久數值與開局護盾加成！`
  }));
  bindHoverDemo(document.getElementById("btn-open-pack"), () => ({
    id: "hud_pack_btn",
    demoKind: "hud_pack",
    name: `🎁 開啟史萊姆驚喜卡包 (${PACK_COST}💎)`,
    customChips: [`持有 ${state.save.crystals}💎`, "優先解鎖新卡／自動強化 +10%"],
    desc: `消耗 ${PACK_COST} 顆結晶開啟驚喜卡包，優先解鎖商店未解鎖的稀有史萊姆與質變寶石；抽中已解鎖卡片則永久強化該卡等級（每級威力 +10%）！`
  }));
  const campTabMeta = {
    home: { demoKind: "mode_standard", name: "⚔️ 冒險主頁", desc: "挑選難度與冒險模式，一鍵出發展開史萊姆拼圖防衛戰！" },
    heroes: { demoKind: "hero_green", name: "🧢 勇者與永久裝備", desc: "切換擁有專屬棋盤與戰場規則的出戰英雄，並鍛造／穿戴永久裝備！" },
    talents: { demoKind: "hud_talent", name: "🌳 星象天賦樹", desc: "注入冒險獲得的史萊姆結晶，永久點亮經濟、勇者防衛與星象共鳴三大天賦分支！" },
    deck: { demoKind: "hud_pack", name: "🃏 卡池抽包與強化", desc: "開啟驚喜卡包解鎖新卡片進商店池，或消耗結晶永久強化喜愛的史萊姆與寶石！" },
    codex: { demoKind: "mech_bleed", name: "📖 史萊姆編年史", desc: "隨時查閱全部物品、隱藏進化配方、物理機制百科與各波魔物圖鑑（支援 Hover 動態示範）！" }
  };
  campNavBtns.forEach(btn => {
    const tabKey = btn.dataset.campTab;
    bindHoverDemo(btn, () => {
      const req = campTabReq[tabKey] || 0;
      const locked = getUnlockedStage() < req;
      const meta = campTabMeta[tabKey] || { demoKind: "generic_pulse", name: tabKey, desc: "" };
      return {
        id: `camp_tab_${tabKey}_${locked ? "l" : "u"}`,
        demoKind: meta.demoKind,
        name: locked ? `🔒 ${meta.name}` : meta.name,
        customChips: locked ? [`需第 ${req} 章（通關第 ${req * 2} 波）解鎖`] : ["點擊切換分頁"],
        desc: locked
          ? `通關第 ${req * 2} 波（或於右上角 ⚙️ 開啟「全機制沙盒」）即可立即開放！${meta.desc}`
          : meta.desc
      };
    });
  });

  const btnCodex = document.getElementById("btn-codex");
  if (btnCodex) btnCodex.addEventListener("click", () => codex.toggle());

  // Debug & AI Auto-Test
  const debugDrawer = document.getElementById("debug-drawer");
  const btnDebugToggle = document.getElementById("btn-debug-toggle");
  const btnAiToggle = document.getElementById("btn-ai-toggle");
  const dbgAiStart = document.getElementById("dbg-ai-start");
  const dbgAiLoop = document.getElementById("dbg-ai-loop");
  const dbgAiAutoUpg = document.getElementById("dbg-ai-auto-upg");
  const dbgShowVectors = document.getElementById("dbg-show-vectors");
  const dbgShowGridInfo = document.getElementById("dbg-show-grid-info");
  const dbgSpawnSelect = document.getElementById("dbg-spawn-select");
  const dbgWaveSelect = document.getElementById("dbg-wave-select");
  const dbgEnemySelect = document.getElementById("dbg-enemy-select");
  const dbgGodMode = document.getElementById("dbg-god-mode");
  const dbgLiveMetrics = document.getElementById("dbg-live-metrics");

  if (dbgSpawnSelect) {
    Object.values(GAME_DATA.ITEMS).forEach(it => {
      const opt = document.createElement("option");
      const prefix = it.category === "tool" ? "✂️ " : it.isMorphGem ? "💎 " : it.isSlime ? "🫧 " : "🎒 ";
      opt.value = it.id; opt.textContent = `${prefix}${it.name}`;
      dbgSpawnSelect.appendChild(opt);
    });
  }
  if (dbgWaveSelect) {
    GAME_DATA.WAVES.forEach((w, idx) => {
      const opt = document.createElement("option");
      opt.value = String(idx);
      opt.textContent = `W${w.wave} · ${w.title.split(" · ")[1] || w.title}`;
      dbgWaveSelect.appendChild(opt);
    });
  }
  if (dbgEnemySelect) {
    Object.entries(GAME_DATA.ENEMIES).forEach(([id, def]) => {
      const opt = document.createElement("option");
      const tag = def.isBoss ? "👑 " : def.elite ? "⭐ " : def.sizeTier === "medium" ? "🔸 " : "• ";
      opt.value = id; opt.textContent = `${tag}${def.name} (r${def.radius})`;
      dbgEnemySelect.appendChild(opt);
    });
  }

  bot = new AutoTestBot({
    board, battle, getActiveCore, getActiveMode, getRerollCost,
    getGold: () => state.gold,
    spendGold: (amt) => { state.gold = Math.max(0, state.gold - amt); },
    getFreeRerolls: () => 0,
    getWaveIndex: () => state.waveIndex,
    getShopSlots: () => gravityBag.bodies.map(b => ({ def: { ...b.def, price: gravityBag.getEffectivePrice(b) }, sold: false, bagUid: b.uid, shapeCells: b.shapeCells })),
    getSpeedMult: () => battle.speedMult,
    isModalOpen: (w) => w === "start" ? !modalStart.classList.contains("hidden") : w === "gameover" ? !modalGameOver.classList.contains("hidden") : false,
    selectHero: (id) => { state.selectedHeroId = id; renderHeroChoices(); },
    selectCore: (id) => { state.selectedCoreId = id; renderCoreChoices(); },
    selectUnlockedModeByIndex: (idx) => {
      const unlocked = GAME_DATA.MODES.filter(m => m.isUnlocked(state.save.progress));
      if (unlocked.length > 0) { state.selectedModeId = unlocked[idx % unlocked.length].id; renderModeChoices(); }
    },
    triggerSynthesis: () => {
      const avail = board.availableRecipes || [];
      if (avail.length === 0 || state.gold < 3) return false;
      state.gold -= 3;
      const ok = board.synthesizePair(avail[0]);
      refreshUI();
      return ok;
    },
    startNewRun,
    openStartModal: () => { modalGameOver.classList.add("hidden"); openAltarModal(); },
    feedShopItemToSlime: (slotIdx, slimeUid) => {
      const body = gravityBag.bodies[slotIdx];
      const slime = board.items.find(i => i.uid === slimeUid);
      const effPrice = body ? gravityBag.getEffectivePrice(body) : 999;
      if (!body || !slime || state.gold < effPrice || !board.canSwallow(slime, body.def)) return false;
      state.gold -= effPrice;
      if (!body.stashed && body.free && state.freeBagPicksLeft > 0) state.freeBagPicksLeft--;
      gravityBag.removeBody(body.uid);
      slime.swallowed.push(body.def.id);
      board.squishItem(slime, 1.35, 0.7);
      board.evaluateBoard(); SFX.playSwallow();
      battle.syncCompanionsFromBoard(); renderShop(false); refreshUI();
      return true;
    },
    buyShopItemWithCells: (slotIdx, gx, gy, relCells) => {
      const body = gravityBag.bodies[slotIdx];
      const effPrice = body ? gravityBag.getEffectivePrice(body) : 999;
      if (!body || state.gold < effPrice) return false;
      if (board.canAddActiveSlime && !board.canAddActiveSlime(body.def)) return false;
      if (!board.canPlaceCells(gx, gy, relCells)) return false;
      state.gold -= effPrice;
      if (!body.stashed && body.free && state.freeBagPicksLeft > 0) state.freeBagPicksLeft--;
      gravityBag.removeBody(body.uid);
      const inst = board.createItemInstance(body.def.id, gx, gy, relCells);
      board.squishItem(inst, 1.32, 0.7);
      board.items.push(inst);
      board.evaluateBoard(); SFX.playDrop(inst.pressure >= 35, false);
      battle.syncCompanionsFromBoard(); renderShop(false); refreshUI();
      return true;
    },
    mergeShopItemOntoBoard: (slotIdx, targetUid, mergeInfo) => {
      const body = gravityBag.bodies[slotIdx];
      const target = board.items.find(i => i.uid === targetUid);
      const effPrice = body ? gravityBag.getEffectivePrice(body) : 999;
      if (!body || !target || state.gold < effPrice) return false;
      state.gold -= effPrice;
      gravityBag.removeBody(body.uid);
      const src = board.createItemInstance(body.def.id, 0, 0, body.shapeCells || body.def.cells, { isShiny: Boolean(body.isShiny), tier: body.tier || 1 });
      board.mergeItems(src, target, mergeInfo);
      battle.syncCompanionsFromBoard(); renderShop(false); refreshUI();
      return true;
    },
    canBuyBag: () => Boolean(state.bagOfferThisWave) && state.bagsBoughtThisRun < getMetaBonuses().maxBagsPerRun && board.getUnlockedCount() < board.getMaxUnlockedSlots(),
    getAvailableBags: () => state.bagOfferThisWave ? [state.bagOfferThisWave] : [],
    onBagBought: () => { state.bagsBoughtThisRun++; state.bagOfferThisWave = null; renderShop(false); refreshUI(); },
    triggerReroll: () => btnReroll.click(),
    startCurrentWave: () => btnStartWave.click(),
    refreshUI,
    autoBuyMetaUpgrades: () => {
      let count = 0;
      for (const upg of GAME_DATA.META_UPGRADES) {
        if (!isNodeUnlocked(upg)) continue;
        const lv = state.save.upgrades[upg.id] || 0;
        const cost = upg.baseCost + lv * upg.stepCost;
        if (lv < upg.maxLevel && state.save.crystals >= cost) {
          state.save.crystals -= cost; state.save.upgrades[upg.id] = lv + 1; count++;
        }
      }
      if (count > 0) { writeSave(state.save); refreshUI(); }
      return count;
    }
  });

  function toggleDebugDrawer(force) {
    const show = typeof force === "boolean" ? force : debugDrawer.classList.contains("hidden");
    debugDrawer.classList.toggle("hidden", !show);
    battle.debugOverlay = show && dbgShowVectors.checked;
    board.debugGridInfo = show && dbgShowGridInfo.checked;
  }

  btnDebugToggle.addEventListener("click", () => toggleDebugDrawer());
  document.getElementById("btn-debug-close").addEventListener("click", () => toggleDebugDrawer(false));
  dbgShowVectors.addEventListener("change", () => { battle.debugOverlay = dbgShowVectors.checked; });
  dbgShowGridInfo.addEventListener("change", () => { board.debugGridInfo = dbgShowGridInfo.checked; });
  btnAiToggle.addEventListener("click", () => { bot.setEnabled(!bot.enabled); if (bot.enabled && debugDrawer.classList.contains("hidden")) toggleDebugDrawer(true); });
  dbgAiStart.addEventListener("click", () => bot.setEnabled(!bot.enabled));
  dbgAiLoop.addEventListener("change", () => { bot.autoLoop = dbgAiLoop.checked; });
  dbgAiAutoUpg.addEventListener("change", () => { bot.autoUpgrade = dbgAiAutoUpg.checked; });

  const dbgUnlockAllStages = document.getElementById("dbg-unlock-all-stages");
  if (dbgUnlockAllStages) {
    dbgUnlockAllStages.addEventListener("change", () => setSandboxUnlockAll(dbgUnlockAllStages.checked));
  }

  if (dbgGodMode) {
    dbgGodMode.addEventListener("change", () => {
      battle.godMode = dbgGodMode.checked;
      showWaveBanner(battle.godMode ? "🛡️ Debug：已開啟無敵模式（全隊免傷）" : "Debug：已關閉無敵模式", "normal");
      SFX.playRotate();
    });
  }

  // 🔴 Hard Reset Entire Game (clear localStorage + reset all state + return to fresh Camp Home)
  let hardResetArmedAt = 0;
  const btnHardReset = document.getElementById("dbg-hard-reset");
  if (btnHardReset) {
    btnHardReset.addEventListener("click", () => {
      const now = performance.now();
      if (now - hardResetArmedAt > 3500) {
        hardResetArmedAt = now;
        btnHardReset.textContent = "⚠️ 再按確認清空存檔";
        SFX.playShiver();
        setTimeout(() => {
          if (performance.now() - hardResetArmedAt >= 3400 && btnHardReset) {
            btnHardReset.textContent = "🔄 重設整個遊戲";
          }
        }, 3600);
        return;
      }
      hardResetArmedAt = 0;
      btnHardReset.textContent = "🔄 重設整個遊戲";
      if (bot.enabled) bot.setEnabled(false);
      try { localStorage.removeItem(SAVE_KEY); } catch {}
      state.save = structuredClone(defaultSave);
      state.selectedDifficultyId = "normal";
      state.selectedModeId = "standard";
      state.selectedHeroId = GAME_DATA.HEROES[0].id;
      state.selectedCoreId = GAME_DATA.CORES[0].id;
      state.waveIndex = 0;
      state.gold = 3;
      state.freeBagPicksLeft = 0;
      state.rerollCountThisWave = 0;
      state.shopMode = "items";
      if (chestStage && chestStage.isOpen()) chestStage.close();
      battle.inBattle = false;
      battle.paused = false;
      battle.godMode = false;
      battle.speedMult = 1;
      if (dbgGodMode) dbgGodMode.checked = false;
      if (btnSpeed) btnSpeed.textContent = "⚡ 1x 倍速";
      battle.clearTransientBattleState();
      battle.resetHeroForRun(100, 1.0, "standard", getActiveDifficulty());
      board.initGrid(0);
      board.evaluateBoard();
      gravityBag.clear();
      [modalMilestone, modalTrialEvent, modalGameOver, modalUpgrades, modalDeck, document.getElementById("modal-core-draft")].forEach(m => {
        if (m) m.classList.add("hidden");
      });
      if (typeof codex !== "undefined" && codex.isOpen()) codex.close();
      toggleDebugDrawer(false);
      openAltarModal("home");
      refreshUI();
      SFX.playSynthesize();
    });
  }

  const btnRestartRunDbg = document.getElementById("dbg-restart-run");
  if (btnRestartRunDbg) {
    btnRestartRunDbg.addEventListener("click", () => {
      if (bot.enabled) bot.setEnabled(false);
      battle.inBattle = false;
      battle.clearTransientBattleState();
      [modalMilestone, modalTrialEvent, modalGameOver].forEach(m => { if (m) m.classList.add("hidden"); });
      startNewRun();
      SFX.playSynthesize();
    });
  }

  // === v11.5 Dual-Currency Star Dust Roulette (⭐ 幸運星屑扭蛋) ===
  function earnStarDust(amount = 1, reason = "") {
    if (!amount || amount <= 0) return;
    state.stardust = (state.stardust || 0) + amount;
    if (SFX.playStarDust) SFX.playStarDust();
    refreshUI();
  }

  const modalStardust = document.getElementById("modal-stardust");
  const btnStardustGacha = document.getElementById("btn-stardust-gacha");
  const btnCloseStardust = document.getElementById("btn-close-stardust");
  const btnSdRoll1 = document.getElementById("btn-stardust-roll-1");
  const btnSdRoll2 = document.getElementById("btn-stardust-roll-2");

  function syncStardustModal() {
    const sd = state.stardust || 0;
    const cnt = document.getElementById("stardust-modal-count");
    if (cnt) cnt.textContent = sd;
    if (btnSdRoll1) btnSdRoll1.disabled = sd < 1 || battle.inBattle;
    if (btnSdRoll2) btnSdRoll2.disabled = sd < 2 || battle.inBattle;
  }

  function rollStarDust(cost) {
    if (battle.inBattle || (state.stardust || 0) < cost) { SFX.playShiver(); return; }
    state.stardust -= cost;
    const pool = getEligibleLootPool(true, true);
    const rarePool = pool.filter(d => d.rarity === "rare" || d.isMorphGem || (d.isSlime && (d.volume || 4) <= 2));
    const epicPool = pool.filter(d => d.rarity === "epic" || (d.isSlime && (d.volume || 4) <= 1) || d.isMorphGem);
    const slimePool = pool.filter(d => d.isSlime && d.category === "active");
    const bags = GAME_DATA.CONTAINERS || [];
    const pick = (arr, fallback) => (arr.length > 0 ? arr[Math.floor(Math.random() * arr.length)] : fallback);

    const r = Math.random();
    let dropDef = null, dropTier = 1, rarity = "rare", badge = "⭐ 星屑扭蛋", msg = "";

    const canDropBagHere = bags.length > 0 && board.getUnlockedCount() < board.getMaxUnlockedSlots() && board.getUnlockedCount() < 42;
    if (cost === 1) {
      if (r < (canDropBagHere ? 0.55 : 0.80)) {
        dropDef = pick(rarePool, pool[0]);
        rarity = dropDef?.rarity || "rare";
        msg = `🌟 輕抽命中稀有戰利品：【${dropDef.name}】免費掉入行囊！`;
      } else if (r < 0.80 && canDropBagHere) {
        dropDef = pick(bags, bags[0]);
        rarity = dropDef.rarity || "rare";
        badge = "🎒 免費背包";
        msg = `🎒 星屑奇蹟！免費獲得擴張背包【${dropDef.name}】！`;
      } else {
        state.gold += 3;
        SFX.playCoin();
        msg = "💰 星屑化作驚喜金袋：+3 金幣！";
      }
    } else {
      if (r < (canDropBagHere ? 0.30 : 0.42)) {
        dropDef = pick(epicPool, pick(rarePool, pool[0]));
        rarity = "epic";
        badge = "💫 史詩爆擊";
        msg = `💫 豪賭中大獎！史詩【${dropDef.name}】免費空降行囊！`;
      } else if (r < (canDropBagHere ? 0.50 : 0.65)) {
        dropDef = pick(slimePool, pool[0]);
        dropTier = 2;
        rarity = "epic";
        badge = "★ 直出 2 階！";
        msg = `👑 超級歐皇！直接空降 ★ 2 階【${dropDef.name}】進重力行囊！`;
      } else if (r < 0.72 && canDropBagHere) {
        dropDef = pick(bags, bags[0]);
        rarity = dropDef.rarity || "epic";
        badge = "🎒 免費背包";
        msg = `🎒 豪賭掉出免費擴張背包：【${dropDef.name}】！`;
      } else {
        dropDef = pick(rarePool, pool[0]);
        rarity = dropDef?.rarity || "rare";
        msg = `🌟 獲得稀有戰利品：【${dropDef.name}】免費掉入行囊！`;
      }
    }

    if (dropDef) {
      gravityBag.dropItems([{ def: dropDef, free: true, earned: true, tier: dropTier }]);
      if (gachaAnim && !(typeof bot !== "undefined" && bot.enabled)) {
        gachaAnim.playReveal({
          kind: dropDef.category === "bag" ? "bag" : "pack",
          rarity,
          title: dropTier >= 2 ? `★ ${dropDef.name}` : dropDef.name,
          badgeText: badge,
          subtitle: msg,
          previewHtml: renderMiniPolyominoSVG(dropDef)
        });
      } else {
        SFX.playSynthesize();
      }
    }
    showWaveBanner(msg, rarity === "epic" ? "trial" : "normal");
    if (modalStardust && (state.stardust || 0) <= 0) modalStardust.classList.add("hidden");
    else syncStardustModal();
    refreshUI();
  }

  if (btnStardustGacha && modalStardust) {
    btnStardustGacha.addEventListener("click", () => {
      if (battle.inBattle || (state.stardust || 0) <= 0) return;
      syncStardustModal();
      modalStardust.classList.remove("hidden");
      SFX.playRotate();
    });
  }
  if (btnCloseStardust && modalStardust) {
    btnCloseStardust.addEventListener("click", () => modalStardust.classList.add("hidden"));
    modalStardust.addEventListener("click", (e) => {
      if (e.target === modalStardust) modalStardust.classList.add("hidden");
    });
  }
  if (btnSdRoll1) btnSdRoll1.addEventListener("click", () => rollStarDust(1));
  if (btnSdRoll2) btnSdRoll2.addEventListener("click", () => rollStarDust(2));

  document.getElementById("dbg-add-gold").addEventListener("click", () => { state.gold += 20; SFX.playCoin(); refreshUI(); });
  const btnDbgSd = document.getElementById("dbg-add-stardust");
  if (btnDbgSd) btnDbgSd.addEventListener("click", () => { earnStarDust(3, "debug"); showWaveBanner("⭐ 已補充 +3 幸運星屑！", "trial"); });
  document.getElementById("dbg-add-crystal").addEventListener("click", () => { state.save.crystals += 50; writeSave(state.save); SFX.playCoin(); refreshUI(); });
  document.getElementById("dbg-unlock-all").addEventListener("click", () => { board.unlockAllSlots(); SFX.playSynthesize(); refreshUI(); });
  document.getElementById("dbg-unlock-progress").addEventListener("click", () => {
    state.save.progress = { runsCompleted: 3, bestWave: 12, victories: 2 };
    state.save.metaStage = 4;
    state.save.unlockAllOverride = true;
    Object.values(GAME_DATA.ITEMS).filter(it => it.lockable).forEach(it => {
      if (!state.save.unlockedCards.includes(it.id)) state.save.unlockedCards.push(it.id);
    });
    Object.keys(GAME_DATA.HERO_EQUIPMENT).forEach(eqId => {
      state.save.ownedEquipment[eqId] = Math.max(1, state.save.ownedEquipment[eqId] || 0);
    });
    state.save.equipped = { weapon: "eq_thunder_staff", armor: "eq_jelly_cloak", trinket: "eq_resonance_bell" };
    state.save.crystals += 100;
    writeSave(state.save);
    SFX.playSynthesize();
    renderModeChoices(); renderHeroEquipmentRow(); refreshUI();
    showWaveBanner("🔓 Debug：已解鎖全部 4 大模式、卡池卡片與 9 件主角裝備！", "boss");
  });
  document.getElementById("dbg-heal-hero").addEventListener("click", () => {
    battle.hero.hp = battle.hero.maxHp;
    battle.hero.shield += 40;
    for (const c of battle.companions) { c.dead = false; c.hp = c.maxHp; if (c.item) c.item.isFallen = false; }
    SFX.playPurr();
    refreshUI();
  });
  const btnFullAwake = document.getElementById("dbg-full-awakening");
  if (btnFullAwake) {
    btnFullAwake.addEventListener("click", () => {
      battle.hero.awakening = 100;
      battle.hero.overdriveTimer = Math.max(battle.hero.overdriveTimer || 0, 7.0);
      SFX.playSynthesize();
      showWaveBanner("⚡ Debug：已啟動主角滿覺醒超載！", "trial");
      refreshUI();
    });
  }
  const btnAllShiny = document.getElementById("dbg-all-shiny");
  if (btnAllShiny) {
    btnAllShiny.addEventListener("click", () => {
      let count = 0;
      for (const it of board.items) {
        if (it.def?.isSlime && !it.isShiny) { it.isShiny = true; count++; }
      }
      board.evaluateBoard();
      battle.syncCompanionsFromBoard();
      SFX.playSynthesize();
      showWaveBanner(`✨ Debug：已將棋盤 ${count} 隻史萊姆升級為閃光變異！`, "trial");
      refreshUI();
    });
  }
  const btnClearBoard = document.getElementById("dbg-clear-board");
  if (btnClearBoard) {
    btnClearBoard.addEventListener("click", () => {
      if (battle.inBattle) { showWaveBanner("請先結束目前波次再清空棋盤！", "normal"); return; }
      board.items = [];
      board.evaluateBoard();
      battle.syncCompanionsFromBoard();
      SFX.playRotate();
      showWaveBanner("🗑️ Debug：已清空棋盤所有史萊姆與道具！", "normal");
      refreshUI();
    });
  }
  document.getElementById("dbg-kill-wave").addEventListener("click", () => { if (battle.inBattle) battle.clearAllEnemies(); });

  const btnOpenChest = document.getElementById("dbg-open-chest");
  if (btnOpenChest) {
    btnOpenChest.addEventListener("click", () => {
      if (document.body.classList.contains("in-camp")) startNewRun();
      openMilestoneModal(state.waveIndex + 1, "pinata");
    });
  }
  const btnOpenPot = document.getElementById("dbg-open-pot");
  if (btnOpenPot) {
    btnOpenPot.addEventListener("click", () => {
      if (document.body.classList.contains("in-camp")) startNewRun();
      openMilestoneModal(state.waveIndex + 1, "pot");
    });
  }
  const btnOpenMimic = document.getElementById("dbg-open-mimic");
  if (btnOpenMimic) {
    btnOpenMimic.addEventListener("click", () => {
      if (document.body.classList.contains("in-camp")) startNewRun();
      openMilestoneModal(state.waveIndex + 1, "mimic");
    });
  }
  const btnOpenTrial = document.getElementById("dbg-open-trial");
  if (btnOpenTrial) {
    btnOpenTrial.addEventListener("click", () => {
      if (document.body.classList.contains("in-camp")) startNewRun();
      const waveDef = GAME_DATA.WAVES[Math.min(state.waveIndex, GAME_DATA.WAVES.length - 1)];
      openTrialEventModal(waveDef, (mod) => {
        showWaveBanner(`⚖️ Debug 已套用契約：${mod.label}`, "trial");
        refreshUI();
      });
    });
  }
  const btnOpenEnc = document.getElementById("dbg-open-encounter");
  if (btnOpenEnc) {
    btnOpenEnc.addEventListener("click", () => {
      if (document.body.classList.contains("in-camp")) startNewRun();
      openEncounterModal(state.waveIndex + 1);
    });
  }

  const btnWaveJump = document.getElementById("dbg-wave-jump");
  if (btnWaveJump && dbgWaveSelect) {
    btnWaveJump.addEventListener("click", () => {
      if (document.body.classList.contains("in-camp")) startNewRun();
      if (battle.inBattle) {
        battle.inBattle = false;
        battle.clearTransientBattleState();
      }
      [modalMilestone, modalTrialEvent, modalGameOver].forEach(m => { if (m) m.classList.add("hidden"); });
      const idx = Math.max(0, Math.min(GAME_DATA.WAVES.length - 1, Number(dbgWaveSelect.value) || 0));
      state.waveIndex = idx;
      const wDef = GAME_DATA.WAVES[idx];
      refreshUI();
      SFX.playSynthesize();
      showWaveBanner(`🎯 Debug：已跳至 ${wDef.title}（按開戰立即挑戰）！`, wDef.type === "boss" ? "boss" : "trial");
    });
  }

  document.getElementById("dbg-spawn-btn").addEventListener("click", () => {
    if (battle.inBattle) { showWaveBanner("戰鬥中無法直接放置，請改按「入行囊」！", "normal"); return; }
    const def = GAME_DATA.ITEMS[dbgSpawnSelect.value];
    if (!def) return;
    if (def.category === "tool") {
      gravityBag.dropItems([{ def, free: true, earned: true }]);
      SFX.playDrop(true, false);
      showWaveBanner(`✂️ 手術耗材「${def.name}」已免費丟入行囊！`, "normal");
      refreshUI();
      return;
    }
    if (!board.canAddActiveSlime(def)) {
      showWaveBanner(`🫧 場上史萊姆已達上限（${board.getActiveSlimeCount()}/${board.getMaxActiveSlimes()} 隻）！請改按「入行囊」合成升階，或於天賦樹升級席位！`, "trial");
      SFX.playShiver();
      return;
    }
    const placed = board.tryAutoPlace(dbgSpawnSelect.value);
    if (!placed) { showWaveBanner("棋盤空間不足！請改按「入行囊」或先全解鎖 42 格", "normal"); SFX.playShiver(); }
    else { battle.syncCompanionsFromBoard(); SFX.playDrop(true, false); refreshUI(); }
  });

  const btnDropBag = document.getElementById("dbg-drop-bag-btn");
  if (btnDropBag) {
    btnDropBag.addEventListener("click", () => {
      const def = GAME_DATA.ITEMS[dbgSpawnSelect.value];
      if (!def) return;
      state.shopMode = "items";
      if (elGravityBagWrap) elGravityBagWrap.classList.remove("hidden");
      elShopTray.classList.add("hidden");
      gravityBag.dropItems([{ def, free: true, earned: true }]);
      SFX.playDrop(true, false);
      showWaveBanner(`🎒 Debug：「${def.name}」已免費丟入重力行囊！`, "normal");
      refreshUI();
    });
  }

  const btnSpawnEnemy = document.getElementById("dbg-spawn-enemy");
  if (btnSpawnEnemy && dbgEnemySelect) {
    btnSpawnEnemy.addEventListener("click", () => {
      if (document.body.classList.contains("in-camp")) {
        showWaveBanner("請先進入冒險再召喚魔物！", "normal");
        return;
      }
      const ok = battle.spawnDebugEnemy(dbgEnemySelect.value);
      if (ok) {
        const def = GAME_DATA.ENEMIES[dbgEnemySelect.value];
        SFX.playBossRoar ? (def.isBoss ? SFX.playBossRoar() : SFX.playBoing(1)) : SFX.playBoing(1);
        showWaveBanner(`👾 Debug：已在戰場召喚「${def.name}」！`, def.isBoss ? "boss" : "normal");
      }
    });
  }

  window.addEventListener("keydown", (e) => {
    if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) {
      if (e.key === "Escape" && codex.isOpen()) codex.close();
      return;
    }
    if (e.key === "Escape") {
      const mCore = document.getElementById("modal-core-draft");
      if (mCore && !mCore.classList.contains("hidden")) { mCore.classList.add("hidden"); return; }
      if (document.body.classList.contains("in-camp")) {
        if (codex.isOpen() || !modalUpgrades.classList.contains("hidden") || (modalDeck && !modalDeck.classList.contains("hidden"))) {
          switchCampTab("home");
        }
        return;
      }
      if (codex.isOpen()) { codex.close(); return; }
      if (!modalUpgrades.classList.contains("hidden")) { modalUpgrades.classList.add("hidden"); return; }
      if (modalDeck && !modalDeck.classList.contains("hidden")) { modalDeck.classList.add("hidden"); return; }
      if (modalStart.classList.contains("hidden") && elTopSecondary) {
        const willOpen = !elTopSecondary.classList.contains("open");
        elTopSecondary.classList.toggle("open", willOpen);
        if (battle.inBattle) battle.paused = willOpen;
      }
      return;
    }
    if (e.key === "w" || e.key === "W") {
      if (document.body.classList.contains("in-camp")) {
        switchCampTab(codex.isOpen() ? "home" : "codex");
      } else {
        codex.toggle();
      }
      return;
    }
    if (codex.isOpen()) return;
    if (e.key === "1" || e.key === "2" || e.key === "3") {
      battle.speedMult = e.key === "1" ? 1 : e.key === "2" ? 2 : 4;
      btnSpeed.textContent = `⚡ ${battle.speedMult}x`;
      SFX.playRotate();
      return;
    }
    if (e.key === "r" || e.key === "R") board.rotateActive();
    else if (e.key === "d" || e.key === "D") toggleDebugDrawer();
    else if (e.code === "Space" && modalStart.classList.contains("hidden") && modalUpgrades.classList.contains("hidden") && modalDeck.classList.contains("hidden") && modalMilestone.classList.contains("hidden") && modalTrialEvent.classList.contains("hidden") && modalGameOver.classList.contains("hidden")) {
      e.preventDefault(); if (!battle.inBattle) btnStartWave.click();
    }
  });

  // v6.6 Pixel-Perfect Canvas & PhaserFX Sync via ResizeObserver (handles orientation & battle expand!)
  let resizeRaf = 0;
  function scheduleAllResizes() {
    if (resizeRaf) return;
    resizeRaf = requestAnimationFrame(() => {
      resizeRaf = 0;
      board.resize();
      battle.resize();
      gravityBag.resize();
    });
  }
  window.addEventListener("resize", scheduleAllResizes);
  if (typeof ResizeObserver !== "undefined") {
    const ro = new ResizeObserver(scheduleAllResizes);
    ["battle-pane", "board-canvas-wrap", "gravity-bag-wrap"].forEach(id => {
      const el = document.getElementById(id);
      if (el) ro.observe(el);
    });
  }

  let lastTs = performance.now();
  function loop(ts) {
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    bot.update(dt);
    board.update(dt);
    gravityBag.update(dt);
    battle.update(dt);
    board.render();
    gravityBag.render();
    battle.render();

    if (battle.inBattle) {
      elHeroHp.textContent = `${Math.ceil(battle.hero.hp)} / ${battle.hero.maxHp}`;
      if (battle.hero.shield > 0) { elHeroShield.textContent = `🛡 ${Math.ceil(battle.hero.shield)}`; elHeroShield.classList.remove("hidden"); }
      else elHeroShield.classList.add("hidden");

      const elAwake = document.getElementById("awakening-bar-fill");
      if (elAwake) {
        const pct = battle.hero.overdriveTimer > 0 ? 100 : Math.min(100, Math.round(battle.hero.awakening || 0));
        elAwake.style.width = `${pct}%`;
      }

      const boss = battle.enemies.find(e => e.def?.isBoss);
      const elProgIcon = document.getElementById("stage-progress-icon");
      const elProgLabel = document.getElementById("stage-progress-label");
      const elProgCount = document.getElementById("stage-progress-count");
      const elProgFill = document.getElementById("stage-progress-fill");
      if (elProgLabel && elProgFill) {
        if (boss) {
          if (elProgIcon) elProgIcon.textContent = "👑";
          elProgLabel.textContent = boss.def.name || "Boss";
          if (elProgCount) elProgCount.textContent = `×1`;
          elProgFill.style.width = `${Math.max(0, Math.min(100, (boss.hp / Math.max(1, boss.maxHp)) * 100))}%`;
        } else {
          const left = battle.enemies.length + battle.spawnQueue.length;
          if (elProgIcon) elProgIcon.textContent = "👾";
          elProgLabel.textContent = battle.currentWaveDef ? (battle.currentWaveDef.title.split(" · ")[1] || "魔物來襲") : "魔物來襲";
          if (elProgCount) elProgCount.textContent = `×${left}`;
          const totalEst = Math.max(1, battle.waveTotalEnemies || left || 1);
          elProgFill.style.width = `${Math.max(0, Math.min(100, (left / totalEst) * 100))}%`;
        }
      }
    }
    if (dbgLiveMetrics && debugDrawer && !debugDrawer.classList.contains("hidden")) {
      const m = getActiveMode();
      const fps = Math.round(battle.fps || 60);
      const projCount = (battle.projectiles?.length || 0) + (battle.enemyProjectiles?.length || 0);
      const aliveComp = (battle.companions || []).filter(c => !c.dead).length;
      dbgLiveMetrics.textContent = `FPS ${fps} · W${state.waveIndex + 1}/${m.maxWaves} · 魔物 ${battle.enemies.length} · 彈幕 ${projCount} · 史萊姆 ${aliveComp}${battle.godMode ? " · 🛡無敵" : ""}`;
    }
    requestAnimationFrame(loop);
  }

  openAltarModal();
  refreshUI();
  requestAnimationFrame(loop);

  if (window.PhaserFX) {
    try {
      window.PhaserFX.init("phaser-fx-layer");
      window.PhaserFX.syncSize(battle.width, battle.height);
    } catch (err) {
      console.warn("[PhaserFX] Non-fatal init error:", err);
    }
  }
})();
