import type { RelicSetDef } from "../types/sim";
import { getRelicReleaseKey } from "./nanokaAssets";
import { RELICS_EXTRA } from "./relicsExtra";

const BASE_CAVERN_RELICS: RelicSetDef[] = [
  {
    id: "iron_cavalry",
    name: "蝗害を一掃せし鉄騎",
    kind: "cavern",
    selfMods: { be: 16, defIgnore: 25 },
    notes: "撃破特攻+16%、撃破ダメ防御無視10%+超撃破防御無視15%（計25%）",
  },
  {
    id: "scholar",
    name: "知恵の海に溺れる学者",
    kind: "cavern",
    selfMods: {
      cr: 8,
      categoryDmgBonus: { skill: 45, enhancedSkill: 45, ultimate: 20 },
    },
    notes: "会心率+8%、必殺・スキル与ダメ+20%、必殺後次スキル+25%",
  },
  {
    id: "genius",
    name: "星の如く輝く天才",
    kind: "cavern",
    selfMods: { dmgBonus: 10, defIgnore: 20 },
    notes: "量子与ダメ+10%、防御無視10%〜20%",
  },
  {
    id: "poet",
    name: "亡国の悲哀を詠う詩人",
    kind: "cavern",
    selfMods: { dmgBonus: 10, spdPct: -8, cr: 32 },
    notes: "量子与ダメ+10%、速度-8%、低速時会心率+32%",
  },
  {
    id: "hermit",
    name: "星の光を隠した隠者",
    kind: "cavern",
    selfMods: { atkPct: 12, dmgBonus: 12 },
    teamBuffs: { cd: 15 },
    notes: "バリア耐久UP、バリア付与時味方の会心ダメ+15%",
  },
  {
    id: "hero_song",
    name: "凱歌を揚げる英雄",
    kind: "cavern",
    selfMods: { atkPct: 12, spdPct: 6, cd: 30 },
    notes: "攻撃+12%、精霊存在時速度+6%・会心ダメ+30%",
  },
  {
    id: "valkyrie",
    name: "烈陽と雷鳴の武神",
    kind: "cavern",
    selfMods: { spdPct: 12, healBonus: 12 },
    teamBuffs: { cd: 15 },
    notes: "速度+6%+6%、治癒発動時味方全体の会心ダメ+15%",
  },
  {
    id: "savior",
    name: "天地再創の救世主",
    kind: "cavern",
    selfMods: { cr: 8, hpPct: 24 },
    teamBuffs: { dmgBonus: 15 },
    notes: "会心率+8%、精霊展開時HP+24%・味方全体与ダメ+15%",
  },
  {
    id: "spd_2_2",
    name: "速度2×2",
    kind: "cavern",
    selfMods: { spdPct: 12 },
    notes: "メッセンジャー2 + 司祭2 等（速度+12%）",
  },
  {
    id: "captain",
    name: "荒海を越える船長",
    kind: "cavern",
    selfMods: { cd: 16, atkPct: 48 },
    notes: "会心ダメ+16%、味方スキル対象時に攻撃+48%",
  },
  {
    id: "sacerdos",
    name: "再び苦難の道を歩む司祭",
    kind: "cavern",
    selfMods: { spdPct: 6 },
    teamBuffs: { cd: 36 },
    notes: "速度+6%、単体バフ対象に会心ダメ+18%×2層（+36%）",
  },
  {
    id: "prisoner",
    name: "深い牢獄の囚人",
    kind: "cavern",
    selfMods: { atkPct: 12, defIgnore: 18 },
    notes: "攻撃+12%、持続ダメ3種以上で防御無視18%",
  },
  {
    id: "eagle",
    name: "昼夜の狭間を翔ける鷹",
    kind: "cavern",
    selfMods: { dmgBonus: 10 },
    actionAdvanceOnUlt: 25,
    notes: "風与ダメ+10%、必殺技発動後に行動順25%引き上げ",
  },
  {
    id: "magical_girl",
    name: "功績輝く魔法少女",
    kind: "cavern",
    selfMods: { cd: 16, elationPower: 28, defIgnore: 12 },
    notes: "会心ダメ+16%、愉悦度+28%、防御無視12%",
  },
  {
    id: "diviner",
    name: "天命に従う旅の卜者",
    kind: "cavern",
    selfMods: { spdPct: 6, cr: 12 },
    teamBuffs: { elationPower: 18 },
    notes: "速度+6%、会心率+12%、味方全体の愉悦度+18%",
  },
  {
    id: "troupe_actor",
    name: "星灯す夢芝居の伶人",
    kind: "cavern",
    selfMods: { spdPct: 6, elationPower: 20 },
    teamBuffs: { cd: 20, elationPower: 15 },
    notes: "速度+6%、味方全体の会心ダメ+20%・愉悦度+15%",
  },
  {
    id: "pioneer",
    name: "死水に潜る先駆者",
    kind: "cavern",
    selfMods: { dmgBonus: 12, cr: 8, cd: 24 },
    notes: "デバフ敵へ与ダメ+12%、会心率+8%、会心ダメ+24%",
  },
  {
    id: "master_artisan",
    name: "神業を探求する名匠",
    kind: "cavern",
    selfMods: { hpPct: 12, cr: 16, dmgBonus: 24 },
    notes: "HP+12%、HP変動時に会心率+16%・与ダメ+24%",
  },
  {
    id: "grand_duke",
    name: "灰燼を燃やし尽くす大公",
    kind: "cavern",
    selfMods: {
      atkPct: 36,
      categoryDmgBonus: { fua: 20 },
    },
    notes: "追加攻撃与ダメ+20%、多段ヒットで攻撃+36%〜48%",
  },
  {
    id: "navigator_shiken",
    name: "星巡るナビゲーター「シケン」",
    kind: "cavern",
    selfMods: { atkPct: 12, cr: 12, dmgBonus: 28 },
    notes: "攻撃+12%、支援/連携発動時に会心率+12%・与ダメ+28%",
  },
  {
    id: "heretic",
    name: "禁断の果実を貪る異端者",
    kind: "cavern",
    selfMods: { cr: 8, cd: 24, dmgBonus: 24 },
    notes: "SP消費時に強化通常/与ダメ+24%・会心ダメ+24%",
  },
];

const BASE_PLANAR_ORNAMENTS: RelicSetDef[] = [
  {
    id: "kalpagni",
    name: "劫火と蓮灯の鋳煉宮",
    kind: "planar",
    selfMods: { spdPct: 6, be: 40 },
    notes: "速度+6%、炎弱点攻撃時撃破特攻+40%",
  },
  {
    id: "talia_subspace",
    name: "亜空異容所",
    kind: "planar",
    selfMods: { be: 36, spdPct: 6 },
    notes: "撃破特攻+36%、速度+6%",
  },
  {
    id: "banana",
    name: "奇想天外のバナダイス",
    kind: "planar",
    selfMods: { cd: 48 },
    notes: "会心ダメ+16%、召喚物ありでさらに+32%（計+48%）",
  },
  {
    id: "izumo",
    name: "顕世の出雲と高天の神国",
    kind: "planar",
    selfMods: { atkPct: 12, cr: 12 },
    notes: "攻撃+12%、同運命の味方がいると会心率+12%",
  },
  {
    id: "bone_collection",
    name: "静謐な拾骨地",
    kind: "planar",
    selfMods: { hpPct: 12, cd: 28 },
    notes: "最大HP+12%、HP5000以上で会心ダメ+28%",
  },
  {
    id: "lushaka",
    name: "海に沈んだルサカ",
    kind: "planar",
    selfMods: { err: 5 },
    firstSlotAtkPct: 12,
    notes: "EP効率+5%、編成1枠目の攻撃力+12%",
  },
  {
    id: "giant_tree",
    name: "深慮に浸る巨樹",
    kind: "planar",
    selfMods: { spdPct: 6, healBonus: 20 },
    notes: "速度+6%、速度180以上で治癒量+20%",
  },
  {
    id: "amphoreus",
    name: "永遠の地オンパロス",
    kind: "planar",
    selfMods: { cr: 8 },
    teamBuffs: { spdPct: 8 },
    notes: "会心率+8%、精霊存在時味方全体の速度+8%",
  },
  {
    id: "thousand_stars",
    name: "千の星が集う街",
    kind: "planar",
    selfMods: { cr: 8, dmgBonus: 16 },
    teamBuffs: { cd: 12 },
    notes: "会心率+8%、与ダメ+16%、味方会心ダメ+12%",
  },
  {
    id: "fairy_paradise",
    name: "夢を紡ぐ妖精の楽園",
    kind: "planar",
    selfMods: { dmgBonus: 36 },
    notes: "味方人数変化に応じて与ダメ+36%",
  },
  {
    id: "vonwacq",
    name: "生命のウェンワーク",
    kind: "planar",
    selfMods: { err: 5 },
    actionAdvanceOnStart: 40,
    notes: "EP効率+5%、戦闘開始時行動順40%引き上げ",
  },
  {
    id: "drunken_sea",
    name: "酩酊の海域",
    kind: "planar",
    selfMods: { atkPct: 12, categoryDmgBonus: { dot: 24 } },
    notes: "攻撃+12%、持続与ダメ+24%",
  },
  {
    id: "punklorde",
    name: "ステージゼロ：パンクロード",
    kind: "planar",
    selfMods: { elationPower: 20, cd: 24 },
    notes: "愉悦度+20%、アッハタイム中会心ダメ+24%",
  },
  {
    id: "god_joy",
    name: "神の瞬く間の喜び",
    kind: "planar",
    selfMods: { elationPower: 16, spdPct: 6 },
    teamBuffs: { elationPower: 12 },
    notes: "愉悦度+16%、速度+6%、味方愉悦度+12%",
  },
  {
    id: "broken_keel",
    name: "折れた竜骨",
    kind: "planar",
    selfMods: { effRes: 10 },
    teamBuffs: { cd: 10 },
    notes: "効果抵抗+10%、抵抗30%以上で味方全体会心ダメ+10%",
  },
  {
    id: "stream_heaven",
    name: "天国@配信ルーム",
    kind: "planar",
    selfMods: { cd: 48 },
    notes: "会心ダメ+16%、SP3消費ターンにさらに+32%（計+48%）",
  },
  {
    id: "space_lab",
    name: "宇宙生研院",
    kind: "planar",
    selfMods: { atkPct: 12, dmgBonus: 20, cr: 8 },
    notes: "攻撃+12%、連携/必殺与ダメ+20%、会心率+8%",
  },
  {
    id: "falling_star_port",
    name: "墜星の出航地",
    kind: "planar",
    selfMods: { atkPct: 12, cr: 8, dmgBonus: 24 },
    notes: "攻撃+12%、会心率+8%、支援スキル与ダメ+24%",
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
