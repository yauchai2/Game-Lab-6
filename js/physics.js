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

    insert(body, radius = 16, bx = body.x, by = body.y) {
      const cs = this.cellSize;
      const minX = Math.floor((bx - radius) / cs);
      const maxX = Math.floor((bx + radius) / cs);
      const minY = Math.floor((by - radius) / cs);
      const maxY = Math.floor((by + radius) / cs);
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
      if (e.mass !== undefined && e.physRadius !== undefined) return e;
      const def = e.def || {};
      const r = def.radius || 16;
      e.physRadius = r;
      e.mass = def.mass || (def.isBoss ? 14.0 : def.elite ? 3.8 : Math.max(0.85, (r / 15) * (r / 15) * 1.15));
      e.restitution = def.restitution ?? (def.isBoss ? 0.22 : def.elite ? 0.35 : 0.62);
      e.baseDrag = def.drag ?? 4.6;
      e.kbx = e.kbx || 0;
      e.kby = e.kby || 0;
      e.stunTimer = e.stunTimer || 0;
      e.wallSlamCd = e.wallSlamCd || 0;
      e.dominoCd = e.dominoCd || 0;
      e.kbRecentHits = e.kbRecentHits || 0;
      e.kbWindowTimer = e.kbWindowTimer || 0;
      e.poiseTimer = e.poiseTimer || 0;
      e.physSquish = e.physSquish || 0;
      e.onIce = false;
      return e;
    }

    initAllyBody(u, defaults = {}) {
      if (!u) return u;
      if (defaults.physRadius !== undefined) u.physRadius = defaults.physRadius;
      else if (u.physRadius === undefined) u.physRadius = 18;
      if (defaults.mass !== undefined) u.mass = defaults.mass;
      else if (u.mass === undefined) u.mass = 3.0;
      if (defaults.restitution !== undefined) u.restitution = defaults.restitution;
      else if (u.restitution === undefined) u.restitution = 0.55;
      if (u.baseDrag === undefined) u.baseDrag = defaults.drag ?? 7.2;
      if (u.kbx === undefined) u.kbx = 0;
      if (u.kby === undefined) u.kby = 0;
      if (u.physSquish === undefined) u.physSquish = 0;
      if (u.bumpCd === undefined) u.bumpCd = 0;
      return u;
    }

    applyAllyImpulse(u, ix, iy) {
      if (!u) return;
      this.initAllyBody(u);
      const invMass = 1.0 / Math.max(1.2, u.mass || 2.5);
      u.kbx += ix * invMass;
      u.kby += iy * invMass;
      const maxSpd = 320;
      const spd = Math.hypot(u.kbx, u.kby);
      if (spd > maxSpd) {
        u.kbx = (u.kbx / spd) * maxSpd;
        u.kby = (u.kby / spd) * maxSpd;
      }
      u.physSquish = Math.min(1.0, Math.max(u.physSquish || 0, Math.min(0.95, Math.hypot(ix, iy) / 220)));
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
      body.physSquish = Math.min(1.0, Math.max(body.physSquish || 0, Math.min(0.95, mag / 240)));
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
        if (dist > radius + (b.physRadius || b.def?.radius || 16)) continue;
        const falloff = Math.max(0.28, 1 - dist / (radius + 24));
        const nx = dist > 0.01 ? dx / dist : Math.cos(i * 1.7);
        const ny = dist > 0.01 ? dy / dist : Math.sin(i * 1.7);
        this.applyImpulse(b, nx * force * falloff, ny * force * falloff);
      }
    }

    step(dt, enemies, fields, bumpers, bounds, callbacks = {}) {
      this.stepAll(dt, { enemies, fields, bumpers, bounds, callbacks });
    }

    // v12.8 Unified Full-Entity 2D Rigid/Soft-Body Collision Solver (Hero + Slime Companions + Enemies + Obstacles + Bumpers)
    stepAll(dt, world = {}) {
      this.accum = Math.min(FIXED_DT * 4, this.accum + dt);
      while (this.accum >= FIXED_DT) {
        this._substepAll(FIXED_DT, world);
        this.accum -= FIXED_DT;
      }
    }

    _substepAll(dt, world) {
      const hero = world.hero || null;
      const companions = world.companions || [];
      const enemies = world.enemies || [];
      const obstacles = world.obstacles || [];
      const fields = world.fields || [];
      const bumpers = world.bumpers || [];
      const bounds = world.bounds || { minX: 20, maxX: 600, minY: 40, maxY: 400 };
      const leashX = world.leashX || bounds.maxX;
      const draggingUnit = world.draggingUnit || null;
      const cb = world.callbacks || {};

      const pendingWallSlams = [];
      const pendingBumperHits = [];
      const pendingDominoHits = [];
      const pendingBodyBumps = [];

      // Collect all active physical entities into one unified list
      const allBodies = [];
      let nextIdx = 0;

      // 1. Hero body integration
      if (hero && hero.hp > 0) {
        this.initAllyBody(hero);
        hero.physSquish = Math.max(0, (hero.physSquish || 0) - dt * 5.2);
        if (hero.bumpCd > 0) hero.bumpCd = Math.max(0, hero.bumpCd - dt);
        const isDragged = Boolean(draggingUnit && draggingUnit.kind === "hero");
        if (!isDragged) {
          const kbSpd = Math.hypot(hero.kbx, hero.kby);
          if (kbSpd > 1.2) {
            hero.x += hero.kbx * dt;
            hero.y += hero.kby * dt;
            const damp = Math.exp(-(hero.baseDrag || 7.2) * dt);
            hero.kbx *= damp;
            hero.kby *= damp;
          } else {
            hero.kbx = 0; hero.kby = 0;
          }
        } else {
          hero.kbx = 0; hero.kby = 0;
        }
        allBodies.push({
          idx: nextIdx++,
          kind: "hero",
          ref: hero,
          r: hero.physRadius || 19,
          invM: isDragged ? 0 : (1 / Math.max(1.2, hero.mass || 3.4)),
          restitution: hero.restitution ?? 0.38,
          layer: "ground",
          isDragged
        });
      }

      // 2. Slime Companion bodies integration
      for (let i = 0; i < companions.length; i++) {
        const c = companions[i];
        if (!c || c.dead) continue;
        this.initAllyBody(c);
        c.physSquish = Math.max(0, (c.physSquish || 0) - dt * 5.2);
        if (c.bumpCd > 0) c.bumpCd = Math.max(0, c.bumpCd - dt);
        const isDragged = Boolean(draggingUnit && draggingUnit.kind === "companion" && draggingUnit.ref === c);
        if (!isDragged) {
          const kbSpd = Math.hypot(c.kbx, c.kby);
          if (kbSpd > 1.2) {
            c.x += c.kbx * dt;
            c.y += c.kby * dt;
            const damp = Math.exp(-(c.baseDrag || 6.6) * dt);
            c.kbx *= damp;
            c.kby *= damp;
          } else {
            c.kbx = 0; c.kby = 0;
          }
        } else {
          c.kbx = 0; c.kby = 0;
        }
        allBodies.push({
          idx: nextIdx++,
          kind: "companion",
          ref: c,
          r: c.physRadius || 16,
          invM: isDragged ? 0 : (1 / Math.max(1.0, c.mass || 2.0)),
          restitution: c.restitution ?? 0.68,
          layer: "ground",
          isDragged
        });
      }

      // 3. Static Obstacles (Defense Sacred Tree Base, Jelly Turrets)
      for (let i = 0; i < obstacles.length; i++) {
        const ob = obstacles[i];
        if (!ob || ob.radius <= 0) continue;
        allBodies.push({
          idx: nextIdx++,
          kind: "obstacle",
          ref: ob,
          r: ob.radius,
          invM: 0,
          restitution: 0.35,
          layer: "ground",
          isStatic: true
        });
      }

      // 4. Enemy bodies integration + elemental fields + wall-slam + bumpers
      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        if (!e || e.hp <= 0) continue;
        this.initBody(e);
        e.physSquish = Math.max(0, (e.physSquish || 0) - dt * 5.2);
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
        const r = e.physRadius || e.def?.radius || 16;
        for (let f = 0; f < fields.length; f++) {
          const fld = fields[f];
          const dx = fld.x - e.x;
          const dy = fld.y - e.y;
          const d = Math.hypot(dx, dy);
          if (d > fld.radius + r) continue;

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
          e.physSquish = 0.95;
          if (!e.def?.isBoss && !e.def?.elite && e.affix !== "armored") e.stunTimer = Math.max(e.stunTimer, 0.36);
          pendingWallSlams.push([e, impactSpeed, nx, ny]);
        }

        const isAir = (e.airZ || 0) >= 14;
        allBodies.push({
          idx: nextIdx++,
          kind: "enemy",
          ref: e,
          r,
          invM: 1 / Math.max(0.5, e.mass),
          restitution: e.restitution,
          layer: isAir ? "air" : "ground"
        });
      }

      // 5. Arena Bouncy Mushroom Bumpers (bounce ALL ground units: Hero, Companions & Enemies!)
      for (let bi = 0; bi < bumpers.length; bi++) {
        const bmp = bumpers[bi];
        for (let i = 0; i < allBodies.length; i++) {
          const b = allBodies[i];
          if (b.isStatic || b.isDragged || b.layer === "air") continue;
          const u = b.ref;
          const dx = u.x - bmp.x;
          const dy = u.y - bmp.y;
          const dist = Math.hypot(dx, dy) || 0.01;
          const minDist = b.r + bmp.radius;
          if (dist < minDist) {
            const bnx = dx / dist;
            const bny = dy / dist;
            u.x = bmp.x + bnx * minDist;
            u.y = bmp.y + bny * minDist;
            if (b.kind === "enemy") {
              const relV = u.kbx * bnx + u.kby * bny;
              const totalSpd = Math.hypot(u.kbx, u.kby);
              if (relV < 0 || totalSpd >= 90) {
                const boost = Math.max(210, Math.min(440, totalSpd * (bmp.restitution || 1.25)));
                u.kbx = bnx * boost;
                u.kby = bny * boost;
                u.physSquish = 0.85;
                bmp.squish = 1.0;
                if (u.wallSlamCd <= 0 && totalSpd >= 115) {
                  u.wallSlamCd = 0.35;
                  pendingBumperHits.push([u, bmp, boost]);
                }
              }
            } else {
              // Hero / Companion gentle elastic bounce off bumper
              u.kbx += bnx * 85;
              u.kby += bny * 85;
              u.physSquish = Math.max(u.physSquish || 0, 0.55);
              bmp.squish = Math.max(bmp.squish || 0, 0.7);
            }
          }
        }
      }

      // 6. 2-Iteration Solid Circle-Circle Collision Solver (SpatialHash O(N))
      const ITERATIONS = 2;
      for (let iter = 0; iter < ITERATIONS; iter++) {
        this.hash.clear();
        for (let i = 0; i < allBodies.length; i++) {
          const b = allBodies[i];
          this.hash.insert(b, b.r, b.ref.x, b.ref.y);
        }

        for (let i = 0; i < allBodies.length; i++) {
          const a = allBodies[i];
          if (a.isStatic) continue;
          const nearby = this.hash.query(a.ref.x, a.ref.y, a.r + 74);
          for (let j = 0; j < nearby.length; j++) {
            const b = nearby[j];
            if (b === a || (!b.isStatic && b.idx <= a.idx)) continue;
            if (a.layer !== b.layer) continue;

            const ua = a.ref, ub = b.ref;
            const dx = ub.x - ua.x;
            const dy = ub.y - ua.y;
            const dist = Math.hypot(dx, dy);
            const snug = (a.kind === "enemy" && b.kind === "enemy") ? 0.94 : (a.kind !== "enemy" && b.kind !== "enemy" && !b.isStatic ? 0.96 : 1.0);
            const minDist = (a.r + b.r) * snug;
            if (dist >= minDist) continue;

            const nx = dist > 0.001 ? dx / dist : Math.cos((a.idx + b.idx) * 1.618);
            const ny = dist > 0.001 ? dy / dist : Math.sin((a.idx + b.idx) * 1.618);
            const overlap = minDist - dist;
            const invSum = a.invM + b.invM;
            if (invSum <= 0) continue;

            // Strong solid positional separation (2 iterations -> ~95% crisp non-overlapping volumes!)
            const sep = overlap * (b.isStatic ? 0.95 : 0.78);
            if (a.invM > 0) {
              ua.x -= nx * sep * (a.invM / invSum);
              ua.y -= ny * sep * (a.invM / invSum);
            }
            if (b.invM > 0) {
              ub.x += nx * sep * (b.invM / invSum);
              ub.y += ny * sep * (b.invM / invSum);
            }

            // First iteration: compute velocity & knockback impulse exchange + jelly squish!
            if (iter === 0 && !b.isStatic) {
              const vax = (ua.kbx || 0) + (ua.vx || 0) * 0.45;
              const vay = (ua.kby || 0) + (ua.vy || 0) * 0.45;
              const vbx = (ub.kbx || 0) + (ub.vx || 0) * 0.45;
              const vby = (ub.kby || 0) + (ub.vy || 0) * 0.45;
              const rvx = vbx - vax;
              const rvy = vby - vay;
              const velAlongNormal = rvx * nx + rvy * ny;

              if (velAlongNormal < -14) {
                const eRest = Math.min(a.restitution, b.restitution);
                const jImp = Math.min(340, -(1 + eRest) * velAlongNormal / invSum);
                const impScale = (a.kind === "enemy" && b.kind === "enemy") ? 1.0 : 0.55;
                if (a.invM > 0) {
                  ua.kbx = (ua.kbx || 0) - jImp * impScale * a.invM * nx;
                  ua.kby = (ua.kby || 0) - jImp * impScale * a.invM * ny;
                }
                if (b.invM > 0) {
                  ub.kbx = (ub.kbx || 0) + jImp * impScale * b.invM * nx;
                  ub.kby = (ub.kby || 0) + jImp * impScale * b.invM * ny;
                }

                const impact = Math.abs(velAlongNormal);
                const sq = Math.min(0.82, impact / 220);
                if (sq > 0.16) {
                  ua.physSquish = Math.max(ua.physSquish || 0, sq);
                  ub.physSquish = Math.max(ub.physSquish || 0, sq);
                }

                // Enemy-Enemy Domino Collision Damage
                if (a.kind === "enemy" && b.kind === "enemy") {
                  const kbRel = Math.abs(((ub.kbx || 0) - (ua.kbx || 0)) * nx + ((ub.kby || 0) - (ua.kby || 0)) * ny);
                  if (kbRel >= 165 && (ua.dominoCd <= 0 || ub.dominoCd <= 0)) {
                    ua.dominoCd = 0.4;
                    ub.dominoCd = 0.4;
                    pendingDominoHits.push([ua, ub, kbRel]);
                  }
                } else if (impact >= 75 && ((ua.bumpCd || 0) <= 0 || (ub.bumpCd || 0) <= 0)) {
                  ua.bumpCd = 0.25;
                  ub.bumpCd = 0.25;
                  pendingBodyBumps.push([a, b, impact]);
                }
              }
            }
          }
        }
      }

      // 7. Authoritative Post-Solver Bounds & Leash Clamp (nobody ever gets pushed off-arena or past Leash!)
      for (let i = 0; i < allBodies.length; i++) {
        const b = allBodies[i];
        if (b.isStatic || b.isDragged) continue;
        const u = b.ref;
        const pad = b.r * 0.4;
        if (b.kind === "hero" || b.kind === "companion") {
          u.x = Math.max(bounds.minX + pad, Math.min(leashX - pad * 0.6, u.x));
          u.y = Math.max(bounds.minY + pad, Math.min(bounds.maxY - pad, u.y));
        } else if (b.kind === "enemy") {
          u.x = Math.max(bounds.minX + pad, Math.min(bounds.maxX - pad, u.x));
          u.y = Math.max(bounds.minY + pad, Math.min(bounds.maxY - pad, u.y));
        }
      }

      // 8. Dispatch deferred collision callbacks safely outside physics iteration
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
      if (cb.onBodyBump) {
        for (const [a, b, imp] of pendingBodyBumps) {
          cb.onBodyBump(a, b, imp);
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
