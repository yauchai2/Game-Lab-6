// Gravity Physics Loot Satchel Engine (v4.3)
// Replaces the static shop card tray with a living 2D gravity leather pouch:
// every round's loot drops, milestone chest rewards, and reroll supply drops
// physically fall, bounce, tumble, and pile up inside the satchel!

class GravityBagEngine {
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.callbacks = callbacks;

    this.bodies = []; // { uid, def, x, y, vx, vy, r, angle, angVel, sx, sy, free, price, hovered, pulse }
    this.nextUid = 1;
    this.width = 400;
    this.height = 132;
    this.time = 0;
    this.hoveredUid = null;
    this.dragHoverTargetUid = null;
    this.dragHoverMode = null;
    this.sellChuteHighlight = false;
    this.alchemyPotHighlight = false;
    this.alchemyHovered = false;
    this.alchemyStored = null;
    this.pendingDrops = []; // staggered drop queue { delay, def, free }
    this.maxCapacity = 6; // v10.0 Satchel capacity 6 (room for free bag drops & in-bag synthesis!)

    this.bindEvents();
    this.resize();
  }

  resize() {
    if (!this.canvas || !this.canvas.parentElement) return;
    const rect = this.canvas.parentElement.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.floor(rect.width);
    const h = Math.floor(rect.height);
    this.width = w;
    this.height = h;
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  clear() {
    this.bodies = [];
    this.pendingDrops = [];
    this.hoveredUid = null;
  }

  // v6.2 + v12.6 Scarcity: Clear unbought unlocked shop offers on new wave / reroll, keeping stashed, earned & right-click locked items!
  clearUnboughtOffers() {
    this.bodies = this.bodies.filter(b => b.stashed || b.earned || b.locked);
    this.pendingDrops = this.pendingDrops.filter(d => d.earned);
  }

  // Enqueue one or more items to fall from the top of the satchel with staggered timing
  dropItems(entries = []) {
    entries.forEach((entry, idx) => {
      const def = entry.def || entry;
      if (!def) return;
      this.pendingDrops.push({
        delay: idx * 0.14,
        def,
        free: entry.free !== undefined ? Boolean(entry.free) : true,
        earned: Boolean(entry.earned),
        shapeCells: entry.shapeCells || null,
        isShiny: entry.isShiny !== undefined ? entry.isShiny : null,
        tier: Math.max(1, Math.min(3, entry.tier || 1)),
        extra: entry.extra || null
      });
    });
  }

  spawnBody(def, free = true, dropX = null, dropY = null, stashed = false, shapeCells = null, isShiny = null, tier = 1, earned = false, extra = null) {
    // Keep satchel tidy if over capacity by popping oldest unbought shop offer
    while (this.bodies.length >= this.maxCapacity) {
      const dropIdx = this.bodies.findIndex(b => !b.stashed && !b.earned && !b.locked && b.def.category !== "bag" && !b.def.isRainbow && b.def.rarity !== "epic" && b.def.rarity !== "mythic" && (b.tier || 1) < 2);
      this.bodies.splice(dropIdx >= 0 ? dropIdx : 0, 1);
    }
    const resolvedCells = shapeCells
      ? shapeCells.map(p => [...p])
      : (def.isSlime && this.callbacks.rollShapeCells ? this.callbacks.rollShapeCells(def) : (def.cells || [[0, 0]]).map(p => [...p]));
    const resolvedShiny = isShiny !== null ? Boolean(isShiny) : (def.isSlime && !stashed && Math.random() < 0.06);
    const resolvedTier = Math.max(1, Math.min(3, Number(tier) || 1));
    const vol = def.volume || resolvedCells.length || 1;
    const r = def.isSlime ? (vol >= 4 ? 23 : vol === 3 ? 20 : vol === 2 ? 18 : 15) : (def.category === "bag" ? 18 : 16);
    const pad = r + 14;
    const z = this.getZoneMetrics();
    const maxW = Math.max(pad + 20, z.potX - 6); // keep clear of bottom-right alchemy pot & sell chute
    const x = dropX !== null ? Math.max(pad, Math.min(maxW, dropX)) : (pad + Math.random() * Math.max(20, maxW - pad));
    const y = dropY !== null ? dropY : (-r - Math.random() * 14);
    const body = {
      uid: this.nextUid++,
      def,
      shapeCells: resolvedCells,
      isShiny: resolvedShiny,
      tier: resolvedTier,
      swallowed: extra?.swallowed ? [...extra.swallowed] : [],
      isHybrid: Boolean(extra?.isHybrid),
      evolvedRecipeId: extra?.evolvedRecipeId || null,
      evolvedName: extra?.evolvedName || null,
      evolvedIcon: extra?.evolvedIcon || null,
      secondColor: extra?.secondColor || null,
      secondElement: extra?.secondElement || null,
      x,
      y,
      vx: (Math.random() - 0.5) * 95,
      vy: 30 + Math.random() * 45,
      r,
      angle: (Math.random() - 0.5) * 0.45,
      angVel: (Math.random() - 0.5) * 3.2,
      sx: 0.88,
      sy: 1.14,
      free,
      stashed,
      earned: Boolean(earned),
      locked: false,
      price: (free || stashed || earned || def.category === "bag") ? 0 : (def.price || 3),
      landedOnce: false
    };
    this.bodies.push(body);
    return body;
  }

  // Compute effective gold cost respecting per-wave free pick quota
  getEffectivePrice(body) {
    if (!body) return 0;
    if (body.stashed || body.earned || body.def?.category === "bag") return 0;
    const freeLeft = this.callbacks.getFreePicksLeft ? this.callbacks.getFreePicksLeft() : 0;
    if (body.free && freeLeft > 0) return 0;
    return body.def.price || 3;
  }

  // v10.0 Find compatible in-bag merge / swallow target under pointer coordinates
  findInteractionAtClient(dragItem, clientX, clientY) {
    if (!this.canvas || !dragItem || !dragItem.def) return null;
    if (dragItem.def.category === "bag" || dragItem.def.category === "tool") return null;
    const rect = this.canvas.getBoundingClientRect();
    if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) return null;
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    let best = null;
    let bestDist = Infinity;
    for (const b of this.bodies) {
      if (b.def.category === "bag" || b.def.category === "tool") continue;
      const dist = Math.hypot(px - b.x, py - b.y);
      if (dist <= b.r + 14 && dist < bestDist) {
        if (this.callbacks.canMergeBodies) {
          const mInfo = this.callbacks.canMergeBodies(dragItem, b);
          if (mInfo) {
            best = { mode: "bag_merge", targetBody: b, mergeInfo: mInfo };
            bestDist = dist;
            continue;
          }
        }
        if (this.callbacks.canSwallowInBag && this.callbacks.canSwallowInBag(dragItem, b)) {
          best = { mode: "bag_swallow", targetBody: b };
          bestDist = dist;
        }
      }
    }
    return best;
  }

  updateDragHover(dragItem, clientX, clientY) {
    if (!dragItem) {
      this.dragHoverTargetUid = null;
      this.dragHoverMode = null;
      return;
    }
    const inter = this.findInteractionAtClient(dragItem, clientX, clientY);
    this.dragHoverTargetUid = inter ? inter.targetBody.uid : null;
    this.dragHoverMode = inter ? inter.mode : null;
  }

  // Playful toy shake: bounce all slimes inside the pouch!
  shakeAll() {
    for (const b of this.bodies) {
      b.vy = -(185 + Math.random() * 110);
      b.vx += (Math.random() - 0.5) * 140;
      b.angVel += (Math.random() - 0.5) * 6;
      b.sx = 0.82;
      b.sy = 1.24;
    }
    if (this.bodies.length > 0 && typeof SFX !== "undefined" && SFX.playBoing) SFX.playBoing(1);
  }

  getZoneMetrics() {
    const narrow = this.width < 275;
    const chuteW = narrow ? 46 : 52;
    const potW = narrow ? 48 : 56;
    const gap = narrow ? 4 : 6;
    const chuteX = this.width - chuteW - 4;
    const potX = chuteX - gap - potW;
    return { narrow, chuteW, potW, chuteX, potX, zoneH: narrow ? 34 : 36 };
  }

  isInSellChute(px, py) {
    const z = this.getZoneMetrics();
    return px >= z.chuteX - 4 && py >= this.height - (z.zoneH + 10);
  }

  isInAlchemyPot(px, py) {
    const z = this.getZoneMetrics();
    return px >= z.potX - 4 && px < z.chuteX - 2 && py >= this.height - (z.zoneH + 10);
  }

  removeBody(uid) {
    const idx = this.bodies.findIndex(b => b.uid === uid);
    if (idx === -1) return null;
    const [removed] = this.bodies.splice(idx, 1);
    // Gently nudge nearby stacked items when pulling one out of the pile!
    for (const b of this.bodies) {
      const dx = b.x - removed.x;
      const dy = b.y - removed.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.01 && d < removed.r + b.r + 36) {
        b.vx += (dx / d) * 65;
        b.vy -= 45;
      }
    }
    if (this.hoveredUid === uid) this.hoveredUid = null;
    return removed;
  }

  getBodyAt(px, py, isTouch = false) {
    const extra = isTouch ? 15 : 5;
    let best = null;
    let bestDist = Infinity;
    for (let i = this.bodies.length - 1; i >= 0; i--) {
      const b = this.bodies[i];
      const d = Math.hypot(px - b.x, py - b.y);
      if (d <= b.r + extra && d < bestDist) {
        bestDist = d;
        best = b;
      }
    }
    return best;
  }

  bindEvents() {
    if (!this.canvas) return;
    // v12.9 Mobile iOS Safari / Android Chrome non-passive touch guard for smooth cross-canvas dragging!
    this.canvas.addEventListener("touchstart", (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
    this.canvas.addEventListener("touchmove", (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });

    this.canvas.addEventListener("pointermove", (e) => {
      if (e.pointerType === "touch") return;
      const rect = this.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const hit = this.getBodyAt(px, py, false);
      const overPot = !hit && this.isInAlchemyPot(px, py);
      this.hoveredUid = hit ? hit.uid : null;
      this.alchemyHovered = overPot;
      this.canvas.style.cursor = hit ? "grab" : (overPot ? (this.alchemyStored ? "pointer" : "help") : "default");
      if (overPot && this.callbacks.onHoverAlchemyPot) {
        this.callbacks.onHoverAlchemyPot(e.clientX, e.clientY);
      } else if (this.callbacks.onHover) {
        this.callbacks.onHover(hit, e.clientX, e.clientY);
      }
    });

    this.canvas.addEventListener("pointerleave", () => {
      this.hoveredUid = null;
      this.alchemyHovered = false;
      if (this.callbacks.onHover) this.callbacks.onHover(null, 0, 0);
    });

    this.canvas.addEventListener("pointerdown", (e) => {
      const isTouch = e.pointerType === "touch";
      if (isTouch && e.cancelable) e.preventDefault();
      const rect = this.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const hit = this.getBodyAt(px, py, isTouch);

      // v12.6 Right-click NO LONGER sells (only drag-to-chute sells!) — instead triggers Lock / Quick-Place!
      if (e.button === 2 && hit) {
        if (this.callbacks.onRightClickBody) this.callbacks.onRightClickBody(hit);
        return;
      }
      if (e.button !== 0) return;
      if (!hit && this.isInAlchemyPot(px, py)) {
        if (this.callbacks.onClickAlchemyPot) this.callbacks.onClickAlchemyPot();
        return;
      }
      if (!hit) {
        // Clicking empty space playfully shakes all slimes in the satchel!
        this.shakeAll();
        return;
      }
      this._tapStart = { x: e.clientX, y: e.clientY, t: performance.now(), defId: hit.def.id, bodyUid: hit.uid, isTouch };
      if (this.callbacks.onGrab) {
        this.callbacks.onGrab(hit, e.clientX, e.clientY, isTouch, e.pointerId);
      }
    });

    window.addEventListener("pointerup", (e) => {
      if (!this._tapStart) return;
      const s = this._tapStart;
      this._tapStart = null;
      const dist = Math.hypot(e.clientX - s.x, e.clientY - s.y);
      const elapsed = performance.now() - s.t;
      if (dist < (s.isTouch ? 14 : 10) && elapsed < 320 && this.callbacks.onTapBody) {
        setTimeout(() => {
          const match = this.bodies.find(b => b.uid === s.bodyUid) || [...this.bodies].reverse().find(b => b.def.id === s.defId);
          if (match) this.callbacks.onTapBody(match);
        }, 0);
      }
    });

    window.addEventListener("pointercancel", () => {
      this._tapStart = null;
    });

    this.canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  update(dt) {
    this.time += dt;
    const clampedDt = Math.min(0.033, dt);

    // Process staggered loot drops
    for (let i = this.pendingDrops.length - 1; i >= 0; i--) {
      this.pendingDrops[i].delay -= clampedDt;
      if (this.pendingDrops[i].delay <= 0) {
        const drop = this.pendingDrops.splice(i, 1)[0];
        this.spawnBody(drop.def, drop.free, null, null, false, drop.shapeCells || null, drop.isShiny, drop.tier || 1, Boolean(drop.earned), drop.extra || null);
        if (typeof SFX !== "undefined" && SFX.playPickup) SFX.playPickup();
      }
    }

    if (this.bodies.length === 0) return;

    // 2 substeps for rock-solid stacking & floor restitution
    const subDt = clampedDt / 2;
    const G = 880;
    const wallPad = 8;
    const floorY = this.height - 9;

    for (let s = 0; s < 2; s++) {
      for (const b of this.bodies) {
        b.vy += G * subDt;
        b.x += b.vx * subDt;
        b.y += b.vy * subDt;
        b.angle += b.angVel * subDt;

        // Gentle spring recovery for squash & stretch
        b.sx += (1 - b.sx) * Math.min(1, subDt * 14);
        b.sy += (1 - b.sy) * Math.min(1, subDt * 14);

        // Air drag & angular damping
        b.vx *= Math.exp(-0.55 * subDt);
        b.angVel *= Math.exp(-3.4 * subDt);
        // Gently right slimes upright once settled
        if (b.def.isSlime && Math.abs(b.vy) < 25) {
          b.angle *= Math.exp(-5.0 * subDt);
        }

        // Left & right curved leather pouch walls
        if (b.x - b.r < wallPad) {
          b.x = wallPad + b.r;
          if (b.vx < 0) b.vx = -b.vx * 0.48;
        } else if (b.x + b.r > this.width - wallPad) {
          b.x = this.width - wallPad - b.r;
          if (b.vx > 0) b.vx = -b.vx * 0.48;
        }

        // Floor bounce & friction
        if (b.y + b.r > floorY) {
          const impact = b.vy;
          b.y = floorY - b.r;
          if (impact > 45) {
            const rest = b.def.isSlime ? 0.44 : 0.32;
            b.vy = -impact * rest;
            b.vx *= 0.84;
            b.angVel += (b.vx * 0.012);
            b.sx = Math.min(1.32, 1 + impact * 0.00085);
            b.sy = Math.max(0.72, 1 - impact * 0.00075);
            if (!b.landedOnce && impact > 140) {
              b.landedOnce = true;
              if (typeof SFX !== "undefined" && SFX.playBoing) SFX.playBoing(0);
            }
          } else {
            b.vy = 0;
            b.vx *= 0.78;
          }
        }
      }

      // Pairwise circle-circle stacking & elastic impulse
      const n = this.bodies.length;
      for (let i = 0; i < n; i++) {
        const a = this.bodies[i];
        for (let j = i + 1; j < n; j++) {
          const b = this.bodies[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy) || 0.001;
          const minD = a.r + b.r - 1.5;
          if (dist >= minD) continue;

          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = minD - dist;

          // Separate equally (slightly weighted by radius)
          const ma = a.r * a.r, mb = b.r * b.r, mSum = ma + mb;
          a.x -= nx * overlap * (mb / mSum) * 0.78;
          a.y -= ny * overlap * (mb / mSum) * 0.78;
          b.x += nx * overlap * (ma / mSum) * 0.78;
          b.y += ny * overlap * (ma / mSum) * 0.78;

          const rvx = b.vx - a.vx;
          const rvy = b.vy - a.vy;
          const vn = rvx * nx + rvy * ny;
          if (vn < 0) {
            const rest = (a.def.isSlime || b.def.isSlime) ? 0.36 : 0.25;
            const jImp = -(1 + rest) * vn / (1 / ma + 1 / mb);
            a.vx -= (jImp / ma) * nx;
            a.vy -= (jImp / ma) * ny;
            b.vx += (jImp / mb) * nx;
            b.vy += (jImp / mb) * ny;

            if (Math.abs(vn) > 95) {
              a.sx = 1.15; a.sy = 0.87;
              b.sx = 1.15; b.sy = 0.87;
            }
          }
        }
      }
    }
  }

  render() {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    ctx.clearRect(0, 0, w, h);

    // v6.0 Warm Cream Storybook Pouch Interior (matches vertical Next Slime Blocks card!)
    const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
    bgGrad.addColorStop(0, "#fdf8ec");
    bgGrad.addColorStop(1, "#f2e5c9");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle stitched floor line & near-full border pulse
    ctx.save();
    ctx.strokeStyle = this.bodies.length >= this.maxCapacity - 2
      ? `rgba(217, 91, 60, ${0.45 + 0.35 * Math.sin(this.time * 7)})`
      : "rgba(138, 104, 68, 0.25)";
    ctx.lineWidth = this.bodies.length >= this.maxCapacity - 2 ? 3 : 1.8;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(8, h - 8);
    ctx.lineTo(Math.max(12, w - 58), h - 8);
    ctx.stroke();
    ctx.restore();

    // Top-left Free-Pick Quota Pill (🎁 免費 1)
    const freeLeft = this.callbacks.getFreePicksLeft ? this.callbacks.getFreePicksLeft() : 0;
    if (freeLeft > 0) {
      ctx.save();
      ctx.fillStyle = "rgba(255, 240, 194, 0.96)";
      ctx.strokeStyle = "#d9a438";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(6, 6, 68, 19, 9);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#7a4b06";
      ctx.font = "800 10px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`🎁 免費 ${freeLeft}`, 40, 15.5);
      ctx.restore();
    }

    // v12.7 + v12.9 Responsive Miracle Alchemy Pot & Sell Chute (adapts cleanly to mobile portrait widths!)
    const z = this.getZoneMetrics();
    const potHot = Boolean(this.alchemyPotHighlight || this.alchemyHovered);
    const hasPotItem = Boolean(this.alchemyStored);
    ctx.save();
    const potW = z.potW + (potHot ? 4 : 0);
    const potH = (z.narrow ? 30 : 30) + (potHot ? 5 : 0);
    const potX = z.potX - (potHot ? 2 : 0);
    const potY = h - (potHot ? 40 : 36);
    ctx.fillStyle = potHot
      ? "rgba(84, 212, 184, 0.36)"
      : hasPotItem
        ? "rgba(84, 200, 178, 0.24)"
        : "rgba(62, 134, 120, 0.11)";
    ctx.strokeStyle = potHot ? "#21967e" : (hasPotItem ? "#2fa88e" : "rgba(47, 146, 124, 0.62)");
    ctx.lineWidth = potHot ? 2.6 : (hasPotItem ? 2.2 : 1.6);
    ctx.setLineDash(potHot || hasPotItem ? [] : [4, 3]);
    ctx.beginPath();
    ctx.roundRect(potX, potY, potW, potH, 9);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);

    if (hasPotItem || potHot) {
      for (let bi = 0; bi < 3; bi++) {
        const phase = (this.time * 1.4 + bi * 0.34) % 1;
        const bx = potX + 10 + bi * (potW * 0.28) + Math.sin(this.time * 4 + bi) * 2;
        const by = potY + 4 - phase * 11;
        ctx.globalAlpha = (1 - phase) * 0.8;
        ctx.fillStyle = bi === 1 ? "#ffe066" : "#7cf2dc";
        ctx.beginPath();
        ctx.arc(bx, by, 2.3 - phase * 1.0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    ctx.fillStyle = potHot ? "#0e4d40" : "#1c6656";
    ctx.font = potHot ? `900 ${z.narrow ? 9.5 : 10.5}px sans-serif` : `800 ${z.narrow ? 9 : 10}px sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const potLabel = this.alchemyPotHighlight
      ? (hasPotItem ? "✨煉金" : "🍲1/2")
      : (hasPotItem ? "🍲1/2" : "🍲煉金");
    ctx.fillText(potLabel, potX + potW * 0.5, potY + potH * 0.52);

    if (hasPotItem) {
      ctx.fillStyle = "rgba(24, 86, 72, 0.92)";
      ctx.beginPath();
      ctx.roundRect(potX + potW - 18, potY - 8, 20, 14, 7);
      ctx.fill();
      ctx.fillStyle = "#ffe680";
      ctx.font = "900 9px sans-serif";
      ctx.fillText("1/2", potX + potW - 8, potY - 0.5);
    }
    ctx.restore();

    // Bottom-right Coin Sell Chute (drag-and-drop only!)
    const chuteHot = Boolean(this.sellChuteHighlight);
    ctx.save();
    const cW = z.chuteW + (chuteHot ? 4 : 0);
    const cH = (z.narrow ? 30 : 30) + (chuteHot ? 4 : 0);
    const cX = z.chuteX - (chuteHot ? 2 : 0);
    const cY = h - (chuteHot ? 40 : 36);
    ctx.fillStyle = chuteHot ? "rgba(255, 217, 90, 0.5)" : "rgba(122, 75, 6, 0.1)";
    ctx.strokeStyle = chuteHot ? "#e68a00" : "rgba(173, 114, 24, 0.55)";
    ctx.lineWidth = chuteHot ? 2.6 : 1.6;
    ctx.setLineDash(chuteHot ? [] : [4, 3]);
    ctx.beginPath();
    ctx.roundRect(cX, cY, cW, cH, 9);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = chuteHot ? "#5c2e00" : "#7a4b06";
    ctx.font = chuteHot ? `900 ${z.narrow ? 9.5 : 11}px sans-serif` : `800 ${z.narrow ? 9 : 10}px sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(chuteHot ? "💰放手" : "💰回收", cX + cW * 0.5, cY + cH * 0.52);
    ctx.restore();

    // Empty pouch subtle visual hint (vertical-friendly!)
    if (this.bodies.length === 0 && this.pendingDrops.length === 0) {
      ctx.save();
      ctx.fillStyle = "rgba(110, 74, 42, 0.45)";
      ctx.font = "700 11px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("🎒 過波掉落戰利品", w * 0.5, h * 0.46);
      ctx.fillText("點下方 🎲 空投", w * 0.5, h * 0.56);
      ctx.restore();
      return;
    }

    const pulseOnboarding = this.callbacks.shouldPulseSwallow ? this.callbacks.shouldPulseSwallow() : false;
    let pulsedOnce = false;

    // v10.0 Draw golden dashed link between first in-bag mergeable pair so players notice in-bag synthesis!
    if (this.callbacks.canMergeBodies && this.bodies.length >= 2) {
      outerBagPair: for (let i = 0; i < this.bodies.length; i++) {
        for (let j = i + 1; j < this.bodies.length; j++) {
          const a = this.bodies[i], b = this.bodies[j];
          const fakeA = { defId: a.def.id, def: a.def, tier: a.tier || 1, evolvedRecipeId: a.evolvedRecipeId || null, uid: -100 - i };
          if (this.callbacks.canMergeBodies(fakeA, b)) {
            const p = 0.55 + 0.45 * Math.sin(this.time * 6);
            ctx.save();
            ctx.strokeStyle = `rgba(255, 206, 64, ${0.5 + p * 0.45})`;
            ctx.lineWidth = 2.6;
            ctx.setLineDash([5, 4]);
            ctx.lineDashOffset = -this.time * 22;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
            ctx.restore();
            break outerBagPair;
          }
        }
      }
    }

    for (const b of this.bodies) {
      const isHovered = b.uid === this.hoveredUid;
      const isDragTarget = b.uid === this.dragHoverTargetUid;
      const shouldPulse = pulseOnboarding && !pulsedOnce && b.def.swallowable;
      if (shouldPulse) pulsedOnce = true;

      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);
      ctx.scale(b.sx * (isHovered || isDragTarget ? 1.12 : 1), b.sy * (isHovered || isDragTarget ? 1.12 : 1));

      // Ground/stack shadow
      ctx.fillStyle = "rgba(68, 49, 35, 0.18)";
      ctx.beginPath();
      ctx.ellipse(0, b.r * 0.72, b.r * 0.85, b.r * 0.32, 0, 0, Math.PI * 2);
      ctx.fill();

      // Onboarding, drag-target, or rarity halo
      if (isDragTarget) {
        const p = 0.55 + 0.45 * Math.sin(this.time * 9);
        ctx.strokeStyle = this.dragHoverMode === "bag_swallow" ? `rgba(76, 201, 240, ${0.7 + p * 0.3})` : `rgba(255, 214, 70, ${0.7 + p * 0.3})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, b.r + 5 + p * 2, 0, Math.PI * 2);
        ctx.stroke();
      } else if (shouldPulse) {
        const p = 0.5 + 0.5 * Math.sin(this.time * 6);
        ctx.strokeStyle = `rgba(76, 201, 240, ${0.55 + p * 0.4})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, b.r + 4 + p * 2.5, 0, Math.PI * 2);
        ctx.stroke();
      } else if (b.def.isRainbow || b.def.rarity === "mythic") {
        const hue = (this.time * 180) % 360;
        ctx.strokeStyle = `hsl(${hue}, 95%, 65%)`;
        ctx.lineWidth = 3.6;
        ctx.beginPath();
        ctx.arc(0, 0, b.r + 4, 0, Math.PI * 2);
        ctx.stroke();
      } else if (b.isShiny) {
        const sp = 0.55 + 0.45 * Math.sin(this.time * 7 + b.uid);
        ctx.strokeStyle = `rgba(255, 215, 72, ${0.65 + sp * 0.35})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, b.r + 3, 0, Math.PI * 2);
        ctx.stroke();
      } else if (b.def.rarity === "epic") {
        ctx.strokeStyle = "rgba(182, 108, 242, 0.88)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, b.r + 3, 0, Math.PI * 2);
        ctx.stroke();
      } else if (b.def.rarity === "rare" || b.def.isMorphGem || b.def.category === "bag") {
        ctx.strokeStyle = b.def.category === "bag" ? "rgba(232, 168, 56, 0.9)" : "rgba(110, 166, 223, 0.8)";
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, 0, b.r + 2.5, 0, Math.PI * 2);
        ctx.stroke();
      } else if (b.def.rarity === "uncommon") {
        ctx.strokeStyle = "rgba(110, 196, 104, 0.72)";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, b.r + 2, 0, Math.PI * 2);
        ctx.stroke();
      }

      if (b.def.isSlime) {
        // Bouncy storybook slime blob (supports Rainbow & Hybrid dual-gradient!)
        if (b.def.isRainbow) {
          const shift = (this.time * 0.5) % 1;
          const g = ctx.createLinearGradient(-b.r, -b.r, b.r, b.r);
          g.addColorStop(0, `hsl(${(shift * 360) % 360}, 92%, 70%)`);
          g.addColorStop(0.5, `hsl(${(shift * 360 + 130) % 360}, 92%, 68%)`);
          g.addColorStop(1, `hsl(${(shift * 360 + 260) % 360}, 92%, 72%)`);
          ctx.fillStyle = g;
        } else if (b.secondColor) {
          const g = ctx.createLinearGradient(-b.r, -b.r, b.r, b.r);
          g.addColorStop(0, b.def.color);
          g.addColorStop(1, b.secondColor);
          ctx.fillStyle = g;
        } else {
          ctx.fillStyle = b.def.color;
        }
        ctx.strokeStyle = isHovered ? "#ffe27a" : "#593d28";
        ctx.lineWidth = isHovered ? 2.6 : 1.8;
        ctx.beginPath();
        ctx.arc(0, 0, b.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Translucent specular highlight
        ctx.fillStyle = "rgba(255, 255, 255, 0.36)";
        ctx.beginPath();
        ctx.ellipse(-b.r * 0.34, -b.r * 0.34, b.r * 0.28, b.r * 0.16, -0.5, 0, Math.PI * 2);
        ctx.fill();

        // Cute eyes
        ctx.fillStyle = "#3c281b";
        ctx.beginPath();
        ctx.arc(-b.r * 0.3, -1, 2.3, 0, Math.PI * 2);
        ctx.arc(b.r * 0.3, -1, 2.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(255, 130, 120, 0.55)";
        ctx.beginPath();
        ctx.ellipse(-b.r * 0.45, 3, 2.6, 1.5, 0, 0, Math.PI * 2);
        ctx.ellipse(b.r * 0.45, 3, 2.6, 1.5, 0, 0, Math.PI * 2);
        ctx.fill();

        // Mini polyomino silhouette showing this slime's exact looted shape!
        const cells = b.shapeCells || b.def.cells || [[0, 0]];
        const minX = Math.min(...cells.map(p => p[0])), maxX = Math.max(...cells.map(p => p[0]));
        const minY = Math.min(...cells.map(p => p[1])), maxY = Math.max(...cells.map(p => p[1]));
        const cols = maxX - minX + 1, rows = maxY - minY + 1;
        const sq = Math.min(4.8, 15 / Math.max(cols, rows));
        const ox = -(cols * sq) / 2;
        const oy = b.r * 0.28;
        ctx.fillStyle = "rgba(255, 250, 232, 0.94)";
        ctx.strokeStyle = "rgba(68, 49, 35, 0.55)";
        ctx.lineWidth = 0.8;
        for (const [cx, cy] of cells) {
          const px = ox + (cx - minX) * sq;
          const py = oy + (cy - minY) * sq;
          ctx.fillRect(px, py, sq - 0.6, sq - 0.6);
          ctx.strokeRect(px, py, sq - 0.6, sq - 0.6);
        }
      } else {
        // Token badge for weapons, food, morph gems, wind chime, surgery tools, and free drop expansion bags!
        ctx.fillStyle = b.def.category === "bag" ? "#fff2d1" : "#fff9ed";
        ctx.strokeStyle = isHovered ? "#e6a82e" : (b.def.category === "bag" ? (b.def.color || "#b87a3d") : "#7c5838");
        ctx.lineWidth = isHovered ? 2.6 : 2;
        ctx.beginPath();
        ctx.arc(0, 0, b.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        const iconMap = {
          item_sword: "🗡️", item_bow: "🏹", item_crossbow: "🎯", item_staff: "🪄", item_chakram: "🪃",
          item_greataxe: "🪓", item_halberd: "🔱", item_tuning_hammer: "🔔", item_magnet_glove: "🧲",
          item_shield: "🛡️", item_tower_shield: "🏰", item_gummy_mail: "🧥", item_wind_boots: "🥾",
          gear_flame_bow: "🔥", gear_phantom_crossbow: "🌟", gear_lunar_staff: "🌙", gear_inferno_blade: "🔥",
          gear_crusader_set: "⚔️", gear_chainsaw_axe: "⚙️", gear_gale_lance: "⚡", gear_mag_hammer: "🔔",
          gear_twin_chakram: "🌪️", gear_holy_fortress: "🏰", gear_magma_aegis: "🌋",
          item_gear: "⚙️", item_onigiri: "🍙", item_chili: "🌶️", item_clover: "🍀",
          item_wind_chime: "🎐", relic_windchime: "🎐",
          gem_split: "💎", gem_orbit_morph: "🌀", gem_nova_morph: "✴️", gem_bounce_morph: "🟡",
          gem_chain: "⛓️", gem_fork: "🔱", gem_echo: "🔁", gem_conc_aoe: "🎯", gem_inc_aoe: "🌐",
          gem_heavy_kb: "🥊", gem_execute: "💀", gem_leech: "🩸", gem_homing: "🧭", gem_multistrike: "⚡",
          gem_boomerang: "🪃", gem_meteor: "☄️", gem_turret: "🗼", gem_trap_mine: "💣", gem_spiral: "🌪️", gem_beam_prism: "🔦",
          tool_knife: "🔪", tool_fuse: "💊", tool_mold: "🍪"
        };
        ctx.font = `${Math.round(b.r * 1.1)}px sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(b.def.category === "bag" ? "🎒" : (iconMap[b.def.id] || "✨"), 0, 1);
      }

      ctx.restore();

      // Color-family mini-badge (top-left) for instant slime role identification!
      if (b.def.isSlime && b.def.colorFamily && GAME_DATA.COLOR_FAMILIES?.[b.def.colorFamily]) {
        ctx.save();
        ctx.font = "10.5px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(GAME_DATA.COLOR_FAMILIES[b.def.colorFamily].icon, b.x - b.r * 0.64, b.y - b.r * 0.64);
        ctx.restore();
      } else if (b.def.category === "bag") {
        ctx.save();
        ctx.fillStyle = "rgba(86, 54, 22, 0.92)";
        ctx.beginPath();
        ctx.roundRect(b.x - 18, b.y + b.r - 4, 36, 13, 6);
        ctx.fill();
        ctx.fillStyle = "#ffe580";
        ctx.font = "900 8.5px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(`+${(b.def.cells || []).length}格`, b.x, b.y + b.r + 2.5);
        ctx.restore();
      }

      // Swallowed stomach count mini-badge
      if (b.swallowed && b.swallowed.length > 0) {
        ctx.save();
        ctx.fillStyle = "rgba(52, 132, 178, 0.92)";
        ctx.beginPath();
        ctx.roundRect(b.x + b.r * 0.35 - 10, b.y + b.r * 0.35 - 6, 20, 12, 6);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.font = "800 8.5px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(`🫧${b.swallowed.length}`, b.x + b.r * 0.35, b.y + b.r * 0.35);
        ctx.restore();
      }

      // Drag-over action pill inside Gravity Bag!
      if (isDragTarget) {
        ctx.save();
        ctx.fillStyle = "rgba(74, 46, 18, 0.95)";
        ctx.beginPath();
        ctx.roundRect(b.x - 32, b.y - b.r - 17, 64, 17, 8);
        ctx.fill();
        ctx.strokeStyle = this.dragHoverMode === "bag_swallow" ? "#4cc9f0" : "#ffe066";
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.fillStyle = "#fff8dc";
        ctx.font = "900 9.5px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(this.dragHoverMode === "bag_swallow" ? "🫧放手吞噬" : "✨袋內合成", b.x, b.y - b.r - 8.5);
        ctx.restore();
      }

      // B5: Shiny mutation star indicator
      if (b.isShiny) {
        ctx.save();
        ctx.font = "11px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("✨", b.x + b.r * 0.64, b.y + b.r * 0.56);
        ctx.restore();
      }

      // v12.6 Golden Lock Badge when right-click locked inside Gravity Bag!
      if (b.locked) {
        ctx.save();
        ctx.strokeStyle = "#f2b830";
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r + 2.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = "rgba(86, 52, 16, 0.94)";
        ctx.beginPath();
        ctx.roundRect(b.x + b.r * 0.35 - 9, b.y - b.r - 4, 18, 16, 6);
        ctx.fill();
        ctx.strokeStyle = "#ffe066";
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.font = "10px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("🔒", b.x + b.r * 0.35, b.y - b.r + 4.5);
        ctx.restore();
      }

      // v5.4 Tier badge (★2 / 👑3) inside the leather pouch
      if ((b.tier || 1) >= 2) {
        ctx.save();
        const isT3 = b.tier >= 3;
        ctx.fillStyle = isT3 ? "rgba(122, 62, 6, 0.92)" : "rgba(68, 49, 35, 0.88)";
        ctx.strokeStyle = isT3 ? "#ffd95a" : "#f5d061";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(b.x - b.r - 3, b.y + b.r * 0.25, 22, 13, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = isT3 ? "#ffe680" : "#fff4cc";
        ctx.font = "800 9px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(isT3 ? "👑3" : "★2", b.x - b.r + 8, b.y + b.r * 0.25 + 6.8);
        ctx.restore();
      }

      // v6.2 Diegetic Merge Hint Badge if this item can merge with a slime/gem already on the board!
      const canMerge = this.callbacks.canMergeWithBoard && this.callbacks.canMergeWithBoard(b);
      if (canMerge) {
        const mp = 0.55 + 0.45 * Math.sin(this.time * 7 + b.uid);
        ctx.save();
        ctx.strokeStyle = `rgba(255, 212, 71, ${0.65 + mp * 0.35})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r + 3.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = "rgba(92, 58, 22, 0.92)";
        ctx.beginPath();
        ctx.roundRect(b.x - 19, b.y + b.r - 4, 38, 13, 6);
        ctx.fill();
        ctx.fillStyle = "#ffe570";
        ctx.font = "900 9px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("✨合成", b.x, b.y + b.r + 2.5);
        ctx.restore();
      }

      // Dynamic Gold Coin Price Pill (💰4 instead of 4G so it never looks like 4G/5G telecom!)
      const effPrice = this.getEffectivePrice(b);
      if (effPrice > 0) {
        ctx.save();
        ctx.fillStyle = "rgba(68, 49, 35, 0.9)";
        ctx.beginPath();
        ctx.roundRect(b.x + b.r * 0.35 - 14, b.y - b.r - 5, 28, 14, 7);
        ctx.fill();
        ctx.fillStyle = "#ffe680";
        ctx.font = "800 9.5px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(`💰${effPrice}`, b.x + b.r * 0.35, b.y - b.r + 2);
        ctx.restore();
      }
    }
  }
}

window.GravityBagEngine = GravityBagEngine;
