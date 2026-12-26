import type { RelicSetDef } from "../types/sim";
import { getRelicReleaseKey } from "./nanokaAssets";
import { RELICS_EXTRA } from "./relicsExtra";

const BASE_CAVERN_RELICS: RelicSetDef[] = [
  {
    id: "iron_cavalry",
    name: "蝗害を一掃せし鉄騎",
    kind: "cavern",
    selfMods: { be: 16, defIgnore: 25 },
    notes: "2pc: 撃破特攻+16% / 4pc: 撃破ダメ防御無視10%+超撃破防御無視15%（計25%）",
  },
  {
    id: "scholar",
    name: "知識の海に溺れる学者",
    kind: "cavern",
    selfMods: {
      cr: 8,
      categoryDmgBonus: { skill: 35, enhancedSkill: 45, ultimate: 20 },
    },
    notes: "2pc: 会心率+8% / 4pc: スキル・必殺与ダメ+20%、必殺後次スキルさらに+25%",
  },
  {
    id: "genius",
    name: "星の如く輝く天才",
    kind: "cavern",
    selfMods: { dmgBonus: 10, defIgnore: 20 },
    notes: "2pc: 量子与ダメ+10% / 4pc: 防御無視10%（量子弱点でさらに+10%、計20%）",
  },
  {
    id: "poet",
    name: "亡国の悲哀を詠う詩人",
    kind: "cavern",
    selfMods: { dmgBonus: 10, spdPct: -8, cr: 32 },
    notes: "2pc: 量子与ダメ+10% / 4pc: 速度-8%、戦闘前速度110/95未満で会心率+20%/32%",
  },
  {
    id: "hermit",
    name: "星の光を隠した隠者",
    kind: "cavern",
    selfMods: {},
    teamBuffs: { cd: 15 },
    notes: "2pc: バリア耐久+10% / 4pc: バリア耐久+12%、バリア付与味方の会心ダメ+15%",
  },
  {
    id: "hero_song",
    name: "凱歌を揚げる英雄",
    kind: "cavern",
    selfMods: { atkPct: 12, spdPct: 6, cd: 30 },
    notes: "2pc: 攻撃力+12% / 4pc: 精霊存在時速度+6%、精霊攻撃時会心ダメ+30%(2T)",
  },
  {
    id: "valkyrie",
    name: "烈陽と雷鳴の武神",
    kind: "cavern",
    selfMods: { spdPct: 12 },
    teamBuffs: { cd: 15 },
    notes: "2pc: 速度+6% / 4pc: 治癒後「慈雨」(速度+6%、味方全体会心ダメ+15%、2T)",
  },
  {
    id: "savior",
    name: "天地再創の救世主",
    kind: "cavern",
    selfMods: { cr: 8, hpPct: 24 },
    teamBuffs: { dmgBonus: 15 },
    notes: "2pc: 会心率+8% / 4pc: 精霊存在時HP+24%、味方全体与ダメ+15%",
  },
  {
    id: "spd_2_2",
    name: "速度2×2",
    kind: "cavern",
    selfMods: { spdPct: 12 },
    notes: "メッセンジャー2 + 司祭2 等（速度+6%+6%＝+12%）",
  },
  {
    id: "captain",
    name: "荒海を越える船長",
    kind: "cavern",
    selfMods: { cd: 16, atkPct: 48 },
    notes: "2pc: 会心ダメ+16% / 4pc: 味方スキル対象で「助力」2層消費し必殺時攻撃力+48%",
  },
  {
    id: "sacerdos",
    name: "再び苦難の道を歩む司祭",
    kind: "cavern",
    selfMods: { spdPct: 6 },
    teamBuffs: { cd: 36 },
    notes: "2pc: 速度+6% / 4pc: 単体スキル/必殺対象に会心ダメ+18%×最大2層(2T)",
  },
  {
    id: "prisoner",
    name: "深い牢獄の囚人",
    kind: "cavern",
    selfMods: { atkPct: 12, defIgnore: 18 },
    notes: "2pc: 攻撃力+12% / 4pc: 持続ダメ1種毎防御無視6%×最大3層(18%)",
  },
  {
    id: "eagle",
    name: "昼夜の狭間を翔ける鷹",
    kind: "cavern",
    selfMods: { dmgBonus: 10 },
    actionAdvanceOnUlt: 25,
    notes: "2pc: 風与ダメ+10% / 4pc: 必殺技発動後に行動順25%引き上げ",
  },
  {
    id: "magical_girl",
    name: "功績輝く魔法少女",
    kind: "cavern",
    selfMods: { cd: 16, defIgnore: 20 },
    notes: "2pc: 会心ダメ+16% / 4pc: 愉悦ダメ防御無視10%+爆笑ネタ累積で最大+10%(計20%)",
  },
  {
    id: "diviner",
    name: "天命に従う旅の卜者",
    kind: "cavern",
    selfMods: { spdPct: 6, cr: 18 },
    teamBuffs: { elationPower: 10 },
    notes: "2pc: 速度+6% / 4pc: 戦闘前速度120/160以上で会心率+10%/18%、初愉悦時味方愉悦度+10%",
  },
  {
    id: "troupe_actor",
    name: "星灯す夢芝居の伶人",
    kind: "cavern",
    selfMods: { spdPct: 6 },
    teamBuffs: { elationPower: 16, cd: 12 },
    notes: "2pc: 速度+6% / 4pc: 単体バフ対象愉悦度+16%(3T)、爆笑の褒美10以上で味方会心ダメ+12%",
  },
  {
    id: "pioneer",
    name: "死水に潜る先駆者",
    kind: "cavern",
    selfMods: { dmgBonus: 12, cr: 8, cd: 24 },
    notes: "2pc: デバフ敵与ダメ+12% / 4pc: 会心率+4%(最大8%)、デバフ敵へ会心ダメ最大+24%",
  },
  {
    id: "master_artisan",
    name: "神業を探求する名匠",
    kind: "cavern",
    selfMods: { hpPct: 12, cd: 28 },
    teamBuffs: { dmgBonus: 15 },
    notes: "2pc: 最大HP+12% / 4pc: 防御ダウン敵へ会心ダメ+28%、防御ダウン付与時味方与ダメ+15%(2T)",
  },
  {
    id: "grand_duke",
    name: "灰燼を燃やし尽くす大公",
    kind: "cavern",
    selfMods: {
      atkPct: 36,
      categoryDmgBonus: { fua: 20 },
    },
    notes: "2pc: 追加攻撃与ダメ+20% / 4pc: 追撃ヒット毎攻撃力+6%×最大8層(平均+36%〜48%)",
  },
  {
    id: "navigator_shiken",
    name: "星巡るナビゲーター「シケン」",
    kind: "cavern",
    selfMods: {
      atkPct: 12,
      categoryDmgBonus: { skill: 54, enhancedSkill: 54, ultimate: 54 },
    },
    notes: "2pc: 攻撃力+12% / 4pc: 戦闘開始/スキル発動でスキル・必殺与ダメ+18%×最大3層(+54%)",
  },
  {
    id: "heretic",
    name: "禁断の果実を貪る異端者",
    kind: "cavern",
    selfMods: {
      cd: 16,
      atkPct: 20,
      categoryDmgBonus: { basic: 36, enhancedBasic: 36 },
    },
    notes: "2pc: 会心ダメ+16% / 4pc: 通常攻撃与ダメ+36%、通常攻撃時攻撃力+20%(2T)",
  },
];

const BASE_PLANAR_ORNAMENTS: RelicSetDef[] = [
  {
    id: "kalpagni",
    name: "劫火と蓮灯の鋳煉宮",
    kind: "planar",
    selfMods: { spdPct: 6, be: 40 },
    notes: "2pc: 速度+6%、炎弱点攻撃時撃破特攻+40%(1T)",
  },
  {
    id: "talia_subspace",
    name: "亜空異容所",
    kind: "planar",
    selfMods: { spdPct: 6 },
    teamBuffs: { be: 18 },
    notes: "2pc: 速度+6%、速度145以上で味方全体の撃破特攻+18%（累積不可）",
  },
  {
    id: "banana",
    name: "奇想天外のバナダイス",
    kind: "planar",
    selfMods: { cd: 48 },
    notes: "2pc: 会心ダメ+16%、召喚物ありでさらに+32%（計+48%）",
  },
  {
    id: "izumo",
    name: "顕世の出雲と高天の神国",
    kind: "planar",
    selfMods: { atkPct: 12, cr: 12 },
    notes: "2pc: 攻撃力+12%、同運命の味方がいると会心率+12%",
  },
  {
    id: "bone_collection",
    name: "静謐な拾骨地",
    kind: "planar",
    selfMods: { hpPct: 12, cd: 28 },
    notes: "2pc: 最大HP+12%、最大HP5000以上で自身＆精霊の会心ダメ+28%",
  },
  {
    id: "lushaka",
    name: "海に沈んだルサカ",
    kind: "planar",
    selfMods: { err: 5 },
    firstSlotAtkPct: 12,
    notes: "2pc: EP効率+5%、編成1枠目以外なら1枠目の攻撃力+12%",
  },
  {
    id: "giant_tree",
    name: "深慮に浸る巨樹",
    kind: "planar",
    selfMods: { spdPct: 6, healBonus: 20 },
    notes: "2pc: 速度+6%、速度135/180以上で治癒量+12%/20%",
  },
  {
    id: "amphoreus",
    name: "永遠の地オンパロス",
    kind: "planar",
    selfMods: { cr: 8 },
    teamBuffs: { spdPct: 8 },
    notes: "2pc: 会心率+8%、精霊存在時味方全体の速度+8%（累積不可）",
  },
  {
    id: "thousand_stars",
    name: "千の星が集う街",
    kind: "planar",
    selfMods: { atkPct: 24 },
    teamBuffs: { cd: 12 },
    notes: "2pc: 追加攻撃時攻撃力+24%(2T)、敵撃破で味方全体会心ダメ+12%（累積不可）",
  },
  {
    id: "fairy_paradise",
    name: "夢を紡ぐ妖精の楽園",
    kind: "planar",
    selfMods: { dmgBonus: 36 },
    notes: "2pc: 味方人数4以外で1名超過/不足ごとに与ダメ+9%/12%（最大+36%）",
  },
  {
    id: "vonwacq",
    name: "生命のウェンワーク",
    kind: "planar",
    selfMods: { err: 5 },
    actionAdvanceOnStart: 40,
    notes: "2pc: EP効率+5%、速度120以上で戦闘開始時行動順40%引き上げ",
  },
  {
    id: "drunken_sea",
    name: "酩酊の海域",
    kind: "planar",
    selfMods: { atkPct: 12, categoryDmgBonus: { dot: 24 } },
    notes: "2pc: 攻撃力+12%、攻撃力2400/3600以上で持続ダメ+12%/24%",
  },
  {
    id: "punklorde",
    name: "ステージゼロ：パンクロード",
    kind: "planar",
    selfMods: { elationPower: 8, cd: 32 },
    notes: "2pc: 愉悦度+8%、戦闘中愉悦度40%/80%到達で会心ダメ+20%/32%",
  },
  {
    id: "god_joy",
    name: "神の刹那の愉悦",
    kind: "planar",
    selfMods: { spdPct: 6 },
    actionAdvanceOnStart: 40,
    notes: "2pc: 速度+6%、愉悦度40%以上で戦闘開始時行動順40%引き上げ",
  },
  {
    id: "broken_keel",
    name: "折れた竜骨",
    kind: "planar",
    selfMods: { effRes: 10 },
    teamBuffs: { cd: 10 },
    notes: "2pc: 効果抵抗+10%、効果抵抗30%以上で味方全体会心ダメ+10%",
  },
  {
    id: "stream_heaven",
    name: "天国@配信ルーム",
    kind: "planar",
    selfMods: { cd: 48 },
    notes: "2pc: 会心ダメ+16%、1ターンにSP3消費でさらに+32%(3T、計+48%)",
  },
  {
    id: "space_lab",
    name: "宇宙生命科学研究院",
    kind: "planar",
    selfMods: { dmgBonus: 32 },
    notes: "2pc: 最大EP200超過分1につき与ダメ+0.2%（最大+32%）",
  },
  {
    id: "falling_star_port",
    name: "墜星の出航地",
    kind: "planar",
    selfMods: { cr: 8, cd: 32 },
    notes: "2pc: 会心率+8%、他に開拓仲間がいると会心ダメ+32%",
  },
];

// 実装順（古いものが左上、最も新しいものが右下）
export const CAVERN_RELICS: RelicSetDef[] = [
  ...BASE_CAVERN_RELICS,
  ...RELICS_EXTRA.filter((r) => r.kind === "cavern"),
].sort((a, b) => getRelicReleaseKey(a.id) - getRelicReleaseKey(b.id));

export const PLANAR_ORNAMENTS: RelicSetDef[] = [
  ...BASE_PLANAR_ORNAMENTS,
  ...RELICS_EXTRA.filter((r) => r.kind === "planar"),
].sort((a, b) => getRelicReleaseKey(a.id) - getRelicReleaseKey(b.id));

export const ALL_RELICS: RelicSetDef[] = [...CAVERN_RELICS, ...PLANAR_ORNAMENTS];

const RELIC_MAP = new Map<string, RelicSetDef>(ALL_RELICS.map((r) => [r.id, r]));

export function getRelicById(id: string): RelicSetDef | undefined {
  return RELIC_MAP.get(id);
}
