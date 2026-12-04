// Debug Mode & Autonomous AI Auto-Play / Auto-Test Bot v4.0
// Natively understands Idea A Physical Squish Shapes, Idea B Watercolor Color-Bleed,
// Pressure Distribution (Pop & Deflate rhythm), Transparent Swallowing, Morph Gems & Wind Chime!

class AutoTestBot {
  constructor(api) {
    this.api = api;
    this.enabled = false;
    this.autoLoop = true;
    this.autoUpgrade = true;
    this.stepTimer = 0;
    this.rerollsDoneThisWave = 0;
    this.lastWaveSeen = -1;
    this.runCount = 0;
    this.wins = 0;
    this.totalWavesCleared = 0;
    this.statusText = "狀態：待機中";
  }

  setEnabled(flag) {
    this.enabled = flag;
    this.stepTimer = 0.2;
    this.statusText = flag ? "狀態：AI 自動測試啟動中..." : "狀態：已暫停";
    this.updateUI();
  }

  log(msg) {
    const el = document.getElementById("dbg-log");
    if (!el) return;
    const div = document.createElement("div");
    const ts = new Date().toTimeString().slice(0, 8);
    div.textContent = `[${ts}] ${msg}`;
    el.prepend(div);
    while (el.children.length > 60) el.removeChild(el.lastChild);
  }

  updateUI() {
    const statusEl = document.getElementById("dbg-ai-status");
    if (statusEl) statusEl.textContent = this.statusText;
    const statsEl = document.getElementById("dbg-stats-bar");
    if (statsEl) {
      const winRate = this.runCount > 0 ? Math.round((this.wins / this.runCount) * 100) : 0;
      const avgWave = this.runCount > 0 ? (this.totalWavesCleared / this.runCount).toFixed(1) : "0.0";
      statsEl.textContent = `總場次: ${this.runCount} · 勝率: ${winRate}% · 平均波次: ${avgWave}`;
    }
    const topBtn = document.getElementById("btn-ai-toggle");
    if (topBtn) {
      topBtn.classList.toggle("active", this.enabled);
      topBtn.textContent = this.enabled ? "🤖 AI 運行中" : "🤖 AI 自動玩";
    }
    const dbgBtn = document.getElementById("dbg-ai-start");
    if (dbgBtn) dbgBtn.textContent = this.enabled ? "停止 AI 自動玩" : "啟動 AI 自動玩";
  }

  onRunEnded(victory, wavesCleared, kills, crystals) {
    if (!this.enabled) return;
    this.runCount++;
    if (victory) this.wins++;
    this.totalWavesCleared += wavesCleared;
    const core = this.api.getActiveCore();
    const mode = this.api.getActiveMode ? this.api.getActiveMode() : { name: "標準冒險", maxWaves: 8 };
    this.log(`#${this.runCount} ${victory ? "🏆勝" : "💀敗"} | ${mode.name}·${core.name} | 波次 ${wavesCleared}/${mode.maxWaves} | 擊殺 ${kills} | +${crystals}💎`);
    if (this.autoUpgrade) {
      const bought = this.api.autoBuyMetaUpgrades();
      if (bought > 0) this.log(`⚡ 自動強化天賦樹/卡池 x${bought}`);
    }
    this.updateUI();
  }

  update(dt) {
    if (!this.enabled) return;
    const cadence = this.api.getSpeedMult() >= 4 ? 0.12 : this.api.getSpeedMult() >= 2 ? 0.24 : 0.42;
    this.stepTimer -= dt;
    if (this.stepTimer > 0) return;
    this.stepTimer = cadence;

    const { board, battle } = this.api;

    // 1. Start Modal -> rotate through unlocked Modes, Heroes & Cores
    if (this.api.isModalOpen("start")) {
      const hero = GAME_DATA.HEROES[this.runCount % GAME_DATA.HEROES.length];
      const core = GAME_DATA.CORES[this.runCount % GAME_DATA.CORES.length];
      if (this.api.selectHero) this.api.selectHero(hero.id);
      this.api.selectCore(core.id);
      if (this.api.selectUnlockedModeByIndex) this.api.selectUnlockedModeByIndex(this.runCount);
      this.api.startNewRun();
      this.lastWaveSeen = -1;
      const mode = this.api.getActiveMode ? this.api.getActiveMode() : { name: "標準冒險" };
      this.statusText = `狀態：選擇 ${mode.name} · ${hero.name} + ${core.name}`;
      this.log(`▶ 第 ${this.runCount + 1} 局（${mode.name} / ${hero.name} / ${core.name}）`);
      this.updateUI();
      return;
    }

    // 2. Game Over Modal
    if (this.api.isModalOpen("gameover")) {
      if (this.autoLoop) {
        this.statusText = "狀態：結算完成，準備開啟下一局...";
        this.api.openStartModal();
      } else {
        this.setEnabled(false);
        this.statusText = "狀態：單局自動測試完成";
      }
      this.updateUI();
      return;
    }

    // 3. Battle Phase
    if (battle.inBattle) {
      this.statusText = `狀態：第 ${this.api.getWaveIndex() + 1} 波自動戰鬥（剩 ${battle.enemies.length + battle.spawnQueue.length} 敵）`;
      this.updateUI();
      return;
    }

    // 4. Prep Phase AI
    const waveIdx = this.api.getWaveIndex();
    if (waveIdx !== this.lastWaveSeen) {
      this.lastWaveSeen = waveIdx;
      this.rerollsDoneThisWave = 0;
      this.prepStepsThisWave = 0;
    }
    this.prepStepsThisWave = (this.prepStepsThisWave || 0) + 1;
    if (this.prepStepsThisWave >= 14) {
      this.api.startCurrentWave();
      return;
    }

    // 4a. Auto-synthesize available named recipe on board!
    const availRecipes = board.availableRecipes || [];
    if (availRecipes.length > 0 && this.api.getGold() >= 4 && this.api.triggerSynthesis) {
      const rec = availRecipes[0].recipe;
      if (this.api.triggerSynthesis()) {
        this.statusText = `狀態：自動合成進化「${rec.name}」！`;
        this.log(`👑 配方進化：${rec.name}`);
        this.updateUI();
        return;
      }
    }

    // 4b. Expand container bag if free space <= 3 and scarce bag is in stock & under cap
    const usedCells = board.items.reduce((sum, it) => sum + it.relCells.length, 0);
    const freeCells = board.getUnlockedCount() - usedCells;
    const canBuyBag = this.api.canBuyBag ? this.api.canBuyBag() : true;
    if (canBuyBag && freeCells <= 3 && this.api.getGold() >= 10) {
      const bagMove = this.findBestBagPlacement();
      if (bagMove) {
        this.api.spendGold(bagMove.bag.price);
        board.placeBag(bagMove.bag, bagMove.gx, bagMove.gy, bagMove.relCells);
        if (this.api.onBagBought) this.api.onBagBought();
        this.statusText = `狀態：購買並擴張「${bagMove.bag.name}」`;
        this.log(`🎒 擴張容器：${bagMove.bag.name}`);
        this.api.refreshUI();
        this.updateUI();
        return;
      }
    }

    // 4b2. Merge a matching Slime/Gem from Gravity Bag onto board (crucial under 2-4 active slime cap!)
    if (this.api.mergeShopItemOntoBoard) {
      const mergeMove = this.findBestMergeBuy();
      if (mergeMove && this.api.mergeShopItemOntoBoard(mergeMove.slotIndex, mergeMove.target.uid, mergeMove.mergeInfo)) {
        this.statusText = `狀態：合併升級「${mergeMove.target.def.name}」至 ${mergeMove.mergeInfo.nextTier} 階！`;
        this.log(`👑 合併升階：${mergeMove.target.def.name} → T${mergeMove.mergeInfo.nextTier}`);
        this.updateUI();
        return;
      }
    }

    // 4c. Feed swallowable item or Morph Gem into a Slime's belly!
    const swallowMove = this.findBestSwallowBuy();
    if (swallowMove) {
      if (this.api.feedShopItemToSlime(swallowMove.slotIndex, swallowMove.slime.uid)) {
        this.statusText = `狀態：讓「${swallowMove.slime.def.name}」吞下「${swallowMove.def.name}」！`;
        this.log(`🫧 透明吞噬：${swallowMove.slime.def.name} 吞下 ${swallowMove.def.name}`);
        this.updateUI();
        return;
      }
    }

    // 4d. Buy & Squish-to-Fit best Slime / Morph Gem / Wind Chime (respecting empty-space tiles!)
    const bestBuy = this.findBestShopBuy();
    if (bestBuy) {
      if (this.api.buyShopItemWithCells(bestBuy.slotIndex, bestBuy.gx, bestBuy.gy, bestBuy.relCells)) {
        const shapeLabel = board.classifyShape(bestBuy.relCells).label;
        this.statusText = `狀態：購入「${bestBuy.def.name}」硬塞成 ${shapeLabel}`;
        this.log(`🛒 購入 ${bestBuy.def.name}（${shapeLabel}）`);
        this.updateUI();
        return;
      }
    }

    // 4e. Reroll if free or spare gold
    const rerollCost = this.api.getRerollCost ? this.api.getRerollCost() : 2;
    if (this.api.getFreeRerolls() > 0 || (this.api.getGold() >= Math.max(6, rerollCost + 3) && this.rerollsDoneThisWave < 2)) {
      this.rerollsDoneThisWave++;
      this.api.triggerReroll();
      this.statusText = "狀態：抽獎重抽尋找新史萊姆與質變寶石...";
      this.updateUI();
      return;
    }

    // 4f. Launch Wave!
    this.statusText = `狀態：陣型完成，啟動第 ${waveIdx + 1} 波！`;
    this.updateUI();
    this.api.startCurrentWave();
  }

  findBestBagPlacement() {
    const { board } = this.api;
    const gold = this.api.getGold();
    const offerPool = this.api.getAvailableBags ? this.api.getAvailableBags() : GAME_DATA.CONTAINERS;
    const affordable = (offerPool || []).filter(b => b && b.price <= gold).sort((a, b) => b.cells.length - a.cells.length);
    for (const bag of affordable) {
      let rel = bag.cells.map(p => [...p]);
      for (let rot = 0; rot < 4; rot++) {
        for (let r = 0; r < board.rows; r++) {
          for (let c = 0; c < board.cols; c++) {
            if (board.canPlaceBag(bag, c, r, rel)) return { bag, gx: c, gy: r, relCells: rel };
          }
        }
        const rp = rel.map(([x, y]) => [-y, x]);
        const mx = Math.min(...rp.map(p => p[0])), my = Math.min(...rp.map(p => p[1]));
        rel = rp.map(([x, y]) => [x - mx, y - my]);
      }
    }
    return null;
  }

  findBestMergeBuy() {
    const { board } = this.api;
    const slots = this.api.getShopSlots();
    const gold = this.api.getGold();
    for (let idx = 0; idx < slots.length; idx++) {
      const slot = slots[idx];
      if (!slot || slot.sold || slot.def.price > gold) continue;
      if (!slot.def.isSlime && !slot.def.isMorphGem) continue;
      const fakeSrc = { uid: -1, defId: slot.def.id, def: slot.def, tier: slot.tier || 1, evolvedRecipeId: null };
      for (const target of board.items) {
        const mergeInfo = board.canMergeItems(fakeSrc, target);
        if (mergeInfo) return { slotIndex: idx, target, mergeInfo };
      }
    }
    return null;
  }

  findBestSwallowBuy() {
    const { board } = this.api;
    const slots = this.api.getShopSlots();
    const gold = this.api.getGold();
    const activeSlimes = board.items
      .filter(i => i.def.isSlime && i.def.category === "active")
      .sort((a, b) => (a.swallowed.length - b.swallowed.length) || ((b.volume || 1) - (a.volume || 1)));
    if (activeSlimes.length === 0) return null;

    for (let idx = 0; idx < slots.length; idx++) {
      const slot = slots[idx];
      if (!slot || slot.sold || !slot.def.swallowable || slot.def.price > gold) continue;
      for (const slime of activeSlimes) {
        if (board.canSwallow(slime, slot.def)) return { slotIndex: idx, def: slot.def, slime };
      }
    }
    return null;
  }

  // Estimate resulting pressure (%) for a candidate slime placement so AI balances Pop & Deflate bursts
  estimatePlacementPressure(board, def, fit, shape) {
    if (!def.isSlime) return 0;
    let hardSides = 0;
    let onPressureBag = false;
    const selfSet = new Set(fit.relCells.map(([dx, dy]) => `${fit.gx + dx},${fit.gy + dy}`));
    for (const [dx, dy] of fit.relCells) {
      const cx = fit.gx + dx, cy = fit.gy + dy;
      if (board.grid[cy]?.[cx]?.bagType === "pressure") onPressureBag = true;
      for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + ox, ny = cy + oy;
        if (selfSet.has(`${nx},${ny}`)) continue;
        const outOrLocked = nx < 0 || nx >= board.cols || ny < 0 || ny >= board.rows || !board.grid[ny][nx].unlocked;
        if (outOrLocked) {
          hardSides++;
        } else {
          const nb = board.getItemAtCell(nx, ny);
          if (nb && (!nb.def.isSlime || nb.effectiveRigidity === "rigid")) hardSides++;
        }
      }
    }
    const baseP = (shape.shapePressure || 0) + hardSides * 12 + (onPressureBag ? 30 : 0);
    return Math.min(100, baseP);
  }

  findBestShopBuy() {
    const { board } = this.api;
    const slots = this.api.getShopSlots();
    const gold = this.api.getGold();
    const protectedEmpty = new Set((board.emptyHighlightCells || []).map(([c, r]) => `${c},${r}`));
    const existingHighPressure = board.items.filter(it => it.def.isSlime && (it.pressure || 0) >= 75).length;
    let best = null;

    for (let idx = 0; idx < slots.length; idx++) {
      const slot = slots[idx];
      if (!slot || slot.sold || slot.def.category === "bag" || slot.def.category === "tool") continue;
      if (slot.def.price > gold) continue;
      const def = slot.def;
      if (board.canAddActiveSlime && !board.canAddActiveSlime(def)) continue;

      for (let r = 0; r < board.rows; r++) {
        for (let c = 0; c < board.cols; c++) {
          if (!board.grid[r][c].unlocked || board.getItemAtCell(c, r)) continue;
          const candidates = def.isSlime
            ? (slot.shapeCells && board.findFixedShapePlacements
                ? board.findFixedShapePlacements(slot.shapeCells, c, r)
                : board.findValidSquishPlacements(def.volume || 1, c, r).slice(0, 6))
            : (board.canPlaceCells(c, r, def.cells) ? [{ gx: c, gy: r, relCells: def.cells }] : []);

          for (const fit of candidates) {
            const shape = board.classifyShape(fit.relCells);
            let score = 10 + (def.category === "active" ? 16 : 6) + (def.rarity === "rare" ? 7 : 0);
            if (def.isMorphGem) score += 16;

            // v4.0 Idea A: Physical-Intuition Shape Scoring
            if (shape.type === "beam") score += 14;
            else if (shape.type === "block") score += 13;
            else if (shape.type === "bent") score += 11;
            else if (shape.type === "capsule") score += 6;
            else if (shape.type === "orb") score += 4;

            if (def.baseRigidity === "pudding" || def.baseRigidity === "rigid") score += 10;

            // v4.0 Idea B: Watercolor Color-Bleed Adjacency & Ripple Synergy
            if (def.isSlime) {
              const seenNb = new Set();
              const seenBleed = new Set();
              for (const [dx, dy] of fit.relCells) {
                const cx = fit.gx + dx, cy = fit.gy + dy;
                for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                  const nb = board.getItemAtCell(cx + ox, cy + oy);
                  if (!nb || seenNb.has(nb.uid)) continue;
                  seenNb.add(nb.uid);
                  if (nb.def.isSlime) {
                    // Ripple contact bonus
                    score += nb.def.baseRigidity === "pudding" ? 8 : 3;
                    const react = board.getColorBleedReaction(def.element, nb.def.element);
                    if (react) {
                      const firstTime = !seenBleed.has(react.kind);
                      seenBleed.add(react.kind);
                      if (react.kind === "steam" || react.kind === "superconduct" || react.kind === "prism" || react.kind === "plasma") {
                        score += firstTime ? 18 : 7;
                      } else if (react.kind === "caramel" || react.kind === "overgrowth") {
                        score += firstTime ? 16 : 6;
                      } else {
                        score += firstTime ? 8 : 3;
                      }
                    }
                  }
                }
              }

              // v4.0 Pressure Distribution: 1-2 Pop & Deflate burst slimes are great; avoid whole-board simultaneous nap
              const estP = this.estimatePlacementPressure(board, def, fit, shape);
              if (estP >= 75) {
                score += existingHighPressure < 2 ? 9 : -11;
              } else if (estP >= 35 && estP < 75) {
                score += 7; // Sweet-spot happy + steady DPS without deflating
              } else if (existingHighPressure >= 2) {
                score += 4;
              }
            }

            // Avoid blocking Wind Chime empty-space tiles
            for (const [dx, dy] of fit.relCells) {
              if (protectedEmpty.has(`${fit.gx + dx},${fit.gy + dy}`)) score -= 12;
            }
            if (!best || score > best.score) {
              best = { slotIndex: idx, def, gx: fit.gx, gy: fit.gy, relCells: fit.relCells, score };
            }
          }
        }
      }
    }
    return best;
  }
}

window.AutoTestBot = AutoTestBot;
