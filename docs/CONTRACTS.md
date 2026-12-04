# 📜 Game-Lab-6 全域介面與資料契約手冊（`docs/CONTRACTS.md` · v10.0）

> **所有協作 Agent 必讀**：跨模組溝通一律以此文件為準。修改任何公開欄位、Callback 簽名或存檔結構前，必須由 Coordinator 先更新本文件再平行開工。

---

## 1. 全域命名空間與 `<script>` 載入順序（`index.html`）

嚴格載入順序不可更動：
0. `phaser@3.87.0` (CDN) → `window.Phaser`
1. `js/phaser_fx.js` → `window.PhaserFX`（無網路或 Headless Node 環境自動降級為 no-op）
2. `js/audio.js` → `window.SFX`（含 `playChestTap(step)`、`playChestUpgrade()`、`playChestBurst()`）
3. `js/data.js` → `window.GAME_DATA`（含 `HEROES[].unlockStage`、`ITEMS[].unlockStage/minWave`、`PROGRESSIVE_STAGES`）
4. `js/physics.js` → `window.Physics2D` (`SpatialHash`, `ArenaPhysics`, `SoftBodyMesh`)
5. `js/board.js` → `window.BoardEngine`
6. `js/battle.js` → `window.BattleEngine`
7. `js/codex.js` → `window.CodexController`
8. `js/gravity_bag.js` → `window.GravityBagEngine`
9. `js/chest_stage.js` → `window.ChestStageController`
10. `js/gacha_anim.js` → `window.GachaAnimator`（v10.0 灰盒開抽揭曉動畫與局內稀有掉落閃光）
11. `js/tooltip_demo.js` → `window.TooltipDemoEngine`
12. `js/debug_ai.js` → `window.AutoTestBot`
13. `js/main.js` → IIFE 主控層（無全域匯出）

---

## 2. 核心資料結構契約（Strict Schemas）

### 2.1 棋盤物件 `boardItem`（`BoardEngine.createItemInstance`）
```ts
interface BoardItem {
  uid: number;
  defId: string;
  def: GameItemDef;          // GAME_DATA.ITEMS[defId]
  gx: number; gy: number;    // 棋盤左上格座標
  relCells: [number, number][];
  volume: number;            // 1..4
  isHybrid: boolean;
  isShiny: boolean;          // v5.1: +25% 傷害, +20% 血量, 融合/切刀/升階繼承
  isFullBelly: boolean;      // v5.1: swallowed.length >= 2 -> +20% 傷害, ×1.45 擊退
  tier: 1 | 2 | 3;           // v5.4: 階級合成 (1階基礎 / 2階進階★ / 3階大師王族👑)
  swallowed: string[];       // 已吞噬的 defId 陣列
  deflateTimer: number;      // > 0 時暫停充能，battle.js startWave 必須歸零
  charge: number;            // 0..1 充能進度（果汁水位）
  pressure: number;          // 0..100 擠壓壓力
  shapeInfo: { type: "orb" | "capsule" | "beam" | "block" | "bent", glyph: string, label: string, shapePressure: number };
  bleedKinds: ("steam" | "superconduct" | "caramel" | "plasma" | "overgrowth" | "prism" | "blend")[];
  computed: ComputedSlimeStats | null;
}
```

### 2.2 投射物 `projectile`（`BattleEngine.projectiles[]`）
> [!CAUTION]
> **嚴禁將 `dmg` 誤寫成 `damage`、或將 `hitSet` 誤寫成 `hitIds`！** 否則 `onProjectileHit()` 會產生 `NaN` 導致不死怪卡波。

```ts
interface Projectile {
  x: number; y: number;
  vx: number; vy: number;
  dmg: number;               // 必填：必須為有限正數 (Number.isFinite)
  crit: number;              // 必填：0..1 暴擊率
  aoe: number;               // 0 表示單體
  slow: number;              // 0..0.65
  pierceLeft: number;        // 剩餘穿透次數
  bouncesLeft: number;       // 剩餘彈射次數
  homing: boolean;
  knockback?: number;        // 選填：物理擊退衝量
  forkLeft?: number;         // 選填：分叉寶石剩餘次數
  element?: string;          // 選填：觸發元素異常狀態用
  color: string;
  accent: string;
  radius: number;            // 必填：碰撞半徑
  life: number;              // 必填：剩餘秒數
  hitSet: Set<Enemy>;        // 必填：已命中敵人集合
  sourceUid: number | null;
  sourceItem?: BoardItem | null;
}
```

### 2.3 戰局統計 `battle.runStats`
> [!IMPORTANT]
> `totalDmgByUid` 為 **`Map<number, number>`**（非 Plain Object），跨模組讀取必須相容 `Map`（使用 `typeof m.entries === "function"` 或 `m instanceof Map`）。

```ts
interface RunStats {
  wallSlams: number;
  bleeds: number;
  ailments: number;
  mimicsKilled: number;
  totalDmgByUid: Map<number, number>;
}
```

### 2.4 敵人異常狀態欄位（`enemy` in `BattleEngine.enemies[]`）
```ts
interface EnemyAilments {
  igniteTimer: number; igniteDps: number;           // 燃燒 🔥
  freezeGauge: number; freezeTimer: number;         // 冰凍 ❄️ (2.0s / Boss 0.85s)
  shockTimer: number;                               // 感電 ⚡ (+25% 承受傷害)
  poisonStacks: { dps: number; timer: number }[];   // 中毒 ☠️ (最多 5 層)
  bleedTimer: number; bleedDps: number;             // 流血 🩸 (移動時 ×2.0)
}
```

### 2.5 存檔格式 `localStorage["slime_grid_proto_v4"]`
- 新增欄位**必須**同時加入 `defaultSave` 並在 `loadSave()` 提供向下相容預設值。
- 禁止變更既有機制鍵名：`crystals`, `upgrades`, `progress`, `unlockedCards`, `cardLevels`, `ownedEquipment`, `equipped`, `discoveredRecipes`, `discoveredShapes`, `codexSpoilerMode`, `metaStage`, `unlockAllOverride`。

---

## 3. 引擎 Callback 簽名契約

### `BattleEngine` Callbacks
- `getHero(): HeroDef`
- `getCore(): CoreDef`
- `onHoverEntity(hit: { type: "enemy" | "companion" | "hero" | "base", ref: object } | null, clientX?: number, clientY?: number): void`
- `onFieldGold(amount: number): void`
- `onFieldSlimeDrop(def: GameItemDef, shapeCells: [number, number][]): void`
- `onWaveCleared(eventMod: object | null): void`
- `onDefeat(reason: "hero" | "base" | "timeout"): void` *(注意：不是 `onHeroDefeated`)*

### `BoardEngine` Callbacks
- `getCore()`, `getHero()`, `getMetaBonuses()`, `getEquipmentBonuses()`, `getCardLevel(defId)`, `getUnlockedStage()`
- `isLocked(): boolean`
- `onBoardChanged()`, `onSelect(item)`, `onHover(item, cx, cy)`, `onPlacementBlocked(reason: "slime_cap" | "slot_cap")`
- `onShopPurchase(shopIndex, price, bagBody): boolean`
- `onCancelGravityDrag(bagBody)`, `onDropToGravityBag(boardItem)`, `onDropToSellChute(dragObj, cx, cy): boolean`
- `onShapeDiscovered(defId, shapeType)`, `onRecipeDiscovered(recipe)`
- **v9.0 編隊與格數硬上限不變量**：`board.getActiveSlimeCount() <= board.getMaxActiveSlimes()`（2..4 隻）且 `board.getUnlockedCount() <= board.getMaxUnlockedSlots()`（12..42 格）。

### `GravityBagEngine` Callbacks
- `getFreePicksLeft(): number`
- `rollShapeCells(def): [number, number][]`
- `onHover(body, cx, cy)`, `onGrab(body, cx, cy, isTouch)`, `onTapBody(body)`, `onSellBody(body)`

### `ChestStageController` Callbacks（`js/chest_stage.js`）
- `getUnlockedStage(): number`, `getGold(): number`, `spendGold(amt): boolean`
- `getLootPool(upgraded: boolean): GameItemDef[]`, `renderMiniPolyominoSVG(def): string`
- `onShowTooltip(def, isShiny, cx, cy)`, `onHideTooltip()`, `onResizeNeeded()`
- `onClaim(chosen: { def, isShiny }, bonusGold: number, originRect?: DOMRect | null): void`
- `onSkipGold(amt: number): void`

### `TooltipDemoEngine` API（`js/tooltip_demo.js`）
- `attach(canvasEl: HTMLCanvasElement, def: object, instance?: object | null): void`
- `stop(): void`（必須在隱藏 `#tooltip` 或切換頁面／彈窗時呼叫，防止殘留 rAF）

---

## 4. 不可破壞的品質門禁指標（Quality Invariants）
1. **零語法錯誤**：全部 `js/*.js`、`tools/*.js` 通過 `node --check`。
2. **零嚴重執行期異常**：`ai_playtest_harness.js` 產出 `0` 筆 `RUNTIME_CRASH`、`NAN_*`、`WAVE_STALL`、`INVALID_GOLD`。
3. **硬核平衡紅線**：`standard | hard | MetaLv.0` AI 勝率 **≤ 50%**；單波均時（1x）介於 **38s – 78s**；小怪 TTK **≥ 1.2s**、史萊姆大王 TTK **≥ 10s**；4 主角勝率差 **≤ 20%**。
4. **語言規範**：所有遊戲內 UI／編年史／彈窗文字一律使用**正式繁體中文書面語**，且嚴禁出現任何外部參考遊戲名稱。
