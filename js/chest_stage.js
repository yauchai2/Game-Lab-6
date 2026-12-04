// v8.5 Zero-Blocking Storybook Supply Chest Toys (Lives inside #battle-pane, never covers the 7x6 board!)
// 3 Rotating Toys:
//   1. "pinata" (alias "gacha") — 🎪 透明玻璃扭蛋罐 (Poke/crank 3x to POP + 35% Golden Crit + 3 Floating Jelly Bubbles)
//   2. "pot"                    — 🍲 營火奶油湯鍋 (Scoop 1 of 3 floating treats + 1x Add Spice for 2💰 to upgrade broth)
//   3. "mimic"                  — 👅 友善貪食寶箱怪 (3 floating jelly bubbles + Feed 2💰 to swap for fresh loot up to 2x)

class ChestStageController {
  constructor(rootEl, opts = {}) {
    this.root = rootEl;
    this.opts = opts;
    this.active = false;
    this.toyKind = "pinata";
    this.waveNum = 1;
    this.taps = 0;
    this.tapsNeeded = 3;
    this.goldenCrit = false;
    this.goldenPending = false;
    this.opened = false;
    this.swapsLeft = 0;
    this.spiceUsed = false;
    this.picks = [];
  }

  isOpen() {
    return this.active;
  }

  close() {
    this.active = false;
    if (this.root) {
      this.root.classList.add("hidden");
      this.root.innerHTML = "";
    }
    const app = document.getElementById("app");
    if (app) app.classList.remove("chest-open");
    if (this.opts.onHideTooltip) this.opts.onHideTooltip();
    if (this.opts.onResizeNeeded) this.opts.onResizeNeeded();
  }

  open(waveNum, forcedKind = null) {
    if (!this.root) return;
    this.waveNum = waveNum || 1;
    // Pick toy organically by wave & stage (or forced from Debug)
    const stage = this.opts.getUnlockedStage ? this.opts.getUnlockedStage() : 4;
    if (forcedKind) {
      this.toyKind = forcedKind === "gacha" ? "pinata" : forcedKind;
    } else if (stage === 0) {
      this.toyKind = "pinata";
    } else if (waveNum === 4 || waveNum === 7 || waveNum === 11) {
      this.toyKind = "mimic";
    } else if (waveNum === 5 || waveNum === 6 || waveNum === 9) {
      this.toyKind = "pot";
    } else {
      const cycle = ["pinata", "pot", "mimic"];
      this.toyKind = cycle[waveNum % cycle.length];
    }

    this.active = true;
    this.taps = 0;
    this.tapsNeeded = 3;
    this.goldenCrit = false;
    this.goldenPending = this.toyKind === "pinata" && stage >= 1 && Math.random() < 0.35;
    this.opened = this.toyKind !== "pinata"; // pot & mimic reveal their 3 floating treasures right away!
    this.swapsLeft = this.toyKind === "mimic" ? 2 : 0;
    this.spiceUsed = false;
    this.picks = this.rollLootChoices(false);

    const app = document.getElementById("app");
    if (app) app.classList.add("chest-open");
    this.root.classList.remove("hidden");
    this.render();
    if (this.opts.onResizeNeeded) this.opts.onResizeNeeded();
    if (window.SFX) SFX.playBoing(1);
  }

  rollLootChoices(upgraded = false) {
    const pool = this.opts.getLootPool ? this.opts.getLootPool(upgraded) : [];
    const picks = [];
    const used = new Set();
    const rarePool = pool.filter(it => it.rarity === "rare" || it.isMorphGem);

    for (let i = 0; i < 3; i++) {
      let cand = null;
      if (upgraded && i === 0 && rarePool.length > 0) {
        const availRare = rarePool.filter(x => !used.has(x.id));
        if (availRare.length > 0) cand = availRare[Math.floor(Math.random() * availRare.length)];
      }
      if (!cand) {
        const avail = pool.filter(x => !used.has(x.id));
        if (avail.length > 0) cand = avail[Math.floor(Math.random() * avail.length)];
      }
      if (!cand && pool.length > 0) cand = pool[Math.floor(Math.random() * pool.length)];
      if (cand) {
        used.add(cand.id);
        const isShiny = cand.isSlime && (upgraded ? Math.random() < 0.45 : Math.random() < 0.08);
        picks.push({ def: cand, isShiny });
      }
    }
    return picks;
  }

  getToyTitle() {
    if (this.toyKind === "pot") return this.spiceUsed ? "🍲 黃金秘製奶油湯鍋（已加料升級！）" : "🍲 營火奶油湯鍋 · 撈取 1 件戰利品";
    if (this.toyKind === "mimic") return "👅 友善貪食寶箱怪 · 戳破 1 顆氣泡";
    if (!this.opened) {
      if (this.goldenCrit) return "👑 黃金扭蛋爆擊！再連戳 2 下擠出珍品！";
      return `🎪 透明玻璃扭蛋罐 · 連戳 ${Math.max(1, this.tapsNeeded - this.taps)} 下擠爆！`;
    }
    return this.goldenCrit ? "👑 黃金扭蛋大爆發！戳破 1 顆果凍氣泡" : "🫧 扭蛋擠爆！戳破 1 顆果凍氣泡（其餘化作小金幣）";
  }

  renderChestSvg() {
    if (this.toyKind === "pot") {
      return `
        <svg class="toy-hero-svg pot-svg ${this.spiceUsed ? "golden" : ""}" viewBox="0 0 140 112" aria-hidden="true">
          <ellipse cx="70" cy="98" rx="46" ry="10" fill="rgba(68,42,20,0.22)"/>
          <path d="M46 94 L94 94 L88 102 L52 102 Z" fill="#8b5a34"/>
          <path d="M56 92 Q64 72 70 86 Q76 70 84 92 Z" fill="#ff8f3f"/>
          <path d="M62 92 Q70 78 78 92 Z" fill="#ffe169"/>
          <ellipse cx="70" cy="64" rx="42" ry="30" fill="#593f2e" stroke="#3c271a" stroke-width="3"/>
          <ellipse cx="70" cy="44" rx="38" ry="12" fill="${this.spiceUsed ? "#ffe066" : "#fff1c2"}" stroke="#3c271a" stroke-width="2.5"/>
          <circle cx="56" cy="44" r="4" fill="#fffdf5" opacity="0.8"/>
          <circle cx="76" cy="40" r="5" fill="#fffdf5" opacity="0.8"/>
          <circle cx="88" cy="46" r="3" fill="#fffdf5" opacity="0.8"/>
          <path d="M26 52 Q16 54 20 66 Q24 72 31 66" fill="none" stroke="#3c271a" stroke-width="4" stroke-linecap="round"/>
          <path d="M114 52 Q124 54 120 66 Q116 72 109 66" fill="none" stroke="#3c271a" stroke-width="4" stroke-linecap="round"/>
          <path d="M84 36 L112 10" stroke="#9e673b" stroke-width="6" stroke-linecap="round"/>
          <ellipse cx="82" cy="39" rx="9" ry="5" fill="#b87c4b" stroke="#5c3a1e" stroke-width="2"/>
        </svg>`;
    }
    if (this.toyKind === "mimic") {
      return `
        <svg class="toy-hero-svg mimic-svg" viewBox="0 0 140 112" aria-hidden="true">
          <ellipse cx="70" cy="100" rx="46" ry="9" fill="rgba(68,42,20,0.22)"/>
          <rect x="30" y="54" width="80" height="42" rx="12" fill="#a86d3d" stroke="#543318" stroke-width="3"/>
          <rect x="30" y="54" width="80" height="10" rx="4" fill="#e8b84b" stroke="#543318" stroke-width="2"/>
          <path d="M26 54 Q30 18 70 16 Q110 18 114 44 L26 54 Z" fill="#c7854b" stroke="#543318" stroke-width="3"/>
          <ellipse cx="56" cy="34" rx="10" ry="11" fill="#fff" stroke="#4a2e19" stroke-width="2"/>
          <circle cx="58" cy="34" r="5" fill="#3a2314"/>
          <ellipse cx="84" cy="32" rx="10" ry="11" fill="#fff" stroke="#4a2e19" stroke-width="2"/>
          <circle cx="82" cy="32" r="5" fill="#3a2314"/>
          <path d="M72 54 Q96 52 94 74 Q82 86 70 68 Z" fill="#f58290" stroke="#9e394a" stroke-width="2.5"/>
          <path d="M78 60 Q85 66 84 74" fill="none" stroke="#c95163" stroke-width="2" stroke-linecap="round"/>
          <ellipse cx="48" cy="76" rx="7" ry="4" fill="#f28c8c" opacity="0.65"/>
          <ellipse cx="92" cy="76" rx="7" ry="4" fill="#f28c8c" opacity="0.65"/>
          <path d="M58 78 Q70 88 82 78" fill="none" stroke="#4a2e19" stroke-width="3" stroke-linecap="round"/>
        </svg>`;
    }
    // 🎪 Transparent Glass Gacha Jar (Poke 3x to rattle capsules, spin gold crank & POP!)
    const openCls = this.opened ? "open" : "";
    const rattleY = this.opened ? -4 : -this.taps * 3.5;
    const rattleRot = this.opened ? 0 : (this.taps % 2 === 1 ? -6 : (this.taps > 0 ? 6 : 0));
    const crankRot = this.opened ? 150 : this.taps * 48;
    const lidTransform = this.opened
      ? "translate(10,-16) rotate(22 70 20)"
      : (this.taps > 0 ? `translate(0,${-this.taps * 2.2}) rotate(${rattleRot * 0.6} 70 20)` : "");
    const crown = this.goldenCrit
      ? `<path d="M52 15 L48 2 L61 10 L70 -1 L79 10 L92 2 L88 15 Z" fill="#ffd447" stroke="#8a5a14" stroke-width="2.2"/>`
      : "";
    const rimColor = this.goldenCrit ? "#f2b830" : "#966039";
    const woodBase = this.goldenCrit ? "#c98b24" : "#8f5936";
    const woodDark = this.goldenCrit ? "#754c0d" : "#4f2f1a";
    const glassFill = this.goldenCrit ? "rgba(255,244,196,0.52)" : "rgba(218,247,255,0.52)";
    const capsules = this.opened
      ? `
        <g opacity="0.55">
          <circle cx="54" cy="64" r="9.5" fill="#9ce6a8" stroke="#4f7a58" stroke-width="1.8"/>
          <circle cx="76" cy="66" r="9.5" fill="#d9a6ff" stroke="#6c4b8a" stroke-width="1.8"/>
        </g>`
      : `
        <g transform="translate(0,${rattleY}) rotate(${rattleRot} 66 52)">
          <!-- Orange Slime Capsule -->
          <circle cx="56" cy="40" r="11.5" fill="#ff9d7a" stroke="#7d4430" stroke-width="1.8"/>
          <path d="M45 40 A11.5 11.5 0 0 1 67 40 Z" fill="rgba(255,255,255,0.42)"/>
          <circle cx="53" cy="42" r="1.5" fill="#4a2819"/><circle cx="59" cy="42" r="1.5" fill="#4a2819"/>
          <!-- Golden Yellow Slime Capsule -->
          <circle cx="76" cy="43" r="11.5" fill="#ffe070" stroke="#8a681c" stroke-width="1.8"/>
          <path d="M65 43 A11.5 11.5 0 0 1 87 43 Z" fill="rgba(255,255,255,0.45)"/>
          <circle cx="73" cy="45" r="1.5" fill="#4a2819"/><circle cx="79" cy="45" r="1.5" fill="#4a2819"/>
          <!-- Sky Blue Capsule -->
          <circle cx="88" cy="57" r="10.5" fill="#9ee2ff" stroke="#3c6e8a" stroke-width="1.8"/>
          <path d="M78 57 A10.5 10.5 0 0 1 98 57 Z" fill="rgba(255,255,255,0.45)"/>
          <circle cx="85" cy="59" r="1.4" fill="#2d4859"/><circle cx="91" cy="59" r="1.4" fill="#2d4859"/>
          <!-- Lavender Purple Capsule -->
          <circle cx="48" cy="58" r="11" fill="#d5a6ff" stroke="#634085" stroke-width="1.8"/>
          <path d="M37 58 A11 11 0 0 1 59 58 Z" fill="rgba(255,255,255,0.42)"/>
          <circle cx="45" cy="60" r="1.5" fill="#3a234f"/><circle cx="51" cy="60" r="1.5" fill="#3a234f"/>
          <!-- Mint Green Capsule -->
          <circle cx="67" cy="63" r="11.5" fill="#9ce8a8" stroke="#3b7546" stroke-width="1.8"/>
          <path d="M56 63 A11.5 11.5 0 0 1 78 63 Z" fill="rgba(255,255,255,0.42)"/>
          <circle cx="64" cy="65" r="1.5" fill="#264a2d"/><circle cx="70" cy="65" r="1.5" fill="#264a2d"/>
        </g>`;
    return `
      <svg class="toy-hero-svg pinata-svg gacha-jar-svg ${openCls} ${this.goldenCrit ? "golden" : ""}" viewBox="0 0 156 126" aria-hidden="true">
        <ellipse cx="68" cy="116" rx="46" ry="8.5" fill="rgba(68,42,20,0.22)"/>
        <!-- Hand-Crank Brass Handle (spins on each poke!) -->
        <g transform="rotate(${crankRot} 108 92)">
          <rect x="104" y="88" width="16" height="8" rx="4" fill="#f0c446" stroke="#6e4a12" stroke-width="2.2"/>
          <path d="M116 92 L124 72 L138 74" fill="none" stroke="#f0c446" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M116 92 L124 72 L138 74" fill="none" stroke="#6e4a12" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          <rect x="128" y="67" width="18" height="12" rx="5" fill="#9e6338" stroke="#4f2f1a" stroke-width="2.2"/>
        </g>
        <!-- Sculpted Wooden Pedestal Base -->
        <path d="M36 78 L100 78 L110 108 Q68 118 26 108 Z" fill="${woodBase}" stroke="${woodDark}" stroke-width="2.8" stroke-linejoin="round"/>
        <ellipse cx="68" cy="79" rx="34" ry="8" fill="${rimColor}" stroke="${woodDark}" stroke-width="2.4"/>
        <!-- Brass Coin Plate & Glowing Dispenser Chute -->
        <rect x="57" y="84" width="22" height="7" rx="3.5" fill="#ffd966" stroke="#6e4a12" stroke-width="2"/>
        <path d="M51 94 L85 94 L88 112 L48 112 Z" fill="#4f2f1a" stroke="#2e1a0e" stroke-width="2"/>
        <ellipse cx="68" cy="105" rx="13" ry="8" fill="${this.opened ? "#ffe680" : "#6b4328"}" opacity="${this.opened ? "0.95" : "0.75"}"/>
        ${this.opened ? `<circle cx="38" cy="111" r="9.5" fill="#9ee2ff" stroke="#4f7a8a" stroke-width="2"/><path d="M29 111 A9.5 9.5 0 0 1 47 111 Z" fill="#fff6d6" opacity="0.7"/>` : ""}
        <!-- Translucent Glass Dome Globe -->
        <circle cx="68" cy="49" r="35" fill="${glassFill}" stroke="#6ca6ba" stroke-width="2.8"/>
        ${capsules}
        <!-- Glossy Curved Glass Specular Highlight -->
        <path d="M43 37 A28 28 0 0 1 65 21" fill="none" stroke="rgba(255,255,255,0.82)" stroke-width="4.5" stroke-linecap="round"/>
        <circle cx="40" cy="45" r="2.6" fill="rgba(255,255,255,0.8)"/>
        <!-- Wooden Jar Lid + Knob (pops open on poke #3!) -->
        <g transform="${lidTransform}">
          <ellipse cx="68" cy="18" rx="23" ry="6.5" fill="${rimColor}" stroke="${woodDark}" stroke-width="2.6"/>
          <circle cx="68" cy="11" r="5.5" fill="#b87b4b" stroke="${woodDark}" stroke-width="2.2"/>
          ${crown}
        </g>
        ${this.taps > 0 && !this.opened ? `
          <path d="M22 38 Q18 49 23 60" fill="none" stroke="#fff4d6" stroke-width="2.6" stroke-linecap="round"/>
          <path d="M114 38 Q118 49 113 60" fill="none" stroke="#fff4d6" stroke-width="2.6" stroke-linecap="round"/>` : ""}
      </svg>`;
  }

  render() {
    if (!this.root || !this.active) return;
    const gold = this.opts.getGold ? this.opts.getGold() : 0;

    let actionHtml = "";
    if (this.toyKind === "pot" && !this.spiceUsed) {
      actionHtml = `<button type="button" class="toy-side-btn ${gold < 2 ? "disabled" : ""}" id="toy-action-spice">🌶️ 加香料升級 (2💰)</button>`;
    } else if (this.toyKind === "mimic" && this.swapsLeft > 0) {
      actionHtml = `<button type="button" class="toy-side-btn ${gold < 2 ? "disabled" : ""}" id="toy-action-swap">🪙 餵 2💰 換貨 (${this.swapsLeft})</button>`;
    }

    let bubblesHtml = "";
    if (this.opened) {
      bubblesHtml = `<div class="toy-bubbles-row">` + this.picks.map((entry, idx) => {
        const def = entry.def;
        const preview = this.opts.renderMiniPolyominoSVG ? this.opts.renderMiniPolyominoSVG(def) : "🎁";
        const rarityCls = entry.isShiny ? "shiny" : (def.rarity || "common");
        return `
          <button type="button" class="jelly-bubble rarity-${rarityCls}" data-pick-idx="${idx}">
            <div class="jelly-bubble-shine"></div>
            <div class="jelly-bubble-preview">${preview}</div>
            <span class="jelly-bubble-name">${entry.isShiny ? "✨ " : ""}${def.name}</span>
          </button>`;
      }).join("") + `</div>`;
    } else {
      const pips = Array.from({ length: this.tapsNeeded }, (_, i) =>
        `<span class="tap-pip ${i < this.taps ? "lit" : ""}"></span>`
      ).join("");
      bubblesHtml = `<div class="toy-tap-prompt"><div class="tap-pips">${pips}</div><small>👆 連戳扭蛋罐擠爆！</small></div>`;
    }

    this.root.innerHTML = `
      <div class="chest-stage-inner">
        <div class="chest-stage-top">
          <span class="chest-stage-pill">${this.getToyTitle()}</span>
          <button type="button" class="chest-skip-btn" id="toy-skip-btn">改領 +2💰</button>
        </div>
        ${bubblesHtml}
        <div class="toy-center-row">
          <button type="button" class="toy-actor-btn ${this.opened ? "opened" : "clickable"}" id="toy-actor-btn" aria-label="互動寶箱">
            ${this.renderChestSvg()}
          </button>
          ${actionHtml}
        </div>
      </div>
    `;

    const attachToyHover = (el, def) => {
      if (!el || !this.opts.onShowTooltip) return;
      el.addEventListener("pointerenter", (e) => {
        if (e.pointerType === "touch") return;
        this.opts.onShowTooltip(def, false, e.clientX, e.clientY);
      });
      el.addEventListener("pointermove", (e) => {
        if (e.pointerType === "touch") return;
        this.opts.onShowTooltip(def, false, e.clientX, e.clientY);
      });
      el.addEventListener("pointerleave", () => {
        if (this.opts.onHideTooltip) this.opts.onHideTooltip();
      });
    };

    // Bind actor poke (for Pinata chest) + hover info on all 3 toys
    const actorBtn = this.root.querySelector("#toy-actor-btn");
    if (actorBtn) {
      const toyDef = this.toyKind === "pot"
        ? {
            demoKind: "hud_chest_toy",
            icon: "🍲",
            name: "🍲 營火奶油湯鍋",
            customChips: [this.spiceUsed ? "✨ 已升級黃金湯底" : "可加料升級"],
            desc: "從上方 3 顆浮動氣泡挑選 1 件戰利品帶走；也可先花 2 金幣加香料將湯底升級為高稀有池！"
          }
        : this.toyKind === "mimic"
          ? {
              demoKind: "hud_chest_toy",
              icon: "👅",
              name: "👅 友善貪食寶箱怪",
              customChips: [`剩餘換貨 ${this.swapsLeft} 次`],
              desc: "不合心意嗎？餵牠 2 金幣就能吐出一批全新的高稀有氣泡戰利品（每場最多換貨 2 次）！"
            }
          : {
              demoKind: "hud_chest_toy",
              icon: "🎪",
              name: "🎪 透明玻璃扭蛋罐",
              customChips: [this.opened ? "已擠爆開獎" : `還需連戳 ${Math.max(1, this.tapsNeeded - this.taps)} 下`, "35% 黃金爆擊"],
              desc: "連續戳 3 下搖晃扭蛋罐擠爆開獎！第 3 下有 35% 機率觸發「👑 黃金扭蛋爆擊」直接升級珍品池！"
            };
      attachToyHover(actorBtn, toyDef);
      if (this.toyKind === "pinata" && !this.opened) {
        actorBtn.addEventListener("click", () => {
          if (this.opts.onHideTooltip) this.opts.onHideTooltip();
          this.onPokePinata(actorBtn);
        });
      }
    }

    // Bind bubble picks + hover tooltips
    this.root.querySelectorAll(".jelly-bubble").forEach(btn => {
      const idx = Number(btn.dataset.pickIdx);
      const entry = this.picks[idx];
      if (!entry) return;
      btn.addEventListener("pointerenter", (e) => {
        if (e.pointerType === "touch") return;
        if (this.opts.onShowTooltip) this.opts.onShowTooltip(entry.def, entry.isShiny, e.clientX, e.clientY);
      });
      btn.addEventListener("pointermove", (e) => {
        if (e.pointerType === "touch") return;
        if (this.opts.onShowTooltip) this.opts.onShowTooltip(entry.def, entry.isShiny, e.clientX, e.clientY);
      });
      btn.addEventListener("pointerleave", () => {
        if (this.opts.onHideTooltip) this.opts.onHideTooltip();
      });
      btn.addEventListener("click", () => this.onPickBubble(idx, btn));
    });

    // Bind Spice Upgrade (Campfire Pot)
    const spiceBtn = this.root.querySelector("#toy-action-spice");
    if (spiceBtn) {
      attachToyHover(spiceBtn, {
        demoKind: "hud_chest_toy",
        icon: "🌶️",
        name: "🌶️ 加香料升級湯底 (2💰)",
        customChips: ["必含稀有／質變寶石", "45% 閃光機率"],
        desc: "投入秘製香料讓奶油湯鍋變身黃金鍋！立即重骰 3 顆氣泡並大幅拉升稀有與閃光機率。"
      });
      spiceBtn.addEventListener("click", () => {
        if (this.opts.onHideTooltip) this.opts.onHideTooltip();
        if (!this.opts.spendGold || !this.opts.spendGold(2)) {
          if (window.SFX) SFX.playShiver();
          return;
        }
        this.spiceUsed = true;
        this.picks = this.rollLootChoices(true);
        if (window.SFX) (SFX.playChestUpgrade ? SFX.playChestUpgrade() : SFX.playSynthesize());
        this.render();
      });
    }

    // Bind Mimic Feed-to-Swap
    const swapBtn = this.root.querySelector("#toy-action-swap");
    if (swapBtn) {
      attachToyHover(swapBtn, {
        demoKind: "hud_chest_toy",
        icon: "🪙",
        name: "🪙 餵食 2💰 換一批寶物",
        customChips: [`剩餘 ${this.swapsLeft} 次`, "提升稀有率"],
        desc: "餵食 2 金幣讓友善寶箱怪吞回目前氣泡，立刻吐出 3 顆更稀有的全新戰利品！"
      });
      swapBtn.addEventListener("click", () => {
        if (this.opts.onHideTooltip) this.opts.onHideTooltip();
        if (this.swapsLeft <= 0 || !this.opts.spendGold || !this.opts.spendGold(2)) {
          if (window.SFX) SFX.playShiver();
          return;
        }
        this.swapsLeft--;
        this.picks = this.rollLootChoices(true);
        if (window.SFX) SFX.playSwallow();
        this.render();
      });
    }

    // Bind Skip for +2 Gold
    const skipBtn = this.root.querySelector("#toy-skip-btn");
    if (skipBtn) {
      attachToyHover(skipBtn, {
        demoKind: "hud_gold",
        name: "💰 改領 +2 金幣",
        customChips: ["放棄本次選品", "立即 +2💰"],
        desc: "若氣泡內沒有想要的棋子，可改領 +2 金幣直接存錢，留待下次重抽或合成進化！"
      });
      skipBtn.addEventListener("click", () => {
        if (this.opts.onHideTooltip) this.opts.onHideTooltip();
        if (this.opts.onSkipGold) this.opts.onSkipGold(2);
        this.close();
      });
    }
  }

  onPokePinata(actorBtn) {
    this.taps++;
    if (actorBtn) {
      actorBtn.classList.remove("squish-hit");
      void actorBtn.offsetWidth;
      actorBtn.classList.add("squish-hit");
    }
    if (this.taps >= this.tapsNeeded) {
      if (this.goldenPending && !this.goldenCrit) {
        // ✨ GOLDEN HICCUP CRIT! Upgrade chest & ask for 2 more pokes!
        this.goldenCrit = true;
        this.goldenPending = false;
        this.taps = 0;
        this.tapsNeeded = 2;
        this.picks = this.rollLootChoices(true);
        if (window.SFX) (SFX.playChestUpgrade ? SFX.playChestUpgrade() : SFX.playSynthesize());
        this.render();
        return;
      }
      // 💥 POP OPEN!
      this.opened = true;
      if (window.SFX) (SFX.playChestBurst ? SFX.playChestBurst() : SFX.playSynthesize());
      this.render();
      return;
    }
    if (window.SFX) (SFX.playChestTap ? SFX.playChestTap(this.taps) : SFX.playBoing(1 + this.taps * 0.25));
    this.render();
  }

  onPickBubble(idx, btnEl = null) {
    const chosen = this.picks[idx];
    if (!chosen) return;
    if (this.opts.onHideTooltip) this.opts.onHideTooltip();
    const originRect = btnEl && btnEl.getBoundingClientRect ? btnEl.getBoundingClientRect() : null;
    const bonusGold = Math.max(0, this.picks.length - 1);
    const spareCoins = Math.min(1, bonusGold); // Keep economy scarce: unpicked bubbles pop into +1💰 tidy consolation coin!
    if (this.opts.onClaim) this.opts.onClaim(chosen, spareCoins, originRect);
    this.close();
  }
}

window.ChestStageController = ChestStageController;
