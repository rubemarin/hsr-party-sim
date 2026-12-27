import type {
  CharacterDef,
  ComputedCharStats,
  LightConeDef,
  PartySlotConfig,
  RelicMains,
  RelicSetDef,
  SimSettings,
  StatMods,
  SubStatKey,
} from "../types/sim";
import {
  FIXED_SUB_KEYS,
  HANDS_ATK_FLAT,
  HEAD_HP_FLAT,
  MAIN_STAT_VALUES,
  SUB_ROLL_AVG,
} from "./constants";

export function mergeStatMods(list: (StatMods | undefined)[]): StatMods {
  const out: StatMods = { categoryDmgBonus: {} };
  for (const m of list) {
    if (!m) continue;
    out.hpPct = (out.hpPct ?? 0) + (m.hpPct ?? 0);
    out.hpFlat = (out.hpFlat ?? 0) + (m.hpFlat ?? 0);
    out.atkPct = (out.atkPct ?? 0) + (m.atkPct ?? 0);
    out.atkFlat = (out.atkFlat ?? 0) + (m.atkFlat ?? 0);
    out.defPct = (out.defPct ?? 0) + (m.defPct ?? 0);
    out.defFlat = (out.defFlat ?? 0) + (m.defFlat ?? 0);
    out.spdFlat = (out.spdFlat ?? 0) + (m.spdFlat ?? 0);
    out.spdPct = (out.spdPct ?? 0) + (m.spdPct ?? 0);
    out.cr = (out.cr ?? 0) + (m.cr ?? 0);
    out.cd = (out.cd ?? 0) + (m.cd ?? 0);
    out.be = (out.be ?? 0) + (m.be ?? 0);
    out.ehr = (out.ehr ?? 0) + (m.ehr ?? 0);
    out.effRes = (out.effRes ?? 0) + (m.effRes ?? 0);
    out.err = (out.err ?? 0) + (m.err ?? 0);
    out.healBonus = (out.healBonus ?? 0) + (m.healBonus ?? 0);
    out.dmgBonus = (out.dmgBonus ?? 0) + (m.dmgBonus ?? 0);
    out.breakDmgBonus = (out.breakDmgBonus ?? 0) + (m.breakDmgBonus ?? 0);
    out.breakEff = (out.breakEff ?? 0) + (m.breakEff ?? 0);
    out.superBreakMult = (out.superBreakMult ?? 0) + (m.superBreakMult ?? 0);
    out.defIgnore = (out.defIgnore ?? 0) + (m.defIgnore ?? 0);
    out.resPen = (out.resPen ?? 0) + (m.resPen ?? 0);
    out.vuln = (out.vuln ?? 0) + (m.vuln ?? 0);
    out.breakVuln = (out.breakVuln ?? 0) + (m.breakVuln ?? 0);
    out.retroVuln = (out.retroVuln ?? 0) + (m.retroVuln ?? 0);
    out.baseRetroDmg = (out.baseRetroDmg ?? 0) + (m.baseRetroDmg ?? 0);
    out.baseRevBreakDmg = (out.baseRevBreakDmg ?? 0) + (m.baseRevBreakDmg ?? 0);
    out.retroDmg = (out.retroDmg ?? 0) + (m.retroDmg ?? 0);
    out.revBreakDmg = (out.revBreakDmg ?? 0) + (m.revBreakDmg ?? 0);
    out.finalAmp = (out.finalAmp ?? 0) + (m.finalAmp ?? 0);
    out.revBreakToughMultBonus = (out.revBreakToughMultBonus ?? 0) + (m.revBreakToughMultBonus ?? 0);
    out.trueDmgMult = (out.trueDmgMult ?? 0) + (m.trueDmgMult ?? 0);
    out.elationPower = (out.elationPower ?? 0) + (m.elationPower ?? 0);
    out.elationSuperBoost = (out.elationSuperBoost ?? 0) + (m.elationSuperBoost ?? 0);
    out.elationCoeff = (out.elationCoeff ?? 0) + (m.elationCoeff ?? 0);
    if (m.categoryDmgBonus) {
      for (const [k, v] of Object.entries(m.categoryDmgBonus)) {
        const key = k as keyof NonNullable<StatMods["categoryDmgBonus"]>;
        out.categoryDmgBonus![key] = (out.categoryDmgBonus![key] ?? 0) + (v ?? 0);
      }
    }
  }
  return out;
}

export function scaleLcMods(mods: StatMods | undefined, superimpose: number, scale = 1.67): StatMods | undefined {
  if (!mods) return undefined;
  const s = Math.max(1, Math.min(5, superimpose));
  const factor = 1 + ((scale - 1) * (s - 1)) / 4;
  const out: StatMods = {};
  for (const [k, v] of Object.entries(mods)) {
    if (typeof v === "number") {
      (out as Record<string, number>)[k] = v * factor;
    } else if (k === "categoryDmgBonus" && v && typeof v === "object") {
      const cat: Record<string, number> = {};
      for (const [ck, cv] of Object.entries(v)) {
        if (typeof cv === "number") cat[ck] = cv * factor;
      }
      out.categoryDmgBonus = cat;
    }
  }
  return out;
}

export function getEidolonMods(char: CharacterDef, eidolon: number): {
  self: StatMods;
  team: StatMods;
  carry: StatMods;
  dmgMult: number;
} {
  const selfList: (StatMods | undefined)[] = [];
  const teamList: (StatMods | undefined)[] = [];
  const carryList: (StatMods | undefined)[] = [];
  let dmgMult = 1.0;

  if (char.eidolons) {
    if (eidolon >= 1 && char.eidolons.e1) {
      selfList.push(char.eidolons.e1.self);
      teamList.push(char.eidolons.e1.team);
      carryList.push(char.eidolons.e1.carry);
      if (char.eidolons.e1.dmgMult) dmgMult *= char.eidolons.e1.dmgMult;
    }
    if (eidolon >= 2 && char.eidolons.e2) {
      selfList.push(char.eidolons.e2.self);
      teamList.push(char.eidolons.e2.team);
      carryList.push(char.eidolons.e2.carry);
      if (char.eidolons.e2.dmgMult) dmgMult *= char.eidolons.e2.dmgMult;
    }
    if (eidolon >= 4 && char.eidolons.e4) {
      selfList.push(char.eidolons.e4.self);
      teamList.push(char.eidolons.e4.team);
      carryList.push(char.eidolons.e4.carry);
      if (char.eidolons.e4.dmgMult) dmgMult *= char.eidolons.e4.dmgMult;
    }
    if (eidolon >= 6 && char.eidolons.e6) {
      selfList.push(char.eidolons.e6.self);
      teamList.push(char.eidolons.e6.team);
      carryList.push(char.eidolons.e6.carry);
      if (char.eidolons.e6.dmgMult) dmgMult *= char.eidolons.e6.dmgMult;
    }
  }
  // E3 / E5 軌跡Lv+2相当の標準補正（キャラ固有定義がなくても自然な凸伸びを再現）
  if (eidolon >= 3) dmgMult *= 1.06;
  if (eidolon >= 5) dmgMult *= 1.06;

  return {
    self: mergeStatMods(selfList),
    team: mergeStatMods(teamList),
    carry: mergeStatMods(carryList),
    dmgMult,
  };
}

function getMainMods(mains: RelicMains): StatMods {
  const m: StatMods = {
    hpFlat: HEAD_HP_FLAT,
    atkFlat: HANDS_ATK_FLAT,
  };
  // Body
  if (mains.body === "cr") m.cr = (m.cr ?? 0) + MAIN_STAT_VALUES.body.cr;
  if (mains.body === "cd") m.cd = (m.cd ?? 0) + MAIN_STAT_VALUES.body.cd;
  if (mains.body === "atkPct") m.atkPct = (m.atkPct ?? 0) + MAIN_STAT_VALUES.body.atkPct;
  if (mains.body === "hpPct") m.hpPct = (m.hpPct ?? 0) + MAIN_STAT_VALUES.body.hpPct;
  if (mains.body === "defPct") m.defPct = (m.defPct ?? 0) + MAIN_STAT_VALUES.body.defPct;
  if (mains.body === "ehr") m.ehr = (m.ehr ?? 0) + MAIN_STAT_VALUES.body.ehr;
  if (mains.body === "heal") m.healBonus = (m.healBonus ?? 0) + MAIN_STAT_VALUES.body.heal;
  // Feet
  if (mains.feet === "spd") m.spdFlat = (m.spdFlat ?? 0) + MAIN_STAT_VALUES.feet.spd;
  if (mains.feet === "atkPct") m.atkPct = (m.atkPct ?? 0) + MAIN_STAT_VALUES.feet.atkPct;
  if (mains.feet === "hpPct") m.hpPct = (m.hpPct ?? 0) + MAIN_STAT_VALUES.feet.hpPct;
  if (mains.feet === "defPct") m.defPct = (m.defPct ?? 0) + MAIN_STAT_VALUES.feet.defPct;
  // Orb
  if (mains.orb === "elemDmg") m.dmgBonus = (m.dmgBonus ?? 0) + MAIN_STAT_VALUES.orb.elemDmg;
  if (mains.orb === "atkPct") m.atkPct = (m.atkPct ?? 0) + MAIN_STAT_VALUES.orb.atkPct;
  if (mains.orb === "hpPct") m.hpPct = (m.hpPct ?? 0) + MAIN_STAT_VALUES.orb.hpPct;
  if (mains.orb === "defPct") m.defPct = (m.defPct ?? 0) + MAIN_STAT_VALUES.orb.defPct;
  // Rope
  if (mains.rope === "err") m.err = (m.err ?? 0) + MAIN_STAT_VALUES.rope.err;
  if (mains.rope === "be") m.be = (m.be ?? 0) + MAIN_STAT_VALUES.rope.be;
  if (mains.rope === "atkPct") m.atkPct = (m.atkPct ?? 0) + MAIN_STAT_VALUES.rope.atkPct;
  if (mains.rope === "hpPct") m.hpPct = (m.hpPct ?? 0) + MAIN_STAT_VALUES.rope.hpPct;
  if (mains.rope === "defPct") m.defPct = (m.defPct ?? 0) + MAIN_STAT_VALUES.rope.defPct;
  return m;
}

/** 各サブステの自由ロール個別上限：min(20, 24 - メイン被り部位数 × 4)（頭HP実数・手ATK実数も1部位被り扱い） */
export function maxFreeRollsForSub(key: SubStatKey, mains: RelicMains): number {
  let blocked = 0;
  if (key === "hpFlat") blocked += 1; // 頭
  if (key === "atkFlat") blocked += 1; // 手
  if (mains.body === key) blocked += 1;
  if (mains.feet === key) blocked += 1;
  if (mains.orb === key) blocked += 1;
  if (mains.rope === key) blocked += 1;
  return Math.min(20, Math.max(0, 24 - blocked * 4));
}

/**
 * サブステ自動配分（固定ロール2×11 + 自由ロール26）
 * 速度目標があれば先に満たし、残りをビルド種別に応じて最適配分する。
 */
export function computeCharStats(params: {
  slotIndex: number;
  slot: PartySlotConfig;
  char: CharacterDef;
  lc: LightConeDef;
  relic: RelicSetDef;
  planar: RelicSetDef;
  partyMods: StatMods;
  settings: SimSettings;
}): { stats: ComputedCharStats; allMods: StatMods; eidolonDmgMult: number } {
  const { slot, char, lc, relic, planar, partyMods, settings } = params;

  const resolvedMains: RelicMains = { ...slot.mains };

  const baseHp = char.base.hp + lc.baseHp;
  const baseAtk = char.base.atk + lc.baseAtk;
  const baseDef = char.base.def + lc.baseDef;
  const lcSelf = scaleLcMods(lc.selfMods, slot.superimpose, lc.superimposeScale);
  // 基礎速度+12系光円錐（アグライア餅・ファイノン餅・星神アッハ餅）は基礎速度そのものに加算する
  // 燃え盛る黎明のように（ファイノン餅）：基礎速度+12(S5:+20) / 防御無視18%(S5:36%)
  const lcBaseSpdBonus =
    lc.id === "thus_burns_the_dawn" || lc.id === "time_woven_into_gold"
      ? 12 + ((20 - 12) * (Math.max(1, Math.min(5, slot.superimpose)) - 1)) / 4
      : (lcSelf?.spdFlat ?? 0);
  const baseSpd = char.base.spd + lcBaseSpdBonus;
  const lcSelfNoBaseSpd: StatMods | undefined = lcSelf
    ? { ...lcSelf, spdFlat: 0 }
    : undefined;
  // 再び花が咲く季節に（緋英餅）：EP効率+10%(S5:16%) ＋ 最大EP120超過分10につき+0.3%(最大超過360=+10.8%)
  const bloomingSeasonErrMod: StatMods | undefined =
    lc.id === "meeting_next_blooming_season"
      ? {
          err:
            10 +
            ((16 - 10) * (Math.max(1, Math.min(5, slot.superimpose)) - 1)) / 4 +
            (Math.min(360, Math.max(0, char.base.maxEp - 120)) / 10) * 0.3,
        }
      : undefined;
  const eid = getEidolonMods(char, slot.eidolon);
  const mainMods = getMainMods(resolvedMains);

  const preSubMods = mergeStatMods([
    char.traceSpd ? { spdFlat: char.traceSpd } : undefined,
    char.selfMods,
    lcSelfNoBaseSpd,
    bloomingSeasonErrMod,
    relic.selfMods,
    planar.selfMods,
    eid.self,
    mainMods,
    partyMods,
  ]);

  // 1. 固定ロール（速度除く11種）
  const subRolls: Partial<Record<SubStatKey, number>> = {};
  for (const k of FIXED_SUB_KEYS) {
    subRolls[k] = settings.fixedRollsPerStat;
  }
  subRolls.spd = 0;

  // 2. 自由ロール配分（手動指定があればそちらを優先、なければ自動最適化）
  const freeAllocated: Partial<Record<SubStatKey, number>> = {};
  const canAddFree = (k: SubStatKey) =>
    (freeAllocated[k] ?? 0) < maxFreeRollsForSub(k, resolvedMains);
  const addFree = (k: SubStatKey, count = 1) => {
    freeAllocated[k] = (freeAllocated[k] ?? 0) + count;
    subRolls[k] = (subRolls[k] ?? 0) + count;
  };

  if (slot.manualSubRolls) {
    for (const [k, v] of Object.entries(slot.manualSubRolls)) {
      const key = k as SubStatKey;
      const num = Math.max(0, Math.min(maxFreeRollsForSub(key, resolvedMains), Math.floor(v ?? 0)));
      addFree(key, num);
    }
  } else {
  let free = Math.max(0, settings.freeRolls);

  const currentSpdNoSub =
    baseSpd * (1 + (preSubMods.spdPct ?? 0) / 100) + (preSubMods.spdFlat ?? 0);

  // 目標速度（手動オーバーライド優先。未指定かつautoOptimizeSpeed有効時は、総AVの行動回数増加境界 120.1/160.1/200.1/240.1 等へスナップ）
  let targetSpd =
    slot.targetSpdOverride && slot.targetSpdOverride > 0
      ? slot.targetSpdOverride
      : (char.targetSpd ?? 0);

  const isLowSpdBuild =
    relic.id === "poet_of_mourning_collapse" ||
    (char.targetSpd !== undefined && char.targetSpd <= 105 && resolvedMains.feet !== "spd");

  if (
    !(slot.targetSpdOverride && slot.targetSpdOverride > 0) &&
    settings.autoOptimizeSpeed !== false &&
    targetSpd > 0 &&
    !isLowSpdBuild
  ) {
    const totalAv = Math.max(50, settings.totalAv);
    const maxSpdRoll = Math.min(free, maxFreeRollsForSub("spd", resolvedMains));
    const maxReachableSpd = currentSpdNoSub + maxSpdRoll * SUB_ROLL_AVG.spd;
    // 行動回数 k=2..10 の境界速度（250AVなら 80.1, 120.1, 160.1, 200.1, 240.1, 280.1 ...）
    const breakpoints: number[] = [];
    for (let k = 2; k <= 10; k++) {
      breakpoints.push(Number(((10000 * k) / totalAv + 0.1).toFixed(1)));
    }
    const isSupportLike =
      char.archetype === "supportSpd" ||
      char.archetype === "supportHp" ||
      char.archetype === "supportAtk";
    const isFastDps =
      char.archetype === "superBreak" ||
      char.archetype === "dot" ||
      char.id === "aglaea" ||
      char.id === "boothill" ||
      char.id === "firefly" ||
      char.id === "rappa";

    if (isSupportLike) {
      // サポート・耐久：200.1が無理なく届く（サブステ10ロール以内）なら200.1、それ以外は160.1（届かなければ120.1）
      const bp200 = breakpoints.find((b) => b >= 199) ?? 200.1;
      const bp160 = breakpoints.find((b) => b >= 159) ?? 160.1;
      const bp120 = breakpoints.find((b) => b >= 119) ?? 120.1;
      if (bp200 <= currentSpdNoSub + Math.min(maxSpdRoll, 10) * SUB_ROLL_AVG.spd) {
        targetSpd = bp200;
      } else if (bp160 <= maxReachableSpd) {
        targetSpd = bp160;
      } else {
        targetSpd = bp120;
      }
    } else if (isFastDps) {
      // 超撃破・DoT・高速アタッカー：160.1が届くなら160.1（200.1が8ロール以内なら200.1）、それ以外は120.1
      const bp200 = breakpoints.find((b) => b >= 199) ?? 200.1;
      const bp160 = breakpoints.find((b) => b >= 159) ?? 160.1;
      const bp120 = breakpoints.find((b) => b >= 119) ?? 120.1;
      if (bp200 <= currentSpdNoSub + Math.min(maxSpdRoll, 8) * SUB_ROLL_AVG.spd) {
        targetSpd = bp200;
      } else if (bp160 <= maxReachableSpd) {
        targetSpd = bp160;
      } else {
        targetSpd = bp120;
      }
    } else {
      // 通常アタッカー：旧135のような中途半端な目標を避け、160.1が7ロール以内で届くなら160.1、そうでなければ120.1（3回行動ギリギリで残りを会心/火力へ）
      const bp160 = breakpoints.find((b) => b >= 159) ?? 160.1;
      const bp120 = breakpoints.find((b) => b >= 119) ?? 120.1;
      if (resolvedMains.feet === "spd" && bp160 <= currentSpdNoSub + Math.min(maxSpdRoll, 7) * SUB_ROLL_AVG.spd) {
        targetSpd = bp160;
      } else {
        targetSpd = bp120;
      }
    }
  }

  if (targetSpd > currentSpdNoSub && free > 0) {
    const needed = Math.ceil((targetSpd - currentSpdNoSub) / SUB_ROLL_AVG.spd);
    const maxSpd = maxFreeRollsForSub("spd", resolvedMains);
    const alloc = Math.min(free, needed, maxSpd);
    addFree("spd", alloc);
    free -= alloc;
  }

  // 残りの自由ロールをアーキタイプ別に最適配分（1ロールずつ限界効用最大化）
  const addSub = (k: SubStatKey) => addFree(k, 1);

  const getCurrentStats = () => {
    const hpPct = (preSubMods.hpPct ?? 0) + (subRolls.hpPct ?? 0) * SUB_ROLL_AVG.hpPct;
    const hpFlat = (preSubMods.hpFlat ?? 0) + (subRolls.hpFlat ?? 0) * SUB_ROLL_AVG.hpFlat;
    const atkPct = (preSubMods.atkPct ?? 0) + (subRolls.atkPct ?? 0) * SUB_ROLL_AVG.atkPct;
    const atkFlat = (preSubMods.atkFlat ?? 0) + (subRolls.atkFlat ?? 0) * SUB_ROLL_AVG.atkFlat;
    const defPct = (preSubMods.defPct ?? 0) + (subRolls.defPct ?? 0) * SUB_ROLL_AVG.defPct;
    const defFlat = (preSubMods.defFlat ?? 0) + (subRolls.defFlat ?? 0) * SUB_ROLL_AVG.defFlat;
    const cr = 5 + (preSubMods.cr ?? 0) + (subRolls.cr ?? 0) * SUB_ROLL_AVG.cr;
    const cd = 50 + (preSubMods.cd ?? 0) + (subRolls.cd ?? 0) * SUB_ROLL_AVG.cd;
    const be = (preSubMods.be ?? 0) + (subRolls.be ?? 0) * SUB_ROLL_AVG.be;
    const ehr = (preSubMods.ehr ?? 0) + (subRolls.ehr ?? 0) * SUB_ROLL_AVG.ehr;
    return {
      hp: baseHp * (1 + hpPct / 100) + hpFlat,
      atk: baseAtk * (1 + atkPct / 100) + atkFlat,
      def: baseDef * (1 + defPct / 100) + defFlat,
      cr,
      cd,
      be,
      ehr,
    };
  };

  while (free > 0) {
    let bestKey: SubStatKey | null = null;
    const arch = char.archetype;

    if (arch === "superBreak") {
      // 撃破特攻最優先 → 速度 → 攻撃%
      const order: SubStatKey[] = ["be", "spd", "atkPct", "hpPct"];
      bestKey = order.find((k) => canAddFree(k)) ?? null;
    } else if (arch === "dot") {
      const cur = getCurrentStats();
      if (cur.ehr < 120 && canAddFree("ehr")) {
        bestKey = "ehr";
      } else {
        const order: SubStatKey[] = ["atkPct", "spd", "ehr", "hpPct"];
        bestKey = order.find((k) => canAddFree(k)) ?? null;
      }
    } else if (arch === "supportSpd") {
      // 目標速度は既に達成済みなので、残りは会心ダメ（サンデー/花火バフ参照）やHP%（フォフォ回復参照）へ配分
      const order: SubStatKey[] =
        char.id === "huohuo"
          ? ["hpPct", "res", "defPct", "spd"]
          : ["cd", "hpPct", "defPct", "res"];
      bestKey = order.find((k) => canAddFree(k)) ?? null;
    } else if (arch === "supportHp") {
      // 目標速度は既に達成済みなので、残りはHP%→会心ダメ→会心率→効果抵抗へ配分（不要な速度過剰振りを防止）
      const order: SubStatKey[] = ["hpPct", "cd", "cr", "res", "defPct"];
      bestKey = order.find((k) => canAddFree(k)) ?? null;
    } else if (arch === "supportAtk") {
      const order: SubStatKey[] = ["atkPct", "spd", "hpPct", "defPct"];
      bestKey = order.find((k) => canAddFree(k)) ?? null;
    } else {
      // 会心アタッカー（ATK / HP / DEF / 愉悦 / 逆撃破）: 期待ダメージ (mainStat * critMult) の限界増分が最大のサブステを選ぶ
      const isRevBreak = char.basic.scaleStat === "reverseBreak";
      const scaleKey: SubStatKey = isRevBreak
        ? "be"
        : arch === "critHp"
          ? "hpPct"
          : arch === "critDef" || arch === "elationDef"
            ? "defPct"
            : "atkPct";
      const candidates: SubStatKey[] = ["cr", "cd", scaleKey];
      let bestGain = -1;
      for (const k of candidates) {
        if (!canAddFree(k)) continue;
        const cur = getCurrentStats();
        const baseMain = isRevBreak
          ? 1 + cur.be / 100
          : scaleKey === "hpPct"
            ? cur.hp
            : scaleKey === "defPct"
              ? cur.def
              : cur.atk;
        const baseCrit = 1 + (Math.min(100, cur.cr) / 100) * (cur.cd / 100);
        const curScore = baseMain * baseCrit;

        let nextMain = baseMain;
        let nextCr = cur.cr;
        let nextCd = cur.cd;
        if (k === "cr") nextCr += SUB_ROLL_AVG.cr;
        if (k === "cd") nextCd += SUB_ROLL_AVG.cd;
        if (k === "be") nextMain += SUB_ROLL_AVG.be / 100;
        if (k === "hpPct") nextMain += (baseHp * SUB_ROLL_AVG.hpPct) / 100;
        if (k === "atkPct") nextMain += (baseAtk * SUB_ROLL_AVG.atkPct) / 100;
        if (k === "defPct") nextMain += (baseDef * SUB_ROLL_AVG.defPct) / 100;

        const nextCrit = 1 + (Math.min(100, nextCr) / 100) * (nextCd / 100);
        const gain = nextMain * nextCrit - curScore;
        if (gain > bestGain) {
          bestGain = gain;
          bestKey = k;
        }
      }
      if (!bestKey) {
        const fallback: SubStatKey[] = ["spd", "atkFlat", "hpPct"];
        bestKey = fallback.find((k) => canAddFree(k)) ?? null;
      }
    }

    if (!bestKey) break;
    addSub(bestKey);
    free -= 1;
  }
  }

  // 最終ステータス集計
  const subMods: StatMods = {
    hpFlat: (subRolls.hpFlat ?? 0) * SUB_ROLL_AVG.hpFlat,
    atkFlat: (subRolls.atkFlat ?? 0) * SUB_ROLL_AVG.atkFlat,
    defFlat: (subRolls.defFlat ?? 0) * SUB_ROLL_AVG.defFlat,
    hpPct: (subRolls.hpPct ?? 0) * SUB_ROLL_AVG.hpPct,
    atkPct: (subRolls.atkPct ?? 0) * SUB_ROLL_AVG.atkPct,
    defPct: (subRolls.defPct ?? 0) * SUB_ROLL_AVG.defPct,
    spdFlat: (subRolls.spd ?? 0) * SUB_ROLL_AVG.spd,
    cr: (subRolls.cr ?? 0) * SUB_ROLL_AVG.cr,
    cd: (subRolls.cd ?? 0) * SUB_ROLL_AVG.cd,
    ehr: (subRolls.ehr ?? 0) * SUB_ROLL_AVG.ehr,
    effRes: (subRolls.res ?? 0) * SUB_ROLL_AVG.res,
    be: (subRolls.be ?? 0) * SUB_ROLL_AVG.be,
  };

  const allMods = mergeStatMods([preSubMods, subMods]);

  const finalHp = baseHp * (1 + (allMods.hpPct ?? 0) / 100) + (allMods.hpFlat ?? 0);
  const finalAtk = baseAtk * (1 + (allMods.atkPct ?? 0) / 100) + (allMods.atkFlat ?? 0);
  const finalDef = baseDef * (1 + (allMods.defPct ?? 0) / 100) + (allMods.defFlat ?? 0);
  const finalSpd = Math.max(
    50,
    baseSpd * (1 + (allMods.spdPct ?? 0) / 100) + (allMods.spdFlat ?? 0),
  );

  // 戦闘前速度（ステータス画面表示用：基礎速度 + 軌跡速度 + 光円錐/遺物2pc/オーナメントの常時速度 + 速度靴 + サブステ速度）
  // ※武神4pc(慈雨+6%)・英雄4pc(精霊+6%)・デーモンハンター4pc(+8%)は戦闘中発動のため戦闘前速度から除外
  const relicPreCombatSpdPct =
    relic.id === "valkyrie"
      ? 6
      : relic.id === "hero_song" || relic.id === "relic_136"
        ? 0
        : (relic.selfMods.spdPct ?? 0);
  const preCombatSpdPct =
    (lcSelf?.spdPct ?? 0) + relicPreCombatSpdPct + (planar.selfMods.spdPct ?? 0);
  const preCombatSpdFlat =
    (char.traceSpd ?? 0) +
    (mainMods.spdFlat ?? 0) +
    (subMods.spdFlat ?? 0);
  const preCombatSpd = Math.max(
    50,
    baseSpd * (1 + preCombatSpdPct / 100) + preCombatSpdFlat,
  );

  // 亡国の悲哀を詠う詩人4pc：戦闘前速度 95未満でCR+32%、110未満でCR+20%、110以上でCR+0%
  if (relic.id === "poet") {
    const poetCrLoss = preCombatSpd >= 110 ? 32 : preCombatSpd >= 95 ? 12 : 0;
    if (poetCrLoss > 0) {
      allMods.cr = (allMods.cr ?? 0) - poetCrLoss;
    }
  }

  const stats: ComputedCharStats = {
    hp: finalHp,
    atk: finalAtk,
    def: finalDef,
    spd: finalSpd,
    preCombatSpd,
    cr: Math.min(100, 5 + (allMods.cr ?? 0)),
    cd: 50 + (allMods.cd ?? 0),
    dmgBonus: allMods.dmgBonus ?? 0,
    be: allMods.be ?? 0,
    ehr: allMods.ehr ?? 0,
    err: 100 + (allMods.err ?? 0),
    breakEff: allMods.breakEff ?? 0,
    superBreakMult: allMods.superBreakMult ?? 0,
    elationPower: (char.elationSpec?.baseElationPower ?? 0) + (allMods.elationPower ?? 0),
    subRolls,
    resolvedMains,
  };

  return { stats, allMods, eidolonDmgMult: eid.dmgMult };
}
