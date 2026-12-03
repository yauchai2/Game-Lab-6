# AGENTS.md — Game-Lab-6 (`《史萊姆拼圖防衛戰》`)

> **Read this file and `README.md` first before making any edits.**

## 1. Project Identity & Core Design Philosophy
- **Title**: 《史萊姆拼圖防衛戰》 (`Game-Lab-6`)
- **Current Version**: **v4.0 — Diegetic Storybook Minimalist Edition**
- **Tech Stack**: Zero-build Vanilla HTML5 Canvas 2D + CSS3 + ES6 JS + Procedural Web Audio API (`js/audio.js`). No npm, bundler, or external runtime dependencies.
- **Art & UX Direction**:
  - **Amelicart Cozy Gouache Storybook Aesthetic**: Warm parchment tones, matte painterly fills, bouncy spring physics, expressive slime faces.
  - **Maximal Diegetic UI / Minimalism**: Express mechanics through animation, color, sound, and interaction instead of text walls.
    - Charge = **Juice-Level Fill** rising inside each slime body.
    - High pressure (≥75%) = blushing, trembling, rising bubbles -> **Pop & Deflate** (200% Giant Burst + 2.0s flat dizzy tongue-out nap on board).
    - Element adjacency = glowing **Watercolor Color-Bleed seams** between touching slimes.
    - Empty-space Wind Chime bonus = swaying mint grass blades on empty tiles.
    - Keep live-play HUD free of paragraphs; detailed numbers/wiki live inside the `📖` Codex (`js/codex.js`).
  - **Core Addiction Pillars（讓玩家上癮的細節 — 永久設計鐵律）**：
    - **去 UI 化回饋（Diegetic Feedback）**：盡量拿掉頭頂血條與複雜 buff 圖示。史萊姆站對位置時會開心地瞇眼發光、發出呼嚕聲（`SFX.playPurr()`）；站錯位置或旁邊有討厭的屬性／不利條件時，會流汗、皺眉、身體微微發抖（`SFX.playShiver()`）。
    - **極致果凍物理（Squishy Juice）**：史萊姆被抓起時會自然拉長、落地時有軟糯彈性回彈、緊貼隊友時邊緣會微微融合壓扁，讓「擺陣」本身就像捏舒壓玩具一樣療癒。

## 2. Hard Rules & Conventions
1. **Language**:
   - **All in-game Chinese UI text, tooltips, codex entries, and modals MUST use formal written Chinese (書面語)** — never Cantonese slang in UI text.
   - Chat replies to the user follow the user's language (typically Cantonese).
2. **Verification Before Finishing**:
   - Always run syntax verification on all JS modules after any JS change:
     ```bash
     for f in js/*.js; do /opt/homebrew/bin/node --check "$f" || exit 1; done
     ```
3. **Persistence Compatibility**:
   - `localStorage` save key is `slime_grid_proto_v4`. Never break backward compatibility when adding new fields to `defaultSave` in `js/main.js`.
4. **Doc & Codex Sync**:
   - Whenever mechanics, items, recipes, or waves change, update `GAME_DATA.MECHANICS_GUIDE` in `js/data.js` (which drives `📖` Codex) and `README.md`.
5. **Do NOT Re-Introduce Deprecated v3.x Patterns**:
   - Do **not** add back directional recoil arrows (`recoilIdx`), shape-to-homing/overload lookup tables, or live-play text bars (`#inspector-bar`, `#synergy-summary`, `#tutorial-bubble`).
6. **Zero Reference Game Names**:
   - Never mention any external reference game names (e.g., PoE2, PoE2DB, Path of Exile, etc.) anywhere in the game UI, item descriptions, codex, tooltips, or source code.

## 3. Codebase Architecture & Module Contracts

| File | Responsibility | Key Exports / Global |
|---|---|---|
| `index.html` | Minimalist split-screen layout, modals (Altar, Talent Tree, Card Pool, Milestone, Trial Event, GameOver, Codex, Debug Drawer) | Loads `js/*.js` in strict order |
| `styles.css` | Amelicart parchment theme, responsive mobile tabs, v4.0 minimalist shop cards & tooltip chips | — |
| `js/audio.js` | Procedural Web Audio SFX + 3-mood adaptive BGM (`prep` / `battle` / `boss`) | `window.SFX` |
| `js/data.js` | Pure data registry: `DIFFICULTIES`, `MODES`, `HEROES`, `CORES`, `HERO_EQUIPMENT`, `CONTAINERS`, `ITEMS`, `WAVES`, `TRIAL_EVENTS`, `ENEMIES`, `META_UPGRADES`, `RECIPES`, `MECHANICS_GUIDE` | `window.GAME_DATA` |
| `js/board.js` | 7×6 soft-body backpack solver (Squish-to-Fit), Idea A `classifyShape`, Idea B `colorBleedSeams`, Idea C omnidirectional `fireRecoil`/`processImpulse`, `triggerDeflate`, swallowing, surgery tools, Canvas 2D rendering | `window.BoardEngine` |
| `js/battle.js` | 360° auto-battler arena, Hero & Slime Companion AI, independent slime HP/revive, Idea A/B/C & Pop/Deflate combat execution, Defense Base, Time Attack, Twin Dragon Bosses, Rally Flag First-Aid | `window.BattleEngine` |
| `js/codex.js` | In-game `《史萊姆編年史》` 4-tab searchable wiki & recipe book with spoiler toggle | `window.CodexController` |
| `js/debug_ai.js` | Autonomous AI Auto-Test bot + stats/log drawer for balance testing | `window.AutoTestBot` |
| `js/main.js` | Save/load (`slime_grid_proto_v4`), shop gacha + 3-reroll pity, altar/tree/deck/milestone/trial modals, main `requestAnimationFrame` loop | IIFE controller |

## 4. Critical Cross-Module Invariants
- **`item.deflateTimer`**: Set by `board.triggerDeflate(item, 2.0)` when `isPressureBurst` fires in `battle.js`. `board.update(dt)` counts it down and pops the slime back up (`Boing!`). `battle.js` **must** skip charging while `item.deflateTimer > 0` and reset `it.deflateTimer = 0` in `startWave`.
- **`item.computed.shapeType`**: Valid v4.0 values are `"orb"`, `"capsule"`, `"beam"`, `"block"`, `"bent"`.
- **`item.computed.bleedKinds`**: Array of active Color-Bleed reaction keys (`"steam"`, `"superconduct"`, `"caramel"`, `"prism"`, `"blend"`), computed in `board.evaluateBoard()` and executed in `battle.castShapeMorphedSkill()`.
- **Anti-Infinite-Loop Resonance Guardrails**:
  - `board.js`: Omnidirectional ripple max `2` hops (`maxHops = 2`, +1 via Pudding), `0.45s` per-item refractory cooldown (`lastImpulseAt`), energy decay per hop.
  - `battle.js`: Per-slime minimum cast gap `0.62s` (`0.42s` during Overdrive).
- **Null-Guarded Minimalist DOM Refs**: `#inspector-bar`, `#synergy-summary`, `#tutorial-bubble`, and `#odds-badge` were removed in v4.0; keep all references in `js/main.js` guarded with `if (el...)`.

## 5. Multi-Agent Simultaneous Collaboration Rules
When multiple Agents work on this repository concurrently:
1. **Read Contracts & Task Board First**: Check `docs/CONTRACTS.md` (strict schemas for `boardItem`, `projectile`, `runStats`, `defaultSave`, and engine callbacks) and `docs/TASK_BOARD.md` (file ownership & active locks) before editing.
2. **Single-Writer File Ownership & Worktree Isolation**: Never edit files outside your assigned role's Write Lock. Always work in an isolated Git worktree created via `bash tools/worktree_setup.sh create <milestone> [compact|full]`.
3. **Contract-First Cross-Module Changes**: Any new global field, callback, or save key must be documented in `docs/CONTRACTS.md` by the Coordinator before parallel implementation begins.
4. **Mandatory Verification Gate Before Handoff**: Every branch must pass `bash tools/verify_gate.sh` (syntax check + deprecated v3.x pattern check + AI soak test with 0 critical bugs) before reporting `READY_TO_MERGE`.
5. **Ordered Merge Train**: Coordinator merges in strict dependency order: `Data` → `Physics/Audio` → `Board/GravityBag` → `Battle` → `UI/Main/Codex` → `bash tools/verify_gate.sh --full` → `--no-ff` merge to `main`.
