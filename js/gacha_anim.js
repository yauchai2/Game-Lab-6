// Greybox Gacha & Drop Reveal Animator (v10.0)
// Provides tactile, skippable storybook animations for Booster Packs, Equipment Forging,
// Mythic Rainbow Miracle Eggs, and non-blocking in-run Rare/Epic/Bag drop flashes!

class GachaAnimator {
  constructor() {
    this.overlay = null;
    this.rafId = null;
    this.activeState = null;
    this.flashTimer = null;
  }

  ensureOverlay() {
    if (this.overlay) return this.overlay;
    let el = document.getElementById("gacha-reveal-overlay");
    if (!el) {
      el = document.createElement("div");
      el.id = "gacha-reveal-overlay";
      el.className = "gacha-reveal-overlay hidden";
      document.body.appendChild(el);
    }
    this.overlay = el;
    return el;
  }

  getRarityStyle(rarity) {
    const map = {
      common:   { label: "普通", color: "#b09878", glow: "rgba(232, 206, 162, 0.72)", rays: "#f7e6c4" },
      uncommon: { label: "優良", color: "#5cb866", glow: "rgba(116, 214, 126, 0.78)", rays: "#baf5c0" },
      rare:     { label: "稀有", color: "#4da2e8", glow: "rgba(92, 184, 242, 0.85)", rays: "#bce6ff" },
      epic:     { label: "史詩", color: "#a564e8", glow: "rgba(182, 110, 248, 0.9)", rays: "#e6c7ff" },
      mythic:   { label: "神話・極稀有", color: "#ff66b2", glow: "rgba(255, 130, 210, 0.95)", rays: "rainbow" }
    };
    return map[rarity] || map.common;
  }

  stop() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.activeState = null;
    if (this.overlay) {
      this.overlay.classList.add("hidden");
      this.overlay.innerHTML = "";
    }
  }

  // Play full greybox gacha reveal modal (Pack / Forge / Mythic Rainbow Egg)
  playReveal(opts = {}) {
    const {
      kind = "pack", // "pack" | "forge" | "rainbow"
      title = "獲得新卡片！",
      subtitle = "",
      rarity = "rare",
      badgeText = "",
      icon = "🎁",
      previewHtml = "",
      onDone = null
    } = opts;

    const ov = this.ensureOverlay();
    this.stop();

    const rStyle = this.getRarityStyle(rarity);
    const closedEmoji = kind === "forge" ? "⚒️" : kind === "rainbow" ? "🌈🥚" : "🎴";
    const closedHint = kind === "forge" ? "鍛造敲擊中..." : kind === "rainbow" ? "奇蹟彩蛋孵化中..." : "卡包開啟中...";

    ov.innerHTML = `
      <div class="gacha-stage rarity-${rarity}">
        <canvas class="gacha-fx-canvas" width="380" height="380"></canvas>
        <div class="gacha-closed-box">
          <div class="gacha-closed-emoji">${closedEmoji}</div>
          <div class="gacha-closed-label">${closedHint}</div>
          <small class="gacha-skip-hint">點擊任意處跳過動畫</small>
        </div>
        <div class="gacha-card-reveal hidden">
          <div class="gacha-rarity-ribbon" style="background:${rStyle.color}">${rStyle.label}${badgeText ? ` · ${badgeText}` : ""}</div>
          <div class="gacha-card-art">${previewHtml || `<div class="gacha-big-emoji">${icon}</div>`}</div>
          <h3 class="gacha-card-title">${title}</h3>
          ${subtitle ? `<p class="gacha-card-sub">${subtitle}</p>` : ""}
          <button type="button" class="btn btn-gold gacha-confirm-btn">✨ 收下並繼續</button>
        </div>
      </div>
    `;
    ov.classList.remove("hidden");

    const fxCanvas = ov.querySelector(".gacha-fx-canvas");
    const fxCtx = fxCanvas ? fxCanvas.getContext("2d") : null;
    const closedBox = ov.querySelector(".gacha-closed-box");
    const revealCard = ov.querySelector(".gacha-card-reveal");
    const confirmBtn = ov.querySelector(".gacha-confirm-btn");

    const state = {
      start: performance.now(),
      phase: "charge", // "charge" -> "revealed"
      burstAt: kind === "rainbow" ? 950 : 620,
      particles: [],
      doneCalled: false
    };
    this.activeState = state;

    if (typeof SFX !== "undefined") {
      if (SFX.playChestTap) SFX.playChestTap(1);
      else if (SFX.playRotate) SFX.playRotate();
    }

    const triggerReveal = () => {
      if (state.phase === "revealed") return;
      state.phase = "revealed";
      if (closedBox) closedBox.classList.add("hidden");
      if (revealCard) {
        revealCard.classList.remove("hidden");
        revealCard.classList.add("pop-in");
      }
      // Spawn celebration burst particles
      const count = rarity === "mythic" ? 36 : rarity === "epic" ? 24 : 16;
      const rainbowCols = ["#ff6b9d", "#ffd166", "#66e0a3", "#5ec4ff", "#b88cff"];
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + Math.random() * 0.25;
        const spd = 85 + Math.random() * 145;
        state.particles.push({
          x: 190, y: 190,
          vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
          size: 4 + Math.random() * 5,
          color: rStyle.rays === "rainbow" ? rainbowCols[i % rainbowCols.length] : (i % 2 === 0 ? rStyle.color : "#fff8dc"),
          life: 0.75 + Math.random() * 0.45, maxLife: 1.2
        });
      }
      if (typeof SFX !== "undefined") {
        if (rarity === "mythic" && SFX.playVictoryFanfare) SFX.playVictoryFanfare();
        else if (SFX.playChestBurst) SFX.playChestBurst();
        else if (SFX.playSynthesize) SFX.playSynthesize(rarity === "epic" || rarity === "mythic" ? 3 : 2);
      }
    };

    const finish = () => {
      if (state.doneCalled) return;
      state.doneCalled = true;
      this.stop();
      if (onDone) onDone();
    };

    ov.addEventListener("click", (e) => {
      if (e.target === confirmBtn) { finish(); return; }
      if (state.phase === "charge") {
        triggerReveal();
      } else {
        finish();
      }
    });

    let lastNow = performance.now();
    const tick = (now) => {
      if (this.activeState !== state) return;
      const dt = Math.min(0.05, (now - lastNow) / 1000);
      lastNow = now;
      const elapsed = now - state.start;

      if (state.phase === "charge" && elapsed >= state.burstAt) {
        triggerReveal();
      }

      if (fxCtx) {
        const w = fxCanvas.width, h = fxCanvas.height, cx = w * 0.5, cy = h * 0.5;
        fxCtx.clearRect(0, 0, w, h);
        const t = elapsed / 1000;

        // Rotating light rays behind the pack / revealed card
        const rayCount = rarity === "mythic" ? 16 : 10;
        const rayAlpha = state.phase === "revealed" ? 0.36 : Math.min(0.45, (elapsed / state.burstAt) * 0.45);
        fxCtx.save();
        fxCtx.translate(cx, cy);
        fxCtx.rotate(t * (state.phase === "revealed" ? 0.45 : 1.6));
        for (let i = 0; i < rayCount; i++) {
          const a0 = (Math.PI * 2 * i) / rayCount;
          const a1 = a0 + (Math.PI / rayCount) * 0.62;
          fxCtx.beginPath();
          fxCtx.moveTo(0, 0);
          fxCtx.arc(0, 0, 175, a0, a1);
          fxCtx.closePath();
          fxCtx.fillStyle = rStyle.rays === "rainbow"
            ? `hsla(${(i * 360 / rayCount + t * 140) % 360}, 95%, 68%, ${rayAlpha})`
            : rStyle.glow.replace(/[\d.]+\)$/, `${rayAlpha})`);
          fxCtx.fill();
        }
        fxCtx.restore();

        // Charge shake effect on closed box
        if (state.phase === "charge" && closedBox) {
          const p = Math.min(1, elapsed / state.burstAt);
          const shake = Math.sin(t * 48) * (4 + p * 10);
          const sc = 1 + p * 0.16;
          closedBox.style.transform = `translateX(${shake.toFixed(1)}px) scale(${sc.toFixed(3)})`;
        }

        // Particles
        for (let i = state.particles.length - 1; i >= 0; i--) {
          const pt = state.particles[i];
          pt.life -= dt;
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.vx *= 0.95; pt.vy *= 0.95;
          if (pt.life <= 0) { state.particles.splice(i, 1); continue; }
          fxCtx.save();
          fxCtx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
          fxCtx.fillStyle = pt.color;
          fxCtx.beginPath();
          fxCtx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
          fxCtx.fill();
          fxCtx.restore();
        }
      }

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  // Lightweight non-blocking in-run drop banner/flash for rare bags, epic 1-tile slimes, etc.
  playDropFlash({ icon = "✨", label = "稀有掉落！", rarity = "rare" } = {}) {
    let pill = document.getElementById("gacha-drop-flash");
    if (!pill) {
      pill = document.createElement("div");
      pill.id = "gacha-drop-flash";
      pill.className = "gacha-drop-flash hidden";
      document.body.appendChild(pill);
    }
    const rStyle = this.getRarityStyle(rarity);
    pill.style.borderColor = rStyle.color;
    pill.innerHTML = `<span class="gdf-ico">${icon}</span><span class="gdf-tag" style="background:${rStyle.color}">${rStyle.label}</span><strong>${label}</strong>`;
    pill.className = `gacha-drop-flash rarity-${rarity}`;
    void pill.offsetWidth;
    pill.classList.add("show");
    if (this.flashTimer) clearTimeout(this.flashTimer);
    this.flashTimer = setTimeout(() => pill.classList.remove("show"), 2600);
  }
}

window.GachaAnimator = GachaAnimator;
