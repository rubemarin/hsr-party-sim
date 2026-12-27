import type { LightConeDef } from "../types/sim";

// Auto-synced ★5 Light Cones from nanoka.cc v4.8.51
export const LIGHT_CONES_EXTRA: LightConeDef[] = [
  {
    "id": "lc_24006",
    "name": "愉悦溢れる祝福",
    "path": "elation",
    "rarity": 5,
    "baseHp": 953,
    "baseAtk": 529,
    "baseDef": 463,
    "selfMods": {
      "atkPct": 20
    },
    "superimposeScale": 2.0,
    "notes": "装備キャラの攻撃力+20%(S5:40%)。味方単体にスキルまたは必殺技発動後、ターゲットの愉悦度+12%(S5:24%)、2ターン継続（動的実装）。"
  },
  {
    "id": "lc_24003",
    "name": "孤独の癒し",
    "path": "nihility",
    "rarity": 5,
    "baseHp": 1058,
    "baseAtk": 529,
    "baseDef": 397,
    "selfMods": {
      "dmgBonus": 24
    },
    "notes": "装備キャラの撃破特効+20%。装備キャラが必殺技を発動する時、装備キャラの持続ダメージ+24%、2ターン継続。装備キャラに持続ダメージ系デバフを付与された敵が倒される時、装備キャラ"
  },
  {
    "id": "lc_24002",
    "name": "記憶の素材",
    "path": "preservation",
    "rarity": 5,
    "baseHp": 1058,
    "baseAtk": 423,
    "baseDef": 529,
    "selfMods": {
      "dmgBonus": 24
    },
    "notes": "装備キャラの効果抵抗+8%。装備キャラが攻撃を受けた後、バリアを所持していない場合、装備キャラの最大HP16%分の耐久値を持つバリアを1つ獲得する、2ターン継続。この効果は3ターン"
  },
  {
    "id": "lc_23070",
    "name": "末路から始まる旅立ち",
    "path": "finality",
    "rarity": 5,
    "baseHp": 847,
    "baseAtk": 635,
    "baseDef": 529,
    "selfMods": {
      "be": 40
    },
    "teamBuffs": {
      "finalAmp": 15,
      "breakDmgBonus": 20
    },
    "superimposeScale": 3.0,
    "epOnStart": 20,
    "notes": "撃破特攻+40%(S5:80%)。逆撃破増幅+15%(S5:45%)、開幕EP+20。逆撃破時:弱点撃破ダメ+20%(S5:60%)＆連携追撃+30%(S5:70%)＆連携チャージ2倍。"
  },
  {
    "id": "lc_23069",
    "name": "次の嵐へ向かって",
    "path": "harmony",
    "rarity": 5,
    "baseHp": 953,
    "baseAtk": 635,
    "baseDef": 463,
    "selfMods": {
      "cd": 30
    },
    "teamBuffs": {
      "vuln": 20
    },
    "notes": "会心ダメ+30%。スキル攻撃時、敵全体「渦潮」(被ダメ+20%/2T)。終焉なし:味方スキル与ダメ+30% / 終焉あり:終焉エネ効率+20%。"
  },
  {
    "id": "lc_23068",
    "name": "生はいかに輝くか",
    "path": "finality",
    "rarity": 5,
    "baseHp": 1164,
    "baseAtk": 529,
    "baseDef": 463,
    "selfMods": {
      "cd": 30,
      "defIgnore": 12
    },
    "teamBuffs": {
      "breakEff": 50
    },
    "notes": "会心ダメ+30%、防御無視12%(暁光)。終焉リーダー時、味方全体の弱点撃破効率+50%(S5:100%)。"
  },
  {
    "id": "lc_23067",
    "name": "彼女のように耀いて",
    "path": "harmony",
    "rarity": 5,
    "baseHp": 953,
    "baseAtk": 582,
    "baseDef": 529,
    "selfMods": {
      "atkPct": 36
    },
    "teamBuffs": {
      "cd": 40
    },
    "superimposeScale": 2.0,
    "actionAdvancePartyOnUlt": 24,
    "notes": "攻撃力+36%(S5:72%)。必殺発動後、味方全体の行動順24%引き上げ＆味方全体の会心ダメ+40%(S5:80%/4T)。"
  },
  {
    "id": "lc_23066",
    "name": "雨の日はシフトに入れないで",
    "path": "destruction",
    "rarity": 5,
    "baseHp": 953,
    "baseAtk": 582,
    "baseDef": 529,
    "selfMods": {
      "cd": 24,
      "atkPct": 20,
      "err": 12,
      "defIgnore": 24
    },
    "notes": "会心ダメ+24%(S5:40%)、EP効率+12%(S5:20%)、攻撃力+20%(S5:32%)。通常・必殺の防御無視+24%(S5:40%)。"
  },
  {
    "id": "lc_23063",
    "name": "立ち上がり高らかな歌を",
    "path": "remembrance",
    "rarity": 5,
    "baseHp": 1164,
    "baseAtk": 582,
    "baseDef": 397,
    "selfMods": {
      "hpPct": 30
    },
    "teamBuffs": {
      "spdPct": 20
    },
    "superimposeScale": 2.0,
    "spOnUlt": 1,
    "notes": "装備キャラの最大HP+30%(S5:60%)。必殺技後味方SP+1。戦闘開始時行動順30%前進＆2T味方全体速度+20%(S5:40%)。"
  },
  {
    "id": "lc_23043",
    "name": "風に揺蕩う虚言",
    "path": "nihility",
    "rarity": 5,
    "baseHp": 953,
    "baseAtk": 582,
    "baseDef": 529,
    "selfMods": {
      "spdPct": 18
    },
    "superimposeScale": 1.6667,
    "notes": "装備キャラの速度+18%(S5:30%)。攻撃後2T「茫然」(敵防御-16%~-24%)、速度170以上で2T「盗難」(敵防御-8%~-12%)（動的実装）。"
  },
  {
    "id": "lc_23033",
    "name": "忍法帖・繚乱破魔",
    "path": "erudition",
    "rarity": 5,
    "baseHp": 953,
    "baseAtk": 582,
    "baseDef": 529,
    "selfMods": {
      "be": 60
    },
    "superimposeScale": 1.6667,
    "notes": "装備キャラの撃破特効+60%(S5:100%)。開幕EP+30(S5:40)、必殺後「雷遁」獲得→通常攻撃2回で解除＆行動順50%(S5:70%)前進（動的実装）。"
  },
  {
    "id": "lc_23031",
    "name": "我が征く巡狩の道",
    "path": "hunt",
    "rarity": 5,
    "baseHp": 953,
    "baseAtk": 635,
    "baseDef": 463,
    "selfMods": {
      "cr": 15
    },
    "superimposeScale": 1.6667,
    "notes": "装備キャラの会心率+15%(S5:25%)。追加攻撃発動時「流光」+1層(最大2層、各層必殺ダメ防御無視27%(S5:39%)、装備者ターン終了時-1層、動的実装)。"
  },
  {
    "id": "lc_23030",
    "name": "夕日に舞う",
    "path": "destruction",
    "rarity": 5,
    "baseHp": 1058,
    "baseAtk": 582,
    "baseDef": 463,
    "selfMods": {
      "cd": 36
    },
    "superimposeScale": 1.6667,
    "notes": "装備キャラの被弾率大アップ、会心ダメージ+36%(S5:60%)。必殺技発動後、2T「炎舞」+1層(最大2層、1層につき追加攻撃与ダメ+36%、S5:60%・動的実装)。"
  },
  {
    "id": "lc_23029",
    "name": "幾度目かの春",
    "path": "nihility",
    "rarity": 5,
    "baseHp": 953,
    "baseAtk": 582,
    "baseDef": 529,
    "selfMods": {
      "ehr": 60
    },
    "superimposeScale": 1.6667,
    "notes": "装備キャラの効果命中+60%(S5:100%)。通常/スキル/必殺後、敵に2T「甲卸」(被ダメ+10%、S5:18%)。装備者のDoT付与中なら「窮寇」へ強化し追加+14%(S5:22%)、計+24%(S5:40%)（動的実装）。"
  },
  {
    "id": "lc_23028",
    "name": "されど希望の銘は無価",
    "path": "erudition",
    "rarity": 5,
    "baseHp": 953,
    "baseAtk": 582,
    "baseDef": 529,
    "selfMods": {
      "cr": 16
    },
    "superimposeScale": 1.75,
    "notes": "装備キャラの会心率+16%(S5:28%)。戦闘中CD120%超過20%ごとに追撃与ダメ+12%(S5:20%、最大4層=+48%/S5:80%)。開幕および通常攻撃後2T、追撃・必殺の防御無視+20%(S5:36%)（動的実装）。"
  },
  {
    "id": "lc_23027",
    "name": "二度目の生に向かって",
    "path": "hunt",
    "rarity": 5,
    "baseHp": 1058,
    "baseAtk": 582,
    "baseDef": 463,
    "selfMods": {
      "be": 60
    },
    "superimposeScale": 1.6667,
    "notes": "装備キャラの撃破特効+60%(S5:100%)。弱点撃破ダメージが敵の防御力を20%(S5:32%)無視。戦闘中BE150%以上で速度+12%(S5:20%)（動的実装）。"
  },
  {
    "id": "lc_23026",
    "name": "光あふれる夜",
    "path": "harmony",
    "rarity": 5,
    "baseHp": 953,
    "baseAtk": 635,
    "baseDef": 463,
    "selfMods": {},
    "notes": "味方攻撃ごとに「朗唱」+1層(最大5層、1層ごとERR+3%、S5:5%)。必殺発動時に「朗唱」解除→1T「華彩」(装備者ATK+48%/S5:96%＆味方全体与ダメ+24%/S5:40%)（動的実装）。"
  },
  {
    "id": "lc_23023",
    "name": "運命は常に不公平",
    "path": "preservation",
    "rarity": 5,
    "baseHp": 1058,
    "baseAtk": 423,
    "baseDef": 662,
    "selfMods": {
      "defPct": 40
    },
    "superimposeScale": 1.6,
    "notes": "装備キャラの防御力+40%(S5:64%)。バリア付与時2T CD+40%(S5:64%)。追加攻撃命中時、敵に2T被ダメージ+10%(S5:16%)（動的実装）。"
  },
  {
    "id": "lc_23020",
    "name": "純粋なる思惟の洗礼",
    "path": "hunt",
    "rarity": 5,
    "baseHp": 953,
    "baseAtk": 582,
    "baseDef": 529,
    "selfMods": {
      "cd": 20
    },
    "superimposeScale": 1.6,
    "notes": "装備キャラの会心ダメ+20%(S5:32%)。敵デバフ1つにつきCD+8%(S5:12%、最大3層=+24%/36%)。必殺攻撃時2T「論弁」(与ダメ+36%/S5:60%＆追撃防御無視24%/S5:40%)（動的実装）。"
  },
  {
    "id": "lc_23019",
    "name": "鏡の中の私",
    "path": "harmony",
    "rarity": 5,
    "baseHp": 1058,
    "baseAtk": 529,
    "baseDef": 529,
    "selfMods": {
      "be": 60
    },
    "superimposeScale": 1.6667,
    "notes": "装備キャラの撃破特効+60%(S5:100%)。開幕味方全体EP+10(S5:20)。必殺発動後3T味方全体与ダメ+24%(S5:40%)、さらに装備者BE150%以上ならSP+1（動的実装）。"
  },
  {
    "id": "lc_23018",
    "name": "その一刻、目に焼き付けて",
    "path": "erudition",
    "rarity": 5,
    "baseHp": 1058,
    "baseAtk": 582,
    "baseDef": 463,
    "selfMods": {
      "cd": 36
    },
    "superimposeScale": 1.6667,
    "notes": "装備キャラの会心ダメ+36%(S5:60%)。必殺発動時、最大EP(上限180)×0.36%(S5:0.60%)の必殺与ダメ加算（動的実装）。"
  },
  {
    "id": "lc_23016",
    "name": "悩んで笑って",
    "path": "hunt",
    "rarity": 5,
    "baseHp": 1058,
    "baseAtk": 582,
    "baseDef": 463,
    "selfMods": {
      "cr": 18,
      "categoryDmgBonus": {
        "fua": 30
      }
    },
    "superimposeScale": 1.6667,
    "notes": "装備キャラの会心率+18%(S5:30%)、追加攻撃与ダメ+30%(S5:50%)。追撃発動ごとに敵に「従順」+1層(最大2層、味方全体攻撃時CD+12%/S5:20%×層数＝最大+24%/40%・動的実装)。"
  },
  {
    "id": "lc_23014",
    "name": "この身は剣なり",
    "path": "destruction",
    "rarity": 5,
    "baseHp": 1164,
    "baseAtk": 582,
    "baseDef": 397,
    "selfMods": {
      "cd": 20
    },
    "superimposeScale": 1.6,
    "notes": "装備キャラの会心ダメ+20%(S5:32%)。他味方の被弾/HP消費ごとに「月蝕」+1層(最大3層、次攻撃与ダメ+14~24%/層＝最大+42~72%、3層で防御無視+12~20%、攻撃後解除・動的実装)。"
  },
  {
    "id": "lc_23013",
    "name": "時節は居らず",
    "path": "abundance",
    "rarity": 5,
    "baseHp": 1270,
    "baseAtk": 476,
    "baseDef": 463,
    "selfMods": {
      "hpPct": 18
    },
    "superimposeScale": 1.6667,
    "notes": "装備キャラの最大HP+18%(S5:30%)、治癒量+12%(S5:20%)。治癒量を記録し、味方攻撃後(1T1回)に記録量の36%(S5:60%)分の付加ダメージ（バフ影響なし・動的実装）。"
  },
  {
    "id": "lc_23012",
    "name": "泥の如き眠り",
    "path": "hunt",
    "rarity": 5,
    "baseHp": 1058,
    "baseAtk": 582,
    "baseDef": 463,
    "selfMods": {
      "cd": 30
    },
    "superimposeScale": 1.6667,
    "notes": "装備キャラの会心ダメ+30%(S5:50%)。通常/スキルで非会心時、1T会心率+36%(S5:60%)（CD 3T・動的実装）。"
  },
  {
    "id": "lc_23011",
    "name": "閉ざした瞳",
    "path": "preservation",
    "rarity": 5,
    "baseHp": 1270,
    "baseAtk": 423,
    "baseDef": 529,
    "selfMods": {
      "hpPct": 24,
      "err": 12
    },
    "superimposeScale": 1.6667,
    "notes": "装備キャラの最大HP+24%(S5:40%)、EP回復効率+12%(S5:20%)。装備者HP減少時、味方全体に2T与ダメージ+9%(S5:15%)（動的実装）。"
  },
  {
    "id": "lc_23009",
    "name": "着かない彼岸",
    "path": "destruction",
    "rarity": 5,
    "baseHp": 1270,
    "baseAtk": 582,
    "baseDef": 331,
    "selfMods": {
      "cr": 18,
      "hpPct": 18
    },
    "superimposeScale": 1.6667,
    "notes": "装備キャラの会心率+18%(S5:30%)、最大HP+18%(S5:30%)。被弾または自身HP消費時、次の攻撃の与ダメ+24%(S5:40%、攻撃後解除・動的実装)。"
  },
  {
    "id": "lc_23008",
    "name": "棺のこだま",
    "path": "abundance",
    "rarity": 5,
    "baseHp": 1164,
    "baseAtk": 582,
    "baseDef": 397,
    "selfMods": {
      "atkPct": 24
    },
    "superimposeScale": 1.6667,
    "notes": "装備キャラの攻撃力+24%(S5:40%)。攻撃命中敵ごとにEP+3(S5:5、最大3体)。必殺発動後、1T味方全体速度+12(S5:20)（動的実装）。"
  },
  {
    "id": "lc_23007",
    "name": "降りやまぬ雨",
    "path": "nihility",
    "rarity": 5,
    "baseHp": 1058,
    "baseAtk": 582,
    "baseDef": 463,
    "selfMods": {
      "ehr": 24
    },
    "superimposeScale": 1.6667,
    "notes": "装備キャラの効果命中+24%(S5:40%)。デバフが3つ以上ある敵にダメージを与える時、会心率+12%(S5:20%)。通常/スキル/必殺発動後、1T「エーテルコード」(被ダメ+12%/S5:20%)付与（動的実装）。"
  },
  {
    "id": "lc_23006",
    "name": "待つのみ",
    "path": "nihility",
    "rarity": 5,
    "baseHp": 1058,
    "baseAtk": 582,
    "baseDef": 463,
    "selfMods": {
      "dmgBonus": 24
    },
    "superimposeScale": 1.6667,
    "notes": "装備キャラの与ダメ+24%(S5:40%)。攻撃ごとに速度+4.8%(S5:8.0%、最大3層=+14.4%/24%)。攻撃命中時1T「遊糸」感電(ATK60~100%、起爆・敵ターン対応・動的実装)。"
  },
  {
    "id": "lc_23005",
    "name": "勝利の刹那",
    "path": "preservation",
    "rarity": 5,
    "baseHp": 1058,
    "baseAtk": 476,
    "baseDef": 595,
    "selfMods": {
      "defPct": 24,
      "ehr": 24
    },
    "superimposeScale": 1.6667,
    "notes": "装備キャラの防御力+24%(S5:40%)、効果命中+24%(S5:40%)。被弾後、自身のターン終了までさらに防御力+24%(S5:40%)（動的実装）。"
  },
  {
    "id": "lc_23003",
    "name": "だが戦争は終わらない",
    "path": "harmony",
    "rarity": 5,
    "baseHp": 1164,
    "baseAtk": 529,
    "baseDef": 463,
    "selfMods": {
      "err": 10
    },
    "superimposeScale": 1.8,
    "notes": "装備キャラのEP回復効率+10%(S5:18%)。味方対象必殺2回毎にSP+1。スキル発動後、次に行動する他味方の与ダメ+30%(S5:50%)・1T（動的実装）。"
  },
  {
    "id": "lc_23002",
    "name": "かけがえのないもの",
    "path": "destruction",
    "rarity": 5,
    "baseHp": 1164,
    "baseAtk": 582,
    "baseDef": 397,
    "selfMods": {
      "atkPct": 24
    },
    "superimposeScale": 1.6667,
    "notes": "装備キャラの攻撃力+24%(S5:40%)。敵を倒す/被弾後、次ターン終了まで与ダメ+24%(S5:40%)（動的実装）。"
  },
  {
    "id": "lc_23001",
    "name": "夜の帳の中で",
    "path": "hunt",
    "rarity": 5,
    "baseHp": 1058,
    "baseAtk": 582,
    "baseDef": 463,
    "selfMods": {
      "cr": 18
    },
    "superimposeScale": 1.6667,
    "notes": "装備キャラの会心率+18%(S5:30%)。戦闘中速度100超過10につき(最大6層)、通常/スキル与ダメ+6%/層(S5:10%)、必殺会心ダメ+12%/層(S5:20%)（動的実装）。"
  },
  {
    "id": "lc_23000",
    "name": "銀河鉄道の夜",
    "path": "erudition",
    "rarity": 5,
    "baseHp": 1164,
    "baseAtk": 582,
    "baseDef": 397,
    "selfMods": {},
    "superimposeScale": 1.6667,
    "notes": "敵1体につき攻撃力+9%(S5:15%、最大5層)。敵が弱点撃破された時、1T装備キャラの与ダメ+30%(S5:50%)（動的実装）。"
  }
];
