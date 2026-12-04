# 📋 Game-Lab-6 多 Agent 共享任務看板與檔案鎖（`docs/TASK_BOARD.md`）

> **使用規則**：
> 1. 同一時間每份檔案僅允許 1 位 Agent 鎖定（Single-Writer Rule）。
> 2. 所有寫作型 Agent 必須透過 `tools/worktree_setup.sh` 在獨立 Worktree 作業。
> 3. 任務標記為 `READY_TO_MERGE` 前，必須先跑過 `bash tools/verify_gate.sh`。

---

## 1. 角色檔案所有權矩陣

### 模式 A：6 Agent 專職編制（大型里程碑推薦 · v8.9 全模組映射）
| 角色代號 | 負責檔案鎖（Write Lock） | Worktree 目錄 |
|---|---|---|
| `coordinator` | `AGENTS.md`, `README.md`, `docs/*`, `index.html` (僅 `<script>` 順序與版本號) | 主目錄（`main`） |
| `data` | `js/data.js`, `js/codex.js` | `../Game-Lab-6-data` |
| `board` | `js/board.js`, `js/gravity_bag.js`, `js/physics.js` (`SoftBodyMesh`) | `../Game-Lab-6-board` |
| `battle` | `js/battle.js`, `js/audio.js`, `js/phaser_fx.js`, `js/physics.js` (`SpatialHash` & `ArenaPhysics`) | `../Game-Lab-6-battle` |
| `ui` | `styles.css`, `index.html` (DOM), `js/main.js`, `js/chest_stage.js`, `js/tooltip_demo.js`, `manifest.json` | `../Game-Lab-6-ui` |
| `qa` | `js/debug_ai.js`, `tools/*` | `../Game-Lab-6-qa` |

### 模式 B：3 Agent 精簡編制（中小型迭代推薦 · v8.9 全模組映射）
| 角色代號 | 負責檔案鎖（Write Lock） | Worktree 目錄 |
|---|---|---|
| `lead` (Coordinator + QA) | `AGENTS.md`, `README.md`, `docs/*`, `js/debug_ai.js`, `tools/*` | 主目錄（`main`） |
| `core` (Data + Board + UI) | `js/data.js`, `js/codex.js`, `js/board.js`, `js/gravity_bag.js`, `js/chest_stage.js`, `js/tooltip_demo.js`, `js/main.js`, `styles.css`, `index.html` | `../Game-Lab-6-core` |
| `combat` (Battle + Physics + Audio + FX) | `js/battle.js`, `js/physics.js`, `js/audio.js`, `js/phaser_fx.js` | `../Game-Lab-6-combat` |

---

## 2. 當前迭代任務板（Active Sprint）

| Task ID | 任務說明 | Owner | Branch | File Lock | Depends On | Status | Gate |
|---|---|---|---|---|---|---|---|
| `INFRA-01` | 建立多 Agent 協作契約、門禁腳本與 Worktree 工具 | `coordinator` | `feat/multi-agent-infra-v53` | `docs/*`, `tools/*`, `AGENTS.md` | - | `MERGED` | ✅ PASS |
| `POLISH-89` | v8.9 開箱音效與星光弧線、紅圈抖動預警、營地紅點與主角分章解鎖、TTK 遙測與契約文件同步 | `lead` | `feat/v8.9-polish-telemetry-docs` | 全模組單線收尾 | - | `MERGED` | ✅ PASS |

*(狀態值：`PENDING` / `IN_PROGRESS` / `READY_TO_MERGE` / `BLOCKED` / `MERGED`)*

---

## 3. 標準交接回報範本（Handoff Template）

```markdown
### [HANDOFF] <Task ID> — <Role>
- **Branch / Commit**: `feat/v5x-<role>` (`<short-sha>`)
- **Changed Files**: `js/...`
- **Contract Delta**: 新增／修改的公開欄位或 Callback（無則填「無」）
- **Gate Result**: `bash tools/verify_gate.sh` -> PASS（0 critical/high bugs, Hard WR XX%）
- **Next / Blockers**: 需其他角色接線的事項（無則填「無」）
```
