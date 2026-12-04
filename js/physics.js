// Lightweight Zero-Build 2D Physics Engine for 《史萊姆拼圖防衛戰》 (v4.2)
// Provides:
//   1. SpatialHash: O(N) broad-phase collision partitioning
//   2. ArenaPhysics: Fixed-timestep 2D rigid-body knockback, Wall-Slam, Domino transfer,
//                    Bouncy Arena Bumpers, and Elemental Physics Fields (Ice/Vortex/Steam/Caramel)
//   3. SoftBodyMesh: True polyomino perimeter spring-mass jelly contour for Board Slimes

(function () {
  const MAX_KB_SPEED = 560;
  const FIXED_DT = 1 / 60;

  // === 1. Spatial Hash Grid ===
  // === [SECTION: SPATIAL_HASH — Owner: battle / combat] ===
  class SpatialHash {
    constructor(cellSize = 64) {
      this.cellSize = cellSize;
      this.buckets = new Map();
    }

    clear() {
      this.buckets.clear();
    }

    _key(cx, cy) {
      return `${cx},${cy}`;
    }

    insert(body, radius = 16) {
      const cs = this.cellSize;
      const minX = Math.floor((body.x - radius) / cs);
      const maxX = Math.floor((body.x + radius) / cs);
      const minY = Math.floor((body.y - radius) / cs);
      const maxY = Math.floor((body.y + radius) / cs);
      for (let cy = minY; cy <= maxY; cy++) {
        for (let cx = minX; cx <= maxX; cx++) {
          const k = this._key(cx, cy);
          let arr = this.buckets.get(k);
          if (!arr) { arr = []; this.buckets.set(k, arr); }
          arr.push(body);
        }
      }
    }

    query(x, y, radius) {
      const cs = this.cellSize;
      const minX = Math.floor((x - radius) / cs);
      const maxX = Math.floor((x + radius) / cs);
      const minY = Math.floor((y - radius) / cs);
      const maxY = Math.floor((y + radius) / cs);
      const seen = new Set();
      const out = [];
      for (let cy = minY; cy <= maxY; cy++) {
        for (let cx = minX; cx <= maxX; cx++) {
          const arr = this.buckets.get(this._key(cx, cy));
          if (!arr) continue;
          for (let i = 0; i < arr.length; i++) {
            const b = arr[i];
            if (!seen.has(b)) {
              seen.add(b);
              out.push(b);
            }
          }
        }
      }
      return out;
    }
  }

  // === 2. Arena 2D Rigid-Body & Elemental Field Physics ===
  // === [SECTION: ARENA_PHYSICS — Owner: battle / combat] ===
  class ArenaPhysics {
    constructor() {
      this.hash = new SpatialHash(64);
      this.accum = 0;
    }

    initBody(e) {
      if (e.mass !== undefined) return e;
      const def = e.def || {};
      const r = def.radius || 16;
      e.mass = def.mass || (def.isBoss ? 14.0 : def.elite ? 3.6 : Math.max(0.85, (r / 15) * (r / 15) * 1.15));
      e.restitution = def.restitution ?? (def.isBoss ? 0.22 : def.elite ? 0.35 : 0.62);
      e.baseDrag = def.drag ?? 4.6;
      e.kbx = 0;
      e.kby = 0;
      e.stunTimer = 0;
      e.wallSlamCd = 0;
      e.dominoCd = 0;
      e.kbRecentHits = 0;
      e.kbWindowTimer = 0;
      e.poiseTimer = 0;
      e.onIce = false;
      return e;
    }

    applyImpulse(body, ix, iy) {
      this.initBody(body);
      if (body.affix === "armored" || (body.shieldStanceTimer || 0) > 0) return; // 🛡️ Armored / Shield-Raising is knockback-immune
      const mag = Math.hypot(ix, iy);
      const isHeavy = mag >= 90;
      let poiseMult = (body.poiseTimer || 0) > 0 ? 0.2 : 1.0;
      if (isHeavy && (body.poiseTimer || 0) <= 0) {
        body.kbRecentHits = (body.kbRecentHits || 0) + 1;
        body.kbWindowTimer = 2.5;
        const maxHits = (body.def?.isBoss || body.def?.elite) ? 1 : 2;
        if (body.kbRecentHits >= maxHits) {
          body.poiseTimer = (body.def?.isBoss || body.def?.elite) ? 4.0 : 3.0;
          body.kbRecentHits = 0;
        }
      }
      const resist = ((body.def?.isBoss || body.def?.elite) ? 0.48 : 0.92) * poiseMult;
      const invMass = resist / Math.max(0.5, body.mass);
      body.kbx += ix * invMass;
      body.kby += iy * invMass;
      const spd = Math.hypot(body.kbx, body.kby);
      if (spd > MAX_KB_SPEED) {
        body.kbx = (body.kbx / spd) * MAX_KB_SPEED;
        body.kby = (body.kby / spd) * MAX_KB_SPEED;
      }
    }

    applyRadialImpulse(bodies, x, y, radius, force) {
      for (let i = 0; i < bodies.length; i++) {
        const b = bodies[i];
        const dx = b.x - x;
        const dy = b.y - y;
        const dist = Math.hypot(dx, dy);
        if (dist > radius + (b.def?.radius || 16)) continue;
        const falloff = Math.max(0.28, 1 - dist / (radius + 24));
        const nx = dist > 0.01 ? dx / dist : Math.cos(i * 1.7);
        const ny = dist > 0.01 ? dy / dist : Math.sin(i * 1.7);
        this.applyImpulse(b, nx * force * falloff, ny * force * falloff);
      }
    }

    step(dt, enemies, fields, bumpers, bounds, callbacks = {}) {
      this.accum = Math.min(FIXED_DT * 4, this.accum + dt);
      while (this.accum >= FIXED_DT) {
        this._substep(FIXED_DT, enemies, fields, bumpers, bounds, callbacks);
        this.accum -= FIXED_DT;
      }
    }

    _substep(dt, enemies, fields, bumpers, bounds, cb) {
      const n = enemies.length;
      if (n === 0) return;

      const pendingWallSlams = [];
      const pendingBumperHits = [];
      const pendingDominoHits = [];

      this.hash.clear();
      for (let i = 0; i < n; i++) {
        const e = enemies[i];
        if (!e || e.hp <= 0) continue;
        this.initBody(e);
        if (e.stunTimer > 0) e.stunTimer = Math.max(0, e.stunTimer - dt);
        if (e.wallSlamCd > 0) e.wallSlamCd = Math.max(0, e.wallSlamCd - dt);
        if (e.dominoCd > 0) e.dominoCd = Math.max(0, e.dominoCd - dt);
        if (e.poiseTimer > 0) e.poiseTimer = Math.max(0, e.poiseTimer - dt);
        if (e.kbWindowTimer > 0) {
          e.kbWindowTimer = Math.max(0, e.kbWindowTimer - dt);
          if (e.kbWindowTimer <= 0) e.kbRecentHits = 0;
        }
        e.onIce = false;

        // Elemental Physics Fields (ice / vortex / steam_push / caramel)
        let drag = e.baseDrag;
        for (let f = 0; f < fields.length; f++) {
          const fld = fields[f];
          const dx = fld.x - e.x;
          const dy = fld.y - e.y;
          const d = Math.hypot(dx, dy);
          if (d > fld.radius + (e.def?.radius || 16)) continue;

          if (fld.kind === "ice") {
            drag = Math.min(drag, 1.25);
            e.onIce = true;
          } else if (fld.kind === "caramel") {
            drag = Math.max(drag, 9.2);
          } else if (fld.kind === "vortex" && d > 10) {
            const pull = (fld.strength || 360) * (1 - d / (fld.radius + 32));
            const invM = 1 / Math.max(0.6, e.mass);
            e.kbx += (dx / d) * pull * invM * dt;
            e.kby += (dy / d) * pull * invM * dt;
          } else if (fld.kind === "steam_push" && d > 1) {
            const push = (fld.strength || 260) * (1 - d / (fld.radius + 24));
            const invM = 1 / Math.max(0.6, e.mass);
            e.kbx -= (dx / d) * push * invM * dt;
            e.kby -= (dy / d) * push * invM * dt;
          }
        }

        // Integrate knockback velocity + exponential drag
        const kbSpd = Math.hypot(e.kbx, e.kby);
        if (kbSpd > 1.5) {
          e.x += e.kbx * dt;
          e.y += e.kby * dt;
          const damp = Math.exp(-drag * dt);
          e.kbx *= damp;
          e.kby *= damp;
        } else {
          e.kbx = 0;
          e.kby = 0;
        }

        // Wall-Slam Boundary Resolution
        const r = e.def?.radius || 16;
        const minX = bounds.minX + r * 0.4;
        const maxX = bounds.maxX - r * 0.4;
        const minY = bounds.minY + r * 0.4;
        const maxY = bounds.maxY - r * 0.4;
        let wallHit = false;
        let impactSpeed = 0;
        let nx = 0, ny = 0;

        if (e.x < minX) {
          e.x = minX;
          if (e.kbx < -30) { impactSpeed = Math.max(impactSpeed, Math.abs(e.kbx)); e.kbx = -e.kbx * e.restitution; wallHit = true; nx = 1; }
        } else if (e.x > maxX) {
          e.x = maxX;
          if (e.kbx > 30) { impactSpeed = Math.max(impactSpeed, Math.abs(e.kbx)); e.kbx = -e.kbx * e.restitution; wallHit = true; nx = -1; }
        }
        if (e.y < minY) {
          e.y = minY;
          if (e.kby < -30) { impactSpeed = Math.max(impactSpeed, Math.abs(e.kby)); e.kby = -e.kby * e.restitution; wallHit = true; ny = 1; }
        } else if (e.y > maxY) {
          e.y = maxY;
          if (e.kby > 30) { impactSpeed = Math.max(impactSpeed, Math.abs(e.kby)); e.kby = -e.kby * e.restitution; wallHit = true; ny = -1; }
        }

        if (wallHit && impactSpeed >= 155 && e.wallSlamCd <= 0) {
          e.wallSlamCd = 0.45;
          if (!e.def?.isBoss && !e.def?.elite && e.affix !== "armored") e.stunTimer = Math.max(e.stunTimer, 0.36);
          pendingWallSlams.push([e, impactSpeed, nx, ny]);
        }

        // Arena Bouncy Mushroom Bumpers
        for (let b = 0; b < bumpers.length; b++) {
          const bmp = bumpers[b];
          const dx = e.x - bmp.x;
          const dy = e.y - bmp.y;
          const dist = Math.hypot(dx, dy) || 0.01;
          const minDist = r + bmp.radius;
          if (dist < minDist) {
            const bnx = dx / dist;
            const bny = dy / dist;
            e.x = bmp.x + bnx * minDist;
            e.y = bmp.y + bny * minDist;
            const relV = e.kbx * bnx + e.kby * bny;
            const totalSpd = Math.hypot(e.kbx, e.kby);
            if (relV < 0 || totalSpd >= 90) {
              const boost = Math.max(210, Math.min(440, totalSpd * (bmp.restitution || 1.25)));
              e.kbx = bnx * boost;
              e.kby = bny * boost;
              bmp.squish = 1.0;
              if (e.wallSlamCd <= 0 && totalSpd >= 115) {
                e.wallSlamCd = 0.35;
                pendingBumperHits.push([e, bmp, boost]);
              }
            }
          }
        }

        this.hash.insert(e, r);
      }

      // Enemy-to-Enemy Soft Separation & Domino Knockback Transfer
      for (let i = 0; i < n; i++) {
        const a = enemies[i];
        if (!a || a.hp <= 0) continue;
        const ra = a.def?.radius || 16;
        const nearby = this.hash.query(a.x, a.y, ra + 68);
        for (let j = 0; j < nearby.length; j++) {
          const b = nearby[j];
          if (!b || b.hp <= 0 || b === a || b._physIdx <= a._physIdx) continue;
          const rb = b.def?.radius || 16;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy) || 0.01;
          const minDist = (ra + rb) * 0.88;
          if (dist >= minDist) continue;

          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = minDist - dist;
          const invMa = 1 / Math.max(0.5, a.mass);
          const invMb = 1 / Math.max(0.5, b.mass);
          const invSum = invMa + invMb;

          // Gentle positional separation
          const sep = overlap * 0.45;
          a.x -= nx * sep * (invMa / invSum);
          a.y -= ny * sep * (invMa / invSum);
          b.x += nx * sep * (invMb / invSum);
          b.y += ny * sep * (invMb / invSum);

          // Relative knockback velocity along normal
          const rvx = b.kbx - a.kbx;
          const rvy = b.kby - a.kby;
          const velAlongNormal = rvx * nx + rvy * ny;
          if (velAlongNormal < 0) {
            const eRest = Math.min(a.restitution, b.restitution);
            const jImp = -(1 + eRest) * velAlongNormal / invSum;
            a.kbx -= jImp * invMa * nx;
            a.kby -= jImp * invMa * ny;
            b.kbx += jImp * invMb * nx;
            b.kby += jImp * invMb * ny;

            const impact = Math.abs(velAlongNormal);
            if (impact >= 165 && (a.dominoCd <= 0 || b.dominoCd <= 0)) {
              a.dominoCd = 0.4;
              b.dominoCd = 0.4;
              pendingDominoHits.push([a, b, impact]);
            }
          }
        }
      }

      // Dispatch deferred collision damage callbacks safely outside physics iteration
      if (cb.onWallSlam) {
        for (const [e, spd, nx, ny] of pendingWallSlams) {
          if (e.hp > 0) cb.onWallSlam(e, spd, nx, ny);
        }
      }
      if (cb.onBumperHit) {
        for (const [e, bmp, boost] of pendingBumperHits) {
          if (e.hp > 0) cb.onBumperHit(e, bmp, boost);
        }
      }
      if (cb.onDominoHit) {
        for (const [a, b, imp] of pendingDominoHits) {
          if (a.hp > 0 && b.hp > 0) cb.onDominoHit(a, b, imp);
        }
      }
    }
  }

  // === 3. Board Soft-Body Spring-Mass Jelly Contour ===
  // Builds an exact CCW perimeter loop around any polyomino (1x1, 1x4, 2x2, L/T/Z),
  // subdividing each cell edge into elastic spring nodes for genuine jelly squish & ripple!
  // === [SECTION: SOFT_BODY_MESH — Owner: board / core] ===
  class SoftBodyMesh {
    constructor(relCells, cellSize) {
      this.nodes = [];
      this.cellSize = cellSize;
      this.shapeSig = "";
      this.rebuild(relCells, cellSize);
    }

    _sig(relCells, cellSize) {
      return `${cellSize}|` + relCells.map(([x, y]) => `${x},${y}`).sort().join(";");
    }

    rebuild(relCells, cellSize) {
      const sig = this._sig(relCells, cellSize);
      if (sig === this.shapeSig && this.nodes.length > 0) return;
      this.shapeSig = sig;
      this.cellSize = cellSize;

      const maxX = Math.max(...relCells.map(p => p[0]));
      const maxY = Math.max(...relCells.map(p => p[1]));
      const halfW = ((maxX + 1) * cellSize) / 2;
      const halfH = ((maxY + 1) * cellSize) / 2;
      const cellSet = new Set(relCells.map(([x, y]) => `${x},${y}`));

      // Collect directed CCW outer boundary edges in cell-corner grid coordinates
      const nextMap = new Map();
      for (const [cx, cy] of relCells) {
        // Top edge (left -> right)
        if (!cellSet.has(`${cx},${cy - 1}`)) this._addEdge(nextMap, cx, cy, cx + 1, cy);
        // Right edge (top -> bottom)
        if (!cellSet.has(`${cx + 1},${cy}`)) this._addEdge(nextMap, cx + 1, cy, cx + 1, cy + 1);
        // Bottom edge (right -> left)
        if (!cellSet.has(`${cx},${cy + 1}`)) this._addEdge(nextMap, cx + 1, cy + 1, cx, cy + 1);
        // Left edge (bottom -> top)
        if (!cellSet.has(`${cx - 1},${cy}`)) this._addEdge(nextMap, cx, cy + 1, cx, cy);
      }

      // Walk the outer loop
      const startKey = nextMap.keys().next().value;
      if (!startKey) return;
      const polyPts = [];
      let cur = startKey;
      const visited = new Set();
      while (cur && !visited.has(cur) && polyPts.length < 64) {
        visited.add(cur);
        const [gx, gy] = cur.split(",").map(Number);
        polyPts.push({ x: gx * cellSize - halfW, y: gy * cellSize - halfH });
        const outs = nextMap.get(cur);
        cur = outs && outs.length > 0 ? outs[0] : null;
      }

      // Inset slightly (pad = 4px) & subdivide each cell edge into 2 elastic spring nodes
      const pad = Math.min(4.5, cellSize * 0.08);
      const rawNodes = [];
      for (let i = 0; i < polyPts.length; i++) {
        const a = polyPts[i];
        const b = polyPts[(i + 1) % polyPts.length];
        const ex = b.x - a.x;
        const ey = b.y - a.y;
        const elen = Math.hypot(ex, ey) || 1;
        // Outward normal for clockwise screen-space loop (x right, y down) is (ey/elen, -ex/elen)
        const nx = ey / elen;
        const ny = -ex / elen;
        for (const frac of [0.22, 0.78]) {
          const rx = a.x + ex * frac - nx * pad;
          const ry = a.y + ey * frac - ny * pad;
          rawNodes.push({
            rx, ry, nx, ny,
            x: rx, y: ry,
            vx: 0, vy: 0
          });
        }
      }
      this.nodes = rawNodes;
    }

    _addEdge(map, x1, y1, x2, y2) {
      const k = `${x1},${y1}`;
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(`${x2},${y2}`);
    }

    applyPoke(localX, localY, radius, force) {
      for (let i = 0; i < this.nodes.length; i++) {
        const nd = this.nodes[i];
        const dx = nd.x - localX;
        const dy = nd.y - localY;
        const d = Math.hypot(dx, dy);
        if (d < radius && d > 0.01) {
          const falloff = 1 - d / radius;
          nd.vx += (dx / d) * force * falloff;
          nd.vy += (dy / d) * force * falloff;
        }
      }
    }

    applyDirectionalWave(dirX, dirY, force) {
      const len = Math.hypot(dirX, dirY) || 1;
      const ux = dirX / len;
      const uy = dirY / len;
      for (let i = 0; i < this.nodes.length; i++) {
        const nd = this.nodes[i];
        // Nodes facing the wave get pushed in, opposite side bulges out
        const align = nd.nx * ux + nd.ny * uy;
        const kick = force * (0.45 + 0.55 * Math.abs(align));
        nd.vx += ux * kick;
        nd.vy += uy * kick;
      }
    }

    step(dt, rigidity = "jelly", pressure = 0, isDeflated = false) {
      const n = this.nodes.length;
      if (n === 0) return;
      const clampedDt = Math.min(0.033, dt);
      const baseK = rigidity === "pudding" ? 115 : rigidity === "rigid" ? 290 : 175;
      const damp = rigidity === "pudding" ? 7.8 : rigidity === "rigid" ? 14.5 : 10.5;
      const kHome = isDeflated ? baseK * 0.42 : baseK;
      const kNbr = baseK * 0.22;
      const inflate = !isDeflated && pressure >= 65 ? ((pressure - 60) / 40) * 3.2 : 0;

      for (let i = 0; i < n; i++) {
        const nd = this.nodes[i];
        const prev = this.nodes[(i - 1 + n) % n];
        const next = this.nodes[(i + 1) % n];

        // Target rest position (+ pressure inflation + deflate gravity sag)
        const tx = nd.rx + nd.nx * inflate;
        const ty = nd.ry + nd.ny * inflate + (isDeflated ? 4.5 : 0);

        let fx = (tx - nd.x) * kHome;
        let fy = (ty - nd.y) * kHome;

        // Neighbor surface tension (keeps jelly contour smooth)
        const avgOffX = ((prev.x - prev.rx) + (next.x - next.rx)) * 0.5;
        const avgOffY = ((prev.y - prev.ry) + (next.y - next.ry)) * 0.5;
        fx += (avgOffX - (nd.x - nd.rx)) * kNbr;
        fy += (avgOffY - (nd.y - nd.ry)) * kNbr;

        nd.vx = (nd.vx + fx * clampedDt) * Math.exp(-damp * clampedDt);
        nd.vy = (nd.vy + fy * clampedDt) * Math.exp(-damp * clampedDt);
      }

      const maxDisp = this.cellSize * 0.28;
      for (let i = 0; i < n; i++) {
        const nd = this.nodes[i];
        nd.x += nd.vx * clampedDt;
        nd.y += nd.vy * clampedDt;
        const ox = nd.x - nd.rx;
        const oy = nd.y - nd.ry;
        const d = Math.hypot(ox, oy);
        if (d > maxDisp) {
          nd.x = nd.rx + (ox / d) * maxDisp;
          nd.y = nd.ry + (oy / d) * maxDisp;
        }
      }
    }

    traceSmoothPath(ctx) {
      const n = this.nodes.length;
      if (n < 3) return;
      const last = this.nodes[n - 1];
      const first = this.nodes[0];
      ctx.beginPath();
      ctx.moveTo((last.x + first.x) * 0.5, (last.y + first.y) * 0.5);
      for (let i = 0; i < n; i++) {
        const cur = this.nodes[i];
        const nxt = this.nodes[(i + 1) % n];
        const mx = (cur.x + nxt.x) * 0.5;
        const my = (cur.y + nxt.y) * 0.5;
        ctx.quadraticCurveTo(cur.x, cur.y, mx, my);
      }
      ctx.closePath();
    }
  }

  window.Physics2D = {
    SpatialHash,
    ArenaPhysics,
    SoftBodyMesh
  };
})();
