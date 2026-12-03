# Game-Lab-6（《史萊姆拼圖防衛戰》）Godot 4 正式版移植架構藍圖

本文件對應 HTML5 灰盒原型 **v3.3** 之完整機制，規劃無痛遷移至 **Godot 4.x（Amelicart 啞光水彩繪本風格）** 嘅目錄架構、資料匯出與核心 Shader 方案。

---

## 1. 零重寫資料層遷移（Data-Driven JSON / Resource）
現有 `js/data.js` 已將所有遊戲數值與邏輯解耦，移植時只需將 `window.GAME_DATA` 匯出為 JSON 或對應 Godot `Resource (.tres)`：
- `res://data/items.json`：主動史萊姆、質變輔助寶石、留白空格流裝備、可吞噬裝備、手術耗材與容器。
- `res://data/recipes.json`：7 組命名吞噬／融合進化配方。
- `res://data/heroes_cores.json`：4 名繪本主角、3 大核心、9 件永久主角裝備。
- `res://data/waves_modes.json`：4 大漸進模式（標準／防線／限時／12 波無盡）、12 波次、7 種魔物（含赤鱗與霜牙雙龍）與審判祭壇契約。

---

## 2. 推薦 Godot 4 專案目錄結構
```text
res://
├── autoload/
│   ├── GameState.gd          # 對應 js/main.js 存檔、進度解鎖、卡池與裝備數值匯總
│   ├── AudioDirector.gd      # 對應 js/audio.js：三段動態繪本 BGM（prep/battle/boss）與 SFX 池
│   └── DataRegistry.gd       # 載入全部 JSON / .tres 資料供棋盤、戰鬥與編年史共用
├── scenes/
│   ├── MainSplitScreen.tscn  # 左右分割視窗（左：SubViewport 戰鬥草地；右：軟物質棋盤＋商店）
│   ├── board/
│   │   ├── SoftBodyBoard.gd  # 對應 js/board.js：Squish-to-Fit 求解器、壓力、溫度與 Jiggle 共振佇列
│   │   ├── SlimePiece.tscn   # CanvasItem + 2D 果凍變形 Shader + 吞噬物件漂浮節點
│   │   └── RecoilArrow.tscn  # 動態方向箭頭與虛線共振路徑
│   ├── battle/
│   │   ├── MeadowArena.tscn  # 360° 十字草地、防線聖樹基地、集結急救光環、雙龍登場特寫
│   │   ├── HeroAgent.gd      # 自主走位／風箏／撿掉落物／職業專屬技
│   │   ├── SlimeCompanion.gd # 獨立血量、受傷震動、暈厥休克與過波復活
│   │   └── BossIntroUI.tscn  # AnimationPlayer 繪本橫幅特寫過場
│   └── ui/
│       ├── AltarModal.tscn   # 進度分層開局祭壇（模式、主角、3 裝備槽＋結晶鍛造、核心）
│       ├── CodexModal.tscn   # PoE2DB 風格《史萊姆編年史》（4 分頁、搜尋篩選、防雷開關）
│       ├── DeckModal.tscn    # 卡池抽包與 Lv.1~5 卡牌強化
│       ├── TalentTree.tscn   # SVG/Line2D 星象天賦樹
│       └── TrialEvent.tscn   # 審判祭壇「風險與回報」二選一與波次 3 選 1 寶箱
└── shaders/
    ├── amelicart_gouache.gdshader  # 啞光水彩紙紋疊加＋溫潤邊緣筆觸
    └── jelly_slime_2d.gdshader     # 軟物質果凍折射、高壓泛紅震動、半透明吞噬層次
```

---

## 3. 核心技術重點（保持 v3.3 手感）
1. **軟物質棋盤與 Jiggle 共振防死循環**：
   - 移植 `board.js` 嘅 **0.42 秒單隻防過載冷卻**、**單鏈最多 3 跳**、**能量遞減倍率（0.72 / 0.82 / 0.65）** 與 **每隻史萊姆最低施法間隔（0.62s）**，確保高連擊下保持「Duang → Duang → 叮！」節奏而唔會爆音閃屏。
2. **2D 果凍 Shader（取代 Canvas 2D 橢圓繪製）**：
   - 以 `squish_vec2` Uniform 驅動彈簧阻尼變形；`pressure`（0.0～1.0）驅動臉紅著色與邊緣微抖；`is_translucent` 控制肚內吞噬武器／寶石嘅柔和折射。
3. **Amelicart 繪本視覺層次**：
   - 全畫面疊加一層低透明度冷壓水彩紙紋（Multiply Blend），草地與小徑採用無黑邊嘅暖色色塊，並保持「無雜亂戰場血條、以表情與受傷小血條傳達狀態」嘅去 UI 化設計。
