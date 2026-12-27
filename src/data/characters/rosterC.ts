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
    "defaultAI": "buffMaintain",
    "selfMods": {
      "cr": 18.7,
      "cd": 13.3,
      "spdPct": 10
    },
    "teamBuffs": {
      "baseRetroDmg": 15,
      "retroVuln": 25
    },
    "carryBuffs": {
      "cr": 20,
      "dmgBonus": 40,
      "be": 40,
      "spdPct": 10
    },
    "eidolons": {
      "e1": {
        "team": { "retroVuln": 10 },
        "note": "必殺時、敵の受ける遡時ダメージ+10%(3T)"
      },
      "e2": {
        "self": { "cr": 20, "cd": 50 },
        "note": "任意の終焉状態中、会心率+20%・会心ダメ+50%"
      },
      "e4": {
        "self": { "retroDmg": 15 },
        "note": "弱点2個以上の敵攻撃時、遡時ダメ+15%(3T)"
      },
      "e6": {
        "dmgMult": 1.15,
        "note": "天賦追撃時、弱点3個以上の敵への会心ダメ+100%"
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
      "multiplier": 0,
      "toughness": 0,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "分岐点を開拓する可能性は無限大",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 2,
      "aoe": true,
      "toughness": 20,
      "epGain": 5,
      "spDelta": 0
    },
    "fua": {
      "trigger": "everyNActions",
      "everyN": 3,
      "spec": {
        "label": "止まった時よ、前進せよ！",
        "category": "fua",
        "scaleStat": "atk",
        "multiplier": 3,
        "aoe": true,
        "toughness": 20,
        "epGain": 10,
        "spDelta": 0
      }
    }
  },
  {
    "id": "trailblazer_elation",
    "name": "開拓者・愉悦",
    "element": "lightning",
    "path": "elation",
    "rarity": 5,
    "releaseOrder": 424,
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
      "orb": "atkPct",
      "rope": "err"
    },
    "defaultAI": "alwaysSkill",
    "selfMods": {
      "atkPct": 28,
      "cr": 27,
      "cd": 13.3
    },
    "eidolons": {
      "e1": {
        "note": "スキル毎に次回必殺の褒美付与+2（最大3層=+6）"
      },
      "e2": {
        "note": "必殺対象に愉悦度+12%（2T）"
      },
      "e4": {
        "note": "愉悦スキル時敵被ダメ+10%（2T）"
      },
      "e6": {
        "note": "愉悦スキル時自身CD+100%（3T）"
      }
    },
    "basic": {
      "label": "これぞ応援",
      "category": "basic",
      "scaleStat": "atk",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "風が騒がしい",
      "category": "skill",
      "scaleStat": "atk",
      "multiplier": 0.6,
      "aoe": true,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "飛べ、開拓と共に！",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 0,
      "toughness": 0,
      "epGain": 5,
      "spDelta": 0
    },
    "elationSpec": {
      "baseElationPower": 0,
      "elationCoeff": 1,
      "laughAvg": 20,
      "ahaTimeMultiplier": 2.2
    },
    "notes": "雷愉悦サポーター。動的秘技3T愉悦+20%・A2攻撃力→愉悦変換・スキル褒美+20＆最大褒美30%愉悦追撃・必殺ネタ+5＆CDバフ＆即愉悦スキル/行動順50%前進。"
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
      "cd": 37.3,
      "atkPct": 14,
      "hpPct": 14
    },
    "teamBuffs": {
      "cd": 45
    },
    "carryBuffs": {
      "trueDmgMult": 32
    },
    "eidolons": {
      "e1": {
        "carry": {
          "cr": 10
        },
        "note": "ミュリオン応援対象の会心率+10%"
      },
      "e2": {
        "dmgMult": 1.15,
        "note": "精霊行動時EP回復"
      },
      "e4": {
        "carry": {
          "trueDmgMult": 6
        },
        "note": "最大EP0の味方への確定ダメ追加"
      },
      "e6": {
        "self": {
          "cr": 100
        },
        "note": "必殺技の会心率100%固定"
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
      "be": 37.3,
      "dmgBonus": 14.4,
      "effRes": 10
    },
    "teamBuffs": {
      "be": 65,
      "superBreakMult": 140
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.05,
        "note": "初回スキルSP+1"
      },
      "e2": {
        "self": {
          "err": 25
        },
        "note": "戦闘開始3T、EP回復効率+25%"
      },
      "e4": {
        "team": {
          "be": 35
        },
        "note": "自身撃破特攻の15%を味方全体に配る"
      },
      "e6": {
        "dmgMult": 1.25,
        "note": "スキルヒット数+2（削靭＆EP大幅UP）"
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
      "multiplier": 2.5,
      "toughness": 30,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "賑やかなパレード",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 0,
      "toughness": 0,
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
      "defPct": 35,
      "atkPct": 18,
      "hpPct": 10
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
      "label": "堅氷を貫く烈火(強化)",
      "category": "enhancedBasic",
      "scaleStat": "atk",
      "multiplier": 1.35,
      "blastRatio": 0.4,
      "toughness": 20,
      "epGain": 30,
      "spDelta": 1
    },
    "skill": {
      "label": "不滅のアンバー",
      "category": "skill",
      "scaleStat": "def",
      "multiplier": 0,
      "toughness": 0,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "陥陣無帰の炎槍",
      "category": "ultimate",
      "scaleStat": "def",
      "multiplier": 2,
      "aoe": true,
      "toughness": 20,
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
      "atkPct": 48,
      "hpPct": 18,
      "defPct": 12.5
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
      "blastRatio": 1,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "全勝・サヨナラ安打",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 4.5,
      "toughness": 30,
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
    "defaultAI": "alwaysSkill",
    "selfMods": {
      "atkPct": 28,
      "hpPct": 18,
      "cr": 100,
      "cd": 50,
      "dmgBonus": 70
    },
    "teamBuffs": {
      "resPen": 25
    },
    "carryBuffs": {
      "cd": 50
    },
    "eidolons": {
      "e1": {
        "team": { "defIgnore": 15 },
        "note": "強化スキル時敵防御-15%(3T)＆航海終了時航跡非消費"
      },
      "e2": {
        "self": { "spdPct": 20 },
        "note": "速度+20%・航跡上限+10・ロケ地に応じた与ダメ/遡時ダメ強化"
      },
      "e4": {
        "self": { "dmgBonus": 70 },
        "note": "昇格A6(少年時代の憧れ)の与ダメバフ効果量+100%"
      },
      "e6": {
        "dmgMult": 1.2,
        "note": "開拓:スキル独立1.2倍 / 終焉:終階増幅+15%・強化スキル3×120%追加"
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
      "label": "共に大海を征服しよう",
      "category": "enhancedSkill",
      "scaleStat": "atk",
      "multiplier": 2,
      "aoe": true,
      "toughness": 20,
      "epGain": 30,
      "spDelta": 0,
      "energyToTarget": 20
    },
    "ultimate": {
      "label": "新時代は、君のために轟く！",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 3,
      "aoe": true,
      "toughness": 20,
      "epGain": 5,
      "spDelta": 0,
      "spToParty": 1
    },
    "fua": {
      "trigger": "onAllyUltimate",
      "spec": {
        "label": "時計の針よ(強化スキル追撃)",
        "category": "fua",
        "scaleStat": "atk",
        "multiplier": 2,
        "aoe": true,
        "toughness": 15,
        "epGain": 10,
        "spDelta": 0
      }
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
      "orb": "hpPct",
      "rope": "be"
    },
    "defaultAI": "alwaysSkill",
    "selfMods": {
      "cr": 38.7,
      "be": 24,
      "spdFlat": 60
    },
    "teamBuffs": {
      "be": 30,
      "baseRevBreakDmg": 15
    },
    "eidolons": {
      "e1": {
        "team": { "revBreakToughMultBonus": 50 },
        "note": "開幕終焉エネ+300＆逆撃破(靭性破壊)倍率+50%"
      },
      "e2": {
        "dmgMult": 1.35,
        "note": "強化スキルで撃破/逆撃破時に追加ターン獲得"
      },
      "e4": {
        "team": { "resPen": 10 },
        "note": "終焉・逆撃破中、味方全属性耐性貫通+10%＆被ダメ-10%"
      },
      "e6": {
        "self": { "finalAmp": 25, "trueDmgMult": 20 },
        "note": "終階増幅+25%＆逆撃破ダメの20%分の確定ダメージ追加"
      }
    },
    "basic": {
      "label": "驟雨のごとき剣撃",
      "category": "basic",
      "scaleStat": "reverseBreak",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 0,
      "spDelta": 1
    },
    "skill": {
      "label": "光となるまで",
      "category": "enhancedSkill",
      "scaleStat": "reverseBreak",
      "multiplier": 4.8,
      "aoe": true,
      "toughness": 35,
      "epGain": 0,
      "spDelta": -1
    },
    "ultimate": {
      "label": "恐れなき魂よ、共に飛ぼう",
      "category": "ultimate",
      "scaleStat": "reverseBreak",
      "multiplier": 8,
      "aoe": true,
      "toughness": 50,
      "epGain": 0,
      "spDelta": 0
    },
    "specialUltStacks": 6,
    "gainStackOnAllyAction": 1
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
      "atkPct": 18,
      "dmgBonus": 22.4,
      "cr": 50,
      "cd": 180
    },
    "teamBuffs": {
      "atkFlat": 1100,
      "dmgBonus": 40,
      "vuln": 32,
      "categoryDmgBonus": {
        "basic": 50,
        "enhancedBasic": 50
      }
    },
    "eidolons": {
      "e1": {
        "team": { "trueDmgMult": 24 },
        "note": "結界中通常攻撃に確定ダメ+24%＆A4強化通常EP+20"
      },
      "e2": {
        "team": { "atkFlat": 500, "cd": 40 },
        "note": "スキル味方攻撃力+12%＆シンコペーションで味方CD最大+40%"
      },
      "e4": {
        "dmgMult": 1.6,
        "note": "強化通常倍率+60%・必殺倍率+100%"
      },
      "e6": {
        "team": { "resPen": 20 },
        "note": "結界中味方全属性耐性貫通+20%＆4回毎必殺後EP240回復"
      }
    },
    "basic": {
      "label": "高らかな歌、降り注ぐカデンツァ",
      "category": "enhancedBasic",
      "scaleStat": "atk",
      "multiplier": 1.6,
      "aoe": true,
      "toughness": 10,
      "epGain": 30,
      "spDelta": 1
    },
    "skill": {
      "label": "貴方のために耀く七色の光",
      "category": "skill",
      "scaleStat": "atk",
      "multiplier": 0,
      "toughness": 0,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "星夜のアンコール",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 3.2,
      "aoe": true,
      "toughness": 20,
      "epGain": 5,
      "spDelta": 0
    },
    "additionalPerAllyAction": {
      "label": "付加ダメ",
      "category": "additional",
      "scaleStat": "atk",
      "multiplier": 0.4,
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
      "cr": 18.7,
      "cd": 128,
      "dmgBonus": 62.4,
      "categoryDmgBonus": {
        "basic": 20,
        "enhancedBasic": 20
      }
    },
    "eidolons": {
      "e1": {
        "self": { "resPen": 20 },
        "note": "ターン開始BITE+4＆極海潜水式 氷耐性貫通+20%＆BITE6消費で行動順25%前進"
      },
      "e2": {
        "self": { "cd": 40 },
        "dmgMult": 1.25,
        "note": "極海潜水式後にガブットボンプ即追撃＆極海潜水式CD+40%"
      },
      "e4": {
        "self": { "defIgnore": 24 },
        "note": "極海潜水式 防御無視24%"
      },
      "e6": {
        "self": { "resPen": 20 },
        "dmgMult": 1.45,
        "note": "氷耐性貫通さらに+20%＆必殺後追加ターン＆BITE6獲得"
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
      "label": "極海潜水式",
      "category": "enhancedBasic",
      "scaleStat": "atk",
      "multiplier": 8,
      "blastRatio": 0.45,
      "toughness": 30,
      "epGain": 25,
      "spDelta": 0,
      "actionAdvanceSelf": 15
    },
    "ultimate": {
      "label": "いらっしゃいませ、氷河期へ",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 6.4,
      "blastRatio": 0.625,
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
        "multiplier": 6,
        "toughness": 15,
        "epGain": 10,
        "spDelta": 0
      }
    }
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
      "dmgBonus": 14.4,
      "ehr": 10
    },
    "teamBuffs": {
      "vuln": 40
    },
    "eidolons": {
      "e1": {
        "note": "記録値1.5倍＆天賦追撃時ATK+80%(2T)"
      },
      "e2": {
        "note": "攻撃命中時敵被ダメ+30%(2T)"
      },
      "e4": {
        "note": "味方攻撃後にお得意様へATK50%量子付加ダメ"
      },
      "e6": {
        "note": "天賦追撃与ダメ+350%＆追加記録+16%＆必殺後記録値20%返還"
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
      "blastRatio": 0.5,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1,
      "appliesBuffs": [
        {
          "id": "cipher_skill_atk",
          "label": "お宝いただき(ATK+30%)",
          "target": "self",
          "durationTurns": 2,
          "mods": {
            "atkPct": 30
          }
        }
      ]
    },
    "ultimate": {
      "label": "怪盗ニャンコ、参上！",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 1.6,
      "blastRatio": 0.25,
      "toughness": 20,
      "epGain": 5,
      "spDelta": 0
    },
    "notes": "量子虚無サブアタッカー。A6常時敵被ダメ+40%・A2速度140/170 CR＆記録倍率UP・動的ダメージ記録→必殺確定ダメージ解放・1T1回天賦追撃(CD+100%)。"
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
      "be": 43.3,
      "atkPct": 28,
      "breakEff": 50,
      "superBreakMult": 60
    },
    "teamBuffs": {
      "vuln": 10
    },
    "eidolons": {
      "e1": {
        "self": {
          "defIgnore": 15
        },
        "note": "結印中防御無視15%＆終了時EP+20"
      },
      "e2": {
        "self": {
          "breakEff": 25
        },
        "note": "強化通常1・2段目の削靭値+50%"
      },
      "e4": {
        "team": {
          "spdPct": 12
        },
        "note": "結印中味方全体速度+12%"
      },
      "e6": {
        "dmgMult": 1.35,
        "note": "チャージ初期+5＆上限+5"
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
      "aoe": true,
      "toughness": 10,
      "epGain": 30,
      "spDelta": -1
    },
    "enhancedSkill": {
      "label": "忍具・降魔の花弁",
      "category": "enhancedBasic",
      "scaleStat": "atk",
      "multiplier": 3,
      "blastRatio": 0.67,
      "toughness": 30,
      "epGain": 20,
      "spDelta": 0
    },
    "ultimate": {
      "label": "忍道・極・愛死天流",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 0,
      "toughness": 0,
      "epGain": 5,
      "spDelta": 0,
      "actionAdvanceSelf": 100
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
      "be": 37.3,
      "atkPct": 18,
      "hpPct": 10,
      "cr": 30,
      "cd": 150,
      "breakEff": 100,
      "superBreakMult": 120,
      "vuln": 30
    },
    "eidolons": {
      "e1": {
        "self": {
          "defIgnore": 16
        },
        "note": "防御無視16%＆開幕ポケットアドバンテージ+1"
      },
      "e2": {
        "self": {
          "be": 30
        },
        "note": "撃破特攻+30%＆SP回復"
      },
      "e4": {
        "self": {
          "vuln": 12
        },
        "note": "決闘対象への被ダメさらに+12%"
      },
      "e6": {
        "dmgMult": 1.4,
        "note": "天賦撃破ダメに単体+40%＆隣接70%拡散"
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
      "label": "ファニング(決闘)",
      "category": "enhancedBasic",
      "scaleStat": "atk",
      "multiplier": 2.2,
      "toughness": 20,
      "epGain": 30,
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
      "atkPct": 18,
      "dmgBonus": 22.4,
      "effRes": 10
    },
    "carryBuffs": {
      "spdFlat": 30
    },
    "eidolons": {
      "e1": {
        "self": {
          "categoryDmgBonus": {
            "fua": 32
          }
        },
        "note": "追撃与ダメ+32%＆単体時チャージ加速"
      },
      "e2": {
        "self": {
          "cr": 18
        },
        "note": "質草15層以上で会心率+18%"
      },
      "e4": {
        "self": {
          "defIgnore": 12
        },
        "note": "必殺後3T、防御無視12%"
      },
      "e6": {
        "self": {
          "resPen": 20
        },
        "note": "量子耐性貫通+20%＆自身も債権回収者化"
      }
    },
    "basic": {
      "label": "むしり取る鞭打ち",
      "category": "basic",
      "scaleStat": "atk",
      "multiplier": 0.9,
      "blastRatio": 0.33,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "ほしいままに呑み込む買収",
      "category": "skill",
      "scaleStat": "atk",
      "multiplier": 0,
      "toughness": 0,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "欲望の淵での地獄の契り",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 2.4,
      "aoe": true,
      "toughness": 20,
      "epGain": 5,
      "spDelta": 0
    },
    "fua": {
      "trigger": "everyNActions",
      "everyN": 2,
      "spec": {
        "label": "富を削ぐ毒牙(追撃)",
        "category": "fua",
        "scaleStat": "atk",
        "multiplier": 1.6,
        "aoe": true,
        "toughness": 10,
        "epGain": 10,
        "spDelta": 0
      }
    },
    "additionalPerAllyAction": {
      "label": "債権回収付加ダメ",
      "category": "additional",
      "scaleStat": "atk",
      "multiplier": 0.25,
      "toughness": 0,
      "epGain": 0,
      "spDelta": 0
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
      "dmgBonus": 22.4,
      "defPct": 22.5,
      "cr": 6.7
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
      "blastRatio": 0.4,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "ち…遅刻する！(7段)",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 4.2,
      "toughness": 35,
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
        "team": {
          "resPen": 24
        },
        "note": "協奏中、味方全体の全属性耐性貫通+24%"
      },
      "e2": {
        "team": {
          "spdPct": 16
        },
        "note": "協奏中味方速度+16%＆天賦EP回復+1"
      },
      "e4": {
        "team": {
          "effRes": 50
        },
        "note": "デバフ解除＆効果抵抗+50%"
      },
      "e6": {
        "dmgMult": 2.5,
        "note": "協奏付加ダメの会心ダメ+450%(8回)"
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
      "multiplier": 0,
      "toughness": 0,
      "epGain": 35,
      "spDelta": -1
    },
    "ultimate": {
      "label": "千の音で、群星にフーガを",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 0,
      "toughness": 0,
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
      "atkPct": 28,
      "defPct": 12.5,
      "cr": 27,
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
      "toughness": 30,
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
      "cr": 48,
      "dmgBonus": 14.4,
      "effRes": 10
    },
    "teamBuffs": {
      "cd": 15
    },
    "eidolons": {
      "e1": {
        "team": {
          "cd": 20
        },
        "note": "バリア持ち味方の会心ダメ+20%＆必殺でバリア付与"
      },
      "e2": {
        "team": {
          "resPen": 12
        },
        "note": "通常攻撃命中時、敵全属性耐性-12%(3T)"
      },
      "e4": {
        "self": {
          "defPct": 40
        },
        "dmgMult": 1.2,
        "note": "追撃時防御力+40%＆追撃段数+3"
      },
      "e6": {
        "self": {
          "dmgBonus": 150
        },
        "note": "バリア持ち味方1名毎に与ダメ+50%(最大150%)"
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
      "multiplier": 0,
      "toughness": 0,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "ロード・オブ・ルーレット",
      "category": "ultimate",
      "scaleStat": "def",
      "multiplier": 2.7,
      "toughness": 30,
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
        "team": {
          "defIgnore": 20
        },
        "note": "結界中味方全体防御無視20%"
      },
      "e2": {
        "team": {
          "atkPct": 40
        },
        "note": "弱点撃破状態の敵に対し味方攻撃力+40%"
      },
      "e4": {
        "self": {
          "be": 100
        },
        "note": "敵撃破時自身撃破特攻+100%"
      },
      "e6": {
        "dmgMult": 1.4,
        "note": "結界+1T＆天賦撃破倍率+200%"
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
      "multiplier": 0,
      "toughness": 0,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "花に濡れても雫は払わず",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 0,
      "toughness": 0,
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
      "atkPct": 28,
      "dmgBonus": 14.4,
      "hpPct": 10,
      "cr": 25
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
      "aoe": true,
      "toughness": 10,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "「我」が授けし至上の勲章",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 5.5,
      "aoe": true,
      "toughness": 30,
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
      "be": 13.3,
      "hpPct": 18,
      "effRes": 28
    },
    "teamBuffs": {
      "vuln": 12
    },
    "eidolons": {
      "e1": {
        "self": {
          "effRes": 50
        },
        "note": "戦闘開始EP+20＆効果抵抗+50%"
      },
      "e2": {
        "self": {
          "effRes": 30
        },
        "note": "スキルでデバフ解除＆効果抵抗+30%"
      },
      "e4": {
        "dmgMult": 1.05,
        "note": "酩酊継続+1T"
      },
      "e6": {
        "self": {
          "be": 20,
          "breakEff": 20
        },
        "note": "撃破特攻+20%＆弱点撃破効率+20%"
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
      "multiplier": 0,
      "toughness": 0,
      "epGain": 30,
      "spDelta": -1
    },
    "enhancedSkill": {
      "label": "極上の泡立ち",
      "category": "enhancedBasic",
      "scaleStat": "atk",
      "multiplier": 2.5,
      "toughness": 30,
      "epGain": 20,
      "spDelta": 1
    },
    "ultimate": {
      "label": "シャンパン・マナー",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 1.5,
      "aoe": true,
      "toughness": 20,
      "epGain": 5,
      "spDelta": 0,
      "actionAdvanceSelf": 100
    },
    "enhancedChargesOnUlt": 1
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
      "cd": 24,
      "defPct": 12.5,
      "dmgBonus": 80
    },
    "carryBuffs": {
      "spdPct": 10,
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
      "multiplier": 0,
      "toughness": 0,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "蓋世の傑物、三月なのか",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 2.4,
      "toughness": 30,
      "epGain": 5,
      "spDelta": 0
    },
    "fua": {
      "trigger": "everyNActions",
      "everyN": 3,
      "spec": {
        "label": "強化通常(チャージ7)",
        "category": "enhancedBasic",
        "scaleStat": "atk",
        "multiplier": 4,
        "toughness": 25,
        "epGain": 30,
        "spDelta": 0
      }
    },
    "enhancedSkill": {
      "label": "一に眉間、二に心臓",
      "category": "enhancedBasic",
      "scaleStat": "atk",
      "multiplier": 4,
      "toughness": 25,
      "epGain": 30,
      "spDelta": 0
    },
    "enhancedChargesOnUlt": 1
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
      "atkPct": 18,
      "hpPct": 10
    },
    "teamBuffs": {
      "categoryDmgBonus": {
        "fua": 25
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
      "multiplier": 4.3,
      "toughness": 30,
      "epGain": 5,
      "spDelta": 0
    },
    "fua": {
      "trigger": "everyNActions",
      "everyN": 3,
      "spec": {
        "label": "翼を折りて鋒鋩とす",
        "category": "fua",
        "scaleStat": "atk",
        "multiplier": 1.6,
        "toughness": 10,
        "epGain": 10,
        "spDelta": 0
      }
    },
    "additionalPerAllyAction": {
      "label": "獲物付加ダメ",
      "category": "additional",
      "scaleStat": "atk",
      "multiplier": 0.3,
      "toughness": 0,
      "epGain": 0,
      "spDelta": 0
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
      "atkPct": 28,
      "hpPct": 18,
      "cr": 6.7,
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
      "blastRatio": 0.5,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "看破・滅",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 6.52,
      "blastRatio": 0.35,
      "toughness": 30,
      "epGain": 5,
      "spDelta": 0
    },
    "fua": {
      "trigger": "onEnemyHit",
      "spec": {
        "label": "閃熔(カウンター)",
        "category": "fua",
        "scaleStat": "atk",
        "multiplier": 1.2,
        "blastRatio": 0.5,
        "toughness": 10,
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
      "defPct": 12.5,
      "dmgBonus": 60
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.3,
        "note": "必殺与ダメ独立最大+50%"
      },
      "e2": {
        "dmgMult": 1.4,
        "note": "味方追撃で飛黄獲得倍増"
      },
      "e4": {
        "self": {
          "spdPct": 8
        },
        "note": "追撃削靭+100%＆速度+8%"
      },
      "e6": {
        "self": {
          "resPen": 20
        },
        "dmgMult": 1.45,
        "note": "必殺耐性貫通+20%＆追撃が必殺扱い＆倍率+140%"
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
      "ehr": 28,
      "dmgBonus": 14.4,
      "atkPct": 240
    },
    "teamBuffs": {
      "vuln": 35,
      "categoryDmgBonus": {
        "ultimate": 15
      }
    },
    "eidolons": {
      "e1": {
        "team": {
          "dmgBonus": 40
        },
        "note": "焼尽状態の敵に対し味方与ダメ+40%"
      },
      "e2": {
        "dmgMult": 1.8,
        "note": "焼尽燃焼倍率+300%"
      },
      "e4": {
        "dmgMult": 1.05,
        "note": "結界中敵攻撃力-15%"
      },
      "e6": {
        "team": {
          "resPen": 27,
          "vuln": 20
        },
        "note": "焼尽上限9層＆1層毎全属性耐性-3%"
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
      "blastRatio": 0.6,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "炊陣妙法、詭正相生",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 1,
      "aoe": true,
      "toughness": 20,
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
      "atkPct": 28,
      "hpPct": 10
    },
    "teamBuffs": {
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
      "spDelta": 1
    },
    "ultimate": {
      "label": "十王の勅令、遍く遵行せよ",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 0,
      "toughness": 0,
      "epGain": 5,
      "spDelta": 0
    },
    "carryBuffs": {
      "atkPct": 60,
      "spdFlat": 32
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
      "be": 37.3,
      "hpPct": 18,
      "dmgBonus": 180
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
      "blastRatio": 0.5,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "身を貫く天罰",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 2.5,
      "toughness": 40,
      "epGain": 5,
      "spDelta": 0
    },
    "fua": {
      "trigger": "everyNActions",
      "everyN": 3,
      "spec": {
        "label": "十王の聖裁(追撃)",
        "category": "fua",
        "scaleStat": "atk",
        "multiplier": 2.7,
        "toughness": 15,
        "epGain": 10,
        "spDelta": 0
      }
    }
  },
  {
    "id": "jingliu",
    "name": "鏡流",
    "element": "ice",
    "path": "destruction",
    "rarity": 5,
    "releaseOrder": 346,
    "archetype": "critAtk",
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
      "orb": "elemDmg",
      "rope": "atkPct"
    },
    "defaultAI": "alwaysSkill",
    "selfMods": {
      "cr": 50,
      "cd": 37.3,
      "hpPct": 10,
      "atkPct": 180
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
      "scaleStat": "atk",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "寒川映月",
      "category": "enhancedSkill",
      "scaleStat": "atk",
      "multiplier": 2.5,
      "blastRatio": 0.5,
      "toughness": 20,
      "epGain": 30,
      "spDelta": 0
    },
    "ultimate": {
      "label": "曇華生滅、夢瀉す天河",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 3,
      "blastRatio": 0.5,
      "toughness": 20,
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
      "hpPct": 28,
      "defPct": 22.5,
      "effRes": 10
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
      "scaleStat": "atk",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "雲吟乍然、零れる珠露",
      "category": "skill",
      "scaleStat": "hp",
      "multiplier": 0,
      "toughness": 0,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "雷鳴率いる躍渊の蛟龍",
      "category": "ultimate",
      "scaleStat": "hp",
      "multiplier": 0,
      "toughness": 0,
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
      "dmgBonus": 22.4,
      "be": 24,
      "ehr": 10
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
      "blastRatio": 0.33,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "十八番を披露するね",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 1.2,
      "aoe": true,
      "toughness": 20,
      "epGain": 5,
      "spDelta": 0,
      "triggersDotDetonate": 0.92
    },
    "dotSpec": {
      "label": "燃焼",
      "multiplier": 2.18,
      "stacks": 1
    },
    "teamBuffs": {
      "vuln": 21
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
      "atkPct": 28,
      "dmgBonus": 14.4,
      "hpPct": 10,
      "cr": 35,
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
      "multiplier": 3.5,
      "toughness": 30,
      "epGain": 5,
      "spDelta": 0
    },
    "fua": {
      "trigger": "onOwnTurn",
      "spec": {
        "label": "呼影剣",
        "category": "fua",
        "scaleStat": "atk",
        "multiplier": 0.5,
        "toughness": 10,
        "epGain": 10,
        "spDelta": 0
      }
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
      "cr": 18.7,
      "hpPct": 18,
      "effRes": 10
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
      "label": "窮観の陣",
      "category": "skill",
      "scaleStat": "hp",
      "multiplier": 0,
      "toughness": 0,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "天律大衍、歴劫帰一",
      "category": "ultimate",
      "scaleStat": "hp",
      "multiplier": 1,
      "aoe": true,
      "toughness": 20,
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
      "dmgBonus": 22.4,
      "hpPct": 18,
      "atkPct": 10
    },
    "teamBuffs": {
      "atkPct": 80,
      "cr": 28,
      "cd": 65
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
      "multiplier": 0,
      "toughness": 0,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "貫雲箭",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 3.8,
      "toughness": 30,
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
      "atkPct": 28,
      "hpPct": 18,
      "defPct": 12.5,
      "spdPct": 20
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
      "multiplier": 3.1,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "太虚形蘊・燭夜",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 3.2,
      "toughness": 30,
      "epGain": 5,
      "spDelta": 0,
      "actionAdvanceSelf": 100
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
      "effRes": 10,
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
      "label": "無間剣樹",
      "category": "enhancedBasic",
      "scaleStat": "hp",
      "multiplier": 1.2,
      "blastRatio": 0.4,
      "toughness": 20,
      "epGain": 30,
      "spDelta": 0
    },
    "skill": {
      "label": "無間剣樹",
      "category": "enhancedBasic",
      "scaleStat": "hp",
      "multiplier": 1.2,
      "blastRatio": 0.4,
      "toughness": 20,
      "epGain": 30,
      "spDelta": 0
    },
    "ultimate": {
      "label": "大辟万死",
      "category": "ultimate",
      "scaleStat": "hp",
      "multiplier": 1.9,
      "blastRatio": 0.4,
      "toughness": 20,
      "epGain": 5,
      "spDelta": 0
    },
    "fua": {
      "trigger": "everyNActions",
      "everyN": 3,
      "spec": {
        "label": "倏忽の恩賜(追撃)",
        "category": "fua",
        "scaleStat": "hp",
        "multiplier": 1.25,
        "aoe": true,
        "toughness": 10,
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
    "archetype": "supportAtk",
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
      "orb": "atkPct",
      "rope": "err"
    },
    "defaultAI": "spPositive",
    "selfMods": {
      "atkPct": 28,
      "hpPct": 18,
      "defPct": 12.5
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
      "scaleStat": "atk",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "白花の祈望",
      "category": "skill",
      "scaleStat": "atk",
      "multiplier": 0,
      "toughness": 0,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "帰葬の成就",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 2,
      "aoe": true,
      "toughness": 20,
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
      "atkPct": 28,
      "defPct": 22.5,
      "dmgBonus": 8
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
      "multiplier": 0,
      "toughness": 0,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "慶雲光覆儀祷",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 0,
      "toughness": 0,
      "epGain": 5,
      "spDelta": 0,
      "energyToTarget": 50
    },
    "additionalPerAllyAction": {
      "label": "賜福付加ダメ",
      "category": "additional",
      "scaleStat": "atk",
      "multiplier": 0.4,
      "toughness": 0,
      "epGain": 0,
      "spDelta": 0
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
      "atkPct": 100,
      "dmgBonus": 70.4,
      "defPct": 12.5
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
      "label": "嶺上開花！(暗カン)",
      "category": "enhancedBasic",
      "scaleStat": "atk",
      "multiplier": 2.4,
      "blastRatio": 0.42,
      "toughness": 20,
      "epGain": 20,
      "spDelta": -2
    },
    "ultimate": {
      "label": "幺魚暗カン？アガリ！",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 2,
      "aoe": true,
      "toughness": 20,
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
        "team": {
          "cd": 50
        },
        "note": "負債証明状態の敵への追撃会心ダメ+50%"
      },
      "e2": {
        "self": {
          "err": 15
        },
        "note": "カブ行動時トパーズEP+5"
      },
      "e4": {
        "self": {
          "spdPct": 15
        },
        "note": "カブ行動時トパーズ行動順20%前進"
      },
      "e6": {
        "self": {
          "resPen": 10
        },
        "dmgMult": 1.35,
        "note": "カブ強化回数+1＆炎耐性貫通+10%"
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
      "category": "fua",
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
      "multiplier": 0,
      "toughness": 0,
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
      "atkPct": 28,
      "ehr": 18,
      "defPct": 12.5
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
      "label": "裂地砕天拳",
      "category": "enhancedBasic",
      "scaleStat": "atk",
      "multiplier": 1.4,
      "toughness": 20,
      "epGain": 20,
      "spDelta": 1,
      "triggersDotDetonate": 0.85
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
      "toughness": 30,
      "epGain": 5,
      "spDelta": 0
    },
    "dotSpec": {
      "label": "裂創",
      "multiplier": 3.38,
      "stacks": 1
    },
    "teamBuffs": {
      "vuln": 20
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
      "hpPct": 28,
      "defPct": 22.5,
      "effRes": 10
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
      "multiplier": 0,
      "toughness": 0,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "雪原救急処置",
      "category": "ultimate",
      "scaleStat": "hp",
      "multiplier": 0,
      "toughness": 0,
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
      "atkPct": 28,
      "hpPct": 18,
      "cd": 13.3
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
      "multiplier": 3.4,
      "toughness": 20,
      "epGain": 35,
      "spDelta": -1
    },
    "ultimate": {
      "label": "ドカン！飛んでけ花火！",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 4,
      "toughness": 30,
      "epGain": 5,
      "spDelta": 0
    },
    "enhancedSkill": {
      "label": "強化スキル",
      "category": "enhancedSkill",
      "scaleStat": "atk",
      "multiplier": 3.8,
      "blastRatio": 0.25,
      "toughness": 20,
      "epGain": 35,
      "spDelta": -1
    },
    "enhancedChargesOnUlt": 1,
    "dotSpec": {
      "label": "燃焼",
      "multiplier": 0.65,
      "stacks": 1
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
      "atkPct": 28,
      "ehr": 18,
      "effRes": 10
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
      "multiplier": 2.8,
      "toughness": 30,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "サプライズボックス",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 1.6,
      "aoe": true,
      "toughness": 20,
      "epGain": 5,
      "spDelta": 0
    },
    "dotSpec": {
      "label": "風化(5層)",
      "multiplier": 2.6,
      "stacks": 1
    },
    "teamBuffs": {
      "categoryDmgBonus": {
        "dot": 30
      }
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
      "dmgBonus": 14.4,
      "hpPct": 10,
      "categoryDmgBonus": {
        "fua": 30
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
      "multiplier": 2.4,
      "aoe": true,
      "toughness": 10,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "命令じゃなくて約束",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 0,
      "toughness": 0,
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
      "dmgBonus": 22.4,
      "atkPct": 18,
      "ehr": 10
    },
    "teamBuffs": {
      "defIgnore": 40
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
      "epGain": 30,
      "spDelta": 1
    },
    "skill": {
      "label": "低温妨害",
      "category": "skill",
      "scaleStat": "atk",
      "multiplier": 2.1,
      "toughness": 20,
      "epGain": 40,
      "spDelta": -1
    },
    "ultimate": {
      "label": "領域制圧",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 1,
      "aoe": true,
      "toughness": 20,
      "epGain": 15,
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
      "hpPct": 28,
      "effRes": 18,
      "defPct": 12.5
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
      "scaleStat": "atk",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "愛、救済と選択",
      "category": "skill",
      "scaleStat": "hp",
      "multiplier": 0,
      "toughness": 0,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "新生の礼",
      "category": "ultimate",
      "scaleStat": "hp",
      "multiplier": 0,
      "toughness": 0,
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
      "dmgBonus": 22.4,
      "effRes": 18,
      "defPct": 12.5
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
      "scaleStat": "atk",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "震撼の一撃",
      "category": "skill",
      "scaleStat": "atk",
      "multiplier": 2,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "永屹の壁",
      "category": "ultimate",
      "scaleStat": "def",
      "multiplier": 0,
      "toughness": 0,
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
      "cr": 18.7,
      "ehr": 18,
      "effRes": 10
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
      "multiplier": 2.12,
      "blastRatio": 0.45,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "機械ブーム登場！",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 2.52,
      "aoe": true,
      "toughness": 20,
      "epGain": 5,
      "spDelta": 0
    },
    "dotSpec": {
      "label": "感電",
      "multiplier": 1.04,
      "stacks": 1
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
      "atkPct": 28,
      "cd": 24,
      "defPct": 12.5,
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
      "toughness": 30,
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
      "cd": 24,
      "dmgBonus": 22.4,
      "effRes": 10
    },
    "teamBuffs": {
      "atkPct": 55,
      "cd": 50,
      "dmgBonus": 10
    },
    "carryBuffs": {
      "dmgBonus": 66
    },
    "eidolons": {
      "e1": {
        "dmgMult": 1.08,
        "note": "スキル発動時50%でSP+1"
      },
      "e2": {
        "carry": {
          "spdPct": 30
        },
        "note": "スキル対象行動後速度+30%(1T)"
      },
      "e4": {
        "dmgMult": 1.05,
        "note": "味方通常攻撃時に風属性追撃"
      },
      "e6": {
        "carry": {
          "dmgBonus": 20
        },
        "note": "スキル与ダメバフ継続+1T"
      }
    },
    "basic": {
      "label": "疾風の弾丸",
      "category": "basic",
      "scaleStat": "atk",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1,
      "actionAdvanceSelf": 30
    },
    "skill": {
      "label": "作戦再展開",
      "category": "skill",
      "scaleStat": "atk",
      "multiplier": 0,
      "toughness": 0,
      "epGain": 30,
      "spDelta": -1,
      "actionAdvanceTarget": 100
    },
    "ultimate": {
      "label": "ベロブルグ行進曲",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 0,
      "toughness": 0,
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
      "dmgBonus": 22.4,
      "defPct": 22.5,
      "cr": 6.7,
      "atkPct": 20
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
      "aoe": true,
      "toughness": 10,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "私がかけた魔法だよ",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 2,
      "aoe": true,
      "toughness": 20,
      "epGain": 5,
      "spDelta": 0
    },
    "fua": {
      "trigger": "everyNActions",
      "everyN": 2,
      "spec": {
        "label": "やっぱり私がやる",
        "category": "fua",
        "scaleStat": "atk",
        "multiplier": 0.8,
        "aoe": true,
        "toughness": 10,
        "epGain": 10,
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
      "dmgBonus": 22.4,
      "defPct": 22.5,
      "cr": 6.7
    },
    "teamBuffs": {
      "atkPct": 70,
      "spdFlat": 50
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
      "multiplier": 2.5,
      "toughness": 30,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "星空祝言",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 0,
      "toughness": 0,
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
      "atkPct": 28,
      "effRes": 18,
      "hpPct": 10,
      "dmgBonus": 72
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
      "multiplier": 2.4,
      "toughness": 20,
      "epGain": 30,
      "spDelta": 0
    },
    "ultimate": {
      "label": "狂者の制裁",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 3.2,
      "blastRatio": 0.5,
      "toughness": 20,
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
      "atkPct": 28,
      "ehr": 18,
      "dmgBonus": 8
    },
    "teamBuffs": {
      "defIgnore": 53,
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
      "toughness": 30,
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
      "atkPct": 18,
      "dmgBonus": 22.4,
      "effRes": 10,
      "cr": 15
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
      "blastRatio": 0.4,
      "toughness": 20,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "天墜の火",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 2.3,
      "aoe": true,
      "toughness": 20,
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
      "dmgBonus": 22.4,
      "atkPct": 38,
      "defPct": 12.5,
      "resPen": 18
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
      "multiplier": 4.8,
      "toughness": 30,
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
      "dmgBonus": 22.4,
      "defPct": 22.5,
      "effRes": 10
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
      "scaleStat": "atk",
      "multiplier": 1,
      "toughness": 10,
      "epGain": 20,
      "spDelta": 1
    },
    "skill": {
      "label": "可愛いは正義",
      "category": "skill",
      "scaleStat": "def",
      "multiplier": 0,
      "toughness": 0,
      "epGain": 30,
      "spDelta": -1
    },
    "ultimate": {
      "label": "氷刻矢雨の時",
      "category": "ultimate",
      "scaleStat": "atk",
      "multiplier": 1.5,
      "aoe": true,
      "toughness": 20,
      "epGain": 5,
      "spDelta": 0
    },
    "fua": {
      "trigger": "onEnemyHit",
      "spec": {
        "label": "少女の特権(カウンター)",
        "category": "fua",
        "scaleStat": "atk",
        "multiplier": 1,
        "toughness": 10,
        "epGain": 10,
        "spDelta": 0
      }
    }
  }
];
