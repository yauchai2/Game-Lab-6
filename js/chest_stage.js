// v8.0 Zero-Blocking Storybook Supply Chest Toys (Lives inside #battle-pane, never covers the 7x6 board!)
// 3 Rotating Toys:
//   1. "pinata" — 🧸 活體果凍寶箱 (Poke 3x to POP + 35% Golden Hiccup Crit + 3 Floating Jelly Bubbles)
//   2. "pot"    — 🍲 營火奶油湯鍋 (Scoop 1 of 3 floating treats + 1x Add Spice for 2💰 to upgrade broth)
//   3. "mimic"  — 👅 友善貪食寶箱怪 (3 floating jelly bubbles + Feed 2💰 to swap for fresh loot up to 2x)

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
      this.toyKind = forcedKind;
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
      if (this.goldenCrit) return "👑 黃金打嗝升級！再狂戳 2 下爆出珍品！";
      return `🧸 活體果凍寶箱 · 連戳 ${Math.max(1, this.tapsNeeded - this.taps)} 下拍開！`;
    }
    return this.goldenCrit ? "👑 皇冠金箱大爆發！戳破 1 顆果凍氣泡" : "🫧 戳破 1 顆果凍氣泡（其餘化作小金幣）";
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
    // Pinata Living Squishy Chest
    const openCls = this.opened ? "open" : "";
    const crown = this.goldenCrit
      ? `<path d="M48 22 L44 6 L59 15 L70 2 L81 15 L96 6 L92 22 Z" fill="#ffd447" stroke="#8a5a14" stroke-width="2.5"/>`
      : "";
    const lidTransform = this.opened ? "translate(0,-14) rotate(-14 30 50)" : (this.taps > 0 ? `translate(0,${-this.taps * 2})` : "");
    const eyes = this.taps >= 2 && !this.opened
      ? `<path d="M48 56 L58 61 L48 66 M92 56 L82 61 L92 66" fill="none" stroke="#4a2e19" stroke-width="3.2" stroke-linecap="round"/>`
      : `<circle cx="54" cy="62" r="7.5" fill="#fff" stroke="#4a2e19" stroke-width="2"/><circle cx="55" cy="62" r="3.6" fill="#3a2314"/>
         <circle cx="86" cy="62" r="7.5" fill="#fff" stroke="#4a2e19" stroke-width="2"/><circle cx="85" cy="62" r="3.6" fill="#3a2314"/>`;
    return `
      <svg class="toy-hero-svg pinata-svg ${openCls} ${this.goldenCrit ? "golden" : ""}" viewBox="0 0 140 112" aria-hidden="true">
        <ellipse cx="70" cy="100" rx="46" ry="9" fill="rgba(68,42,20,0.22)"/>
        ${this.opened ? `<ellipse cx="70" cy="54" rx="34" ry="14" fill="#ffe680" opacity="0.85"/>` : ""}
        <rect x="28" y="50" width="84" height="46" rx="14" fill="${this.goldenCrit ? "#e8a832" : "#b57742"}" stroke="#543318" stroke-width="3"/>
        <rect x="28" y="50" width="84" height="10" rx="4" fill="#ffd966" stroke="#543318" stroke-width="2"/>
        <g transform="${lidTransform}">
          <path d="M24 50 Q28 20 70 20 Q112 20 116 50 Z" fill="${this.goldenCrit ? "#f7c443" : "#cc8b4e"}" stroke="#543318" stroke-width="3"/>
          <rect x="61" y="42" width="18" height="16" rx="5" fill="#ffe066" stroke="#543318" stroke-width="2.5"/>
          ${crown}
        </g>
        ${eyes}
        <ellipse cx="42" cy="74" rx="7" ry="4" fill="#f27a7a" opacity="0.65"/>
        <ellipse cx="98" cy="74" rx="7" ry="4" fill="#f27a7a" opacity="0.65"/>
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
      bubblesHtml = `<div class="toy-tap-prompt"><div class="tap-pips">${pips}</div><small>👆 點擊寶箱拍開！</small></div>`;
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

    // Bind actor poke (for Pinata chest)
    const actorBtn = this.root.querySelector("#toy-actor-btn");
    if (actorBtn && this.toyKind === "pinata" && !this.opened) {
      actorBtn.addEventListener("click", () => this.onPokePinata(actorBtn));
    }

    // Bind bubble picks + hover tooltips
    this.root.querySelectorAll(".jelly-bubble").forEach(btn => {
      const idx = Number(btn.dataset.pickIdx);
      const entry = this.picks[idx];
      if (!entry) return;
      btn.addEventListener("pointerenter", (e) => {
        if (this.opts.onShowTooltip) this.opts.onShowTooltip(entry.def, entry.isShiny, e.clientX, e.clientY);
      });
      btn.addEventListener("pointermove", (e) => {
        if (this.opts.onShowTooltip) this.opts.onShowTooltip(entry.def, entry.isShiny, e.clientX, e.clientY);
      });
      btn.addEventListener("pointerleave", () => {
        if (this.opts.onHideTooltip) this.opts.onHideTooltip();
      });
      btn.addEventListener("click", () => this.onPickBubble(idx));
    });

    // Bind Spice Upgrade (Campfire Pot)
    const spiceBtn = this.root.querySelector("#toy-action-spice");
    if (spiceBtn) {
      spiceBtn.addEventListener("click", () => {
        if (!this.opts.spendGold || !this.opts.spendGold(2)) {
          if (window.SFX) SFX.playShiver();
          return;
        }
        this.spiceUsed = true;
        this.picks = this.rollLootChoices(true);
        if (window.SFX) SFX.playSynthesize();
        this.render();
      });
    }

    // Bind Mimic Feed-to-Swap
    const swapBtn = this.root.querySelector("#toy-action-swap");
    if (swapBtn) {
      swapBtn.addEventListener("click", () => {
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
      skipBtn.addEventListener("click", () => {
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
        if (window.SFX) SFX.playSynthesize();
        this.render();
        return;
      }
      // 💥 POP OPEN!
      this.opened = true;
      if (window.SFX) SFX.playSynthesize();
      this.render();
      return;
    }
    if (window.SFX) SFX.playBoing(1 + this.taps * 0.25);
    this.render();
  }

  onPickBubble(idx) {
    const chosen = this.picks[idx];
    if (!chosen) return;
    if (this.opts.onHideTooltip) this.opts.onHideTooltip();
    const bonusGold = Math.max(0, this.picks.length - 1); // Other 2 bubbles pop into +1💰 each (+2💰 total, or +1💰)
    const spareCoins = Math.min(1, bonusGold); // Keep economy scarce: unpicked bubbles pop into +1💰 tidy consolation coin!
    if (this.opts.onClaim) this.opts.onClaim(chosen, spareCoins);
    this.close();
  }
}

window.ChestStageController = ChestStageController;
