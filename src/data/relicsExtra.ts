import type { RelicSetDef } from "../types/sim";

// Auto-synced Cavern Relics & Planar Ornaments from nanoka.cc v4.8.51
export const RELICS_EXTRA: RelicSetDef[] = [
  {
    "id": "relic_101",
    "name": "流雲無痕の過客",
    "kind": "cavern",
    "selfMods": {
      "healBonus": 10
    },
    "notes": "治癒量+10%、開幕SP+1"
  },
  {
    "id": "relic_102",
    "name": "草の穂ガンマン",
    "kind": "cavern",
    "selfMods": {
      "atkPct": 12,
      "spdPct": 6,
      "categoryDmgBonus": {
        "basic": 10
      }
    },
    "notes": "攻撃+12%、速度+6%、通常+10%"
  },
  {
    "id": "relic_103",
    "name": "純庭教会の聖騎士",
    "kind": "cavern",
    "selfMods": {
      "defPct": 15
    },
    "notes": "防御+15%、バリア耐久+20%"
  },
  {
    "id": "relic_104",
    "name": "雪の密林の狩人",
    "kind": "cavern",
    "selfMods": {
      "dmgBonus": 10,
      "cd": 25
    },
    "notes": "氷与ダメ+10%、必殺後会心ダメ+25%"
  },
  {
    "id": "relic_105",
    "name": "成り上がりチャンピオン",
    "kind": "cavern",
    "selfMods": {
      "dmgBonus": 10,
      "atkPct": 25
    },
    "notes": "物理与ダメ+10%、攻撃最大+25%"
  },
  {
    "id": "relic_106",
    "name": "吹雪と対峙する兵士",
    "kind": "cavern",
    "selfMods": {
      "hpPct": 8
    },
    "notes": "被ダメ-8%、毎ターンHP&EP回復"
  },
  {
    "id": "relic_107",
    "name": "溶岩で鍛造する火匠",
    "kind": "cavern",
    "selfMods": {
      "dmgBonus": 22
    },
    "notes": "炎与ダメ+10%、スキル/必殺後炎+12%"
  },
  {
    "id": "relic_109",
    "name": "雷鳴轟くバンド",
    "kind": "cavern",
    "selfMods": {
      "dmgBonus": 10,
      "atkPct": 20
    },
    "notes": "雷与ダメ+10%、スキル時攻撃+20%"
  },
  {
    "id": "relic_111",
    "name": "流星の跡を追う怪盗",
    "kind": "cavern",
    "selfMods": {
      "be": 32
    },
    "notes": "撃破特攻+32%、撃破時EP+3"
  },
  {
    "id": "relic_112",
    "name": "荒地で盗みを働く廃土客",
    "kind": "cavern",
    "selfMods": {
      "dmgBonus": 10,
      "cr": 10,
      "cd": 20
    },
    "notes": "虚数与ダメ+10%、デバフ敵へ会心率+10%・会心ダメ+20%"
  },
  {
    "id": "relic_113",
    "name": "宝命長存の蒔者",
    "kind": "cavern",
    "selfMods": {
      "hpPct": 12,
      "cr": 16
    },
    "notes": "HP+12%、HP消費で会心率+16%"
  },
  {
    "id": "relic_118",
    "name": "夢を弄ぶ時計屋",
    "kind": "cavern",
    "selfMods": {
      "be": 16
    },
    "teamBuffs": {
      "be": 30
    },
    "notes": "撃破特攻+16%、必殺で味方撃破特攻+30%"
  },
  {
    "id": "relic_120",
    "name": "風雲を薙ぎ払う勇烈",
    "kind": "cavern",
    "selfMods": {
      "atkPct": 12,
      "cr": 6,
      "categoryDmgBonus": {
        "ultimate": 36
      }
    },
    "notes": "攻撃+12%、会心率+6%、追撃後必殺与ダメ+36%"
  },
  {
    "id": "relic_135",
    "name": "夢守る忠誠の女皇親衛隊",
    "kind": "cavern",
    "selfMods": {
      "spdPct": 6,
      "defIgnore": 15,
      "be": 45
    },
    "notes": "2pc: 速度+6% / 4pc: 逆撃破防御無視15%、逆撃破後撃破特攻+45%(2T)"
  },
  {
    "id": "relic_136",
    "name": "罪に口づけるデーモンハンター",
    "kind": "cavern",
    "selfMods": {
      "cr": 8,
      "spdPct": 8
    },
    "teamBuffs": {
      "cd": 18
    },
    "notes": "2pc: 会心率+8% / 4pc: 終焉固有軌跡で速度+8%、味方全体会心ダメ+10%(巡唱中+18%)"
  },
  {
    "id": "planar_301",
    "name": "宇宙封印ステーション",
    "kind": "planar",
    "selfMods": {
      "atkPct": 24
    },
    "notes": "攻撃+24%（速度120以上）"
  },
  {
    "id": "planar_302",
    "name": "老いぬ者の仙舟",
    "kind": "planar",
    "selfMods": {
      "hpPct": 12
    },
    "teamBuffs": {
      "atkPct": 8
    },
    "notes": "HP+12%、味方全体攻撃+8%"
  },
  {
    "id": "planar_303",
    "name": "汎銀河商事会社",
    "kind": "planar",
    "selfMods": {
      "ehr": 10,
      "atkPct": 25
    },
    "notes": "効果命中+10%、命中の25%分攻撃UP"
  },
  {
    "id": "planar_304",
    "name": "建創者のベロブルグ",
    "kind": "planar",
    "selfMods": {
      "defPct": 30
    },
    "notes": "防御+15%（命中50%以上で+15%）"
  },
  {
    "id": "planar_305",
    "name": "天体階差機関",
    "kind": "planar",
    "selfMods": {
      "cd": 16
    },
    "notes": "会心ダメ+16%"
  },
  {
    "id": "planar_306",
    "name": "自転が止まったサルソット",
    "kind": "planar",
    "selfMods": {
      "cr": 8,
      "categoryDmgBonus": {
        "ultimate": 15,
        "fua": 15
      }
    },
    "notes": "会心率+8%、必殺・追撃与ダメ+15%"
  },
  {
    "id": "planar_307",
    "name": "盗賊公国タリア",
    "kind": "planar",
    "selfMods": {
      "be": 36
    },
    "notes": "撃破特攻+36%（速度145以上）"
  },
  {
    "id": "planar_309",
    "name": "星々の競技場",
    "kind": "planar",
    "selfMods": {
      "cr": 8,
      "categoryDmgBonus": {
        "basic": 20,
        "skill": 20
      }
    },
    "notes": "会心率+8%、通常・スキル与ダメ+20%"
  },
  {
    "id": "planar_311",
    "name": "蒼穹戦線グラモス",
    "kind": "planar",
    "selfMods": {
      "atkPct": 12,
      "dmgBonus": 18
    },
    "notes": "攻撃+12%、速度160以上で与ダメ+18%"
  },
  {
    "id": "planar_312",
    "name": "夢の地ピノコニー",
    "kind": "planar",
    "selfMods": {
      "err": 5
    },
    "teamBuffs": {
      "dmgBonus": 10
    },
    "notes": "EP効率+5%、同属性味方与ダメ+10%"
  },
  {
    "id": "planar_313",
    "name": "荒涼の惑星ツガンニヤ",
    "kind": "planar",
    "selfMods": {
      "cr": 4,
      "cd": 40
    },
    "notes": "会心率+4%、敵撃破累積で会心ダメ+40%"
  },
  {
    "id": "planar_315",
    "name": "奔狼の都藍王朝",
    "kind": "planar",
    "selfMods": {
      "cd": 25,
      "categoryDmgBonus": {
        "fua": 25
      }
    },
    "notes": "追撃与ダメ最大+25%、会心ダメ+25%"
  }
];
