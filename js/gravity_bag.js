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
    this.pendingDrops = []; // staggered drop queue { delay, def, free }
    this.maxCapacity = 14;

    this.bindEvents();
    this.resize();
  }

  resize() {
    if (!this.canvas || !this.canvas.parentElement) return;
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const w = Math.max(220, Math.floor(rect.width));
    const h = Math.max(118, Math.floor(rect.height));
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

  // Enqueue one or more items to fall from the top of the satchel with staggered timing
  dropItems(entries = []) {
    entries.forEach((entry, idx) => {
      const def = entry.def || entry;
      if (!def) return;
      this.pendingDrops.push({
        delay: idx * 0.14,
        def,
        free: entry.free !== undefined ? Boolean(entry.free) : true
      });
    });
  }

  spawnBody(def, free = true, dropX = null, dropY = null) {
    // Keep satchel tidy if over capacity by popping oldest non-rare body
    while (this.bodies.length >= this.maxCapacity) {
      const dropIdx = this.bodies.findIndex(b => b.def.rarity !== "rare");
      this.bodies.splice(dropIdx >= 0 ? dropIdx : 0, 1);
    }
    const vol = def.volume || (def.cells ? def.cells.length : 1);
    const r = def.isSlime ? (vol >= 4 ? 23 : vol === 3 ? 20 : vol === 2 ? 18 : 15) : 16;
    const pad = r + 14;
    const x = dropX !== null ? Math.max(pad, Math.min(this.width - pad, dropX)) : (pad + Math.random() * Math.max(20, this.width - pad * 2));
    const y = dropY !== null ? dropY : (-r - Math.random() * 14);
    const body = {
      uid: this.nextUid++,
      def,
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
      price: free ? 0 : (def.price || 3),
      landedOnce: false
    };
    this.bodies.push(body);
    return body;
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

  getBodyAt(px, py) {
    for (let i = this.bodies.length - 1; i >= 0; i--) {
      const b = this.bodies[i];
      if (Math.hypot(px - b.x, py - b.y) <= b.r + 5) return b;
    }
    return null;
  }

  bindEvents() {
    if (!this.canvas) return;
    this.canvas.addEventListener("pointermove", (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const hit = this.getBodyAt(px, py);
      this.hoveredUid = hit ? hit.uid : null;
      this.canvas.style.cursor = hit ? "grab" : "default";
      if (this.callbacks.onHover) {
        this.callbacks.onHover(hit, e.clientX, e.clientY);
      }
    });

    this.canvas.addEventListener("pointerleave", () => {
      this.hoveredUid = null;
      if (this.callbacks.onHover) this.callbacks.onHover(null, 0, 0);
    });

    this.canvas.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      const rect = this.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const hit = this.getBodyAt(px, py);
      if (!hit) return;
      if (this.callbacks.onGrab) {
        this.callbacks.onGrab(hit, e.clientX, e.clientY);
      }
    });
  }

  update(dt) {
    this.time += dt;
    const clampedDt = Math.min(0.033, dt);

    // Process staggered loot drops
    for (let i = this.pendingDrops.length - 1; i >= 0; i--) {
      this.pendingDrops[i].delay -= clampedDt;
      if (this.pendingDrops[i].delay <= 0) {
        const drop = this.pendingDrops.splice(i, 1)[0];
        this.spawnBody(drop.def, drop.free);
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

    // Cozy warm leather gravity pouch interior
    const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
    bgGrad.addColorStop(0, "#ead9bd");
    bgGrad.addColorStop(1, "#d9c099");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle stitched leather floor line & inner rim
    ctx.save();
    ctx.strokeStyle = "rgba(110, 74, 42, 0.28)";
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(10, h - 8);
    ctx.lineTo(w - 10, h - 8);
    ctx.stroke();
    ctx.restore();

    // Empty pouch subtle visual hint
    if (this.bodies.length === 0 && this.pendingDrops.length === 0) {
      ctx.save();
      ctx.fillStyle = "rgba(110, 74, 42, 0.42)";
      ctx.font = "700 12px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("🎒 過波自動掉落戰利品 · 點「🎲 空投」補充", w * 0.5, h * 0.5);
      ctx.restore();
      return;
    }

    const pulseOnboarding = this.callbacks.shouldPulseSwallow ? this.callbacks.shouldPulseSwallow() : false;
    let pulsedOnce = false;

    for (const b of this.bodies) {
      const isHovered = b.uid === this.hoveredUid;
      const shouldPulse = pulseOnboarding && !pulsedOnce && b.def.swallowable;
      if (shouldPulse) pulsedOnce = true;

      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);
      ctx.scale(b.sx * (isHovered ? 1.1 : 1), b.sy * (isHovered ? 1.1 : 1));

      // Ground/stack shadow
      ctx.fillStyle = "rgba(68, 49, 35, 0.18)";
      ctx.beginPath();
      ctx.ellipse(0, b.r * 0.72, b.r * 0.85, b.r * 0.32, 0, 0, Math.PI * 2);
      ctx.fill();

      // Onboarding or rarity halo
      if (shouldPulse) {
        const p = 0.5 + 0.5 * Math.sin(this.time * 6);
        ctx.strokeStyle = `rgba(76, 201, 240, ${0.55 + p * 0.4})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, b.r + 4 + p * 2.5, 0, Math.PI * 2);
        ctx.stroke();
      } else if (b.def.rarity === "rare" || b.def.isMorphGem) {
        ctx.strokeStyle = "rgba(110, 166, 223, 0.75)";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, b.r + 2.5, 0, Math.PI * 2);
        ctx.stroke();
      }

      if (b.def.isSlime) {
        // Bouncy storybook slime blob
        ctx.fillStyle = b.def.color;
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

        // Volume pips along bottom
        const vol = b.def.volume || 1;
        ctx.fillStyle = "rgba(255, 250, 232, 0.9)";
        for (let k = 0; k < vol; k++) {
          const px = (k - (vol - 1) / 2) * 5;
          ctx.beginPath();
          ctx.arc(px, b.r * 0.52, 1.7, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Token badge for weapons, food, morph gems, wind chime, surgery tools
        ctx.fillStyle = "#fff9ed";
        ctx.strokeStyle = isHovered ? "#e6a82e" : "#7c5838";
        ctx.lineWidth = isHovered ? 2.5 : 1.8;
        ctx.beginPath();
        ctx.arc(0, 0, b.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        const iconMap = {
          item_sword: "🗡️", item_gear: "⚙️", item_onigiri: "🍙", item_chili: "🌶️", item_clover: "🍀", item_shield: "🛡️",
          gem_split: "💎", gem_orbit_morph: "🌀", gem_nova_morph: "✴️", gem_bounce_morph: "🟡",
          relic_windchime: "🎐", tool_knife: "🔪", tool_fuse: "💊"
        };
        ctx.font = `${Math.round(b.r * 1.15)}px sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(iconMap[b.def.id] || "✨", 0, 1);
      }

      ctx.restore();

      // Tiny free sparkle or price pill at top-right (upright, unrotated)
      if (!b.free && b.price > 0) {
        ctx.save();
        ctx.fillStyle = "rgba(68, 49, 35, 0.85)";
        ctx.beginPath();
        ctx.roundRect(b.x + b.r * 0.35 - 10, b.y - b.r - 4, 22, 13, 6);
        ctx.fill();
        ctx.fillStyle = "#ffe680";
        ctx.font = "800 9.5px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(`${b.price}G`, b.x + b.r * 0.35 + 1, b.y - b.r + 3);
        ctx.restore();
      }
    }
  }
}

window.GravityBagEngine = GravityBagEngine;
