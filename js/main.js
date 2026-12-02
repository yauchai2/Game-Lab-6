// Main Game Controller v2.0 — Soft-Body Slime Physics Edition
// Connects Squish-to-Fit Board, Jiggle-Impulse Resonance, Transparent Swallow, Surgery Tools,
// 360° Autonomous Battle, 4 Protagonists, Constellation Talent Tree, Mobile Tabs & AI Auto-Test

(function () {
  const SAVE_KEY = "slime_grid_proto_v4";

  const defaultSave = {
    crystals: 25,
    upgrades: {
      root_pact: 0, start_gold: 0, free_reroll: 0, extra_slots: 0,
      hero_hp: 0, start_shield: 0, hero_agility: 0,
      synergy_power: 0, shop_luck: 0, synth_mastery: 0
    }
  };

  function loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return structuredClone(defaultSave);
      const parsed = JSON.parse(raw);
      return { crystals: Number(parsed.crystals || 0), upgrades: { ...defaultSave.upgrades, ...(parsed.upgrades || {}) } };
    } catch { return structuredClone(defaultSave); }
  }

  function writeSave(save) {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch {}
  }

  const state = {
    save: loadSave(),
    selectedHeroId: GAME_DATA.HEROES[0].id,
    selectedCoreId: GAME_DATA.CORES[0].id,
    waveIndex: 0,
    gold: 12,
    freeRerollsLeft: 0,
    shopMode: "items",
    shopSlots: []
  };

  // DOM References
  const elWave = document.getElementById("wave-indicator");
  const elCore = document.getElementById("core-indicator");
  const elGold = document.getElementById("gold-indicator");
  const elCrystal = document.getElementById("crystal-indicator");
  const elSlotsCounter = document.getElementById("slots-counter");
  const elHeroHp = document.getElementById("hero-hp-text");
  const elHeroShield = document.getElementById("hero-shield-badge");
  const elWaveBanner = document.getElementById("wave-banner");
  const elSynergySummary = document.getElementById("synergy-summary");
  const elInspector = document.getElementById("inspector-bar");
  const elShopTray = document.getElementById("shop-tray");
  const elOddsBadge = document.getElementById("odds-badge");
  const elTooltip = document.getElementById("tooltip");

  const btnStartWave = document.getElementById("btn-start-wave");
  const btnRotate = document.getElementById("btn-rotate");
  const btnSpit = document.getElementById("btn-spit");
  const btnSell = document.getElementById("btn-sell");
  const btnReroll = document.getElementById("btn-reroll");
  const btnBuyBag = document.getElementById("btn-buy-bag");
  const btnSpeed = document.getElementById("btn-speed");
  const btnMute = document.getElementById("btn-mute");
  const btnUpgrades = document.getElementById("btn-upgrades");
  const btnRestart = document.getElementById("btn-restart");

  const modalStart = document.getElementById("modal-start");
  const modalUpgrades = document.getElementById("modal-upgrades");
  const modalGameOver = document.getElementById("modal-gameover");

  function getActiveHero() { return GAME_DATA.HEROES.find(h => h.id === state.selectedHeroId) || GAME_DATA.HEROES[0]; }
  function getActiveCore() { return GAME_DATA.CORES.find(c => c.id === state.selectedCoreId) || GAME_DATA.CORES[0]; }

  function getMetaBonuses() {
    const u = state.save.upgrades;
    const root = u.root_pact || 0;
    return {
      startGold: root * 2 + (u.start_gold || 0) * 3,
      heroHp: root * 15 + (u.hero_hp || 0) * 22,
      startShield: (u.start_shield || 0) * 12,
      agilityMult: 1 + (u.hero_agility || 0) * 0.1,
      synergyPower: (u.synergy_power || 0) * 0.12,
      shopLuck: (u.shop_luck || 0) * 0.08,
      synthMastery: (u.synth_mastery || 0) * 0.18,
      freeRerolls: (u.free_reroll || 0),
      extraSlots: (u.extra_slots || 0) * 2
    };
  }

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
  }

  const board = new BoardEngine(document.getElementById("board-canvas"), {
    getHero: getActiveHero,
    getCore: getActiveCore,
    getMetaBonuses,
    isLocked: () => battle.inBattle,
    onImpulseShield: (amt) => { battle.hero.shield += amt; },
    onBubbleBurst: () => battle.triggerBubbleBurst(),
    onBoardChanged: () => {
      battle.syncCompanionsFromBoard();
      refreshUI();
    },
    onSelect: (item) => updateInspector(item),
    onHover: (item, cx, cy) => {
      if (!item) { elTooltip.classList.add("hidden"); return; }
      showTooltip(item.def, item, cx, cy);
    },
    onShopPurchase: (shopIndex, price) => {
      if (state.gold < price) { SFX.playShiver(); return false; }
      state.gold -= price;
      if (state.shopSlots[shopIndex]) {
        state.shopSlots[shopIndex].sold = true;
        state.shopSlots[shopIndex].locked = false;
      }
      SFX.playCoin();
      renderShop();
      refreshUI();
      return true;
    }
  });

  const battle = new BattleEngine(document.getElementById("battle-canvas"), board, {
    getHero: getActiveHero,
    onFieldGold: (amt) => { state.gold += amt; refreshUI(); },
    onWaveCleared: handleWaveCleared,
    onDefeat: () => handleRunEnd(false)
  });

  if (tabBoard && tabShop) {
    setMobileTab("board");
    tabBoard.addEventListener("click", () => setMobileTab("board"));
    tabShop.addEventListener("click", () => setMobileTab("shop"));
  }

  function startNewRun() {
    const meta = getMetaBonuses();
    const core = getActiveCore();
    const hero = getActiveHero();

    state.waveIndex = 0;
    state.gold = 12 + meta.startGold;
    state.freeRerollsLeft = meta.freeRerolls + (core.extraFreeReroll || 0);
    state.shopMode = "items";

    board.initGrid(meta.extraSlots);
    if (core.starterItem) board.tryAutoPlace(core.starterItem);
    if (hero.starterItem) board.tryAutoPlace(hero.starterItem);
    board.evaluateBoard();

    battle.resetHeroForRun(100 + meta.heroHp, meta.agilityMult);
    battle.syncCompanionsFromBoard();

    rollShop(true);
    modalStart.classList.add("hidden");
    modalGameOver.classList.add("hidden");
    refreshUI();
    showWaveBanner(`${hero.icon} 試著拖曳史萊姆按 R 硬塞變形，或把裝備直接塞進史萊姆肚裡！`, "normal");
  }

  function getRareChance() {
    const meta = getMetaBonuses();
    const cloverLuck = board.boardStats?.cloverLuck || 0;
    return Math.min(0.78, 0.22 + meta.shopLuck + cloverLuck + state.waveIndex * 0.035);
  }

  function rollShop(ignoreLocks = false) {
    const core = getActiveCore();
    const rareChance = getRareChance();

    if (state.shopMode === "bags") {
      state.shopSlots = GAME_DATA.CONTAINERS.map(def => ({ def, sold: false, locked: false }));
      renderShop();
      return;
    }

    const pool = Object.values(GAME_DATA.ITEMS);
    const nextSlots = [];
    for (let i = 0; i < 4; i++) {
      const prev = state.shopSlots[i];
      if (!ignoreLocks && prev && prev.locked && !prev.sold) { nextSlots.push(prev); continue; }
      const wantRare = Math.random() < rareChance;
      const weighted = pool.map(it => {
        let w = 1.0;
        if (wantRare && it.rarity === "rare") w *= 2.6;
        if (!wantRare && it.rarity === "common") w *= 1.8;
        if (core.bias?.element && it.element === core.bias.element) w *= core.bias.weightBonus;
        if (core.bias?.category && it.category === core.bias.category) w *= core.bias.weightBonus;
        return { it, w };
      });
      const totalW = weighted.reduce((s, x) => s + x.w, 0);
      let r = Math.random() * totalW, chosen = weighted[0].it;
      for (const entry of weighted) { r -= entry.w; if (r <= 0) { chosen = entry.it; break; } }
      nextSlots.push({ def: chosen, sold: false, locked: false });
    }
    state.shopSlots = nextSlots;
    renderShop();
  }

  function renderShop() {
    elShopTray.innerHTML = "";
    elOddsBadge.textContent = `稀有率 ${Math.round(getRareChance() * 100)}%`;

    state.shopSlots.forEach((slot, idx) => {
      const def = slot.def;
      const card = document.createElement("div");
      card.className = `shop-card rarity-${def.rarity || "common"}${slot.locked ? " locked" : ""}${slot.sold ? " sold" : ""}`;

      const tagLabel =
        def.category === "active" ? `主動·${def.volume}格` :
        def.category === "support" ? "共振材質" :
        def.category === "tool" ? "手術耗材" :
        def.category === "bag" ? "容器" :
        def.swallowable ? "可吞噬🫧" : "硬質施壓";

      card.innerHTML = `
        <span class="shop-type-tag ${def.category}">${tagLabel}</span>
        ${def.category !== "bag" ? `<button class="shop-lock-btn" title="鎖定此商品">${slot.locked ? "🔒" : "🔓"}</button>` : ""}
        <div class="shop-preview">${renderMiniPolyominoSVG(def)}</div>
        <div class="shop-name">${def.name}</div>
        <div class="shop-price">💰 ${def.price}</div>
      `;

      const lockBtn = card.querySelector(".shop-lock-btn");
      if (lockBtn) {
        lockBtn.addEventListener("pointerdown", (e) => {
          e.stopPropagation();
          slot.locked = !slot.locked;
          SFX.playRotate();
          renderShop();
        });
      }

      card.addEventListener("pointerenter", (e) => showTooltip(def, null, e.clientX, e.clientY));
      card.addEventListener("pointermove", (e) => showTooltip(def, null, e.clientX, e.clientY));
      card.addEventListener("pointerleave", () => elTooltip.classList.add("hidden"));

      card.addEventListener("pointerdown", (e) => {
        if (e.button !== 0 || slot.sold) return;
        if (battle.inBattle) { showWaveBanner("戰鬥中無法更動行囊，請等待本波結束！", "normal"); return; }
        if (state.gold < def.price) { SFX.playShiver(); showWaveBanner("金幣不足！可出售多餘道具或完成波次賺取金幣。", "normal"); return; }
        if (window.innerWidth <= 640) setMobileTab("board");
        board.startShopDrag(def, idx, e.clientX, e.clientY);
      });

      elShopTray.appendChild(card);
    });

    btnReroll.textContent = `重抽 (${state.freeRerollsLeft > 0 ? "免費" : "2金"})`;
    btnBuyBag.textContent = state.shopMode === "bags" ? "返回商店" : "擴張容器";
  }

  function renderMiniPolyominoSVG(def) {
    if (def.category === "tool") {
      return `<div style="font-size:28px">${def.toolType === "cut" ? "🔪" : "💊"}</div>`;
    }
    const cells = def.cells || [[0, 0]];
    const minX = Math.min(...cells.map(p => p[0])), maxX = Math.max(...cells.map(p => p[0]));
    const minY = Math.min(...cells.map(p => p[1])), maxY = Math.max(...cells.map(p => p[1]));
    const cols = maxX - minX + 1, rows = maxY - minY + 1;
    const s = Math.min(18, Math.floor(44 / Math.max(cols, rows)));
    const w = cols * s + 4, h = rows * s + 4;
    let rects = "";
    for (const [cx, cy] of cells) {
      const x = (cx - minX) * s + 2, y = (cy - minY) * s + 2;
      rects += `<rect x="${x + 1}" y="${y + 1}" width="${s - 2}" height="${s - 2}" rx="${def.isSlime ? 6 : 3}" fill="${def.color}" stroke="#593d28" stroke-width="1.2"/>`;
    }
    return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${rects}</svg>`;
  }

  function showTooltip(def, instance, cx, cy) {
    let extraHtml = "";
    if (instance && instance.def.isSlime) {
      const rigLabel = instance.effectiveRigidity === "pudding" ? "🍮 超軟布丁(四向放大)" : instance.effectiveRigidity === "rigid" ? "🧊 剛性反彈壁(180°反彈+盾)" : "🫧 標準果凍";
      extraHtml += `<div class="tt-meta">形態：${instance.shapeInfo.label}（${instance.shapeInfo.skillLabel}）<br>壓力：${instance.pressure}% · 材質：${rigLabel}<br>吞噬胃容量：${instance.swallowed.length} / ${board.getMaxStomach(instance)}</div>`;
    }
    if (instance && instance.computed) {
      const c = instance.computed;
      extraHtml += `<div class="tt-good">傷害 ${c.finalDamage} · 基礎充能 ${c.cooldown.toFixed(2)}s${c.heal ? ` · 治療 ${c.heal}` : ""}</div>`;
    }
    if (instance && instance.moodReasons && instance.moodReasons.length > 0) {
      extraHtml += `<div class="tt-good">${instance.moodReasons.join("<br>")}</div>`;
    }
    elTooltip.innerHTML = `
      <h4>${def.name}${instance?.isHybrid ? " ✨混種" : ""}</h4>
      ${extraHtml}
      <div>${def.desc}</div>
    `;
    elTooltip.classList.remove("hidden");
    elTooltip.style.left = `${Math.min(window.innerWidth - 275, cx + 14)}px`;
    elTooltip.style.top = `${Math.min(window.innerHeight - 170, Math.max(12, cy - 16))}px`;
  }

  function updateInspector(item) {
    if (!item) {
      elInspector.innerHTML = `<span class="inspector-hint">拖曳史萊姆按 <b>R</b> 切換硬塞形狀（1×4 變光柱、L 型變追蹤）；把 1 格裝備直接拖到史萊姆身上即可「透明吞噬」！</span>`;
      btnSell.disabled = true;
      if (btnSpit) btnSpit.disabled = true;
      return;
    }
    btnSell.disabled = battle.inBattle;
    if (btnSpit) btnSpit.disabled = battle.inBattle || !(item.swallowed && item.swallowed.length > 0);
    if (item.def.isSlime) {
      elInspector.innerHTML = `<b>${item.def.name}${item.isHybrid ? " ✨混種" : ""}</b>｜${item.shapeInfo.label}（${item.shapeInfo.skillLabel}）· 壓力 <b>${item.pressure}%</b> · 胃 ${item.swallowed.length}/${board.getMaxStomach(item)}（按 R 轉後座力方向）`;
    } else {
      elInspector.innerHTML = `<b>${item.def.name}</b> — ${item.def.desc}`;
    }
  }

  function handleWaveCleared() {
    const waveDef = GAME_DATA.WAVES[state.waveIndex];
    state.gold += waveDef.reward;
    SFX.playSynthesize();
    if (state.waveIndex >= GAME_DATA.WAVES.length - 1) { handleRunEnd(true); return; }

    state.waveIndex++;
    const meta = getMetaBonuses(), core = getActiveCore();
    state.freeRerollsLeft = meta.freeRerolls + (core.extraFreeReroll || 0);
    state.shopMode = "items";
    rollShop(false);
    refreshUI();

    const nextWave = GAME_DATA.WAVES[state.waveIndex];
    const bannerType = nextWave.type === "boss" ? "boss" : nextWave.type === "trial" ? "trial" : "normal";
    showWaveBanner(`波次通過！獲得 ${waveDef.reward} 金幣 · 下一波：${nextWave.title}`, bannerType);
  }

  function handleRunEnd(victory) {
    const wavesCleared = victory ? GAME_DATA.WAVES.length : state.waveIndex;
    const reward = Math.max(8, wavesCleared * 8 + Math.floor(battle.killsThisRun * 0.4) + (victory ? 30 : 0));
    state.save.crystals += reward;
    writeSave(state.save);

    document.getElementById("gameover-kicker").textContent = victory ? "VICTORY · BOSS DEFEATED" : "RUN ENDED · KEEP GROWING";
    document.getElementById("gameover-title").textContent = victory ? "恭喜擊敗熔岩魔龍「赤鱗」！" : `止步於第 ${state.waveIndex + 1} 波`;
    document.getElementById("gameover-summary").textContent =
      `本局共通過 ${wavesCleared} / ${GAME_DATA.WAVES.length} 波，擊退 ${battle.killsThisRun} 隻魔物。無論勝負皆可帶回史萊姆結晶強化星象天賦樹！`;
    document.getElementById("gameover-reward").textContent = `+${reward} 💎`;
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

  function refreshUI() {
    const waveDef = GAME_DATA.WAVES[state.waveIndex] || GAME_DATA.WAVES[GAME_DATA.WAVES.length - 1];
    const hero = getActiveHero(), core = getActiveCore();
    const stats = board.boardStats || board.evaluateBoard();

    elWave.textContent = `波次 ${state.waveIndex + 1} / ${GAME_DATA.WAVES.length}`;
    elCore.textContent = `${hero.icon} ${hero.name} · ${core.icon} ${core.name}`;
    elGold.textContent = `金幣：${state.gold}`;
    elCrystal.textContent = `結晶：${state.save.crystals}`;
    elSlotsCounter.textContent = `已解鎖 ${board.getUnlockedCount()} / ${GAME_DATA.GRID_COLS * GAME_DATA.GRID_ROWS} 格`;

    elHeroHp.textContent = `${Math.ceil(battle.hero.hp)} / ${battle.hero.maxHp}`;
    if (battle.hero.shield > 0) { elHeroShield.textContent = `🛡 ${Math.ceil(battle.hero.shield)}`; elHeroShield.classList.remove("hidden"); }
    else elHeroShield.classList.add("hidden");

    const activeCount = stats.activeSlimes.length;
    const avgPress = activeCount > 0 ? Math.round(stats.activeSlimes.reduce((s, x) => s + x.pressure, 0) / activeCount) : 0;
    const swallowedTotal = board.items.reduce((s, x) => s + (x.swallowed?.length || 0), 0);
    elSynergySummary.textContent = activeCount === 0
      ? "目前沒有主動史萊姆！從右下拖曳史萊姆進棋盤，按 R 可切換 2×2／1×4／L 型變形！"
      : `出戰史萊姆 ${activeCount} 隻 · 平均壓力 ${avgPress}% · 已透明吞噬 ${swallowedTotal} 件裝備 · 點擊草地可插旗調動`;

    btnStartWave.disabled = battle.inBattle;
    btnStartWave.textContent = battle.inBattle ? "戰鬥進行中..." : `開始 ${waveDef.title.split(" · ")[0]} ▶`;
    btnReroll.disabled = battle.inBattle;
    btnBuyBag.disabled = battle.inBattle;
    btnSell.disabled = battle.inBattle || board.selectedUid == null;

    document.getElementById("start-crystal-count").textContent = state.save.crystals;
    document.getElementById("tree-crystal-count").textContent = state.save.crystals;
  }

  function renderHeroChoices() {
    const wrap = document.getElementById("hero-choices");
    if (!wrap) return;
    wrap.innerHTML = "";
    GAME_DATA.HEROES.forEach(hero => {
      const card = document.createElement("div");
      card.className = `hero-card${hero.id === state.selectedHeroId ? " selected" : ""}`;
      card.innerHTML = `
        <div class="hero-card-head">
          <div class="hero-card-icon" style="background:${hero.color}">${hero.icon}</div>
          <div><h4>${hero.name}</h4><small>${hero.title}</small></div>
        </div>
        <p><b>棋盤：</b>${hero.boardRule}</p>
        <p><b>戰場：</b>${hero.battleRule}</p>
      `;
      card.addEventListener("click", () => { state.selectedHeroId = hero.id; SFX.playRotate(); renderHeroChoices(); });
      wrap.appendChild(card);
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
        <p>${core.desc}</p>
        <div class="core-odds-bar-wrap">
          <div class="core-odds-text"><span>機率偏置</span><span>${core.oddsLabel || "均衡"}</span></div>
          <div class="core-odds-track"><div class="core-odds-fill" style="width:${core.oddsPct || 70}%;background:${core.color}"></div></div>
        </div>
        <div class="core-starter-strip">
          ${starter1 ? renderMiniPolyominoSVG(starter1) : ""}
          <span>開局：${starter1 ? starter1.name : ""}</span>
        </div>
      `;
      card.addEventListener("click", () => { state.selectedCoreId = core.id; SFX.playRotate(); renderCoreChoices(); });
      wrap.appendChild(card);
    });
  }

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

  // Controls
  btnStartWave.addEventListener("click", () => {
    if (battle.inBattle) return;
    const waveDef = GAME_DATA.WAVES[state.waveIndex], meta = getMetaBonuses();
    battle.startWave(waveDef, 100 + meta.heroHp, meta.startShield, meta.agilityMult);
    showWaveBanner(waveDef.title, waveDef.type === "boss" ? "boss" : waveDef.type === "trial" ? "trial" : "normal");
    refreshUI();
  });

  btnRotate.addEventListener("click", () => board.rotateActive());
  if (btnSpit) btnSpit.addEventListener("click", () => { if (!battle.inBattle) board.spitSelectedItem(); });
  btnSell.addEventListener("click", () => { if (!battle.inBattle) { const g = board.sellSelected(); if (g > 0) { state.gold += g; refreshUI(); } } });

  btnReroll.addEventListener("click", () => {
    if (battle.inBattle) return;
    if (state.shopMode === "bags") state.shopMode = "items";
    if (state.freeRerollsLeft > 0) { state.freeRerollsLeft--; SFX.playRotate(); rollShop(false); }
    else if (state.gold >= 2) { state.gold -= 2; SFX.playCoin(); rollShop(false); }
    else { SFX.playShiver(); return; }
    refreshUI();
  });

  btnBuyBag.addEventListener("click", () => { if (!battle.inBattle) { state.shopMode = state.shopMode === "bags" ? "items" : "bags"; SFX.playRotate(); rollShop(false); } });
  btnSpeed.addEventListener("click", () => { battle.speedMult = battle.speedMult === 1 ? 2 : battle.speedMult === 2 ? 4 : 1; btnSpeed.textContent = `${battle.speedMult}x`; SFX.playRotate(); });
  btnMute.addEventListener("click", () => { btnMute.textContent = SFX.toggleMute() ? "🔇" : "🔊"; });
  btnUpgrades.addEventListener("click", () => { renderUpgradeTree(); modalUpgrades.classList.remove("hidden"); });
  document.getElementById("btn-open-tree-from-start").addEventListener("click", () => { renderUpgradeTree(); modalUpgrades.classList.remove("hidden"); });
  document.getElementById("btn-close-upgrades").addEventListener("click", () => modalUpgrades.classList.add("hidden"));
  document.getElementById("btn-reset-save").addEventListener("click", () => { state.save = structuredClone(defaultSave); writeSave(state.save); renderUpgradeTree(); refreshUI(); });
  btnRestart.addEventListener("click", () => { renderHeroChoices(); renderCoreChoices(); modalStart.classList.remove("hidden"); });
  document.getElementById("btn-begin-run").addEventListener("click", startNewRun);
  document.getElementById("btn-gameover-retry").addEventListener("click", () => { modalGameOver.classList.add("hidden"); renderHeroChoices(); renderCoreChoices(); modalStart.classList.remove("hidden"); });
  document.getElementById("btn-gameover-tree").addEventListener("click", () => { renderUpgradeTree(); modalUpgrades.classList.remove("hidden"); });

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

  Object.values(GAME_DATA.ITEMS).filter(it => it.category !== "tool").forEach(it => {
    const opt = document.createElement("option");
    opt.value = it.id; opt.textContent = `${it.name}`;
    dbgSpawnSelect.appendChild(opt);
  });

  const bot = new AutoTestBot({
    board, battle, getActiveCore,
    getGold: () => state.gold,
    spendGold: (amt) => { state.gold = Math.max(0, state.gold - amt); },
    getFreeRerolls: () => state.freeRerollsLeft,
    getWaveIndex: () => state.waveIndex,
    getShopSlots: () => state.shopSlots,
    getSpeedMult: () => battle.speedMult,
    isModalOpen: (w) => w === "start" ? !modalStart.classList.contains("hidden") : w === "gameover" ? !modalGameOver.classList.contains("hidden") : false,
    selectHero: (id) => { state.selectedHeroId = id; renderHeroChoices(); },
    selectCore: (id) => { state.selectedCoreId = id; renderCoreChoices(); },
    startNewRun,
    openStartModal: () => { modalGameOver.classList.add("hidden"); renderHeroChoices(); renderCoreChoices(); modalStart.classList.remove("hidden"); },
    feedShopItemToSlime: (slotIdx, slimeUid) => {
      const slot = state.shopSlots[slotIdx];
      const slime = board.items.find(i => i.uid === slimeUid);
      if (!slot || slot.sold || !slime || state.gold < slot.def.price || !board.canSwallow(slime, slot.def)) return false;
      state.gold -= slot.def.price; slot.sold = true; slot.locked = false;
      slime.swallowed.push(slot.def.id);
      board.squishItem(slime, 1.35, 0.7);
      board.evaluateBoard(); SFX.playSwallow();
      battle.syncCompanionsFromBoard(); renderShop(); refreshUI();
      return true;
    },
    buyShopItemWithCells: (slotIdx, gx, gy, relCells) => {
      const slot = state.shopSlots[slotIdx];
      if (!slot || slot.sold || state.gold < slot.def.price) return false;
      if (!board.canPlaceCells(gx, gy, relCells)) return false;
      state.gold -= slot.def.price; slot.sold = true; slot.locked = false;
      const inst = board.createItemInstance(slot.def.id, gx, gy, relCells);
      board.squishItem(inst, 1.32, 0.7);
      board.items.push(inst);
      board.evaluateBoard(); SFX.playDrop(inst.pressure >= 35, false);
      battle.syncCompanionsFromBoard(); renderShop(); refreshUI();
      return true;
    },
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

  document.getElementById("dbg-add-gold").addEventListener("click", () => { state.gold += 20; SFX.playCoin(); refreshUI(); });
  document.getElementById("dbg-add-crystal").addEventListener("click", () => { state.save.crystals += 50; writeSave(state.save); SFX.playCoin(); refreshUI(); });
  document.getElementById("dbg-unlock-all").addEventListener("click", () => { board.unlockAllSlots(); SFX.playSynthesize(); refreshUI(); });
  document.getElementById("dbg-heal-hero").addEventListener("click", () => { battle.hero.hp = battle.hero.maxHp; battle.hero.shield += 40; refreshUI(); });
  document.getElementById("dbg-kill-wave").addEventListener("click", () => { if (battle.inBattle) battle.clearAllEnemies(); });
  document.getElementById("dbg-jump-trial").addEventListener("click", () => { if (!battle.inBattle) { state.waveIndex = 2; refreshUI(); showWaveBanner("Debug：已跳至第 3 波審判波次！", "trial"); } });
  document.getElementById("dbg-jump-boss").addEventListener("click", () => { if (!battle.inBattle) { state.waveIndex = GAME_DATA.WAVES.length - 1; refreshUI(); showWaveBanner("Debug：已跳至第 8 波赤鱗魔龍 Boss 戰！", "boss"); } });
  document.getElementById("dbg-speed-4x").addEventListener("click", () => { battle.speedMult = battle.speedMult === 4 ? 1 : 4; btnSpeed.textContent = `${battle.speedMult}x`; SFX.playRotate(); });
  document.getElementById("dbg-spawn-btn").addEventListener("click", () => {
    if (battle.inBattle) return;
    const placed = board.tryAutoPlace(dbgSpawnSelect.value);
    if (!placed) { showWaveBanner("棋盤空間不足！", "normal"); SFX.playShiver(); }
    else { SFX.playDrop(true, false); refreshUI(); }
  });

  window.addEventListener("keydown", (e) => {
    if (e.key === "r" || e.key === "R") board.rotateActive();
    else if (e.key === "d" || e.key === "D") toggleDebugDrawer();
    else if (e.code === "Space" && modalStart.classList.contains("hidden") && modalUpgrades.classList.contains("hidden") && modalGameOver.classList.contains("hidden")) {
      e.preventDefault(); if (!battle.inBattle) btnStartWave.click();
    }
  });

  window.addEventListener("resize", () => { board.resize(); battle.resize(); });

  let lastTs = performance.now();
  function loop(ts) {
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    bot.update(dt);
    board.update(dt);
    battle.update(dt);
    board.render();
    battle.render();

    if (battle.inBattle) {
      elHeroHp.textContent = `${Math.ceil(battle.hero.hp)} / ${battle.hero.maxHp}`;
      if (battle.hero.shield > 0) { elHeroShield.textContent = `🛡 ${Math.ceil(battle.hero.shield)}`; elHeroShield.classList.remove("hidden"); }
      else elHeroShield.classList.add("hidden");
    }
    requestAnimationFrame(loop);
  }

  renderHeroChoices();
  renderCoreChoices();
  refreshUI();
  requestAnimationFrame(loop);
})();
