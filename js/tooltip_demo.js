// v8.6 Universal Hover Demo Animation Engine (js/tooltip_demo.js)
// Renders crisp, looping Amelicart storybook greybox/tactile Canvas 2D mini-demos inside
// tooltips, mobile mini-sheets, Camp cards, Codex entries, and UI tutorial buttons!

(function () {
  const W = 232;
  const H = 104;

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function easeOut(t) { return 1 - Math.pow(1 - clamp(t, 0, 1), 3); }
  function easeInOut(t) {
    const x = clamp(t, 0, 1);
    return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
  }

  function roundRect(ctx, x, y, w, h, r) {
    if (w <= 0 || h <= 0) return;
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  // Cute storybook slime sprite
  function drawMiniSlime(ctx, x, y, r, color, accent, squish = 0, facing = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = "rgba(56,36,20,0.18)";
    ctx.beginPath(); ctx.ellipse(0, r * 0.85, r * 0.95, r * 0.34, 0, 0, Math.PI * 2); ctx.fill();
    ctx.scale(facing * (1 + squish * 0.22), Math.max(0.55, 1 - squish * 0.18));
    ctx.fillStyle = color || "#ee6b47";
    ctx.strokeStyle = "#4f321e"; ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.05);
    ctx.bezierCurveTo(r * 1.15, -r * 0.4, r * 1.18, r * 0.85, 0, r * 0.85);
    ctx.bezierCurveTo(-r * 1.18, r * 0.85, -r * 1.15, -r * 0.4, 0, -r * 1.05);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = accent || "rgba(255,255,255,0.45)";
    ctx.globalAlpha = 0.55;
    ctx.beginPath(); ctx.ellipse(-r * 0.3, -r * 0.35, r * 0.26, r * 0.14, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    // Eyes
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.arc(-r * 0.22, r * 0.05, r * 0.22, 0, Math.PI * 2); ctx.arc(r * 0.34, r * 0.05, r * 0.22, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#3a2518";
    ctx.beginPath(); ctx.arc(-r * 0.16, r * 0.05, r * 0.11, 0, Math.PI * 2); ctx.arc(r * 0.40, r * 0.05, r * 0.11, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // Cute greybox enemy target dummy
  function drawMiniEnemy(ctx, x, y, r = 10, hit = false, hpRatio = 1, shield = false) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = "rgba(56,36,20,0.18)";
    ctx.beginPath(); ctx.ellipse(0, r * 0.85, r * 0.9, r * 0.32, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = hit ? "#fff4cc" : "#679c59";
    ctx.strokeStyle = "#3c5434"; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // Ears
    ctx.beginPath(); ctx.moveTo(-r * 0.7, -2); ctx.lineTo(-r * 1.25, -r * 0.4); ctx.lineTo(-r * 0.45, -r * 0.6); ctx.fill();
    // Eyes
    if (hit) {
      ctx.strokeStyle = "#3a2518"; ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-4, -3); ctx.lineTo(-1, 0); ctx.lineTo(-4, 3);
      ctx.moveTo(4, -3); ctx.lineTo(1, 0); ctx.lineTo(4, 3);
      ctx.stroke();
    } else {
      ctx.fillStyle = "#fff";
      ctx.beginPath(); ctx.arc(-3, -1, 2.3, 0, Math.PI * 2); ctx.arc(3, -1, 2.3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#2b1c12";
      ctx.beginPath(); ctx.arc(-3.5, -1, 1.2, 0, Math.PI * 2); ctx.arc(2.5, -1, 1.2, 0, Math.PI * 2); ctx.fill();
    }
    if (shield) {
      ctx.strokeStyle = "#8ee4ff"; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(0, 0, r + 3.5, 0, Math.PI * 2); ctx.stroke();
    }
    if (hpRatio < 1) {
      const bw = 20;
      ctx.fillStyle = "rgba(48,30,18,0.75)";
      roundRect(ctx, -bw / 2, -r - 7, bw, 3.6, 2); ctx.fill();
      ctx.fillStyle = hpRatio <= 0.25 ? "#ff5c5c" : "#8be068";
      roundRect(ctx, -bw / 2, -r - 7, Math.max(0, bw * clamp(hpRatio, 0, 1)), 3.6, 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawMiniHero(ctx, x, y, color = "#56a06e", tunic = "#4da2e8", shield = false) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = "rgba(56,36,20,0.18)";
    ctx.beginPath(); ctx.ellipse(0, 13, 10, 4, 0, 0, Math.PI * 2); ctx.fill();
    if (shield) {
      ctx.fillStyle = "rgba(130,210,250,0.22)"; ctx.strokeStyle = "#82d2fa"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 17, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.fillStyle = tunic; roundRect(ctx, -7, -1, 14, 12, 4); ctx.fill();
    ctx.fillStyle = "#f7be94"; ctx.beginPath(); ctx.arc(0, -7, 7.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(0, -10, 7.5, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#2b1c12"; ctx.beginPath(); ctx.arc(-2, -6.5, 1.3, 0, Math.PI * 2); ctx.arc(3, -6.5, 1.3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawGemBadge(ctx, x, y, color, accent, label = "💎") {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = color || "#ff7eb3";
    ctx.strokeStyle = "#4f321e"; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -11); ctx.lineTo(10, 0); ctx.lineTo(0, 11); ctx.lineTo(-10, 0); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = accent || "#fff"; ctx.globalAlpha = 0.7;
    ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(4, -1); ctx.lineTo(0, 2); ctx.lineTo(-4, -1); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function drawArenaBg(ctx, w, h, tag = "") {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, "#cfe9f7");
    grad.addColorStop(0.36, "#e6f5dc");
    grad.addColorStop(0.37, "#cde0a8");
    grad.addColorStop(1, "#b4ce88");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    // Subtle storybook ground oval
    ctx.fillStyle = "rgba(242,220,168,0.34)";
    ctx.beginPath(); ctx.ellipse(w * 0.5, h * 0.68, w * 0.44, h * 0.24, 0, 0, Math.PI * 2); ctx.fill();
    if (tag) drawStageTag(ctx, w, tag);
  }

  function drawBoardBg(ctx, w, h, tag = "") {
    ctx.fillStyle = "#5a4230";
    ctx.fillRect(0, 0, w, h);
    // Subtle 5x3 mini grid centered
    const cs = 24;
    const cols = 5, rows = 3;
    const ox = Math.floor((w - cols * cs) / 2);
    const oy = Math.floor((h - rows * cs) / 2) + 5;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = "#70533c";
        roundRect(ctx, ox + c * cs + 2, oy + r * cs + 2, cs - 4, cs - 4, 4);
        ctx.fill();
      }
    }
    if (tag) drawStageTag(ctx, w, tag);
    return { ox, oy, cs, cols, rows };
  }

  function drawStageTag(ctx, w, text) {
    ctx.save();
    ctx.font = "800 9.5px sans-serif";
    const tw = Math.min(w - 14, ctx.measureText(text).width + 12);
    ctx.fillStyle = "rgba(48, 30, 18, 0.82)";
    roundRect(ctx, 6, 5, tw, 16, 8); ctx.fill();
    ctx.fillStyle = "#ffe680";
    ctx.textAlign = "left"; ctx.textBaseline = "middle";
    ctx.fillText(text, 12, 13.5);
    ctx.restore();
  }

  function drawSparkRing(ctx, x, y, r, color, alpha = 0.8) {
    ctx.save();
    ctx.globalAlpha = clamp(alpha, 0, 1);
    ctx.strokeStyle = color; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(x, y, Math.max(1, r), 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  function drawProjectile(ctx, x, y, r, color, accent) {
    ctx.save();
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = accent || "#fff"; ctx.beginPath(); ctx.arc(x - r * 0.25, y - r * 0.25, r * 0.42, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawPointerHand(ctx, x, y, pressed = false) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(pressed ? 0.88 : 1, pressed ? 0.88 : 1);
    ctx.font = "16px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("👆", 0, 0);
    ctx.restore();
  }

  // === DEMO RESOLVER: maps ANY def / instance / spec to a crisp looping animation ===
  function resolveSpec(def, instance = null) {
    if (!def) return null;
    if (def.demoKind) return { kind: def.demoKind, def, instance };

    // 1. Support & Morph Gems (20 distinct animations!)
    if (def.isMorphGem && def.morphType) {
      return { kind: `gem_${def.morphType}`, def, instance };
    }

    // 2. Active Slimes (respects current board morph or beam shape if hovering a placed slime!)
    if (def.category === "active" && def.isSlime) {
      const morphs = instance?.computed?.morphs || [];
      const shapeType = instance?.shapeInfo?.type || instance?.computed?.shapeType || null;
      if (morphs.includes("meteor")) return { kind: "gem_meteor", def, instance };
      if (morphs.includes("boomerang")) return { kind: "gem_boomerang", def, instance };
      if (morphs.includes("turret")) return { kind: "gem_turret", def, instance };
      if (morphs.includes("mine")) return { kind: "gem_mine", def, instance };
      if (morphs.includes("spiral")) return { kind: "gem_spiral", def, instance };
      if (morphs.includes("beam_conv") || shapeType === "beam") return { kind: "gem_beam_conv", def, instance };
      return { kind: `slime_${def.id}`, def, instance };
    }

    // 3. Support Material Slimes (Pudding / Metal / Bubble)
    if (def.id === "slime_pudding" || def.id === "slime_metal" || def.id === "slime_bubble") {
      return { kind: def.id, def, instance };
    }

    // 4. Surgery Tools (Knife / Fuse / Mold)
    if (def.category === "tool" && def.toolType) {
      return { kind: `tool_${def.toolType}`, def, instance };
    }

    // 5. Expansion Containers / Bags
    if (def.category === "bag") {
      return { kind: "bag_container", def, instance };
    }

    // 6. Wind Chime (Empty-Space Relic)
    if (def.isEmptyRelic) {
      return { kind: "item_wind_chime", def, instance };
    }

    // 7. Shield Wall
    if (def.id === "item_shield") {
      return { kind: "item_shield", def, instance };
    }

    // 8. Swallowable Items (Sword / Gear / Onigiri / Chili / Clover) -> Drag-to-Swallow Tutorial!
    if (def.swallowable) {
      return { kind: "swallow_item", def, instance };
    }

    // 9. Heroes / Cores / Equipment / Recipes / Modes / Talents / Mechanics / Monsters
    if (def.id && def.id.startsWith("hero_")) return { kind: def.id, def, instance };
    if (def.id && def.id.endsWith("_core")) return { kind: def.id, def, instance };
    if (def.id && def.id.startsWith("recipe_")) return { kind: def.method === "swallow" ? "swallow_item" : "recipe_demo", def, instance };
    if (def.id && def.id.startsWith("eq_")) return { kind: "hud_equip", def, instance };
    if (def.branch && def.maxLevel) return { kind: "hud_talent", def, instance };
    if (def.maxWaves) return { kind: `mode_${def.id}`, def, instance };
    if (def.hpMult && def.dmgMult && def.id) return { kind: `diff_${def.id}`, def, instance };
    if (def.sizeTier) return { kind: `monster_${def.kind || def.id || "goblin"}`, def, instance };

    return { kind: "generic_pulse", def, instance };
  }

  // === MAIN DRAW DISPATCHER ===
  function renderFrame(ctx, spec, t) {
    const { kind, def } = spec;
    const color = def.color || "#ee6b47";
    const accent = def.accent || "#fff0b3";
    const cy = 62;

    // ------------------------------------------------------------------
    // A. ALL 20 SUPPORT & MORPH GEMS
    // ------------------------------------------------------------------
    if (kind === "gem_split") {
      drawArenaBg(ctx, W, H, "💎 扇形多重分裂");
      const p = (t % 1.8) / 1.8;
      drawMiniSlime(ctx, 36, cy, 13, "#69b8f5", "#fff", p < 0.18 ? 0.8 : 0);
      drawGemBadge(ctx, 18, cy + 16, color, accent);
      const enemies = [[188, 36], [196, 62], [188, 86]];
      const angles = [-0.26, 0, 0.26];
      const hit = p > 0.72;
      enemies.forEach(([ex, ey]) => drawMiniEnemy(ctx, ex, ey, 9.5, hit && p < 0.9, hit ? 0.55 : 1));
      if (p < 0.8) {
        const dist = easeOut(p / 0.75) * 148;
        angles.forEach(a => {
          const px = 46 + Math.cos(a) * dist, py = cy + Math.sin(a) * dist;
          drawProjectile(ctx, px, py, 5.5, color, accent);
        });
      } else {
        enemies.forEach(([ex, ey]) => drawSparkRing(ctx, ex, ey, (p - 0.8) * 70, accent, 1 - (p - 0.8) * 5));
      }
      return;
    }

    if (kind === "gem_orbit") {
      drawArenaBg(ctx, W, H, "🌀 召喚護體星環切割");
      drawMiniHero(ctx, 112, cy);
      drawGemBadge(ctx, 26, cy + 16, color, accent);
      const rad = 36;
      const ePos = [[150, 56], [76, 66]];
      ePos.forEach(([ex, ey], idx) => {
        const angHit = Math.abs(Math.sin(t * 3.2 + idx * Math.PI)) > 0.88;
        drawMiniEnemy(ctx, ex, ey, 9.5, angHit, 0.65);
      });
      ctx.save(); ctx.strokeStyle = "rgba(67,217,189,0.35)"; ctx.setLineDash([5, 5]); ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(112, cy, rad, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      for (let i = 0; i < 2; i++) {
        const a = t * 3.8 + i * Math.PI;
        const ox = 112 + Math.cos(a) * rad, oy = cy + Math.sin(a) * rad * 0.85;
        drawProjectile(ctx, ox, oy, 7.5, color, accent);
      }
      return;
    }

    if (kind === "gem_nova") {
      drawArenaBg(ctx, W, H, "✴️ 命中引爆 360° 新星");
      const p = (t % 2.0) / 2.0;
      drawMiniSlime(ctx, 32, cy, 12, "#ee6b47", "#ffd166", p < 0.15 ? 0.8 : 0);
      drawGemBadge(ctx, 18, cy + 16, color, accent);
      const tx = 148, ty = cy;
      drawMiniEnemy(ctx, tx, ty, 11, p > 0.38 && p < 0.56, p > 0.4 ? 0.4 : 1);
      drawMiniEnemy(ctx, 192, 42, 8.5, p > 0.72, p > 0.74 ? 0.55 : 1);
      drawMiniEnemy(ctx, 192, 84, 8.5, p > 0.72, p > 0.74 ? 0.55 : 1);
      if (p < 0.4) {
        const x = lerp(44, tx, p / 0.4);
        drawProjectile(ctx, x, cy, 6, color, accent);
      } else {
        const np = (p - 0.4) / 0.6;
        drawSparkRing(ctx, tx, ty, np * 52, color, 1 - np);
        for (let i = 0; i < 8; i++) {
          const a = (Math.PI * 2 * i) / 8 + 0.2;
          drawProjectile(ctx, tx + Math.cos(a) * np * 56, ty + Math.sin(a) * np * 42, 4.5, color, accent);
        }
      }
      return;
    }

    if (kind === "gem_bounce") {
      drawArenaBg(ctx, W, H, "🟡 四壁與敵群高速彈射");
      const pts = [[36, 62], [114, 34], [190, 56], [134, 88], [202, 74]];
      const p = (t % 2.2) / 2.2;
      const seg = Math.min(3, Math.floor(p * 4));
      const lt = (p * 4) - seg;
      drawMiniSlime(ctx, 30, 62, 12, "#f59d38", "#fff0c2", seg === 0 && lt < 0.3 ? 0.7 : 0);
      drawGemBadge(ctx, 16, 78, color, accent);
      [[114, 34], [190, 56], [134, 88]].forEach(([ex, ey], i) => {
        drawMiniEnemy(ctx, ex, ey, 9.5, seg === i + 1 && lt < 0.35, seg > i ? 0.55 : 1);
      });
      // Dotted trajectory preview
      ctx.save(); ctx.strokeStyle = "rgba(247,209,71,0.55)"; ctx.lineWidth = 1.6; ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.stroke(); ctx.restore();
      const bx = lerp(pts[seg][0], pts[seg + 1][0], lt);
      const by = lerp(pts[seg][1], pts[seg + 1][1], lt);
      drawProjectile(ctx, bx, by, 6.2, color, accent);
      return;
    }

    if (kind === "gem_chain") {
      drawArenaBg(ctx, W, H, "⛓️ 命中連鎖閃電彈跳");
      const p = (t % 1.8) / 1.8;
      drawMiniSlime(ctx, 32, cy, 12, "#f2c641", "#fff8c9", p < 0.16 ? 0.8 : 0);
      drawGemBadge(ctx, 18, cy + 16, color, accent);
      const tgts = [[102, 54], [150, 74], [198, 46]];
      tgts.forEach(([ex, ey], i) => {
        const hit = p > 0.25 + i * 0.16;
        drawMiniEnemy(ctx, ex, ey, 9.5, hit && p < 0.45 + i * 0.16, hit ? 0.55 : 1);
      });
      if (p > 0.2 && p < 0.85) {
        const hops = p > 0.56 ? 3 : p > 0.40 ? 2 : 1;
        ctx.save(); ctx.strokeStyle = "#78f0ff"; ctx.lineWidth = 2.8;
        let lx = 42, ly = cy;
        for (let i = 0; i < hops; i++) {
          const [tx, ty] = tgts[i];
          ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo((lx + tx) / 2, (ly + ty) / 2 - 9); ctx.lineTo(tx, ty); ctx.stroke();
          lx = tx; ly = ty;
        }
        ctx.restore();
      }
      return;
    }

    if (kind === "gem_fork") {
      drawArenaBg(ctx, W, H, "🔱 首次命中 ±35° 分岔");
      const p = (t % 1.9) / 1.9;
      drawMiniSlime(ctx, 30, cy, 12, "#c77dff", "#f2e0ff", p < 0.15 ? 0.8 : 0);
      drawGemBadge(ctx, 16, cy + 16, color, accent);
      drawMiniEnemy(ctx, 118, cy, 10, p > 0.42 && p < 0.62, p > 0.44 ? 0.55 : 1);
      drawMiniEnemy(ctx, 192, 34, 9, p > 0.8, p > 0.8 ? 0.6 : 1);
      drawMiniEnemy(ctx, 192, 88, 9, p > 0.8, p > 0.8 ? 0.6 : 1);
      if (p < 0.45) {
        drawProjectile(ctx, lerp(42, 118, p / 0.45), cy, 6, color, accent);
      } else {
        const fp = (p - 0.45) / 0.55;
        drawProjectile(ctx, lerp(118, 192, fp), lerp(cy, 34, fp), 5, color, accent);
        drawProjectile(ctx, lerp(118, 192, fp), lerp(cy, 88, fp), 5, color, accent);
      }
      return;
    }

    if (kind === "gem_echo") {
      drawArenaBg(ctx, W, H, "🔁 施法 0.24s 後殘影重放");
      const p = (t % 2.0) / 2.0;
      const sx = 36;
      // Ghost echo slime behind
      if (p > 0.24 && p < 0.72) {
        ctx.save(); ctx.globalAlpha = 0.45;
        drawMiniSlime(ctx, sx + 10, cy - 4, 13, color, accent, 0.7);
        ctx.restore();
      }
      drawMiniSlime(ctx, sx, cy, 12, "#7c6cf0", "#e5e0ff", p < 0.16 ? 0.8 : 0);
      drawGemBadge(ctx, 18, cy + 16, color, accent);
      const hit1 = p > 0.42 && p < 0.58, hit2 = p > 0.70 && p < 0.88;
      drawMiniEnemy(ctx, 186, cy, 11, hit1 || hit2, hit2 ? 0.3 : (p > 0.45 ? 0.65 : 1));
      if (p < 0.48) drawProjectile(ctx, lerp(48, 186, p / 0.48), cy, 6, "#a08cff", "#fff");
      if (p > 0.26 && p < 0.76) {
        ctx.save(); ctx.globalAlpha = 0.82;
        drawProjectile(ctx, lerp(48, 186, (p - 0.26) / 0.5), cy - 4, 5.2, "#d4bfff", "#fff");
        ctx.restore();
      }
      return;
    }

    if (kind === "gem_conc_aoe") {
      drawArenaBg(ctx, W, H, "🎯 縮範圍 → 單體爆發 +45%");
      const p = (t % 2.0) / 2.0;
      drawGemBadge(ctx, 26, cy, color, accent);
      const tx = 148, ty = cy;
      const shrink = easeInOut(Math.min(1, p / 0.55));
      const rad = lerp(42, 22, shrink);
      drawMiniEnemy(ctx, tx, ty, 12, p > 0.58 && p < 0.8, p > 0.6 ? 0.22 : 1);
      ctx.save(); ctx.strokeStyle = p > 0.55 ? "#ff4d2e" : "rgba(232,93,60,0.55)"; ctx.lineWidth = p > 0.55 ? 3.2 : 2;
      ctx.setLineDash([6, 4]); ctx.beginPath(); ctx.arc(tx, ty, rad, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      if (p > 0.56) {
        drawSparkRing(ctx, tx, ty, (p - 0.56) * 75, "#ffe066", 1 - (p - 0.56) * 2.4);
        ctx.save(); ctx.font = "900 13px sans-serif"; ctx.fillStyle = "#ffe066"; ctx.strokeStyle = "#4a2812"; ctx.lineWidth = 3;
        ctx.strokeText("+45%!", tx - 18, ty - 22 - (p - 0.56) * 18); ctx.fillText("+45%!", tx - 18, ty - 22 - (p - 0.56) * 18);
        ctx.restore();
      }
      return;
    }

    if (kind === "gem_inc_aoe") {
      drawArenaBg(ctx, W, H, "🌐 範圍擴大 +55% 覆蓋清場");
      const p = (t % 2.0) / 2.0;
      drawGemBadge(ctx, 26, cy, color, accent);
      const tx = 144, ty = cy;
      const rad = lerp(18, 52, easeOut(Math.min(1, p / 0.68)));
      const hits = p > 0.55;
      [[144, 62], [112, 46], [176, 48], [122, 82], [172, 80]].forEach(([ex, ey]) => {
        drawMiniEnemy(ctx, ex, ey, 8.5, hits && p < 0.82, hits ? 0.5 : 1);
      });
      ctx.save(); ctx.fillStyle = "rgba(94,201,168,0.22)"; ctx.beginPath(); ctx.arc(tx, ty, rad, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = color; ctx.lineWidth = 2.6; ctx.stroke(); ctx.restore();
      return;
    }

    if (kind === "gem_heavy_kb") {
      drawArenaBg(ctx, W, H, "🥊 超強擊退 → 💥 撞牆連鎖");
      const p = (t % 2.0) / 2.0;
      drawMiniSlime(ctx, 42, cy, 13, "#d94826", "#ffb84d", p < 0.2 ? 0.85 : 0);
      drawGemBadge(ctx, 20, cy + 16, color, accent);
      // Right arena wall
      ctx.fillStyle = "#7a5136"; ctx.fillRect(W - 14, 24, 14, H - 24);
      let ex = 104;
      let hitWall = false;
      if (p > 0.22 && p < 0.64) ex = lerp(104, W - 26, easeOut((p - 0.22) / 0.42));
      else if (p >= 0.64) { hitWall = true; ex = lerp(W - 26, W - 44, (p - 0.64) / 0.36); }
      drawMiniEnemy(ctx, ex, cy, 10.5, p > 0.22 && p < 0.78, hitWall ? 0.35 : (p > 0.22 ? 0.7 : 1));
      if (p < 0.28) drawProjectile(ctx, lerp(54, 104, p / 0.28), cy, 6.5, color, accent);
      if (hitWall) {
        drawSparkRing(ctx, W - 18, cy, (p - 0.64) * 90, "#ffe478", 1 - (p - 0.64) * 2.8);
        ctx.save(); ctx.font = "900 11px sans-serif"; ctx.fillStyle = "#ffe478"; ctx.strokeStyle = "#4a2812"; ctx.lineWidth = 3;
        ctx.strokeText("💥撞牆!", W - 62, 36); ctx.fillText("💥撞牆!", W - 62, 36); ctx.restore();
      }
      return;
    }

    if (kind === "gem_execute") {
      drawArenaBg(ctx, W, H, "💀 低血量處決斬殺");
      const p = (t % 1.9) / 1.9;
      drawMiniSlime(ctx, 44, cy, 12, color, accent, p > 0.3 && p < 0.5 ? 0.85 : 0);
      drawGemBadge(ctx, 20, cy + 16, color, accent);
      const ex = 156;
      if (p < 0.62) {
        drawMiniEnemy(ctx, ex, cy, 12, p > 0.46, 0.12);
      } else {
        drawSparkRing(ctx, ex, cy, (p - 0.62) * 95, "#ff85a2", 1 - (p - 0.62) * 2.6);
        ctx.save(); ctx.font = "900 12px sans-serif"; ctx.fillStyle = "#ff85a2"; ctx.strokeStyle = "#4a1b2b"; ctx.lineWidth = 3;
        ctx.strokeText("💀 處決!", ex - 22, cy - 16); ctx.fillText("💀 處決!", ex - 22, cy - 16); ctx.restore();
      }
      if (p > 0.42 && p < 0.72) {
        ctx.save(); ctx.strokeStyle = "#ff4d7d"; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.moveTo(ex - 16, cy - 16); ctx.lineTo(ex + 16, cy + 16);
        ctx.moveTo(ex + 16, cy - 16); ctx.lineTo(ex - 16, cy + 16); ctx.stroke(); ctx.restore();
      }
      return;
    }

    if (kind === "gem_leech") {
      drawArenaBg(ctx, W, H, "🩸 傷害轉化英雄生命回復");
      const p = (t % 2.0) / 2.0;
      const healDone = p > 0.72;
      drawMiniHero(ctx, 50, cy);
      // Mini hero HP bar rising
      ctx.fillStyle = "rgba(48,30,18,0.75)"; roundRect(ctx, 34, cy - 24, 32, 4.5, 2); ctx.fill();
      ctx.fillStyle = "#78e068"; roundRect(ctx, 34, cy - 24, 32 * (healDone ? 0.92 : 0.56), 4.5, 2); ctx.fill();
      drawGemBadge(ctx, 20, cy + 16, color, accent);
      drawMiniEnemy(ctx, 174, cy, 11, p > 0.22 && p < 0.42, p > 0.24 ? 0.55 : 1);
      if (p < 0.25) drawProjectile(ctx, lerp(62, 174, p / 0.25), cy, 5, "#ff7890", "#fff");
      else if (p < 0.78) {
        const lp = (p - 0.25) / 0.53;
        for (let k = 0; k < 3; k++) {
          const t2 = clamp(lp * 1.25 - k * 0.12, 0, 1);
          const ox = lerp(174, 50, t2);
          const oy = cy - Math.sin(t2 * Math.PI) * (20 + k * 6);
          drawProjectile(ctx, ox, oy, 4.2, "#ff5c7c", "#ffd6de");
        }
      } else {
        drawSparkRing(ctx, 50, cy, (p - 0.78) * 95, "#8be068", 1 - (p - 0.78) * 4.5);
      }
      return;
    }

    if (kind === "gem_homing") {
      drawArenaBg(ctx, W, H, "🧭 弧線自動追蹤導引");
      const p = (t % 2.0) / 2.0;
      drawMiniSlime(ctx, 34, cy + 8, 12, color, accent, p < 0.15 ? 0.8 : 0);
      drawGemBadge(ctx, 18, cy + 20, color, accent);
      const ex = 180, ey = 46 + Math.sin(t * 3.5) * 18;
      drawMiniEnemy(ctx, ex, ey, 9.5, p > 0.78, p > 0.8 ? 0.55 : 1);
      // Curved quadratic bezier homing path
      const cx1 = 96, cy1 = 18;
      ctx.save(); ctx.strokeStyle = "rgba(105,184,245,0.45)"; ctx.setLineDash([4, 4]); ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(44, cy + 8); ctx.quadraticCurveTo(cx1, cy1, ex, ey); ctx.stroke(); ctx.restore();
      const u = Math.min(1, p / 0.82);
      const bx = (1 - u) * (1 - u) * 44 + 2 * (1 - u) * u * cx1 + u * u * ex;
      const by = (1 - u) * (1 - u) * (cy + 8) + 2 * (1 - u) * u * cy1 + u * u * ey;
      drawProjectile(ctx, bx, by, 5.5, color, accent);
      return;
    }

    if (kind === "gem_haste") {
      drawArenaBg(ctx, W, H, "⚡ 冷卻縮短 -28% 極速連發");
      const p = (t % 1.4) / 1.4;
      drawMiniSlime(ctx, 36, cy, 12, color, accent, Math.abs(Math.sin(t * 16)) * 0.6);
      drawGemBadge(ctx, 18, cy + 16, color, accent);
      drawMiniEnemy(ctx, 190, cy, 11, Math.sin(t * 22) > 0.4, 1 - p * 0.65);
      for (let k = 0; k < 4; k++) {
        const u = (p + k * 0.25) % 1;
        drawProjectile(ctx, lerp(48, 190, u), cy + Math.sin(k * 2) * 5, 4.8, color, accent);
      }
      return;
    }

    if (kind === "gem_boomerang") {
      drawArenaBg(ctx, W, H, "🪃 穿透折返雙重斬擊");
      const p = (t % 2.1) / 2.1;
      drawMiniSlime(ctx, 34, cy, 12, color, accent, p < 0.14 ? 0.75 : 0);
      drawGemBadge(ctx, 18, cy + 16, color, accent);
      const going = p < 0.5;
      const u = going ? easeOut(p * 2) : 1 - easeInOut((p - 0.5) * 2);
      const bx = lerp(46, 200, u);
      const by = cy + (going ? -8 : 8) * Math.sin(u * Math.PI);
      [112, 164].forEach(ex => {
        const close = Math.abs(bx - ex) < 16;
        drawMiniEnemy(ctx, ex, cy, 9.5, close, going ? 0.7 : 0.35);
      });
      ctx.save(); ctx.translate(bx, by); ctx.rotate(t * 18);
      ctx.strokeStyle = color; ctx.lineWidth = 4.5; ctx.lineCap = "round";
      ctx.beginPath(); ctx.arc(0, 0, 10, -1.1, 1.1); ctx.stroke();
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(0, 0, 9, -0.8, 0.8); ctx.stroke(); ctx.restore();
      return;
    }

    if (kind === "gem_meteor") {
      drawArenaBg(ctx, W, H, "☄️ 延遲天降巨型隕石");
      const p = (t % 2.1) / 2.1;
      drawGemBadge(ctx, 24, cy + 14, color, accent);
      const tx = 142, ty = cy + 6;
      const landed = p > 0.62;
      [[124, 66], [156, 62], [142, 74]].forEach(([ex, ey]) => {
        const push = landed ? easeOut((p - 0.62) / 0.38) * 16 : 0;
        drawMiniEnemy(ctx, ex + (ex < tx ? -push : push), ey, 9, landed && p < 0.85, landed ? 0.35 : 1);
      });
      if (!landed) {
        const prog = p / 0.62;
        ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = 2.2; ctx.setLineDash([5, 4]);
        ctx.beginPath(); ctx.arc(tx, ty, 32, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = "rgba(255,87,51,0.22)"; ctx.beginPath(); ctx.arc(tx, ty, 32 * prog, 0, Math.PI * 2); ctx.fill(); ctx.restore();
        const mx = lerp(tx + 55, tx, prog), my = lerp(-12, ty, prog);
        drawProjectile(ctx, mx, my, 12, color, accent);
      } else {
        const ep = (p - 0.62) / 0.38;
        drawSparkRing(ctx, tx, ty, 20 + ep * 42, color, 1 - ep);
        drawSparkRing(ctx, tx, ty, 12 + ep * 28, accent, 1 - ep);
      }
      return;
    }

    if (kind === "gem_turret") {
      drawArenaBg(ctx, W, H, "🗼 部署自動索敵果凍砲台");
      const p = (t % 1.8) / 1.8;
      drawMiniSlime(ctx, 32, cy + 8, 11, "#9a8a78", "#fff");
      drawGemBadge(ctx, 18, cy + 20, color, accent);
      // Turret at center-left
      const tx = 86, ty = cy + 4;
      const fireP = (t % 0.6) / 0.6;
      ctx.save(); ctx.translate(tx, ty);
      ctx.fillStyle = "#8a603c"; ctx.strokeStyle = "#443123"; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.ellipse(0, 8, 12, 5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = color; ctx.beginPath(); ctx.arc(0, -1, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = accent; ctx.beginPath(); ctx.arc(-3, -4, 3, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      drawMiniEnemy(ctx, 188, cy, 10.5, fireP > 0.78, 1 - p * 0.55);
      drawProjectile(ctx, lerp(tx + 10, 188, fireP), lerp(ty - 2, cy, fireP), 5, color, accent);
      return;
    }

    if (kind === "gem_mine") {
      drawArenaBg(ctx, W, H, "💣 拋灑感應地雷連環爆");
      const p = (t % 2.2) / 2.2;
      drawMiniSlime(ctx, 32, cy, 11, color, accent);
      drawGemBadge(ctx, 18, cy + 16, color, accent);
      const ex = lerp(208, 134, clamp(p / 0.62, 0, 1));
      const boom = p > 0.62;
      drawMiniEnemy(ctx, ex, cy, 10, boom && p < 0.86, boom ? 0.3 : 1);
      [[102, 54], [134, 62], [116, 78]].forEach(([mx, my], idx) => {
        if (boom && idx === 1) {
          drawSparkRing(ctx, mx, my, (p - 0.62) * 95, "#ff7847", 1 - (p - 0.62) * 2.6);
        } else {
          ctx.fillStyle = "#b57a30"; ctx.beginPath(); ctx.arc(mx, my, 7, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = Math.sin(t * 14 + idx) > 0 ? "#ff4d3b" : "#ffe066";
          ctx.beginPath(); ctx.arc(mx, my, 2.8, 0, Math.PI * 2); ctx.fill();
        }
      });
      return;
    }

    if (kind === "gem_spiral") {
      drawArenaBg(ctx, W, H, "🌪️ 6 發螺旋風暴彈幕橫掃");
      const cx = 114, cy2 = cy;
      drawMiniSlime(ctx, cx, cy2, 11, color, accent, Math.sin(t * 6) * 0.25);
      drawGemBadge(ctx, 22, cy2 + 16, color, accent);
      drawMiniEnemy(ctx, 186, 52, 9, Math.sin(t * 7) > 0.5, 0.55);
      drawMiniEnemy(ctx, 48, 56, 9, Math.sin(t * 7 + 2) > 0.5, 0.55);
      const p = (t % 1.8) / 1.8;
      for (let i = 0; i < 6; i++) {
        const ang = t * 2.2 + (Math.PI * 2 * i) / 6 + p * 1.9;
        const rad = 14 + p * 56;
        drawProjectile(ctx, cx + Math.cos(ang) * rad, cy2 + Math.sin(ang) * rad * 0.72, 4.8, color, accent);
      }
      return;
    }

    if (kind === "gem_beam_conv") {
      drawArenaBg(ctx, W, H, "🔦 穿透掃射高壓雷射光柱");
      const p = (t % 1.9) / 1.9;
      drawMiniSlime(ctx, 36, cy, 12, color, accent, p > 0.2 && p < 0.8 ? 0.65 : 0);
      const sweep = lerp(-0.22, 0.22, p);
      const firing = p > 0.18 && p < 0.85;
      [[128, 56], [174, 66], [202, 58]].forEach(([ex, ey]) => {
        drawMiniEnemy(ctx, ex, ey, 9.5, firing, firing ? 0.45 : 1);
      });
      if (firing) {
        const ex = 44 + Math.cos(sweep) * 180, ey = cy + Math.sin(sweep) * 180;
        ctx.save(); ctx.lineCap = "round";
        ctx.strokeStyle = color; ctx.globalAlpha = 0.68; ctx.lineWidth = 14;
        ctx.beginPath(); ctx.moveTo(44, cy); ctx.lineTo(ex, ey); ctx.stroke();
        ctx.strokeStyle = "#fff"; ctx.globalAlpha = 0.95; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(44, cy); ctx.lineTo(ex, ey); ctx.stroke(); ctx.restore();
      }
      return;
    }

    // ------------------------------------------------------------------
    // B. 12 ACTIVE SLIMES (8 MELEE BRAWLERS vs 4 RANGED SPECIALISTS!)
    // ------------------------------------------------------------------
    if (kind === "slime_slime_pinball_2") {
      drawArenaBg(ctx, W, H, "⚔️ 近戰肉彈本體連續彈撞");
      const pts = [[38, 66], [116, 46], [180, 62], [136, 84], [48, 66]];
      const p = (t % 2.1) / 2.1;
      const seg = Math.min(3, Math.floor(p * 4));
      const lt = p * 4 - seg;
      [[116, 46], [180, 62], [136, 84]].forEach(([ex, ey], i) => {
        drawMiniEnemy(ctx, ex, ey, 9.5, seg === i + 1 && lt < 0.4, seg > i ? 0.5 : 1);
      });
      const sx = lerp(pts[seg][0], pts[seg + 1][0], easeInOut(lt));
      const sy = lerp(pts[seg][1], pts[seg + 1][1], easeInOut(lt));
      drawMiniSlime(ctx, sx, sy, 12.5, color, accent, 0.75, pts[seg + 1][0] >= pts[seg][0] ? 1 : -1);
      if (lt < 0.25 && seg > 0) drawSparkRing(ctx, pts[seg][0], pts[seg][1], lt * 110, accent, 1 - lt * 4);
      return;
    }

    if (kind === "slime_slime_orbit_2") {
      drawArenaBg(ctx, W, H, "⚔️ 近戰衝鋒＋自身旋風刀陣");
      const p = (t % 2.0) / 2.0;
      const sx = lerp(52, 134, Math.sin(p * Math.PI));
      drawMiniSlime(ctx, sx, cy, 12, color, accent, 0.25);
      drawMiniEnemy(ctx, 168, 56, 10, sx > 110, 0.55);
      drawMiniEnemy(ctx, 158, 80, 9.5, sx > 110, 0.65);
      for (let i = 0; i < 3; i++) {
        const a = t * 5.2 + (Math.PI * 2 * i) / 3;
        drawProjectile(ctx, sx + Math.cos(a) * 26, cy + Math.sin(a) * 22, 5.5, color, accent);
      }
      return;
    }

    if (kind === "slime_slime_magma_3") {
      drawArenaBg(ctx, W, H, "⚔️ 近戰重錘破盾震飛");
      const p = (t % 2.1) / 2.1;
      const lunge = p < 0.45 ? easeInOut(p / 0.45) : (p < 0.65 ? 1 : 1 - (p - 0.65) / 0.35);
      const sx = lerp(48, 128, lunge);
      const smashed = p >= 0.45;
      drawMiniSlime(ctx, sx, cy, 14.5, color, accent, smashed && p < 0.62 ? 0.95 : 0);
      drawMiniEnemy(ctx, smashed ? lerp(156, 186, clamp((p - 0.45) / 0.35, 0, 1)) : 156, cy, 12, smashed && p < 0.72, smashed ? 0.45 : 1, !smashed);
      if (smashed && p < 0.78) {
        drawSparkRing(ctx, 148, cy, (p - 0.45) * 140, "#ffb84d", 1 - (p - 0.45) * 3);
      }
      return;
    }

    if (kind === "slime_slime_acid_4" || kind === "slime_slime_honey_2") {
      const isHoney = kind === "slime_slime_honey_2";
      drawArenaBg(ctx, W, H, isHoney ? "⚔️ 近戰撲擊焦糖緩速＋微回血" : "⚔️ 近戰飛撲爆出易傷酸池");
      const p = (t % 2.1) / 2.1;
      const jump = p < 0.4 ? p / 0.4 : 1;
      const sx = lerp(46, 134, easeOut(jump));
      const sy = cy - (p < 0.4 ? Math.sin((p / 0.4) * Math.PI) * 26 : 0);
      const landed = p >= 0.4;
      if (landed) {
        ctx.save(); ctx.globalAlpha = 0.55; ctx.fillStyle = isHoney ? "#f5b841" : "#92c938";
        ctx.beginPath(); ctx.ellipse(146, cy + 8, 38, 16, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      }
      drawMiniSlime(ctx, sx, sy, 13, color, accent, landed && p < 0.55 ? 0.9 : 0);
      drawMiniEnemy(ctx, 164, cy + 2, 10.5, landed && Math.sin(t * 14) > 0.3, landed ? 0.5 : 1);
      return;
    }

    if (kind === "slime_slime_vortex_4") {
      drawArenaBg(ctx, W, H, "⚔️ 前排開出引力黑洞聚怪");
      const p = (t % 2.1) / 2.1;
      drawMiniSlime(ctx, 64, cy, 13.5, color, accent, 0.2);
      const vx = 148, vy = cy;
      ctx.save(); ctx.translate(vx, vy); ctx.rotate(t * 5);
      ctx.fillStyle = "rgba(128,94,214,0.34)"; ctx.beginPath(); ctx.arc(0, 0, 32, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#e4d4ff"; ctx.lineWidth = 2.2; ctx.setLineDash([7, 5]);
      ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      [[198, 38], [196, 86], [116, 38]].forEach(([sx, sy]) => {
        const pull = easeInOut(Math.min(1, p / 0.8));
        drawMiniEnemy(ctx, lerp(sx, vx, pull * 0.72), lerp(sy, vy, pull * 0.72), 8.5, p > 0.78, p > 0.8 ? 0.5 : 1);
      });
      return;
    }

    if (kind === "slime_slime_leaf_2") {
      drawArenaBg(ctx, W, H, "⚔️ 近距葉斬擊退＋治療友軍");
      const p = (t % 2.0) / 2.0;
      drawMiniHero(ctx, 46, cy);
      const sx = lerp(84, 126, Math.sin(clamp(p / 0.6, 0, 1) * Math.PI));
      const hit = p > 0.28 && p < 0.55;
      drawMiniSlime(ctx, sx, cy, 12, color, accent, hit ? 0.8 : 0);
      drawMiniEnemy(ctx, hit ? 168 : 154, cy, 10, hit, hit ? 0.65 : 1);
      if (p > 0.3) {
        drawSparkRing(ctx, 46, cy, (p - 0.3) * 44, "#8be068", 1 - (p - 0.3) * 1.4);
      }
      return;
    }

    if (kind === "slime_slime_fire_4" || (def.category === "active" && def.attackStyle === "melee")) {
      drawArenaBg(ctx, W, H, "⚔️ 近戰飛撲貼臉重壓衝擊");
      const p = (t % 2.0) / 2.0;
      const go = p < 0.42 ? easeOut(p / 0.42) : (p < 0.62 ? 1 : 1 - (p - 0.62) / 0.38);
      const sx = lerp(46, 134, go);
      const sy = cy - (p < 0.42 ? Math.sin((p / 0.42) * Math.PI) * 20 : 0);
      const hit = p >= 0.42 && p < 0.72;
      drawMiniSlime(ctx, sx, sy, 14, color, accent, hit ? 0.9 : 0);
      [[156, 56], [174, 72]].forEach(([ex, ey]) => drawMiniEnemy(ctx, ex, ey, 9.5, hit, p > 0.44 ? 0.5 : 1));
      if (hit) drawSparkRing(ctx, 148, cy, (p - 0.42) * 150, color, 1 - (p - 0.42) * 3.3);
      return;
    }

    if (kind === "slime_slime_frost_4" || kind === "slime_slime_volt_1" || kind === "slime_slime_crystal_2" || kind === "slime_slime_cloud_2") {
      const label = kind.includes("frost") ? "🏹 遠程寒冰減速掩護" : kind.includes("volt") ? "🏹 遠程跳躍連鎖電弧" : kind.includes("crystal") ? "🏹 遠程稜鏡三段彈射" : "🏹 留白格越多威力越強";
      drawArenaBg(ctx, W, H, label);
      const p = (t % 1.8) / 1.8;
      drawMiniSlime(ctx, 38, cy, 12.5, color, accent, p < 0.16 ? 0.75 : 0);
      const hit = p > 0.68;
      drawMiniEnemy(ctx, 184, cy, 11, hit && p < 0.88, hit ? 0.55 : 1);
      if (kind.includes("volt") && p > 0.25 && p < 0.75) {
        ctx.save(); ctx.strokeStyle = "#ffe869"; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(50, cy); ctx.lineTo(118, cy - 10); ctx.lineTo(184, cy); ctx.stroke(); ctx.restore();
      } else if (p < 0.72) {
        drawProjectile(ctx, lerp(50, 184, p / 0.72), cy, 6, color, accent);
      } else {
        drawSparkRing(ctx, 184, cy, (p - 0.72) * 110, color, 1 - (p - 0.72) * 3.5);
      }
      return;
    }

    // ------------------------------------------------------------------
    // C. SUPPORT MATERIAL SLIMES (Pudding / Metal / Bubble)
    // ------------------------------------------------------------------
    if (kind === "slime_pudding") {
      const g = drawBoardBg(ctx, W, H, "🍮 鄰接光環：相鄰史萊姆充能 +20%");
      const p = (t % 2.0) / 2.0;
      const cx = g.ox + 2.5 * g.cs, cy2 = g.oy + 1.5 * g.cs;
      drawSparkRing(ctx, cx, cy2, 22 + p * 26, "#ffd95a", 0.75 * (1 - p));
      drawMiniSlime(ctx, g.ox + 1.5 * g.cs, cy2, 9.5, "#ee6b47", "#ffd166", Math.sin(t * 9) * 0.25);
      drawMiniSlime(ctx, cx, cy2, 11, color, accent, Math.sin(t * 6) * 0.3);
      drawMiniSlime(ctx, g.ox + 3.5 * g.cs, cy2, 9.5, "#52b4e3", "#dff6ff", Math.sin(t * 9 + 1) * 0.25);
      drawMiniSlime(ctx, cx, g.oy + 0.5 * g.cs, 9, "#73bf56", "#dff7c6", Math.sin(t * 9 + 2) * 0.25);
      return;
    }

    if (kind === "slime_metal") {
      const g = drawBoardBg(ctx, W, H, "⚙️ 鄰接施法 → 主角 +4 護盾＋施壓");
      const p = (t % 2.0) / 2.0;
      const lx = g.ox + 1.5 * g.cs, rx = g.ox + 3.0 * g.cs, cy2 = g.oy + 1.5 * g.cs;
      drawMiniSlime(ctx, lx, cy2, 10.5, "#ee6b47", "#ffd166", p < 0.2 ? 0.85 : 0);
      ctx.fillStyle = color; ctx.strokeStyle = "#e3ebf5"; ctx.lineWidth = 2;
      roundRect(ctx, rx - 10, cy2 - 10, 20, 20, 5); ctx.fill(); ctx.stroke();
      if (p > 0.25 && p < 0.75) drawSparkRing(ctx, rx, cy2, (p - 0.25) * 90, "#9edbff", 1 - (p - 0.25) * 2);
      ctx.font = "12px sans-serif"; ctx.textAlign = "center"; ctx.fillStyle = "#d9f4ff";
      ctx.fillText("🛡+4", rx, cy2 - 16);
      return;
    }

    if (kind === "slime_bubble") {
      const g = drawBoardBg(ctx, W, H, "🫧 鄰居施法 3 次 → 紫波爆破＋回血");
      const p = (t % 2.2) / 2.2;
      const cx = g.ox + 2.5 * g.cs, cy2 = g.oy + 1.5 * g.cs;
      const burst = p > 0.72;
      const grow = burst ? 0 : p * 0.5;
      drawMiniSlime(ctx, cx, cy2, 11 * (1 + grow), color, accent, burst ? 1.1 : 0);
      if (burst) drawSparkRing(ctx, cx, cy2, (p - 0.72) * 165, "#e4b3ff", 1 - (p - 0.72) * 3.5);
      else drawSparkRing(ctx, cx, cy2, 24 - ((t * 34) % 16), "#fff0ff", 0.65);
      return;
    }

    // ------------------------------------------------------------------
    // D. SWALLOWABLE ITEMS, WIND CHIME, SHIELD & 3 SURGERY TOOLS
    // ------------------------------------------------------------------
    if (kind === "swallow_item") {
      const iconMap = { item_sword: "🗡️", item_onigiri: "🍙", item_chili: "🌶️", item_gear: "⚙️", item_clover: "🍀" };
      const icon = iconMap[def.id] || "✨";
      const g = drawBoardBg(ctx, W, H, `🫧 拖進史萊姆肚內零佔格吞噬！`);
      const p = (t % 2.4) / 2.4;
      const sx = g.ox + 3.2 * g.cs, sy = g.oy + 1.5 * g.cs;
      const swallowed = p > 0.56;
      drawMiniSlime(ctx, sx, sy, 17, "#ee6b47", "#ffd166", swallowed && p < 0.75 ? 1.05 : 0);
      if (!swallowed) {
        const u = easeInOut(clamp(p / 0.56, 0, 1));
        const ix = lerp(g.ox + 1.1 * g.cs, sx, u);
        const iy = lerp(sy, sy - 6, Math.sin(u * Math.PI));
        ctx.font = "16px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(icon, ix, iy);
        drawPointerHand(ctx, ix + 6, iy + 13, true);
      } else {
        // Item glows inside transparent slime belly!
        ctx.save(); ctx.globalAlpha = 0.85;
        ctx.font = "13px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(icon, sx, sy + 2);
        ctx.restore();
        drawSparkRing(ctx, sx, sy, (p - 0.56) * 95, "#ffe680", 1 - (p - 0.56) * 2.2);
      }
      return;
    }

    if (kind === "item_wind_chime") {
      const g = drawBoardBg(ctx, W, H, "🎐 周圍留白越多 → 同行同列增傷");
      const cx = g.ox + 2 * g.cs, cy2 = g.oy + 1 * g.cs;
      // Highlight empty cells with swaying mint grass
      const empties = [[1, 0], [2, 0], [3, 0], [1, 1], [3, 1], [1, 2], [2, 2], [3, 2]];
      empties.forEach(([c, r]) => {
        ctx.fillStyle = "rgba(122,214,176,0.34)";
        roundRect(ctx, g.ox + c * g.cs + 2, g.oy + r * g.cs + 2, g.cs - 4, g.cs - 4, 4); ctx.fill();
      });
      ctx.font = "15px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("🎐", cx + g.cs * 0.5, cy2 + g.cs * 0.5);
      drawMiniSlime(ctx, g.ox + 0.5 * g.cs, cy2 + g.cs * 0.5, 9, "#9fd4f5", "#fff", Math.sin(t * 7) * 0.35);
      drawMiniSlime(ctx, g.ox + 4.5 * g.cs, cy2 + g.cs * 0.5, 9, "#ee6b47", "#ffd166", Math.sin(t * 7) * 0.35);
      return;
    }

    if (kind === "item_shield") {
      drawArenaBg(ctx, W, H, "🛡️ 開戰護盾＋25% 反彈敵彈");
      const p = (t % 2.0) / 2.0;
      drawMiniHero(ctx, 52, cy, "#56a06e", "#4da2e8", true);
      drawMiniEnemy(ctx, 188, cy, 10.5, p > 0.85, p > 0.86 ? 0.6 : 1);
      if (p < 0.45) {
        drawProjectile(ctx, lerp(176, 68, p / 0.45), cy, 5, "#ff684a", "#ffe6b3");
      } else {
        drawSparkRing(ctx, 68, cy, (p - 0.45) * 65, "#8ce0ff", 1 - (p - 0.45) * 2.5);
        drawProjectile(ctx, lerp(68, 188, (p - 0.45) / 0.55), cy, 5.5, "#8ce0ff", "#fff");
      }
      return;
    }

    if (kind === "tool_cut") {
      const g = drawBoardBg(ctx, W, H, "🔪 拖到大型史萊姆 → 一刀切成兩隻");
      const p = (t % 2.2) / 2.2;
      const cx = g.ox + 2.5 * g.cs, cy2 = g.oy + 1.5 * g.cs;
      if (p < 0.52) {
        drawMiniSlime(ctx, cx, cy2, 16, "#52b4e3", "#dff6ff", p > 0.35 ? 0.6 : 0);
        const ky = lerp(cy2 - 28, cy2 + 24, easeInOut(p / 0.52));
        ctx.strokeStyle = "#fff"; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(cx, cy2 - 22); ctx.lineTo(cx, ky); ctx.stroke();
        ctx.font = "15px sans-serif"; ctx.fillText("🔪", cx + 4, ky);
      } else {
        const sep = easeOut((p - 0.52) / 0.48) * 24;
        drawMiniSlime(ctx, cx - sep, cy2, 10.5, "#52b4e3", "#dff6ff", 0.3);
        drawMiniSlime(ctx, cx + sep, cy2, 10.5, "#52b4e3", "#dff6ff", 0.3);
      }
      return;
    }

    if (kind === "tool_fuse" || kind === "recipe_demo" || kind === "ui_synthesize") {
      const g = drawBoardBg(ctx, W, H, "✨ 相鄰異色搓合 → 雙色進階進化");
      const p = (t % 2.2) / 2.2;
      const cx = g.ox + 2.5 * g.cs, cy2 = g.oy + 1.5 * g.cs;
      if (p < 0.55) {
        const pull = easeInOut(p / 0.55);
        drawMiniSlime(ctx, lerp(cx - 26, cx - 4, pull), cy2, 11.5, def.color || "#ee6b47", "#ffd166");
        drawMiniSlime(ctx, lerp(cx + 26, cx + 4, pull), cy2, 11.5, def.secondColor || "#52b4e3", "#dff6ff");
      } else {
        drawMiniSlime(ctx, cx, cy2, 15.5, def.color || "#ee6b47", def.secondColor || "#52b4e3", p < 0.72 ? 0.9 : 0.15);
        ctx.font = "13px sans-serif"; ctx.textAlign = "center"; ctx.fillText("👑", cx, cy2 - 19);
        drawSparkRing(ctx, cx, cy2, (p - 0.55) * 115, "#ffe46b", 1 - (p - 0.55) * 2.2);
      }
      return;
    }

    if (kind === "tool_mold") {
      const g = drawBoardBg(ctx, W, H, "🍪 重壓變形：2×2 方塊 ↔ 1×4 光柱");
      const p = (t % 2.4) / 2.4;
      const cy2 = g.oy + 1.5 * g.cs;
      const morphed = p > 0.52;
      ctx.fillStyle = "#ee6b47"; ctx.strokeStyle = "#4f321e"; ctx.lineWidth = 2;
      if (!morphed) {
        roundRect(ctx, g.ox + 1.5 * g.cs + 2, g.oy + 0.5 * g.cs + 2, g.cs * 2 - 4, g.cs * 2 - 4, 10); ctx.fill(); ctx.stroke();
      } else {
        roundRect(ctx, g.ox + 0.5 * g.cs + 2, g.oy + 1.0 * g.cs + 2, g.cs * 4 - 4, g.cs - 4, 10); ctx.fill(); ctx.stroke();
        drawSparkRing(ctx, g.ox + 2.5 * g.cs, cy2, (p - 0.52) * 110, "#ffe066", 1 - (p - 0.52) * 2.1);
      }
      return;
    }

    if (kind === "bag_container") {
      const g = drawBoardBg(ctx, W, H, "🎒 貼鄰棋盤擴張新格子＋特殊加成");
      const p = (t % 2.0) / 2.0;
      const pulse = 0.55 + 0.45 * Math.sin(p * Math.PI * 2);
      const cells = def.cells || [[0, 0], [1, 0]];
      cells.forEach(([dx, dy]) => {
        ctx.fillStyle = def.tileTint || "rgba(122,214,176,0.45)";
        ctx.strokeStyle = "#ffe680"; ctx.lineWidth = 2;
        roundRect(ctx, g.ox + (1 + dx) * g.cs + 2, g.oy + (1 + dy) * g.cs + 2, g.cs - 4, g.cs - 4, 5);
        ctx.fill(); ctx.globalAlpha = pulse; ctx.stroke(); ctx.globalAlpha = 1;
      });
      return;
    }

    // ------------------------------------------------------------------
    // E. UI ACTION MICRO-TUTORIALS (Rally Flag / Rotate / Spit / Reroll)
    // ------------------------------------------------------------------
    if (kind === "ui_rally") {
      drawArenaBg(ctx, W, H, "🚩 點擊草地插旗 → 全隊 +25% 衝刺閃紅圈");
      const p = (t % 2.6) / 2.6;
      const dangerX = 112, dangerY = 64;
      // Red chalk telegraph circle
      const blast = p > 0.72;
      if (!blast) {
        const prog = p / 0.72;
        ctx.save(); ctx.strokeStyle = "#e85a4f"; ctx.lineWidth = 2.4; ctx.setLineDash([6, 4]);
        ctx.beginPath(); ctx.arc(dangerX, dangerY, 34, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = "rgba(232,90,79,0.22)"; ctx.beginPath(); ctx.arc(dangerX, dangerY, 34 * prog, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      } else {
        drawSparkRing(ctx, dangerX, dangerY, 34 + (p - 0.72) * 50, "#ff5c4d", 1 - (p - 0.72) * 3.5);
      }
      // Plant flag on safe left grass at p=0.22!
      const fx = 42, fy = 62;
      if (p > 0.20) {
        ctx.strokeStyle = "#6f4228"; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(fx, fy + 8); ctx.lineTo(fx, fy - 14); ctx.stroke();
        ctx.fillStyle = "#f26b4e";
        ctx.beginPath(); ctx.moveTo(fx + 1, fy - 13); ctx.lineTo(fx + 15, fy - 9); ctx.lineTo(fx + 1, fy - 4); ctx.closePath(); ctx.fill();
      }
      if (p > 0.14 && p < 0.34) drawPointerHand(ctx, fx, fy + 10, true);
      const moveU = easeOut(clamp((p - 0.25) / 0.42, 0, 1));
      const hx = lerp(dangerX, fx + 12, moveU);
      drawMiniHero(ctx, hx, dangerY);
      drawMiniSlime(ctx, hx + 16, dangerY + 8, 9.5, "#ee6b47", "#ffd166", moveU > 0 && moveU < 1 ? 0.5 : 0, -1);
      return;
    }

    if (kind === "ui_rotate") {
      const g = drawBoardBg(ctx, W, H, "↻ 旋轉 90° 巧妙塞入窄縫空位");
      const p = (t % 2.0) / 2.0;
      const cx = g.ox + 2.5 * g.cs, cy2 = g.oy + 1.5 * g.cs;
      const ang = p < 0.5 ? 0 : easeOut((p - 0.5) / 0.32) * (Math.PI / 2);
      ctx.save(); ctx.translate(cx, cy2); ctx.rotate(ang);
      ctx.fillStyle = "#f59d38"; ctx.strokeStyle = "#4f321e"; ctx.lineWidth = 2;
      roundRect(ctx, -22, -10, 44, 20, 8); ctx.fill(); ctx.stroke(); ctx.restore();
      return;
    }

    if (kind === "ui_spit") {
      const g = drawBoardBg(ctx, W, H, "🫧 吐出肚內已吞噬的裝備");
      const p = (t % 2.0) / 2.0;
      const sx = g.ox + 1.8 * g.cs, sy = g.oy + 1.5 * g.cs;
      drawMiniSlime(ctx, sx, sy, 15, "#ee6b47", "#ffd166", p > 0.35 && p < 0.55 ? 0.9 : 0);
      const u = easeOut(clamp((p - 0.35) / 0.5, 0, 1));
      const ix = lerp(sx, g.ox + 3.8 * g.cs, u);
      const iy = sy - Math.sin(u * Math.PI) * 18;
      ctx.font = "15px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("🗡️", ix, iy);
      return;
    }

    // ------------------------------------------------------------------
    // F. HEROES & CORES
    // ------------------------------------------------------------------
    if (kind === "hero_green" || kind === "hero_bobo" || kind === "hero_ding" || kind === "hero_dango") {
      const map = {
        hero_green: ["🧢 元素附魔劍氣＋破防易傷", "#56a06e", "#4da2e8"],
        hero_bobo: ["🫧 吹口哨全隊史萊姆加速回血", "#5cb8e4", "#e88b5a"],
        hero_ding: ["⚙️ 走位自動埋設高壓地雷", "#d49b38", "#8e6cc4"],
        hero_dango: ["🍙 拋出飯糰誘餌吸怪聚團", "#e67365", "#f2c14e"]
      };
      const [tag, c1, c2] = map[kind];
      drawArenaBg(ctx, W, H, tag);
      const p = (t % 2.0) / 2.0;
      drawMiniHero(ctx, 56, cy, c1, c2, kind === "hero_bobo");
      if (kind === "hero_green") {
        drawMiniEnemy(ctx, 182, cy, 11, p > 0.65, p > 0.65 ? 0.55 : 1);
        drawProjectile(ctx, lerp(68, 182, Math.min(1, p / 0.7)), cy, 6.5, "#69db7c", "#d8f5a2");
      } else if (kind === "hero_bobo") {
        drawMiniSlime(ctx, 116, 48, 10, "#52b4e3", "#fff", Math.sin(t * 10) * 0.4);
        drawMiniSlime(ctx, 128, 76, 10, "#ee6b47", "#ffd166", Math.sin(t * 10) * 0.4);
        drawSparkRing(ctx, 56, cy, p * 95, "#7fe0ff", 1 - p);
      } else if (kind === "hero_ding") {
        ctx.fillStyle = "#c98b32"; ctx.beginPath(); ctx.arc(116, cy, 7.5, 0, Math.PI * 2); ctx.fill();
        drawMiniEnemy(ctx, lerp(196, 118, Math.min(1, p / 0.68)), cy, 10, p > 0.68, p > 0.68 ? 0.45 : 1);
        if (p > 0.68) drawSparkRing(ctx, 116, cy, (p - 0.68) * 120, "#ff8c42", 1 - (p - 0.68) * 3);
      } else {
        ctx.font = "18px sans-serif"; ctx.textAlign = "center"; ctx.fillText("🍙", 136, cy + 5);
        [[192, 42], [194, 82]].forEach(([ex, ey]) => drawMiniEnemy(ctx, lerp(ex, 152, p), lerp(ey, cy, p), 9.5));
      }
      return;
    }

    if (kind === "pressure_core" || kind === "bounce_core" || kind === "crystal_core") {
      const tag = kind === "pressure_core" ? "🔥 夾壓紅溫 → 高壓爆漿爆發" : kind === "bounce_core" ? "⚡ 彈珠共振 → 全盤震動連發" : "💎 吞噬寶石 → 寒晶形態質變";
      drawArenaBg(ctx, W, H, tag);
      const p = (t % 2.0) / 2.0;
      drawMiniSlime(ctx, 116, cy, 15 + (kind === "pressure_core" ? p * 4 : 0), color, accent, p > 0.65 ? 1.0 : 0.2);
      if (p > 0.65) drawSparkRing(ctx, 116, cy, (p - 0.65) * 140, color, 1 - (p - 0.65) * 2.8);
      return;
    }

    // ------------------------------------------------------------------
    // G. ALL MONSTERS & BOSSES (Live Battlefield Hover + Codex Waves!)
    // ------------------------------------------------------------------
    if (kind.startsWith("monster_")) {
      const mKind = kind.replace("monster_", "");
      const p = (t % 2.4) / 2.4;
      if (mKind === "shroom_brute") {
        drawArenaBg(ctx, W, H, "🍄 蓄力紅圈 → 孢子重砸緩速");
        const slam = p > 0.65;
        if (!slam) {
          ctx.save(); ctx.strokeStyle = "#e85a4f"; ctx.lineWidth = 2.4; ctx.setLineDash([6, 4]);
          ctx.beginPath(); ctx.arc(138, cy, 34, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = "rgba(232,90,79,0.22)"; ctx.beginPath(); ctx.arc(138, cy, 34 * (p / 0.65), 0, Math.PI * 2); ctx.fill(); ctx.restore();
        } else {
          drawSparkRing(ctx, 138, cy, 24 + (p - 0.65) * 75, "#e85a4f", 1 - (p - 0.65) * 2.8);
        }
        drawMiniHero(ctx, lerp(110, 56, easeOut(clamp(p / 0.55, 0, 1))), cy);
        drawMiniEnemy(ctx, 138, cy, 13, false, 1);
        return;
      }
      if (mKind === "knight") {
        drawArenaBg(ctx, W, H, "🛡️ 舉盾減傷 55%＋免擊退（破甲/繞背）");
        const guarding = p < 0.62;
        drawMiniSlime(ctx, 42, cy, 11.5, "#ee6b47", "#ffd166", p < 0.2 ? 0.8 : 0);
        drawMiniEnemy(ctx, 160, cy, 13, !guarding && p > 0.7, guarding ? 0.92 : 0.55);
        if (guarding) {
          ctx.save(); ctx.strokeStyle = "#e8f4ff"; ctx.lineWidth = 4.5; ctx.lineCap = "round";
          ctx.beginPath(); ctx.arc(146, cy, 16, Math.PI - 0.9, Math.PI + 0.9); ctx.stroke(); ctx.restore();
        }
        drawProjectile(ctx, lerp(54, 146, (t * 1.4) % 1), cy, 5, "#ee6b47", "#ffd166");
        return;
      }
      if (mKind === "mage") {
        drawArenaBg(ctx, W, H, "🔮 鎖定落雷紅圈 ＋ 幫前排套盾");
        const strike = p > 0.68;
        drawMiniHero(ctx, lerp(78, 36, easeOut(clamp((p - 0.15) / 0.45, 0, 1))), cy);
        if (!strike) {
          ctx.save(); ctx.strokeStyle = "#a06cd5"; ctx.lineWidth = 2.4; ctx.setLineDash([5, 4]);
          ctx.beginPath(); ctx.arc(78, cy, 26, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = "rgba(160,108,213,0.24)"; ctx.beginPath(); ctx.arc(78, cy, 26 * (p / 0.68), 0, Math.PI * 2); ctx.fill(); ctx.restore();
        } else {
          drawSparkRing(ctx, 78, cy, 22 + (p - 0.68) * 65, "#d4b3ff", 1 - (p - 0.68) * 3);
        }
        drawMiniEnemy(ctx, 152, cy + 4, 11, false, 0.8, true);
        drawMiniEnemy(ctx, 192, cy - 4, 10, false, 1);
        return;
      }
      if (mKind === "elite_slime_guard") {
        drawArenaBg(ctx, W, H, "🔵 紅箭頭衝撞 → 1.8s 暈眩破綻 (+35%)");
        const rush = p > 0.44 && p < 0.64;
        const stag = p >= 0.64;
        if (p <= 0.44) {
          ctx.save(); ctx.strokeStyle = "#e85a4f"; ctx.lineWidth = 2.2; ctx.setLineDash([6, 4]);
          roundRect(ctx, 56, cy - 16, 116, 32, 8); ctx.stroke();
          ctx.fillStyle = "rgba(232,90,79,0.2)"; roundRect(ctx, 56 + 116 * (1 - p / 0.44), cy - 16, 116 * (p / 0.44), 32, 8); ctx.fill(); ctx.restore();
        }
        const ex = p <= 0.44 ? 174 : rush ? lerp(174, 70, (p - 0.44) / 0.2) : 70;
        drawMiniEnemy(ctx, ex, cy, 14.5, stag && Math.sin(t * 20) > 0, stag ? 0.55 : 1);
        if (stag) {
          for (let k = 0; k < 3; k++) {
            const a = t * 7 + (k * Math.PI * 2) / 3;
            ctx.fillStyle = "#ffe45e"; ctx.beginPath(); ctx.arc(ex + Math.cos(a) * 14, cy - 16 + Math.sin(a) * 4, 3, 0, Math.PI * 2); ctx.fill();
          }
        }
        drawMiniHero(ctx, 42, cy - 18);
        return;
      }
      if (mKind === "golem") {
        drawArenaBg(ctx, W, H, "🗿 破岩殼護盾 → 1.6s 暈眩＋三道石浪");
        const broke = p > 0.58;
        drawMiniSlime(ctx, 46, cy, 12, "#d94826", "#ffb84d", p > 0.45 && p < 0.62 ? 0.9 : 0);
        drawMiniEnemy(ctx, 162, cy, 16, broke && p < 0.85, broke ? 0.6 : 1, !broke);
        if (broke) {
          drawSparkRing(ctx, 162, cy, (p - 0.58) * 120, "#ffe570", 1 - (p - 0.58) * 2.4);
          for (let k = 0; k < 3; k++) {
            const a = t * 7 + (k * Math.PI * 2) / 3;
            ctx.fillStyle = "#ffe45e"; ctx.beginPath(); ctx.arc(162 + Math.cos(a) * 15, cy - 19 + Math.sin(a) * 4, 3, 0, Math.PI * 2); ctx.fill();
          }
        }
        return;
      }
      if (mKind === "boss_king_slime") {
        drawArenaBg(ctx, W, H, "👑 泰山壓頂紅圈 → 壓扁 1.6s 破綻反打");
        const leaping = p < 0.52;
        const air = leaping ? Math.sin((p / 0.52) * Math.PI) * 20 : 0;
        const kx = leaping ? lerp(178, 114, p / 0.52) : 114;
        const ky = cy + 8 - air;
        if (leaping) {
          ctx.save(); ctx.strokeStyle = "#ff5c4d"; ctx.lineWidth = 2.4; ctx.setLineDash([6, 4]);
          ctx.beginPath(); ctx.arc(114, cy + 8, 28, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = "rgba(255,92,77,0.22)"; ctx.beginPath(); ctx.arc(114, cy + 8, 28 * (p / 0.52), 0, Math.PI * 2); ctx.fill(); ctx.restore();
        } else {
          drawSparkRing(ctx, 114, cy + 8, (p - 0.52) * 100, "#ffe570", 1 - (p - 0.52) * 2.1);
        }
        drawMiniSlime(ctx, kx, ky, 15.5, "#4ca6f0", "#ffd447", !leaping ? 1.25 : 0);
        if (!leaping) {
          for (let k = 0; k < 3; k++) {
            const a = t * 7 + (k * Math.PI * 2) / 3;
            ctx.fillStyle = "#ffe45e"; ctx.beginPath(); ctx.arc(114 + Math.cos(a) * 17, cy - 10 + Math.sin(a) * 4, 3, 0, Math.PI * 2); ctx.fill();
          }
        }
        drawMiniHero(ctx, 42, cy + 8);
        return;
      }
      if (mKind === "boss_dragon" || mKind === "boss_frost_dragon") {
        const isFrost = mKind === "boss_frost_dragon";
        drawArenaBg(ctx, W, H, isFrost ? "❄️ 冰龍吐息掃射 ＋ 50% 龍鱗破盾" : "🐉 魔龍吐息掃射 ＋ 50% 龍鱗破盾");
        const firing = p > 0.45 && p < 0.85;
        const bCol = isFrost ? "#4fc3f7" : "#ff5733";
        if (p <= 0.45) {
          ctx.save(); ctx.strokeStyle = bCol; ctx.lineWidth = 2.4; ctx.setLineDash([8, 5]);
          roundRect(ctx, 20, cy - 16, 150, 32, 10); ctx.stroke();
          ctx.fillStyle = isFrost ? "rgba(79,195,247,0.2)" : "rgba(255,87,51,0.2)";
          roundRect(ctx, 20 + 150 * (1 - p / 0.45), cy - 16, 150 * (p / 0.45), 32, 10); ctx.fill(); ctx.restore();
        } else if (firing) {
          ctx.fillStyle = bCol; ctx.globalAlpha = 0.65; roundRect(ctx, 18, cy - 16, 154, 32, 12); ctx.fill();
          ctx.fillStyle = isFrost ? "#e8faff" : "#fff0a8"; ctx.globalAlpha = 0.9; roundRect(ctx, 18, cy - 7, 154, 14, 7); ctx.fill();
          ctx.globalAlpha = 1;
        }
        drawMiniHero(ctx, 56, cy + (p > 0.28 ? 24 : 0));
        drawMiniEnemy(ctx, 188, cy, 18, false, 0.5, true);
        return;
      }
      if (mKind === "mimic") {
        drawArenaBg(ctx, W, H, "🎁 限時擊殺 → 必掉質變輔助寶石！");
        const mx = lerp(196, 48, p);
        ctx.font = "22px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("🎁", mx, cy + Math.sin(t * 14) * 4);
        drawGemBadge(ctx, mx + 24, cy - 14, "#ff7eb3", "#fff");
        return;
      }
      // Small goblin / bat swarm demo
      drawArenaBg(ctx, W, H, mKind === "bat" ? "🦇 高速俯衝騷擾群" : "🌿 成群前線衝鋒魔物");
      const ex = lerp(196, 98, easeOut(Math.min(1, p / 0.7)));
      drawMiniSlime(ctx, 58, cy, 12, "#ee6b47", "#ffd166", p > 0.65 ? 0.75 : 0);
      drawMiniEnemy(ctx, ex, cy - 10, 9.5, p > 0.72, p > 0.72 ? 0.6 : 1);
      drawMiniEnemy(ctx, ex + 16, cy + 12, 9.5, p > 0.72, p > 0.72 ? 0.6 : 1);
      return;
    }

    // ------------------------------------------------------------------
    // H. MODES, DIFFICULTIES, HUD GAUGES, EQUIPMENT, TALENTS & MECHANICS
    // ------------------------------------------------------------------
    if (kind.startsWith("mode_")) {
      const mId = kind.replace("mode_", "");
      const p = (t % 2.2) / 2.2;
      if (mId === "defense") {
        drawArenaBg(ctx, W, H, "🏰 守護聖樹基地不歸零（結晶 ×1.25）");
        ctx.font = "28px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("🌳", 64, cy - 2);
        drawMiniSlime(ctx, 108, cy + 4, 11.5, "#ee6b47", "#ffd166", p > 0.5 ? 0.8 : 0);
        drawMiniEnemy(ctx, lerp(196, 134, p), cy + 4, 10, p > 0.65, p > 0.65 ? 0.55 : 1);
        return;
      }
      if (mId === "time_attack") {
        drawArenaBg(ctx, W, H, "⏱️ 限時清場極速競速（結晶 ×1.4）");
        ctx.fillStyle = "rgba(56,38,24,0.88)"; roundRect(ctx, 76, 32, 80, 22, 11); ctx.fill();
        ctx.fillStyle = "#ffe680"; ctx.font = "900 12px sans-serif"; ctx.textAlign = "center";
        ctx.fillText(`⏱ ${(115 - p * 20).toFixed(1)}s`, 116, 47);
        drawMiniSlime(ctx, 56, cy + 16, 11, "#f59d38", "#fff");
        drawMiniEnemy(ctx, 174, cy + 16, 10, p > 0.5, 1 - p * 0.7);
        return;
      }
      if (mId === "endless") {
        drawArenaBg(ctx, W, H, "🐉 12 波深淵・冰火雙龍同台（×1.65）");
        drawMiniEnemy(ctx, 168, 46, 15, false, 0.75, true);
        drawMiniEnemy(ctx, 184, 78, 15, false, 0.85, true);
        drawMiniHero(ctx, 48, cy);
        drawMiniSlime(ctx, 84, cy + 6, 11.5, "#ee6b47", "#ffd166", Math.sin(t * 8) * 0.4);
        return;
      }
      drawArenaBg(ctx, W, H, "🌿 8 波冒險 → 擊敗熔岩魔龍赤鱗");
      drawMiniHero(ctx, 46, cy);
      drawMiniSlime(ctx, 84, cy + 4, 11.5, "#ee6b47", "#ffd166", Math.sin(t * 7) * 0.4);
      drawMiniEnemy(ctx, 174, cy, 16, p > 0.65, 1 - p * 0.4, true);
      return;
    }

    if (kind.startsWith("diff_")) {
      const dId = kind.replace("diff_", "");
      const label = dId === "nightmare" ? "💀 夢魘煉獄：全精英詞綴＋結晶 ×2.2" : dId === "hard" ? "🔥 困難模式：精英詞綴🛡️🩸⚡＋結晶 ×1.5" : "🌿 普通標準：45–65s 有來有往陣線拉扯";
      drawArenaBg(ctx, W, H, label);
      const count = dId === "nightmare" ? 4 : dId === "hard" ? 3 : 2;
      drawMiniHero(ctx, 46, cy);
      const badges = ["🛡️", "🩸", "⚡", "👑"];
      for (let i = 0; i < count; i++) {
        const ex = 132 + i * 24, ey = 48 + (i % 2) * 26;
        drawMiniEnemy(ctx, ex, ey, 10 + (i === count - 1 ? 3 : 0), false, 1, dId !== "normal" && i === 0);
        if (dId !== "normal") {
          ctx.font = "11px sans-serif"; ctx.textAlign = "center"; ctx.fillText(badges[i], ex, ey - 15);
        }
      }
      return;
    }

    if (kind === "hud_slots" || kind === "mech_growing_board") {
      const g = drawBoardBg(ctx, W, H, "🌱 每通關 1 波自動萌芽 +2 格棋盤！");
      const p = (t % 2.4) / 2.4;
      const grown = p > 0.48;
      // Inner 3x2 unlocked
      for (let r = 0; r < 2; r++) for (let c = 1; c < 4; c++) {
        ctx.fillStyle = "#916b4c"; roundRect(ctx, g.ox + c * g.cs + 2, g.oy + r * g.cs + 2, g.cs - 4, g.cs - 4, 4); ctx.fill();
      }
      if (grown) {
        const sc = easeOut((p - 0.48) / 0.35);
        [[4, 0], [4, 1]].forEach(([c, r]) => {
          ctx.save(); ctx.translate(g.ox + (c + 0.5) * g.cs, g.oy + (r + 0.5) * g.cs); ctx.scale(sc, sc);
          ctx.fillStyle = "#8bc957"; ctx.strokeStyle = "#ffe680"; ctx.lineWidth = 2;
          roundRect(ctx, -g.cs * 0.42, -g.cs * 0.42, g.cs * 0.84, g.cs * 0.84, 5); ctx.fill(); ctx.stroke(); ctx.restore();
        });
      }
      return;
    }

    if (kind === "hud_awakening") {
      drawArenaBg(ctx, W, H, "⭐ 蓄滿 100% → ✦ 果凍大共振暴走！");
      const p = (t % 2.2) / 2.2;
      const burst = p > 0.65;
      ctx.fillStyle = "rgba(48,30,18,0.85)"; roundRect(ctx, 48, 30, 136, 12, 6); ctx.fill();
      ctx.fillStyle = burst ? "#fff078" : "#ffd447"; roundRect(ctx, 50, 32, 132 * Math.min(1, p / 0.65), 8, 4); ctx.fill();
      drawMiniHero(ctx, 116, cy + 12, "#56a06e", "#4da2e8", burst);
      if (burst) drawSparkRing(ctx, 116, cy + 12, (p - 0.65) * 145, "#ffe46b", 1 - (p - 0.65) * 2.8);
      return;
    }

    if (kind === "hud_hp") {
      drawArenaBg(ctx, W, H, "❤️ 護盾先承傷 ＋ 過波營火自動回血");
      const p = (t % 2.2) / 2.2;
      drawMiniHero(ctx, 84, cy, "#56a06e", "#4da2e8", p < 0.55);
      ctx.fillStyle = "rgba(48,30,18,0.8)"; roundRect(ctx, 124, 48, 76, 10, 5); ctx.fill();
      ctx.fillStyle = "#8be068"; roundRect(ctx, 126, 50, 72 * (0.55 + 0.35 * Math.sin(p * Math.PI)), 6, 3); ctx.fill();
      ctx.font = "14px sans-serif"; ctx.fillText("🔥", 148, 78); ctx.fillText("+18%", 168, 78);
      return;
    }

    if (kind === "hud_pity" || kind === "hud_reroll") {
      drawArenaBg(ctx, W, H, kind === "hud_pity" ? "✨ 每重抽 3 次必出稀有／質變寶物！" : "🎲 擲骰空投新戰利品（每波限 1–2 次）");
      const p = (t % 2.2) / 2.2;
      const lit = Math.min(3, Math.floor(p * 3.8));
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = i < lit ? "#ffd447" : "rgba(72,48,28,0.35)";
        ctx.strokeStyle = "#6e4a12"; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(82 + i * 34, 42, 7.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      const dropY = lerp(42, 78, easeOut(clamp((p - 0.35) / 0.45, 0, 1)));
      if (p > 0.35) {
        drawGemBadge(ctx, 116, dropY, "#ff7eb3", "#fff");
        if (lit >= 3) drawSparkRing(ctx, 116, dropY, (p - 0.65) * 90, "#ffe46b", 1 - (p - 0.65) * 2.5);
      }
      return;
    }

    if (kind === "hud_sell" || kind === "hud_gold") {
      drawArenaBg(ctx, W, H, kind === "hud_sell" ? "💰 出售已擁有物件返還 40% 金幣" : "💰 通關與擊殺賺金幣購置陣容");
      const p = (t % 2.0) / 2.0;
      if (p < 0.5) drawMiniSlime(ctx, lerp(62, 134, p * 2), cy, 12, "#52b4e3", "#dff6ff");
      else {
        ctx.font = "20px sans-serif"; ctx.textAlign = "center"; ctx.fillText("💰", 134, cy - (p - 0.5) * 24);
        drawSparkRing(ctx, 134, cy, (p - 0.5) * 85, "#ffd447", 1 - (p - 0.5) * 2);
      }
      return;
    }

    if (kind === "hud_speed") {
      drawArenaBg(ctx, W, H, "⚡ 切換 1x / 2x / 3x 戰鬥節奏");
      const sx = ((t * 140) % 190) + 20;
      drawMiniSlime(ctx, sx, cy, 12, "#ffd147", "#fff", 0.5);
      ctx.strokeStyle = "rgba(255,212,71,0.7)"; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(sx - 28, cy - 5); ctx.lineTo(sx - 14, cy - 5); ctx.moveTo(sx - 24, cy + 5); ctx.lineTo(sx - 12, cy + 5); ctx.stroke();
      return;
    }

    if (kind === "hud_pack" || kind === "hud_equip" || kind === "hud_talent") {
      const icon = def.icon || (kind === "hud_pack" ? "🎁" : kind === "hud_talent" ? "🌟" : "⚔️");
      drawArenaBg(ctx, W, H, kind === "hud_pack" ? "🃏 優先解鎖新卡／重複永久強化 +10%" : kind === "hud_talent" ? "🌳 局外永久星象加成（跨局保留）" : "⚒️ 主角永久裝備（局外升級跨局生效）");
      const p = (t % 2.0) / 2.0;
      ctx.save(); ctx.translate(116, cy + Math.sin(t * 5) * 4);
      ctx.font = "28px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(icon, 0, 0); ctx.restore();
      drawSparkRing(ctx, 116, cy, 16 + p * 36, "#ffd95a", 1 - p);
      return;
    }

    if (kind === "hud_trial_risk" || kind === "hud_trial_safe") {
      const isRisk = kind === "hud_trial_risk";
      drawArenaBg(ctx, W, H, isRisk ? "🔥 激怒魔物換取高額金幣與結晶！" : "🛡️ 領取穩健護盾／回血安全過關");
      const p = (t % 2.0) / 2.0;
      if (isRisk) {
        drawMiniEnemy(ctx, 84, cy, 13, false, 1);
        ctx.font = "18px sans-serif"; ctx.fillText("💰💎", 142, cy + Math.sin(t * 7) * 5);
        drawSparkRing(ctx, 84, cy, 14 + p * 26, "#ff5c4d", 1 - p);
      } else {
        drawMiniHero(ctx, 116, cy, "#56a06e", "#4da2e8", true);
        drawSparkRing(ctx, 116, cy, 16 + p * 30, "#8be068", 1 - p);
      }
      return;
    }

    if (kind === "mech_bleed") {
      const g = drawBoardBg(ctx, W, H, "🎨 異色史萊姆相鄰 → 水彩混色反應");
      const cx = g.ox + 2.5 * g.cs, cy2 = g.oy + 1.5 * g.cs;
      drawMiniSlime(ctx, cx - 18, cy2, 12, "#ee6b47", "#ffd166");
      drawMiniSlime(ctx, cx + 18, cy2, 12, "#52b4e3", "#dff6ff");
      ctx.strokeStyle = "#d4f0ff"; ctx.lineWidth = 4 + Math.sin(t * 10) * 1.5;
      ctx.beginPath(); ctx.moveTo(cx, cy2 - 14); ctx.lineTo(cx, cy2 + 14); ctx.stroke();
      return;
    }

    if (kind === "mech_pressure") {
      const g = drawBoardBg(ctx, W, H, "🔥 壓力 ≥75% 紅溫爆漿 → 放氣小睡 2s");
      const p = (t % 2.4) / 2.4;
      const cx = g.ox + 2.5 * g.cs, cy2 = g.oy + 1.5 * g.cs;
      const pop = p > 0.55;
      drawMiniSlime(ctx, cx, cy2, pop ? 13 : 13 + p * 6, "#ee6b47", "#ffd166", pop ? 1.4 : -0.2);
      if (pop && p < 0.78) drawSparkRing(ctx, cx, cy2, (p - 0.55) * 165, "#ff7847", 1 - (p - 0.55) * 4);
      if (pop && p >= 0.72) { ctx.fillStyle = "#fff8eb"; ctx.font = "bold 11px sans-serif"; ctx.fillText("zZ", cx + 14, cy2 - 10); }
      return;
    }

    if (kind === "mech_ailments") {
      drawArenaBg(ctx, W, H, "🔥點燃 ❄️凍結 ⚡感電 ☠️劇毒 🩸流血");
      const icons = ["🔥", "❄️", "⚡", "☠️", "🩸"];
      const idx = Math.floor(t * 1.6) % icons.length;
      drawMiniEnemy(ctx, 116, cy + 4, 14, idx === 2, 0.55);
      ctx.font = "18px sans-serif"; ctx.textAlign = "center"; ctx.fillText(icons[idx], 116, cy - 18);
      return;
    }

    if (kind === "hud_chest_toy") {
      drawArenaBg(ctx, W, H, "🎪 零遮擋繪本補給玩具（上方現場互動）");
      const p = (t % 2.0) / 2.0;
      ctx.font = "26px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(def.icon || "🎪", 116, cy + 8 + Math.sin(t * 10) * 3);
      drawSparkRing(ctx, 116, cy + 4, 18 + p * 34, "#ffe46b", 1 - p);
      return;
    }

    if (kind === "slime_rainbow_1" || def.isRainbow) {
      drawArenaBg(ctx, W, H, "🌈 神話彩：空地通打＋全色混色＋雙異常");
      const p = (t % 1.8) / 1.8;
      const hue = (t * 180) % 360;
      drawMiniSlime(ctx, 42, cy + 6, 13, `hsl(${hue}, 92%, 68%)`, "#ffffff", p < 0.18 ? 0.8 : 0);
      drawMiniEnemy(ctx, 182, cy - 12, 10, p > 0.68, p > 0.68 ? 0.45 : 1);
      if (p < 0.72) {
        const u = p / 0.72;
        drawProjectile(ctx, lerp(54, 182, u), lerp(cy + 4, cy - 12, u) - Math.sin(u * Math.PI) * 10, 6.5, `hsl(${(hue + 90) % 360}, 95%, 65%)`, "#fff");
      } else {
        drawSparkRing(ctx, 182, cy - 12, (p - 0.72) * 120, `hsl(${hue}, 95%, 68%)`, 1 - (p - 0.72) * 3.4);
      }
      return;
    }

    if (kind === "monster_hornet_sprite" || kind === "monster_wind_griffin") {
      const isGrif = kind === "monster_wind_griffin";
      drawArenaBg(ctx, W, H, isGrif ? "🦅 空中精英：雙風刃／俯衝→落地破綻" : "🐝 空中毒蜂：俯衝紅圈→落地窗口");
      const p = (t % 2.4) / 2.4;
      const diving = p > 0.48 && p < 0.72;
      const landed = p >= 0.72;
      const ex = lerp(176, 118, clamp((p - 0.45) / 0.28, 0, 1));
      const airZ = landed ? 0 : (diving ? lerp(24, 0, (p - 0.48) / 0.24) : 24 + Math.sin(t * 14) * 3);
      // Ground shadow
      ctx.fillStyle = "rgba(48, 30, 18, 0.26)";
      ctx.beginPath(); ctx.ellipse(ex, cy + 16, isGrif ? 16 : 11, 5, 0, 0, Math.PI * 2); ctx.fill();
      if (p > 0.2 && p < 0.7) {
        ctx.strokeStyle = isGrif ? "#5cb8e4" : "#e8b339"; ctx.lineWidth = 2; ctx.setLineDash([4, 3]);
        ctx.beginPath(); ctx.arc(118, cy + 12, isGrif ? 26 : 18, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      }
      ctx.font = isGrif ? "24px sans-serif" : "18px sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(isGrif ? "🦅" : "🐝", ex, cy + 8 - airZ);
      if (landed) { ctx.font = "12px sans-serif"; ctx.fillText("💫", ex, cy - 10); }
      return;
    }

    // Fallback generic pulse
    drawArenaBg(ctx, W, H, def.name || "效果預覽");
    const p = (t % 2.0) / 2.0;
    drawMiniSlime(ctx, 116, cy, 15, color, accent, Math.sin(p * Math.PI * 2) * 0.35);
    drawSparkRing(ctx, 116, cy, 18 + p * 32, accent, 1 - p);
  }

  class TooltipDemoEngine {
    constructor() {
      this.canvas = null;
      this.ctx = null;
      this.spec = null;
      this.rafId = null;
      this.startTime = 0;
      this.lastKey = "";
    }

    attach(canvasEl, def, instance = null) {
      if (!canvasEl || !def) { this.stop(); return; }
      const spec = resolveSpec(def, instance);
      if (!spec) { this.stop(); return; }

      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (canvasEl.width !== Math.round(W * dpr) || canvasEl.height !== Math.round(H * dpr)) {
        canvasEl.width = Math.round(W * dpr);
        canvasEl.height = Math.round(H * dpr);
      }
      this.canvas = canvasEl;
      this.ctx = canvasEl.getContext("2d");
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const newKey = `${spec.kind}|${def.id || ""}|${instance?.shapeInfo?.type || ""}|${(instance?.computed?.morphs || []).join(",")}`;
      this.spec = spec;
      if (newKey !== this.lastKey) {
        this.lastKey = newKey;
        this.startTime = performance.now();
      }
      if (!this.rafId) this._loop();
    }

    stop() {
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      this.canvas = null;
      this.ctx = null;
      this.spec = null;
      this.lastKey = "";
    }

    _loop() {
      if (!this.canvas || !this.ctx || !this.spec || !this.canvas.isConnected) {
        this.stop();
        return;
      }
      const t = (performance.now() - this.startTime) / 1000;
      this.ctx.clearRect(0, 0, W, H);
      renderFrame(this.ctx, this.spec, t);
      this.rafId = requestAnimationFrame(() => this._loop());
    }
  }

  window.TooltipDemoEngine = TooltipDemoEngine;
})();
