import type {
  BodyMainStat,
  DamageCategory,
  ElementType,
  FeetMainStat,
  OrbMainStat,
  PathType,
  RopeMainStat,
  SubStatKey,
} from "../types/sim";

export const ELEMENT_LABELS: Record<ElementType, string> = {
  physical: "物理",
  fire: "炎",
  ice: "氷",
  lightning: "雷",
  wind: "風",
  quantum: "量子",
  imaginary: "虚数",
};

export const ELEMENT_COLORS: Record<ElementType, string> = {
  physical: "#cbd5e1",
  fire: "#f87171",
  ice: "#60a5fa",
  lightning: "#c084fc",
  wind: "#34d399",
  quantum: "#818cf8",
  imaginary: "#fbbf24",
};

export const PATH_LABELS: Record<PathType, string> = {
  destruction: "壊滅",
  hunt: "巡狩",
  erudition: "知恵",
  harmony: "調和",
  nihility: "虚無",
  preservation: "存護",
  abundance: "豊穣",
  remembrance: "記憶",
  elation: "愉悦",
  finality: "終焉",
};

export const DAMAGE_CATEGORY_LABELS: Record<DamageCategory, string> = {
  basic: "通常攻撃",
  enhancedBasic: "強化通常",
  skill: "戦闘スキル",
  enhancedSkill: "強化スキル",
  ultimate: "必殺技",
  fua: "追加攻撃",
  dot: "持続ダメ",
  break: "弱点撃破",
  superBreak: "超撃破",
  additional: "付加ダメ",
  memo: "記憶の精霊",
  elation: "アッハ/愉悦",
  technique: "秘技",
  trueDmg: "確定ダメ",
};

export const BODY_MAIN_LABELS: Record<BodyMainStat, string> = {
  cr: "会心率",
  cd: "会心ダメ",
  atkPct: "攻撃力%",
  hpPct: "HP%",
  defPct: "防御力%",
  ehr: "効果命中",
  heal: "治癒量",
};

export const FEET_MAIN_LABELS: Record<FeetMainStat, string> = {
  spd: "速度",
  atkPct: "攻撃力%",
  hpPct: "HP%",
  defPct: "防御力%",
};

export const ORB_MAIN_LABELS: Record<OrbMainStat, string> = {
  elemDmg: "属性与ダメ%",
  atkPct: "攻撃力%",
  hpPct: "HP%",
  defPct: "防御力%",
};

export const ROPE_MAIN_LABELS: Record<RopeMainStat, string> = {
  err: "EP回復効率",
  be: "撃破特攻",
  atkPct: "攻撃力%",
  hpPct: "HP%",
  defPct: "防御力%",
};

export const SUB_STAT_LABELS: Record<SubStatKey, string> = {
  hpFlat: "HP実数",
  atkFlat: "攻撃実数",
  defFlat: "防御実数",
  hpPct: "HP%",
  atkPct: "攻撃%",
  defPct: "防御%",
  spd: "速度",
  cr: "会心率",
  cd: "会心ダメ",
  ehr: "効果命中",
  res: "効果抵抗",
  be: "撃破特攻",
};

/** ★5遺物 +15 メインステータス値 */
export const HEAD_HP_FLAT = 705.6;
export const HANDS_ATK_FLAT = 352.8;

export const MAIN_STAT_VALUES = {
  body: {
    cr: 32.4,
    cd: 64.8,
    atkPct: 43.2,
    hpPct: 43.2,
    defPct: 54.0,
    ehr: 43.2,
    heal: 34.56,
  } satisfies Record<BodyMainStat, number>,
  feet: {
    spd: 25.032,
    atkPct: 43.2,
    hpPct: 43.2,
    defPct: 54.0,
  } satisfies Record<FeetMainStat, number>,
  orb: {
    elemDmg: 38.88,
    atkPct: 43.2,
    hpPct: 43.2,
    defPct: 54.0,
  } satisfies Record<OrbMainStat, number>,
  rope: {
    err: 19.44,
    be: 64.8,
    atkPct: 43.2,
    hpPct: 43.2,
    defPct: 54.0,
  } satisfies Record<RopeMainStat, number>,
};

/** ★5遺物 サブステータス 1ロール平均値（中値: 0.9倍基準） */
export const SUB_ROLL_AVG: Record<SubStatKey, number> = {
  hpFlat: 38.1,
  atkFlat: 19.05,
  defFlat: 19.05,
  hpPct: 3.888,
  atkPct: 3.888,
  defPct: 4.86,
  spd: 2.3,
  cr: 2.916,
  cd: 5.832,
  ehr: 3.888,
  res: 3.888,
  be: 5.832,
};

/** 固定ロール対象（速度除く11種） */
export const FIXED_SUB_KEYS: SubStatKey[] = [
  "hpFlat",
  "atkFlat",
  "defFlat",
  "hpPct",
  "atkPct",
  "defPct",
  "cr",
  "cd",
  "ehr",
  "res",
  "be",
];

/** Lv.80 撃破基礎ダメージ定数 */
export const BREAK_BASE_DMG_LV80 = 3767.5533;

/** 属性ごとの弱点撃破倍率 */
export const ELEMENT_BREAK_MULT: Record<ElementType, number> = {
  physical: 2.0,
  fire: 2.0,
  ice: 1.0,
  lightning: 1.0,
  wind: 1.5,
  quantum: 0.5,
  imaginary: 0.5,
};
