import type { CharacterDef } from "../../types/sim";

// Auto-synced from nanoka.cc v4.8.51 + wikiwiki.jp/star-rail reference
export const ROSTER_C: CharacterDef[] = [
  {
    "id": "trailblazer_finality",
    "name": "開拓者・終焉",
    "element": "wind",
    "path": "finality",
    "rarity": 5,
    "releaseOrder": 360,
    "archetype": "supportSpd",
    "base": {
      "hp": 1009,
      "atk": 543,
      "def": 582,
      "spd": 106,
      "maxEp": 110
    },
    "traceSpd": 9,
    "targetSpd": 160.1,
    "defaultMains": {
      "body": "cd",
      "feet": "spd",
      "orb": "hpPct",
      "rope": "err"
    },
    "defaultAI": "spPositive",
    "selfMods": {
      "cr": 20,
      "cd": 40
    },
    "teamBuffs": {
      "dmgBonus": 36,
      "resPen": 15
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "分秒を争う刹那",
      "category": "basic",
      "scaleStat": "atk",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "逆転！時を決める瞬間",
      "category": "skill",
      "scaleStat": "atk",
      "multiplier": 2,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "分岐点を開拓する可能性は無限大",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 2,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0
    }
  },
  {
    "id": "trailblazer_elation",
    "name": "開拓者・愉悦",
    "element": "lightning",
    "path": "elation",
    "rarity": 5,
    "releaseOrder": 330,
    "archetype": "elationAtk",
    "base": {
      "hp": 1087,
      "atk": 466,
      "def": 631,
      "spd": 106,
      "maxEp": 160
    },
    "targetSpd": 160.1,
    "defaultMains": {
      "body": "cr",
      "feet": "spd",
      "orb": "elemDmg",
      "rope": "atkPct"
    },
    "defaultAI": "spPositive",
    "selfMods": {
      "cr": 20,
      "cd": 50,
      "elationPower": 45
    },
    "teamBuffs": {
      "elationPower": 30,
      "cd": 24
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "これぞ応援",
      "category": "basic",
      "scaleStat": "elation",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "風が騒がしい",
      "category": "skill",
      "scaleStat": "elation",
      "multiplier": 0.6,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "飛べ、開拓と共に！",
      "category": "ultimate",
      "scaleStat": "elation",
      "multiplier": 0.5,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0
    },
    "elationSpec": {
      "baseElationPower": 55,
      "elationCoeff": 1.4,
      "laughAvg": 14,
      "ahaTimeMultiplier": 3
    }
  },
  {
    "id": "trailblazer_remembrance",
    "name": "開拓者・記憶",
    "element": "ice",
    "path": "remembrance",
    "rarity": 5,
    "releaseOrder": 300,
    "archetype": "supportSpd",
    "base": {
      "hp": 1048,
      "atk": 543,
      "def": 631,
      "spd": 103,
      "maxEp": 160
    },
    "targetSpd": 165,
    "defaultMains": {
      "body": "cd",
      "feet": "spd",
      "orb": "hpPct",
      "rope": "err"
    },
    "defaultAI": "spPositive",
    "selfMods": {
      "cd": 37.3
    },
    "carryBuffs": {
      "trueDmgMult": 36,
      "cr": 10,
      "cd": 36
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "お任せあれ！",
      "category": "basic",
      "scaleStat": "atk",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "ミュリオンに決めた！",
      "category": "skill",
      "scaleStat": "atk",
      "multiplier": 0.6,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "やっちゃえミュリオン！",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 2.4,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0
    },
    "fua": {
      "trigger": "periodicAv",
      "periodicAv": 75,
      "spec": {
        "label": "ミュリオン応援(100%前進)",
        "category": "memo",
        "scaleStat": "atk",
        "multiplier": 1.5,
        "aoe": true,
        "toughness": 10,
        "epGain": 10,
        "spDelta": 0,
        "actionAdvanceTarget": 100
      }
    }
  },
  {
    "id": "trailblazer_harmony",
    "name": "開拓者・調和",
    "element": "imaginary",
    "path": "harmony",
    "rarity": 5,
    "releaseOrder": 270,
    "archetype": "superBreak",
    "base": {
      "hp": 1087,
      "atk": 446,
      "def": 679,
      "spd": 105,
      "maxEp": 140
    },
    "targetSpd": 160.1,
    "defaultMains": {
      "body": "atkPct",
      "feet": "spd",
      "orb": "atkPct",
      "rope": "be"
    },
    "defaultAI": "spPositive",
    "selfMods": {
      "be": 37.3
    },
    "teamBuffs": {
      "be": 60,
      "superBreakMult": 120
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "揺らめく礼儀",
      "category": "basic",
      "scaleStat": "atk",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "間奏曲が降らす雨",
      "category": "skill",
      "scaleStat": "atk",
      "multiplier": 0.5,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "賑やかなパレード",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 3,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0
    }
  },
  {
    "id": "trailblazer_preservation",
    "name": "開拓者・存護",
    "element": "fire",
    "path": "preservation",
    "rarity": 5,
    "releaseOrder": 240,
    "archetype": "critDef",
    "base": {
      "hp": 1242,
      "atk": 602,
      "def": 606,
      "spd": 95,
      "maxEp": 120
    },
    "targetSpd": 160.1,
    "defaultMains": {
      "body": "defPct",
      "feet": "spd",
      "orb": "defPct",
      "rope": "defPct"
    },
    "defaultAI": "spPositive",
    "selfMods": {
      "hpPct": 18
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "堅氷を貫く烈火",
      "category": "basic",
      "scaleStat": "def",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "不滅のアンバー",
      "category": "skill",
      "scaleStat": "def",
      "multiplier": 0.5,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "陥陣無帰の炎槍",
      "category": "ultimate",
      "scaleStat": "def",
      "multiplier": 1,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0
    }
  },
  {
    "id": "trailblazer_destruction",
    "name": "開拓者・壊滅",
    "element": "physical",
    "path": "destruction",
    "rarity": 5,
    "releaseOrder": 210,
    "archetype": "critAtk",
    "base": {
      "hp": 1203,
      "atk": 621,
      "def": 461,
      "spd": 100,
      "maxEp": 120
    },
    "targetSpd": 135,
    "defaultMains": {
      "body": "cr",
      "feet": "spd",
      "orb": "elemDmg",
      "rope": "atkPct"
    },
    "defaultAI": "alwaysSkill",
    "selfMods": {
      "cr": 12,
      "cd": 24,
      "atkPct": 18
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "サヨナラ安打",
      "category": "basic",
      "scaleStat": "atk",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "安息ホームラン",
      "category": "skill",
      "scaleStat": "atk",
      "multiplier": 1.25,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "スターダストエース",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 4.5,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0
    }
  },
  {
    "id": "nakushibito",
    "name": "ナクシビト",
    "element": "physical",
    "path": "harmony",
    "rarity": 5,
    "releaseOrder": 450,
    "archetype": "supportSpd",
    "base": {
      "hp": 1164,
      "atk": 621,
      "def": 485,
      "spd": 102,
      "maxEp": 220
    },
    "traceSpd": 5,
    "targetSpd": 160.1,
    "defaultMains": {
      "body": "cd",
      "feet": "spd",
      "orb": "hpPct",
      "rope": "err"
    },
    "defaultAI": "buffMaintain",
    "selfMods": {
      "atkPct": 30,
      "cd": 40
    },
    "teamBuffs": {
      "dmgBonus": 45,
      "cd": 50,
      "resPen": 20
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "大波へ竿を投げよう",
      "category": "basic",
      "scaleStat": "atk",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "僕のために灯台を",
      "category": "skill",
      "scaleStat": "atk",
      "multiplier": 2,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "新時代は、君のために轟く！",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 0.25,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0
    }
  },
  {
    "id": "firefly_phosphor",
    "name": "ホタル・燐光",
    "element": "fire",
    "path": "finality",
    "rarity": 5,
    "releaseOrder": 450,
    "archetype": "critAtk",
    "base": {
      "hp": 1009,
      "atk": 524,
      "def": 631,
      "spd": 105,
      "maxEp": 100
    },
    "traceSpd": 5,
    "targetSpd": 160.1,
    "defaultMains": {
      "body": "cr",
      "feet": "spd",
      "orb": "elemDmg",
      "rope": "atkPct"
    },
    "defaultAI": "alwaysSkill",
    "selfMods": {
      "cr": 24,
      "cd": 70,
      "atkPct": 45,
      "dmgBonus": 65,
      "defIgnore": 20
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "驟雨のごとき剣撃",
      "category": "basic",
      "scaleStat": "atk",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "指先で灯す星河",
      "category": "skill",
      "scaleStat": "atk",
      "multiplier": 4.5,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "恐れなき魂よ、共に飛ぼう",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 6.5,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0
    }
  },
  {
    "id": "astra_yao",
    "name": "アストラ・ヤオ",
    "element": "quantum",
    "path": "harmony",
    "rarity": 5,
    "releaseOrder": 433,
    "archetype": "supportAtk",
    "base": {
      "hp": 1242,
      "atk": 660,
      "def": 461,
      "spd": 99,
      "maxEp": 240
    },
    "traceSpd": 5,
    "targetSpd": 180,
    "defaultMains": {
      "body": "atkPct",
      "feet": "spd",
      "orb": "atkPct",
      "rope": "err"
    },
    "defaultAI": "buffMaintain",
    "selfMods": {
      "atkPct": 60,
      "cr": 24,
      "cd": 60
    },
    "teamBuffs": {
      "atkFlat": 1380,
      "dmgBonus": 45,
      "cd": 45
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "ステップ、弾む音色",
      "category": "basic",
      "scaleStat": "atk",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "貴方のために耀く七色の光",
      "category": "skill",
      "scaleStat": "atk",
      "multiplier": 2,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "星夜のアンコール",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 3.2,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0
    },
    "additionalPerAllyAction": {
      "label": "付加ダメ",
      "category": "additional",
      "scaleStat": "atk",
      "multiplier": 0.9,
      "toughness": 0,
      "epGain": 5,
      "spDelta": 0
    }
  },
  {
    "id": "ellen",
    "name": "エレン",
    "element": "ice",
    "path": "destruction",
    "rarity": 5,
    "releaseOrder": 433,
    "archetype": "critAtk",
    "base": {
      "hp": 1203,
      "atk": 757,
      "def": 534,
      "spd": 96,
      "maxEp": 240
    },
    "traceSpd": 5,
    "targetSpd": 162,
    "defaultMains": {
      "body": "cr",
      "feet": "spd",
      "orb": "elemDmg",
      "rope": "atkPct"
    },
    "defaultAI": "alwaysSkill",
    "selfMods": {
      "cr": 28,
      "cd": 90,
      "atkPct": 60,
      "dmgBonus": 70
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "鋭牙剪定法",
      "category": "basic",
      "scaleStat": "atk",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "ブリザードスペシャル",
      "category": "skill",
      "scaleStat": "atk",
      "multiplier": 4.2,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "enhancedSkill": {
      "label": "強化スキル",
      "category": "enhancedSkill",
      "scaleStat": "atk",
      "multiplier": 6.8,
      "blastRatio": 0.5,
      "toughness": 30,
      "epGain": 20,
      "spDelta": -1
    },
    "ultimate": {
      "label": "いらっしゃいませ、氷河期へ",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 7.5,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0
    },
    "fua": {
      "trigger": "periodicAv",
      "periodicAv": 50,
      "spec": {
        "label": "ガブットボンプ",
        "category": "fua",
        "scaleStat": "atk",
        "multiplier": 2.6,
        "aoe": true,
        "toughness": 15,
        "epGain": 10,
        "spDelta": 0
      }
    },
    "enhancedChargesOnUlt": 3
  },
  {
    "id": "cipher",
    "name": "サフェル",
    "element": "quantum",
    "path": "nihility",
    "rarity": 5,
    "releaseOrder": 402,
    "archetype": "critAtk",
    "base": {
      "hp": 931,
      "atk": 640,
      "def": 509,
      "spd": 106,
      "maxEp": 130
    },
    "traceSpd": 14,
    "targetSpd": 170,
    "defaultMains": {
      "body": "cr",
      "feet": "spd",
      "orb": "elemDmg",
      "rope": "atkPct"
    },
    "defaultAI": "spPositive",
    "selfMods": {
      "cr": 50,
      "cd": 60,
      "spdPct": 12
    },
    "teamBuffs": {
      "vuln": 40,
      "trueDmgMult": 24
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "おっと！魚は逃がさないよ",
      "category": "basic",
      "scaleStat": "atk",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "へへっ！お宝いただき～！",
      "category": "skill",
      "scaleStat": "atk",
      "multiplier": 2,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "怪盗ニャンコ、参上！",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 1.2,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0
    },
    "fua": {
      "trigger": "everyNActions",
      "everyN": 2,
      "spec": {
        "label": "追加攻撃",
        "category": "fua",
        "scaleStat": "atk",
        "multiplier": 1.8,
        "toughness": 15,
        "epGain": 10,
        "spDelta": 0
      }
    }
  },
  {
    "id": "rappa",
    "name": "乱破",
    "element": "imaginary",
    "path": "erudition",
    "rarity": 5,
    "releaseOrder": 376,
    "archetype": "superBreak",
    "base": {
      "hp": 1087,
      "atk": 718,
      "def": 461,
      "spd": 96,
      "maxEp": 140
    },
    "traceSpd": 9,
    "targetSpd": 160.1,
    "defaultMains": {
      "body": "atkPct",
      "feet": "spd",
      "orb": "atkPct",
      "rope": "be"
    },
    "defaultAI": "alwaysSkill",
    "selfMods": {
      "be": 40,
      "atkPct": 28,
      "breakEff": 50,
      "superBreakMult": 60
    },
    "teamBuffs": {
      "vuln": 10
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "忍法・七転八起",
      "category": "basic",
      "scaleStat": "atk",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "忍切・初志貫徹",
      "category": "skill",
      "scaleStat": "atk",
      "multiplier": 1.2,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "忍道・極・愛死天流",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 0.5,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0
    },
    "enhancedChargesOnUlt": 3
  },
  {
    "id": "boothill",
    "name": "ブートヒル",
    "element": "physical",
    "path": "hunt",
    "rarity": 5,
    "releaseOrder": 376,
    "archetype": "superBreak",
    "base": {
      "hp": 1203,
      "atk": 621,
      "def": 437,
      "spd": 107,
      "maxEp": 115
    },
    "targetSpd": 160.1,
    "defaultMains": {
      "body": "atkPct",
      "feet": "spd",
      "orb": "atkPct",
      "rope": "be"
    },
    "defaultAI": "alwaysSkill",
    "selfMods": {
      "be": 77.3,
      "cr": 30,
      "cd": 150,
      "breakEff": 50
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "スパーズ・クラッシュ",
      "category": "basic",
      "scaleStat": "atk",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "熱砂のタンゴ",
      "category": "skill",
      "scaleStat": "atk",
      "multiplier": 2.2,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "enhancedSkill": {
      "label": "強化スキル",
      "category": "enhancedSkill",
      "scaleStat": "atk",
      "multiplier": 4.5,
      "blastRatio": 0.5,
      "toughness": 30,
      "epGain": 20,
      "spDelta": -1
    },
    "ultimate": {
      "label": "ダストデビル・ダンサー",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 4,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0
    }
  },
  {
    "id": "jade",
    "name": "ジェイド",
    "element": "quantum",
    "path": "erudition",
    "rarity": 5,
    "releaseOrder": 375,
    "archetype": "critAtk",
    "base": {
      "hp": 1087,
      "atk": 660,
      "def": 509,
      "spd": 103,
      "maxEp": 140
    },
    "targetSpd": 105,
    "defaultMains": {
      "body": "cr",
      "feet": "spd",
      "orb": "elemDmg",
      "rope": "atkPct"
    },
    "defaultAI": "buffMaintain",
    "selfMods": {
      "cd": 120,
      "atkPct": 18
    },
    "carryBuffs": {
      "spdFlat": 30
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "むしり取る鞭打ち",
      "category": "basic",
      "scaleStat": "atk",
      "multiplier": 0.9,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "ほしいままに呑み込む買収",
      "category": "skill",
      "scaleStat": "atk",
      "multiplier": 2,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "欲望の淵での地獄の契り",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 0.8,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0
    },
    "fua": {
      "trigger": "everyNActions",
      "everyN": 2,
      "spec": {
        "label": "追加攻撃",
        "category": "fua",
        "scaleStat": "atk",
        "multiplier": 1.6,
        "aoe": true,
        "toughness": 15,
        "epGain": 10,
        "spDelta": 0
      }
    }
  },
  {
    "id": "misha",
    "name": "ミーシャ",
    "element": "ice",
    "path": "destruction",
    "rarity": 4,
    "releaseOrder": 375,
    "archetype": "critAtk",
    "base": {
      "hp": 1270,
      "atk": 600,
      "def": 397,
      "spd": 96,
      "maxEp": 100
    },
    "targetSpd": 135,
    "defaultMains": {
      "body": "cr",
      "feet": "spd",
      "orb": "elemDmg",
      "rope": "atkPct"
    },
    "defaultAI": "alwaysSkill",
    "selfMods": {
      "cr": 12,
      "cd": 24,
      "atkPct": 18
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "ど…退いてくださーい！",
      "category": "basic",
      "scaleStat": "atk",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "ル…ルームサービスです！",
      "category": "skill",
      "scaleStat": "atk",
      "multiplier": 2,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "ち…遅刻する！",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 3,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0
    }
  },
  {
    "id": "robin",
    "name": "ロビン",
    "element": "physical",
    "path": "harmony",
    "rarity": 5,
    "releaseOrder": 374,
    "archetype": "supportAtk",
    "base": {
      "hp": 1281,
      "atk": 640,
      "def": 485,
      "spd": 102,
      "maxEp": 160
    },
    "traceSpd": 5,
    "targetSpd": 121,
    "defaultMains": {
      "body": "atkPct",
      "feet": "spd",
      "orb": "atkPct",
      "rope": "err"
    },
    "defaultAI": "buffMaintain",
    "selfMods": {
      "atkPct": 28,
      "hpPct": 18
    },
    "teamBuffs": {
      "atkFlat": 1200,
      "dmgBonus": 50,
      "cd": 20
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "羽ばたくホワイトノイズ",
      "category": "basic",
      "scaleStat": "atk",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "飛翔のアリア",
      "category": "skill",
      "scaleStat": "atk",
      "multiplier": 0.5,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "千の音で、群星にフーガを",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 3.2,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0,
      "actionAdvanceParty": 100
    },
    "additionalPerAllyAction": {
      "label": "協奏付加ダメ",
      "category": "additional",
      "scaleStat": "atk",
      "multiplier": 1.2,
      "toughness": 0,
      "epGain": 2,
      "spDelta": 0,
      "extraCr": 100,
      "extraCd": 100
    }
  },
  {
    "id": "dr_ratio",
    "name": "Dr.レイシオ",
    "element": "imaginary",
    "path": "hunt",
    "rarity": 5,
    "releaseOrder": 373,
    "archetype": "critAtk",
    "base": {
      "hp": 1048,
      "atk": 776,
      "def": 461,
      "spd": 103,
      "maxEp": 140
    },
    "targetSpd": 135,
    "defaultMains": {
      "body": "cr",
      "feet": "spd",
      "orb": "elemDmg",
      "rope": "atkPct"
    },
    "defaultAI": "alwaysSkill",
    "selfMods": {
      "cr": 15,
      "cd": 30,
      "dmgBonus": 50
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "知識は力なり",
      "category": "basic",
      "scaleStat": "atk",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "産婆術",
      "category": "skill",
      "scaleStat": "atk",
      "multiplier": 1.5,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "三段階のパラドックス",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 2.4,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0
    },
    "fua": {
      "trigger": "onOwnTurn",
      "spec": {
        "label": "追加攻撃(チョーク)",
        "category": "fua",
        "scaleStat": "atk",
        "multiplier": 2.7,
        "toughness": 10,
        "epGain": 5,
        "spDelta": 0
      }
    }
  },
  {
    "id": "aventurine",
    "name": "アベンチュリン",
    "element": "imaginary",
    "path": "preservation",
    "rarity": 5,
    "releaseOrder": 373,
    "archetype": "critDef",
    "base": {
      "hp": 1203,
      "atk": 446,
      "def": 655,
      "spd": 106,
      "maxEp": 110
    },
    "targetSpd": 135,
    "defaultMains": {
      "body": "defPct",
      "feet": "spd",
      "orb": "defPct",
      "rope": "defPct"
    },
    "defaultAI": "spPositive",
    "selfMods": {
      "defPct": 35,
      "cr": 48
    },
    "teamBuffs": {
      "cd": 15
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "ストレートべット",
      "category": "basic",
      "scaleStat": "def",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "繁栄の基石",
      "category": "skill",
      "scaleStat": "def",
      "multiplier": 2,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "ロード・オブ・ルーレット",
      "category": "ultimate",
      "scaleStat": "def",
      "multiplier": 7,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0
    },
    "fua": {
      "trigger": "everyNActions",
      "everyN": 3,
      "spec": {
        "label": "追加攻撃(チップ)",
        "category": "fua",
        "scaleStat": "def",
        "multiplier": 1.75,
        "aoe": true,
        "toughness": 15,
        "epGain": 7,
        "spDelta": 0
      }
    }
  },
  {
    "id": "ruan_mei",
    "name": "ルアン・メェイ",
    "element": "ice",
    "path": "harmony",
    "rarity": 5,
    "releaseOrder": 372,
    "archetype": "supportSpd",
    "base": {
      "hp": 1087,
      "atk": 660,
      "def": 485,
      "spd": 104,
      "maxEp": 130
    },
    "traceSpd": 5,
    "targetSpd": 160.1,
    "defaultMains": {
      "body": "cd",
      "feet": "spd",
      "orb": "hpPct",
      "rope": "err"
    },
    "defaultAI": "buffMaintain",
    "selfMods": {
      "be": 57.3,
      "defPct": 22.5
    },
    "teamBuffs": {
      "dmgBonus": 68,
      "resPen": 25,
      "breakEff": 50,
      "be": 20,
      "spdPct": 10
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "幽蘭の調べ",
      "category": "basic",
      "scaleStat": "atk",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "緩く捻りて",
      "category": "skill",
      "scaleStat": "atk",
      "multiplier": 0.32,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "花に濡れても雫は払わず",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 0.25,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0
    }
  },
  {
    "id": "argenti",
    "name": "アルジェンティ",
    "element": "physical",
    "path": "erudition",
    "rarity": 5,
    "releaseOrder": 372,
    "archetype": "critAtk",
    "base": {
      "hp": 1048,
      "atk": 737,
      "def": 364,
      "spd": 103,
      "maxEp": 180
    },
    "targetSpd": 135,
    "defaultMains": {
      "body": "cr",
      "feet": "spd",
      "orb": "elemDmg",
      "rope": "atkPct"
    },
    "defaultAI": "alwaysSkill",
    "selfMods": {
      "cr": 25,
      "atkPct": 28
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "刹那の芬芳",
      "category": "basic",
      "scaleStat": "atk",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "公正、ここに咲き誇る",
      "category": "skill",
      "scaleStat": "atk",
      "multiplier": 1.2,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "花園にて捧げる美の際限",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 5.5,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0
    }
  },
  {
    "id": "gallagher",
    "name": "ギャラガー",
    "element": "fire",
    "path": "abundance",
    "rarity": 4,
    "releaseOrder": 372,
    "archetype": "superBreak",
    "base": {
      "hp": 1305,
      "atk": 529,
      "def": 441,
      "spd": 98,
      "maxEp": 110
    },
    "targetSpd": 160.1,
    "defaultMains": {
      "body": "atkPct",
      "feet": "spd",
      "orb": "atkPct",
      "rope": "be"
    },
    "defaultAI": "alwaysBasic",
    "selfMods": {
      "be": 50
    },
    "teamBuffs": {
      "vuln": 13.2
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "持ち込み料",
      "category": "basic",
      "scaleStat": "atk",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "特製ドリンク",
      "category": "skill",
      "scaleStat": "atk",
      "multiplier": 2,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "シャンパン・マナー",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 1.5,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0,
      "actionAdvanceSelf": 100
    }
  },
  {
    "id": "march7th_hunt",
    "name": "三月なのか・巡狩",
    "element": "imaginary",
    "path": "hunt",
    "rarity": 4,
    "releaseOrder": 350,
    "archetype": "critAtk",
    "base": {
      "hp": 1058,
      "atk": 564,
      "def": 441,
      "spd": 102,
      "maxEp": 110
    },
    "targetSpd": 135,
    "defaultMains": {
      "body": "cr",
      "feet": "spd",
      "orb": "elemDmg",
      "rope": "atkPct"
    },
    "defaultAI": "alwaysBasic",
    "selfMods": {
      "atkPct": 28,
      "cd": 60
    },
    "carryBuffs": {
      "spdPct": 10.8,
      "cd": 60
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "妖魔を祓う瑠璃剣",
      "category": "basic",
      "scaleStat": "atk",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "師匠、お茶をどうぞ！",
      "category": "skill",
      "scaleStat": "atk",
      "multiplier": 2,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "蓋世の傑物、三月なのか",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 2.4,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0
    },
    "fua": {
      "trigger": "everyNActions",
      "everyN": 2,
      "spec": {
        "label": "追加攻撃",
        "category": "fua",
        "scaleStat": "atk",
        "multiplier": 1.2,
        "toughness": 10,
        "epGain": 5,
        "spDelta": 0
      }
    }
  },
  {
    "id": "moze",
    "name": "モゼ",
    "element": "lightning",
    "path": "hunt",
    "rarity": 4,
    "releaseOrder": 349,
    "archetype": "critAtk",
    "base": {
      "hp": 811,
      "atk": 600,
      "def": 353,
      "spd": 111,
      "maxEp": 120
    },
    "targetSpd": 135,
    "defaultMains": {
      "body": "cr",
      "feet": "spd",
      "orb": "elemDmg",
      "rope": "atkPct"
    },
    "defaultAI": "spPositive",
    "selfMods": {
      "cd": 37.3,
      "atkPct": 18
    },
    "teamBuffs": {
      "categoryDmgBonus": {
        "fua": 25
      },
      "cd": 40
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "暗器",
      "category": "basic",
      "scaleStat": "atk",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "急襲する迅羽",
      "category": "skill",
      "scaleStat": "atk",
      "multiplier": 1.5,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "潜む刃、鋭い影",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 2.7,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0
    },
    "fua": {
      "trigger": "everyNActions",
      "everyN": 3,
      "spec": {
        "label": "追加攻撃",
        "category": "fua",
        "scaleStat": "atk",
        "multiplier": 1.6,
        "toughness": 10,
        "epGain": 10,
        "spDelta": 0
      }
    }
  },
  {
    "id": "yunli",
    "name": "雲璃",
    "element": "physical",
    "path": "destruction",
    "rarity": 5,
    "releaseOrder": 349,
    "archetype": "critAtk",
    "base": {
      "hp": 1358,
      "atk": 679,
      "def": 461,
      "spd": 94,
      "maxEp": 240
    },
    "targetSpd": 94,
    "defaultMains": {
      "body": "cr",
      "feet": "spd",
      "orb": "elemDmg",
      "rope": "atkPct"
    },
    "defaultAI": "alwaysSkill",
    "selfMods": {
      "atkPct": 30,
      "cd": 100
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "震天動地",
      "category": "basic",
      "scaleStat": "atk",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "天威煌々",
      "category": "skill",
      "scaleStat": "atk",
      "multiplier": 1.2,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "天を揺るがす大地の剣",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 2.2,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0
    },
    "fua": {
      "trigger": "onEnemyHit",
      "spec": {
        "label": "カウンター(看破・滅)",
        "category": "fua",
        "scaleStat": "atk",
        "multiplier": 4.2,
        "blastRatio": 0.5,
        "toughness": 20,
        "epGain": 15,
        "spDelta": 0
      }
    }
  },
  {
    "id": "feixiao",
    "name": "飛霄",
    "element": "wind",
    "path": "hunt",
    "rarity": 5,
    "releaseOrder": 349,
    "archetype": "critAtk",
    "base": {
      "hp": 1048,
      "atk": 602,
      "def": 388,
      "spd": 112,
      "maxEp": 120
    },
    "targetSpd": 135,
    "defaultMains": {
      "body": "cr",
      "feet": "spd",
      "orb": "elemDmg",
      "rope": "atkPct"
    },
    "defaultAI": "alwaysSkill",
    "selfMods": {
      "cr": 12,
      "cd": 36,
      "atkPct": 48,
      "dmgBonus": 60
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "閃裂",
      "category": "basic",
      "scaleStat": "atk",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "斧貫",
      "category": "skill",
      "scaleStat": "atk",
      "multiplier": 2,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "大荒滅破砕",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 7,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0
    },
    "fua": {
      "trigger": "everyNActions",
      "everyN": 2,
      "spec": {
        "label": "追加攻撃",
        "category": "fua",
        "scaleStat": "atk",
        "multiplier": 1.1,
        "toughness": 10,
        "epGain": 0,
        "spDelta": 0
      }
    },
    "specialUltStacks": 6,
    "gainStackOnAllyAction": 1
  },
  {
    "id": "jiaoqiu",
    "name": "椒丘",
    "element": "fire",
    "path": "nihility",
    "rarity": 5,
    "releaseOrder": 348,
    "archetype": "dot",
    "base": {
      "hp": 1358,
      "atk": 602,
      "def": 509,
      "spd": 98,
      "maxEp": 100
    },
    "traceSpd": 5,
    "targetSpd": 160.1,
    "defaultMains": {
      "body": "ehr",
      "feet": "spd",
      "orb": "elemDmg",
      "rope": "atkPct"
    },
    "defaultAI": "spPositive",
    "selfMods": {
      "ehr": 40,
      "atkPct": 140
    },
    "teamBuffs": {
      "vuln": 50
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "心火計",
      "category": "basic",
      "scaleStat": "atk",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "燎原奔襲",
      "category": "skill",
      "scaleStat": "atk",
      "multiplier": 1.5,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "炊陣妙法、詭正相生",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 1,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0
    },
    "dotSpec": {
      "label": "焼尽",
      "multiplier": 1.8,
      "stacks": 1
    }
  },
  {
    "id": "hanya",
    "name": "寒鴉",
    "element": "physical",
    "path": "harmony",
    "rarity": 4,
    "releaseOrder": 347,
    "archetype": "supportSpd",
    "base": {
      "hp": 917,
      "atk": 564,
      "def": 353,
      "spd": 110,
      "maxEp": 140
    },
    "traceSpd": 9,
    "targetSpd": 160.1,
    "defaultMains": {
      "body": "cd",
      "feet": "spd",
      "orb": "hpPct",
      "rope": "err"
    },
    "defaultAI": "spPositive",
    "selfMods": {
      "hpPct": 18
    },
    "teamBuffs": {
      "atkPct": 30,
      "dmgBonus": 24
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "冥兆天筆",
      "category": "basic",
      "scaleStat": "atk",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "生滅捕縛",
      "category": "skill",
      "scaleStat": "atk",
      "multiplier": 2.4,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "十王の勅令、遍く遵行せよ",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 0.6,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0
    }
  },
  {
    "id": "xueyi",
    "name": "雪衣",
    "element": "quantum",
    "path": "destruction",
    "rarity": 4,
    "releaseOrder": 347,
    "archetype": "critAtk",
    "base": {
      "hp": 1058,
      "atk": 600,
      "def": 397,
      "spd": 103,
      "maxEp": 120
    },
    "targetSpd": 135,
    "defaultMains": {
      "body": "cr",
      "feet": "spd",
      "orb": "elemDmg",
      "rope": "atkPct"
    },
    "defaultAI": "alwaysSkill",
    "selfMods": {
      "cr": 12,
      "cd": 24,
      "atkPct": 18
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "破魔錐",
      "category": "basic",
      "scaleStat": "atk",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "諸悪摂伏",
      "category": "skill",
      "scaleStat": "atk",
      "multiplier": 1.4,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "身を貫く天罰",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 2.5,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0
    }
  },
  {
    "id": "jingliu",
    "name": "鏡流",
    "element": "ice",
    "path": "destruction",
    "rarity": 5,
    "releaseOrder": 346,
    "archetype": "critHp",
    "base": {
      "hp": 1436,
      "atk": 679,
      "def": 485,
      "spd": 96,
      "maxEp": 140
    },
    "traceSpd": 9,
    "targetSpd": 135,
    "defaultMains": {
      "body": "cd",
      "feet": "spd",
      "orb": "hpPct",
      "rope": "hpPct"
    },
    "defaultAI": "alwaysSkill",
    "selfMods": {
      "cr": 50,
      "cd": 180,
      "hpPct": 28
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "流影穿",
      "category": "basic",
      "scaleStat": "hp",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "無罅の飛光",
      "category": "skill",
      "scaleStat": "hp",
      "multiplier": 2,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "曇華生滅、夢瀉す天河",
      "category": "ultimate",
      "scaleStat": "hp",
      "multiplier": 3,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0
    }
  },
  {
    "id": "bailu",
    "name": "白露",
    "element": "lightning",
    "path": "abundance",
    "rarity": 5,
    "releaseOrder": 346,
    "archetype": "supportHp",
    "base": {
      "hp": 1319,
      "atk": 563,
      "def": 485,
      "spd": 98,
      "maxEp": 100
    },
    "targetSpd": 160.1,
    "defaultMains": {
      "body": "heal",
      "feet": "spd",
      "orb": "hpPct",
      "rope": "err"
    },
    "defaultAI": "spPositive",
    "selfMods": {
      "hpPct": 18
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "望・聞・問…蹴！",
      "category": "basic",
      "scaleStat": "hp",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "雲吟乍然、零れる珠露",
      "category": "skill",
      "scaleStat": "hp",
      "multiplier": 2,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "雷鳴率いる躍渊の蛟龍",
      "category": "ultimate",
      "scaleStat": "hp",
      "multiplier": 3.2,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0
    }
  },
  {
    "id": "guinaifen",
    "name": "桂乃芬",
    "element": "fire",
    "path": "nihility",
    "rarity": 4,
    "releaseOrder": 346,
    "archetype": "dot",
    "base": {
      "hp": 882,
      "atk": 582,
      "def": 441,
      "spd": 106,
      "maxEp": 120
    },
    "targetSpd": 135,
    "defaultMains": {
      "body": "ehr",
      "feet": "spd",
      "orb": "elemDmg",
      "rope": "atkPct"
    },
    "defaultAI": "alwaysSkill",
    "selfMods": {
      "cr": 12,
      "cd": 24,
      "atkPct": 18
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "喝采満場",
      "category": "basic",
      "scaleStat": "atk",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "出だし好調",
      "category": "skill",
      "scaleStat": "atk",
      "multiplier": 1.2,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "十八番を披露するね",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 1.2,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0
    },
    "dotSpec": {
      "label": "持続ダメ",
      "multiplier": 2.2,
      "stacks": 1
    }
  },
  {
    "id": "yanqing",
    "name": "彦卿",
    "element": "ice",
    "path": "hunt",
    "rarity": 5,
    "releaseOrder": 345,
    "archetype": "critAtk",
    "base": {
      "hp": 893,
      "atk": 679,
      "def": 412,
      "spd": 109,
      "maxEp": 140
    },
    "targetSpd": 135,
    "defaultMains": {
      "body": "cr",
      "feet": "spd",
      "orb": "elemDmg",
      "rope": "atkPct"
    },
    "defaultAI": "alwaysSkill",
    "selfMods": {
      "cr": 12,
      "cd": 24,
      "atkPct": 18
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "寒光刺す霜鋒",
      "category": "basic",
      "scaleStat": "atk",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "三尺秋水",
      "category": "skill",
      "scaleStat": "atk",
      "multiplier": 2.2,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "快雨に戯れる燕",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 0.6,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0
    }
  },
  {
    "id": "fu_xuan",
    "name": "符玄",
    "element": "quantum",
    "path": "preservation",
    "rarity": 5,
    "releaseOrder": 345,
    "archetype": "supportHp",
    "base": {
      "hp": 1475,
      "atk": 466,
      "def": 606,
      "spd": 100,
      "maxEp": 135
    },
    "targetSpd": 135,
    "defaultMains": {
      "body": "heal",
      "feet": "spd",
      "orb": "hpPct",
      "rope": "err"
    },
    "defaultAI": "buffMaintain",
    "selfMods": {
      "hpPct": 24,
      "cr": 18.7
    },
    "teamBuffs": {
      "cr": 12,
      "hpPct": 6
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "始撃歳星",
      "category": "basic",
      "scaleStat": "hp",
      "multiplier": 0.5,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "太微の行棋、影示す霊台",
      "category": "skill",
      "scaleStat": "hp",
      "multiplier": 0.65,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "天律大衍、歴劫帰一",
      "category": "ultimate",
      "scaleStat": "hp",
      "multiplier": 1,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0
    }
  },
  {
    "id": "yukong",
    "name": "御空",
    "element": "imaginary",
    "path": "harmony",
    "rarity": 4,
    "releaseOrder": 345,
    "archetype": "supportSpd",
    "base": {
      "hp": 917,
      "atk": 600,
      "def": 375,
      "spd": 107,
      "maxEp": 130
    },
    "targetSpd": 160.1,
    "defaultMains": {
      "body": "cd",
      "feet": "spd",
      "orb": "hpPct",
      "rope": "err"
    },
    "defaultAI": "spPositive",
    "selfMods": {
      "hpPct": 18
    },
    "teamBuffs": {
      "atkPct": 30,
      "dmgBonus": 24
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "流鏑",
      "category": "basic",
      "scaleStat": "atk",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "天宮に鳴り響む弦",
      "category": "skill",
      "scaleStat": "atk",
      "multiplier": 2,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "貫雲箭",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 3.8,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0
    }
  },
  {
    "id": "sushang",
    "name": "素裳",
    "element": "physical",
    "path": "hunt",
    "rarity": 4,
    "releaseOrder": 345,
    "archetype": "critAtk",
    "base": {
      "hp": 917,
      "atk": 564,
      "def": 419,
      "spd": 107,
      "maxEp": 120
    },
    "targetSpd": 135,
    "defaultMains": {
      "body": "cr",
      "feet": "spd",
      "orb": "elemDmg",
      "rope": "atkPct"
    },
    "defaultAI": "alwaysSkill",
    "selfMods": {
      "cr": 12,
      "cd": 24,
      "atkPct": 18
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "雲騎剣経・月虹",
      "category": "basic",
      "scaleStat": "atk",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "雲騎剣経・山傾",
      "category": "skill",
      "scaleStat": "atk",
      "multiplier": 2.1,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "太虚形蘊・燭夜",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 3.2,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0
    }
  },
  {
    "id": "blade",
    "name": "刃",
    "element": "wind",
    "path": "destruction",
    "rarity": 5,
    "releaseOrder": 344,
    "archetype": "critHp",
    "base": {
      "hp": 1358,
      "atk": 543,
      "def": 485,
      "spd": 97,
      "maxEp": 130
    },
    "targetSpd": 135,
    "defaultMains": {
      "body": "cd",
      "feet": "spd",
      "orb": "hpPct",
      "rope": "hpPct"
    },
    "defaultAI": "alwaysSkill",
    "selfMods": {
      "cr": 12,
      "hpPct": 28,
      "dmgBonus": 40
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "支離剣",
      "category": "basic",
      "scaleStat": "hp",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "地獄変",
      "category": "skill",
      "scaleStat": "hp",
      "multiplier": 0.3,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "大辟万死",
      "category": "ultimate",
      "scaleStat": "hp",
      "multiplier": 0.4,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0
    },
    "fua": {
      "trigger": "everyNActions",
      "everyN": 3,
      "spec": {
        "label": "追加攻撃",
        "category": "fua",
        "scaleStat": "hp",
        "multiplier": 1.3,
        "aoe": true,
        "toughness": 15,
        "epGain": 10,
        "spDelta": 0
      }
    }
  },
  {
    "id": "luocha",
    "name": "羅刹",
    "element": "imaginary",
    "path": "abundance",
    "rarity": 5,
    "releaseOrder": 344,
    "archetype": "supportHp",
    "base": {
      "hp": 1281,
      "atk": 757,
      "def": 364,
      "spd": 101,
      "maxEp": 100
    },
    "targetSpd": 160.1,
    "defaultMains": {
      "body": "heal",
      "feet": "spd",
      "orb": "hpPct",
      "rope": "err"
    },
    "defaultAI": "spPositive",
    "selfMods": {
      "hpPct": 18
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "黒淵の棘",
      "category": "basic",
      "scaleStat": "hp",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "白花の祈望",
      "category": "skill",
      "scaleStat": "hp",
      "multiplier": 0.6,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "帰葬の成就",
      "category": "ultimate",
      "scaleStat": "hp",
      "multiplier": 2,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0
    }
  },
  {
    "id": "tingyun",
    "name": "停雲",
    "element": "lightning",
    "path": "harmony",
    "rarity": 4,
    "releaseOrder": 343,
    "archetype": "supportAtk",
    "base": {
      "hp": 847,
      "atk": 529,
      "def": 397,
      "spd": 112,
      "maxEp": 130
    },
    "targetSpd": 165,
    "defaultMains": {
      "body": "atkPct",
      "feet": "spd",
      "orb": "atkPct",
      "rope": "err"
    },
    "defaultAI": "buffMaintain",
    "selfMods": {
      "atkPct": 28
    },
    "teamBuffs": {
      "atkPct": 30,
      "dmgBonus": 24
    },
    "carryBuffs": {
      "atkFlat": 650,
      "dmgBonus": 50
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "逐客令",
      "category": "basic",
      "scaleStat": "atk",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "祥音和韻",
      "category": "skill",
      "scaleStat": "atk",
      "multiplier": 0.4,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "慶雲光覆儀祷",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 3.2,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0,
      "energyToTarget": 50
    }
  },
  {
    "id": "qingque",
    "name": "青雀",
    "element": "quantum",
    "path": "erudition",
    "rarity": 4,
    "releaseOrder": 343,
    "archetype": "critAtk",
    "base": {
      "hp": 1023,
      "atk": 653,
      "def": 441,
      "spd": 98,
      "maxEp": 140
    },
    "targetSpd": 135,
    "defaultMains": {
      "body": "cr",
      "feet": "spd",
      "orb": "elemDmg",
      "rope": "atkPct"
    },
    "defaultAI": "alwaysSkill",
    "selfMods": {
      "cr": 12,
      "cd": 24,
      "atkPct": 18
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "門前清",
      "category": "basic",
      "scaleStat": "atk",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "海底撈月",
      "category": "skill",
      "scaleStat": "atk",
      "multiplier": 2,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "幺魚暗カン？アガリ！",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 2,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0
    }
  },
  {
    "id": "topaz",
    "name": "トパーズ&カブ",
    "element": "fire",
    "path": "hunt",
    "rarity": 5,
    "releaseOrder": 318,
    "archetype": "critAtk",
    "base": {
      "hp": 931,
      "atk": 621,
      "def": 412,
      "spd": 110,
      "maxEp": 130
    },
    "targetSpd": 135,
    "defaultMains": {
      "body": "cr",
      "feet": "spd",
      "orb": "elemDmg",
      "rope": "atkPct"
    },
    "defaultAI": "spPositive",
    "selfMods": {
      "cr": 12,
      "dmgBonus": 22.4
    },
    "teamBuffs": {
      "categoryDmgBonus": {
        "fua": 50
      }
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "赤字…",
      "category": "basic",
      "scaleStat": "atk",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "支払困難？",
      "category": "skill",
      "scaleStat": "atk",
      "multiplier": 1.5,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "赤字を黒字に！",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 1.5,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0
    },
    "fua": {
      "trigger": "everyNActions",
      "everyN": 2,
      "spec": {
        "label": "カブ追加攻撃",
        "category": "fua",
        "scaleStat": "atk",
        "multiplier": 2.25,
        "toughness": 20,
        "epGain": 10,
        "spDelta": 0
      }
    }
  },
  {
    "id": "luka",
    "name": "ルカ",
    "element": "physical",
    "path": "nihility",
    "rarity": 4,
    "releaseOrder": 317,
    "archetype": "dot",
    "base": {
      "hp": 917,
      "atk": 582,
      "def": 485,
      "spd": 103,
      "maxEp": 130
    },
    "targetSpd": 135,
    "defaultMains": {
      "body": "ehr",
      "feet": "spd",
      "orb": "elemDmg",
      "rope": "atkPct"
    },
    "defaultAI": "alwaysSkill",
    "selfMods": {
      "cr": 12,
      "cd": 24,
      "atkPct": 18
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "裂地拳",
      "category": "basic",
      "scaleStat": "atk",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "裂創拳",
      "category": "skill",
      "scaleStat": "atk",
      "multiplier": 1.2,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "勝利の一撃",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 3.3,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0
    },
    "dotSpec": {
      "label": "持続ダメ",
      "multiplier": 2.2,
      "stacks": 1
    }
  },
  {
    "id": "lynx",
    "name": "リンクス",
    "element": "quantum",
    "path": "abundance",
    "rarity": 4,
    "releaseOrder": 317,
    "archetype": "supportHp",
    "base": {
      "hp": 1058,
      "atk": 494,
      "def": 551,
      "spd": 100,
      "maxEp": 100
    },
    "targetSpd": 160.1,
    "defaultMains": {
      "body": "heal",
      "feet": "spd",
      "orb": "hpPct",
      "rope": "err"
    },
    "defaultAI": "spPositive",
    "selfMods": {
      "hpPct": 18
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "アイスクライミングテクニック",
      "category": "basic",
      "scaleStat": "hp",
      "multiplier": 0.5,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "塩漬け野営缶詰",
      "category": "skill",
      "scaleStat": "hp",
      "multiplier": 2,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "雪原救急処置",
      "category": "ultimate",
      "scaleStat": "hp",
      "multiplier": 1,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0
    }
  },
  {
    "id": "hook",
    "name": "フック",
    "element": "fire",
    "path": "destruction",
    "rarity": 4,
    "releaseOrder": 317,
    "archetype": "critAtk",
    "base": {
      "hp": 1341,
      "atk": 617,
      "def": 353,
      "spd": 94,
      "maxEp": 120
    },
    "targetSpd": 135,
    "defaultMains": {
      "body": "cr",
      "feet": "spd",
      "orb": "elemDmg",
      "rope": "atkPct"
    },
    "defaultAI": "alwaysSkill",
    "selfMods": {
      "cr": 12,
      "cd": 24,
      "atkPct": 18
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "おい！火の元に気をつけな",
      "category": "basic",
      "scaleStat": "atk",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "おい！フックを覚えてるか？",
      "category": "skill",
      "scaleStat": "atk",
      "multiplier": 2.4,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "ドカン！飛んでけ花火！",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 4,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0
    }
  },
  {
    "id": "sampo",
    "name": "サンポ",
    "element": "wind",
    "path": "nihility",
    "rarity": 4,
    "releaseOrder": 317,
    "archetype": "dot",
    "base": {
      "hp": 1023,
      "atk": 617,
      "def": 397,
      "spd": 102,
      "maxEp": 120
    },
    "targetSpd": 135,
    "defaultMains": {
      "body": "ehr",
      "feet": "spd",
      "orb": "elemDmg",
      "rope": "atkPct"
    },
    "defaultAI": "alwaysSkill",
    "selfMods": {
      "cr": 12,
      "cd": 24,
      "atkPct": 18
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "眩い刃紋",
      "category": "basic",
      "scaleStat": "atk",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "反復横跳びの愛",
      "category": "skill",
      "scaleStat": "atk",
      "multiplier": 4,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "サプライズボックス",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 1.6,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0
    },
    "dotSpec": {
      "label": "持続ダメ",
      "multiplier": 2.2,
      "stacks": 1
    }
  },
  {
    "id": "clara",
    "name": "クラーラ",
    "element": "physical",
    "path": "destruction",
    "rarity": 5,
    "releaseOrder": 316,
    "archetype": "critAtk",
    "base": {
      "hp": 1242,
      "atk": 737,
      "def": 485,
      "spd": 90,
      "maxEp": 110
    },
    "targetSpd": 90,
    "defaultMains": {
      "body": "cr",
      "feet": "spd",
      "orb": "elemDmg",
      "rope": "atkPct"
    },
    "defaultAI": "alwaysSkill",
    "selfMods": {
      "atkPct": 28,
      "dmgBonus": 30
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "クラーラもお手伝いします",
      "category": "basic",
      "scaleStat": "atk",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "スヴァローグが見てる",
      "category": "skill",
      "scaleStat": "atk",
      "multiplier": 1.2,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "命令じゃなくて約束",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 5,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0
    },
    "fua": {
      "trigger": "onEnemyHit",
      "spec": {
        "label": "スヴァローグ反撃",
        "category": "fua",
        "scaleStat": "atk",
        "multiplier": 3.2,
        "blastRatio": 0.5,
        "toughness": 10,
        "epGain": 5,
        "spDelta": 0
      }
    }
  },
  {
    "id": "pela",
    "name": "ペラ",
    "element": "ice",
    "path": "nihility",
    "rarity": 4,
    "releaseOrder": 316,
    "archetype": "supportSpd",
    "base": {
      "hp": 988,
      "atk": 547,
      "def": 463,
      "spd": 105,
      "maxEp": 110
    },
    "targetSpd": 160.1,
    "defaultMains": {
      "body": "cd",
      "feet": "spd",
      "orb": "hpPct",
      "rope": "err"
    },
    "defaultAI": "alwaysBasic",
    "selfMods": {
      "ehr": 10
    },
    "teamBuffs": {
      "defIgnore": 42
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "氷点狙撃",
      "category": "basic",
      "scaleStat": "atk",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "低温妨害",
      "category": "skill",
      "scaleStat": "atk",
      "multiplier": 2.1,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "領域制圧",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 1,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0
    }
  },
  {
    "id": "natasha",
    "name": "ナターシャ",
    "element": "physical",
    "path": "abundance",
    "rarity": 4,
    "releaseOrder": 316,
    "archetype": "supportHp",
    "base": {
      "hp": 1164,
      "atk": 476,
      "def": 507,
      "spd": 98,
      "maxEp": 90
    },
    "targetSpd": 160.1,
    "defaultMains": {
      "body": "heal",
      "feet": "spd",
      "orb": "hpPct",
      "rope": "err"
    },
    "defaultAI": "spPositive",
    "selfMods": {
      "hpPct": 18
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "慈心の裏側",
      "category": "basic",
      "scaleStat": "hp",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "愛、救済と選択",
      "category": "skill",
      "scaleStat": "hp",
      "multiplier": 2,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "新生の礼",
      "category": "ultimate",
      "scaleStat": "hp",
      "multiplier": 3.2,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0
    }
  },
  {
    "id": "gepard",
    "name": "ジェパード",
    "element": "ice",
    "path": "preservation",
    "rarity": 5,
    "releaseOrder": 315,
    "archetype": "critDef",
    "base": {
      "hp": 1397,
      "atk": 543,
      "def": 655,
      "spd": 92,
      "maxEp": 100
    },
    "targetSpd": 160.1,
    "defaultMains": {
      "body": "defPct",
      "feet": "spd",
      "orb": "defPct",
      "rope": "defPct"
    },
    "defaultAI": "spPositive",
    "selfMods": {
      "hpPct": 18
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "一意の拳",
      "category": "basic",
      "scaleStat": "def",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "震撼の一撃",
      "category": "skill",
      "scaleStat": "def",
      "multiplier": 2,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "永屹の壁",
      "category": "ultimate",
      "scaleStat": "def",
      "multiplier": 0.45,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0
    }
  },
  {
    "id": "serval",
    "name": "セーバル",
    "element": "lightning",
    "path": "erudition",
    "rarity": 4,
    "releaseOrder": 315,
    "archetype": "critAtk",
    "base": {
      "hp": 917,
      "atk": 653,
      "def": 375,
      "spd": 104,
      "maxEp": 100
    },
    "targetSpd": 135,
    "defaultMains": {
      "body": "cr",
      "feet": "spd",
      "orb": "elemDmg",
      "rope": "atkPct"
    },
    "defaultAI": "alwaysSkill",
    "selfMods": {
      "cr": 12,
      "cd": 24,
      "atkPct": 18
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "雷鳴音階",
      "category": "basic",
      "scaleStat": "atk",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "スパーク",
      "category": "skill",
      "scaleStat": "atk",
      "multiplier": 1.4,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "機械ブーム登場！",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 1.8,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0
    }
  },
  {
    "id": "seele",
    "name": "ゼーレ",
    "element": "quantum",
    "path": "hunt",
    "rarity": 5,
    "releaseOrder": 315,
    "archetype": "critAtk",
    "base": {
      "hp": 931,
      "atk": 640,
      "def": 364,
      "spd": 115,
      "maxEp": 120
    },
    "targetSpd": 135,
    "defaultMains": {
      "body": "cr",
      "feet": "spd",
      "orb": "elemDmg",
      "rope": "atkPct"
    },
    "defaultAI": "alwaysSkill",
    "selfMods": {
      "spdPct": 25,
      "dmgBonus": 80,
      "resPen": 20
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "強襲",
      "category": "basic",
      "scaleStat": "atk",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "還刃",
      "category": "skill",
      "scaleStat": "atk",
      "multiplier": 2.2,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "乱れ蝶",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 4.25,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0
    }
  },
  {
    "id": "bronya",
    "name": "ブローニャ",
    "element": "wind",
    "path": "harmony",
    "rarity": 5,
    "releaseOrder": 315,
    "archetype": "supportSpd",
    "base": {
      "hp": 1242,
      "atk": 582,
      "def": 534,
      "spd": 99,
      "maxEp": 120
    },
    "targetSpd": 160.1,
    "defaultMains": {
      "body": "cd",
      "feet": "spd",
      "orb": "hpPct",
      "rope": "err"
    },
    "defaultAI": "alwaysSkill",
    "selfMods": {
      "cd": 24
    },
    "teamBuffs": {
      "atkPct": 30,
      "dmgBonus": 24
    },
    "carryBuffs": {
      "dmgBonus": 66,
      "atkPct": 55,
      "cd": 55
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "疾風の弾丸",
      "category": "basic",
      "scaleStat": "atk",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "作戦再展開",
      "category": "skill",
      "scaleStat": "atk",
      "multiplier": 0.66,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1,
      "actionAdvanceTarget": 100
    },
    "ultimate": {
      "label": "ベロブルグ行進曲",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 0.55,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0
    }
  },
  {
    "id": "herta",
    "name": "ヘルタ",
    "element": "ice",
    "path": "erudition",
    "rarity": 4,
    "releaseOrder": 289,
    "archetype": "critAtk",
    "base": {
      "hp": 953,
      "atk": 582,
      "def": 397,
      "spd": 100,
      "maxEp": 110
    },
    "targetSpd": 135,
    "defaultMains": {
      "body": "cr",
      "feet": "spd",
      "orb": "elemDmg",
      "rope": "atkPct"
    },
    "defaultAI": "alwaysSkill",
    "selfMods": {
      "cr": 15,
      "dmgBonus": 22.4
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "何見てるの？",
      "category": "basic",
      "scaleStat": "atk",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "一度限りの取引",
      "category": "skill",
      "scaleStat": "atk",
      "multiplier": 1,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "私がかけた魔法だよ",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 2,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0
    },
    "fua": {
      "trigger": "everyNActions",
      "everyN": 2,
      "spec": {
        "label": "クルクル(追撃)",
        "category": "fua",
        "scaleStat": "atk",
        "multiplier": 1,
        "aoe": true,
        "toughness": 5,
        "epGain": 5,
        "spDelta": 0
      }
    }
  },
  {
    "id": "asta",
    "name": "アスター",
    "element": "fire",
    "path": "harmony",
    "rarity": 4,
    "releaseOrder": 288,
    "archetype": "supportSpd",
    "base": {
      "hp": 1023,
      "atk": 512,
      "def": 463,
      "spd": 106,
      "maxEp": 120
    },
    "targetSpd": 160.1,
    "defaultMains": {
      "body": "cd",
      "feet": "spd",
      "orb": "hpPct",
      "rope": "err"
    },
    "defaultAI": "spPositive",
    "selfMods": {
      "hpPct": 18
    },
    "teamBuffs": {
      "atkPct": 30,
      "dmgBonus": 24
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "スペクトル光線",
      "category": "basic",
      "scaleStat": "atk",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "スターフォール",
      "category": "skill",
      "scaleStat": "atk",
      "multiplier": 0.5,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "星空祝言",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 3.2,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0
    }
  },
  {
    "id": "arlan",
    "name": "アーラン",
    "element": "lightning",
    "path": "destruction",
    "rarity": 4,
    "releaseOrder": 288,
    "archetype": "critAtk",
    "base": {
      "hp": 1200,
      "atk": 600,
      "def": 331,
      "spd": 102,
      "maxEp": 110
    },
    "targetSpd": 135,
    "defaultMains": {
      "body": "cr",
      "feet": "spd",
      "orb": "elemDmg",
      "rope": "atkPct"
    },
    "defaultAI": "alwaysSkill",
    "selfMods": {
      "cr": 12,
      "cd": 24,
      "atkPct": 18
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "疾行する雷の如し",
      "category": "basic",
      "scaleStat": "atk",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "禁錮解除",
      "category": "skill",
      "scaleStat": "atk",
      "multiplier": 2,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "狂者の制裁",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 3.2,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0
    }
  },
  {
    "id": "silver_wolf",
    "name": "銀狼",
    "element": "quantum",
    "path": "nihility",
    "rarity": 5,
    "releaseOrder": 287,
    "archetype": "supportSpd",
    "base": {
      "hp": 1048,
      "atk": 640,
      "def": 461,
      "spd": 107,
      "maxEp": 110
    },
    "targetSpd": 160.1,
    "defaultMains": {
      "body": "cd",
      "feet": "spd",
      "orb": "hpPct",
      "rope": "err"
    },
    "defaultAI": "spPositive",
    "selfMods": {
      "ehr": 18
    },
    "teamBuffs": {
      "defIgnore": 53,
      "resPen": 13
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "|システム警告|",
      "category": "basic",
      "scaleStat": "atk",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "変更を許可しますか？",
      "category": "skill",
      "scaleStat": "atk",
      "multiplier": 1.96,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "|アカウントがBANされた|",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 3.8,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0
    }
  },
  {
    "id": "himeko",
    "name": "姫子",
    "element": "fire",
    "path": "erudition",
    "rarity": 5,
    "releaseOrder": 287,
    "archetype": "critAtk",
    "base": {
      "hp": 1048,
      "atk": 757,
      "def": 437,
      "spd": 96,
      "maxEp": 120
    },
    "targetSpd": 135,
    "defaultMains": {
      "body": "cr",
      "feet": "spd",
      "orb": "elemDmg",
      "rope": "atkPct"
    },
    "defaultAI": "alwaysSkill",
    "selfMods": {
      "cr": 15,
      "dmgBonus": 22.4
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "武装調律",
      "category": "basic",
      "scaleStat": "atk",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "溶核爆裂",
      "category": "skill",
      "scaleStat": "atk",
      "multiplier": 2,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "天墜の火",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 2.3,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0
    },
    "fua": {
      "trigger": "everyNActions",
      "everyN": 3,
      "spec": {
        "label": "勝利を逃さない(追撃)",
        "category": "fua",
        "scaleStat": "atk",
        "multiplier": 1.4,
        "aoe": true,
        "toughness": 10,
        "epGain": 10,
        "spDelta": 0
      }
    }
  },
  {
    "id": "dan_heng",
    "name": "丹恒",
    "element": "wind",
    "path": "hunt",
    "rarity": 4,
    "releaseOrder": 286,
    "archetype": "critAtk",
    "base": {
      "hp": 882,
      "atk": 547,
      "def": 397,
      "spd": 110,
      "maxEp": 100
    },
    "targetSpd": 135,
    "defaultMains": {
      "body": "cr",
      "feet": "spd",
      "orb": "elemDmg",
      "rope": "atkPct"
    },
    "defaultAI": "alwaysSkill",
    "selfMods": {
      "cr": 12,
      "cd": 24,
      "atkPct": 18
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "雲騎槍術・朔風",
      "category": "basic",
      "scaleStat": "atk",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "雲騎槍術・疾雨",
      "category": "skill",
      "scaleStat": "atk",
      "multiplier": 2.6,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "洞天幻化、長夢一覚",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 4,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0
    }
  },
  {
    "id": "march7th",
    "name": "三月なのか・存護",
    "element": "ice",
    "path": "preservation",
    "rarity": 4,
    "releaseOrder": 286,
    "archetype": "critDef",
    "base": {
      "hp": 1058,
      "atk": 512,
      "def": 573,
      "spd": 101,
      "maxEp": 120
    },
    "targetSpd": 160.1,
    "defaultMains": {
      "body": "defPct",
      "feet": "spd",
      "orb": "defPct",
      "rope": "defPct"
    },
    "defaultAI": "spPositive",
    "selfMods": {
      "hpPct": 18
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.15,
        "note": "1凸効果"
      },
      "e2": {
        "dmgMult": 1.18,
        "note": "2凸効果"
      },
      "e4": {
        "dmgMult": 1.1,
        "note": "4凸効果"
      },
      "e6": {
        "dmgMult": 1.3,
        "note": "6凸効果"
      }
    },
    "basic": {
      "label": "極寒の弓矢",
      "category": "basic",
      "scaleStat": "def",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "可愛いは正義",
      "category": "skill",
      "scaleStat": "def",
      "multiplier": 0.57,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "氷刻矢雨の時",
      "category": "ultimate",
      "scaleStat": "def",
      "multiplier": 1.5,
      "toughness": 25,
      "epGain": 5,
      "spDelta": 0
    }
  }
];
