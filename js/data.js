// Game Data v3.0 — Soft-Body Slime Physics + Morph Gems + Empty-Space Archetype +
// Hero Equipment + Card Pool & Leveling + 4 Progressive Modes + 12 Waves & Risk/Reward Events

window.GAME_DATA = {
  GRID_COLS: 7,
  GRID_ROWS: 6,

  // === [SECTION: COLOR_FAMILIES — v10.0 史萊姆七色職能體系] ===
  COLOR_FAMILIES: {
    red:     { id: "red",     icon: "🔴", name: "赤焰紅", role: "爆發／灼燒／破盾", color: "#e85d3c", bg: "#fde6df" },
    blue:    { id: "blue",    icon: "🔵", name: "寒霜藍", role: "遠程控場／冰凍／對空+25%", color: "#52b4e3", bg: "#e0f4fc" },
    green:   { id: "green",   icon: "🟢", name: "森癒綠", role: "治療／劇毒／破甲酸液", color: "#6dbf52", bg: "#e4f7dd" },
    yellow:  { id: "yellow",  icon: "🟡", name: "雷光黃", role: "高頻連擊／對空感電／加速", color: "#e5a928", bg: "#fff5d6" },
    purple:  { id: "purple",  icon: "🟣", name: "星幽紫", role: "聚怪擊墜／稜鏡彈射／爆發", color: "#8e62db", bg: "#efe6fc" },
    silver:  { id: "silver",  icon: "⚪", name: "秘銀白", role: "護盾／反彈／前排旋風", color: "#7f8c9c", bg: "#ebeff5" },
    rainbow: { id: "rainbow", icon: "🌈", name: "神話彩", role: "全色百搭混色／空地通打", color: "#e85ba8", bg: "#ffe8f5" }
  },

  // === [SECTION: DIFFICULTIES_AND_MODES — Owner: data / core] ===
  // 3 階難度選擇（v8.9 120 局 TTK 遙測與四主角平衡校準）
  DIFFICULTIES: [
    { id: "normal", name: "普通", icon: "🌿", hpMult: 0.88, dmgMult: 0.20, spdMult: 0.94, spawnRateMult: 0.94, atkSpeedMult: 0.94, crystalMult: 1.0, desc: "標準長節奏有來有往：45–65 秒陣線拉扯、紅圈預警與完美閃避反打" },
    { id: "hard", name: "困難", icon: "🔥", hpMult: 1.14, dmgMult: 0.28, spdMult: 1.01, spawnRateMult: 1.01, atkSpeedMult: 1.01, crystalMult: 1.5, desc: "高壓硬核交戰：厚實精英詞綴與重傷考驗，結晶 ×1.5" },
    { id: "nightmare", name: "夢魘", icon: "💀", hpMult: 1.32, dmgMult: 0.34, spdMult: 1.08, spawnRateMult: 1.07, atkSpeedMult: 1.08, crystalMult: 2.2, desc: "極限煉獄：考驗前排坦克排陣與棋盤極致構築，結晶 ×2.2" }
  ],

  // 4 種隨進度開放的遊戲模式（不同勝負規則）
  MODES: [
    {
      id: "standard",
      name: "標準冒險",
      icon: "🌿",
      maxWaves: 8,
      crystalMult: 1.0,
      unlockText: "初始開放",
      isUnlocked: () => true,
      desc: "通關 8 波並擊敗熔岩魔龍「赤鱗」即獲勝；英雄生命歸零則戰敗。"
    },
    {
      id: "defense",
      name: "防線守護",
      icon: "🏰",
      maxWaves: 8,
      crystalMult: 1.25,
      unlockText: "通關第 3 波或完成 1 場解鎖",
      isUnlocked: (prog) => (prog.bestWave || 0) >= 3 || (prog.runsCompleted || 0) >= 1,
      desc: "戰場中央出現「史萊姆聖樹基地」(160 HP)；魔物將衝擊基地，基地或英雄任一歸零即算戰敗！結晶獎勵 +25%。"
    },
    {
      id: "time_attack",
      name: "限時討伐",
      icon: "⏱️",
      maxWaves: 8,
      crystalMult: 1.4,
      unlockText: "通關第 6 波或通關標準模式解鎖",
      isUnlocked: (prog) => (prog.bestWave || 0) >= 6 || (prog.victories || 0) >= 1,
      desc: "每波限時 115 秒（Boss 波 160 秒）內全滅魔物，超時未清場即算戰敗！結晶獎勵 +40%。"
    },
    {
      id: "endless",
      name: "無盡深淵 (12波)",
      icon: "🐉",
      maxWaves: 12,
      crystalMult: 1.65,
      unlockText: "首次擊敗第 8 波赤鱗魔龍解鎖",
      isUnlocked: (prog) => (prog.victories || 0) >= 1,
      desc: "延伸至 12 波！迎接第 10 波「極寒冰龍·霜牙」與第 12 波「雙龍審判」！結晶獎勵 +65%。"
    }
  ],

  // === [SECTION: HEROES_CORES_EQUIPMENT — Owner: data / core] ===
  // 4 位可選繪本主角
  HEROES: [
    {
      id: "hero_green",
      name: "旅人「小綠」",
      title: "百兵武器大師",
      icon: "🧢",
      color: "#56a06e",
      tunic: "#4da2e8",
      boardRule: "棋盤上所有主角武器傷害 +25%、主角攻速 +10%，開局附贈勇者木劍！",
      battleRule: "武器專精：站前排揮斬武器或站後排持弓／杖遠程射擊皆獲額外強化！",
      starterItem: "item_sword",
      unlockStage: 0,
      unlockHint: "初始解鎖"
    },
    {
      id: "hero_bobo",
      name: "馴獸師「波波」",
      title: "果凍光環領主",
      icon: "🫧",
      color: "#5cb8e4",
      tunic: "#e88b5a",
      boardRule: "擴張背包多送 1 格；相鄰輔助史萊姆（布丁／水銀／泡泡）光環效果 +30%、史萊姆最大生命 +25%。",
      battleRule: "每 6 秒吹果凍口哨令全場史萊姆暴走加速並回復 15% 生命；每隻史萊姆分擔 8% 傷害。",
      starterItem: "slime_pudding",
      unlockStage: 2,
      unlockHint: "推進至第 2 章（通關第 4 波）解鎖"
    },
    {
      id: "hero_ding",
      name: "工匠「叮噹」",
      title: "高壓金屬師",
      icon: "⚙️",
      color: "#d49b38",
      tunic: "#8e6cc4",
      boardRule: "硬質道具與金屬反彈壁對相鄰史萊姆施加的壓力值翻倍（傷害飆升！）。",
      battleRule: "走位時自動在身後埋設高壓發條地雷，炸傷追擊敵人。",
      starterItem: "slime_metal",
      unlockStage: 4,
      unlockHint: "推進至第 4 章（首次擊敗第 8 波熔岩魔龍）解鎖"
    },
    {
      id: "hero_dango",
      name: "廚師「糰子」",
      title: "透明大胃王",
      icon: "🍙",
      color: "#e67365",
      tunic: "#f2c14e",
      boardRule: "所有史萊姆的「吞噬胃容量」+1 格，食物觸發冷卻縮短 25%。",
      battleRule: "每 5.5 秒拋出「飯糰誘餌」吸引四面八方魔物聚成一團！",
      starterItem: "item_onigiri",
      unlockStage: 4,
      unlockHint: "推進至第 4 章（首次擊敗第 8 波熔岩魔龍）解鎖"
    }
  ],

  // 3 大核心
  CORES: [
    {
      id: "pressure_core",
      name: "高壓熔爐核心",
      tag: "硬塞爆漿",
      icon: "🔥",
      color: "#e66b4c",
      accent: "#ffd166",
      oddsLabel: "大體積＋火系 +45%",
      oddsPct: 80,
      desc: "4 格大史萊姆與火系出現率大增，壓力傷害倍率額外 +20%。開局附贈 4 格赤焰史萊姆。",
      bias: { element: "fire", weightBonus: 1.65 },
      starterItem: "slime_fire_4",
      pressureDmgBonus: 0.2
    },
    {
      id: "bounce_core",
      name: "光環連攜核心",
      tag: "鄰接光環",
      icon: "🍮",
      color: "#f2b84b",
      accent: "#fff3c4",
      oddsLabel: "布丁與輔助 +50%",
      oddsPct: 84,
      desc: "布丁加速、水銀護盾與彈珠史萊姆出現率大增，相鄰輔助光環效能 +35% 且全隊基礎充能 +10%，重抽折扣 -1 金幣（最低 2 金）。開局附贈 2 格彈珠史萊姆。",
      bias: { category: "support", weightBonus: 1.7 },
      starterItem: "slime_pinball_2",
      auraBoost: 0.35,
      baseHaste: 0.10,
      rerollDiscount: 1
    },
    {
      id: "crystal_core",
      name: "透明晶體核心",
      tag: "吞噬附魔",
      icon: "💎",
      color: "#55a9df",
      accent: "#dff6ff",
      oddsLabel: "冰雷與質變寶石 +45%",
      oddsPct: 76,
      desc: "冰、雷、質變輔助寶石與可吞裝備出現率大增，每吞噬 1 件道具額外 +15% 傷害。開局附贈 4 格寒晶史萊姆。",
      bias: { element: "frost", weightBonus: 1.6 },
      starterItem: "slime_frost_4",
      frostSlowBonus: 0.18,
      swallowDmgBonus: 0.15
    }
  ],

  // 主角永久裝備池（完成一場即可獲得，於開局祭壇穿戴，重複獲得自動強化等級！）
  HERO_EQUIPMENT: {
    eq_dew_blade: {
      id: "eq_dew_blade",
      name: "晨露短劍",
      slot: "weapon",
      slotLabel: "武器",
      icon: "🗡️",
      rarity: "common",
      atk: 8,
      crit: 0.05,
      desc: "主角基礎攻擊 +8、全隊暴擊 +5%（每級額外 +3 攻擊）。"
    },
    eq_magma_axe: {
      id: "eq_magma_axe",
      name: "熔火戰斧",
      slot: "weapon",
      slotLabel: "武器",
      icon: "🪓",
      rarity: "rare",
      atk: 14,
      pressureBonus: 0.12,
      desc: "主角攻擊 +14、全體史萊姆壓力傷害 +12%（每級額外 +4 攻擊）。"
    },
    eq_thunder_staff: {
      id: "eq_thunder_staff",
      name: "雷鳴法杖",
      slot: "weapon",
      slotLabel: "武器",
      icon: "⚡",
      rarity: "epic",
      atk: 10,
      slimeDmgPct: 0.15,
      desc: "主角攻擊 +10、全體史萊姆技能傷害 +15%（每級額外 +5% 史萊姆傷害）。"
    },
    eq_oak_vest: {
      id: "eq_oak_vest",
      name: "橡木輕甲",
      slot: "armor",
      slotLabel: "護甲",
      icon: "🦺",
      rarity: "common",
      maxHp: 28,
      startShield: 12,
      desc: "英雄最大生命 +28、每波開戰護盾 +12（每級額外 +10 生命）。"
    },
    eq_mercury_plate: {
      id: "eq_mercury_plate",
      name: "水銀板甲",
      slot: "armor",
      slotLabel: "護甲",
      icon: "🛡️",
      rarity: "rare",
      maxHp: 35,
      startShield: 24,
      reflectBonus: true,
      desc: "英雄生命 +35、開戰護盾 +24，並賦予 35% 敵方彈幕反彈能力！"
    },
    eq_jelly_cloak: {
      id: "eq_jelly_cloak",
      name: "Q彈果凍斗篷",
      slot: "armor",
      slotLabel: "護甲",
      icon: "🧥",
      rarity: "epic",
      maxHp: 24,
      slimeHpPct: 0.35,
      agilityBonus: 0.12,
      desc: "全體史萊姆同伴最大生命 +35%、英雄與史萊姆移速 +12%！"
    },
    eq_lucky_watch: {
      id: "eq_lucky_watch",
      name: "幸運懷錶",
      slot: "trinket",
      slotLabel: "飾品",
      icon: "⏱️",
      rarity: "common",
      startGold: 4,
      rerollDiscount: 1,
      desc: "每局初始金幣 +4、重抽費用折扣 -1 金幣（最低 2 金）。"
    },
    eq_resonance_bell: {
      id: "eq_resonance_bell",
      name: "和鳴銀鈴",
      slot: "trinket",
      slotLabel: "飾品",
      icon: "🔔",
      rarity: "rare",
      impulseBoost: 0.22,
      auraBoost: 0.25,
      slimeHpPct: 0.2,
      desc: "相鄰輔助史萊姆光環效能 +25%、全體史萊姆最大生命 +20%。"
    },
    eq_pressure_badge: {
      id: "eq_pressure_badge",
      name: "高壓計徽章",
      slot: "trinket",
      slotLabel: "飾品",
      icon: "🎖️",
      rarity: "epic",
      pressureBonus: 0.2,
      slimeDmgPct: 0.12,
      startGold: 3,
      desc: "壓力傷害 +20%、全體史萊姆傷害 +12%、初始金幣 +3。"
    }
  },

  // === [SECTION: ITEMS_AND_CONTAINERS — Owner: data / core] ===
  // v10.0 擴張背包容器（無需購買！每回合低機率免費掉入重力行囊，受棋盤開格上限約束）
  CONTAINERS: [
    {
      id: "bag_haste",
      name: "疾風腰包",
      category: "bag",
      bagType: "haste",
      price: 0,
      rarity: "rare",
      color: "#c88d52",
      tileTint: "rgba(240, 179, 77, 0.28)",
      cells: [[0, 0], [1, 0]],
      desc: "【低機率免費掉落】拖至棋盤邊界免費開墾 2 格（不可超過棋盤開格上限）。格內史萊姆基礎充能速度 +20%。"
    },
    {
      id: "bag_stamina",
      name: "體力飯糰包",
      category: "bag",
      bagType: "stamina",
      price: 0,
      rarity: "rare",
      color: "#76a85c",
      tileTint: "rgba(130, 196, 94, 0.28)",
      cells: [[0, 0], [1, 0]],
      desc: "【低機率免費掉落】拖至棋盤邊界免費開墾 2 格（不可超過棋盤開格上限）。格內每有 1 件史萊姆或食物，英雄最大生命 +18、史萊姆生命 +20。"
    },
    {
      id: "bag_pressure",
      name: "高壓窄縫袋",
      category: "bag",
      bagType: "pressure",
      price: 0,
      rarity: "epic",
      color: "#b85648",
      tileTint: "rgba(230, 107, 76, 0.26)",
      cells: [[0, 0], [1, 0], [2, 0]],
      desc: "【極低機率免費掉落】拖至棋盤邊界免費開墾 1×3 狹長 3 格（不可超過棋盤開格上限）！格內史萊姆額外獲得 +25% 壓力傷害。"
    }
  ],

  // 全部軟物質史萊姆、質變輔助寶石、留白空格流、硬質可吞裝備與手術耗材
  // lockable: true 的卡片需在「🃏 卡池與強化」抽卡包解鎖進商店卡池！
  ITEMS: {
    // === 軟物質主動史萊姆（v10.0：7色職能分類 ＋ 越少格越稀有 ＋ 對空體系 ＋ 神話彩虹史萊姆） ===
    slime_fire_4: {
      id: "slime_fire_4",
      name: "赤焰史萊姆 (4格)",
      category: "active",
      isSlime: true,
      colorFamily: "red",
      attackStyle: "melee",
      meleeRange: 62,
      volume: 4,
      baseHp: 132,
      baseRigidity: "jelly",
      element: "fire",
      rarity: "common",
      price: 4,
      color: "#ee6b47",
      accent: "#ffd166",
      cells: [[0, 0], [1, 0], [0, 1], [1, 1]],
      cooldown: 2.4,
      damage: 19,
      projectiles: 1,
      aoe: 56,
      desc: "【🔴 赤焰紅・普通 4格・近戰】主動飛撲貼臉發動烈焰肚壓衝擊波！壓成 1×4 可化作長條噴火柱；會加熱相鄰史萊姆。"
    },
    slime_frost_4: {
      id: "slime_frost_4",
      name: "寒晶史萊姆 (4格)",
      category: "active",
      isSlime: true,
      colorFamily: "blue",
      attackStyle: "ranged",
      canHitAir: true,
      volume: 4,
      baseHp: 102,
      baseRigidity: "jelly",
      element: "frost",
      rarity: "common",
      price: 4,
      color: "#52b4e3",
      accent: "#dff6ff",
      cells: [[0, 0], [1, 0], [0, 1], [1, 1]],
      cooldown: 2.45,
      damage: 16,
      projectiles: 2,
      slow: 0.35,
      aoe: 42,
      desc: "【🔵 寒霜藍・普通 4格・遠程對空】後排射出寒冰彈幕減緩敵群，對空中怪傷害 +25% 並可冰凍擊墜！"
    },
    slime_acid_4: {
      id: "slime_acid_4",
      name: "酸液沼澤史萊姆 (4格)",
      category: "active",
      isSlime: true,
      colorFamily: "green",
      attackStyle: "melee",
      meleeRange: 66,
      volume: 4,
      baseHp: 124,
      baseRigidity: "jelly",
      element: "leaf",
      rarity: "common",
      price: 5,
      color: "#92c938",
      accent: "#e8ff9c",
      cells: [[0, 0], [1, 0], [0, 1], [1, 1]],
      cooldown: 2.75,
      damage: 12,
      projectiles: 1,
      aoe: 60,
      desc: "【🟢 森癒綠・普通 4格・近戰】撲入怪群腳下引爆 4 秒冒泡酸池（破甲易傷 +25%）！壓成 1×4 可改噴酸液水刀。"
    },
    slime_vortex_4: {
      id: "slime_vortex_4",
      name: "重力漩渦史萊姆 (4格)",
      category: "active",
      isSlime: true,
      colorFamily: "purple",
      attackStyle: "melee",
      canHitAir: true,
      meleeRange: 92,
      volume: 4,
      baseHp: 136,
      baseRigidity: "jelly",
      element: "arcane",
      rarity: "common",
      price: 5,
      lockable: true,
      color: "#805ed6",
      accent: "#e4d4ff",
      cells: [[0, 0], [1, 0], [0, 1], [1, 1]],
      cooldown: 3.1,
      damage: 19,
      projectiles: 1,
      aoe: 88,
      desc: "【🟣 星幽紫・普通 4格・聚怪擊墜】頂上前排張開黑洞將地面與空中魔物一併拉聚並強制擊墜落地 3.5 秒！"
    },
    slime_orbit_2: {
      id: "slime_orbit_2",
      name: "迴旋果凍史萊姆 (2格)",
      category: "active",
      isSlime: true,
      colorFamily: "silver",
      attackStyle: "melee",
      meleeRange: 62,
      volume: 2,
      baseHp: 124,
      baseRigidity: "jelly",
      element: "wind",
      rarity: "rare",
      price: 6,
      color: "#52c4b0",
      accent: "#d9fff7",
      cells: [[0, 0], [1, 0]],
      cooldown: 2.05,
      damage: 13,
      projectiles: 2,
      desc: "【⚪ 秘銀白・稀有 2格・近戰】高密度 2 格前排！衝進戰圈高速旋轉果凍刀陣切割魔物並釋放近身斬擊波！"
    },
    slime_pinball_2: {
      id: "slime_pinball_2",
      name: "彈珠衝鋒史萊姆 (2格)",
      category: "active",
      isSlime: true,
      colorFamily: "yellow",
      attackStyle: "melee",
      meleeRange: 108,
      volume: 2,
      baseHp: 140,
      baseRigidity: "jelly",
      element: "volt",
      rarity: "rare",
      price: 6,
      color: "#f59d38",
      accent: "#ffebc2",
      cells: [[0, 0], [1, 0]],
      cooldown: 1.75,
      damage: 25,
      projectiles: 1,
      bounces: 3,
      desc: "【🟡 雷光黃・稀有 2格・近戰衝鋒】高密度 2 格突擊手！將自身縮成彈珠猛撞進敵群連續彈撞多隻魔物再折返！"
    },
    slime_leaf_2: {
      id: "slime_leaf_2",
      name: "療癒果凍史萊姆 (2格)",
      category: "active",
      isSlime: true,
      colorFamily: "green",
      attackStyle: "melee",
      meleeRange: 76,
      volume: 2,
      baseHp: 112,
      baseRigidity: "jelly",
      element: "leaf",
      rarity: "rare",
      price: 6,
      color: "#73bf56",
      accent: "#dff7c6",
      cells: [[0, 0], [1, 0]],
      cooldown: 2.7,
      damage: 11,
      heal: 10,
      projectiles: 1,
      desc: "【🟢 森癒綠・稀有 2格・治療近戰】高價值 2 格治療核心！緊隨主角拍飛近身魔物，同時大幅回復全隊生命！"
    },
    slime_volt_1: {
      id: "slime_volt_1",
      name: "電火花史萊姆 (1格)",
      category: "active",
      isSlime: true,
      colorFamily: "yellow",
      attackStyle: "ranged",
      canHitAir: true,
      volume: 1,
      baseHp: 84,
      baseRigidity: "jelly",
      element: "volt",
      rarity: "epic",
      price: 9,
      color: "#f2c641",
      accent: "#fff8c9",
      cells: [[0, 0]],
      cooldown: 1.55,
      damage: 15,
      projectiles: 1,
      chains: 3,
      desc: "【🟡 雷光黃・史詩 1格・遠程對空】極省格的史詩單格電弧射手！發射 3 段跳躍閃電，對空中怪傷害 +25%！"
    },
    slime_cloud_2: {
      id: "slime_cloud_2",
      name: "雲朵留白史萊姆 (2格)",
      category: "active",
      isSlime: true,
      colorFamily: "blue",
      attackStyle: "ranged",
      canHitAir: true,
      volume: 2,
      baseHp: 82,
      baseRigidity: "jelly",
      element: "wind",
      rarity: "rare",
      price: 7,
      lockable: true,
      emptySpaceScaling: true,
      color: "#9fd4f5",
      accent: "#ffffff",
      cells: [[0, 0], [1, 0]],
      cooldown: 2.25,
      damage: 14,
      projectiles: 1,
      aoe: 48,
      desc: "【🔵 寒霜藍・稀有 2格・遠程對空】後排雲端砲擊且對空 +25%！棋盤每有 1 個「已解鎖空白格」，傷害 +10%、範圍 +4！"
    },
    slime_rainbow_1: {
      id: "slime_rainbow_1",
      name: "彩虹史萊姆 (1格)",
      category: "active",
      isSlime: true,
      isRainbow: true,
      unbuyable: true,
      lockable: true,
      colorFamily: "rainbow",
      attackStyle: "ranged",
      canHitAir: true,
      volume: 1,
      baseHp: 118,
      baseRigidity: "jelly",
      element: "arcane",
      rarity: "mythic",
      price: 15,
      color: "#ff7eb3",
      accent: "#fff7cc",
      cells: [[0, 0]],
      cooldown: 1.55,
      damage: 24,
      projectiles: 2,
      chains: 2,
      heal: 6,
      aoe: 58,
      adjHasteBonus: 0.12,
      desc: "【🌈 神話彩・極稀有 1格・空地通打】商店絕不出現！全色萬用百搭（與任何鄰居必觸發最強混色＋鄰居 +12% 加速），發射追蹤七彩稜鏡光束並附帶雙重隨機異常與微幅回血！"
    },

    // === v10.0 直覺鄰接光環輔助史萊姆（移除波紋共振，貼鄰即生效！） ===
    slime_pudding: {
      id: "slime_pudding",
      name: "超軟布丁史萊姆 (2格)",
      category: "support",
      isSlime: true,
      colorFamily: "yellow",
      volume: 2,
      baseRigidity: "pudding",
      element: "wind",
      rarity: "rare",
      price: 6,
      adjHasteBonus: 0.2,
      color: "#f7d070",
      accent: "#fff7d6",
      cells: [[0, 0], [1, 0]],
      desc: "【🟡 雷光黃・稀有 2格・直覺加速光環】只要貼著史萊姆，所有相鄰史萊姆基礎充能速度直接 +20%（貼越多隻越划算）！"
    },
    slime_metal: {
      id: "slime_metal",
      name: "水銀金屬史萊姆 (1格)",
      category: "support",
      isSlime: true,
      colorFamily: "silver",
      volume: 1,
      baseRigidity: "rigid",
      isHard: true,
      element: "rock",
      rarity: "epic",
      price: 8,
      adjShieldOnCast: 4,
      color: "#8f9aa8",
      accent: "#e3ebf5",
      cells: [[0, 0]],
      desc: "【⚪ 秘銀白・史詩 1格・直覺護盾光環】單格省位！相鄰史萊姆每次施法直接為主角 +4 護盾，並持續夾壓鄰居推高壓力傷害！"
    },
    slime_bubble: {
      id: "slime_bubble",
      name: "蓄能泡泡史萊姆 (1格)",
      category: "support",
      isSlime: true,
      colorFamily: "purple",
      volume: 1,
      baseRigidity: "jelly",
      isBubble: true,
      element: "arcane",
      rarity: "epic",
      price: 8,
      adjBubbleThreshold: 3,
      color: "#d48cff",
      accent: "#f7e6ff",
      cells: [[0, 0]],
      desc: "【🟣 星幽紫・史詩 1格・直覺蓄能光環】單格省位！相鄰史萊姆每施法 3 次，立刻爆發全場紫色衝擊波並治療主角與史萊姆同伴 12 點生命！"
    },

    // === 「質變型」輔助寶石（不只是加數值，而是直接改寫相鄰／吞噬史萊姆的技能形態！） ===
    gem_split: {
      id: "gem_split",
      name: "分裂稜鏡寶石",
      category: "support",
      isHard: true,
      swallowable: true,
      isMorphGem: true,
      morphType: "split",
      volume: 1,
      element: "arcane",
      rarity: "rare",
      price: 5,
      color: "#ff7eb3",
      accent: "#ffe3f0",
      cells: [[0, 0]],
      desc: "【質變輔助寶石·可吞噬】令相鄰（或吞噬它的）主動史萊姆技能質變為「扇形多重分裂」：投射物 +2、光柱分裂為雙叉雷射！"
    },
    gem_orbit_morph: {
      id: "gem_orbit_morph",
      name: "星環改寫寶石",
      category: "support",
      isHard: true,
      swallowable: true,
      isMorphGem: true,
      morphType: "orbit",
      volume: 1,
      element: "wind",
      rarity: "rare",
      price: 5,
      color: "#43d9bd",
      accent: "#d4fff5",
      cells: [[0, 0]],
      desc: "【質變輔助寶石·可吞噬】改寫相鄰（或吞噬它的）主動史萊姆形態：額外召喚 2 顆對應元素護體星環繞行英雄自動切割魔物！"
    },
    gem_nova_morph: {
      id: "gem_nova_morph",
      name: "新星爆裂寶石",
      category: "support",
      isHard: true,
      swallowable: true,
      isMorphGem: true,
      morphType: "nova",
      volume: 1,
      element: "fire",
      rarity: "rare",
      price: 5,
      lockable: true,
      color: "#ff8c42",
      accent: "#ffe6b8",
      cells: [[0, 0]],
      desc: "【質變輔助寶石·卡池解鎖】改寫相鄰（或吞噬它的）主動史萊姆：每次施法額外在目標處引爆 360° 十二向元素新星彈幕！"
    },
    gem_bounce_morph: {
      id: "gem_bounce_morph",
      name: "彈射橡膠寶石",
      category: "support",
      isHard: true,
      swallowable: true,
      isMorphGem: true,
      morphType: "bounce",
      volume: 1,
      element: "volt",
      rarity: "rare",
      price: 5,
      lockable: true,
      color: "#f7d147",
      accent: "#fff7c2",
      cells: [[0, 0]],
      desc: "【質變輔助寶石·卡池解鎖】改寫相鄰（或吞噬它的）主動史萊姆：所有投射物獲得 +4 次敵人與邊界高速彈射能力！"
    },

    // === v4.8 擴充輔助寶石（10 顆全新機制改寫＋代價取捨） ===
    gem_chain: {
      id: "gem_chain",
      name: "連鎖彈跳輔助",
      category: "support",
      isHard: true,
      swallowable: true,
      isMorphGem: true,
      morphType: "chain",
      volume: 1,
      element: "volt",
      rarity: "common",
      price: 4,
      color: "#52d1ff",
      accent: "#dcf7ff",
      cells: [[0, 0]],
      desc: "【輔助寶石·可吞噬】投射物命中後額外彈跳 +2 次且閃電連鎖 +2；代價：單次傷害 -12%。"
    },
    gem_fork: {
      id: "gem_fork",
      name: "分岔分裂輔助",
      category: "support",
      isHard: true,
      swallowable: true,
      isMorphGem: true,
      morphType: "fork",
      volume: 1,
      element: "arcane",
      rarity: "rare",
      price: 5,
      color: "#c77dff",
      accent: "#f2e0ff",
      cells: [[0, 0]],
      desc: "【輔助寶石·可吞噬】投射物首次命中魔物時，向左右 ±35° 分岔射出 2 顆子彈（各 70% 傷害）！"
    },
    gem_echo: {
      id: "gem_echo",
      name: "施法迴響輔助",
      category: "support",
      isHard: true,
      swallowable: true,
      isMorphGem: true,
      morphType: "echo",
      volume: 1,
      element: "arcane",
      rarity: "rare",
      price: 6,
      color: "#7c6cf0",
      accent: "#e5e0ff",
      cells: [[0, 0]],
      desc: "【輔助寶石·可吞噬】每次施法 0.24 秒後自動重放一次技能（75% 威力）；代價：冷卻時間 +18%。"
    },
    gem_conc_aoe: {
      id: "gem_conc_aoe",
      name: "集中效應輔助",
      category: "support",
      isHard: true,
      swallowable: true,
      isMorphGem: true,
      morphType: "conc_aoe",
      volume: 1,
      element: "fire",
      rarity: "common",
      price: 4,
      color: "#e85d3c",
      accent: "#ffd2c2",
      cells: [[0, 0]],
      desc: "【輔助寶石·可吞噬】最終傷害大幅 +45%（對 Boss 極強）；代價：技能範圍半徑縮小 35%。"
    },
    gem_inc_aoe: {
      id: "gem_inc_aoe",
      name: "範圍擴大輔助",
      category: "support",
      isHard: true,
      swallowable: true,
      isMorphGem: true,
      morphType: "inc_aoe",
      volume: 1,
      element: "wind",
      rarity: "common",
      price: 4,
      color: "#5ec9a8",
      accent: "#d6fff2",
      cells: [[0, 0]],
      desc: "【輔助寶石·可吞噬】技能範圍半徑擴大 +55%，清場覆蓋率大增；代價：冷卻時間 +12%。"
    },
    gem_heavy_kb: {
      id: "gem_heavy_kb",
      name: "猛擊擊退輔助",
      category: "support",
      isHard: true,
      swallowable: true,
      isMorphGem: true,
      morphType: "heavy_kb",
      volume: 1,
      element: "rock",
      rarity: "common",
      price: 4,
      color: "#d49b38",
      accent: "#fff0c4",
      cells: [[0, 0]],
      desc: "【輔助寶石·可吞噬】物理擊退衝量 ×2.2，極易將敵群轟飛觸發「💥撞牆」與保齡球連鎖！"
    },
    gem_execute: {
      id: "gem_execute",
      name: "處決收割輔助",
      category: "support",
      isHard: true,
      swallowable: true,
      isMorphGem: true,
      morphType: "execute",
      volume: 1,
      element: "fire",
      rarity: "rare",
      price: 5,
      color: "#b83b5e",
      accent: "#ffc2d4",
      cells: [[0, 0]],
      desc: "【輔助寶石·可吞噬】對生命 ≤ 35% 的魔物造成 +65% 處決傷害，對非 Boss 生命 ≤ 12% 直接斬殺！"
    },
    gem_leech: {
      id: "gem_leech",
      name: "生命虹吸輔助",
      category: "support",
      isHard: true,
      swallowable: true,
      isMorphGem: true,
      morphType: "leech",
      volume: 1,
      element: "leaf",
      rarity: "common",
      price: 4,
      color: "#d94e67",
      accent: "#ffd6de",
      cells: [[0, 0]],
      desc: "【輔助寶石·可吞噬】造成傷害的 8% 轉化為英雄與同伴回復（1.2s 冷卻）；代價：冷卻時間 +10%。"
    },
    gem_homing: {
      id: "gem_homing",
      name: "追蹤導引輔助",
      category: "support",
      isHard: true,
      swallowable: true,
      isMorphGem: true,
      morphType: "homing",
      volume: 1,
      element: "wind",
      rarity: "common",
      price: 4,
      color: "#69b8f5",
      accent: "#dff2ff",
      cells: [[0, 0]],
      desc: "【輔助寶石·可吞噬】所有投射物獲得自動追蹤導引與 +40% 飛行時間；代價：單次傷害 -10%。"
    },
    gem_multistrike: {
      id: "gem_multistrike",
      name: "狂熱速射輔助",
      category: "support",
      isHard: true,
      swallowable: true,
      isMorphGem: true,
      morphType: "haste",
      volume: 1,
      element: "volt",
      rarity: "rare",
      price: 5,
      color: "#ffd147",
      accent: "#fff8cc",
      cells: [[0, 0]],
      desc: "【輔助寶石·可吞噬】施法冷卻大幅縮短 -28%（極速連發）；代價：單次傷害 -15%。"
    },

    // === v4.9 真正的「質變型」輔助寶石（徹底改寫技能形態！） ===
    gem_boomerang: {
      id: "gem_boomerang",
      name: "迴力鏢質變寶石",
      category: "support",
      isHard: true,
      swallowable: true,
      isMorphGem: true,
      morphType: "boomerang",
      volume: 1,
      element: "wind",
      rarity: "rare",
      price: 5,
      color: "#3ec9a7",
      accent: "#d1fff3",
      cells: [[0, 0]],
      desc: "【質變輔助寶石·改形態】將技能改寫為「迴旋穿透鏢」：飛出穿透敵群後折返飛回，去程與回程造成雙重傷害並拉回魔物！"
    },
    gem_meteor: {
      id: "gem_meteor",
      name: "隕石天降質變寶石",
      category: "support",
      isHard: true,
      swallowable: true,
      isMorphGem: true,
      morphType: "meteor",
      volume: 1,
      element: "fire",
      rarity: "rare",
      price: 6,
      color: "#ff5733",
      accent: "#ffe0a3",
      cells: [[0, 0]],
      desc: "【質變輔助寶石·改形態】放棄平射彈道，改為在敵群上空召喚延遲落下的「巨型元素隕石」：轟然砸落大範圍爆破＋強力物理擊飛！"
    },
    gem_turret: {
      id: "gem_turret",
      name: "果凍砲台質變寶石",
      category: "support",
      isHard: true,
      swallowable: true,
      isMorphGem: true,
      morphType: "turret",
      volume: 1,
      element: "rock",
      rarity: "rare",
      price: 6,
      color: "#e6a832",
      accent: "#fff3c4",
      cells: [[0, 0]],
      desc: "【質變輔助寶石·改形態】施法改為在戰場部署「自動元素果凍砲台」（持續 6.5 秒、上限 3 座），獨立連射自動索敵！"
    },
    gem_trap_mine: {
      id: "gem_trap_mine",
      name: "連環地雷質變寶石",
      category: "support",
      isHard: true,
      swallowable: true,
      isMorphGem: true,
      morphType: "mine",
      volume: 1,
      element: "fire",
      rarity: "common",
      price: 5,
      color: "#d97736",
      accent: "#ffe4b5",
      cells: [[0, 0]],
      desc: "【質變輔助寶石·改形態】改為向戰場拋灑 3 顆「元素感應地雷」，魔物靠近即引爆範圍衝擊波並將敵人炸飛！"
    },
    gem_spiral: {
      id: "gem_spiral",
      name: "螺旋風暴質變寶石",
      category: "support",
      isHard: true,
      swallowable: true,
      isMorphGem: true,
      morphType: "spiral",
      volume: 1,
      element: "arcane",
      rarity: "rare",
      price: 5,
      color: "#a864f5",
      accent: "#edd6ff",
      cells: [[0, 0]],
      desc: "【質變輔助寶石·改形態】改為釋放 6 發「螺旋弧線彈幕」，彈道以漩渦軌跡向外旋轉擴張橫掃整個戰場！"
    },
    gem_beam_prism: {
      id: "gem_beam_prism",
      name: "雷射轉化質變寶石",
      category: "support",
      isHard: true,
      swallowable: true,
      isMorphGem: true,
      morphType: "beam_conv",
      volume: 1,
      element: "volt",
      rarity: "rare",
      price: 6,
      color: "#4fd8ff",
      accent: "#e0f9ff",
      cells: [[0, 0]],
      desc: "【質變輔助寶石·改形態】不論史萊姆原本體型與形狀，強制將技能質變為「高壓穿透掃射光柱」（可與分裂／迴響疊加）！"
    },

    // === 硬質可吞噬裝備 & 留白空格流 ===
    item_wind_chime: {
      id: "item_wind_chime",
      name: "留白風鈴",
      category: "item",
      isHard: true,
      swallowable: false,
      isEmptyRelic: true,
      volume: 1,
      subType: "relic",
      element: "wind",
      rarity: "rare",
      price: 5,
      color: "#7ad6b0",
      accent: "#e3fff3",
      cells: [[0, 0]],
      desc: "【留白空格流】周圍 8 格每有 1 個「已解鎖空白格」，令同行與同列所有史萊姆獲得 +14% 傷害與 +8% 充能速度！"
    },
    // === v12.0 主角專屬武器庫與防具（擺棋盤強化主角＋硬質夾壓史萊姆，史萊姆不可吞食！） ===
    item_sword: {
      id: "item_sword",
      name: "勇者木劍",
      category: "item",
      heroGear: true,
      gearSlot: "weapon",
      weaponStyle: "melee",
      isHard: true,
      swallowable: false,
      volume: 1,
      subType: "weapon",
      element: "weapon",
      rarity: "common",
      price: 4,
      color: "#d4894a",
      accent: "#f5dec0",
      cells: [[0, 0]],
      heroAtkBonus: 9,
      heroAspdBonus: 0.10,
      desc: "【主角近戰武器·1格】擺棋盤直接裝備於主角！主角近戰順劈攻 +9、攻速 +10%，擺在史萊姆旁可夾壓增傷。"
    },
    item_bow: {
      id: "item_bow",
      name: "橡木獵弓",
      category: "item",
      heroGear: true,
      gearSlot: "weapon",
      weaponStyle: "ranged",
      canHitAir: true,
      isHard: true,
      swallowable: false,
      volume: 2,
      subType: "weapon",
      element: "wind",
      rarity: "common",
      price: 4,
      color: "#9e7042",
      accent: "#f3e2c4",
      cells: [[0, 0], [1, 0]],
      heroAtkBonus: 9,
      heroRange: 360,
      desc: "【主角遠程武器·2格】主角轉為後排弓箭手（射程 360），對空中魔物傷害 +25%、攻 +9！可把硬史萊姆放前排扛傷。"
    },
    item_crossbow: {
      id: "item_crossbow",
      name: "連發手弩",
      category: "item",
      heroGear: true,
      gearSlot: "weapon",
      weaponStyle: "ranged",
      canHitAir: true,
      isHard: true,
      swallowable: false,
      volume: 2,
      subType: "weapon",
      element: "volt",
      rarity: "rare",
      price: 6,
      color: "#6b5a4e",
      accent: "#ffe08a",
      cells: [[0, 0], [1, 0]],
      heroAtkBonus: 7,
      heroAspdBonus: 0.18,
      heroMultiShot: 2,
      heroRange: 340,
      desc: "【主角遠程武器·2格】主角連續齊射 2 支高速弩箭（可對空），攻速 +18%、攻 +7！"
    },
    item_staff: {
      id: "item_staff",
      name: "星光法杖",
      category: "item",
      heroGear: true,
      gearSlot: "weapon",
      weaponStyle: "ranged",
      canHitAir: true,
      isHard: true,
      swallowable: false,
      volume: 2,
      subType: "weapon",
      element: "arcane",
      rarity: "rare",
      price: 6,
      color: "#7b5cc4",
      accent: "#ffe680",
      cells: [[0, 0], [0, 1]],
      heroAtkBonus: 8,
      heroHoming: true,
      heroRange: 355,
      teamHasteBonus: 0.10,
      desc: "【主角遠程武器·2格】發射追蹤星光彈（可對空），並令全隊史萊姆充能加速 +10%、攻 +8！"
    },
    item_chakram: {
      id: "item_chakram",
      name: "迴旋飛輪",
      category: "item",
      heroGear: true,
      gearSlot: "weapon",
      weaponStyle: "ranged",
      canHitAir: true,
      isHard: true,
      swallowable: false,
      volume: 1,
      subType: "weapon",
      element: "wind",
      rarity: "epic",
      price: 7,
      color: "#3ab7a5",
      accent: "#e2fff9",
      cells: [[0, 0]],
      heroAtkBonus: 10,
      heroBoomerang: true,
      heroRange: 320,
      desc: "【主角創意遠程·1格】拋出穿透折返迴旋刃往復切割整排敵人（可對空），極省格高輸出，攻 +10！"
    },
    item_greataxe: {
      id: "item_greataxe",
      name: "巨木戰斧",
      category: "item",
      heroGear: true,
      gearSlot: "weapon",
      weaponStyle: "melee",
      isHard: true,
      swallowable: false,
      volume: 3,
      subType: "weapon",
      element: "fire",
      rarity: "rare",
      price: 6,
      color: "#b84b34",
      accent: "#ffd199",
      cells: [[0, 0], [0, 1], [1, 1]],
      heroAtkBonus: 16,
      heroAoe: 72,
      heroKbMult: 1.85,
      desc: "【主角重型近戰·L型3格】廣域旋風重劈（範圍 72）＋強力擊飛撞牆，攻 +16！適合前排戰士主角。"
    },
    item_halberd: {
      id: "item_halberd",
      name: "騎士長槍",
      category: "item",
      heroGear: true,
      gearSlot: "weapon",
      weaponStyle: "mid",
      isHard: true,
      swallowable: false,
      volume: 3,
      subType: "weapon",
      element: "rock",
      rarity: "rare",
      price: 6,
      color: "#808b99",
      accent: "#fff1c7",
      cells: [[0, 0], [1, 0], [2, 0]],
      heroAtkBonus: 14,
      heroRange: 150,
      heroPierce: 3,
      desc: "【主角中距穿刺·1×3格】150 距離直線穿透突刺 3 名敵人！可讓主角站在前排史萊姆身後安全戳敵，攻 +14！"
    },
    item_tuning_hammer: {
      id: "item_tuning_hammer",
      name: "音叉共振錘",
      category: "item",
      heroGear: true,
      gearSlot: "weapon",
      weaponStyle: "melee",
      isHard: true,
      swallowable: false,
      volume: 2,
      subType: "weapon",
      element: "volt",
      rarity: "epic",
      price: 7,
      color: "#d99f2b",
      accent: "#fff6cc",
      cells: [[0, 0], [1, 0]],
      heroAtkBonus: 12,
      heroStun: 0.65,
      heroWakeDeflate: 0.35,
      desc: "【主角創意武器·2格】重敲發出共振波暈眩敵人 0.65 秒，且每次揮錘為所有漏氣小睡中的史萊姆縮短 0.35 秒休息！"
    },
    item_magnet_glove: {
      id: "item_magnet_glove",
      name: "磁石手套",
      category: "item",
      heroGear: true,
      gearSlot: "weapon",
      weaponStyle: "melee",
      isHard: true,
      swallowable: false,
      volume: 1,
      subType: "weapon",
      element: "arcane",
      rarity: "rare",
      price: 5,
      color: "#c94b5b",
      accent: "#dbe7ff",
      cells: [[0, 0]],
      heroAtkBonus: 6,
      heroMagnet: true,
      desc: "【主角創意功能·1格】自動磁吸全場掉落金幣與史萊姆蛋，並週期將遠處敵人輕微拉向戰線聚怪，攻 +6！"
    },
    item_gear: {
      id: "item_gear",
      name: "黃銅齒輪",
      category: "item",
      isHard: true,
      swallowable: true,
      volume: 1,
      subType: "gear",
      element: "rock",
      rarity: "common",
      price: 3,
      color: "#d4a442",
      accent: "#fff1bd",
      cells: [[0, 0]],
      desc: "【可吞噬 1 格】拖進史萊姆肚內零佔格！令該史萊姆充能速度 +18%，單獨擺放時亦可夾壓鄰居提傷！"
    },
    item_onigiri: {
      id: "item_onigiri",
      name: "草莓飯糰",
      category: "item",
      isHard: true,
      swallowable: true,
      volume: 1,
      subType: "food",
      element: "food",
      rarity: "common",
      price: 3,
      color: "#f7ede1",
      accent: "#e85f6c",
      cells: [[0, 0]],
      foodHeal: 5,
      foodCooldown: 4.2,
      desc: "【可吞噬 1 格】單獨放定時治療英雄與史萊姆 +5；拖進史萊姆肚內變「飽肚狀態」，每次出招額外回血 +4！"
    },
    item_chili: {
      id: "item_chili",
      name: "魔鬼辣椒",
      category: "item",
      isHard: true,
      swallowable: true,
      volume: 1,
      subType: "food",
      element: "fire",
      rarity: "rare",
      price: 4,
      color: "#e64539",
      accent: "#ffd470",
      cells: [[0, 0]],
      desc: "【可吞噬 1 格】拖進史萊姆肚內令其體溫飆升：壓力值直接 +35%、傷害 +35%，極易觸發紅溫爆漿！"
    },
    item_clover: {
      id: "item_clover",
      name: "幸運四葉草",
      category: "item",
      isHard: true,
      swallowable: true,
      volume: 1,
      subType: "relic",
      element: "leaf",
      rarity: "rare",
      price: 5,
      color: "#57b368",
      accent: "#d8f5c8",
      cells: [[0, 0]],
      luckBonus: 0.16,
      critAll: 0.08,
      desc: "【可吞噬 1 格】商店稀有率 +16%、全隊暴擊 +8%；拖進史萊姆肚內更令該史萊姆暴擊額外 +25%！"
    },
    item_shield: {
      id: "item_shield",
      name: "圓木重盾",
      category: "item",
      heroGear: true,
      gearSlot: "armor",
      isHard: true,
      swallowable: false,
      volume: 2,
      subType: "armor",
      element: "armor",
      rarity: "common",
      price: 4,
      color: "#8e6b4e",
      accent: "#d6c0a5",
      cells: [[0, 0], [1, 0]],
      heroHpBonus: 18,
      heroShieldStart: 28,
      reflectProjectiles: true,
      desc: "【主角防具盾牌·2格】主角生命 +18、開戰護盾 +28 並反彈 25% 敵方彈幕；擺在史萊姆旁可強力夾壓！"
    },
    item_tower_shield: {
      id: "item_tower_shield",
      name: "尖刺塔盾",
      category: "item",
      heroGear: true,
      gearSlot: "armor",
      isHard: true,
      swallowable: false,
      volume: 4,
      subType: "armor",
      element: "rock",
      rarity: "epic",
      price: 7,
      color: "#5d6878",
      accent: "#ffd685",
      cells: [[0, 0], [1, 0], [0, 1], [1, 1]],
      heroHpBonus: 55,
      heroShieldStart: 32,
      heroDmgReduction: 0.25,
      heroThorns: 0.45,
      heroTauntBonus: 40,
      desc: "【主角主坦神裝·2×2格】主角生命 +55、開戰護盾 +32、減傷 25%、反彈 45% 近戰尖刺傷害並強烈吸引前排仇恨！"
    },
    item_gummy_mail: {
      id: "item_gummy_mail",
      name: "軟糖鎖子甲",
      category: "item",
      heroGear: true,
      gearSlot: "armor",
      isHard: true,
      swallowable: false,
      volume: 2,
      subType: "armor",
      element: "armor",
      rarity: "rare",
      price: 5,
      color: "#6b99c4",
      accent: "#e3f2ff",
      cells: [[0, 0], [0, 1]],
      heroHpBonus: 35,
      heroRegenShield: 10,
      desc: "【主角防具護甲·2格】主角最大生命 +35，戰鬥中每 4 秒自動為主角回復 +10 護盾，前排續航必備！"
    },
    item_wind_boots: {
      id: "item_wind_boots",
      name: "疾風布靴",
      category: "item",
      heroGear: true,
      gearSlot: "armor",
      isHard: true,
      swallowable: false,
      volume: 1,
      subType: "armor",
      element: "wind",
      rarity: "rare",
      price: 5,
      color: "#52b38c",
      accent: "#e6fff4",
      cells: [[0, 0]],
      heroDodge: 0.15,
      heroAspdBonus: 0.10,
      teamHasteBonus: 0.10,
      desc: "【主角防具靴子·1格】主角閃避率 +15%、攻速 +10%，並令全隊史萊姆充能加速 +10%！"
    },

    // === v12.5 傳說合成神兵與神甲（11 款專屬合成產物，直接由棋盤裝備兩兩合成鍛造） ===
    gear_flame_bow: {
      id: "gear_flame_bow",
      name: "烈焰長弓",
      category: "item",
      heroGear: true,
      craftOnly: true,
      unbuyable: true,
      gearSlot: "weapon",
      weaponStyle: "ranged",
      isHard: true,
      swallowable: false,
      volume: 2,
      subType: "weapon",
      element: "fire",
      rarity: "epic",
      price: 10,
      color: "#d9532b",
      accent: "#ffe184",
      cells: [[0, 0], [0, 1]],
      heroAtkBonus: 15,
      heroRange: 255,
      heroProjSpeed: 490,
      heroAoe: 48,
      heroIgnite: true,
      heroAntiAir: 0.25,
      desc: "【傳說合成神兵·2格】橡木獵弓＋魔鬼辣椒鍛造！射出灼燒火矢（對空 +25%），命中引爆 48 範圍火焰爆破並點燃敵人，攻 +15！"
    },
    gear_phantom_crossbow: {
      id: "gear_phantom_crossbow",
      name: "幻影星弩",
      category: "item",
      heroGear: true,
      craftOnly: true,
      unbuyable: true,
      gearSlot: "weapon",
      weaponStyle: "ranged",
      isHard: true,
      swallowable: false,
      volume: 2,
      subType: "weapon",
      element: "arcane",
      rarity: "epic",
      price: 12,
      color: "#6b5cd6",
      accent: "#fff09c",
      cells: [[0, 0], [1, 0]],
      heroAtkBonus: 13,
      heroRange: 265,
      heroProjSpeed: 540,
      heroMultiShot: 3,
      heroHoming: true,
      heroAspdBonus: 0.22,
      heroAntiAir: 0.35,
      teamCritBonus: 0.12,
      desc: "【傳說合成神兵·2格】連發手弩＋幸運四葉草鍛造！齊射 3 支追蹤暴擊星矢（對空 +35%），攻速 +22%、全隊暴擊 +12%，攻 +13！"
    },
    gear_lunar_staff: {
      id: "gear_lunar_staff",
      name: "月輝星杖",
      category: "item",
      heroGear: true,
      craftOnly: true,
      unbuyable: true,
      gearSlot: "weapon",
      weaponStyle: "ranged",
      isHard: true,
      swallowable: false,
      volume: 2,
      subType: "weapon",
      element: "arcane",
      rarity: "epic",
      price: 11,
      color: "#6a74d8",
      accent: "#e8f8ff",
      cells: [[0, 0], [0, 1]],
      heroAtkBonus: 14,
      heroRange: 245,
      heroProjSpeed: 420,
      heroMultiShot: 2,
      heroHoming: true,
      teamHasteBonus: 0.20,
      emptySpaceDmgBonus: 0.04,
      desc: "【傳說合成神兵·2格】星光法杖＋留白風鈴鍛造！雙發追蹤月輝彈＋全隊充能 +20%，並依棋盤空白格數額外增傷，攻 +14！"
    },
    gear_inferno_blade: {
      id: "gear_inferno_blade",
      name: "炎魔大劍",
      category: "item",
      heroGear: true,
      craftOnly: true,
      unbuyable: true,
      gearSlot: "weapon",
      weaponStyle: "melee",
      isHard: true,
      swallowable: false,
      volume: 2,
      subType: "weapon",
      element: "fire",
      rarity: "epic",
      price: 10,
      color: "#c93824",
      accent: "#ffd573",
      cells: [[0, 0], [0, 1]],
      heroAtkBonus: 20,
      heroAoe: 62,
      heroIgnite: true,
      heroKbMult: 1.35,
      desc: "【傳說合成神兵·2格】勇者木劍＋魔鬼辣椒鍛造！攻 +20，每次斬擊釋放灼熱火浪順劈（範圍 62）並點燃前排敵人！"
    },
    gear_crusader_set: {
      id: "gear_crusader_set",
      name: "十字軍劍盾組",
      category: "item",
      heroGear: true,
      craftOnly: true,
      unbuyable: true,
      gearSlot: "weapon",
      weaponStyle: "melee",
      isHard: true,
      swallowable: false,
      volume: 2,
      subType: "weapon",
      element: "armor",
      rarity: "epic",
      price: 10,
      color: "#b88a3d",
      accent: "#fff5cf",
      cells: [[0, 0], [1, 0]],
      heroAtkBonus: 14,
      heroHpBonus: 30,
      heroShieldStart: 36,
      heroReflectProj: 0.30,
      heroDmgReduction: 0.12,
      desc: "【傳說合成神兵·2格】勇者木劍＋圓木重盾鍛造！攻守合一：攻 +14、生命 +30、開戰護盾 +36、減傷 12% 並反彈 30% 敵方彈幕！"
    },
    gear_chainsaw_axe: {
      id: "gear_chainsaw_axe",
      name: "鏈鋸旋風斧",
      category: "item",
      heroGear: true,
      craftOnly: true,
      unbuyable: true,
      gearSlot: "weapon",
      weaponStyle: "melee",
      isHard: true,
      swallowable: false,
      volume: 3,
      subType: "weapon",
      element: "rock",
      rarity: "epic",
      price: 12,
      color: "#a63a26",
      accent: "#ffe099",
      cells: [[0, 0], [0, 1], [1, 1]],
      heroAtkBonus: 24,
      heroAspdBonus: 0.15,
      heroAoe: 84,
      heroKbMult: 2.0,
      heroBleed: true,
      desc: "【傳說合成神兵·3格】巨木戰斧＋黃銅齒輪鍛造！攻 +24、攻速 +15%、84 廣域旋風斬附加流血與超強擊退！"
    },
    gear_gale_lance: {
      id: "gear_gale_lance",
      name: "破風龍槍",
      category: "item",
      heroGear: true,
      craftOnly: true,
      unbuyable: true,
      gearSlot: "weapon",
      weaponStyle: "mid",
      isHard: true,
      swallowable: false,
      volume: 3,
      subType: "weapon",
      element: "wind",
      rarity: "epic",
      price: 12,
      color: "#3d9689",
      accent: "#e3fff8",
      cells: [[0, 0], [1, 0], [2, 0]],
      heroAtkBonus: 20,
      heroRange: 175,
      heroPierce: 5,
      heroAspdBonus: 0.22,
      heroDodge: 0.15,
      teamHasteBonus: 0.10,
      desc: "【傳說合成神兵·3格】騎士長槍＋疾風布靴鍛造！175 超長穿透突刺 5 敵、攻速 +22%、閃避 +15%、全隊充能 +10%，攻 +20！"
    },
    gear_mag_hammer: {
      id: "gear_mag_hammer",
      name: "雷磁共鳴戰錘",
      category: "item",
      heroGear: true,
      craftOnly: true,
      unbuyable: true,
      gearSlot: "weapon",
      weaponStyle: "melee",
      isHard: true,
      swallowable: false,
      volume: 2,
      subType: "weapon",
      element: "volt",
      rarity: "epic",
      price: 13,
      color: "#c98524",
      accent: "#e3eeff",
      cells: [[0, 0], [1, 0]],
      heroAtkBonus: 18,
      heroAoe: 64,
      heroStun: 1.0,
      heroWakeDeflate: 0.60,
      heroMagnet: true,
      desc: "【傳說合成神兵·2格】音叉共振錘＋磁石手套鍛造！磁吸全場資源、聚怪暈眩 1.0 秒，且每次揮錘為漏氣史萊姆縮短 0.6 秒休息，攻 +18！"
    },
    gear_twin_chakram: {
      id: "gear_twin_chakram",
      name: "雙刃風暴輪",
      category: "item",
      heroGear: true,
      craftOnly: true,
      unbuyable: true,
      gearSlot: "weapon",
      weaponStyle: "ranged",
      isHard: true,
      swallowable: false,
      volume: 1,
      subType: "weapon",
      element: "wind",
      rarity: "epic",
      price: 12,
      color: "#43998c",
      accent: "#fff0b3",
      cells: [[0, 0]],
      heroAtkBonus: 16,
      heroRange: 255,
      heroProjSpeed: 470,
      heroBoomerang: true,
      heroMultiShot: 2,
      desc: "【傳說合成神兵·1格】迴旋飛輪＋勇者木劍鍛造！僅佔 1 格卻同時拋出 2 把穿透折返風暴飛輪橫掃全場，攻 +16！"
    },
    gear_holy_fortress: {
      id: "gear_holy_fortress",
      name: "聖光堡壘重甲",
      category: "item",
      heroGear: true,
      craftOnly: true,
      unbuyable: true,
      gearSlot: "armor",
      isHard: true,
      swallowable: false,
      volume: 2,
      subType: "armor",
      element: "armor",
      rarity: "epic",
      price: 11,
      color: "#4d7db3",
      accent: "#fff7cc",
      cells: [[0, 0], [0, 1]],
      heroHpBonus: 75,
      heroShieldStart: 38,
      heroDmgReduction: 0.30,
      heroRegenShield: 14,
      heroReflectProj: 0.25,
      desc: "【傳說合成神甲·2格】圓木重盾＋軟糖鎖子甲鍛造！主角生命 +75、開戰護盾 +38、減傷 30%、每 3.5 秒自動回盾 +14 並反彈彈幕！"
    },
    gear_magma_aegis: {
      id: "gear_magma_aegis",
      name: "熔岩荊棘神盾",
      category: "item",
      heroGear: true,
      craftOnly: true,
      unbuyable: true,
      gearSlot: "armor",
      isHard: true,
      swallowable: false,
      volume: 4,
      subType: "armor",
      element: "fire",
      rarity: "epic",
      price: 13,
      color: "#8f2c22",
      accent: "#ffcf66",
      cells: [[0, 0], [1, 0], [0, 1], [1, 1]],
      heroHpBonus: 88,
      heroShieldStart: 45,
      heroDmgReduction: 0.35,
      heroThorns: 0.75,
      heroIgnite: true,
      heroTauntBonus: 55,
      desc: "【傳說合成神甲·4格】尖刺塔盾＋魔鬼辣椒鍛造！終極主坦神裝：生命 +88、開戰護盾 +45、減傷 35%、反彈 75% 灼燒尖刺並強烈吸仇恨！"
    },

    // === 外科手術稀有耗材 ===
    tool_knife: {
      id: "tool_knife",
      name: "果凍切刀",
      category: "tool",
      toolType: "cut",
      rarity: "rare",
      price: 4,
      color: "#e3eef7",
      accent: "#59738c",
      cells: [[0, 0]],
      desc: "【手術耗材】拖到任意 2 格或 4 格史萊姆身上，一刀將其切開成兩隻較小史萊姆（改玩高密度緊湊陣型）！"
    },
    tool_fuse: {
      id: "tool_fuse",
      name: "融合膠囊",
      category: "tool",
      toolType: "fuse",
      rarity: "rare",
      price: 5,
      color: "#f285c8",
      accent: "#fff0fa",
      cells: [[0, 0]],
      desc: "【手術耗材】拖到有相鄰史萊姆的目標身上，將兩隻搓合成「雙色漸層混種史萊姆」或觸發專屬配方進化！"
    },
    tool_mold: {
      id: "tool_mold",
      name: "曲奇壓模",
      category: "tool",
      toolType: "mold",
      rarity: "rare",
      price: 5,
      color: "#e6b873",
      accent: "#fff5de",
      cells: [[0, 0]],
      desc: "【形狀重鑄工具】拖到棋盤任一多格史萊姆身上，將其重新壓製為另一種合法形狀（例如把 2×2 壓成 1×4 光柱或 L 型）！"
    },

    // === v4.3 擴充新史萊姆（v10.0 顏色職能與越少格越稀有） ===
    slime_honey_2: {
      id: "slime_honey_2",
      name: "蜂蜜史萊姆 (2格)",
      category: "active",
      isSlime: true,
      colorFamily: "yellow",
      attackStyle: "melee",
      meleeRange: 62,
      volume: 2,
      baseHp: 120,
      element: "leaf",
      baseRigidity: "pudding",
      rarity: "rare",
      price: 6,
      color: "#f5b841",
      accent: "#fff0b3",
      cells: [[0, 0], [1, 0]],
      cooldown: 2.95,
      damage: 14,
      aoe: 56,
      projectiles: 1,
      bounces: 0,
      desc: "【🟡 雷光黃・稀有 2格・黏滯近戰】衝上前線壓出琥珀焦糖領域大幅減緩敵人並回復隊伍生命！"
    },
    slime_magma_3: {
      id: "slime_magma_3",
      name: "熔岩重錘史萊姆 (3格)",
      category: "active",
      isSlime: true,
      colorFamily: "red",
      attackStyle: "melee",
      meleeRange: 66,
      volume: 3,
      baseHp: 144,
      element: "fire",
      baseRigidity: "rigid",
      rarity: "uncommon",
      price: 6,
      color: "#d94826",
      accent: "#ffb84d",
      cells: [[0, 0], [1, 0], [2, 0]],
      cooldown: 3.25,
      damage: 26,
      aoe: 62,
      projectiles: 1,
      bounces: 0,
      desc: "【🔴 赤焰紅・優良 3格・破盾重坦】厚實 3 格前排！貼臉重錘轟飛敵群並對敵人護盾造成重擊！"
    },
    slime_crystal_2: {
      id: "slime_crystal_2",
      name: "晶鏡稜鏡史萊姆 (2格)",
      category: "active",
      isSlime: true,
      colorFamily: "purple",
      attackStyle: "ranged",
      canHitAir: true,
      volume: 2,
      baseHp: 82,
      element: "arcane",
      baseRigidity: "jelly",
      rarity: "rare",
      price: 7,
      color: "#b47fe8",
      accent: "#f3e0ff",
      cells: [[0, 0], [0, 1]],
      cooldown: 2.8,
      damage: 16,
      aoe: 0,
      projectiles: 1,
      bounces: 3,
      desc: "【🟣 星幽紫・稀有 2格・遠程對空】高價值 2 格射手！射出反彈 3 次的晶鏡光球，對空中怪傷害 +25%！"
    }
  },

  // 12 波次設計（v10.0 左右雙向出怪 ＋ 空中怪體系：W2夜羽小蝠、W3毒刺飛蜂、W5疾風獅鷲！）
  // === [SECTION: WAVES_ENEMIES_BIOMES — Owner: data / core] ===
  WAVES: [
    { wave: 1, title: "第 1 波 · 草原初遇", type: "normal", reward: 4, enemies: [{ kind: "goblin", count: 8, interval: 1.3 }, { kind: "shroom_brute", count: 2, interval: 4.0 }] },
    { wave: 2, title: "第 2 波 · 丘陵雙翼巡邏", type: "normal", reward: 5, milestone: true, enemies: [{ kind: "goblin", count: 6, interval: 1.15 }, { kind: "bat", count: 5, interval: 1.35 }, { kind: "shroom_brute", count: 2, interval: 3.0 }, { kind: "elite_slime_guard", count: 1, interval: 5.0 }] },
    { wave: 3, title: "審判波次 · 蜂群空襲", type: "trial", reward: 6, trialEvent: true, enemies: [{ kind: "bat", count: 8, interval: 0.6 }, { kind: "hornet_sprite", count: 4, interval: 1.75 }, { kind: "goblin", count: 5, interval: 1.0 }, { kind: "knight", count: 3, interval: 2.2 }, { kind: "elite_slime_guard", count: 1, interval: 5.5 }] },
    { wave: 4, title: "BOSS 戰 · 史萊姆大王駕臨", type: "boss", reward: 8, milestone: true, enemies: [{ kind: "boss_king_slime", count: 1, interval: 1.0 }, { kind: "shroom_brute", count: 2, interval: 3.5 }, { kind: "hornet_sprite", count: 2, interval: 3.6 }, { kind: "goblin", count: 5, interval: 1.4 }, { kind: "mage", count: 2, interval: 2.8 }] },
    { wave: 5, title: "第 5 波 · 疾風幽暗法陣", type: "normal", reward: 7, enemies: [{ kind: "wind_griffin", count: 1, interval: 4.2 }, { kind: "golem", count: 1, interval: 4.8 }, { kind: "hornet_sprite", count: 4, interval: 1.9 }, { kind: "mage", count: 5, interval: 1.35 }, { kind: "knight", count: 5, interval: 1.35 }] },
    { wave: 6, title: "審判波次 · 天地巨像夾擊", type: "trial", reward: 8, milestone: true, trialEvent: true, enemies: [{ kind: "wind_griffin", count: 2, interval: 3.6 }, { kind: "golem", count: 2, interval: 3.6 }, { kind: "elite_slime_guard", count: 1, interval: 3.4 }, { kind: "mage", count: 6, interval: 1.1 }, { kind: "bat", count: 8, interval: 0.65 }] },
    { wave: 7, title: "第 7 波 · 龍衛空陸前哨", type: "normal", reward: 8, enemies: [{ kind: "wind_griffin", count: 2, interval: 3.5 }, { kind: "hornet_sprite", count: 5, interval: 1.5 }, { kind: "knight", count: 6, interval: 1.1 }, { kind: "mage", count: 6, interval: 1.1 }, { kind: "golem", count: 2, interval: 3.4 }] },
    { wave: 8, title: "BOSS 戰 · 熔岩魔龍「赤鱗」", type: "boss", reward: 15, trialEvent: true, enemies: [{ kind: "boss_dragon", count: 1, interval: 1.0 }, { kind: "wind_griffin", count: 1, interval: 5.5 }, { kind: "knight", count: 5, interval: 1.7 }, { kind: "mage", count: 4, interval: 1.7 }, { kind: "bat", count: 7, interval: 1.5 }] },
    { wave: 9, title: "深淵第 9 波 · 寒霜空襲", type: "normal", reward: 10, milestone: true, enemies: [{ kind: "wind_griffin", count: 2, interval: 3.2 }, { kind: "hornet_sprite", count: 5, interval: 1.45 }, { kind: "knight", count: 6, interval: 1.1 }, { kind: "mage", count: 6, interval: 1.15 }, { kind: "golem", count: 3, interval: 3.0 }] },
    { wave: 10, title: "深淵 BOSS · 極寒冰龍「霜牙」", type: "boss", reward: 18, trialEvent: true, enemies: [{ kind: "boss_frost_dragon", count: 1, interval: 1.0 }, { kind: "wind_griffin", count: 1, interval: 5.0 }, { kind: "mage", count: 6, interval: 1.5 }, { kind: "knight", count: 5, interval: 1.65 }] },
    { wave: 11, title: "深淵第 11 波 · 巨像獅鷲軍團", type: "trial", reward: 13, milestone: true, enemies: [{ kind: "golem", count: 3, interval: 2.6 }, { kind: "wind_griffin", count: 3, interval: 2.8 }, { kind: "elite_slime_guard", count: 2, interval: 2.8 }, { kind: "bat", count: 12, interval: 0.55 }, { kind: "mage", count: 6, interval: 1.2 }] },
    { wave: 12, title: "終極 BOSS · 冰火雙龍審判", type: "boss", reward: 28, trialEvent: true, enemies: [{ kind: "boss_dragon", count: 1, interval: 0.8 }, { kind: "boss_frost_dragon", count: 1, interval: 4.5 }, { kind: "wind_griffin", count: 1, interval: 6.0 }, { kind: "knight", count: 6, interval: 1.7 }] }
  ],

  // 審判波前「風險與回報」二選一詞綴事件
  TRIAL_EVENTS: [
    {
      id: "ev_pressure_surge",
      title: "審判祭壇 · 高壓狂潮契約",
      desc: "審判魔物即將湧現！選擇承擔更高風險以換取巨額回報，或選擇穩健祝福。",
      risk: {
        label: "🔥 高壓狂潮（高風險高回報）",
        effectText: "本波敵人移速 +25%、血量 +20%；換取全體史萊姆傷害 +35% 且通關額外 +10 金幣！",
        enemySpeedMult: 1.25, enemyHpMult: 1.2, slimeDmgBonus: 0.35, bonusGold: 10
      },
      safe: {
        label: "🛡️ 穩健結界（安全祝福）",
        effectText: "本波開戰英雄獲得 +45 護盾，全體史萊姆生命 +25%，通關額外 +3 金幣。",
        heroShieldBonus: 45, slimeHpBonus: 0.25, bonusGold: 3
      }
    },
    {
      id: "ev_greed_pact",
      title: "審判祭壇 · 黃金貪婪契約",
      desc: "地底結晶正在共鳴。你可以激怒魔物換取雙倍戰利品，或召喚果凍回復結界。",
      risk: {
        label: "💰 貪婪血契（高風險高回報）",
        effectText: "本波敵人攻擊 +30%；換取通關額外 +12 金幣與 +4 史萊姆結晶！",
        enemyDmgMult: 1.3, bonusGold: 12, bonusCrystals: 4
      },
      safe: {
        label: "🍓 治癒之泉（安全祝福）",
        effectText: "立即回復英雄 35% 生命，本波敵人移速 -15%，通關額外 +4 金幣。",
        healHeroPct: 0.35, enemySpeedMult: 0.85, bonusGold: 4
      }
    },
    {
      id: "ev_overclock",
      title: "審判祭壇 · 雙倍菁英試煉",
      desc: "魔龍的氣息籠罩草地。敢不敢以強化魔物為代價，提前啟動全場共振加速？",
      risk: {
        label: "⚡ 共振超頻（高風險高回報）",
        effectText: "本波敵人血量 +35%；換取本波全隊充能速度 +30% 且通關必定 +10 金幣與 +6 結晶！",
        enemyHpMult: 1.35, hasteBonus: 0.3, bonusGold: 10, bonusCrystals: 6
      },
      safe: {
        label: "🫧 果凍加護（安全祝福）",
        effectText: "全體史萊姆同伴生命 +40%，英雄開戰獲得 +30 護盾。",
        slimeHpBonus: 0.4, heroShieldBonus: 30, bonusGold: 3
      }
    }
  ],

  ENEMIES: {
    // 小型魔物 (13-15px)
    goblin: { name: "草叢哥布林", hp: 115, speed: 60, dmg: 11, radius: 15, sizeTier: "small", mass: 1.25, restitution: 0.62, drag: 4.6, color: "#589e52", accent: "#c9e67c", ranged: false },
    bat: { name: "夜羽小蝠", hp: 85, speed: 92, dmg: 10, radius: 13, sizeTier: "small", mass: 0.95, restitution: 0.72, drag: 4.2, color: "#4d4559", accent: "#f2d679", ranged: false, isFlying: true, flyHeight: 28, airCooldown: 3.4, landDuration: 1.8 },
    // 中型魔物 (18-26px)
    hornet_sprite: { name: "毒刺飛蜂", hp: 165, speed: 68, dmg: 14, radius: 18, sizeTier: "medium", mass: 1.6, restitution: 0.64, drag: 4.5, color: "#e8b339", accent: "#3d2f24", ranged: true, range: 195, isFlying: true, isHornet: true, flyHeight: 36, airCooldown: 3.6, landDuration: 1.85 },
    mage: { name: "紫帽術士", hp: 195, speed: 46, dmg: 16, radius: 21, sizeTier: "medium", mass: 2.1, restitution: 0.54, drag: 4.9, color: "#8c61bd", accent: "#f7d469", ranged: true, range: 215 },
    knight: { name: "圓盔騎士", hp: 340, speed: 44, dmg: 18, radius: 25, sizeTier: "medium", mass: 4.6, restitution: 0.36, drag: 5.8, color: "#6889b0", accent: "#e4edf5", ranged: false },
    shroom_brute: { name: "胖墩紅菇怪", hp: 280, speed: 44, dmg: 16, radius: 26, sizeTier: "medium", mass: 4.8, restitution: 0.48, drag: 5.5, color: "#de564b", accent: "#fff3d6", ranged: false },
    // 大型精英怪 (33-38px)
    wind_griffin: { name: "疾風獅鷲", hp: 520, speed: 54, dmg: 22, radius: 33, sizeTier: "large", mass: 6.5, restitution: 0.42, drag: 5.4, color: "#6ea8d6", accent: "#fff3c4", ranged: true, range: 225, isFlying: true, isGriffin: true, elite: true, flyHeight: 44, airCooldown: 4.0, landDuration: 2.0 },
    elite_slime_guard: { name: "重甲史萊姆衛士", hp: 560, speed: 39, dmg: 22, radius: 34, sizeTier: "large", mass: 8.4, restitution: 0.32, drag: 6.2, color: "#4d89c4", accent: "#ffe17d", ranged: false, elite: true },
    golem: { name: "遺跡巨像", hp: 920, speed: 32, dmg: 28, radius: 38, sizeTier: "large", mass: 11.5, restitution: 0.20, drag: 6.8, color: "#b6a997", accent: "#71c4d9", ranged: false, elite: true },
    // 超巨型頭目與 Boss (54-62px)
    boss_king_slime: { name: "史萊姆大王", hp: 3800, speed: 30, dmg: 22, radius: 54, sizeTier: "boss", mass: 18.0, restitution: 0.24, drag: 6.6, color: "#4ca6f0", accent: "#ffd447", ranged: true, range: 220, isBoss: true, isKingSlime: true, elite: true },
    boss_dragon: { name: "熔岩魔龍「赤鱗」", hp: 8600, speed: 30, dmg: 30, radius: 60, sizeTier: "boss", mass: 22.0, restitution: 0.16, drag: 7.0, color: "#d95b3c", accent: "#f6c951", ranged: true, range: 240, isBoss: true, elite: true },
    boss_frost_dragon: { name: "極寒冰龍「霜牙」", hp: 11200, speed: 32, dmg: 32, radius: 62, sizeTier: "boss", mass: 24.0, restitution: 0.16, drag: 7.0, color: "#3d8ec9", accent: "#cceeff", ranged: true, range: 255, isBoss: true, elite: true, isFrostBoss: true },
    mimic: { name: "黃金寶箱怪", hp: 360, speed: 62, dmg: 0, radius: 22, sizeTier: "medium", mass: 2.6, restitution: 0.7, drag: 4.5, color: "#e6a82e", accent: "#fff3b0", ranged: false, isMimic: true }
  },

  // 5 大繪本地圖生態（依波次推進自動切換視覺與環境特性）
  BIOMES: [
    { id: "meadow", name: "翠綠微風草原", icon: "🌿", minWave: 1, maxWave: 2, bgTop: "#d7e8b8", bgBot: "#b7d392", bushA: "#8db86c", bushB: "#76a256", border: "#91b06c" },
    { id: "honeywood", name: "琥珀蜂蜜林地", icon: "🍯", minWave: 3, maxWave: 4, bgTop: "#efdcb2", bgBot: "#d9b97e", bushA: "#c49452", bushB: "#a8793e", border: "#b8894c" },
    { id: "frostglass", name: "寒霜水晶峽谷", icon: "❄️", minWave: 5, maxWave: 6, bgTop: "#d2ecf7", bgBot: "#a8d4e8", bushA: "#7eb8d4", bushB: "#649ec0", border: "#76b0cc" },
    { id: "caldera", name: "熔岩黑曜祭壇", icon: "🌋", minWave: 7, maxWave: 8, bgTop: "#d4b3a3", bgBot: "#a87e6e", bushA: "#825547", bushB: "#693f33", border: "#c75838" },
    { id: "rift", name: "冰火深淵裂隙", icon: "🌌", minWave: 9, maxWave: 12, bgTop: "#c4b6db", bgBot: "#8e7eb0", bushA: "#6b5a91", bushB: "#544578", border: "#9b7be0" }
  ],

  // 波間隨機奇遇（W2 / W5 / W7 備戰前觸發）
  ENCOUNTERS: [
    { id: "enc_smith", icon: "⚒️", title: "神秘果凍鐵匠", desc: "將場上一隻隨機史萊姆鍛造為「✨ 閃光變異」（傷害 +25%、生命 +20%）！" },
    { id: "enc_gem_dealer", icon: "💎", title: "流浪寶石商人", desc: "直接贈送 1 顆隨機「質變型輔助寶石」跌入重力背包！" },
    { id: "enc_mold_pot", icon: "🍪", title: "繪本點心師", desc: "贈送 1 個「🍪 曲奇壓模」與 +2 金幣，可重鑄任一多格史萊姆形狀！" }
  ],

  // 局外永久星象天賦樹（v10.0 史萊姆上場席位上限 2→6 ＋ 棋盤開格上限 12→42 ＋ 低機率免費掉落背包）
  // === [SECTION: META_AND_RECIPES — Owner: data / core] ===
  META_UPGRADES: [
    { id: "root_pact", name: "史萊姆契約", icon: "🫧", branch: "root", x: 50, y: 86, requires: [], desc: "起源天賦：英雄基礎生命 +15、初始金幣 +2。點亮後解鎖三大分支與編隊擴充。", maxLevel: 1, baseCost: 20, stepCost: 0 },
    { id: "slime_cap", name: "史萊姆編隊席位", icon: "👑", branch: "vital", x: 35, y: 68, requires: ["root_pact"], desc: "提升場上主動史萊姆上場上限 +1 隻（新手基礎 2 隻，最高 6 隻上限）！", maxLevel: 4, baseCost: 35, stepCost: 30 },
    { id: "start_gold", name: "冒險者錢袋", icon: "💰", branch: "econ", x: 18, y: 58, requires: ["root_pact"], desc: "每局初始金幣 +3。", maxLevel: 4, baseCost: 30, stepCost: 35 },
    { id: "free_reroll", name: "行商熟客", icon: "🎲", branch: "econ", x: 14, y: 34, requires: ["start_gold"], desc: "重抽費用折扣 -1 金幣（最低 2 金），且每波通關額外 +1 金幣。", maxLevel: 3, baseCost: 45, stepCost: 50 },
    { id: "extra_slots", name: "雙層行囊上限", icon: "🎒", branch: "econ", x: 24, y: 12, requires: ["free_reroll"], desc: "棋盤開格上限 +6 格（基礎 12 格，滿級 42 格）、開局多解鎖 1 格且每局可免費掉落擴張背包 +1 個！", maxLevel: 5, baseCost: 40, stepCost: 45 },
    { id: "hero_hp", name: "勇者體魄", icon: "❤️", branch: "vital", x: 52, y: 56, requires: ["root_pact"], desc: "英雄初始最大生命 +22、史萊姆同伴最大生命 +12%。", maxLevel: 5, baseCost: 30, stepCost: 35 },
    { id: "start_shield", name: "秘銀護符", icon: "🛡️", branch: "vital", x: 52, y: 34, requires: ["hero_hp"], desc: "每波開戰額外獲得 12 點護盾。", maxLevel: 4, baseCost: 42, stepCost: 45 },
    { id: "hero_agility", name: "疾風步伐", icon: "🥾", branch: "vital", x: 52, y: 12, requires: ["start_shield"], desc: "全隊移動速度 +10%。", maxLevel: 3, baseCost: 55, stepCost: 60 },
    { id: "synergy_power", name: "高壓光環學", icon: "✦", branch: "arcane", x: 82, y: 58, requires: ["root_pact"], desc: "史萊姆壓力爆發與相鄰光環威力 +12%。", maxLevel: 5, baseCost: 36, stepCost: 42 },
    { id: "shop_luck", name: "幸運星象", icon: "🍀", branch: "arcane", x: 86, y: 34, requires: ["synergy_power"], desc: "低格稀有／史詩史萊姆、質變寶石與免費背包掉落機率 +8%。", maxLevel: 4, baseCost: 45, stepCost: 50 },
    { id: "synth_mastery", name: "煉金融合學", icon: "✨", branch: "arcane", x: 76, y: 12, requires: ["shop_luck"], desc: "混種融合史萊姆與高壓爆漿傷害 +18%。", maxLevel: 3, baseCost: 65, stepCost: 70 }
  ],

  // v8.5 階級合成設定（防指數膨脹校準）
  TIER_CONFIG: {
    1: { tier: 1, label: "1 階", badge: "", dmgMult: 1.0, hpMult: 1.0, stomachBonus: 0, deflateDur: 2.0, extraProj: 0, gemPowerMult: 1.0, gemPenaltyMult: 1.0 },
    2: { tier: 2, label: "2 階", badge: "★", dmgMult: 1.45, hpMult: 1.45, stomachBonus: 1, deflateDur: 1.6, extraProj: 0, gemPowerMult: 1.3, gemPenaltyMult: 0.7 },
    3: { tier: 3, label: "3 階王族", badge: "👑", dmgMult: 2.05, hpMult: 2.0, stomachBonus: 2, deflateDur: 1.1, extraProj: 1, gemPowerMult: 1.65, gemPenaltyMult: 0.35 }
  },

  // 14 組命名合成與吞噬進化配方（9 組 2 階進化 + 5 組 3 階王族合成）
  RECIPES: [
    {
      id: "recipe_flame_blade",
      name: "烈焰魔劍史萊姆",
      icon: "🔥🗡️",
      resultTier: 2,
      method: "swallow",
      methodLabel: "🫧 透明吞噬",
      ingredients: ["slime_fire_4", "item_sword"],
      color: "#f05a28",
      secondColor: "#ffd166",
      bonusDesc: "傷害 +30%；施法時額外斬出雙道烈焰劍氣並於命中處引發爆破。",
      hint: "將「勇者木劍」直接拖進「赤焰史萊姆 (4格)」肚內吞噬。"
    },
    {
      id: "recipe_feast_jelly",
      name: "盛宴史萊姆",
      icon: "🌿🍙",
      resultTier: 2,
      method: "swallow",
      methodLabel: "🫧 透明吞噬",
      ingredients: ["slime_leaf_2", "item_onigiri"],
      color: "#5ec458",
      secondColor: "#fff0c2",
      bonusDesc: "每次施法額外治療英雄與史萊姆同伴 +10 生命，並綻放治療震波擊傷周圍魔物。",
      hint: "將「草莓飯糰」直接拖進「療癒果凍史萊姆 (2格)」肚內吞噬。"
    },
    {
      id: "recipe_prism_frost",
      name: "萬花筒寒晶史萊姆",
      icon: "❄️💎",
      resultTier: 2,
      method: "swallow",
      methodLabel: "🫧 透明吞噬",
      ingredients: ["slime_frost_4", "gem_split"],
      color: "#52b4e3",
      secondColor: "#ff7eb3",
      bonusDesc: "傷害 +25%；寒晶分裂為五向冰晶稜鏡彈幕，全場高速凍結！",
      hint: "將「分裂稜鏡寶石」直接拖進「寒晶史萊姆 (4格)」肚內吞噬。"
    },
    {
      id: "recipe_steam_burst",
      name: "蒸氣爆裂史萊姆",
      icon: "🔥❄️",
      resultTier: 2,
      method: "fuse",
      methodLabel: "✨ 直接拖曳／合成條",
      ingredients: ["slime_fire_4", "slime_frost_4"],
      color: "#ee6b47",
      secondColor: "#52b4e3",
      bonusDesc: "冰火交融！傷害 +40%，施法同時釋放高溫蒸氣爆破與 50% 極寒減速。",
      hint: "將「赤焰史萊姆」與「寒晶史萊姆」互相拖曳重疊，或相鄰後點擊棋盤合成條搓合。"
    },
    {
      id: "recipe_thunder_pinball",
      name: "雷霆彈珠機",
      icon: "🟠⚡",
      resultTier: 2,
      method: "fuse",
      methodLabel: "✨ 直接拖曳／合成條",
      ingredients: ["slime_pinball_2", "slime_volt_1"],
      color: "#f59d38",
      secondColor: "#f2e041",
      bonusDesc: "傷害 +25%；射出高速彈射果凍球時，同步釋放 2 段連鎖閃電！",
      hint: "將「彈珠衝鋒史萊姆」與「電火花史萊姆」互相拖曳重疊或相鄰合成。"
    },
    {
      id: "recipe_swamp_singularity",
      name: "黑洞沼澤領主",
      icon: "🧪🌀",
      resultTier: 2,
      method: "fuse",
      methodLabel: "✨ 直接拖曳／合成條",
      ingredients: ["slime_acid_4", "slime_vortex_4"],
      color: "#805ed6",
      secondColor: "#92c938",
      bonusDesc: "傷害 +25%、範圍擴大；施放聚怪黑洞時，同步於中心生成 4 秒易傷酸液毒池！",
      hint: "將「酸液沼澤史萊姆」與「重力漩渦史萊姆」互相拖曳重疊或相鄰合成。"
    },
    {
      id: "recipe_storm_cloud",
      name: "雷雲留白史萊姆",
      icon: "☁️⚡",
      resultTier: 2,
      method: "fuse",
      methodLabel: "✨ 直接拖曳／合成條",
      ingredients: ["slime_cloud_2", "slime_volt_1"],
      color: "#9fd4f5",
      secondColor: "#f2c641",
      bonusDesc: "繼承留白空格加成且傷害 +30%，每次施法同時召喚 3 段高壓落雷！",
      hint: "將「雲朵留白史萊姆」與「電火花史萊姆」互相拖曳重疊或相鄰合成。"
    },
    {
      id: "recipe_plasma_cannon",
      name: "電漿磁軌史萊姆",
      icon: "💥⚡",
      resultTier: 2,
      method: "fuse",
      methodLabel: "✨ 直接拖曳／合成條",
      ingredients: ["slime_magma_3", "slime_volt_1"],
      color: "#ff6a33",
      secondColor: "#ffe45e",
      bonusDesc: "傷害 +35%；每次施法發射高衝量穿透電漿彈並於命中點引爆強擊退電漿波！",
      hint: "將「熔岩重錘史萊姆」與「電火花史萊姆」互相拖曳重疊或相鄰合成。"
    },
    {
      id: "recipe_royal_honey",
      name: "蜂王蜜露史萊姆",
      icon: "🍯👑",
      resultTier: 2,
      method: "swallow",
      methodLabel: "🫧 透明吞噬",
      ingredients: ["slime_honey_2", "item_onigiri"],
      color: "#f5b841",
      secondColor: "#fff2a8",
      bonusDesc: "治療量翻倍；施法在戰場生成大型黃金蜜露黏滯領域，持續治療英雄並牢牢黏住魔物！",
      hint: "將「草莓飯糰」直接拖進「蜂蜜史萊姆 (2格)」肚內吞噬。"
    },
    // === v5.4 五大 3 階王族終極進化 ===
    {
      id: "recipe_typhoon_king",
      name: "颱風元素王",
      icon: "⛈️👑",
      resultTier: 3,
      method: "royal_fuse",
      methodLabel: "👑 3階王族合成",
      ingredients: ["recipe_steam_burst", "recipe_storm_cloud"],
      color: "#3f9be6",
      secondColor: "#ffd859",
      bonusDesc: "冰、火、雷三元合一！傷害 +50%；每次施法捲起超大蒸氣冰霜氣旋，並同步降下 4 段高壓連鎖天雷！",
      hint: "將 2 階「蒸氣爆裂史萊姆」與「雷雲留白史萊姆」互相拖曳合成。"
    },
    {
      id: "recipe_forge_titan",
      name: "鍛爐巨神史萊姆",
      icon: "🌋👑",
      resultTier: 3,
      method: "royal_fuse",
      methodLabel: "👑 3階王族合成",
      ingredients: ["recipe_flame_blade", "slime_magma_3"],
      color: "#d93b1c",
      secondColor: "#ffc845",
      bonusDesc: "傷害 +55%；斬出巨型烈焰劍波並於目標處引爆震地熔岩重擊，造成巨量點燃與撞牆擊飛！",
      hint: "將 2 階「烈焰魔劍史萊姆」與 2 階（★）以上的「熔岩重錘史萊姆」互相拖曳合成。"
    },
    {
      id: "recipe_abundance_queen",
      name: "黃金豐饒女皇",
      icon: "🍯👑",
      resultTier: 3,
      method: "royal_fuse",
      methodLabel: "👑 3階王族合成",
      ingredients: ["recipe_royal_honey", "recipe_feast_jelly"],
      color: "#f2b830",
      secondColor: "#6cd96c",
      bonusDesc: "全隊永續核心！施法綻放大型黃金蜜露聖域，同時大量治療英雄與全體史萊姆同伴並施加強力減速。",
      hint: "將 2 階「蜂王蜜露史萊姆」與「盛宴史萊姆」互相拖曳合成。"
    },
    {
      id: "recipe_void_prism",
      name: "虛空星鏡霸主",
      icon: "🌌👑",
      resultTier: 3,
      method: "royal_fuse",
      methodLabel: "👑 3階王族合成",
      ingredients: ["recipe_swamp_singularity", "slime_crystal_2"],
      color: "#6b47c9",
      secondColor: "#e6b8ff",
      bonusDesc: "傷害 +45%；張開酸液黑洞聚怪同時，向四面八方射出 6 道多段彈射虛空星鏡光球橫掃全場！",
      hint: "將 2 階「黑洞沼澤領主」與 2 階（★）以上的「晶鏡稜鏡史萊姆」互相拖曳合成。"
    },
    {
      id: "recipe_perpetual_pinball",
      name: "永動彈幕機神",
      icon: "⚡👑",
      resultTier: 3,
      method: "royal_fuse",
      methodLabel: "👑 3階王族合成",
      ingredients: ["recipe_thunder_pinball", "slime_orbit_2"],
      color: "#f5a623",
      secondColor: "#4de3c8",
      bonusDesc: "彈幕永動機！射出 3 顆超高速多段彈射雷霆彈珠，並同步召喚 3 枚繞行護體光刃與連鎖閃電！",
      hint: "將 2 階「雷霆彈珠機」與 2 階（★）以上的「迴旋果凍史萊姆」互相拖曳合成。"
    }
  ],

  // === [SECTION: MECHANICS_AND_STAGES — Owner: data / core] ===
  // 編年史：核心物理機制百科資料 (v4.0 去UI極簡繪本版)
  MECHANICS_GUIDE: [
    {
      id: "mech_tiered_synthesis",
      icon: "👑",
      title: "階級進化合成系統（1 階 → 2 階 → 3 階王族）",
      tag: "核心合成",
      summary: "將兩隻同款同階的史萊姆或同款輔助寶石直接互相拖曳重疊，即可零費用免費升階！亦可用兩隻 2 階進化體搓合出終極 3 階王族！",
      details: [
        "1 階 ＋ 1 階 ➔ ★ 2 階：傷害 ×1.65、生命 ×1.55、吞噬胃容量 +1 格、爆漿漏氣縮短至 1.6 秒。",
        "★ 2 階 ＋ ★ 2 階 ➔ 👑 3 階王族：傷害 ×2.55、生命 ×2.30、吞噬胃容量 +2 格、額外投射物 +1、漏氣僅 1.0 秒！",
        "輔助寶石升階（1 階 → 2 階 → 3 階）：同款寶石重疊升級，正面加成大幅增強且負面代價大幅減輕！",
        "3 階王族跨系進化：以指定 2 階進化體彼此重疊合成，解鎖「颱風元素王」、「鍛爐巨神」、「黃金豐饒女皇」、「虛空星鏡霸主」、「永動彈幕機神」五大王族！"
      ]
    },
    {
      id: "mech_squish",
      icon: "🥚",
      title: "史萊姆形狀掉落與收集（Lootable Shapes）",
      tag: "形狀收集",
      summary: "每隻多格史萊姆都擁有固定掉落形狀，按 R／雙擊僅能旋轉 90° 方向；需透過戰鬥打怪撿蛋（🥚）與過波戰利品收集各種稀有形狀！",
      details: [
        "拉長（1×3 / 1×4 ⟿）：轉為高壓穿透長距光柱（傷害 +35%）。",
        "圓胖（2×2 ◎）：大範圍 AoE 爆破且最大生命 +25%。",
        "小巧（1×1 / 1×2 •••）：靈巧高頻連發。",
        "彎折（L / T / Z ✦）：重型穿透濺射彈，自帶較高擠壓壓力。"
      ]
    },
    {
      id: "mech_color_bleed",
      icon: "🎨",
      title: "水彩貼貼混色（Color-Bleed Adjacency）",
      tag: "鄰接反應",
      summary: "不同屬性的史萊姆只要在棋盤上互相貼著，交界縫隙就會泛起發光水彩暈染，自動觸發元素混合技！",
      details: [
        "火 + 冰 💨 蒸氣霧：命中爆開減速蒸氣環、氣流推力並造成範圍傷害。",
        "冰 + 雷 ⚡ 超導：額外彈跳 2 段高壓青色連鎖閃電。",
        "火 + 草 🍯 焦糖療癒：施法時額外回復英雄與史萊姆同伴生命。",
        "火 + 雷 💥 電漿爆衝：引爆高能電漿震波並強力物理擊飛敵群觸發撞牆！",
        "雷 + 草 🌿 雷藤過載：爆出翠金藤蔓電環造成範圍傷並施加 +25% 易傷。",
        "秘法／風 + 異色 🌈 稜鏡：額外射出穿透追蹤稜鏡彈。"
      ]
    },
    {
      id: "mech_adjacent_auras",
      icon: "🎨",
      title: "七色職能分類與直覺鄰接光環（v10.0）",
      tag: "顏色與光環",
      summary: "全面取消晦澀的波紋跳數計算！所有史萊姆依 7 種顏色明確區分職能，輔助史萊姆改為「緊貼即生效」的直覺鄰接光環！",
      details: [
        "七大色系：🔴 赤焰紅（爆發／破盾）、🔵 寒霜藍（遠程控場／對空 +25%）、🟢 森癒綠（治療／破甲劇毒）、🟡 雷光黃（高頻連擊／對空感電／加速）、🟣 星幽紫（聚怪擊墜／稜鏡彈射）、⚪ 秘銀白（護盾／反彈／旋風前排）、🌈 神話彩（全色萬用／空地通打）。",
        "超軟布丁（2格）：相鄰所有史萊姆基礎充能速度直接 +20%！",
        "水銀金屬（1格）：相鄰史萊姆每次施法直接為主角 +4 護盾，並夾壓推高壓力！",
        "蓄能泡泡（1格）：相鄰史萊姆每施法 3 次，直接爆發全場紫波並治療全隊 12 點生命！"
      ]
    },
    {
      id: "mech_aerial_and_flank",
      icon: "🦅",
      title: "左右雙向出怪與空中魔物對策（v10.0）",
      tag: "雙線與對空",
      summary: "第 1 波後半與第 2 波起，魔物會同時從戰場左右兩側湧出夾擊；並新增夜羽小蝠、毒刺飛蜂與疾風獅鷲等空中單位！",
      details: [
        "左守右攻陣線：主角與史萊姆可自由拖曳配置在左側後排／中排／前排，魔物皆從右側登場並受推進紅線約束，絕不堵門秒殺！",
        "空中優勢與對空反制：飛行中的魔物會飄浮於半空（腳下有深色地面影子），純近戰無法直接打到半空目標；藍色／黃色／紫色遠程與對空史萊姆可直擊空中目標並享有 +25% 對空加傷！",
        "擊墜破防與防卡關：紫色『重力漩渦』黑洞或『冰凍滿層』可將空中魔物直接擊墜落地 3.5 秒（暈眩冒星）；追蹤／隕石／雷射／砲台／星環寶石亦可賦予近戰對空能力；此外空中魔物亦會週期俯衝落地 1.8 秒，絕不卡關！"
      ]
    },
    {
      id: "mech_rainbow_miracle",
      icon: "🌈",
      title: "神話彩虹史萊姆、免費掉落背包與行囊合成（v10.0）",
      tag: "極稀有與合成",
      summary: "史萊姆格數越少越稀有（4格普通 → 1格史詩），更藏有普通商店絕不出現的 1 格神話「🌈 彩虹史萊姆」；擴張背包改為低機率免費掉落，並支援直接在重力行囊內拖曳合成！",
      details: [
        "🌈 彩虹史萊姆極苛刻獲得條件（局內奇蹟）：單局內同時達成 ① 棋盤上存在至少 5 種不同色系史萊姆、② 場上擁有至少 1 隻 3 階王族（👑）、③ 處於困難／夢魘第 7 波以上（或普通第 8 波以上）、④ 單局累積 ≥ 3 次完美閃避且本波零陣亡通關，即觸發『彩虹奇蹟蛋』空降行囊！",
        "🌈 隱藏卡包彩蛋解鎖：擊敗夢魘難度或發現至少 12 種進化配方後，60💎 驚喜卡包方解鎖 0.5% 超稀有神話機率抽中彩虹史萊姆！",
        "免費掉落擴張背包：移除手動買包按鈕；每回合抽貨與通關低機率免費掉出擴張背包至行囊，拖至棋盤未開邊界直接免費開格。",
        "重力行囊內即時合成與吞噬：不需把棋盤清空！在右下角重力行囊裡直接將同種史萊姆、配方組合或可吞噬寶石互相拖疊即可當場升階、進化或吞噬！"
      ]
    },
    {
      id: "mech_pressure_deflate",
      icon: "💥",
      title: "高壓爆漿與漏氣小睡（Pop & Deflate）",
      tag: "風險回報",
      summary: "壓力值 ≥ 75% 時，史萊姆會呈現紅溫冒泡狀態；每第 3 次施法將釋放 200% 超大爆漿，隨後漏氣扁塌休息 2 秒！",
      details: [
        "高壓越擠威力越強，但漏氣小睡期間會暫停充能（棋盤上顯示暈眩吐舌表情），2 秒後彈回（Boing!）繼續戰鬥。",
        "不想承擔漏氣空窗，可改走「留白空格流」或保持適中壓力（40%～70%）。"
      ]
    },
    {
      id: "mech_diegetic",
      icon: "🍃",
      title: "無文字視覺提示（Diegetic UI）",
      tag: "繪本互動",
      summary: "戰場與棋盤直接透過動畫表達狀態：史萊姆體內果汁水位代表充能、留白風鈴周圍的空白格會長出搖曳嫩草。",
      details: [
        "果汁水位由下而上填滿即施法；紅溫冒氣泡代表即將觸發高壓爆漿。",
        "質變寶石（分裂／星環／新星／彈射）可直接貼鄰或拖進史萊姆肚內吞噬改寫技能。"
      ]
    },
    {
      id: "mech_physics",
      icon: "🎱",
      title: "全單位 2D 實體碰撞與軟物質果凍物理（v12.8）",
      tag: "物理系統",
      summary: "主角、所有史萊姆夥伴、地面／空中魔物、聖樹基地與砲台皆擁有真實碰撞體積、質量與彈性！前排重坦可直接肉身卡位擋怪，撞擊觸發果凍擠壓、擊飛撞牆與連環推倒。",
      details: [
        "🛡️ 全單位實體碰撞與卡位：主角穿戴重盾會增加碰撞半徑與質量，高階／大格數史萊姆體積與質量同步放大，可真正頂在最前方肉身卡位阻擋魔物衝向後排！",
        "🪽 地面／空中分層碰撞：飛行單位（蝙蝠、毒蜂、獅鷲）於高空彼此碰撞不會卡到地面兵，遭冰凍或漩渦擊墜落地後即刻重新納入地面實體碰撞。",
        "💥 撞牆、保齡球與受擊回彈：被擊飛的魔物撞牆會觸發「💥撞牆」額外傷害與暈眩，撞上其他魔物傳導動量；近戰與頭目重擊亦會帶來真實動量回彈與果凍擠壓形變。",
        "🌀 元素物理場與棋盤軟物質：冰面滑行、蒸氣推力、奇點引力與彈跳蘑菇全面作用於戰場實體；棋盤史萊姆具備質點彈簧果凍輪廓。"
      ]
    },
    {
      id: "mech_hardcore",
      icon: "🔥",
      title: "精英詞綴、重傷、超時狂潮與重力袋挑貨（v4.4）",
      tag: "硬核挑戰",
      summary: "困難與夢魘啟用高張力戰術機制：每回合重力背包限免費取用 1 件、精英怪帶有特殊詞綴，戰鬥過久魔物會進入狂潮！",
      details: [
        "重力背包挑貨：每波自動跌入 3 件戰利品，限免費取出 1 件（其餘需付金幣）；拖至右下角「💰回收」可變現（含防誤賣確認）、拖入「🍲煉金」可 2 合 1 重鑄；點空白處可搖晃背包。",
        "精英詞綴：🛡️ 堅韌（免疫擊退、AoE/撞牆減傷 40%）、🩸 裂傷（施加 4 秒重傷，治療減半）、⚡ 狂怒（半血移速攻速 +40%）。",
        "戰場排陣與歸因：拖曳左側主角與史萊姆即可自由指定前排坦克與後排遠程；每波結束後，傷害最高的史萊姆頭頂會戴上 👑 MVP 皇冠！",
        "留白風道：留白風鈴周圍的薄荷草空白格可為同行同列史萊姆提供高額增傷與加速！"
      ]
    },
    {
      id: "mech_support_gems",
      icon: "💎",
      title: "質變＆輔助寶石系統（20 顆自由插槽）",
      tag: "形態質變",
      summary: "所有寶石皆可貼鄰擺放或直接「拖進史萊姆肚內吞噬（零佔格插槽）」！其中 10 顆「質變型寶石」將直接重寫技能形態！",
      details: [
        "【核心形態質變（改寫攻擊形式）】：🪃 迴力鏢（穿透折返雙重打擊）、☄️ 隕石天降（天降巨型爆破＋擊飛）、🗼 果凍砲台（部署自動索敵圖騰）、💣 連環地雷（拋灑感應炸彈）、🌪️ 螺旋風暴（6 發漩渦彈幕）、🔦 雷射轉化（強制轉為穿透掃射光柱）、🌀 護體星環、✴️ 十二向新星。",
        "【彈幕與施法輔助】：💎 分裂（+2 彈）、🔱 分岔（命中裂 2 彈）、⛓️ 連鎖、🟡 彈射（+4）、🧭 追蹤導引、🔁 施法迴響（重放一次）、⚡ 狂熱速射。",
        "【範圍與物理終結】：🎯 集中效應、🌐 範圍擴大、🥊 猛擊擊退（衝量 ×2.2）、💀 處決收割（≤12% 斬殺）、🩸 生命虹吸。"
      ]
    },
    {
      id: "mech_ailments",
      icon: "🔥",
      title: "五大元素異常狀態（Ailments）",
      tag: "異常狀態",
      summary: "各元素與物理撞擊會在魔物身上施加去 UI 視覺化的異常狀態，可疊加聯動大幅拉高輸出！",
      details: [
        "🔥 點燃燒傷（火系／熔岩祭壇撞牆）：持續 3.5 秒燃燒 DoT。",
        "❄️ 冰凍積累（冰系）：累積冰凍值滿 100 瞬間將魔物封進冰塊完全凍結 2 秒（Boss 0.85 秒）。",
        "⚡ 感電（雷系）：3.5 秒內令魔物承受所有傷害 +25%。",
        "☠️ 劇毒疊層（草／酸系）：最多疊加 5 層獨立 4 秒持續毒傷。",
        "🩸 流血（岩石／撞牆）：3.5 秒流血，魔物移動或被擊飛時流血傷害翻倍（×2.0）！"
      ]
    },
    {
      id: "mech_back_and_forth",
      icon: "⚔️",
      title: "戰場自由排陣、左守右攻與主角百兵武器庫（v12.0）",
      tag: "戰術排陣",
      summary: "全面取消插旗！改回左方守陣、右方出怪（內建防堵門推進紅線與進場保護）；備戰與戰中可直接拖曳主角與史萊姆分配前排坦克／後排遠程！",
      details: [
        "【自由拖曳排陣】：直接在戰場左側拖拉主角與每一隻史萊姆，決定誰頂在最前排扛怪、誰留在後排安全輸出！你可以給主角裝「尖刺塔盾＋鎖子甲」放前排當坦克，或反過來把「秘銀重甲衛士」放前排扛傷、主角裝「橡木獵弓／連發手弩／星光法杖」在後排遠程射擊！",
        "【防堵門推進紅線】：我方近戰最多推進至戰場中線偏右即停步，清敵後優雅退回專屬陣型錨點；敵人自右側進場享有短暫安全保護，徹底杜絕堵門秒殺！",
        "【主角專屬 13 件武器防具】：武器與防具擺上棋盤即專屬武裝主角（史萊姆不可吞食），支援站前排自動切近戰、站後排自動切遠程；寶石與食物仍可貼鄰或吞進史萊姆透明肚，選中史萊姆點擊肚內物品小膠囊即可一鍵拎出（滿盤自動退回行囊）！"
      ]
    },
    {
      id: "mech_evolution_trees",
      icon: "👑",
      title: "真·三階外觀與技能質變進化樹＋拖曳換手（v12.0）",
      tag: "進化與手感",
      summary: "兩隻同款同階史萊姆合成不再只是加數字！將真正蛻變為全新手繪外觀（角盔／冰翼／聖盾／王冠）與質變技能的新物種；不可合成的拖曳重疊則自動換手！",
      details: [
        "【真·質變進化樹】：13 條史萊姆皆具備「T1 幼體 → T2 進階形態 → T3 終極傳說形態」專屬進化路線（例如赤焰 → 熔火角盔騎士 → 炎魔領主、迴旋果凍 → 秘銀重甲衛士 → 聖殿果凍聖騎士、療癒 → 花語祭司 → 世界樹聖靈），同時保留跨系隱藏配方！",
        "【無縫拖曳換手（Swap-to-Hand）】：把新物品拖到不可合成的舊物品上重疊放下時，新物品直接落位、舊物品自動拎起在你手上繼續拖曳，排棋盤零卡頓！"
      ]
    },
    {
      id: "mech_meta",
      icon: "🌱",
      title: "2→6 隻上場上限、越少格越稀有與開抽動畫（v10.0）",
      tag: "編隊與成長",
      summary: "場上主動史萊姆受編隊上限約束（新手 2 隻，天賦最高擴至 6 隻）；格數越少的史萊姆越稀有強效，並為抽卡包、鍛造裝備與稀世掉落加入專屬開箱演出動畫！",
      details: [
        "場上史萊姆上場上限（2 → 3 → 4 → 5 → 6 隻）：新手期最多同時上場 2 隻主動史萊姆，升級天賦「👑 史萊姆編隊席位」可逐步擴充至 6 隻大軍！",
        "越少格越稀有：4 格為基礎普通卡（4–5💰）、3 格為優良卡（6💰）、2 格為稀有高密度卡（6–7💰）、1 格為史詩核心（8–9💰）、1 格彩虹史萊姆為神話極稀有！",
        "低機率免費掉落背包：棋盤開局 3×2（6 格），基礎開格上限 12 格（天賦最高 42 格）；無需花錢購買背包，每回合有機率免費掉入行囊，直接拖上邊界開墾！",
        "高價值結晶經濟與抽卡演出：新存檔由 0 結晶起步，驚喜卡包 60💎、主角裝備鍛造 50💎，開抽時播放震動光柱揭曉動畫（支援一鍵跳過）。"
      ]
    },
    {
      id: "mech_hover_demos",
      icon: "🎞️",
      title: "全域動態懸停示範與戰場即時檢視（v8.6–v8.9）",
      tag: "視覺教學",
      summary: "幾乎所有卡片、道具、質變寶石、狀態條與戰場活體單位皆支援滑鼠懸停（手機為輕點迷你卡），即時播放循環手繪小動畫示範效果與招式破綻！",
      details: [
        "戰場即時檢視：將滑鼠移到戰場上的 Boss、魔物、史萊姆同伴、主角或聖樹基地，腳下會亮起金色虛線光環並即時顯示剩餘生命、實際攻防、護盾、破綻暈眩與該魔物的紅圈招式動畫。",
        "全域介面覆蓋：棋盤、重力行囊、補給玩具氣泡、局內所有狀態列與按鈕、營地模式／難度／勇者／裝備／天賦節點／卡池，以及《史萊姆編年史》4 大分頁均內建對應示範動畫。",
        "紅圈流汗預警與營地提示紅點：英雄或史萊姆站在怪物紅圈預警內時頭頂會冒冷汗與『!』抖動提醒微調站位；營地分頁在結晶足夠強化或鍛造時會亮起紅點提示。"
      ]
    },
    {
      id: "mech_v115_milestones_pump_stardust",
      icon: "🎈",
      title: "質變升星、果凍打氣與幸運星屑（v11.5）",
      tag: "博弈與質變",
      summary: "卡牌升至 Lv.3 與 Lv.5 將解鎖改變機制的專屬質變被動；局內新增「🎈 果凍打氣」單體高風險強化，以及擊殺精英／完美閃避掉落的「⭐ 幸運星屑」副幣快速扭蛋！",
      details: [
        "✨ 卡牌質變里程碑（Lv.3 繪本覺醒／Lv.5 宗師奧義）：於「🎁 召喚」升級史萊姆不再只是單純 +10% 數值！Lv.3 解鎖專屬技能強化＋每局首次打氣爆開護體（僅降 1 級）；Lv.5 解鎖終極規則奧義＋打氣成功 25% 機率直跳 +2 級！",
        "🎈 果凍打氣（局內單體博弈）：備戰期點選棋盤上任一主動史萊姆即可花 2～3💰 打氣（最高 +8，每級傷害 +18%）；等級越高成功率越低（95% → 30%），失敗時有一半機率「啪！」過度充氣爆成暈眩扁餅歸零（不會銷毀史萊姆），合成升階時保留較高的打氣等級！",
        "⭐ 幸運星屑（雙幣分離扭蛋）：擊殺精英（+1⭐）、擊殺 Boss（+2⭐）、觸發完美閃避（+1⭐）或無陣亡過波（+1⭐）皆會獲得星屑，完全獨立於金幣經濟！於備戰期點亮「⭐ 扭蛋」即可 1⭐ 輕抽或 2⭐ 豪賭 1 格史詩／免費背包／直接空降 ★ 2 階進化體！"
      ]
    },
    {
      id: "mech_v125_craft_links_ux",
      icon: "⚒️",
      title: "裝備合成升級、按鍵展開合成表與寶石連線（v12.5–v12.6）",
      tag: "合成與互動",
      summary: "所有裝備（武器、防具、神兵、食物與風鈴）均可重疊免費升階或以金幣直接鍛造升級至 👑3 階；懸停任意物品按住 Alt／Shift 即可在右側展開完整合成表；右鍵行囊改為鎖定貨品／一鍵上場！",
      details: [
        "⚒️ 全裝備升級與 12 組傳說配方：所有裝備與寶石皆可同款重疊升階（★2 +50%／👑3 +115%），或點選棋盤裝備按底部「⚒️ 升級」直接花金幣鍛造升階；跨裝備鍛造會自動繼承材料較高階數！",
        "📖 合成與升級表（電腦按住 Alt／Shift · 手機點選卡片）：滑鼠指向棋盤、行囊或圖鑑中任意物品時按住 Alt／Shift，或手機輕點棋盤／行囊物品後點擊底部「📖 合成表」，即可展開完整合成與升級路線，場上已有材料會自動發亮提示！",
        "🔒 鎖定／一鍵上場與流暢觸控拖放：電腦右鍵行囊貨品（手機輕點底部迷你卡）可使用「🔒 鎖定／解鎖」與「📥 一鍵上場」；雙擊多格棋盤物品或拖曳時點擊 🔄 按鈕可旋轉變形；回收僅限拖至 💰 回收口或底部兩段確認防誤賣。",
        "💎 寶石符文連線與吞食 2.1：寶石與輔助史萊姆會繪製發光符文連線並支援接縫懸停；史萊姆滿胃拖入新物直接替換並彈回手心，單獨指向肚內小泡泡可同時查看宿主與肚內物資訊。"
      ]
    },
    {
      id: "mech_v127_alchemy_pot",
      icon: "🍲",
      title: "行囊奇蹟煉金鍋（2 合 1 定向 3 選 1 重鑄 · v12.7）",
      tag: "定向重鑄",
      summary: "重力行囊右下角新增「🍲 煉金」銅鍋！把任意 2 件多餘的已擁有寶石、裝備、史萊姆或配件拖入鍋中，即可免費 3 選 1 定向重鑄成全新好物！",
      details: [
        "🍲 跨回合暫存（1/2）：投入第 1 件物品會留在鍋內慢慢熬煮，跨波次也不會消失；隨時點擊鍋子可立即將第 1 件完好取出。",
        "🎯 同類定向 3 選 1（必排除原物）：2 寶石換全新寶石、2 裝備換全新裝備（智能偏向場上缺件傳說配方！）、2 史萊姆孵化全新史萊姆（25% 閃光＋偏向場上同種進化）、2 配件換新配件或寶石；跨類混丟則變「🌈 奇蹟大雜燴」任選 3 大類別！",
        "✨ 20% 煉金大成功＋高階保底：投入高階物品必保底繼承最高階數，且有 20% 機率大成功再額外升 1 階；3 選 1 視窗亦可隨時按取消完好退回兩件材料。"
      ]
    }
  ],

  // === [SECTION: V125_GEAR_RECIPES — v12.5 12 組主角武器與防具跨裝備合成配方] ===
  GEAR_RECIPES: [
    { id: "craft_flame_bow", ingredients: ["item_bow", "item_chili"], resultId: "gear_flame_bow", summary: "射出灼燒火矢（對空 +25%），命中引爆 48 範圍火焰並點燃敵人！" },
    { id: "craft_crossbow", ingredients: ["item_bow", "item_gear"], resultId: "item_crossbow", summary: "經典機關改造！由普通獵弓直接進化為雙發連射稀有手弩！" },
    { id: "craft_phantom_crossbow", ingredients: ["item_crossbow", "item_clover"], resultId: "gear_phantom_crossbow", summary: "齊射 3 支暴擊追蹤星矢（對空 +35%），攻速 +22%、全隊暴擊 +12%！" },
    { id: "craft_lunar_staff", ingredients: ["item_staff", "item_wind_chime"], resultId: "gear_lunar_staff", summary: "雙發追蹤月輝彈＋全隊充能 +20%，並依空白格數額外增傷！" },
    { id: "craft_inferno_blade", ingredients: ["item_sword", "item_chili"], resultId: "gear_inferno_blade", summary: "攻 +20，每次順劈釋放灼熱火浪並點燃前排敵人！" },
    { id: "craft_crusader_set", ingredients: ["item_sword", "item_shield"], resultId: "gear_crusader_set", summary: "攻守合一！攻 +14、生命 +30、開戰護盾 +36、反彈 30% 彈幕！" },
    { id: "craft_chainsaw_axe", ingredients: ["item_greataxe", "item_gear"], resultId: "gear_chainsaw_axe", summary: "攻 +24、攻速 +15%、84 廣域旋風斬附加流血與強擊退！" },
    { id: "craft_gale_lance", ingredients: ["item_halberd", "item_wind_boots"], resultId: "gear_gale_lance", summary: "175 超長穿透突刺 5 敵、攻速 +22%、閃避 +15%、全隊充能 +10%！" },
    { id: "craft_mag_hammer", ingredients: ["item_tuning_hammer", "item_magnet_glove"], resultId: "gear_mag_hammer", summary: "磁吸資源、聚怪暈眩 1.0 秒，且每次揮錘縮短漏氣史萊姆 0.6 秒休息！" },
    { id: "craft_twin_chakram", ingredients: ["item_chakram", "item_sword"], resultId: "gear_twin_chakram", summary: "僅佔 1 格同時拋出 2 把穿透折返風暴飛輪橫掃全場！" },
    { id: "craft_holy_fortress", ingredients: ["item_shield", "item_gummy_mail"], resultId: "gear_holy_fortress", summary: "生命 +75、開戰護盾 +38、減傷 30%、自動回盾 +14 並反彈彈幕！" },
    { id: "craft_magma_aegis", ingredients: ["item_tower_shield", "item_chili"], resultId: "gear_magma_aegis", summary: "終極主坦神裝！生命 +88、開戰護盾 +45、減傷 35%、反彈 75% 灼燒尖刺！" }
  ],

  // === [SECTION: V120_EVOLUTION_TREES — v12.0 真·三階進化合成樹（外觀＋技能質變）] ===
  EVOLUTION_TREES: {
    slime_fire_4: {
      2: {
        name: "熔火角盔騎士", icon: "🔥", visualStyle: "horned_helm", color: "#e04828", accent: "#ffe07d",
        skillTag: "扇形烈焰＋火池", dmgMult: 1.72, hpMult: 1.65, projAdd: 1, aoeMult: 1.18, lavaPool: true,
        desc: "戴上火焰雙角盔！衝鋒噴射扇形雙火浪並留下 3 秒灼燒熔岩池。"
      },
      3: {
        name: "炎魔領主史萊姆", icon: "🌋", visualStyle: "flame_wings_crown", color: "#c2271b", accent: "#fff099",
        skillTag: "隕石火雨×3", dmgMult: 2.75, hpMult: 2.50, projAdd: 2, aoeMult: 1.35, lavaPool: true, meteorCount: 3,
        desc: "展開雙焰翅與烈焰王冠！每次施法召喚 3 顆灼熱隕石火雨轟炸全場！"
      }
    },
    slime_magma_3: {
      2: {
        name: "黑曜震地巨坦", icon: "🔨", visualStyle: "obsidian_armor", color: "#8c2d1f", accent: "#ffae42",
        skillTag: "超坦震暈 1.2s", dmgMult: 1.68, hpMult: 1.95, aoeMult: 1.28, tankDR: 0.28, stunDur: 1.2,
        desc: "披掛黑曜重甲！減傷 28% 頂前排，重錘震地暈眩魔物 1.2 秒！"
      },
      3: {
        name: "泰坦熔核巨神", icon: "☄️", visualStyle: "titan_halo", color: "#6e1c14", accent: "#ffd966",
        skillTag: "熔岩裂縫＋反傷", dmgMult: 2.65, hpMult: 2.95, aoeMult: 1.45, projAdd: 2, tankDR: 0.42, thornsPct: 0.35, stunDur: 1.5,
        desc: "背浮熔岩神環！42% 減傷＋反傷的終極肉盾，雙向撕裂大地熔岩！"
      }
    },
    slime_frost_4: {
      2: {
        name: "霜冠冰槍法師", icon: "❄️", visualStyle: "ice_crown", color: "#3898d4", accent: "#e8fbff",
        skillTag: "穿透冰槍＋裂冰", dmgMult: 1.70, hpMult: 1.55, projAdd: 1, slowAdd: 0.15, shatterIce: true,
        desc: "加冕冰晶尖冠！射出穿透冰槍並於命中處炸裂 4 枚冰錐（對空極強）。"
      },
      3: {
        name: "冰河女皇史萊姆", icon: "🧊", visualStyle: "frost_wings", color: "#2575b8", accent: "#ffffff",
        skillTag: "全場暴風雪擊墜", dmgMult: 2.65, hpMult: 2.30, projAdd: 2, aoeMult: 1.4, slowAdd: 0.25, blizzard: true,
        desc: "張開晶瑩冰翼！降下大範圍暴風雪，持續凍結並將全場空中怪擊墜落地！"
      }
    },
    slime_cloud_2: {
      2: {
        name: "雷雲風暴精靈", icon: "⛅", visualStyle: "sun_halo", color: "#7cc2f2", accent: "#fff29c",
        skillTag: "留白加倍＋風刃", dmgMult: 1.72, hpMult: 1.50, projAdd: 1, aoeMult: 1.25,
        desc: "頭頂金色日輪！留白加成再提升，並額外射出追蹤風刃攔截空軍。"
      },
      3: {
        name: "蒼穹風暴主宰", icon: "🌪️", visualStyle: "storm_wings", color: "#56a6e6", accent: "#ffe680",
        skillTag: "颶風擊退＋落雷", dmgMult: 2.70, hpMult: 2.25, projAdd: 2, chainsAdd: 3, aoeMult: 1.4,
        desc: "化作旋轉氣旋光翼！捲起颶風吹退魔物並降下密集連鎖天雷！"
      }
    },
    slime_acid_4: {
      2: {
        name: "劇毒煉金怪", icon: "🧪", visualStyle: "alchemy_flask", color: "#72b82a", accent: "#ecff9e",
        skillTag: "雙重毒彈＋45%破甲", dmgMult: 1.70, hpMult: 1.60, projAdd: 1, aoeMult: 1.22, acidVuln: 0.45,
        desc: "背負冒泡綠藥瓶！投擲雙重腐蝕毒彈，破甲易傷大幅升至 +45%。"
      },
      3: {
        name: "腐蝕九頭史萊姆", icon: "🐉", visualStyle: "hydra_crown", color: "#4d9c1f", accent: "#d9ff70",
        skillTag: "三路酸河＋自療", dmgMult: 2.68, hpMult: 2.55, projAdd: 2, aoeMult: 1.4, healAdd: 10, acidVuln: 0.55,
        desc: "長出三葉毒龍冠！同時噴吐三路酸液狂潮並為全隊持續回血！"
      }
    },
    slime_leaf_2: {
      2: {
        name: "花語祭司史萊姆", icon: "🌸", visualStyle: "flower_crown", color: "#68c468", accent: "#ffd6e8",
        skillTag: "大治癒＋護盾", dmgMult: 1.60, hpMult: 1.70, healAdd: 10, castShield: 10,
        desc: "頭頂綻放櫻花冠！治療量倍增並為主角附加護盾、淨化重傷！"
      },
      3: {
        name: "世界樹聖靈史萊姆", icon: "🌳", visualStyle: "world_tree", color: "#42a858", accent: "#fff2a6",
        skillTag: "大補＋復活夥伴", dmgMult: 2.45, hpMult: 2.60, healAdd: 22, castShield: 16, teamCharge: 0.14, reviveOnce: true,
        desc: "綻放發光聖樹金枝！全隊大補、加速充能，且每波自動復活 1 次倒地史萊姆！"
      }
    },
    slime_pinball_2: {
      2: {
        name: "彗星尖刺戰車", icon: "☄️", visualStyle: "spike_helm", color: "#f28123", accent: "#fff0b3",
        skillTag: "6連撞＋火花波", dmgMult: 1.72, hpMult: 1.75, bouncesAdd: 3, pinballNova: true,
        desc: "戴上銀色尖刺頭盔！連撞次數暴增，每次衝撞爆開雷火震波！"
      },
      3: {
        name: "超新星破壞神", icon: "⭐", visualStyle: "nova_star", color: "#e65c19", accent: "#fff8a6",
        skillTag: "星芒折返大爆炸", dmgMult: 2.80, hpMult: 2.50, projAdd: 1, bouncesAdd: 5, aoeMult: 1.35, pinballNova: true,
        desc: "燃起燦金星芒尾焰！雙星超高速貫穿折返全場引發連鎖大爆炸！"
      }
    },
    slime_volt_1: {
      2: {
        name: "雷霆磁暴球", icon: "⚡", visualStyle: "tesla_rings", color: "#f5be2e", accent: "#ffffff",
        skillTag: "6段連鎖感電", dmgMult: 1.72, hpMult: 1.55, chainsAdd: 3,
        desc: "環繞雙層旋轉電流環！釋放 6 段超遠連鎖閃電橫掃空陸！"
      },
      3: {
        name: "雷神果凍王", icon: "🌩️", visualStyle: "thunder_crown", color: "#e6a117", accent: "#c7f9ff",
        skillTag: "三道天雷柱＋護盾", dmgMult: 2.85, hpMult: 2.30, projAdd: 2, chainsAdd: 5, castShield: 8,
        desc: "加冕浮空金雷皇冠！同時劈下 3 道連鎖天雷柱並為主角補充護盾！"
      }
    },
    slime_honey_2: {
      2: {
        name: "蜂巢守衛熊凍", icon: "🍯", visualStyle: "bear_ears", color: "#eb9e24", accent: "#fff2b2",
        skillTag: "超廣蜜域＋蜂彈", dmgMult: 1.65, hpMult: 1.75, projAdd: 1, aoeMult: 1.3, slowAdd: 0.15, healAdd: 6,
        desc: "長出圓圓蜜熊雙耳！展開超廣黏滯蜜域並放出追蹤小蜜蜂彈！"
      },
      3: {
        name: "黃金蜂后史萊姆", icon: "🐝", visualStyle: "queen_bee", color: "#d98414", accent: "#fff8cc",
        skillTag: "蜂群風暴＋群療", dmgMult: 2.60, hpMult: 2.55, projAdd: 3, aoeMult: 1.45, slowAdd: 0.25, healAdd: 14,
        desc: "戴上金色蜜冠與透明蜂翼！召喚 4 路追蹤蜂群風暴並持續大補全隊！"
      }
    },
    slime_vortex_4: {
      2: {
        name: "虛空獨眼吞噬者", icon: "🌑", visualStyle: "void_ring", color: "#6842c2", accent: "#f0d4ff",
        skillTag: "超廣黑洞＋擊墜5s", dmgMult: 1.72, hpMult: 1.70, aoeMult: 1.32, groundingDur: 5.0,
        desc: "環繞行星光環！張開巨型黑洞強拉全場並強制擊墜空中魔物 5 秒！"
      },
      3: {
        name: "星海創世魔", icon: "🌌", visualStyle: "nebula_crown", color: "#4e28a8", accent: "#ffe3ff",
        skillTag: "雙重奇點坍縮", dmgMult: 2.80, hpMult: 2.60, projAdd: 1, aoeMult: 1.5, groundingDur: 6.0, shieldBreak: true,
        desc: "佩戴紫金星雲王冠！開啟雙重奇點黑洞坍縮爆發並撕裂敵人護盾！"
      }
    },
    slime_crystal_2: {
      2: {
        name: "折射星盤法師", icon: "🔮", visualStyle: "prism_ring", color: "#9c5ee0", accent: "#ffffff",
        skillTag: "雙發彈射星球", dmgMult: 1.72, hpMult: 1.55, projAdd: 1, bouncesAdd: 2,
        desc: "浮現旋轉菱形晶環！齊射 2 顆多段折射晶鏡星光球壓制空軍！"
      },
      3: {
        name: "幻光天鏡使徒", icon: "✨", visualStyle: "hex_halo", color: "#803fd6", accent: "#fff3b0",
        skillTag: "四向無限折返星陣", dmgMult: 2.80, hpMult: 2.30, projAdd: 3, bouncesAdd: 4,
        desc: "背後綻放六芒星光陣！四向高速折返晶鏡星束無死角清屏！"
      }
    },
    slime_orbit_2: {
      2: {
        name: "秘銀重甲衛士", icon: "🛡️", visualStyle: "knight_shield", color: "#47a898", accent: "#e8fffb",
        skillTag: "前排主坦 40%減傷", dmgMult: 1.65, hpMult: 2.15, projAdd: 1, tankDR: 0.40, thornsPct: 0.25,
        desc: "戴上重鐵頭盔與亮銀盾！極硬前排坦克史萊姆：40% 減傷＋反傷飛刃！"
      },
      3: {
        name: "聖殿果凍聖騎士", icon: "⚔️", visualStyle: "paladin_wings", color: "#2d9184", accent: "#ffe885",
        skillTag: "聖光大盾＋彈幕反彈", dmgMult: 2.65, hpMult: 3.10, projAdd: 2, tankDR: 0.50, thornsPct: 0.40, castShield: 10,
        desc: "身披金羽聖盔與聖光大盾！50% 減傷、反彈傷害並繞行 4 把聖光飛刃！"
      }
    },
    slime_rainbow_1: {
      2: {
        name: "虹光幻神", icon: "🌈", visualStyle: "prism_halo", color: "#ff66b2", accent: "#fff9cc",
        skillTag: "雙倍混色＋光環+25%", dmgMult: 1.85, hpMult: 1.80, projAdd: 1, chainsAdd: 2, healAdd: 8,
        desc: "綻放七彩環狀神光！全色萬用百搭＋強力連鎖七彩光瀑！"
      },
      3: {
        name: "太古七彩造物主", icon: "👑", visualStyle: "rainbow_seraph", color: "#ff4da6", accent: "#ffffff",
        skillTag: "七彩星瀑大審判", dmgMult: 3.10, hpMult: 2.90, projAdd: 3, chainsAdd: 4, healAdd: 18,
        desc: "張開七彩熾天使光翼與皇冠！空地全屏彩虹星瀑碾壓一切魔物！"
      }
    }
  },

  // === [SECTION: V115_MILESTONES_PUMP_STARDUST — v11.5 質變里程碑、果凍打氣與星屑扭蛋] ===
  PUMP_CONFIG: {
    maxLevel: 8,
    dmgPerLevel: 0.18,
    baseCost: 2,
    highCostLevel: 5,
    highCost: 3,
    getCost(lv) { return lv >= this.highCostLevel ? this.highCost : this.baseCost; },
    getSuccessChance(lv) { return Math.max(0.30, Math.round((0.95 - 0.10 * lv) * 100) / 100); },
    burstOnFailChance: 0.50,
    lv5JumpChance: 0.25
  },

  CARD_MILESTONES: {
    slime_fire_4: {
      3: { icon: "🔥", title: "熔岩甜漿", desc: "高壓爆漿或施法留下 3 秒灼燒火池；每局首爆打氣護體" },
      5: { icon: "🌋", title: "熾焰連彈", desc: "施法額外噴射 +1 發火彈，水彩混色威力 +35%；打氣 25% 跳 +2 級" }
    },
    slime_frost_4: {
      3: { icon: "❄️", title: "深寒擊墜", desc: "寒晶範圍擴大 +25% 並強化冰凍累積與對空擊墜至 5 秒；首爆打氣護體" },
      5: { icon: "🧊", title: "極冰碎裂", desc: "寒冰彈幕 +1 發，命中冰凍目標傷害 +25%；打氣 25% 跳 +2 級" }
    },
    slime_acid_4: {
      3: { icon: "🧪", title: "強效蝕甲", desc: "酸液沼澤破甲易傷提升至 +40% 且傷害 +25%；首爆打氣護體" },
      5: { icon: "🌿", title: "翠毒生機", desc: "施法同時回復主角與友軍生命 +8 且酸池範圍 +30%；打氣 25% 跳 +2 級" }
    },
    slime_vortex_4: {
      3: { icon: "🌀", title: "引力擴張", desc: "黑洞吸聚範圍 +30%、擊墜時間延長至 5 秒；首爆打氣護體" },
      5: { icon: "🌌", title: "奇點坍縮", desc: "黑洞爆發額外附帶強效破盾與 +30% 範圍傷害；打氣 25% 跳 +2 級" }
    },
    slime_orbit_2: {
      3: { icon: "⚔️", title: "三重果凍刃", desc: "護體旋刃投射物 +1 把，近戰切割頻率提升；首爆打氣護體" },
      5: { icon: "🛡️", title: "銀刃護盾", desc: "每次施法額外為主角附加 +6 護盾；打氣 25% 跳 +2 級" }
    },
    slime_pinball_2: {
      3: { icon: "⚡", title: "狂彈加速", desc: "彈珠彈射次數 +2，撞牆擊退衝量大幅強化；首爆打氣護體" },
      5: { icon: "💥", title: "雷球爆衝", desc: "衝鋒結束引爆雷電震波並附帶 +1 彈射；打氣 25% 跳 +2 級" }
    },
    slime_leaf_2: {
      3: { icon: "💚", title: "淨化果露", desc: "治療量 +25% 並為主角附加 +8 護盾；首爆打氣護體" },
      5: { icon: "🌸", title: "森之鼓舞", desc: "施法治療全隊並令所有史萊姆立即加速充能 +12%；打氣 25% 跳 +2 級" }
    },
    slime_volt_1: {
      3: { icon: "⚡", title: "五段電弧", desc: "閃電連鎖跳躍次數 +2 段且對空傷害提升；首爆打氣護體" },
      5: { icon: "🔋", title: "超載護罩", desc: "每次施法為主角回復 +5 護盾並縮短冷卻 12%；打氣 25% 跳 +2 級" }
    },
    slime_cloud_2: {
      3: { icon: "☁️", title: "晴空御風", desc: "棋盤每個空白格額外提供 +5% 充能速度；首爆打氣護體" },
      5: { icon: "🌩️", title: "雲端落雷", desc: "雲端砲擊額外多射 +1 發追蹤雷雲彈；打氣 25% 跳 +2 級" }
    },
    slime_rainbow_1: {
      3: { icon: "🌈", title: "七彩交響", desc: "鄰居充能加速光環提升至 +20%，彈幕連鎖 +2；首爆打氣護體" },
      5: { icon: "👑", title: "創世棱光", desc: "投射物 +1、治療翻倍且必定觸發強化混色爆裂；打氣 25% 跳 +2 級" }
    },
    slime_honey_2: {
      3: { icon: "🍯", title: "濃稠蜜域", desc: "焦糖領域範圍 +25%、減速更強且回血 +4；首爆打氣護體" },
      5: { icon: "🐝", title: "蜂巢盛宴", desc: "每次施法額外為全隊回復 +6 生命與主角 +5 護盾；打氣 25% 跳 +2 級" }
    },
    slime_magma_3: {
      3: { icon: "🔨", title: "裂地重擊", desc: "重錘震地範圍 +30%、強效破盾與高擊退；首爆打氣護體" },
      5: { icon: "🌋", title: "熔核爆碎", desc: "施法額外噴射 +2 發高溫岩漿碎塊；打氣 25% 跳 +2 級" }
    },
    slime_crystal_2: {
      3: { icon: "🔮", title: "稜鏡折射", desc: "晶鏡光球彈射次數 +2 次，對空更致命；首爆打氣護體" },
      5: { icon: "✨", title: "星鏡雙彈", desc: "每次施法額外發射 +1 顆晶鏡光球；打氣 25% 跳 +2 級" }
    },
    slime_pudding: {
      3: { icon: "🍮", title: "柔彈回神", desc: "相鄰史萊姆高壓爆漿後的漏氣小睡時間縮短 35%" },
      5: { icon: "⚡", title: "極速布丁", desc: "相鄰史萊姆充能加速光環由 +20% 提升至 +30%" }
    },
    slime_metal: {
      3: { icon: "🛡️", title: "精鋼庇護", desc: "相鄰史萊姆施法給予主角的護盾由 +4 提升至 +6" },
      5: { icon: "⚙️", title: "高壓鍛造", desc: "相鄰史萊姆額外獲得 +15% 壓力增傷與 +2 護盾" }
    },
    slime_bubble: {
      3: { icon: "🫧", title: "快充紫泡", desc: "相鄰史萊姆僅需施法 2 次（原 3 次）即爆發全場紫波！" },
      5: { icon: "💜", title: "聖泡洗禮", desc: "紫波爆發傷害 +40%、全隊治療量由 12 提升至 20！" }
    }
  },

  // v8.0 跨局 5 階段漸進式機制開放註冊表（metaStage: 0 ~ 4）
  PROGRESSIVE_STAGES: [
    {
      stage: 0,
      icon: "🌱",
      title: "第 0 章 · 初遇草地",
      shortHint: "由 6 格迷你棋盤出發：拖放史萊姆與主角武器、拖曳左側前後排陣型與基礎水彩混色！"
    },
    {
      stage: 1,
      icon: "🫧",
      title: "第 1 章 · 肚皮吞噬與合成進化",
      shortHint: "解鎖營地「🌳 天賦樹」、史萊姆「肚內零佔格吞噬」與棋盤合成進化配方！"
    },
    {
      stage: 2,
      icon: "🍮",
      title: "第 2 章 · 鄰接光環、爆漿與夥伴集結",
      shortHint: "解鎖營地「🧢 勇者與裝備」、「流派核心 3 選 1」、輔助史萊姆鄰接光環、高壓爆漿與免費掉落擴張背包！"
    },
    {
      stage: 3,
      icon: "💎",
      title: "第 3 章 · 輔助寶石與卡池覺醒",
      shortHint: "解鎖營地「🃏 卡池抽包」、「🔥 困難難度」、「限時討伐」與 10 顆輔助寶石！"
    },
    {
      stage: 4,
      icon: "🌟",
      title: "第 4 章 · 形態質變與終局沙盒",
      shortHint: "全面解放 10 顆形態質變寶石、留白風鈴風道、3 種外科手術耗材、「💀 夢魘」與 12 波雙龍深淵！"
    }
  ]
};

// v8.0 自動為全數物品標註跨局解鎖章節 (unlockStage: 0..4) 與單局出現波次 (minWave: 1..7)
(function annotateItemProgression() {
  const stageMap = {
    // Stage 0: 初遇草地（最純粹核心 4 原色史萊姆 + 主角近戰/遠程/護甲基礎裝備）
    slime_fire_4: [0, 1], slime_frost_4: [0, 1], slime_leaf_2: [0, 1], slime_volt_1: [0, 1],
    item_sword: [0, 1], item_bow: [0, 1], item_onigiri: [0, 1], item_shield: [0, 1], item_gummy_mail: [0, 2],
    // Stage 1: 吞噬與合成（靈巧史萊姆 + 可吞噬食物 + 進階主角武器防具）
    slime_pinball_2: [1, 1], slime_orbit_2: [1, 2], slime_honey_2: [1, 2],
    item_chili: [1, 2], item_gear: [1, 2], item_clover: [1, 3],
    item_crossbow: [1, 2], item_greataxe: [1, 2], item_halberd: [1, 3], item_wind_boots: [1, 2],
    // Stage 2: 光環與重型主力 + 創意主角武器/主坦塔盾
    slime_pudding: [2, 3], slime_metal: [2, 3], slime_bubble: [2, 4],
    slime_acid_4: [2, 3], slime_magma_3: [2, 3],
    item_staff: [2, 2], item_magnet_glove: [2, 3], item_tower_shield: [2, 3],
    // Stage 3: 輔助寶石與稀有主力 + 史詩創意武器
    slime_vortex_4: [3, 4], slime_crystal_2: [3, 4],
    item_chakram: [3, 4], item_tuning_hammer: [3, 4],
    gem_chain: [3, 3], gem_fork: [3, 4], gem_echo: [3, 4], gem_conc_aoe: [3, 3],
    gem_inc_aoe: [3, 3], gem_heavy_kb: [3, 3], gem_execute: [3, 4], gem_leech: [3, 3],
    gem_homing: [3, 3], gem_multistrike: [3, 4],
    // Stage 4: 形態質變寶石 + 留白流 + 外科手術耗材 + 神話彩虹史萊姆
    gem_split: [4, 4], gem_orbit_morph: [4, 5], gem_nova_morph: [4, 5], gem_bounce_morph: [4, 4],
    gem_boomerang: [4, 5], gem_meteor: [4, 5], gem_turret: [4, 5], gem_trap_mine: [4, 4],
    gem_spiral: [4, 5], gem_beam_prism: [4, 5],
    item_wind_chime: [4, 4], slime_cloud_2: [4, 4], slime_rainbow_1: [4, 7],
    tool_knife: [4, 5], tool_fuse: [4, 5], tool_mold: [4, 5]
  };
  for (const [id, item] of Object.entries(window.GAME_DATA.ITEMS)) {
    const pair = stageMap[id] || [2, 3];
    item.unlockStage = pair[0];
    item.minWave = pair[1];
  }
})();
