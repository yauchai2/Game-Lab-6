// In-Game Chronicle Wiki & Synthesis Compendium (《史萊姆編年史》)
// Dynamically reads GAME_DATA: Items, Morph Gems, Empty-Space, Hero Equipment, Card Pool Levels,
// 7 Synthesis Recipes, Mechanics Encyclopedia, 4 Progressive Modes & 12 Waves + Monsters!

class CodexController {
  constructor(options) {
    this.opts = options || {};
    this.modal = document.getElementById("modal-codex");
    this.body = document.getElementById("codex-body");
    this.tabBtns = Array.from(document.querySelectorAll(".codex-tab-btn"));
    this.activeTab = "items";
    this.itemFilter = "all";
    this.colorFilter = "all";
    this.searchQuery = "";

    this.bindEvents();
  }

  isOpen() {
    return this.modal && !this.modal.classList.contains("hidden");
  }

  open(tab = null) {
    if (!this.modal) return;
    if (tab) this.activeTab = tab;
    this.modal.classList.remove("hidden");
    this.syncTabs();
    this.render();
    if (this.opts.onOpenChange) this.opts.onOpenChange(true);
    SFX.playRotate();
  }

  close() {
    if (!this.modal || this.modal.classList.contains("hidden")) return;
    this.modal.classList.add("hidden");
    if (this.opts.onHideTooltip) this.opts.onHideTooltip();
    if (this.opts.onOpenChange) this.opts.onOpenChange(false);
    SFX.playRotate();
  }

  toggle(tab = null) {
    if (this.isOpen()) this.close();
    else this.open(tab);
  }

  bindEvents() {
    if (!this.modal) return;
    const btnClose = document.getElementById("btn-close-codex");
    if (btnClose) btnClose.addEventListener("click", () => this.close());
    this.modal.addEventListener("click", (e) => {
      if (e.target === this.modal && !document.body.classList.contains("in-camp")) this.close();
    });

    this.tabBtns.forEach(btn => {
      btn.addEventListener("click", () => {
        this.activeTab = btn.dataset.tab || "items";
        SFX.playRotate();
        this.syncTabs();
        this.render();
      });
    });
  }

  syncTabs() {
    this.tabBtns.forEach(btn => btn.classList.toggle("active", btn.dataset.tab === this.activeTab));
  }

  render() {
    if (!this.body) return;
    if (this.activeTab === "items") this.renderItemsTab();
    else if (this.activeTab === "recipes") this.renderRecipesTab();
    else if (this.activeTab === "mechanics") this.renderMechanicsTab();
    else if (this.activeTab === "waves") this.renderWavesTab();
  }

  renderSvg(def) {
    return this.opts.renderMiniPolyominoSVG ? this.opts.renderMiniPolyominoSVG(def) : "";
  }

  renderItemsTab() {
    const filters = [
      { id: "all", label: "全部" },
      { id: "active", label: "主動史萊姆" },
      { id: "support", label: "光環／質變寶石" },
      { id: "item", label: "可吞噬／留白裝備" },
      { id: "tool", label: "手術耗材" },
      { id: "bag", label: "免費掉落背包" },
      { id: "equipment", label: "主角永久裝備" },
      { id: "hero_core", label: "主角與核心" }
    ];
    const colorFams = Object.values(GAME_DATA.COLOR_FAMILIES || {});

    this.body.innerHTML = `
      <div class="codex-toolbar">
        <input id="codex-search" class="codex-search-input" type="text" placeholder="搜尋名稱、色系、對空、光環、裝備或效果關鍵字..." value="${this.escapeHtml(this.searchQuery)}" />
        <div class="codex-filter-pills">
          ${filters.map(f => `<button type="button" class="codex-filter-pill${this.itemFilter === f.id ? " active" : ""}" data-filter="${f.id}">${f.label}</button>`).join("")}
        </div>
        ${(this.itemFilter === "all" || this.itemFilter === "active" || this.itemFilter === "support") && colorFams.length > 0 ? `
        <div class="codex-color-pills">
          <button type="button" class="codex-color-pill${this.colorFilter === "all" ? " active" : ""}" data-color="all">🎨 全部色系</button>
          ${colorFams.map(cf => `<button type="button" class="codex-color-pill${this.colorFilter === cf.id ? " active" : ""}" data-color="${cf.id}">${cf.icon} ${cf.name}</button>`).join("")}
        </div>` : ""}
      </div>
      <div id="codex-items-grid" class="codex-items-grid"></div>
    `;

    const searchInput = this.body.querySelector("#codex-search");
    if (searchInput) {
      searchInput.addEventListener("input", (e) => {
        this.searchQuery = e.target.value.trim().toLowerCase();
        this.renderItemsList();
      });
    }
    this.body.querySelectorAll(".codex-filter-pill").forEach(pill => {
      pill.addEventListener("click", () => {
        this.itemFilter = pill.dataset.filter;
        SFX.playRotate();
        this.renderItemsTab();
      });
    });
    this.body.querySelectorAll(".codex-color-pill").forEach(pill => {
      pill.addEventListener("click", () => {
        this.colorFilter = pill.dataset.color || "all";
        SFX.playRotate();
        this.renderItemsTab();
      });
    });

    this.renderItemsList();
  }

  renderItemsList() {
    const grid = this.body.querySelector("#codex-items-grid");
    if (!grid) return;
    const q = this.searchQuery;

    if (this.itemFilter === "equipment") {
      const owned = this.opts.getOwnedEquipment ? this.opts.getOwnedEquipment() : {};
      const list = Object.values(GAME_DATA.HERO_EQUIPMENT || {}).filter(eq => !q || `${eq.name}${eq.slotLabel}${eq.desc}`.toLowerCase().includes(q));
      grid.innerHTML = list.map(eq => {
        const lv = owned[eq.id] || 0;
        return `
          <div class="codex-card rarity-${eq.rarity}" data-codex-equip="${eq.id}">
            <div class="codex-card-head">
              <div class="codex-avatar" style="background:#f3e5c8">${eq.icon}</div>
              <div class="codex-head-info">
                <div class="codex-title-line">
                  <h4>${eq.name}</h4>
                  <span class="codex-price">${lv > 0 ? `已持有 Lv.${lv}` : "未獲得"}</span>
                </div>
                <div class="codex-badges">
                  <span class="codex-badge badge-hero">部位：${eq.slotLabel}</span>
                  <span class="codex-badge badge-rare">${eq.rarity.toUpperCase()}</span>
                </div>
              </div>
            </div>
            <p class="codex-desc">${eq.desc}</p>
          </div>
        `;
      }).join("") || `<div class="codex-empty">找不到符合的主角裝備。</div>`;
      this.bindCodexHoverDemos(grid);
      return;
    }

    if (this.itemFilter === "hero_core") {
      const heroes = GAME_DATA.HEROES.filter(h => !q || `${h.name}${h.title}${h.boardRule}${h.battleRule}`.toLowerCase().includes(q));
      const cores = GAME_DATA.CORES.filter(c => !q || `${c.name}${c.tag}${c.desc}`.toLowerCase().includes(q));
      grid.innerHTML = [
        ...heroes.map(h => `
          <div class="codex-card" data-codex-hero="${h.id}">
            <div class="codex-card-head">
              <div class="codex-avatar" style="background:${h.color}">${h.icon}</div>
              <div>
                <h4>${h.name}</h4>
                <div class="codex-badges"><span class="codex-badge badge-hero">主角 · ${h.title}</span></div>
              </div>
            </div>
            <p class="codex-desc"><b>棋盤：</b>${h.boardRule}</p>
            <p class="codex-desc"><b>戰場：</b>${h.battleRule}</p>
          </div>
        `),
        ...cores.map(c => `
          <div class="codex-card" data-codex-core="${c.id}">
            <div class="codex-card-head">
              <div class="codex-avatar" style="background:${c.color}">${c.icon}</div>
              <div>
                <h4>${c.name}</h4>
                <div class="codex-badges">
                  <span class="codex-badge badge-core">開局核心 · ${c.tag}</span>
                  <span class="codex-badge">${c.oddsLabel}</span>
                </div>
              </div>
            </div>
            <p class="codex-desc">${c.desc}</p>
          </div>
        `)
      ].join("") || `<div class="codex-empty">找不到符合的主角或核心。</div>`;
      this.bindCodexHoverDemos(grid);
      return;
    }

    const unlockedSet = new Set(this.opts.getUnlockedCards ? this.opts.getUnlockedCards() : []);
    const discoveredShapesSet = new Set(this.opts.getDiscoveredShapes ? this.opts.getDiscoveredShapes() : []);
    const getLv = this.opts.getCardLevel || (() => 1);
    const allEntries = [...Object.values(GAME_DATA.ITEMS), ...GAME_DATA.CONTAINERS];

    const filtered = allEntries.filter(def => {
      if (this.itemFilter !== "all" && def.category !== this.itemFilter) return false;
      if (this.colorFilter !== "all" && def.colorFamily !== this.colorFilter) return false;
      if (!q) return true;
      const cfName = GAME_DATA.COLOR_FAMILIES?.[def.colorFamily]?.name || "";
      return `${def.name} ${def.desc} ${cfName} ${def.element || ""} ${def.category} ${def.baseRigidity || ""}`.toLowerCase().includes(q);
    });

    if (filtered.length === 0) {
      grid.innerHTML = `<div class="codex-empty">找不到符合「${this.escapeHtml(q)}」的物品。</div>`;
      return;
    }

    const rigNames = { pudding: "超軟布丁", rigid: "剛性施壓", jelly: "標準果凍" };
    const catNames = { active: "主動史萊姆", support: "光環／質變", item: "硬質裝備", tool: "手術耗材", bag: "免費掉落背包" };
    const rarityNames = { common: "普通", uncommon: "優良", rare: "稀有", epic: "史詩", mythic: "神話" };

    grid.innerHTML = filtered.map(def => {
      const isLocked = Boolean(def.lockable && !unlockedSet.has(def.id));
      const lv = getLv(def.id);
      const stats = [];
      if (def.damage) stats.push(`傷害 ${def.damage}`);
      if (def.baseHp) stats.push(`血量 ${def.baseHp}`);
      if (def.cooldown) stats.push(`充能 ${def.cooldown}s`);
      if (def.aoe) stats.push(`範圍 ${def.aoe}`);
      if (def.heal) stats.push(`治療 ${def.heal}`);
      if (def.slow) stats.push(`減速 ${Math.round(def.slow * 100)}%`);
      if (def.chains) stats.push(`連鎖 ${def.chains}`);
      if (def.bounces) stats.push(`彈射 ${def.bounces}`);
      if (def.heroAtkBonus) stats.push(`英雄攻 +${def.heroAtkBonus}`);
      if (def.heroShieldStart) stats.push(`開戰護盾 +${def.heroShieldStart}`);

      // A1: Slime Shape Collection Progress (reads state.save.discoveredShapes)
      let morphStrip = "";
      if (def.isSlime && (def.volume || 1) >= 2) {
        const shapeDefs = def.volume >= 4
          ? [
              { type: "block", glyph: "◎", label: "方塊" },
              { type: "beam", glyph: "⟿", label: "長條" },
              { type: "bent", glyph: "✦", label: "曲折" }
            ]
          : def.volume === 3
            ? [
                { type: "beam", glyph: "⟿", label: "長條" },
                { type: "bent", glyph: "✦", label: "曲折" }
              ]
            : [{ type: "capsule", glyph: "••", label: "雙格" }];
        const ownedCount = shapeDefs.filter(s => discoveredShapesSet.has(`${def.id}::${s.type}`)).length;
        morphStrip = `<div class="codex-morph-strip">
          <span style="font-weight:800;color:#7a4b06">形狀收集 ${ownedCount}/${shapeDefs.length}</span>
          ${shapeDefs.map(s => {
            const has = discoveredShapesSet.has(`${def.id}::${s.type}`);
            return `<span style="${has ? "background:#fff3c4;border-color:#d9a438;color:#5c3b16;font-weight:700" : "opacity:0.45"}">${has ? "✓" : "🔒"} ${s.glyph} ${s.label}</span>`;
          }).join("")}
        </div>`;
      }

      return `
        <div class="codex-card rarity-${def.rarity || "common"}" data-codex-item="${def.id}">
          <div class="codex-card-head">
            <div class="codex-svg-box">${this.renderSvg(def)}</div>
            <div class="codex-head-info">
              <div class="codex-title-line">
                <h4>${def.name}${lv > 1 ? ` <small style="color:#b87810">Lv.${lv}</small>` : ""}</h4>
                <span class="codex-price">${def.category === "bag" ? "🎁 免費掉落" : def.unbuyable ? "🌈 奇蹟限定" : `💰 ${def.price}`}</span>
              </div>
              <div class="codex-badges">
                ${def.colorFamily && GAME_DATA.COLOR_FAMILIES?.[def.colorFamily] ? `<span class="codex-badge" style="background:${GAME_DATA.COLOR_FAMILIES[def.colorFamily].bg};color:#3d2817;border-color:${GAME_DATA.COLOR_FAMILIES[def.colorFamily].color}">${GAME_DATA.COLOR_FAMILIES[def.colorFamily].icon} ${GAME_DATA.COLOR_FAMILIES[def.colorFamily].name}</span>` : ""}
                <span class="codex-badge cat-${def.category}">${catNames[def.category] || def.category}</span>
                ${def.rarity ? `<span class="codex-badge">${rarityNames[def.rarity] || def.rarity}</span>` : ""}
                ${def.canHitAir ? `<span class="codex-badge badge-core">🪽 對空+25%</span>` : ""}
                ${def.isMorphGem ? `<span class="codex-badge badge-core">質變寶石</span>` : ""}
                ${def.isEmptyRelic || def.emptySpaceScaling ? `<span class="codex-badge badge-hero">留白空格流</span>` : ""}
                ${def.volume ? `<span class="codex-badge">${def.volume} 格</span>` : ""}
                ${def.baseRigidity ? `<span class="codex-badge">${rigNames[def.baseRigidity] || def.baseRigidity}</span>` : ""}
                ${def.swallowable ? `<span class="codex-badge badge-swallow">可吞噬🫧</span>` : ""}
                ${isLocked ? `<span class="codex-badge badge-boss">${def.isRainbow ? "🌈 苛刻奇蹟解鎖" : "🔒 需抽卡包解鎖"}</span>` : ""}
              </div>
            </div>
          </div>
          ${stats.length > 0 ? `<div class="codex-stats-row">${stats.map(s => `<span>${s}</span>`).join("")}</div>` : ""}
          <p class="codex-desc">${def.desc}</p>
          ${morphStrip}
        </div>
      `;
    }).join("");
    this.bindCodexHoverDemos(grid);
  }

  bindCodexHoverDemos(container) {
    if (!container || !this.opts.onShowTooltip) return;
    const attach = (el, def, stopProp = false) => {
      if (!def) return;
      el.addEventListener("pointerenter", (e) => {
        if (e.pointerType === "touch") return;
        if (stopProp) e.stopPropagation();
        this.opts.onShowTooltip(def, null, e.clientX, e.clientY);
      });
      el.addEventListener("pointermove", (e) => {
        if (e.pointerType === "touch") return;
        if (stopProp) e.stopPropagation();
        this.opts.onShowTooltip(def, null, e.clientX, e.clientY);
      });
      el.addEventListener("pointerleave", (e) => {
        if (stopProp) e.stopPropagation();
        if (this.opts.onHideTooltip) this.opts.onHideTooltip();
      });
    };
    const bagMap = new Map((GAME_DATA.CONTAINERS || []).map(b => [b.id, b]));
    const mechDemoMap = {
      mech_tiered_synthesis: "ui_synthesize",
      mech_squish: "tool_mold",
      mech_color_bleed: "mech_bleed",
      mech_adjacent_auras: "slime_pudding",
      mech_aerial_and_flank: "monster_wind_griffin",
      mech_rainbow_miracle: "slime_rainbow_1",
      mech_pressure_deflate: "mech_pressure",
      mech_diegetic: "item_wind_chime",
      mech_physics: "gem_heavy_kb",
      mech_hardcore: "monster_elite_slime_guard",
      mech_support_gems: "gem_boomerang",
      mech_ailments: "mech_ailments",
      mech_back_and_forth: "ui_rally",
      mech_meta: "mech_growing_board",
      mech_hover_demos: "monster_boss_king_slime"
    };
    const enemyTips = {
      goblin: "輕巧快速的前鋒雜兵，從左右兩側成群湧向我方陣地。",
      bat: "高速空中單位：會飄浮半空並定期俯衝落地；藍／黃／紫對空史萊姆享有 +25% 傷害加成！",
      hornet_sprite: "中型空中單位：盤旋射擊並施放『毒刺俯衝』紅圈，可用重力漩渦或冰凍直接擊墜！",
      wind_griffin: "大型空中精英：輪流施放『雙翼風刃』與『高空俯衝重擊』，閃開俯衝後會露出 1.6 秒落地破綻！",
      shroom_brute: "中型近戰重擊手：蓄力畫出紅圈後施放『孢子重砸』，可點擊草地插旗拉開閃避！",
      knight: "中型鐵盾前排：定期舉盾進入『60% 減傷』防禦姿態，適合以範圍異常或破盾集火。",
      mage: "後排法師：召喚紅色落雷法陣並定期為友軍施加護盾，務必走位避開紅圈！",
      elite_slime_guard: "大型精英衝鋒手：蓄力鎖定直線猛撞！閃開衝撞後會撞牆進入 1.8 秒『💫 破綻暈眩（受擊 +35%）』！",
      golem: "巨型岩石守衛：自帶厚重岩殼護盾！擊破護盾瞬間觸發 1.6 秒『💫 碎甲破綻』任你集火！",
      boss_king_slime: "第 4 波頭目：高高躍起施放『泰山壓頂』紅圈巨砸！點擊草地插旗閃出紅圈後，大王將扁成煎餅暈眩 1.6 秒！",
      boss_dragon: "第 8 / 12 波頭目：掃射熔岩吐息、召喚隕石雨，半血張開龍鱗護盾；破盾後觸發 2.2 秒『💫 破防暈眩』！",
      boss_frost_dragon: "第 12 波雙龍頭目：施放寒霜吐息與冰隕雨，半血張開寒冰龍鱗護盾，破盾可創造 2.2 秒重創窗口！",
      mimic: "會逃跑的寶藏奇遇魔物！在牠溜走前擊破即可爆出大量金幣與免費史萊姆蛋！"
    };

    container.querySelectorAll("[data-codex-item]").forEach(el => {
      const id = el.dataset.codexItem;
      const isNested = Boolean(el.closest("[data-codex-recipe]"));
      attach(el, GAME_DATA.ITEMS[id] || bagMap.get(id), isNested);
    });
    container.querySelectorAll("[data-codex-hero]").forEach(el => {
      attach(el, (GAME_DATA.HEROES || []).find(h => h.id === el.dataset.codexHero));
    });
    container.querySelectorAll("[data-codex-core]").forEach(el => {
      attach(el, (GAME_DATA.CORES || []).find(c => c.id === el.dataset.codexCore));
    });
    container.querySelectorAll("[data-codex-equip]").forEach(el => {
      const eq = (GAME_DATA.HERO_EQUIPMENT || {})[el.dataset.codexEquip];
      if (!eq) return;
      const owned = this.opts.getOwnedEquipment ? this.opts.getOwnedEquipment() : {};
      const lv = owned[eq.id] || 0;
      attach(el, {
        ...eq,
        demoKind: "hud_equip",
        customChips: [`部位：${eq.slotLabel}`, lv > 0 ? `已持有 Lv.${lv}` : "完成冒險／鍛造獲得"]
      });
    });
    container.querySelectorAll("[data-codex-recipe]").forEach(el => {
      const rec = (GAME_DATA.RECIPES || []).find(r => r.id === el.dataset.codexRecipe);
      if (!rec) return;
      const revealed = el.dataset.revealed === "1";
      attach(el, {
        id: rec.id,
        demoKind: rec.method === "swallow" ? "swallow_item" : "recipe_demo",
        name: revealed ? `${rec.icon} ${rec.name}` : "？？？未知進化配方",
        color: rec.color,
        accent: rec.secondColor,
        customChips: [rec.methodLabel, rec.resultTier === 3 ? "👑 3階王族" : "★ 2階進化"],
        desc: revealed ? `${rec.bonusDesc}（${rec.hint}）` : `合成線索：${rec.hint}`
      });
    });
    container.querySelectorAll("[data-codex-mech]").forEach(el => {
      const g = (GAME_DATA.MECHANICS_GUIDE || []).find(x => x.id === el.dataset.codexMech);
      if (!g) return;
      attach(el, {
        id: g.id,
        demoKind: mechDemoMap[g.id] || "generic_pulse",
        name: `${g.icon} ${g.title}`,
        customChips: [g.tag],
        desc: g.summary
      });
    });
    container.querySelectorAll("[data-codex-mode]").forEach(el => {
      const m = (GAME_DATA.MODES || []).find(x => x.id === el.dataset.codexMode);
      if (!m) return;
      attach(el, {
        ...m,
        demoKind: `mode_${m.id}`,
        name: `${m.icon} ${m.name}`,
        customChips: [`共 ${m.maxWaves} 波`, `結晶 ×${m.crystalMult}`],
        desc: `${m.desc}（解鎖：${m.unlockText}）`
      });
    });
    container.querySelectorAll("[data-codex-enemy]").forEach(el => {
      const kind = el.dataset.codexEnemy;
      const e = (GAME_DATA.ENEMIES || {})[kind];
      if (!e) return;
      const chips = [`❤ 生命 ${e.hp}`, `⚔ 攻擊 ${e.dmg}`, `💨 移速 ${e.speed}`];
      if (e.isBoss) chips.unshift("👑 BOSS");
      else if (e.elite) chips.unshift("⭐ 菁英");
      if (e.ranged) chips.push(`🎯 射程 ${e.range}`);
      attach(el, {
        ...e,
        id: kind,
        kind,
        demoKind: `monster_${kind}`,
        customChips: chips,
        desc: enemyTips[kind] || "波次登場魔物，點擊戰場草地插旗靈活走位迎戰！"
      }, true);
    });
  }

  renderRecipesTab() {
    const recipes = GAME_DATA.RECIPES || [];
    const discovered = new Set(this.opts.getDiscoveredRecipes ? this.opts.getDiscoveredRecipes() : []);
    const spoilerOn = this.opts.isSpoilerMode ? this.opts.isSpoilerMode() : false;
    const pct = Math.round((discovered.size / Math.max(1, recipes.length)) * 100);

    this.body.innerHTML = `
      <div class="codex-recipe-header">
        <div class="codex-progress-wrap">
          <div class="codex-progress-text">
            <strong>合成與吞噬圖鑑進度</strong>
            <span>已發現 ${discovered.size} / ${recipes.length} 種進化配方 (${pct}%)</span>
          </div>
          <div class="codex-progress-track"><div class="codex-progress-fill" style="width:${pct}%"></div></div>
        </div>
        <label class="codex-spoiler-toggle">
          <input type="checkbox" id="codex-spoiler-check" ${spoilerOn ? "checked" : ""} />
          <span>顯示全部配方（圖鑑全開）</span>
        </label>
      </div>
      <div class="codex-recipes-list">
        ${recipes.map(r => {
          const isFound = discovered.has(r.id);
          const reveal = isFound || spoilerOn;
          const resolveIng = (id) => {
            if (GAME_DATA.ITEMS[id]) return { type: "item", def: GAME_DATA.ITEMS[id], name: GAME_DATA.ITEMS[id].name };
            const rec = recipes.find(x => x.id === id);
            if (rec) return { type: "recipe", rec, name: rec.name };
            return { type: "raw", name: id };
          };
          const ingA = resolveIng(r.ingredients[0]);
          const ingB = resolveIng(r.ingredients[1]);
          const renderIngNode = (ing) => {
            if (ing.type === "item") {
              const needT2 = r.resultTier === 3 ? " (★2階+)" : "";
              return `<div class="codex-svg-box small">${this.renderSvg(ing.def)}</div><span>${ing.name}${needT2}</span>`;
            }
            if (ing.type === "recipe") {
              return `<div class="recipe-orb" style="width:36px;height:36px;font-size:16px;background:linear-gradient(135deg, ${ing.rec.color}, ${ing.rec.secondColor})">${ing.rec.icon}</div><span>${ing.name}</span>`;
            }
            return `<span>${ing.name}</span>`;
          };
          const tierTag = r.resultTier === 3
            ? `<span class="codex-badge badge-boss">👑 3 階王族</span>`
            : `<span class="codex-badge badge-core">★ 2 階進化</span>`;
          return `
            <div class="codex-recipe-card${isFound ? " discovered" : reveal ? " spoiled" : " locked"}" data-codex-recipe="${r.id}" data-revealed="${reveal ? "1" : "0"}">
              <div class="recipe-top-bar">
                <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
                  ${tierTag}
                  <span class="codex-badge ${r.method === "swallow" ? "badge-swallow" : "badge-fuse"}">${r.methodLabel}</span>
                </div>
                <span class="recipe-status-tag">${isFound ? "✓ 已發現收錄" : reveal ? "👁 編年史預覽" : "🔒 尚未發現"}</span>
              </div>
              <div class="recipe-formula">
                <div class="recipe-node"${ingA.type === "item" ? ` data-codex-item="${ingA.def.id}"` : ""}>${renderIngNode(ingA)}</div>
                <div class="recipe-op">+</div>
                <div class="recipe-node"${ingB.type === "item" ? ` data-codex-item="${ingB.def.id}"` : ""}>${renderIngNode(ingB)}</div>
                <div class="recipe-op">➔</div>
                <div class="recipe-result">
                  <div class="recipe-orb" style="background:linear-gradient(135deg, ${r.color}, ${r.secondColor})">${reveal ? r.icon : "？"}</div>
                  <strong>${reveal ? r.name : "？？？進化史萊姆"}</strong>
                </div>
              </div>
              <div class="recipe-detail">
                ${reveal
                  ? `<div class="recipe-effect"><b>👑 進化效果：</b>${r.bonusDesc}</div>`
                  : `<div class="recipe-effect muted"><b>💡 合成線索：</b>${r.hint}</div>`}
                ${reveal ? `<div class="recipe-hint-sub">觸發方式：${r.hint}</div>` : ""}
              </div>
            </div>
          `;
        }).join("")}
      </div>
    `;

    const chk = this.body.querySelector("#codex-spoiler-check");
    if (chk) {
      chk.addEventListener("change", () => {
        if (this.opts.setSpoilerMode) this.opts.setSpoilerMode(chk.checked);
        SFX.playRotate();
        this.renderRecipesTab();
      });
    }
    this.bindCodexHoverDemos(this.body);
  }

  renderMechanicsTab() {
    const guides = GAME_DATA.MECHANICS_GUIDE || [];
    this.body.innerHTML = `
      <div class="codex-mechanics-grid">
        ${guides.map(g => `
          <div class="codex-mech-card" data-codex-mech="${g.id}">
            <div class="codex-mech-head">
              <span class="codex-mech-icon">${g.icon}</span>
              <div>
                <h4>${g.title}</h4>
                <span class="codex-badge">${g.tag}</span>
              </div>
            </div>
            <p class="codex-desc">${g.summary}</p>
            <ul class="codex-mech-list">${g.details.map(d => `<li>${d}</li>`).join("")}</ul>
          </div>
        `).join("")}
      </div>
    `;
    this.bindCodexHoverDemos(this.body);
  }

  renderWavesTab() {
    const modes = GAME_DATA.MODES || [];
    const waves = GAME_DATA.WAVES || [];
    const enemies = Object.entries(GAME_DATA.ENEMIES || {});

    this.body.innerHTML = `
      <h3 class="codex-subhead">🎮 4 大漸進解鎖模式與勝負規則</h3>
      <div class="codex-waves-grid" style="margin-bottom:16px;">
        ${modes.map(m => `
          <div class="codex-wave-card" data-codex-mode="${m.id}">
            <div class="wave-card-top">
              <strong>${m.icon} ${m.name} (${m.maxWaves} 波)</strong>
              <span class="codex-price">結晶 ×${m.crystalMult}</span>
            </div>
            <p class="codex-desc">${m.desc}</p>
            <div class="recipe-hint-sub">解鎖條件：${m.unlockText}</div>
          </div>
        `).join("")}
      </div>

      <h3 class="codex-subhead">📜 12 波次攻防進程</h3>
      <div class="codex-waves-grid">
        ${waves.map(w => `
          <div class="codex-wave-card type-${w.type}">
            <div class="wave-card-top">
              <strong>${w.title}${w.milestone ? " 🎁" : ""}</strong>
              <span class="codex-price">通關 +${w.reward} 金</span>
            </div>
            <div class="wave-roster">
              ${w.enemies.map(e => {
                const edef = GAME_DATA.ENEMIES[e.kind];
                return `<span class="wave-enemy-pill" data-codex-enemy="${e.kind}">${edef ? edef.name : e.kind} ×${e.count}</span>`;
              }).join("")}
            </div>
          </div>
        `).join("")}
      </div>

      <h3 class="codex-subhead" style="margin-top:16px;">👾 魔物與雙龍數值圖鑑</h3>
      <div class="codex-enemies-grid">
        ${enemies.map(([kind, e]) => `
          <div class="codex-enemy-card${e.isBoss ? " is-boss" : ""}" data-codex-enemy="${kind}">
            <div class="enemy-dot" style="background:${e.color}; border-color:${e.accent}"></div>
            <div class="enemy-info">
              <div class="codex-title-line">
                <h4>${e.name}</h4>
                ${e.isBoss ? `<span class="codex-badge badge-boss">BOSS</span>` : e.elite ? `<span class="codex-badge badge-rare">菁英</span>` : ""}
              </div>
              <div class="codex-stats-row">
                <span>❤ 生命 ${e.hp}</span>
                <span>⚔ 攻擊 ${e.dmg}</span>
                <span>💨 移速 ${e.speed}</span>
                <span>${e.ranged ? `🎯 遠程 (${e.range})` : "🗡 近戰"}</span>
              </div>
            </div>
          </div>
        `).join("")}
      </div>
    `;
    this.bindCodexHoverDemos(this.body);
  }

  escapeHtml(str) {
    return String(str || "").replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[m]));
  }
}

window.CodexController = CodexController;
