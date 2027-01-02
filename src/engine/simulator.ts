import type {
  CharacterDef,
  CharacterSkillSpec,
  CharSimSummary,
  ComputedCharStats,
  DamageCategory,
  DynamicBuffDef,
  LightConeDef,
  PartySlotConfig,
  RelicSetDef,
  SimResult,
  SimSettings,
  StatMods,
  TimelineEvent,
} from "../types/sim";
import { BREAK_BASE_DMG_LV80, ELEMENT_BREAK_MULT } from "./constants";
import { computeCharStats, getEidolonMods, mergeStatMods, scaleLcMods } from "./stats";

interface RunSimInput {
  slots: PartySlotConfig[];
  settings: SimSettings;
  getChar: (id: string) => CharacterDef | undefined;
  getLc: (id: string) => LightConeDef | undefined;
  getRelic: (id: string) => RelicSetDef | undefined;
}

interface ActiveBuff {
  id: string;
  label: string;
  sourceSlot: number;
  target: "self" | "carry" | "team" | "enemy";
  remainingTurns: number;
  stacks: number;
  maxStacks: number;
  mods: StatMods;
}

interface ActorRuntime {
  slotIndex: number;
  slot: PartySlotConfig;
  char: CharacterDef;
  lc: LightConeDef;
  relic: RelicSetDef;
  planar: RelicSetDef;
  baseHp: number;
  baseAtk: number;
  baseDef: number;
  stats: ComputedCharStats;
  allMods: StatMods;
  eidolonDmgMult: number;
  nextAv: number;
  ep: number;
  maxEp: number;
  specialStacks: number;
  enhancedCharges: number;
  actionCount: number;
  ultCount: number;
  normalCount: number;
  skillCount: number;
  fuaCount: number;
  spGenCount: number;
  spConsumedCount: number;
  roundDamages: Record<number, number>;
  fuaCounter: number;
  periodicFuaAv: number;
  totalDamage: number;
  breakdown: Partial<Record<DamageCategory, number>>;
}

function calcDefMult(enemyLevel: number, defIgnorePct: number): number {
  const effDef = (enemyLevel + 20) * Math.max(0, 1 - Math.min(100, defIgnorePct) / 100);
  return 100 / (effDef + 100);
}

function calcResMult(baseResPct: number, resPenPct: number): number {
  const res = (baseResPct - resPenPct) / 100;
  return Math.max(0.1, Math.min(2.0, 1 - res));
}

function calcTargetMult(spec: CharacterSkillSpec, enemyCount: number): number {
  const n = Math.max(1, enemyCount);
  if (spec.aoe) return n;
  if (spec.blastRatio && n > 1) {
    return 1 + spec.blastRatio * Math.min(2, n - 1);
  }
  return 1;
}

function scaleModsByStacks(mods: StatMods, stacks: number): StatMods {
  if (stacks <= 1) return mods;
  const out: StatMods = {};
  for (const [k, v] of Object.entries(mods)) {
    if (typeof v === "number") {
      (out as Record<string, number>)[k] = v * stacks;
    } else if (k === "categoryDmgBonus" && v && typeof v === "object") {
      const cat: Record<string, number> = {};
      for (const [ck, cv] of Object.entries(v)) {
        if (typeof cv === "number") cat[ck] = cv * stacks;
      }
      out.categoryDmgBonus = cat;
    }
  }
  return out;
}

/** 現在のアクティブ動的バフ/デバフを合算してアクターの実効ステータスを返す */
function getEffectiveModsAndStats(actor: ActorRuntime, activeBuffs: ActiveBuff[]) {
  const applicable: StatMods[] = [];
  for (const b of activeBuffs) {
    const match =
      b.target === "team" ||
      b.target === "enemy" ||
      (b.target === "self" && b.sourceSlot === actor.slotIndex) ||
      (b.target === "carry" && actor.slotIndex === 0);
    if (match) {
      applicable.push(scaleModsByStacks(b.mods, b.stacks));
    }
  }

  if (applicable.length === 0) {
    return {
      effMods: actor.allMods,
      hp: actor.stats.hp,
      atk: actor.stats.atk,
      def: actor.stats.def,
      cr: actor.stats.cr,
      cd: actor.stats.cd,
      dmgBonus: actor.stats.dmgBonus,
      be: actor.stats.be,
      breakEff: actor.stats.breakEff,
      superBreakMult: actor.stats.superBreakMult,
      elationPower: actor.stats.elationPower,
      buffCount: 0,
    };
  }

  const dyn = mergeStatMods(applicable);
  const effMods = mergeStatMods([actor.allMods, dyn]);
  const hp = actor.stats.hp + (actor.baseHp * (dyn.hpPct ?? 0)) / 100 + (dyn.hpFlat ?? 0);
  const atk = actor.stats.atk + (actor.baseAtk * (dyn.atkPct ?? 0)) / 100 + (dyn.atkFlat ?? 0);
  const def = actor.stats.def + (actor.baseDef * (dyn.defPct ?? 0)) / 100 + (dyn.defFlat ?? 0);

  return {
    effMods,
    hp,
    atk,
    def,
    cr: Math.min(100, actor.stats.cr + (dyn.cr ?? 0)),
    cd: actor.stats.cd + (dyn.cd ?? 0),
    dmgBonus: actor.stats.dmgBonus + (dyn.dmgBonus ?? 0),
    be: actor.stats.be + (dyn.be ?? 0),
    breakEff: actor.stats.breakEff + (dyn.breakEff ?? 0),
    superBreakMult: actor.stats.superBreakMult + (dyn.superBreakMult ?? 0),
    elationPower: actor.stats.elationPower + (dyn.elationPower ?? 0),
    buffCount: applicable.length,
  };
}

function calcSkillDamage(params: {
  actor: ActorRuntime;
  spec: CharacterSkillSpec;
  settings: SimSettings;
  enemyBroken: boolean;
  activeBuffs: ActiveBuff[];
  isAhaTime?: boolean;
  isRetro?: boolean;
  laughCount?: number;
  elationPowerOverride?: number;
  elationDefIgnoreBonus?: number;
  allowUnbrokenSuperBreak?: boolean;
}): { mainDmg: number; superBreakDmg: number; trueDmg: number; buffCount: number } {
  const {
    actor,
    spec,
    settings,
    enemyBroken,
    activeBuffs,
    isAhaTime,
    isRetro,
    laughCount,
    elationPowerOverride,
    elationDefIgnoreBonus,
    allowUnbrokenSuperBreak,
  } = params;
  const eff = getEffectiveModsAndStats(actor, activeBuffs);

  const defIgnore =
    (eff.effMods.defIgnore ?? 0) +
    (spec.extraDefIgnore ?? 0) +
    ((spec.scaleStat === "elation" || isAhaTime) ? (elationDefIgnoreBonus ?? 0) : 0);
  const defMult = calcDefMult(settings.enemyLevel, defIgnore);
  const resMult = calcResMult(settings.enemyBaseRes, (eff.effMods.resPen ?? 0) + (spec.extraResPen ?? 0));
  const vulnMult = 1 + ((eff.effMods.vuln ?? 0) + (spec.extraVuln ?? 0)) / 100;
  const retroVulnMult = 1 + ((eff.effMods.vuln ?? 0) + (eff.effMods.retroVuln ?? 0)) / 100;
  const breakVulnMult = 1 + ((eff.effMods.vuln ?? 0) + (eff.effMods.breakVuln ?? 0)) / 100;
  const revBreakVulnMult =
    1 + ((eff.effMods.vuln ?? 0) + (eff.effMods.retroVuln ?? 0) + (eff.effMods.breakVuln ?? 0)) / 100;
  const toughMult = enemyBroken ? 1.0 : 0.9;
  const targetMult = calcTargetMult(spec, settings.enemyCount);
  const catBonus = eff.effMods.categoryDmgBonus?.[spec.category] ?? 0;
  const dmgBonusMult = 1 + (eff.dmgBonus + catBonus + (spec.extraDmgPct ?? 0)) / 100;

  let mainDmg = 0;

  if (spec.scaleStat === "break") {
    mainDmg = 0;
  } else if (spec.scaleStat === "reverseBreak") {
    // 逆撃破(スキル)公式：1600 × 倍率 × (削靭/10) × (1+BE) × (1+弱点撃破ダメ) × (1+基礎遡時+基礎逆撃破) × (1+遡時+逆撃破) × (1+終階増幅) × 会心 × 防御 × 被ダメ(全+遡時+撃破) × 耐性 × 撃破状態
    const effTough = Math.max(10, spec.toughness * (1 + eff.breakEff / 100));
    const breakDmgMult = 1 + (eff.effMods.breakDmgBonus ?? 0) / 100;
    const baseFinalMult =
      1 + ((eff.effMods.baseRetroDmg ?? 0) + (eff.effMods.baseRevBreakDmg ?? 0)) / 100;
    const finalDmgMult =
      1 + ((eff.effMods.retroDmg ?? 0) + (eff.effMods.revBreakDmg ?? 0)) / 100;
    const ampMult = 1 + (eff.effMods.finalAmp ?? 0) / 100;
    const cr = Math.min(100, eff.cr + (spec.extraCr ?? 0)) / 100;
    const cd = (eff.cd + (spec.extraCd ?? 0)) / 100;
    const critMult = 1 + cr * cd;
    mainDmg =
      1600 *
      spec.multiplier *
      (effTough / 10) *
      (1 + eff.be / 100) *
      breakDmgMult *
      baseFinalMult *
      finalDmgMult *
      ampMult *
      critMult *
      defMult *
      revBreakVulnMult *
      resMult *
      toughMult *
      targetMult *
      actor.eidolonDmgMult;
  } else if (spec.scaleStat === "elation" || isAhaTime) {
    // 愉悦ダメージ公式（wikiwiki準拠：攻撃力・通常与ダメ無関係）
    // Lv80基礎値(3767.5533×2) × 倍率 × (1+愉悦度%) × (1+上笑%) × (1 + 5*ネタ/(240+ネタ)) × 会心 × 防御 × 耐性 × 被ダメ × 撃破
    const usedElation =
      elationPowerOverride !== undefined
        ? Math.max(eff.elationPower, elationPowerOverride)
        : eff.elationPower;
    const elPower = 1 + usedElation / 100;
    const superBoost = 1 + (eff.effMods.elationSuperBoost ?? 0) / 100;
    const nLaugh = Math.max(0, laughCount ?? (actor.char.elationSpec?.laughAvg ?? 15));
    const laughMult = 1 + (5 * nLaugh) / (240 + nLaugh);
    const cr = Math.min(100, eff.cr + (spec.extraCr ?? 0)) / 100;
    const cd = (eff.cd + (spec.extraCd ?? 0)) / 100;
    const critMult = 1 + cr * cd;
    mainDmg =
      BREAK_BASE_DMG_LV80 *
      2 *
      spec.multiplier *
      elPower *
      superBoost *
      laughMult *
      critMult *
      defMult *
      resMult *
      vulnMult *
      toughMult *
      targetMult *
      actor.eidolonDmgMult;
  } else {
    const scaleVal =
      spec.scaleStat === "hp"
        ? eff.hp
        : spec.scaleStat === "def"
          ? eff.def
          : eff.atk;
    const cr = Math.min(100, eff.cr + (spec.extraCr ?? 0)) / 100;
    const cd = (eff.cd + (spec.extraCd ?? 0)) / 100;
    const critMult = spec.category === "dot" ? 1.0 : 1 + cr * cd;

    const retroMult = isRetro
      ? (1 + (eff.effMods.baseRetroDmg ?? 0) / 100) *
        (1 + (eff.effMods.retroDmg ?? 0) / 100) *
        (1 + (eff.effMods.finalAmp ?? 0) / 100)
      : 1.0;

    mainDmg =
      scaleVal *
      spec.multiplier *
      dmgBonusMult *
      retroMult *
      critMult *
      defMult *
      resMult *
      (isRetro ? retroVulnMult : vulnMult) *
      toughMult *
      targetMult *
      actor.eidolonDmgMult;
  }

  // 超撃破ダメージ（スタレWiki公式式：基礎値 × 削靭/10 × (1+撃破特攻) × 超撃破倍率 × (1+撃破与ダメ枠) × 防御 × 耐性 × 被ダメ）
  let superBreakDmg = 0;
  const totalSbMult = eff.superBreakMult + (spec.superBreakBonus ?? 0);
  const canSuperBreak = enemyBroken || Boolean(allowUnbrokenSuperBreak);
  if (canSuperBreak && totalSbMult > 0 && spec.toughness > 0) {
    const effToughness = spec.toughness * (1 + eff.breakEff / 100);
    const breakDmgMult = 1 + (eff.effMods.breakDmgBonus ?? 0) / 100;
    const lcBreakDefIg =
      actor.lc.id === "lc_23027"
        ? 20 + ((32 - 20) * (Math.max(1, Math.min(5, actor.slot.superimpose)) - 1)) / 4
        : 0;
    const sbDefMult = lcBreakDefIg > 0 ? calcDefMult(settings.enemyLevel, defIgnore + lcBreakDefIg) : defMult;
    superBreakDmg =
      BREAK_BASE_DMG_LV80 *
      (effToughness / 10) *
      (1 + eff.be / 100) *
      (totalSbMult / 100) *
      breakDmgMult *
      sbDefMult *
      resMult *
      breakVulnMult *
      targetMult *
      actor.eidolonDmgMult;
  }

  // 確定ダメージ（キュレネ・ロビン夏空・アッハ等）
  const trueDmgMult = (eff.effMods.trueDmgMult ?? 0) / 100;
  const trueDmg = trueDmgMult > 0 ? (mainDmg + superBreakDmg) * trueDmgMult : 0;

  return { mainDmg, superBreakDmg, trueDmg, buffCount: eff.buffCount };
}

function calcDotDamage(
  actor: ActorRuntime,
  settings: SimSettings,
  enemyBroken: boolean,
  activeBuffs: ActiveBuff[],
  detonateMult = 1.0,
  extraDefIgnore = 0,
  extraVuln = 0,
): number {
  const dot = actor.char.dotSpec;
  if (!dot) return 0;
  const eff = getEffectiveModsAndStats(actor, activeBuffs);
  const stacks = dot.stacks ?? 1;
  const defIgnore = (eff.effMods.defIgnore ?? 0) + (dot.defIgnore ?? 0) + extraDefIgnore;
  const defMult = calcDefMult(settings.enemyLevel, defIgnore);
  const resMult = calcResMult(settings.enemyBaseRes, eff.effMods.resPen ?? 0);
  const vulnMult = 1 + ((eff.effMods.vuln ?? 0) + extraVuln) / 100;
  const toughMult = enemyBroken ? 1.0 : 0.9;
  const catBonus = eff.effMods.categoryDmgBonus?.dot ?? 0;
  const dmgBonusMult = 1 + (eff.dmgBonus + catBonus) / 100;
  const trueMult = 1 + (eff.effMods.trueDmgMult ?? 0) / 100;

  return (
    eff.atk *
    dot.multiplier *
    stacks *
    detonateMult *
    dmgBonusMult *
    defMult *
    resMult *
    vulnMult *
    toughMult *
    trueMult *
    settings.enemyCount *
    actor.eidolonDmgMult
  );
}

export function runSimulation(input: RunSimInput): SimResult {
  const { slots, settings, getChar, getLc, getRelic } = input;
  const warnings: string[] = [];

  const resolved = slots.map((slot, idx) => ({
    idx,
    slot,
    char: getChar(slot.charId),
    lc: getLc(slot.lcId),
    relic: getRelic(slot.relicId),
    planar: getRelic(slot.planarId),
  }));

  if (resolved.some((r) => !r.char || !r.lc || !r.relic || !r.planar)) {
    return {
      totalDamage: 0,
      totalAv: settings.totalAv,
      partyDpa: 0,
      charSummaries: [],
      timeline: [],
      spGenerated: 0,
      spConsumed: 0,
      breakCount: 0,
      warnings: ["未選択のキャラクター・光円錐・遺物があります。"],
    };
  }

  // パーティ内の「終焉」キャラ有無・逆撃破リーダー有無を判定
  const hasFinalityParty = resolved.some((r) => r.char?.path === "finality");
  const hasRevBreakLeader =
    resolved.some((r) => r.char?.id === "firefly_phosphor") ||
    (hasFinalityParty &&
      resolved.some((r) => r.char?.id === "boothill" || r.char?.id === "rappa" || r.char?.id === "lingsha"));
  const hasNakushibito = resolved.some((r) => r.char?.id === "nakushibito");

  // 常時パーティバフ＆キャリー限定バフを集計
  const sharedTeamModsList: (StatMods | undefined)[] = [];
  const carryOnlyModsList: (StatMods | undefined)[] = [];
  let maxSp = settings.maxSp;

  const NON_STACKABLE_TEAM_RELICS = new Set([
    "amphoreus",
    "warrior_goddess",
    "hermit",
    "master_artisan",
    "thousand_stars",
    "diviner",
    "troupe_actor",
    "talia_watchmaker",
    "watchmaker",
  ]);
  const appliedNonStackRelics = new Set<string>();

  for (const r of resolved) {
    const char = r.char!;
    const lc = r.lc!;
    const relic = r.relic!;
    const planar = r.planar!;
    const eid = getEidolonMods(char, r.slot.eidolon);

    // 司祭4pc(sacerdos)は単体スキル/必殺時に動的付与(各装備者につき+18%×最大2層・2T)、伶人4pc(troupe_actor)は愉悦度+16%が単体対象・CD+12%が全体(累積不可)
    let relicTeamBuffs = relic.teamBuffs;
    if (relic.id === "sacerdos") {
      relicTeamBuffs = undefined;
    } else if (relic.id === "troupe_actor" && relic.teamBuffs) {
      if (relic.teamBuffs.elationPower) {
        carryOnlyModsList.push({ elationPower: relic.teamBuffs.elationPower });
      }
      relicTeamBuffs = relic.teamBuffs.cd ? { cd: relic.teamBuffs.cd } : undefined;
    }
    if (relicTeamBuffs && NON_STACKABLE_TEAM_RELICS.has(relic.id)) {
      if (appliedNonStackRelics.has(relic.id)) {
        relicTeamBuffs = undefined;
      } else {
        appliedNonStackRelics.add(relic.id);
      }
    }
    let planarTeamBuffs = planar.teamBuffs;
    if (planarTeamBuffs && NON_STACKABLE_TEAM_RELICS.has(planar.id)) {
      if (appliedNonStackRelics.has(planar.id)) {
        planarTeamBuffs = undefined;
      } else {
        appliedNonStackRelics.add(planar.id);
      }
    }

    sharedTeamModsList.push(
      char.teamBuffs,
      scaleLcMods(lc.teamBuffs, r.slot.superimpose, lc.superimposeScale),
      relicTeamBuffs,
      planarTeamBuffs,
      eid.team,
    );
    carryOnlyModsList.push(char.carryBuffs, eid.carry);
    if (planar.firstSlotAtkPct && r.idx !== 0) {
      carryOnlyModsList.push({ atkPct: planar.firstSlotAtkPct });
    }
    if (char.id === "sparkle") maxSp = Math.min(12, maxSp + (r.slot.eidolon >= 4 ? 3 : 2));
    if (char.id === "rin_tohsaka") maxSp = Math.min(12, maxSp + 2);
    if (char.id === "archer") maxSp = Math.min(12, maxSp + 2); // アーチャー A2「投影魔術」：最大SP+2
    if (lc.id === "dazzling_world") {
      const elCnt = resolved.filter((x) => x.char?.path === "elation").length;
      maxSp += Math.min(3, elCnt);
    }

    // ナクシビト固有ロケ地切替（開拓のロケ地 vs 終焉のロケ地）
    if (char.id === "nakushibito") {
      if (hasFinalityParty) {
        sharedTeamModsList.push({ baseRetroDmg: 15 });
        carryOnlyModsList.push({ retroDmg: 55 }); // 25% + 序曲15%×2層平均
        if (r.slot.eidolon >= 2) carryOnlyModsList.push({ retroDmg: 15 });
        if (r.slot.eidolon >= 6) carryOnlyModsList.push({ finalAmp: 15 });
      } else {
        sharedTeamModsList.push({ cd: 35 });
        carryOnlyModsList.push({ categoryDmgBonus: { skill: 60, enhancedSkill: 60 } });
        if (r.slot.eidolon >= 2) {
          carryOnlyModsList.push({ categoryDmgBonus: { skill: 30, enhancedSkill: 30 } });
        }
      }
    }
    // アベンチュリン・夏 A4「荒波を満喫しよう」＆星神★アッハ昇格効果
    if (char.id === "aventurine_summer") {
      const otherElations = resolved.filter(
        (x) => x.char && x.char.id !== "aventurine_summer" && x.char.path === "elation",
      );
      if (otherElations.length > 0) {
        sharedTeamModsList.push({ elationPower: 20 });
      }
      if (otherElations.length === 1 && otherElations[0].char?.id === "aeon_aha") {
        sharedTeamModsList.push({ spdPct: 15 });
      }
    }
    // 次の嵐へ向かって（ナクシビト餅）：終焉なし時のみ味方全体スキル与ダメ+30%（S5: 50%）
    if (lc.id === "lc_23069" && !hasFinalityParty) {
      const scaledSkill = scaleLcMods(
        { categoryDmgBonus: { skill: 30, enhancedSkill: 30 } },
        r.slot.superimpose,
        1.67,
      );
      sharedTeamModsList.push(scaledSkill);
    }
  }

  const sharedTeamMods = mergeStatMods(sharedTeamModsList);
  const carryMods = mergeStatMods([sharedTeamMods, ...carryOnlyModsList]);

  const actors: ActorRuntime[] = resolved.map((r) => {
    const char = r.char!;
    const lc = r.lc!;
    const relic = r.relic!;
    const planar = r.planar!;
    const partyMods = r.idx === 0 ? carryMods : sharedTeamMods;

    const { stats, allMods, eidolonDmgMult } = computeCharStats({
      slotIndex: r.idx,
      slot: r.slot,
      char,
      lc,
      relic,
      planar,
      partyMods,
      settings,
    });

    const baseAv = 10000 / stats.spd;
    const startAdv = planar.actionAdvanceOnStart ?? 0;
    const initialAv = baseAv * Math.max(0.05, 1 - startAdv / 100);
    const startEp = char.base.maxEp * (char.startEpRatio ?? 0.5) + (lc.epOnStart ?? 0) * (stats.err / 100);

    return {
      slotIndex: r.idx,
      slot: r.slot,
      char,
      lc,
      relic,
      planar,
      baseHp: char.base.hp + lc.baseHp,
      baseAtk: char.base.atk + lc.baseAtk,
      baseDef: char.base.def + lc.baseDef,
      stats,
      allMods,
      eidolonDmgMult,
      nextAv: initialAv,
      ep: Math.min(char.base.maxEp, startEp),
      maxEp: char.base.maxEp,
      specialStacks: char.specialUltStacks ? Math.floor(char.specialUltStacks * 0.5) : 0,
      enhancedCharges: 0,
      actionCount: 0,
      ultCount: 0,
      normalCount: 0,
      skillCount: 0,
      fuaCount: 0,
      spGenCount: 0,
      spConsumedCount: 0,
      roundDamages: {},
      fuaCounter: 0,
      periodicFuaAv:
        char.fua?.trigger === "periodicAv" && char.fua.periodicAv
          ? char.fua.periodicAv
          : Infinity,
      totalDamage: 0,
      breakdown: {},
    };
  });

  // 動的バフ・デバフテーブル
  const activeBuffs: ActiveBuff[] = [];
  // 黄泉：1アクション中の敵デバフ付与検知フラグ（applyDynamicBuffs から立てる）
  let acheronDebuffFlagInSkill = false;
  let acheronInUlt = false;

  const applyDynamicBuffs = (sourceSlot: number, defs?: DynamicBuffDef[]) => {
    if (!defs || defs.length === 0) return;
    for (const def of defs) {
      if (def.target === "enemy") {
        acheronDebuffFlagInSkill = true;
      }
      const existing = activeBuffs.find(
        (b) => b.id === def.id && b.sourceSlot === sourceSlot,
      );
      const maxStacks = def.maxStacks ?? 1;
      if (existing) {
        existing.remainingTurns = Math.max(existing.remainingTurns, def.durationTurns);
        existing.stacks = Math.min(maxStacks, existing.stacks + 1);
        existing.mods = def.mods;
        existing.label = def.label;
      } else {
        activeBuffs.push({
          id: def.id,
          label: def.label,
          sourceSlot,
          target: def.target,
          remainingTurns: def.durationTurns,
          stacks: 1,
          maxStacks,
          mods: def.mods,
        });
      }
    }
    if (defs.some((d) => d.mods.spdPct || d.mods.spdFlat)) {
      rescaleActorAvsForSpeedChange();
    }
  };

  const tickBuffsOnActorTurnEnd = (slotIndex: number) => {
    let spdChanged = false;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      const b = activeBuffs[i];
      const shouldTick =
        (b.target === "self" && b.sourceSlot === slotIndex) ||
        (b.target === "carry" && slotIndex === 0) ||
        (b.target === "team" && b.sourceSlot === slotIndex);
      if (shouldTick) {
        b.remainingTurns -= 1;
        if (b.remainingTurns <= 0) {
          if (b.mods.spdPct || b.mods.spdFlat) spdChanged = true;
          activeBuffs.splice(i, 1);
        }
      }
    }
    if (spdChanged) rescaleActorAvsForSpeedChange();
  };

  const tickEnemyDebuffs = () => {
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].target === "enemy") {
        activeBuffs[i].remainingTurns -= 1;
        if (activeBuffs[i].remainingTurns <= 0) activeBuffs.splice(i, 1);
      }
    }
  };

  const timeline: TimelineEvent[] = [];
  let currentAv = 0;
  let sp = Math.min(maxSp, settings.startSp);
  let spGenerated = 0;
  let spConsumed = 0;
  let enemyToughness = settings.enemyToughness;
  let enemyBroken = false;
  let breakCount = 0;
  let ruanMeiRebreakUsed = false;
  let enemyNextAv = 10000 / Math.max(50, settings.enemySpd);

  // ロビン「協奏」カウントダウン（固定速度90 = 111.11AV、協奏中はロビン自身は行動せず味方攻撃に付加ダメ）
  let robinConcertoEndAv = -1;
  // ホタル「完全燃焼」カウントダウン（固定速度70 = 142.86AV、燃焼中は必殺発動不可）
  let fireflyCombustionEndAv = -1;
  // 各アクターの直前実効速度（動的速度バフ付与・解除時の残りAV再スケーリング用）
  const actorLastEffSpd = actors.map((a) => a.stats.spd);
  const getDynamicSpdBonus = (a: ActorRuntime): number => {
    let pct = 0;
    let flat = 0;
    for (const b of activeBuffs) {
      if (b.id === "_aglaea_supreme") continue; // アグライア至高の姿は専用計算で反映
      const applies =
        b.target === "team" ||
        (b.target === "self" && b.sourceSlot === a.slotIndex) ||
        (b.target === "carry" && a.slotIndex === 0);
      if (!applies) continue;
      if (b.mods.spdPct) pct += b.mods.spdPct * b.stacks;
      if (b.mods.spdFlat) flat += b.mods.spdFlat * b.stacks;
    }
    return a.char.base.spd * (pct / 100) + flat;
  };
  const getEffectiveActorSpd = (a: ActorRuntime): number => {
    return Math.max(10, a.stats.spd + getDynamicSpdBonus(a));
  };
  const rescaleActorAvsForSpeedChange = () => {
    for (const a of actors) {
      const oldSpd = actorLastEffSpd[a.slotIndex];
      const newSpd = getEffectiveActorSpd(a);
      if (Math.abs(newSpd - oldSpd) > 0.01) {
        if (a.nextAv > currentAv + 0.001 && a.nextAv < Infinity) {
          a.nextAv = currentAv + (a.nextAv - currentAv) * (oldSpd / newSpd);
        }
        actorLastEffSpd[a.slotIndex] = newSpd;
      }
    }
  };
  // ホタル・燐光（終焉エネルギー1000 / 終焉の巡唱: 基礎速度70=142.86AV / 残火100で必殺発動 / 連携「星の願い」）
  let starWishStacks = 0;
  const ffPhosphorActor = actors.find((a) => a.char.id === "firefly_phosphor");
  const tbFinActor = actors.find((a) => a.char.id === "trailblazer_finality");
  let ffPhosphorFinalityEnergy = ffPhosphorActor
    ? Math.min(
        1000,
        (ffPhosphorActor.slot.eidolon >= 1 ? 300 : 0) +
          (tbFinActor ? 250 : 0) +
          10 * Math.max(1, settings.enemyCount) * 4, // 秘技(全体削靭10)による開幕終焉エネ獲得
      )
    : 0;
  let ffPhosphorChorusEndAv = -1;
  let ffPhosphorEmberglow = 0;
  let ffPhosphorE1ChorusEnergy = 0;
  let tbFinA4ChorusCount = 0;
  let ffPhosphorContraToughness = 0;

  const syncFfPhosphorChorusBuff = (active: boolean) => {
    if (!ffPhosphorActor) return;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id === "_ff_phosphor_chorus_self" || activeBuffs[i].id === "_ff_phosphor_chorus_team") {
        activeBuffs.splice(i, 1);
      }
    }
    if (active) {
      activeBuffs.push({
        id: "_ff_phosphor_chorus_self",
        label: "終焉・逆撃破(速度+60/CR+20%)",
        sourceSlot: ffPhosphorActor.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { spdFlat: 60, cr: 20 },
      });
      activeBuffs.push({
        id: "_ff_phosphor_chorus_team",
        label: "終焉の巡唱(味方BE+30%)",
        sourceSlot: ffPhosphorActor.slotIndex,
        target: "team",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { be: 30 },
      });
    }
  };

  const enterFfPhosphorChorus = () => {
    if (!ffPhosphorActor) return;
    ffPhosphorFinalityEnergy = 0;
    ffPhosphorChorusEndAv = currentAv + 10000 / 70; // 基礎速度70 = 142.86AV
    ffPhosphorE1ChorusEnergy = 0;
    tbFinA4ChorusCount = 0;
    ffPhosphorContraToughness = 0;
    syncFfPhosphorChorusBuff(true);
    rescaleActorAvsForSpeedChange();
    // A6(Limpid Heart): 終焉・逆撃破状態に入る時、行動順100%前進
    ffPhosphorActor.nextAv = currentAv;
    // 末路から始まる旅立ち(lc_23070): 終焉の巡唱開始時、開拓者EP+20固定回復
    if (tbFinActor && tbFinActor.lc.id === "lc_23070") {
      tbFinActor.ep = Math.min(tbFinActor.maxEp, tbFinActor.ep + 20);
    }
  };

  const addFfPhosphorFinalityEnergy = (amount: number) => {
    if (!ffPhosphorActor || amount <= 0) return;
    ffPhosphorFinalityEnergy = Math.min(1000, ffPhosphorFinalityEnergy + amount);
    if (currentAv >= ffPhosphorChorusEndAv && ffPhosphorFinalityEnergy >= 1000) {
      enterFfPhosphorChorus();
    }
  };

  const addFfPhosphorEmberglow = (amount: number) => {
    if (!ffPhosphorActor || amount <= 0) return;
    ffPhosphorEmberglow = Math.min(100, ffPhosphorEmberglow + amount);
  };
  // ロビン・夏空の歌 動的ムード状態（秘技で初期ムード6・フィーバー中は速度140カウントダウンで50%消費）
  const robinSummerActor = actors.find((a) => a.char.id === "robin_summer");
  let robinSummerMood = robinSummerActor ? 6 : 0;
  let robinSummerFever = false;
  let robinSummerCountdownAv = Infinity;
  let robinSummerSpecialGuestTurns = 0;
  const robinSummerMoodCap = robinSummerActor && robinSummerActor.slot.eidolon >= 2 ? 70 : 50;

  const syncRobinSummerDynamicBuffs = () => {
    if (!robinSummerActor) return;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id.startsWith("_rs_mood_")) activeBuffs.splice(i, 1);
    }
    const members = robinSummerMood >= 12 ? 3 : robinSummerMood >= 6 ? 2 : 1;
    const vulnVal = members === 3 ? 16 : members === 2 ? 12 : 8;
    activeBuffs.push({
      id: "_rs_mood_vuln",
      label: `夏空フライト(${members}体)`,
      sourceSlot: robinSummerActor.slotIndex,
      target: "enemy",
      remainingTurns: 99,
      stacks: 1,
      maxStacks: 1,
      mods: { vuln: vulnVal },
    });
    if (robinSummerFever) {
      activeBuffs.push({
        id: "_rs_mood_fever_team",
        label: `フィーバー防御無視(ムード${robinSummerMood})`,
        sourceSlot: robinSummerActor.slotIndex,
        target: "team",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { defIgnore: 15 + robinSummerMood * 0.5 },
      });
      activeBuffs.push({
        id: "_rs_mood_fever_self",
        label: `フィーバー与ダメ(ムード${robinSummerMood})`,
        sourceSlot: robinSummerActor.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { dmgBonus: 60 + robinSummerMood * 2.0 },
      });
    }
    // A2「ハーモニーを離れて」：全味方に個別付与（HP参照キャラにはCDバフ、攻撃力参照キャラにはHP→ATK変換バフ）
    const rsEffHp = getEffectiveModsAndStats(robinSummerActor, activeBuffs).hp;
    for (const ally of actors) {
      if (ally.slotIndex === robinSummerActor.slotIndex) continue;
      const isHpScaler =
        ally.char.archetype === "critHp" ||
        ally.char.archetype === "supportHp" ||
        ally.char.basic.scaleStat === "hp" ||
        ally.char.skill.scaleStat === "hp";
      const a2Mods: StatMods = !isHpScaler
        ? { atkFlat: rsEffHp * (0.16 + robinSummerMood * 0.004) }
        : { cd: 40 + robinSummerMood * 1.5 };
      activeBuffs.push({
        id: `_rs_mood_a2_${ally.slotIndex}`,
        label: `ハーモニーを離れて(ムード${robinSummerMood})`,
        sourceSlot: ally.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: a2Mods,
      });
    }
  };

  const addRobinSummerMood = (amount: number) => {
    if (!robinSummerActor || amount <= 0) return;
    const prev = robinSummerMood;
    robinSummerMood = Math.min(robinSummerMoodCap, robinSummerMood + amount);
    if (prev < 6 && robinSummerMood >= 6) gainEp(robinSummerActor, 20, true);
    if (!robinSummerFever && robinSummerMood >= 12) {
      robinSummerFever = true;
      gainEp(robinSummerActor, 20, true);
      if (robinSummerActor.slot.eidolon >= 4) {
        robinSummerMood = Math.min(robinSummerMoodCap, robinSummerMood + 12);
      }
      if (robinSummerActor.slot.eidolon >= 6) {
        gainEp(robinSummerActor, 140, true);
      }
      robinSummerCountdownAv = currentAv + 10000 / 140;
      robinSummerActor.nextAv = Infinity; // フィーバー中は本体待機状態
    }
    syncRobinSummerDynamicBuffs();
  };

  const onAllyAttackForRobinSummer = (attacker: ActorRuntime) => {
    if (!robinSummerActor || attacker.slotIndex === robinSummerActor.slotIndex) return;
    let gain = 1;
    if (attacker.slotIndex === 0 && robinSummerSpecialGuestTurns > 0) gain += 2;
    if (robinSummerActor.slot.eidolon >= 2) gain += 2;
    addRobinSummerMood(gain);
    gainEp(robinSummerActor, 3, false); // A4 グルーヴEP+3（ERR適用）
  };

  if (robinSummerActor) {
    const baseAv = 10000 / robinSummerActor.stats.spd;
    robinSummerActor.nextAv = Math.max(0, robinSummerActor.nextAv - baseAv * 0.2);
    syncRobinSummerDynamicBuffs();
  }

  // 星神★アッハ 動的初期化（開幕願力0・A6: 開幕行動順30%前進 + 実効速度125/150以上で愉悦度+120%/150%、E1: 開幕願力+5）
  const aeonAhaActor = actors.find((a) => a.char.id === "aeon_aha");
  const aveSummerActor = actors.find((a) => a.char.id === "aventurine_summer");
  if (aveSummerActor) {
    applyDynamicBuffs(aveSummerActor.slotIndex, [
      { id: "ave_summer_ult_spd", label: "波乗り(速度+30%)", target: "self", durationTurns: 2, mods: { spdPct: 30 } },
    ]);
  }
  let aveSummerHeat = 0;
  let aveSummerAllInReady = false;
  let inAveSummerCheer = false;
  let aeonAhaE6Used = false;
  let aeonAhaLaugh40Triggered = false;
  if (aeonAhaActor) {
    aeonAhaActor.specialStacks = 0;
    const baseAv = 10000 / aeonAhaActor.stats.spd;
    aeonAhaActor.nextAv = Math.max(0, aeonAhaActor.nextAv - baseAv * 0.3);
    if (aeonAhaActor.slot.eidolon >= 1) {
      aeonAhaActor.specialStacks = Math.min(10, aeonAhaActor.specialStacks + 5);
    }
    const spdBonusElation =
      aeonAhaActor.stats.spd >= 150 ? 150 : aeonAhaActor.stats.spd >= 125 ? 120 : 0;
    if (spdBonusElation > 0) {
      activeBuffs.push({
        id: "_aeon_aha_a6_spd_elation",
        label: `箱の中に秘められた世界(愉悦度+${spdBonusElation}%)`,
        sourceSlot: aeonAhaActor.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { elationPower: spdBonusElation },
      });
    }
  }

  const hasElationParty = actors.some(
    (a) => a.char.path === "elation" || a.char.elationSpec,
  );
  // アッハの速度計算式（wikiwiki準拠）：基礎速度(通常80、星神★アッハ編成時はアッハ基礎速度94+餅12) + 1位×0.2 + 2位×0.1 + 3位×0.05 + 4位×0.025
  const elationSpds = actors
    .filter((a) => a.char.path === "elation" || a.char.elationSpec)
    .map((a) => a.stats.spd)
    .sort((a, b) => b - a);
  const ahaBaseSpd = aeonAhaActor
    ? aeonAhaActor.char.base.spd + (aeonAhaActor.lc.id === "when_first_aha_rings" ? 12 : 0)
    : 80;
  const ahaSpeed =
    ahaBaseSpd +
    (elationSpds[0] ?? 0) * 0.2 +
    (elationSpds[1] ?? 0) * 0.1 +
    (elationSpds[2] ?? 0) * 0.05 +
    (elationSpds[3] ?? 0) * 0.025;
  const ahaBaseAv = 10000 / Math.max(80, ahaSpeed);
  let ahaTimeNextAv = hasElationParty ? ahaBaseAv : Infinity;
  // 動的 爆笑ネタ（チーム共有）＆ 爆笑の褒美（各キャラ別・アッハタイム終了時に変換、2T継続）
  let laughPool = aeonAhaActor
    ? aeonAhaActor.lc.id === "when_first_aha_rings"
      ? 10
      : 0
    : hasElationParty
      ? 20
      : 0;
  const laughRewards: number[] = actors.map(() => (hasElationParty ? 10 : 0));

  // 銀狼LV.999 動的状態（A2速度愉悦・シークレットスコアCR/CD自動変換・無敵プレイヤー結界）
  const sw999Actor = actors.find((a) => a.char.id === "silverwolf_999");
  let sw999SecretScore = 0;
  let sw999Invincible = false;

  const syncSw999ScoreBuff = () => {
    if (!sw999Actor) return;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id === "_sw999_score_crit") activeBuffs.splice(i, 1);
    }
    if (sw999SecretScore <= 0) return;
    const baseCr = sw999Actor.stats.cr;
    const neededCr = Math.max(0, 100 - baseCr);
    const scoreForCr = Math.min(sw999SecretScore, neededCr / 0.4);
    const crGain = scoreForCr * 0.4;
    const remainScore = Math.max(0, sw999SecretScore - scoreForCr);
    const cdGain = remainScore * 0.8;
    activeBuffs.push({
      id: "_sw999_score_crit",
      label: `シークレットスコア(${sw999SecretScore})`,
      sourceSlot: sw999Actor.slotIndex,
      target: "self",
      remainingTurns: 99,
      stacks: 1,
      maxStacks: 1,
      mods: { cr: crGain, cd: cdGain },
    });
  };

  const addLaughPool = (n: number) => {
    if (!hasElationParty || n <= 0) return;
    laughPool += n;
    if (aeonAhaActor && !aeonAhaLaugh40Triggered && laughPool >= 40) {
      aeonAhaLaugh40Triggered = true;
      aeonAhaActor.specialStacks = Math.min(10, aeonAhaActor.specialStacks + 1);
      applyDynamicBuffs(aeonAhaActor.slotIndex, [
        {
          id: "aeon_aha_talent_cd",
          label: "爆笑ネタ40達成(味方CD+40%)",
          target: "team",
          durationTurns: 3,
          mods: { cd: 40 },
        },
      ]);
    }
    if (sw999Actor) {
      const cap = aeonAhaActor ? 360 : 240;
      sw999SecretScore = Math.min(cap, sw999SecretScore + n);
      sw999Actor.specialStacks = sw999SecretScore;
      syncSw999ScoreBuff();
    }
    if (hibanaActor) {
      syncHibanaLaughBuffs();
    }
  };

  if (sw999Actor) {
    // A2「偽エンディングのRTA攻略」：速度160以上で愉悦度+50%、超過速度1毎に+2%（超過最大100）
    if (sw999Actor.stats.spd >= 160) {
      const over = Math.min(100, sw999Actor.stats.spd - 160);
      const bonus = 50 + over * 2;
      activeBuffs.push({
        id: "_sw999_a2_spd_elation",
        label: `RTA攻略(愉悦度+${bonus.toFixed(0)}%)`,
        sourceSlot: sw999Actor.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { elationPower: bonus },
      });
    }
    if (aeonAhaActor) {
      // 愉悦の万象★ホログラムの幻：昇格時CD+40%
      activeBuffs.push({
        id: "_sw999_hologram_cd",
        label: "ホログラムの幻(CD+40%)",
        sourceSlot: sw999Actor.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { cd: 40 },
      });
    }
  }

  // 緋英 動的状態（会心ダメ20%愉悦変換・EP⇔爆笑の褒美相互連動・累計EP240キツネ先生・EP超過60・累計褒美480次回必殺1.75倍・E6上笑）
  const feiyinActor = actors.find((a) => a.char.id === "feiyin");
  let feiyinOverflowEp = 0;
  let feiyinEpAccum = 0;
  let feiyinTotalRewardAccum = 0;
  let feiyinNextUltBoosted = false;
  let feiyinUltCount = 0;
  let inFeiyinKitsune = false;

  const syncFeiyinDynamicBuffs = () => {
    if (!feiyinActor) return;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id === "_feiyin_cd_elation" || activeBuffs[i].id === "_feiyin_e6_super") {
        activeBuffs.splice(i, 1);
      }
    }
    // 現在の会心ダメージ（基礎＋動的バフ）の20%分を愉悦度に変換
    let extraCd = 0;
    for (const b of activeBuffs) {
      if (b.target === "team" || (b.target === "self" && b.sourceSlot === feiyinActor.slotIndex)) {
        extraCd += (b.mods.cd ?? 0) * b.stacks;
      }
    }
    const curCd = feiyinActor.stats.cd + extraCd;
    const elationFromCd = curCd * 0.2;
    activeBuffs.push({
      id: "_feiyin_cd_elation",
      label: `青春(愉悦度+${elationFromCd.toFixed(1)}%)`,
      sourceSlot: feiyinActor.slotIndex,
      target: "self",
      remainingTurns: 99,
      stacks: 1,
      maxStacks: 1,
      mods: { elationPower: elationFromCd },
    });
    if (feiyinActor.slot.eidolon >= 6) {
      const reward = laughRewards[feiyinActor.slotIndex] ?? 0;
      const superBonus = Math.min(10, Math.floor(reward / 100)) * 2;
      if (superBonus > 0) {
        activeBuffs.push({
          id: "_feiyin_e6_super",
          label: `E6上笑(+${superBonus}%)`,
          sourceSlot: feiyinActor.slotIndex,
          target: "self",
          remainingTurns: 99,
          stacks: 1,
          maxStacks: 1,
          mods: { elationSuperBoost: superBonus },
        });
      }
    }
  };

  const applyBloomingSeasonVuln = (caster: ActorRuntime) => {
    if (caster.lc.id !== "meeting_next_blooming_season") return;
    const s = Math.max(1, Math.min(5, caster.slot.superimpose));
    const vulnVal = 15 + ((30 - 15) * (s - 1)) / 4;
    applyDynamicBuffs(caster.slotIndex, [
      {
        id: "lc_blooming_season_vuln",
        label: `再び花が咲く季節に(敵被ダメ+${vulnVal}%)`,
        target: "enemy",
        durationTurns: 2,
        mods: { vuln: vulnVal },
      },
    ]);
  };

  const addFeiyinReward = (amount: number, triggerEp = true) => {
    if (!feiyinActor || amount <= 0) return;
    laughRewards[feiyinActor.slotIndex] = (laughRewards[feiyinActor.slotIndex] ?? 0) + amount;
    feiyinTotalRewardAccum += amount;
    if (feiyinTotalRewardAccum >= 480) {
      feiyinTotalRewardAccum -= 480;
      feiyinNextUltBoosted = true;
    }
    syncFeiyinDynamicBuffs();
    if (triggerEp) {
      gainEp(feiyinActor, Math.min(100, amount), false, true, false);
    }
  };

  // 開拓者・愉悦 動的状態（A2攻撃力→愉悦変換・秘技3T愉悦+20%・天賦EP10&ネタ+3・スキル褒美+20&最大褒美30%愉悦追撃・必殺CDバフ&即愉悦スキル/行動順50%前進・E1/E2/E4/E6）
  const tbElationActor = actors.find((a) => a.char.id === "trailblazer_elation");
  let tbElationE1Stacks = 0;
  let tbElationA6Ready = false;

  const applyElationBlessingLc = (caster: ActorRuntime, targetSlot: number) => {
    if (caster.lc.id !== "lc_24006") return;
    const s = Math.max(1, Math.min(5, caster.slot.superimpose));
    const elatVal = 12 + ((24 - 12) * (s - 1)) / 4;
    applyDynamicBuffs(targetSlot, [
      {
        id: `lc_24006_elation_${targetSlot}`,
        label: `愉悦溢れる祝福(愉悦度+${elatVal}%)`,
        target: "self",
        durationTurns: 2,
        mods: { elationPower: elatVal },
      },
    ]);
  };

  if (tbElationActor) {
    // A2「愉快痛快」：攻撃力1000超過200毎に自身愉悦度+10%（最大+60%）
    const atkOver = Math.max(0, tbElationActor.stats.atk - 1000);
    const a2Elation = Math.min(60, Math.floor(atkOver / 200) * 10);
    if (a2Elation > 0) {
      activeBuffs.push({
        id: "_tb_elation_a2",
        label: `愉快痛快(愉悦度+${a2Elation}%)`,
        sourceSlot: tbElationActor.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { elationPower: a2Elation },
      });
    }
    // 秘技「燃えてきた！」：開幕3T 味方全体愉悦度+20%（高確率側）
    applyDynamicBuffs(tbElationActor.slotIndex, [
      {
        id: "tb_elation_tech",
        label: "燃えてきた！(味方愉悦度+20%)",
        target: "team",
        durationTurns: 3,
        mods: { elationPower: 20 },
      },
    ]);
  }

  // 不死途 動的状態（初期チャージ2+秘技1=3・暴食スタック・A4追撃+10%/層・A6味方追撃CD+80%・必殺暴食4層連打・E1後半36%・E4/E6・或る嘘の終幕）
  const fushitoActor = actors.find((a) => a.char.id === "fushito");
  let fushitoCharge = fushitoActor ? 3 : 0; // 初期2 + 秘技1 = 上限3
  let fushitoGluttony = 0;
  let fushitoE6Stacks = 0;
  let inFushitoFua = false;
  const lieLcFuaCounts = actors.map(() => 0);

  const applyEndOfLieShadow = (wielder: ActorRuntime) => {
    if (wielder.lc.id !== "end_of_a_certain_lie") return;
    const s = Math.max(1, Math.min(5, wielder.slot.superimpose));
    const atkVal = 40 + ((80 - 40) * (s - 1)) / 4;
    const vulnVal = 20 + ((30 - 20) * (s - 1)) / 4;
    applyDynamicBuffs(wielder.slotIndex, [
      {
        id: `lc_end_of_lie_atk_${wielder.slotIndex}`,
        label: `影喰い(ATK+${atkVal}%)`,
        target: "self",
        durationTurns: 3,
        mods: { atkPct: atkVal },
      },
      {
        id: "lc_end_of_lie_vuln",
        label: `影喰い(敵被ダメ+${vulnVal}%)`,
        target: "enemy",
        durationTurns: 3,
        mods: { vuln: vulnVal },
      },
    ]);
  };

  for (const a of actors) {
    if (a.lc.id === "end_of_a_certain_lie") {
      applyEndOfLieShadow(a);
    }
  }

  const syncFushitoDynamicBuffs = () => {
    if (!fushitoActor) return;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id === "_fushito_gluttony" || activeBuffs[i].id === "_fushito_e1_vuln") {
        activeBuffs.splice(i, 1);
      }
    }
    if (fushitoGluttony > 0 || fushitoE6Stacks > 0) {
      activeBuffs.push({
        id: "_fushito_gluttony",
        label: `暴食${fushitoGluttony}層(追撃+${fushitoGluttony * 10}%)`,
        sourceSlot: fushitoActor.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: {
          categoryDmgBonus: fushitoGluttony > 0 ? { fua: fushitoGluttony * 10 } : undefined,
          dmgBonus: fushitoE6Stacks * 4,
        },
      });
    }
    if (fushitoActor.slot.eidolon >= 1) {
      const e1Vuln = currentAv >= settings.totalAv / 2 ? 36 : 24;
      activeBuffs.push({
        id: "_fushito_e1_vuln",
        label: `E1満月(敵被ダメ+${e1Vuln}%)`,
        sourceSlot: fushitoActor.slotIndex,
        target: "enemy",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { vuln: e1Vuln },
      });
    }
  };

  const addFushitoGluttony = (n: number) => {
    if (!fushitoActor || n <= 0) return;
    const cap = fushitoActor.slot.eidolon >= 2 ? 18 : 12;
    fushitoGluttony = Math.min(cap, fushitoGluttony + n);
    if (fushitoActor.slot.eidolon >= 6) {
      fushitoE6Stacks = Math.min(30, fushitoE6Stacks + n);
    }
    syncFushitoDynamicBuffs();
  };

  // パール 動的状態（A2防御→愉悦・E1愉悦人数バフ・深層学習チャージ・美学の底本参照追撃・A6底本必殺EP+90・愉悦4名追加ターン・サポート型愉悦スキル・明日に捧げる色）
  const pearlActor = actors.find((a) => a.char.id === "pearl");
  const elationAllyCount = actors.filter((a) => a.char.path === "elation").length;
  // パール美学の底本選定AI：
  // 基本はメインアタッカー(slot 0)。ただしslot 0が無凸〜1凸の銀狼LV.999(eidolon < 2)なら銀狼を避け、爻光→星神★アッハ→他愉悦→他味方の順で選ぶ（銀狼2凸以上なら銀狼でOK）
  const pearlModelActor = (() => {
    if (!pearlActor) return undefined;
    const mainCarry = actors.find((a) => a.slotIndex === 0 && a.slotIndex !== pearlActor.slotIndex);
    const avoidSw999 =
      mainCarry && mainCarry.char.id === "silverwolf_999" && mainCarry.slot.eidolon < 2;
    if (mainCarry && !avoidSw999) return mainCarry;
    return (
      actors.find((a) => a.slotIndex !== pearlActor.slotIndex && a.char.id === "aeon_aha") ??
      actors.find((a) => a.slotIndex !== pearlActor.slotIndex && a.char.id === "yaoguang") ??
      actors.find(
        (a) =>
          a.slotIndex !== pearlActor.slotIndex &&
          a.char.path === "elation" &&
          !(a.char.id === "silverwolf_999" && a.slot.eidolon < 2),
      ) ??
      actors.find((a) => a.slotIndex !== pearlActor.slotIndex)
    );
  })();
  const pearlRewardCap = aeonAhaActor ? 75 : 50;
  let pearlA6Ready = false;
  let pearlElationFollowMult = 0;
  const pearlElationFollowReady = actors.map(() => false);
  let pearlExtraTurnState: { slotIndex: number; rewardBonus: number; laughBonus: number; savedNextAv: number } | null = null;

  const addPearlReward = (n: number) => {
    if (!pearlActor || n <= 0) return;
    laughRewards[pearlActor.slotIndex] = Math.min(
      pearlRewardCap,
      (laughRewards[pearlActor.slotIndex] ?? 0) + n,
    );
  };

  const syncPearlDeepLearningBuff = () => {
    if (!pearlActor || pearlActor.slot.eidolon < 6) return;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id === "_pearl_e6_respen") activeBuffs.splice(i, 1);
    }
    if (pearlActor.enhancedCharges > 0) {
      activeBuffs.push({
        id: "_pearl_e6_respen",
        label: "E6深層学習(味方耐性貫通+20%)",
        sourceSlot: pearlActor.slotIndex,
        target: "team",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { resPen: 20 },
      });
    }
  };

  const triggerPearlElationSkill = (caster: ActorRuntime) => {
    const baseMult =
      elationAllyCount >= 4 ? 0.4 : elationAllyCount === 3 ? 0.2 : elationAllyCount === 2 ? 0.15 : 0.1;
    pearlElationFollowMult = baseMult * (caster.slot.eidolon >= 4 ? 2 : 1);
    for (let i = 0; i < actors.length; i++) {
      pearlElationFollowReady[i] = true;
    }
    // 明日に捧げる色（パール餅）：味方全体愉悦スキル時、敵被ダメ+22%(S5:44%) 3T＆EP固定+10
    if (caster.lc.id === "colors_for_tomorrow") {
      const s = Math.max(1, Math.min(5, caster.slot.superimpose));
      const vulnVal = 22 + ((44 - 22) * (s - 1)) / 4;
      applyDynamicBuffs(caster.slotIndex, [
        {
          id: "lc_colors_tomorrow_vuln",
          label: `明日に捧げる色(敵被ダメ+${vulnVal}%)`,
          target: "enemy",
          durationTurns: 3,
          mods: { vuln: vulnVal },
        },
      ]);
      gainEp(caster, 10, true);
    }
  };

  if (pearlActor) {
    // A2「万物の洞察」：DEF2400以上で自身愉悦+32%、超過100毎+3%(超過最大3600)
    if (pearlActor.stats.def >= 2400) {
      const overDef = Math.min(3600, pearlActor.stats.def - 2400);
      const a2Elat = 32 + Math.floor(overDef / 100) * 3;
      activeBuffs.push({
        id: "_pearl_a2_def_elation",
        label: `万物の洞察(愉悦度+${a2Elat}%)`,
        sourceSlot: pearlActor.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { elationPower: a2Elat },
      });
    }
    // E1：愉悦2/3/4名以上で味方全体愉悦度+10%/20%/60%
    if (pearlActor.slot.eidolon >= 1 && elationAllyCount >= 2) {
      const e1Elat = elationAllyCount >= 4 ? 60 : elationAllyCount === 3 ? 20 : 10;
      activeBuffs.push({
        id: "_pearl_e1_team_elation",
        label: `E1真珠(味方愉悦度+${e1Elat}%)`,
        sourceSlot: pearlActor.slotIndex,
        target: "team",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { elationPower: e1Elat },
      });
    }
    // 秘技「艶めく真珠、真作再刻」：開幕褒美+20＆深層学習チャージ2＆A6予約
    addPearlReward(20);
    pearlActor.enhancedCharges = 2;
    syncPearlDeepLearningBuff();
    if (pearlModelActor && pearlModelActor.char.path === "elation") {
      pearlA6Ready = true;
    }
  }

  // 爻光 動的状態（A2速度→愉悦・3T結界・必殺ネタ非消費アッハ追加ターン・3T耐性貫通・凶星3T被ダメ・天賦大吉大利・彼女が視ると決めた時）
  const yaoguangActor = actors.find((a) => a.char.id === "yaoguang");
  let yaoguangZoneTurns = 0;

  const getYaoguangElationPower = (): number => {
    if (!yaoguangActor) return 0;
    let dynElat = 0;
    for (const b of activeBuffs) {
      if (b.id === "_yaoguang_zone_team") continue;
      if (b.target === "team" || (b.target === "self" && b.sourceSlot === yaoguangActor.slotIndex)) {
        dynElat += (b.mods.elationPower ?? 0) * b.stacks;
      }
    }
    return yaoguangActor.stats.elationPower + dynElat;
  };

  const applyYaoguangZone = () => {
    if (!yaoguangActor) return;
    yaoguangZoneTurns = 3;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id === "_yaoguang_zone_team") activeBuffs.splice(i, 1);
    }
    const shareElat = getYaoguangElationPower() * 0.2 + (yaoguangActor.slot.eidolon >= 2 ? 16 : 0);
    activeBuffs.push({
      id: "_yaoguang_zone_team",
      label: `十方結界(味方愉悦+${shareElat.toFixed(1)}%)`,
      sourceSlot: yaoguangActor.slotIndex,
      target: "team",
      remainingTurns: 99,
      stacks: 1,
      maxStacks: 1,
      mods: {
        elationPower: shareElat,
        spdPct: yaoguangActor.slot.eidolon >= 2 ? 12 : 0,
      },
    });
  };

  const applySheDecidesGreatLuck = (wielder: ActorRuntime) => {
    if (wielder.lc.id !== "when_she_decides_to_see") return;
    const s = Math.max(1, Math.min(5, wielder.slot.superimpose));
    const crVal = 10 + ((14 - 10) * (s - 1)) / 4;
    const cdVal = 30 + ((60 - 30) * (s - 1)) / 4;
    const errVal = 12 + ((20 - 12) * (s - 1)) / 4;
    applyDynamicBuffs(wielder.slotIndex, [
      {
        id: "lc_she_decides_team",
        label: `超大吉(味方CR+${crVal}%/CD+${cdVal}%)`,
        target: "team",
        durationTurns: 3,
        mods: { cr: crVal, cd: cdVal },
      },
      {
        id: `lc_she_decides_err_${wielder.slotIndex}`,
        label: `超大吉(ERR+${errVal}%)`,
        target: "self",
        durationTurns: 3,
        mods: { err: errVal },
      },
    ]);
  };

  if (yaoguangActor) {
    // A2「羽開きの礼」：速度120以上で自身愉悦+30%、超過1毎+1%（超過最大200）
    if (yaoguangActor.stats.spd >= 120) {
      const overSpd = Math.min(200, yaoguangActor.stats.spd - 120);
      const a2Elat = 30 + overSpd;
      activeBuffs.push({
        id: "_yaoguang_a2_spd_elation",
        label: `羽開きの礼(愉悦度+${a2Elat.toFixed(0)}%)`,
        sourceSlot: yaoguangActor.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { elationPower: a2Elat },
      });
    }
    // 秘技「移りゆく時光」：開幕SP非消費で戦闘スキル自動発動（3T結界＋ネタ+3は全キャラ初期化後にaddLaughPool）
    applyYaoguangZone();
  }
  for (const a of actors) {
    if (a.lc.id === "when_she_decides_to_see") {
      applySheDecidesGreatLuck(a);
      a.ep = Math.min(a.maxEp, a.ep + 15);
    }
  }

  // 火花 動的状態（A2攻撃→愉悦・A4/A6ネタ連動CD・万象防御無視15%・コラボ配信SP全消費トラップ連打・衝撃ネタ・きらびやかな世界）
  const hibanaActor = actors.find((a) => a.char.id === "hibana");
  let hibanaShockLaugh = 0;
  let hibanaGiftCounter = 0;
  let hibanaLcSpStacks = 0;

  const getHibanaElationDefIgnore = (a: ActorRuntime): number => {
    if (a.lc.id !== "dazzling_world" || hibanaLcSpStacks <= 0) return 0;
    const s = Math.max(1, Math.min(5, a.slot.superimpose));
    const perStack = 5 + ((9 - 5) * (s - 1)) / 4;
    return hibanaLcSpStacks * perStack;
  };

  const syncHibanaLaughBuffs = () => {
    if (!hibanaActor) return;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id === "_hibana_a6_laugh_cd" || activeBuffs[i].id === "_hibana_e1_laugh_respen") {
        activeBuffs.splice(i, 1);
      }
    }
    const cnt = Math.min(10, Math.floor(laughPool));
    if (cnt > 0) {
      activeBuffs.push({
        id: "_hibana_a6_laugh_cd",
        label: `真偽のパレット(味方CD+${cnt * 8}%)`,
        sourceSlot: hibanaActor.slotIndex,
        target: "team",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { cd: cnt * 8 },
      });
      if (hibanaActor.slot.eidolon >= 1) {
        activeBuffs.push({
          id: "_hibana_e1_laugh_respen",
          label: `E1急上昇(味方耐性貫通+${(cnt * 1.5).toFixed(1)}%)`,
          sourceSlot: hibanaActor.slotIndex,
          target: "team",
          remainingTurns: 99,
          stacks: 1,
          maxStacks: 1,
          mods: { resPen: cnt * 1.5 },
        });
      }
    }
  };

  if (hibanaActor) {
    // A2「スイート！爆笑ネタのサイン会」：ATK2000超過100毎 自身愉悦+5%(最大+80%)
    if (hibanaActor.stats.atk > 2000) {
      const a2Elat = Math.min(80, Math.floor((hibanaActor.stats.atk - 2000) / 100) * 5);
      if (a2Elat > 0) {
        activeBuffs.push({
          id: "_hibana_a2_atk_elation",
          label: `サイン会(愉悦度+${a2Elat}%)`,
          sourceSlot: hibanaActor.slotIndex,
          target: "self",
          remainingTurns: 99,
          stacks: 1,
          maxStacks: 1,
          mods: { elationPower: a2Elat },
        });
      }
    }
    // 愉悦の万象★ウサギトリック：昇格時味方全体防御無視+15%
    if (aeonAhaActor) {
      activeBuffs.push({
        id: "_hibana_rabbit_def",
        label: "ウサギトリック(味方防御無視+15%)",
        sourceSlot: hibanaActor.slotIndex,
        target: "team",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { defIgnore: 15 },
      });
    }
  }

  // ダリア 動的状態（3T結界・非撃破時超撃破・共に舞う者・1T1回5hit追撃(200%超撃破)・A2 BE変換・A4 2回毎SP+1・A6弱点付与速度+30%・彼女の炎を忘れずに）
  const dahliaActor = actors.find((a) => a.char.id === "dahlia");
  const dahliaPartner = dahliaActor
    ? actors
        .filter((a) => a.slotIndex !== dahliaActor.slotIndex)
        .sort((a, b) => b.stats.be - a.stats.be)[0]
    : undefined;
  let dahliaZoneTurns = 0;
  let dahliaFuaUsedThisTurn = false;
  let dahliaFuaTotalCount = 0;
  let dahliaE1Used = false;
  const flameLcSpReady = actors.map((a) => a.lc.id === "never_forget_her_flame");

  const applyDahliaZone = () => {
    if (!dahliaActor) return;
    dahliaZoneTurns = 3;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id === "_dahlia_zone_team") activeBuffs.splice(i, 1);
    }
    activeBuffs.push({
      id: "_dahlia_zone_team",
      label: "ダリア結界(撃破効率+50%/非撃破超撃破)",
      sourceSlot: dahliaActor.slotIndex,
      target: "team",
      remainingTurns: 99,
      stacks: 1,
      maxStacks: 1,
      mods: { breakEff: 50 },
    });
  };

  const applyDahliaA2BeBuff = (durationTurns: number) => {
    if (!dahliaActor) return;
    const beShare = dahliaActor.stats.be * 0.24 + 50;
    for (const other of actors) {
      if (other.slotIndex === dahliaActor.slotIndex) continue;
      applyDynamicBuffs(other.slotIndex, [
        {
          id: `dahlia_a2_be_${other.slotIndex}`,
          label: `葬礼またひとつ(BE+${beShare.toFixed(1)}%)`,
          target: "self",
          durationTurns,
          mods: { be: beShare },
        },
      ]);
    }
  };

  const triggerDahliaWeaknessImplant = (implanter: ActorRuntime) => {
    // 彼女の炎を忘れずに（ダリア餅）：装備者または味方が弱点付与時SP+1（装備者の必殺で回数リセット）
    for (const a of actors) {
      if (a.lc.id === "never_forget_her_flame" && flameLcSpReady[a.slotIndex]) {
        flameLcSpReady[a.slotIndex] = false;
        sp = Math.min(maxSp, sp + 1);
        spGenerated += 1;
        a.spGenCount += 1;
      }
    }
    if (!dahliaActor) return;
    // A6「古きを捨て、新しきに恋する」：弱点付与時、速度+30%(2T)
    applyDynamicBuffs(implanter.slotIndex, [
      {
        id: `dahlia_a6_spd_${implanter.slotIndex}`,
        label: "A6(速度+30%)",
        target: "self",
        durationTurns: 2,
        mods: { spdPct: 30 },
      },
    ]);
    // 炎属性味方が攻撃中に弱点付与した場合：追加削靭20＆最大EP10%回復
    if (implanter.char.element === "fire") {
      applyToughness(implanter, 20);
      gainEp(implanter, implanter.maxEp * 0.1, true);
    }
  };

  // 彼女の炎を忘れずに（ダリア餅）：装備者＋装備者以外の最高BE味方の2名のみ弱点撃破ダメ+32%(S5:72%)
  for (const a of actors) {
    if (a.lc.id !== "never_forget_her_flame") continue;
    const s = Math.max(1, Math.min(5, a.slot.superimpose));
    const bdVal = 32 + ((72 - 32) * (s - 1)) / 4;
    const bestAlly = actors
      .filter((x) => x.slotIndex !== a.slotIndex)
      .sort((x, y) => y.stats.be - x.stats.be)[0];
    const targets = bestAlly ? [a, bestAlly] : [a];
    for (const t of targets) {
      activeBuffs.push({
        id: `_lc_flame_bd_${a.slotIndex}_${t.slotIndex}`,
        label: `彼女の炎を忘れずに(撃破ダメ+${bdVal}%)`,
        sourceSlot: t.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { breakDmgBonus: bdVal },
      });
    }
  }

  if (dahliaActor) {
    // 開幕EP+35（天賦）
    dahliaActor.ep = Math.min(dahliaActor.maxEp, dahliaActor.ep + 35);
    // 秘技「心こそ至高の墓場」：開幕3T結界自動展開
    applyDahliaZone();
    // A2「葬礼またひとつ」：開幕1T 他味方BE+24%+50%
    applyDahliaA2BeBuff(1);
    // 天賦「共に舞う者」超撃破+60%（E1: 味方全体+60%＆共に舞う者さらに+40%）、E6: 共に舞う者BE+150%
    const dancers = dahliaPartner ? [dahliaActor, dahliaPartner] : [dahliaActor];
    if (dahliaActor.slot.eidolon >= 1) {
      activeBuffs.push({
        id: "_dahlia_e1_team_sb",
        label: "E1共に舞う者(味方超撃破+60%)",
        sourceSlot: dahliaActor.slotIndex,
        target: "team",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { superBreakMult: 60 },
      });
    }
    for (const d of dancers) {
      activeBuffs.push({
        id: `_dahlia_dancer_${d.slotIndex}`,
        label: "共に舞う者(超撃破)",
        sourceSlot: d.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: {
          superBreakMult: dahliaActor.slot.eidolon >= 1 ? 40 : 60,
          be: dahliaActor.slot.eidolon >= 6 ? 150 : 0,
        },
      });
    }
    // E2：開幕敵全体「凋落」3T（防御-18%）
    if (dahliaActor.slot.eidolon >= 2) {
      applyDynamicBuffs(dahliaActor.slotIndex, [
        {
          id: "dahlia_def_down",
          label: "E2凋落(防御-18%)",
          target: "enemy",
          durationTurns: 3,
          mods: { defIgnore: 18 },
        },
      ]);
    }
  }

  // キュレネ 動的状態（追憶24→12層上限27・未来・2T→永続結界確定ダメ24%・デミウルゴス召喚＆物語3層自動攻撃・黄金裔専用詩・A4/A6・愛はいま永遠に）
  const cyreneActor = actors.find((a) => a.char.id === "cyrene");
  const CHRYSOS_IDS = new Set([
    "trailblazer_remembrance",
    "aglaea",
    "tribbie",
    "mydei",
    "castorice",
    "anaxa",
    "hyacine",
    "cipher",
    "phainon",
    "hysilens",
    "cerydra",
    "evernight",
    "danheng_terravox",
    "cyrene",
  ]);
  let cyreneTransformed = false;
  let cyreneZoneTurns = 0; // 秘技開幕2T、変身後は永続(999)
  let cyreneStories = 0; // 物語スタック（3で自動「花と矢の舞曲」）
  let cyreneFlowerCasts = 0; // E4: 最大24層×6%
  let cyreneTrueEgoCount = 0; // E6: 1回目防御-20%、2回目以降味方行動順+24%
  const cyreneFuture = actors.map(() => false);
  const cyreneGiftedSlots = new Set<number>();
  const cyreneMemorySources = new Set<number>();
  // 愛はいま永遠に（キュレネ餅）：空白(味方バフ)＆詩句(敵攻撃)＆同時所持+60%(S5:+80%)
  const loveLcBlank = actors.map(() => false);
  const loveLcVerse = actors.map(() => false);

  const syncLoveLcBuffs = (wielder: ActorRuntime) => {
    if (wielder.lc.id !== "love_is_now_eternal") return;
    const idV = `_lc_love_vuln_${wielder.slotIndex}`;
    const idC = `_lc_love_cd_${wielder.slotIndex}`;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id === idV || activeBuffs[i].id === idC) activeBuffs.splice(i, 1);
    }
    const s = Math.max(1, Math.min(5, wielder.slot.superimpose));
    const hasBlank = loveLcBlank[wielder.slotIndex];
    const hasVerse = loveLcVerse[wielder.slotIndex];
    const boost = hasBlank && hasVerse ? 1 + (0.6 + ((0.8 - 0.6) * (s - 1)) / 4) : 1;
    if (hasBlank) {
      const vulnVal = (10 + ((18 - 10) * (s - 1)) / 4) * boost;
      activeBuffs.push({
        id: idV,
        label: `空白(敵被ダメ+${vulnVal.toFixed(1)}%)`,
        sourceSlot: wielder.slotIndex,
        target: "enemy",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { vuln: vulnVal },
      });
    }
    if (hasVerse) {
      const cdVal = (16 + ((28 - 16) * (s - 1)) / 4) * boost;
      activeBuffs.push({
        id: idC,
        label: `詩句(味方CD+${cdVal.toFixed(1)}%)`,
        sourceSlot: wielder.slotIndex,
        target: "team",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { cd: cdVal },
      });
    }
  };

  const syncCyreneZoneBuff = () => {
    if (!cyreneActor) return;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id === "_cyrene_zone_true") activeBuffs.splice(i, 1);
    }
    if (cyreneZoneTurns > 0 || cyreneTransformed) {
      const e2Bonus = cyreneActor.slot.eidolon >= 2 ? Math.min(24, cyreneGiftedSlots.size * 6) : 0;
      activeBuffs.push({
        id: "_cyrene_zone_true",
        label: `未来の楽園(確定ダメ+${24 + e2Bonus}%)`,
        sourceSlot: cyreneActor.slotIndex,
        target: "team",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { trueDmgMult: 24 + e2Bonus },
      });
    }
  };

  const addCyreneMemory = (n: number, sourceSlot?: number) => {
    if (!cyreneActor || n <= 0) return;
    cyreneActor.specialStacks = Math.min(27, cyreneActor.specialStacks + n);
    if (sourceSlot !== undefined && sourceSlot !== cyreneActor.slotIndex) {
      cyreneMemorySources.add(sourceSlot);
    }
  };

  const grantCyreneFutureToAllies = () => {
    if (!cyreneActor) return;
    for (const a of actors) {
      if (a.slotIndex !== cyreneActor.slotIndex) cyreneFuture[a.slotIndex] = true;
    }
  };

  const castDemiurgeFlowerArrow = (isFromTrueEgo: boolean) => {
    if (!cyreneActor) return;
    if (cyreneActor.lc.id === "love_is_now_eternal") {
      loveLcVerse[cyreneActor.slotIndex] = true;
      syncLoveLcBuffs(cyreneActor);
    }
    // キュレネA6「三相の因果」：動的実効速度180超過1毎の氷耐性貫通+2%(最大+120%)を最新速度で同期
    const curCyreneSpd = getEffectiveActorSpd(cyreneActor);
    if (curCyreneSpd >= 180) {
      const overSpd = Math.min(60, curCyreneSpd - 180);
      for (let i = activeBuffs.length - 1; i >= 0; i--) {
        if (activeBuffs[i].id === "_cyrene_a6_respen") activeBuffs.splice(i, 1);
      }
      if (overSpd > 0) {
        activeBuffs.push({
          id: "_cyrene_a6_respen",
          label: `三相の因果(氷耐性貫通+${(overSpd * 2).toFixed(0)}%)`,
          sourceSlot: cyreneActor.slotIndex,
          target: "self",
          remainingTurns: 99,
          stacks: 1,
          maxStacks: 1,
          mods: { resPen: overSpd * 2 },
        });
      }
    }
    // バウンド回数：追憶を供給した味方キャラ＋味方記憶精霊の総数（最大6程度、E1真我は+12）
    const memoBonusSources = actors.filter(
      (a) => a.slotIndex !== cyreneActor.slotIndex && a.char.path === "remembrance" && cyreneMemorySources.has(a.slotIndex),
    ).length;
    const baseBounceCount =
      cyreneMemorySources.size + memoBonusSources + (isFromTrueEgo && cyreneActor.slot.eidolon >= 1 ? 12 : 0);
    const e4BounceMult = cyreneActor.slot.eidolon >= 4 ? Math.min(24, cyreneFlowerCasts) * 0.06 : 0;
    const totalMult =
      0.5 + (baseBounceCount * (0.5 + e4BounceMult)) / Math.max(1, settings.enemyCount);
    const fRes = calcSkillDamage({
      actor: cyreneActor,
      spec: {
        label: isFromTrueEgo ? "花と矢の舞曲(真我)" : "花と矢の舞曲",
        category: "memo",
        scaleStat: "hp",
        multiplier: totalMult,
        aoe: true,
        toughness: 15,
        epGain: 0,
        spDelta: 0,
      },
      settings,
      enemyBroken,
      activeBuffs,
    });
    addDamage(cyreneActor, "memo", fRes.mainDmg, isFromTrueEgo ? "花と矢の舞曲(真我)" : "花と矢の舞曲", true, fRes.buffCount);
    if (fRes.trueDmg > 0) addDamage(cyreneActor, "trueDmg", fRes.trueDmg, "花と矢の舞曲(確定)", false, fRes.buffCount);
    cyreneFlowerCasts += 1;
    // デミウルゴス精霊行動：長夜月A4(EP+5＆憶質+1)＆ロビン夏空ムード/EP連動
    if (evernightActor) {
      gainEp(evernightActor, 5, false);
      addEvernightMemoria(1);
    }
    if (hyacineActor) {
      hyacineCyreneSkyStacks = Math.min(2, hyacineCyreneSkyStacks + 2);
    }
    onAllyAttackForRobinSummer(cyreneActor);
    if (isFromTrueEgo) {
      if (cyreneActor.slot.eidolon >= 1) addCyreneMemory(6);
      cyreneTrueEgoCount += 1;
      if (cyreneActor.slot.eidolon >= 6) {
        if (cyreneTrueEgoCount === 1) {
          activeBuffs.push({
            id: "_cyrene_e6_def",
            label: "E6真我(敵防御-20%)",
            sourceSlot: cyreneActor.slotIndex,
            target: "enemy",
            remainingTurns: 99,
            stacks: 1,
            maxStacks: 1,
            mods: { defIgnore: 20 },
          });
        } else {
          for (const a of actors) {
            const bAv = 10000 / a.stats.spd;
            a.nextAv = Math.max(currentAv, a.nextAv - bAv * 0.24);
          }
        }
      }
    }
  };

  const castDemiurgePoem = () => {
    if (!cyreneActor) return;
    // まだ詩を贈っていない黄金裔（優先：メインアタッカー）を探し、全員に贈り終えたら花と矢の舞曲を発動
    // アグライア・モーディス・アナイクスは詩の再付与で毎回EP+70/即強化スキル/即行動を得られるため最優先でキャリーへ付与
    // それ以外の編成では未付与の主要黄金裔キャリー（長夜月・キャストリス・ファイノン等）へ配り終えたら「花と矢の舞曲」攻撃スキルを直接発動する
    const REPEAT_POEM_CARRIES = new Set(["aglaea", "mydei", "anaxa"]);
    const PRIORITY_POEM_ALLIES = new Set(["castorice", "evernight", "phainon", "hysilens", "tribbie", "cerydra", "cipher"]);
    const slot0 = actors.find((a) => a.slotIndex === 0 && a.slotIndex !== cyreneActor.slotIndex);
    const ungiftedPriority = actors.find(
      (a) => a.slotIndex !== cyreneActor.slotIndex && !cyreneGiftedSlots.has(a.slotIndex) && PRIORITY_POEM_ALLIES.has(a.char.id),
    );
    const target =
      slot0 && REPEAT_POEM_CARRIES.has(slot0.char.id)
        ? slot0
        : ungiftedPriority;
    if (!target) {
      castDemiurgeFlowerArrow(false);
      return;
    }
    cyreneGiftedSlots.add(target.slotIndex);
    if (cyreneActor.lc.id === "love_is_now_eternal") {
      loveLcBlank[cyreneActor.slotIndex] = true;
      syncLoveLcBuffs(cyreneActor);
    }
    if (hyacineActor) {
      hyacineCyreneSkyStacks = Math.min(2, hyacineCyreneSkyStacks + 2);
    }
    syncCyreneZoneBuff();
    if (!CHRYSOS_IDS.has(target.char.id)) {
      applyDynamicBuffs(target.slotIndex, [
        {
          id: `cyrene_poem_dmg_${target.slotIndex}`,
          label: "此の詩をすべての命に(与ダメ+40%)",
          target: "self",
          durationTurns: 2,
          mods: { dmgBonus: 40 },
        },
      ]);
      return;
    }
    // 黄金裔専用詩
    const cid = target.char.id;
    if (cid === "aglaea") {
      gainEp(target, 70, false); // Asagi実測: ERR適用 (70 * 1.1944 = +83.61 EP)
      if (aglaeaActor) {
        const maxSpdStacks = aglaeaActor.slot.eidolon >= 4 ? 7 : 6;
        aglaeaSpdStacks = maxSpdStacks;
        syncAglaeaBuffs();
        if (aglaeaGarmentActive && aglaeaGarmentAv < Infinity) {
          const { gmSpd } = getAglaeaEffectiveSpds();
          aglaeaGarmentAv = Math.min(aglaeaGarmentAv, currentAv + 10000 / Math.max(30, gmSpd));
        }
      }
      applyDynamicBuffs(target.slotIndex, [
        { id: "cyrene_poem_aglaea", label: "浪漫に捧ぐ詩(与ダメ+72%/防御無視36%)", target: "self", durationTurns: 99, mods: { dmgBonus: 72, defIgnore: 36 } },
      ]);
    } else if (cid === "tribbie") {
      applyDynamicBuffs(target.slotIndex, [
        { id: "cyrene_poem_tribbie", label: "門と道に捧ぐ詩(防御無視12%)", target: "self", durationTurns: 99, mods: { defIgnore: 12 } },
      ]);
    } else if (cid === "mydei") {
      if (mydeiActor && mydeiVendetta && !inMydeiGodslayer) {
        applyDynamicBuffs(target.slotIndex, [
          { id: "cyrene_poem_mydei", label: "紛争に捧ぐ詩(CD+200%)", target: "self", durationTurns: 1, mods: { cd: 200 } },
        ]);
        inMydeiGodslayer = true;
        const isE1 = mydeiActor.slot.eidolon >= 1;
        executeSkill(
          mydeiActor,
          {
            label: "神を殺め神となる(紛争の詩)",
            category: "enhancedSkill",
            scaleStat: "hp",
            multiplier: isE1 ? 3.1 : 2.8,
            aoe: isE1,
            blastRatio: isE1 ? undefined : 0.6,
            toughness: 30,
            epGain: 30,
            spDelta: 0,
          },
          true,
        );
        inMydeiGodslayer = false;
        // 紛争に捧ぐ詩のCD+200%はその1回の「神を殺め神となる」限定のため即時解除
        for (let i = activeBuffs.length - 1; i >= 0; i--) {
          if (activeBuffs[i].id === "cyrene_poem_mydei") activeBuffs.splice(i, 1);
        }
      } else {
        // 血の報復未突入時のみ行動順100%前進
        const bAv = 10000 / target.stats.spd;
        target.nextAv = Math.max(currentAv, target.nextAv - bAv);
      }
    } else if (cid === "castorice") {
      applyDynamicBuffs(target.slotIndex, [
        { id: "cyrene_poem_castorice", label: "生と死に捧ぐ詩(与ダメ+36%)", target: "self", durationTurns: 99, mods: { dmgBonus: 36 } },
      ]);
    } else if (cid === "anaxa") {
      sp = Math.min(maxSp, sp + 1);
      target.nextAv = currentAv;
      anaxaCyreneBounceCharges += 2; // 次の1ターン（スキル＋本質暴露の2発）のバウンド回数+3(5hit→8hit＝1.6倍)
      applyDynamicBuffs(target.slotIndex, [
        { id: "cyrene_poem_anaxa", label: "理性に捧ぐ詩(ATK+60%/スキル+40%)", target: "self", durationTurns: 2, mods: { atkPct: 60, categoryDmgBonus: { skill: 40 } } },
      ]);
    } else if (cid === "hyacine") {
      gainEp(target, 24, true);
    } else if (cid === "cipher") {
      applyDynamicBuffs(target.slotIndex, [
        { id: "cyrene_poem_cipher", label: "詭術に捧ぐ詩(与ダメ+36%/防御-20%)", target: "self", durationTurns: 99, mods: { dmgBonus: 36, defIgnore: 20 } },
      ]);
    } else if (cid === "phainon") {
      target.specialStacks += 6;
      applyDynamicBuffs(target.slotIndex, [
        { id: "cyrene_poem_phainon", label: "世負いに捧ぐ詩(CR+16%/CD+48%)", target: "self", durationTurns: 99, mods: { cr: 16, cd: 48 } },
      ]);
    } else if (cid === "hysilens") {
      gainEp(target, 60, true);
      applyDynamicBuffs(target.slotIndex, [
        { id: "cyrene_poem_hysilens", label: "海洋に捧ぐ詩(与ダメ+120%)", target: "self", durationTurns: 99, mods: { dmgBonus: 120 } },
      ]);
    } else if (cid === "cerydra") {
      applyDynamicBuffs(cyreneActor.slotIndex, [
        { id: "cyrene_poem_cerydra", label: "法に捧ぐ詩(味方CD+30%)", target: "team", durationTurns: 99, mods: { cd: 30 } },
      ]);
    } else if (cid === "evernight") {
      applyDynamicBuffs(target.slotIndex, [
        { id: "cyrene_poem_evernight", label: "歳月に捧ぐ詩(精霊+18%/共有CD+12%)", target: "self", durationTurns: 99, mods: { categoryDmgBonus: { memo: 18 } } },
      ]);
      // 歳月に捧ぐ詩付与直後に味方記憶精霊全員へのCD共有バフを36%係数へ即時更新
      applyEvernightSkillCdBuff();
    } else if (cid === "danheng_terravox") {
      applyDynamicBuffs(cyreneActor.slotIndex, [
        { id: "cyrene_poem_dht", label: "大地に捧ぐ詩(味方与ダメ+24%)", target: "team", durationTurns: 99, mods: { dmgBonus: 24 } },
      ]);
    } else if (cid === "trailblazer_remembrance") {
      applyDynamicBuffs(target.slotIndex, [
        { id: "cyrene_poem_tbr", label: "創世に捧ぐ詩(ATK/CR強化)", target: "self", durationTurns: 99, mods: { atkFlat: cyreneActor.stats.hp * 0.16, cr: cyreneActor.stats.cr * 0.72 } },
      ]);
    }
  };

  if (cyreneActor) {
    // 初期追憶は0から開始し、A4「歳月の旅人」（キュレネ除く黄金裔or記憶味方1/2/3名で+2/+3/+6）＆E2(+12)のみ加算
    cyreneActor.specialStacks = 0;
    const alliedChrysosMem = actors.filter(
      (a) => a.slotIndex !== cyreneActor.slotIndex && (CHRYSOS_IDS.has(a.char.id) || a.char.path === "remembrance"),
    ).length;
    const a4Init = alliedChrysosMem >= 3 ? 6 : alliedChrysosMem === 2 ? 3 : alliedChrysosMem === 1 ? 2 : 0;
    addCyreneMemory(a4Init + (cyreneActor.slot.eidolon >= 2 ? 12 : 0));
    // A6「三相の因果」：速度180以上で味方全体与ダメ+20%＆超過1毎自身氷耐性貫通+2%(最大+120%)
    if (cyreneActor.stats.spd >= 180) {
      const overSpd = Math.min(60, cyreneActor.stats.spd - 180);
      activeBuffs.push({
        id: "_cyrene_a6_team_dmg",
        label: "三相の因果(味方与ダメ+20%)",
        sourceSlot: cyreneActor.slotIndex,
        target: "team",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { dmgBonus: 20 },
      });
      if (overSpd > 0) {
        activeBuffs.push({
          id: "_cyrene_a6_respen",
          label: `三相の因果(氷耐性貫通+${(overSpd * 2).toFixed(0)}%)`,
          sourceSlot: cyreneActor.slotIndex,
          target: "self",
          remainingTurns: 99,
          stacks: 1,
          maxStacks: 1,
          mods: { resPen: overSpd * 2 },
        });
      }
    }
    // 秘技：開幕2T結界自動展開＆他味方に「未来」付与
    cyreneZoneTurns = 2;
    syncCyreneZoneBuff();
    grantCyreneFutureToAllies();
  }

  // === #22 丹恒・騰荒 動的状態（同袍・龍霊速度165・強化龍霊2/4回・A2 ATK15%・A4開幕40%/同袍攻撃EP+6＆龍霊15%・万里の山河を越えて） ===
  const dhtActor = actors.find((a) => a.char.id === "danheng_terravox");
  const dhtBondActor = dhtActor
    ? actors.find((a) => a.slotIndex === 0 && a.slotIndex !== dhtActor.slotIndex) ??
      actors.find((a) => a.slotIndex !== dhtActor.slotIndex)
    : undefined;
  let dhtDragonAv = dhtActor ? 10000 / 165 : Infinity;
  let dhtDragonEnhanced = 0;

  const applyDhtBond = () => {
    if (!dhtActor || !dhtBondActor) return;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id === "_dht_a2_atk" || activeBuffs[i].id === "_dht_e6_bond") activeBuffs.splice(i, 1);
    }
    const atkShare = dhtActor.stats.atk * 0.15;
    activeBuffs.push({
      id: "_dht_a2_atk",
      label: `偉観(同袍ATK+${atkShare.toFixed(0)})`,
      sourceSlot: dhtBondActor.slotIndex,
      target: "self",
      remainingTurns: 99,
      stacks: 1,
      maxStacks: 1,
      mods: {
        atkFlat: atkShare,
        defIgnore: dhtActor.slot.eidolon >= 6 ? 12 : 0,
      },
    });
    if (dhtActor.slot.eidolon >= 6) {
      activeBuffs.push({
        id: "_dht_e6_bond",
        label: "E6同袍(敵被ダメ+20%)",
        sourceSlot: dhtActor.slotIndex,
        target: "enemy",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { vuln: 20 },
      });
    }
  };

  if (dhtActor) {
    // A4「百花」：開幕丹恒・騰荒の行動順40%前進
    dhtActor.nextAv = Math.max(0, dhtActor.nextAv * 0.6);
    // 秘技「地割れ」：開幕SP0で戦闘スキル自動発動（EP+30×ERR＆同袍付与＆龍霊召喚）
    applyDhtBond();
    dhtActor.ep = Math.min(dhtActor.maxEp, dhtActor.ep + 30 * (dhtActor.stats.err / 100));
  }

  // === #23 長夜月 動的状態（精霊「長夜」速度160・憶質・憶質16即自爆「露のように儚い夢」・至暗の謎・A2/A4/A6・長き夜に輝く星へ） ===
  const evernightActor = actors.find((a) => a.char.id === "evernight");
  const remembranceAllyCount = actors.filter((a) => a.char.path === "remembrance").length;
  let evernightActive = Boolean(evernightActor);
  let evernightMemoAv = evernightActor ? 10000 / 160 : Infinity;
  let evernightMemoria = 0;
  let evernightDarkCharges = 0; // 至暗の謎チャージ
  let evernightInstantUsed = false;

  const syncEvernightBuffs = () => {
    if (!evernightActor) return;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (
        activeBuffs[i].id === "_en_memo_dmg" ||
        activeBuffs[i].id === "_en_dark_self" ||
        activeBuffs[i].id === "_en_dark_vuln"
      ) {
        activeBuffs.splice(i, 1);
      }
    }
    if (evernightActive) {
      activeBuffs.push({
        id: "_en_memo_dmg",
        label: "暗闇に浮かぶ孤独(与ダメ+50%)",
        sourceSlot: evernightActor.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { dmgBonus: 50 },
      });
    }
    if (evernightDarkCharges > 0) {
      activeBuffs.push({
        id: "_en_dark_self",
        label: "至暗の謎(与ダメ+60%)",
        sourceSlot: evernightActor.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { dmgBonus: 60 },
      });
      activeBuffs.push({
        id: "_en_dark_vuln",
        label: "至暗の謎(敵被ダメ+30%)",
        sourceSlot: evernightActor.slotIndex,
        target: "enemy",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { vuln: 30 },
      });
    }
  };

  const applyEvernightSkillCdBuff = () => {
    if (!evernightActor) return;
    const a6Extra =
      remembranceAllyCount >= 4 ? 65 : remembranceAllyCount === 3 ? 50 : remembranceAllyCount === 2 ? 15 : 5;
    // 動的CDバフ（天賦+60%・A2+15%・ロビン夏空等）込みの実効CDを参照（自身へのen_skill_memo_cdの自己参照を除外、キュレネ詩中は24%→36%）
    const buffsWithoutSelfShare = activeBuffs.filter((b) => b.id !== `en_skill_memo_cd_${evernightActor.slotIndex}`);
    const curCd = getEffectiveModsAndStats(evernightActor, buffsWithoutSelfShare).cd;
    const shareRatio = cyreneActor && cyreneGiftedSlots.has(evernightActor.slotIndex) ? 0.36 : 0.24;
    const cdShare = curCd * shareRatio + a6Extra;
    for (const a of actors) {
      if (a.char.path !== "remembrance") continue;
      applyDynamicBuffs(a.slotIndex, [
        {
          id: `en_skill_memo_cd_${a.slotIndex}`,
          label: `白昼は静かに去る(精霊CD+${cdShare.toFixed(0)}%)`,
          target: "self",
          durationTurns: 4,
          mods: { cd: cdShare },
        },
      ]);
    }
  };

  const applyEvernightStarsLc = (wielder: ActorRuntime) => {
    if (wielder.lc.id !== "to_evernights_stars") return;
    const s = Math.max(1, Math.min(5, wielder.slot.superimpose));
    const defIg = 20 + ((30 - 20) * (s - 1)) / 4;
    const dmgVal = 30 + ((60 - 30) * (s - 1)) / 4;
    applyDynamicBuffs(wielder.slotIndex, [
      {
        id: "lc_evernight_stars_def",
        label: `夜色(精霊防御無視${defIg}%)`,
        target: "team",
        durationTurns: 3,
        mods: { defIgnore: defIg },
      },
      {
        id: `lc_evernight_stars_dmg_${wielder.slotIndex}`,
        label: `夜色(与ダメ+${dmgVal}%)`,
        target: "self",
        durationTurns: 3,
        mods: { dmgBonus: dmgVal },
      },
    ]);
  };

  const addEvernightMemoria = (baseAmount: number) => {
    if (!evernightActor || baseAmount <= 0) return;
    const gain = baseAmount + (evernightActor.slot.eidolon >= 2 ? 2 : 0);
    evernightMemoria += gain;
    if (evernightMemoria >= 16 && evernightActive && !evernightInstantUsed) {
      evernightInstantUsed = true;
      evernightMemoAv = currentAv; // 即座に行動
    }
  };

  if (evernightActor) {
    // A4：開幕EP+70＆憶質+1、秘技：2T精霊CDバフ＆憶質+1、天賦：開幕「長夜」召喚
    evernightActor.ep = Math.min(evernightActor.maxEp, evernightActor.ep + 70);
    addEvernightMemoria(2);
    applyEvernightSkillCdBuff();
    syncEvernightBuffs();
  }

  // === #24 ケリュドラ 動的状態（軍功・チャージ最大8→6で爵位＆奇襲スキルコピー・A2 ATK→CD・A6速度+20 3T・付加ダメ20回・黄金の血で刻む時代） ===
  const cerydraActor = actors.find((a) => a.char.id === "cerydra");
  const cerydraTarget = cerydraActor
    ? actors.find((a) => a.slotIndex === 0 && a.slotIndex !== cerydraActor.slotIndex) ??
      actors.find((a) => a.slotIndex !== cerydraActor.slotIndex)
    : undefined;
  let cerydraCharge = 0;
  let cerydraAddDmgLeft = 20;
  let cerydraA4UltChargeUsed = false;
  let inCerydraAmbush = false;

  const syncCerydraBuffs = () => {
    if (!cerydraActor || !cerydraTarget) return;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id === "_cerydra_merit" || activeBuffs[i].id === "_cerydra_self_e2e6") {
        activeBuffs.splice(i, 1);
      }
    }
    const isPeerage = cerydraCharge >= 6;
    const atkShare = cerydraActor.stats.atk * 0.24;
    activeBuffs.push({
      id: "_cerydra_merit",
      label: isPeerage ? "爵位(スキルCD+72%/耐性貫通+10%)" : "軍功(ATK+24%)",
      sourceSlot: cerydraTarget.slotIndex,
      target: "self",
      remainingTurns: 99,
      stacks: 1,
      maxStacks: 1,
      mods: {
        atkFlat: atkShare,
        resPen: (isPeerage ? 10 : 0) + (cerydraActor.slot.eidolon >= 6 ? 20 : 0),
        defIgnore: cerydraActor.slot.eidolon >= 1 ? 16 : 0,
        dmgBonus: cerydraActor.slot.eidolon >= 2 ? 40 : 0,
      },
    });
    if (cerydraActor.slot.eidolon >= 2) {
      activeBuffs.push({
        id: "_cerydra_self_e2e6",
        label: "E2/E6ケリュドラ強化",
        sourceSlot: cerydraActor.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: {
          dmgBonus: 160,
          resPen: cerydraActor.slot.eidolon >= 6 ? 20 : 0,
        },
      });
    }
  };

  const castCerydraSkillEffect = (isFreeTech: boolean) => {
    if (!cerydraActor || !cerydraTarget) return;
    cerydraCharge = Math.min(8, cerydraCharge + 1);
    syncCerydraBuffs();
    // A6「征した者」：自身および軍功対象の速度+20（3T）
    applyDynamicBuffs(cerydraActor.slotIndex, [
      { id: "cerydra_a6_spd_self", label: "征した者(速度+20)", target: "self", durationTurns: 3, mods: { spdFlat: 20 } },
    ]);
    applyDynamicBuffs(cerydraTarget.slotIndex, [
      { id: "cerydra_a6_spd_target", label: "征した者(速度+20)", target: "self", durationTurns: 3, mods: { spdFlat: 20 } },
    ]);
    if (!isFreeTech && cerydraActor.slot.eidolon >= 1) {
      gainEp(cerydraTarget, 2, true);
    }
    // 黄金の血で刻む時代（ケリュドラ餅）：味方単体スキル時、対象の戦闘スキル与ダメ+54%(S5:108%) 3T
    if (cerydraActor.lc.id === "era_engraved_in_golden_blood") {
      const s = Math.max(1, Math.min(5, cerydraActor.slot.superimpose));
      const skVal = 54 + ((108 - 54) * (s - 1)) / 4;
      applyDynamicBuffs(cerydraTarget.slotIndex, [
        {
          id: "lc_golden_blood_skill",
          label: `黄金の血(スキル与ダメ+${skVal}%)`,
          target: "self",
          durationTurns: 3,
          mods: { categoryDmgBonus: { skill: skVal, enhancedSkill: skVal } },
        },
      ]);
    }
  };

  if (cerydraActor) {
    // A2「来た者」：ATK2000超過100毎に自身CD+18%(最大+360%)
    if (cerydraActor.stats.atk > 2000) {
      const a2Cd = Math.min(360, Math.floor((cerydraActor.stats.atk - 2000) / 100) * 18);
      if (a2Cd > 0) {
        activeBuffs.push({
          id: "_cerydra_a2_cd",
          label: `来た者(CD+${a2Cd}%)`,
          sourceSlot: cerydraActor.slotIndex,
          target: "self",
          remainingTurns: 99,
          stacks: 1,
          maxStacks: 1,
          mods: { cd: a2Cd },
        });
      }
    }
    // 秘技「先手有利」：開幕SP0で戦闘スキル自動発動
    castCerydraSkillEffect(true);
  }

  // === #25 セイレンス 動的状態（開幕＆必殺3T結界・防御-25%＆A2 SP+1＆持続発動毎ATK80%×最大8/12回・A6 EHR→与ダメ最大+90%・海の歌は何がため） ===
  const hysilensActor = actors.find((a) => a.char.id === "hysilens");
  let hysilensZoneTurns = 0;

  const getHysilensA6Dmg = (): number => {
    if (!hysilensActor || hysilensActor.stats.ehr <= 60) return 0;
    return Math.min(90, Math.floor((hysilensActor.stats.ehr - 60) / 10) * 15);
  };

  const applyHysilensZone = () => {
    if (!hysilensActor) return;
    hysilensZoneTurns = 3;
    // A2「征服の剣旗」：結界展開ごとにSP+1
    sp = Math.min(maxSp, sp + 1);
    spGenerated += 1;
    hysilensActor.spGenCount += 1;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id === "_hysilens_zone_enemy" || activeBuffs[i].id === "_hysilens_e2_team") {
        activeBuffs.splice(i, 1);
      }
    }
    activeBuffs.push({
      id: "_hysilens_zone_enemy",
      label: "絶海の渦潮(敵防御-25%)",
      sourceSlot: hysilensActor.slotIndex,
      target: "enemy",
      remainingTurns: 99,
      stacks: 1,
      maxStacks: 1,
      mods: {
        defIgnore: 25,
        resPen: hysilensActor.slot.eidolon >= 4 ? 20 : 0,
      },
    });
    if (hysilensActor.slot.eidolon >= 2) {
      const a6Val = getHysilensA6Dmg();
      if (a6Val > 0) {
        activeBuffs.push({
          id: "_hysilens_e2_team",
          label: `E2真珠の琴線(味方与ダメ+${a6Val}%)`,
          sourceSlot: hysilensActor.slotIndex,
          target: "team",
          remainingTurns: 99,
          stacks: 1,
          maxStacks: 1,
          mods: { dmgBonus: a6Val },
        });
      }
    }
  };

  const triggerHysilensZoneBonusDot = (triggeredDotCount: number, reason: string) => {
    if (!hysilensActor || hysilensZoneTurns <= 0 || triggeredDotCount <= 0) return;
    const cap = hysilensActor.slot.eidolon >= 6 ? 12 : 8;
    const procs = Math.min(cap, triggeredDotCount);
    const multPerProc = hysilensActor.slot.eidolon >= 6 ? 1.0 : 0.8;
    const e1Mult = hysilensActor.slot.eidolon >= 1 ? 1.16 : 1.0;
    const zRes = calcSkillDamage({
      actor: hysilensActor,
      spec: {
        label: `絶海の渦潮(${reason}・${procs}回)`,
        category: "dot",
        scaleStat: "atk",
        multiplier: multPerProc * procs * e1Mult,
        aoe: true,
        toughness: 0,
        epGain: 0,
        spDelta: 0,
      },
      settings,
      enemyBroken,
      activeBuffs,
    });
    addDamage(hysilensActor, "dot", zRes.mainDmg, `絶海の渦潮(${reason}・${procs}回)`, false, zRes.buffCount);
  };

  const applyOceanSongLc = (wielder: ActorRuntime, stacksAdd: number) => {
    if (wielder.lc.id !== "why_does_the_ocean_sing" || stacksAdd <= 0) return;
    const s = Math.max(1, Math.min(5, wielder.slot.superimpose));
    const perStack = 5 + ((10 - 5) * (s - 1)) / 4;
    for (let k = 0; k < stacksAdd; k++) {
      applyDynamicBuffs(wielder.slotIndex, [
        {
          id: "lc_ocean_song_vuln",
          label: `魂迷(持続被ダメ+${perStack}%/層)`,
          target: "enemy",
          durationTurns: 3,
          maxStacks: 6,
          mods: { vuln: perStack },
        },
      ]);
    }
  };

  if (hysilensActor) {
    const a6Val = getHysilensA6Dmg();
    if (a6Val > 0) {
      activeBuffs.push({
        id: "_hysilens_a6_dmg",
        label: `真珠の琴線(与ダメ+${a6Val}%)`,
        sourceSlot: hysilensActor.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { dmgBonus: a6Val },
      });
    }
    // A2「征服の剣旗」：開幕3T結界自動展開＆SP+1
    applyHysilensZone();
    if (hysilensActor.lc.id === "why_does_the_ocean_sing") {
      applyOceanSongLc(hysilensActor, 2); // 秘技開幕2種持続付与
    }
  }

  // === #26 アーチャー 動的状態（A2最大SP+2・A4+秘技チャージ2上限4・A6 SP4以上CD+120% 1T・回路接続最大5連射・心眼チャージ追撃・理想を焼く奈落で） ===
  const archerUnit = actors.find((a) => a.char.id === "archer");
  let archerCharge = archerUnit ? 2 : 0; // A4: 1 + 秘技: 1 (上限4)
  let archerCircuitStacks = 0; // 回路接続与ダメ+100%/層（上限2、E6:3、ターン終了時リセット）
  let inArcherFua = false;
  const hellLcSkillStacks = actors.map(() => 0);

  const checkArcherA6SpGain = () => {
    if (!archerUnit || sp < 4) return;
    applyDynamicBuffs(archerUnit.slotIndex, [
      {
        id: "archer_a6_cd",
        label: "守護者(CD+120%)",
        target: "self",
        durationTurns: 1,
        mods: { cd: 120 },
      },
    ]);
  };

  // 理想を焼く奈落で（アーチャー餅）：開幕最大SP6以上でATK+40%(S5:80%)
  for (const a of actors) {
    if (a.lc.id === "hell_where_ideals_burn" && maxSp >= 6) {
      const s = Math.max(1, Math.min(5, a.slot.superimpose));
      const atkVal = 40 + ((80 - 40) * (s - 1)) / 4;
      activeBuffs.push({
        id: `_lc_hell_init_${a.slotIndex}`,
        label: `赤原猟兵(ATK+${atkVal}%)`,
        sourceSlot: a.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { atkPct: atkVal },
      });
    }
  }

  // === #27 セイバー 動的状態（炉心共鳴・A2魔力放出(SP+1＆即行動)・A4超過EP(120/E6:200)・A6スキルCD50%&累積CD・必殺後強制強化通常・報われぬ戴冠） ===
  const saberUnit = actors.find((a) => a.char.id === "saber");
  let saberCoreStacks = 0;
  let saberCoreTotalGained = 0; // A6累積CD(最大8層×4%) & E2累積防御無視(最大15層×1%)
  let saberManaBurst = Boolean(saberUnit); // A2「魔力放出」：開幕＆強化通常で獲得
  let saberOverflowEp = 0; // A4超過EP蓄積(最大120 / E6:200)
  let saberForceEnhBasic = false; // 必殺後の次ターンは「解放されし黄金の王権」強制
  let saberUltCount = 0;
  let saberE4Stacks = 0; // E4: 必殺毎+4%(最大3層)

  const syncSaberCumulativeBuffs = () => {
    if (!saberUnit) return;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id === "_saber_cumul") activeBuffs.splice(i, 1);
    }
    const cdVal = Math.min(8, saberCoreTotalGained) * 4;
    const defVal = saberUnit.slot.eidolon >= 2 ? Math.min(15, saberCoreTotalGained) : 0;
    const resVal = saberUnit.slot.eidolon >= 4 ? Math.min(3, saberE4Stacks) * 4 : 0;
    if (cdVal > 0 || defVal > 0 || resVal > 0) {
      activeBuffs.push({
        id: "_saber_cumul",
        label: `セイバー累積(CD+${cdVal}%/防御無視${defVal}%)`,
        sourceSlot: saberUnit.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { cd: cdVal, defIgnore: defVal, resPen: resVal },
      });
    }
  };

  const canSaberSkillFillEp = (): boolean => {
    if (!saberUnit || saberCoreStacks <= 0) return false;
    const skillEp = 30 * (saberUnit.stats.err / 100);
    return saberUnit.ep + skillEp + saberCoreStacks * 8 >= saberUnit.maxEp - 0.01;
  };

  const checkSaberManaBurstTrigger = () => {
    if (!saberUnit || !saberManaBurst) return;
    if (canSaberSkillFillEp()) {
      saberManaBurst = false;
      sp = Math.min(maxSp, sp + 1);
      spGenerated += 1;
      saberUnit.spGenCount += 1;
      checkArcherA6SpGain();
      saberUnit.nextAv = currentAv; // 即座に行動
    }
  };

  const addSaberCore = (n: number) => {
    if (!saberUnit || n <= 0) return;
    saberCoreStacks += n;
    saberCoreTotalGained += n;
    syncSaberCumulativeBuffs();
    checkSaberManaBurstTrigger();
  };

  if (saberUnit) {
    // 開幕：天賦炉心+1＋秘技炉心+2＝計3層、秘技ATK+35%(2T)
    addSaberCore(3);
    applyDynamicBuffs(saberUnit.slotIndex, [
      { id: "saber_tech_atk", label: "騎士王の出陣(ATK+35%)", target: "self", durationTurns: 2, mods: { atkPct: 35 } },
    ]);
  }

  // === #28 ファイノン 動的状態（火種12＆超過保存3/E6無制限・カスライナ変身＆他味方一時離脱・追加ターン8回・壊傷4層隕石1170%・ラストアタック960%・燃え盛る黎明のように） ===
  const phainonActor = actors.find((a) => a.char.id === "phainon");
  const phainon0RMode = actors.some((a) => (a.slot.aiPolicy as string) === "phainonCyrene0R");
  let phainonTransformed = false;
  let phainonTransformStartAv = 0;
  let phainonExtraTurnsLeft = 0;
  let phainonKhaslanaAv = Infinity;
  let phainonScourge = phainonActor ? 2 : 0; // 秘技開幕壊傷+2
  let phainonOverflowCore = 0;
  let phainonA6Stacks = 0;
  const dawnLcSunActive = actors.map(() => false);

  const syncDawnLcSun = (wielder: ActorRuntime) => {
    if (wielder.lc.id !== "thus_burns_the_dawn") return;
    const bid = `_lc_dawn_sun_${wielder.slotIndex}`;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id === bid) activeBuffs.splice(i, 1);
    }
    if (dawnLcSunActive[wielder.slotIndex]) {
      const s = Math.max(1, Math.min(5, wielder.slot.superimpose));
      const dmgVal = 60 + ((132 - 60) * (s - 1)) / 4;
      activeBuffs.push({
        id: bid,
        label: `烈日(与ダメ+${dmgVal}%)`,
        sourceSlot: wielder.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { dmgBonus: dmgVal },
      });
    }
  };

  const syncPhainonBuffs = () => {
    if (!phainonActor) return;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id === "_phainon_a6" || activeBuffs[i].id === "_phainon_khaslana") {
        activeBuffs.splice(i, 1);
      }
    }
    if (phainonA6Stacks > 0) {
      activeBuffs.push({
        id: "_phainon_a6",
        label: `英雄の本質(ATK+${phainonA6Stacks * 50}%)`,
        sourceSlot: phainonActor.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { atkPct: phainonA6Stacks * 50 },
      });
    }
    if (phainonTransformed) {
      activeBuffs.push({
        id: "_phainon_khaslana",
        label: "カスライナ(ATK+80%/HP+270%)",
        sourceSlot: phainonActor.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: {
          atkPct: 80,
          hpPct: 270,
          resPen: phainonActor.slot.eidolon >= 2 ? 20 : 0,
        },
      });
    }
  };

  const addPhainonCore = (n: number) => {
    if (!phainonActor || n <= 0) return;
    if (phainonTransformed) {
      const overCap = phainonActor.slot.eidolon >= 6 ? 999 : 3;
      phainonOverflowCore = Math.min(overCap, phainonOverflowCore + n);
      return;
    }
    const next = phainonActor.specialStacks + n;
    if (next > 12) {
      const over = next - 12;
      phainonActor.specialStacks = 12;
      const overCap = phainonActor.slot.eidolon >= 6 ? 999 : 3;
      phainonOverflowCore = Math.min(overCap, phainonOverflowCore + over);
    } else {
      phainonActor.specialStacks = next;
    }
  };

  if (phainonActor) {
    // 初期火種は0から開始し、A2開幕火種+1（E6:+6）、A6開幕ATK+50%(1層)、秘技他味方EP+25＆SP+1
    phainonActor.specialStacks = 0;
    addPhainonCore(1 + (phainonActor.slot.eidolon >= 6 ? 6 : 0));
    phainonA6Stacks = 1;
    syncPhainonBuffs();
    sp = Math.min(maxSp, sp + 1);
    spGenerated += 1;
    for (const other of actors) {
      if (other.slotIndex !== phainonActor.slotIndex && !other.char.specialUltStacks) {
        other.ep = Math.min(other.maxEp, other.ep + 25);
      }
    }
  }

  // === #29 サフェル 動的状態（A2速度140/170 CR＆記録値倍率・天賦＆A4ダメージ記録→必殺確定ダメ解放・1T1回天賦追撃CD+100%・風に揺蕩う虚言） ===
  const cipherActor = actors.find((a) => a.char.id === "cipher");
  let cipherRecordedDmg = 0;
  let cipherFuaUsedThisTurn = false;
  let inCipherFua = false;

  const getCipherRecordMult = (): number => {
    if (!cipherActor) return 0;
    const spdMult = cipherActor.stats.spd >= 170 ? 2.0 : cipherActor.stats.spd >= 140 ? 1.5 : 1.0;
    const e1Mult = cipherActor.slot.eidolon >= 1 ? 1.5 : 1.0;
    return spdMult * e1Mult;
  };

  if (cipherActor) {
    // A2「金のボテス」：速度140/170以上でCR+25%/50%
    const a2Cr = cipherActor.stats.spd >= 170 ? 50 : cipherActor.stats.spd >= 140 ? 25 : 0;
    if (a2Cr > 0) {
      activeBuffs.push({
        id: "_cipher_a2_cr",
        label: `金のボテス(CR+${a2Cr}%)`,
        sourceSlot: cipherActor.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { cr: a2Cr },
      });
    }
  }

  // === #30 ヒアンシー 動的状態（A6速度200超HP20%/治癒変換・雨上がり3T・イカルン初回召喚EP+45・実累計治癒量20%黒雲退散・天賦与ダメ+80%×3・空の虹が消えぬように） ===
  const hyacineActor = actors.find((a) => a.char.id === "hyacine");
  let hyacineIcaSummoned = false;
  let hyacineAfterRainTurns = 0;
  let hyacineHealPool = 0;
  let hyacineA6HealBonus = 0;
  let hyacineCyreneSkyStacks = 0; // キュレネ「天空に捧ぐ詩」：デミウルゴス行動毎に2層獲得、ヒアンシー治癒時に消費して治癒+72%
  const rainbowLcHpConsumed = actors.map(() => 0);

  const getHyacineHealMult = (): number => {
    if (!hyacineActor) return 1;
    const baseHealBonus = hyacineActor.allMods.healBonus ?? 0;
    const curSpd = getEffectiveActorSpd(hyacineActor);
    const dynamicA6Heal = curSpd > 200 ? Math.min(200, Math.floor(curSpd - 200)) : 0;
    return 1 + (baseHealBonus + Math.max(hyacineA6HealBonus, dynamicA6Heal)) / 100;
  };

  // 場にいる味方記憶精霊数（イカルン除く：スキル/必殺の全体回復対象＆餅HP消費対象）
  const getOtherMemospriteCount = (): number => {
    let cnt = 0;
    if (aglaeaActor && aglaeaGarmentActive) cnt += 1;
    if (robinSummerActor) cnt += 1; // 夏空フライト
    if (cyreneActor && cyreneTransformed) cnt += 1; // デミウルゴス
    if (evernightActor && evernightActive) cnt += 1; // 長夜
    if (tbrActor && tbrMemActive) cnt += 1; // ミュリオン
    return cnt;
  };
  const getHyacineEffHp = (): number =>
    hyacineActor ? getEffectiveModsAndStats(hyacineActor, activeBuffs).hp : 0;

  const addHyacineHeal = (rawHealAmount: number, allowCyreneSky = false) => {
    if (!hyacineActor || rawHealAmount <= 0) return;
    // キュレネ「天空に捧ぐ詩」：スタック保有時(デミウルゴス発動毎に+2層)にヒアンシーのスキル/必殺治癒量+72%
    const useSky = allowCyreneSky && hyacineCyreneSkyStacks > 0;
    const cyreneSkyMult = useSky ? 1.72 : 1.0;
    if (useSky) hyacineCyreneSkyStacks -= 1;
    if (hyacineIcaSummoned) {
      hyacineHealPool += rawHealAmount * getHyacineHealMult() * cyreneSkyMult;
    }
    // A2「瓶の中の暗流」：味方（記憶精霊含む）が治癒を受けた時、治癒量の100%を新蕾へ変換（上限12%×対象数/行動）
    if (castoriceActor && rawHealAmount > 0) {
      const targetCnt = actors.length + getOtherMemospriteCount() + (hyacineIcaSummoned ? 1 : 0);
      const capPerAction = CASTORICE_BUD_MAX * 0.12 * targetCnt;
      const gainedBud = Math.min(capPerAction, rawHealAmount * getHyacineHealMult());
      const capRatio = cyreneActor && cyreneGiftedSlots.has(castoriceActor.slotIndex) ? 2.0 : 1.0;
      castoriceBud = Math.min(CASTORICE_BUD_MAX * capRatio, castoriceBud + gainedBud);
      castoriceActor.specialStacks = Math.floor((castoriceBud / CASTORICE_BUD_MAX) * 100);
    }
    // 天賦「世界を癒やす暁の光」：治癒毎にイカルン与ダメ+80%(2T、最大3層=+240%)
    applyDynamicBuffs(hyacineActor.slotIndex, [
      {
        id: "hyacine_talent_dmg",
        label: "暁の光(イカルン与ダメ+80%)",
        target: "self",
        durationTurns: 2,
        maxStacks: 3,
        mods: { categoryDmgBonus: { memo: 80 } },
      },
    ]);
    // ロビン・夏空の歌：味方回復時ムード+1＆グルーヴEP+3 (Asagi実測: Mood +1, heal)
    if (robinSummerActor) {
      addRobinSummerMood(1);
      gainEp(robinSummerActor, 3, false);
    }
  };

  const summonHyacineIcaIfNeeded = () => {
    if (!hyacineActor || hyacineIcaSummoned) return;
    hyacineIcaSummoned = true;
    // 初回召喚EP+45(15+30)
    gainEp(hyacineActor, 45, false);
    if (hyacineActor.slot.eidolon >= 6) {
      activeBuffs.push({
        id: "_hyacine_e6_respen",
        label: "E6イカルン(味方全耐性貫通+20%)",
        sourceSlot: hyacineActor.slotIndex,
        target: "team",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { resPen: 20 },
      });
    }
  };

  const syncHyacineAfterRain = () => {
    if (!hyacineActor) return;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id === "_hyacine_after_rain") activeBuffs.splice(i, 1);
    }
    if (hyacineAfterRainTurns > 0) {
      activeBuffs.push({
        id: "_hyacine_after_rain",
        label: `雨上がり(味方HP+${hyacineActor.slot.eidolon >= 1 ? 80 : 30}%+600)`,
        sourceSlot: hyacineActor.slotIndex,
        target: "team",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: {
          hpPct: hyacineActor.slot.eidolon >= 1 ? 80 : 30,
          hpFlat: 600,
        },
      });
    }
  };

  const castHyacineIcaSkill = () => {
    if (!hyacineActor || !hyacineIcaSummoned) return;
    // 空の虹が消えぬように：精霊スキル発動時、敵全体被ダメ+18%(S5:36%) 2T
    if (hyacineActor.lc.id === "may_rainbows_stay_in_the_sky") {
      const s = Math.max(1, Math.min(5, hyacineActor.slot.superimpose));
      const vulnVal = 18 + ((36 - 18) * (s - 1)) / 4;
      applyDynamicBuffs(hyacineActor.slotIndex, [
        {
          id: "lc_rainbow_vuln",
          label: `空の虹(敵被ダメ+${vulnVal}%)`,
          target: "enemy",
          durationTurns: 2,
          mods: { vuln: vulnVal },
        },
      ]);
      if (acheronActor && !acheronInUlt) {
        addAcheronSlashedDream(1);
      }
    }
    if (hyacineHealPool > 0) {
      // 黒雲退散！：累計治癒量の20%分を基礎値として敵全体に風属性精霊ダメージ
      const eff = getEffectiveModsAndStats(hyacineActor, activeBuffs);
      const basePoolDmg = hyacineHealPool * 0.2;
      const dmgBonus = eff.dmgBonus + (eff.effMods.categoryDmgBonus?.memo ?? 0);
      const cr = Math.min(100, eff.cr) / 100;
      const cd = eff.cd / 100;
      const defMult = calcDefMult(settings.enemyLevel, eff.effMods.defIgnore ?? 0);
      const resMult = calcResMult(settings.enemyBaseRes, eff.effMods.resPen ?? 0);
      const vulnMult = 1 + (eff.effMods.vuln ?? 0) / 100;
      const toughMult = enemyBroken ? 1.0 : 0.9;
      const e1EnMult =
        evernightActor && evernightActor.slot.eidolon >= 1
          ? settings.enemyCount >= 4
            ? 1.2
            : settings.enemyCount === 3
              ? 1.25
              : settings.enemyCount === 2
                ? 1.3
                : 1.5
          : 1.0;
      const icaDmg =
        basePoolDmg *
        (1 + dmgBonus / 100) *
        (1 + cr * cd) *
        defMult *
        resMult *
        vulnMult *
        toughMult *
        Math.max(1, settings.enemyCount) *
        e1EnMult;
      addDamage(hyacineActor, "memo", icaDmg, "黒雲退散！(累計治癒20%)", true, eff.buffCount);
      if ((eff.effMods.trueDmgMult ?? 0) > 0) {
        addDamage(hyacineActor, "trueDmg", icaDmg * ((eff.effMods.trueDmgMult ?? 0) / 100), "黒雲退散(確定)", false, eff.buffCount);
      }
      applyToughness(hyacineActor, 10);
      // 累計治癒量クリア：50%(E6:12%)＆精霊スキル発動EP+5
      hyacineHealPool *= hyacineActor.slot.eidolon >= 6 ? 0.88 : 0.5;
      gainEp(hyacineActor, 5, false);
      // イカルン精霊攻撃も「味方の攻撃」として千冶・刃チャージ / 不死途EP+8＆追撃 / ロビン夏空ムード＆EP+3を誘発
      if (bladeSenjiActor && currentAv < bladeSenjiZoneEndAv) {
        applyShuraFlame();
        bladeSenjiCharge += 1;
        const cap = bladeSenjiActor.slot.eidolon >= 2 ? 7 : 9;
        if (bladeSenjiCharge >= cap) {
          bladeSenjiCharge -= cap;
          gainEp(bladeSenjiActor, 25, true);
          if (bladeSenjiActor.slot.eidolon >= 1) {
            bladeSenjiZoneEndAv += (10000 / 70) * 0.15;
          }
          executeSkill(
            bladeSenjiActor,
            {
              label: "因果清算(追撃)",
              category: "fua",
              scaleStat: "hp",
              multiplier: 0.72 + 0.96 / Math.max(1, settings.enemyCount),
              aoe: true,
              toughness: 15,
              epGain: 0,
              spDelta: 0,
            },
            true,
          );
        }
      }
      if (fushitoActor && !inFushitoFua) {
        gainEp(fushitoActor, 8, false);
        if (fushitoCharge >= 1) {
          fushitoCharge -= 1;
          inFushitoFua = true;
          executeSkill(
            fushitoActor,
            {
              label: "深き怨み、牙で晴らそう",
              category: "fua",
              scaleStat: "atk",
              multiplier: 2.0,
              toughness: 10,
              epGain: 5,
              spDelta: 0,
            },
            true,
          );
          inFushitoFua = false;
          addFushitoGluttony(2);
        }
      }
      if (robinSummerActor) {
        onAllyAttackForRobinSummer(hyacineActor);
      }
    }
    // 空の虹が消えぬように：精霊攻撃後、消費HP合計の250%(S5:500%)分の風属性付加ダメ
    if (hyacineActor.lc.id === "may_rainbows_stay_in_the_sky" && rainbowLcHpConsumed[hyacineActor.slotIndex] > 0) {
      const s = Math.max(1, Math.min(5, hyacineActor.slot.superimpose));
      const multRatio = 2.5 + ((5.0 - 2.5) * (s - 1)) / 4;
      const consumed = rainbowLcHpConsumed[hyacineActor.slotIndex];
      rainbowLcHpConsumed[hyacineActor.slotIndex] = 0;
      const eff = getEffectiveModsAndStats(hyacineActor, activeBuffs);
      const cr = Math.min(100, eff.cr) / 100;
      const cd = eff.cd / 100;
      const defMult = calcDefMult(settings.enemyLevel, eff.effMods.defIgnore ?? 0);
      const resMult = calcResMult(settings.enemyBaseRes, eff.effMods.resPen ?? 0);
      const vulnMult = 1 + (eff.effMods.vuln ?? 0) / 100;
      const addDmgBonus = eff.dmgBonus + (eff.effMods.categoryDmgBonus?.memo ?? 0);
      const addDmg =
        consumed *
        multRatio *
        Math.max(1, settings.enemyCount) *
        (1 + addDmgBonus / 100) *
        (1 + cr * cd) *
        defMult *
        resMult *
        vulnMult *
        (enemyBroken ? 1.0 : 0.9);
      addDamage(hyacineActor, "additional", addDmg, "空の虹(HP消費付加)", false, eff.buffCount);
    }
    if (cyreneActor) addCyreneMemory(1, hyacineActor.slotIndex);
    if (evernightActor) {
      gainEp(evernightActor, 5, false);
      addEvernightMemoria(1);
    }
  };

  if (hyacineActor) {
    // A6「凪いだ暴風」：速度200超で最大HP+20%＆超過1毎治癒量+1%(最大200)＆E4超過1毎CD+2%
    if (hyacineActor.stats.spd > 200) {
      const over = Math.min(200, hyacineActor.stats.spd - 200);
      hyacineA6HealBonus = over;
      activeBuffs.push({
        id: "_hyacine_a6",
        label: `凪いだ暴風(HP+20%/治癒+${over.toFixed(0)}%)`,
        sourceSlot: hyacineActor.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: {
          hpPct: 20,
          cd: hyacineActor.slot.eidolon >= 4 ? over * 2 : 0,
        },
      });
    }
    // 秘技「お日様ぽかぽか」：開幕全体治癒(HP30%+600 × 味方人数、全キャラ初期化後にaddHyacineHeal)＆味方最大HP+20%(2T)
    applyDynamicBuffs(hyacineActor.slotIndex, [
      { id: "hyacine_tech_hp", label: "お日様ぽかぽか(味方HP+20%)", target: "team", durationTurns: 2, mods: { hpPct: 20 } },
    ]);
  }

  // === #31 アナイクス 動的状態（敵弱点数最大7・本質暴露5個以上与ダメ+30%＆SP0スキル2連発・A2 EP+30・A4知恵人数分岐・A6弱点数×4%防御無視・生命、焼滅すべし） ===
  const anaxaActor = actors.find((a) => a.char.id === "anaxa");
  const eruditionCount = actors.filter((a) => a.char.path === "erudition").length;
  // 初期弱点：全弱点環境（Asagi準拠）では開幕から本質暴露（5弱点以上）＋アナイクス秘技で6〜7弱点
  let anaxaWeaknessCount = anaxaActor ? Math.min(7, 6 + (anaxaActor.slot.eidolon >= 2 ? 1 : 0)) : 0;
  let anaxaHasImplanted = Boolean(anaxaActor); // 秘技で開幕1つ付与
  let anaxaE1FirstSkillUsed = false;
  let inAnaxaExtraSkill = false;
  let anaxaCyreneBounceCharges = 0; // キュレネ「理性に捧ぐ詩」によるバウンド+3回（5hit→8hit）残り回数

  const syncAnaxaWeaknessBuffs = () => {
    if (!anaxaActor) return;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id === "_anaxa_weakness_mods") activeBuffs.splice(i, 1);
    }
    const exposed = anaxaWeaknessCount >= 5;
    const defIg = Math.min(7, anaxaWeaknessCount) * 4;
    const lcDmg =
      anaxaActor.lc.id === "life_should_be_cast_to_flames" && anaxaHasImplanted
        ? 60 + ((100 - 60) * (Math.max(1, Math.min(5, anaxaActor.slot.superimpose)) - 1)) / 4
        : 0;
    activeBuffs.push({
      id: "_anaxa_weakness_mods",
      label: `定性の変遷(弱点${anaxaWeaknessCount}個/防御無視${defIg}%)`,
      sourceSlot: anaxaActor.slotIndex,
      target: "self",
      remainingTurns: 99,
      stacks: 1,
      maxStacks: 1,
      mods: {
        defIgnore: defIg,
        dmgBonus: (exposed ? 30 : 0) + lcDmg,
      },
    });
  };

  if (anaxaActor) {
    // A4「必要な空白」：知恵1名で自身CD+140%、2名以上で味方与ダメ+50%（E6で両方同時発動）
    const wantSoloCd = eruditionCount === 1 || anaxaActor.slot.eidolon >= 6;
    const wantTeamDmg = eruditionCount >= 2 || anaxaActor.slot.eidolon >= 6;
    if (wantSoloCd) {
      activeBuffs.push({
        id: "_anaxa_a4_cd",
        label: "必要な空白(CD+140%)",
        sourceSlot: anaxaActor.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { cd: 140 },
      });
    }
    if (wantTeamDmg) {
      activeBuffs.push({
        id: "_anaxa_a4_team_dmg",
        label: "必要な空白(味方与ダメ+50%)",
        sourceSlot: anaxaActor.slotIndex,
        target: "team",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { dmgBonus: 50 },
      });
    }
    syncAnaxaWeaknessBuffs();
  }

  // === #32 キャストリス 動的状態（新蕾34,000制・キュレネ詩最大200%・死竜召喚→ブレス連打＆A6与ダメ+30%×6→自爆バウンド・永訣よ美しくあれ） ===
  const castoriceActor = actors.find((a) => a.char.id === "castorice");
  const CASTORICE_BUD_MAX = 34000; // Lv80×4名基準の新蕾上限
  let castoriceBud = 0; // 実数値（34000で100%）
  let castoriceE2NextSkillBud = false;
  let farewellLcAdvReady = Boolean(castoriceActor && castoriceActor.lc.id === "make_farewells_more_beautiful");

  const getCastoriceE1Mult = (): number => {
    if (!castoriceActor || castoriceActor.slot.eidolon < 1) return 1.0;
    const progress = currentAv / Math.max(1, settings.totalAv);
    return progress >= 0.5 ? 1.4 : progress >= 0.2 ? 1.2 : 1.0;
  };

  const applyCastoriceHpLossReaction = (hpLostTotal: number) => {
    if (!castoriceActor || hpLostTotal <= 0) return;
    const capRatio = cyreneActor && cyreneGiftedSlots.has(castoriceActor.slotIndex) ? 2.0 : 1.0;
    castoriceBud = Math.min(CASTORICE_BUD_MAX * capRatio, castoriceBud + hpLostTotal);
    castoriceActor.specialStacks = Math.floor((castoriceBud / CASTORICE_BUD_MAX) * 100);
    // 天賦：味方HP減少時、キャストリス＆死竜与ダメ+20%(3T、最大3層=+60%)
    applyDynamicBuffs(castoriceActor.slotIndex, [
      {
        id: "castorice_talent_dmg",
        label: "手のひらを伝う衰亡(与ダメ+20%)",
        target: "self",
        durationTurns: 3,
        maxStacks: 3,
        mods: { dmgBonus: 20 },
      },
    ]);
  };

  const applyFarewellLcFlower = (wielder: ActorRuntime) => {
    if (wielder.lc.id !== "make_farewells_more_beautiful") return;
    const s = Math.max(1, Math.min(5, wielder.slot.superimpose));
    const defVal = 30 + ((50 - 30) * (s - 1)) / 4;
    applyDynamicBuffs(wielder.slotIndex, [
      {
        id: `lc_farewell_def_${wielder.slotIndex}`,
        label: `冥花(防御無視${defVal}%)`,
        target: "self",
        durationTurns: 2,
        mods: { defIgnore: defVal },
      },
    ]);
  };

  const triggerCastoriceDragonCycle = (startHpRatio: number, overflowBudPct: number) => {
    if (!castoriceActor) return;
    // 境界「遺世の冥域」（敵全属性耐性-20%）＆召喚時味方与ダメ+10%(3T)
    activeBuffs.push({
      id: "_castorice_domain_res",
      label: "遺世の冥域(敵全耐性-20%)",
      sourceSlot: castoriceActor.slotIndex,
      target: "enemy",
      remainingTurns: 99,
      stacks: 1,
      maxStacks: 1,
      mods: { resPen: 20 },
    });
    applyDynamicBuffs(castoriceActor.slotIndex, [
      { id: "castorice_summon_dmg", label: "静寂を揺るがす怒哮(味方与ダメ+10%)", target: "team", durationTurns: 3, mods: { dmgBonus: 10 } },
    ]);
    applyFarewellLcFlower(castoriceActor);

    // ブレス連打（HP25%消費毎：HP100%→4回、秘技HP50%→2回、E2熾意+2回）
    const baseBreaths = Math.max(1, Math.round(startHpRatio / 0.25));
    const totalBreaths = baseBreaths + (castoriceActor.slot.eidolon >= 2 ? 2 : 0);
    const e1Mult = getCastoriceE1Mult();
    const e1EnMult =
      evernightActor && evernightActor.slot.eidolon >= 1
        ? settings.enemyCount >= 4
          ? 1.2
          : settings.enemyCount === 3
            ? 1.25
            : settings.enemyCount === 2
              ? 1.3
              : 1.5
        : 1.0;

    for (let b = 0; b < totalBreaths; b++) {
      const breathBase = b === 0 ? 0.24 : b === 1 ? 0.28 : 0.34;
      // A6「寸陰留まる西風」：ブレス発動毎に与ダメ+30%（最大6層=+180%、ターン中継続）
      const a6Dmg = Math.min(6, b + 1) * 30;
      const bRes = calcSkillDamage({
        actor: castoriceActor,
        spec: {
          label: `晦冥焼き払う息吹(${b + 1}発目)`,
          category: "memo",
          scaleStat: "hp",
          multiplier: breathBase * e1Mult * e1EnMult,
          aoe: true,
          toughness: 10,
          epGain: 0,
          spDelta: 0,
          extraDmgPct: a6Dmg,
        },
        settings,
        enemyBroken,
        activeBuffs,
      });
      addDamage(castoriceActor, "memo", bRes.mainDmg, `晦冥焼き払う息吹(${b + 1}発目)`, b === 0, bRes.buffCount);
      if (bRes.trueDmg > 0) addDamage(castoriceActor, "trueDmg", bRes.trueDmg, "死竜ブレス(確定)", false, bRes.buffCount);
      applyToughness(castoriceActor, 10);
      // 死竜ブレスも記憶精霊スキル扱い：長夜月A4（EP+5＆憶質+1）連動
      if (evernightActor && b > 0) {
        gainEp(evernightActor, 5, false);
        addEvernightMemoria(1);
      }
    }

    // 自爆「幽墟奪略の晦翼」：ランダム単体HP40% × 6回(E6:9回) ＋ キュレネ詩超過新蕾倍率加算
    const explodeHits = castoriceActor.slot.eidolon >= 6 ? 9 : 6;
    const cyrenePerPct = settings.enemyCount <= 2 ? 0.0072 : 0.0024;
    const explodePerHit = 0.4 + overflowBudPct * cyrenePerPct;
    const explodeMult = (explodePerHit * explodeHits) / Math.max(1, settings.enemyCount);
    const eRes = calcSkillDamage({
      actor: castoriceActor,
      spec: {
        label: `幽墟奪略の晦翼(${explodeHits}hit)`,
        category: "memo",
        scaleStat: "hp",
        multiplier: explodeMult * e1Mult * e1EnMult,
        aoe: true,
        toughness: 20,
        epGain: 0,
        spDelta: 0,
        extraDmgPct: Math.min(6, totalBreaths) * 30,
      },
      settings,
      enemyBroken,
      activeBuffs,
    });
    addDamage(castoriceActor, "memo", eRes.mainDmg, `幽墟奪略の晦翼(${explodeHits}hit)`, true, eRes.buffCount);
    if (eRes.trueDmg > 0) addDamage(castoriceActor, "trueDmg", eRes.trueDmg, "死竜自爆(確定)", false, eRes.buffCount);
    applyToughness(castoriceActor, 20);

    // 自爆時の味方全体治癒(HP6%+800) → ヒアンシー累計治癒量にも連動（キャストリス自身の治癒のため天空詩は非適用）
    if (hyacineActor) {
      addHyacineHeal((castoriceActor.stats.hp * 0.06 + 800) * actors.length, false);
    }
    if (cyreneActor) addCyreneMemory(1, castoriceActor.slotIndex);
    if (evernightActor) {
      gainEp(evernightActor, 5, false);
      addEvernightMemoria(1);
    }

    // 死竜退場＆境界解除
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id === "_castorice_domain_res") activeBuffs.splice(i, 1);
    }
    // 永訣よ美しくあれ：精霊退場時、装備者の行動順12%(S5:24%)前進
    if (castoriceActor.lc.id === "make_farewells_more_beautiful" && farewellLcAdvReady) {
      farewellLcAdvReady = false;
      const s = Math.max(1, Math.min(5, castoriceActor.slot.superimpose));
      const adv = 0.12 + ((0.24 - 0.12) * (s - 1)) / 4;
      const bAv = 10000 / castoriceActor.stats.spd;
      castoriceActor.nextAv = Math.max(currentAv, castoriceActor.nextAv - bAv * adv);
    }
  };

  // === #33 モーディス 動的状態（A6 HP4000超過CR変換・チャージ最大200→100血の報復(HP×1.5倍＆即行動)→150(E6:100)神を殺め神となる・前途燃やす血の如き炎） ===
  const mydeiActor = actors.find((a) => a.char.id === "mydei");
  let mydeiVendetta = Boolean(mydeiActor && mydeiActor.slot.eidolon >= 6); // E6は開幕即「血の報復」
  let mydeiCharge = mydeiActor ? 50 : 0; // 秘技開幕チャージ+50
  let mydeiA6HitChargeMult = 1.0;
  let inMydeiGodslayer = false;

  const syncMydeiVendettaBuffs = () => {
    if (!mydeiActor) return;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id === "_mydei_vendetta") activeBuffs.splice(i, 1);
    }
    if (mydeiVendetta) {
      // 「血の報復」：最大HPが現在の最大HPの50%分アップ（hpFlatとして現在最大HP×50%を加算）
      activeBuffs.push({
        id: "_mydei_vendetta",
        label: "血の報復(最大HP×1.5倍)",
        sourceSlot: mydeiActor.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: {
          hpFlat: mydeiActor.stats.hp * 0.5,
          defIgnore: mydeiActor.slot.eidolon >= 2 ? 15 : 0,
          cd: mydeiActor.slot.eidolon >= 4 ? 30 : 0,
        },
      });
    }
  };

  const addMydeiCharge = (amount: number) => {
    if (!mydeiActor || amount <= 0 || inMydeiGodslayer) return;
    mydeiCharge = Math.min(200, mydeiCharge + amount);
    if (!mydeiVendetta && mydeiCharge >= 100) {
      mydeiCharge -= 100;
      mydeiVendetta = true;
      syncMydeiVendettaBuffs();
      mydeiActor.nextAv = currentAv; // 行動順100%前進
    }
    const godNeed = mydeiActor.slot.eidolon >= 6 ? 100 : 150;
    if (mydeiVendetta && mydeiCharge >= godNeed) {
      mydeiCharge -= godNeed;
      inMydeiGodslayer = true;
      const isE1 = mydeiActor.slot.eidolon >= 1;
      executeSkill(
        mydeiActor,
        {
          label: "神を殺め神となる",
          category: "enhancedSkill",
          scaleStat: "hp",
          multiplier: isE1 ? 3.1 : 2.8,
          aoe: isE1,
          blastRatio: isE1 ? undefined : 0.6,
          toughness: 30,
          epGain: 10,
          spDelta: 0,
        },
        true,
      );
      inMydeiGodslayer = false;
    }
  };

  if (mydeiActor) {
    // A6「血染めの衣」：開幕HP4000超過100毎 CR+1.2%(最大+48%)＆被弾チャージ+2.5%(最大+100%)
    if (mydeiActor.stats.hp > 4000) {
      const overSteps = Math.min(40, Math.floor((mydeiActor.stats.hp - 4000) / 100));
      const a6Cr = overSteps * 1.2;
      mydeiA6HitChargeMult = 1 + overSteps * 0.025;
      if (a6Cr > 0) {
        activeBuffs.push({
          id: "_mydei_a6_cr",
          label: `血染めの衣(CR+${a6Cr.toFixed(1)}%)`,
          sourceSlot: mydeiActor.slotIndex,
          target: "self",
          remainingTurns: 99,
          stacks: 1,
          maxStacks: 1,
          mods: { cr: a6Cr },
        });
      }
    }
    syncMydeiVendettaBuffs();
  }

  // === #34 トリビー 動的状態（神の啓示3T・必殺結界2T・A2与ダメ+72%×3・A4味方HP合計9%・A6開幕EP30＆敵数×1.5EP・各味方1回追撃・もしも時が花だったら） ===
  const tribbieActor = actors.find((a) => a.char.id === "tribbie");
  let tribbieNuminosityTurns = 0; // 神の啓示(3T)
  let tribbieZoneTurns = 0; // 結界(2T)
  const tribbieAllyFuaUsed = actors.map(() => false);
  let inTribbieFua = false;

  const applyTimeFlowerLc = (wielder: ActorRuntime, isFromFua: boolean) => {
    if (wielder.lc.id !== "if_time_were_a_flower") return;
    if (isFromFua) gainEp(wielder, 12, false);
    const s = Math.max(1, Math.min(5, wielder.slot.superimpose));
    const cdVal = 48 + ((96 - 48) * (s - 1)) / 4;
    applyDynamicBuffs(wielder.slotIndex, [
      {
        id: "lc_time_flower_cd",
        label: `啓示(味方CD+${cdVal}%)`,
        target: "team",
        durationTurns: 3,
        mods: { cd: cdVal },
      },
    ]);
  };

  const syncTribbieBuffs = () => {
    if (!tribbieActor) return;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (
        activeBuffs[i].id === "_tribbie_numinosity" ||
        activeBuffs[i].id === "_tribbie_zone_enemy" ||
        activeBuffs[i].id === "_tribbie_zone_team" ||
        activeBuffs[i].id === "_tribbie_a4_hp"
      ) {
        activeBuffs.splice(i, 1);
      }
    }
    if (tribbieNuminosityTurns > 0) {
      activeBuffs.push({
        id: "_tribbie_numinosity",
        label: "神の啓示(味方全耐性貫通+24%)",
        sourceSlot: tribbieActor.slotIndex,
        target: "team",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: {
          resPen: 24,
          defIgnore: tribbieActor.slot.eidolon >= 4 ? 18 : 0,
        },
      });
    }
    if (tribbieZoneTurns > 0) {
      activeBuffs.push({
        id: "_tribbie_zone_enemy",
        label: "トリビー結界(敵被ダメ+30%)",
        sourceSlot: tribbieActor.slotIndex,
        target: "enemy",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { vuln: 30 },
      });
      if (tribbieActor.slot.eidolon >= 1) {
        activeBuffs.push({
          id: "_tribbie_zone_team",
          label: "E1結界(味方確定ダメ+24%)",
          sourceSlot: tribbieActor.slotIndex,
          target: "team",
          remainingTurns: 99,
          stacks: 1,
          maxStacks: 1,
          mods: { trueDmgMult: 24 },
        });
      }
      // A4「羽の生えたガラス玉！」：結界中、トリビーの最大HPが味方全体の最大HP合計値の9%分アップ
      const totalPartyHp = actors.reduce((acc, a) => acc + a.stats.hp, 0);
      activeBuffs.push({
        id: "_tribbie_a4_hp",
        label: `羽の生えたガラス玉(HP+${(totalPartyHp * 0.09).toFixed(0)})`,
        sourceSlot: tribbieActor.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { hpFlat: totalPartyHp * 0.09 },
      });
    }
  };

  const castTribbieTalentFua = () => {
    if (!tribbieActor || inTribbieFua) return;
    inTribbieFua = true;
    executeSkill(
      tribbieActor,
      {
        label: "どたばたトリビー(追撃)",
        category: "fua",
        scaleStat: "hp",
        multiplier: 0.18,
        aoe: true,
        toughness: 10,
        epGain: 5,
        spDelta: 0,
        extraDmgPct: tribbieActor.slot.eidolon >= 6 ? 729 : 0,
      },
      true,
    );
    // A2「壁の外の子羊…」：天賦追撃後、トリビー与ダメ+72%(3T、最大3層=+216%)
    applyDynamicBuffs(tribbieActor.slotIndex, [
      {
        id: "tribbie_a2_dmg",
        label: "壁の外の子羊(与ダメ+72%)",
        target: "self",
        durationTurns: 3,
        maxStacks: 3,
        mods: { dmgBonus: 72 },
      },
    ]);
    inTribbieFua = false;
  };

  // もしも時が花だったら：開幕2T「啓示」付与（開幕EP+21はepOnStartで処理済）
  for (const a of actors) {
    if (a.lc.id === "if_time_were_a_flower") {
      applyTimeFlowerLc(a, false);
    }
  }
  if (tribbieActor) {
    // A6：開幕EP+30（ERR適用、Asagi実測: 30 * 1.1944 = 35.83）、秘技：開幕3T「神の啓示」
    tribbieActor.ep = Math.min(tribbieActor.maxEp, tribbieActor.ep + 30 * (tribbieActor.stats.err / 100));
    tribbieNuminosityTurns = 3;
    syncTribbieBuffs();
  }

  // === #35 アグライア 動的状態（ラフトラ速度累積最大6/E4:7層・至高の姿100AVカウントダウン・A2実速度→ATK変換・天賦30%付加・E1/E2/E6・光陰を織り黄金と成す） ===
  const aglaeaActor = actors.find((a) => a.char.id === "aglaea");
  let aglaeaGarmentActive = Boolean(aglaeaActor); // 秘技で開幕召喚
  let aglaeaSupreme = false;
  let aglaeaCountdownAv = Infinity; // 至高の姿カウントダウン(速度100=100AV)
  let aglaeaSpdStacks = 0; // ラフトラ速度層数（最大6 / E4:7）
  let aglaeaE2Stacks = 0; // E2防御無視14%×最大3層（他味方スキルでリセット）
  let aglaeaGarmentAv = aglaeaActor ? 0 : Infinity; // 秘技で開幕召喚＆AV=0即行動
  const goldLcBrocadeStacks = actors.map(() => 0);

  const getAglaeaEffectiveSpds = (): { agSpd: number; gmSpd: number } => {
    if (!aglaeaActor) return { agSpd: 100, gmSpd: 35 };
    const baseSpd =
      aglaeaActor.char.base.spd +
      (aglaeaActor.lc.id === "time_woven_into_gold"
        ? 12 + (8 * (Math.max(1, Math.min(5, aglaeaActor.slot.superimpose)) - 1)) / 4
        : 0);
    const agSpd =
      aglaeaActor.stats.spd +
      getDynamicSpdBonus(aglaeaActor) +
      (aglaeaSupreme ? baseSpd * (aglaeaSpdStacks * 0.15) : 0);
    const gmSpd = (aglaeaActor.stats.spd + getDynamicSpdBonus(aglaeaActor)) * 0.35 + aglaeaSpdStacks * 55;
    return { agSpd, gmSpd };
  };

  const syncAglaeaBuffs = () => {
    if (!aglaeaActor) return;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id === "_aglaea_supreme" || activeBuffs[i].id === "_aglaea_e2_def") {
        activeBuffs.splice(i, 1);
      }
    }
    if (aglaeaSupreme) {
      const { agSpd, gmSpd } = getAglaeaEffectiveSpds();
      const a2Atk = agSpd * 7.2 + gmSpd * 3.6;
      let e6JoinDmg = 0;
      if (aglaeaActor.slot.eidolon >= 6) {
        e6JoinDmg += agSpd > 320 ? 60 : agSpd > 240 ? 30 : agSpd > 160 ? 10 : 0;
        e6JoinDmg += gmSpd > 320 ? 60 : gmSpd > 240 ? 30 : gmSpd > 160 ? 10 : 0;
      }
      activeBuffs.push({
        id: "_aglaea_supreme",
        label: `至高の姿(ATK+${a2Atk.toFixed(0)}/速度+${aglaeaSpdStacks * 15}%)`,
        sourceSlot: aglaeaActor.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: {
          atkFlat: a2Atk,
          spdPct: aglaeaSpdStacks * 15,
          resPen: aglaeaActor.slot.eidolon >= 6 ? 20 : 0,
          categoryDmgBonus: e6JoinDmg > 0 ? { enhancedBasic: e6JoinDmg } : undefined,
        },
      });
    }
    if (aglaeaActor.slot.eidolon >= 2 && aglaeaE2Stacks > 0) {
      activeBuffs.push({
        id: "_aglaea_e2_def",
        label: `E2(防御無視${aglaeaE2Stacks * 14}%)`,
        sourceSlot: aglaeaActor.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { defIgnore: aglaeaE2Stacks * 14 },
      });
    }
  };

  const addGoldLcBrocade = (wielder: ActorRuntime) => {
    if (wielder.lc.id !== "time_woven_into_gold") return;
    if (goldLcBrocadeStacks[wielder.slotIndex] < 6) {
      goldLcBrocadeStacks[wielder.slotIndex] += 1;
    }
    const stacks = goldLcBrocadeStacks[wielder.slotIndex];
    const s = Math.max(1, Math.min(5, wielder.slot.superimpose));
    const perStack = 9 + ((15 - 9) * (s - 1)) / 4;
    const bid = `_lc_gold_brocade_${wielder.slotIndex}`;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id === bid) activeBuffs.splice(i, 1);
    }
    const basicDmg = stacks >= 6 ? perStack * 6 : 0;
    activeBuffs.push({
      id: bid,
      label: `錦を織って${stacks}層(CD+${(perStack * stacks).toFixed(0)}%)`,
      sourceSlot: wielder.slotIndex,
      target: "self",
      remainingTurns: 99,
      stacks: 1,
      maxStacks: 1,
      mods: {
        cd: perStack * stacks,
        categoryDmgBonus: basicDmg > 0 ? { basic: basicDmg, enhancedBasic: basicDmg } : undefined,
      },
    });
  };

  // === #36 マダム・ヘルタ 動的状態（解読最大42層・回答最大99層・A2味方攻撃EP+3/体・A4知恵2名CD+80%・必殺3T ATK+80%・触れてはならぬ領域へ） ===
  const theHertaActor = actors.find((a) => a.char.id === "the_herta");
  let hertaInterpretation = theHertaActor ? 26 : 0; // 開幕25+1層
  let hertaAnswer = theHertaActor ? 26 : 0; // A6「回答」最大99層

  const addHertaInterpretation = (n: number) => {
    if (!theHertaActor || n <= 0) return;
    hertaInterpretation = Math.min(42, hertaInterpretation + n);
    hertaAnswer = Math.min(99, hertaAnswer + n);
  };

  if (theHertaActor) {
    // 秘技「面白いの見せてよ」：開幕ATK+60%(2T)
    applyDynamicBuffs(theHertaActor.slotIndex, [
      { id: "the_herta_tech_atk", label: "秘技(ATK+60%)", target: "self", durationTurns: 2, mods: { atkPct: 60 } },
    ]);
    // A4「境界からの便り」：知恵2名以上で味方全体CD+80%
    if (eruditionCount >= 2) {
      activeBuffs.push({
        id: "_the_herta_a4_cd",
        label: "境界からの便り(味方CD+80%)",
        sourceSlot: theHertaActor.slotIndex,
        target: "team",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { cd: 80 },
      });
    }
    // E2：開幕に追加で第六感+1層
    if (theHertaActor.slot.eidolon >= 2) {
      theHertaActor.enhancedCharges = Math.min(4, theHertaActor.enhancedCharges + 1);
    }
    // E4：パーティ内の知恵キャラのみ速度+12%
    if (theHertaActor.slot.eidolon >= 4) {
      for (const a of actors) {
        if (a.char.path !== "erudition") continue;
        activeBuffs.push({
          id: `_the_herta_e4_spd_${a.slotIndex}`,
          label: "E4知恵(速度+12%)",
          sourceSlot: a.slotIndex,
          target: "self",
          remainingTurns: 99,
          stacks: 1,
          maxStacks: 1,
          mods: { spdPct: 12 },
        });
      }
    }
  }

  // === #37 開拓者・記憶 動的状態（A2開幕30%前進＆初回召喚90%・ミュリオン速度130＆CD変換・EP連動チャージ100%即前進＆確定ダメ28~48% 3T・叙事詩強化通常・尽きぬ追憶） ===
  const tbrActor = actors.find((a) => a.char.id === "trailblazer_remembrance");
  const tbrCarryActor = tbrActor
    ? actors.find((a) => a.slotIndex === 0 && a.slotIndex !== tbrActor.slotIndex) ??
      actors.find((a) => a.slotIndex !== tbrActor.slotIndex)
    : undefined;
  let tbrMemActive = false;
  let tbrMemFirstSummoned = false;
  let tbrMemCharge = 0; // 0..100
  let tbrMemAv = Infinity;
  let tbrEpicStacks = 0; // 叙事詩（最大2層、所持中強化通常）
  let tbrE2UsedThisTurn = false;

  const syncTbrMemCdBuff = () => {
    if (!tbrActor) return;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id === "_tbr_mem_cd") activeBuffs.splice(i, 1);
    }
    if (tbrMemActive) {
      const cdShare = tbrActor.stats.cd * 0.12 + 24;
      activeBuffs.push({
        id: "_tbr_mem_cd",
        label: `仲間と一緒に(味方CD+${cdShare.toFixed(1)}%)`,
        sourceSlot: tbrActor.slotIndex,
        target: "team",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { cd: cdShare },
      });
    }
  };

  const addTbrMemCharge = (pct: number) => {
    if (!tbrActor || !tbrMemActive || pct <= 0) return;
    tbrMemCharge = Math.min(100, tbrMemCharge + pct);
    if (tbrMemCharge >= 100) {
      tbrMemAv = currentAv; // 即座に行動「あたしが助ける！」
    }
  };

  const summonTbrMem = () => {
    if (!tbrActor) return;
    if (!tbrMemActive) {
      tbrMemActive = true;
      tbrMemAv = currentAv + 10000 / 130;
      syncTbrMemCdBuff();
      // 召喚時50% ＋ 初回A2 +40% = 90%
      addTbrMemCharge(50 + (!tbrMemFirstSummoned ? 40 : 0));
      tbrMemFirstSummoned = true;
    }
  };

  if (tbrActor) {
    // A2「追憶の杖」：開幕行動順30%前進
    tbrActor.nextAv = Math.max(0, tbrActor.nextAv * 0.7);
    // 秘技「こだまする記憶」：敵行動順50%遅延
    enemyNextAv += (10000 / Math.max(50, settings.enemySpd)) * 0.5;
  }

  // === #38 帰忘の流離人 動的状態（疑似靭性「雲火昭瑞」40%・3T狐の祈り＆灼熱・初回スキルSP+1・A2遅延15%・A6撃破BEバフ・E2 EP+3＆必殺全体24%前進・長途はやがて帰途へと続く） ===
  const fugueActor = actors.find((a) => a.char.id === "fugue");
  const fugueFoxTarget = fugueActor
    ? actors.find((a) => a.slotIndex === 0 && a.slotIndex !== fugueActor.slotIndex) ??
      actors.find((a) => a.slotIndex !== fugueActor.slotIndex)
    : undefined;
  let fugueScorchTurns = 0; // 灼熱＆狐の祈り(3T)
  let fugueFirstSkillUsed = false;
  let fugueExoToughness = fugueActor ? settings.enemyToughness * 0.4 : 0; // 疑似靭性「雲火昭瑞」(最大靭性の40%)

  const syncFugueFoxBuff = () => {
    if (!fugueActor) return;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id === "_fugue_fox_prayer") activeBuffs.splice(i, 1);
    }
    if (fugueScorchTurns > 0) {
      const isTeam = fugueActor.slot.eidolon >= 6;
      const targetSlot = isTeam ? fugueActor.slotIndex : (fugueFoxTarget?.slotIndex ?? fugueActor.slotIndex);
      activeBuffs.push({
        id: "_fugue_fox_prayer",
        label: isTeam ? "E6狐の祈り(味方全体)" : "狐の祈り(BE+30%)",
        sourceSlot: targetSlot,
        target: isTeam ? "team" : "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: {
          be: 30,
          breakEff: fugueActor.slot.eidolon >= 1 ? 50 : 0,
          breakDmgBonus: fugueActor.slot.eidolon >= 4 ? 20 : 0,
        },
      });
    }
  };

  const onEnemyWeaknessBroken = () => {
    // 長途はやがて帰途へと続く（帰忘の流離人餅）：敵弱点撃破時2T「着火」(被弱点撃破ダメ+18~30%・最大2層)
    for (const a of actors) {
      if (a.lc.id !== "long_road_leads_home") continue;
      const s = Math.max(1, Math.min(5, a.slot.superimpose));
      const bv = 18 + ((30 - 18) * (s - 1)) / 4;
      applyDynamicBuffs(a.slotIndex, [
        {
          id: "lc_long_road_burn",
          label: `着火(被撃破ダメ+${bv}%/層)`,
          target: "enemy",
          durationTurns: 2,
          maxStacks: 2,
          mods: { breakVuln: bv },
        },
      ]);
    }
    // 乱破(Enhanced V1)：敵弱点撃破/逆撃破時、チャージ+1(A2精鋭+2=計+3)＆A2 EP+10＆A6 2T被撃破ダメ固定+10%
    if (rappaActor) {
      addRappaCharge(3);
      gainEp(rappaActor, 10, false);
      applyDynamicBuffs(rappaActor.slotIndex, [
        {
          id: "rappa_a6_bvuln",
          label: "忍法帖・枯葉(被撃破ダメ+10%)",
          target: "enemy",
          durationTurns: 2,
          mods: { breakVuln: 10 },
        },
      ]);
    }
    const tbhUnit = actors.find((a) => a.char.id === "trailblazer_harmony");
    if (tbhUnit) {
      // 天賦「エアリアルステップ」：敵弱点撃破時EP+10
      gainEp(tbhUnit, 10, false);
      // A6「シアターハット」：敵行動順さらに30%遅延
      enemyNextAv += (10000 / Math.max(50, settings.enemySpd)) * 0.3;
    }
    const rmUnit = actors.find((a) => a.char.id === "ruan_mei");
    if (rmUnit) {
      if (rmUnit.slot.eidolon >= 4) {
        applyDynamicBuffs(rmUnit.slotIndex, [
          { id: "rm_e4_be", label: "E4(BE+100%)", target: "self", durationTurns: 3, mods: { be: 100 } },
        ]);
      }
      // 天賦「フラクタルの螺旋」：敵弱点撃破時に氷属性弱点撃破ダメ120%(E6:320%)
      const rmEff = getEffectiveModsAndStats(rmUnit, activeBuffs);
      const rmDef = calcDefMult(settings.enemyLevel, rmEff.effMods.defIgnore ?? 0);
      const rmRes = calcResMult(settings.enemyBaseRes, rmEff.effMods.resPen ?? 0);
      const rmVuln = 1 + ((rmEff.effMods.vuln ?? 0) + (rmEff.effMods.breakVuln ?? 0)) / 100;
      const rmBreakMult = rmUnit.slot.eidolon >= 6 ? 3.2 : 1.2;
      const rmTalentBreak =
        BREAK_BASE_DMG_LV80 *
        1.0 *
        (0.5 + settings.enemyToughness / 120) *
        (1 + rmEff.be / 100) *
        (1 + (rmEff.effMods.breakDmgBonus ?? 0) / 100) *
        rmBreakMult *
        rmDef *
        rmRes *
        rmVuln;
      addDamage(rmUnit, "break", rmTalentBreak, rmUnit.slot.eidolon >= 6 ? "フラクタル撃破(E6 320%)" : "フラクタル撃破(120%)", false, rmEff.buffCount);
    }
    if (!fugueActor) return;
    // A2「青丘の重光」：敵行動順さらに15%遅延
    enemyNextAv += (10000 / Math.max(50, settings.enemySpd)) * 0.15;
    // E2：敵弱点撃破時EP+3
    if (fugueActor.slot.eidolon >= 2) {
      gainEp(fugueActor, 3, false);
    }
    // A6「璣星の太素」：自身以外の味方BE+6%(流離人BE220%以上で+18%)・2T最大2層
    const fEff = getEffectiveModsAndStats(fugueActor, activeBuffs);
    const beAdd = fEff.be >= 220 ? 18 : 6;
    for (const other of actors) {
      if (other.slotIndex === fugueActor.slotIndex) continue;
      applyDynamicBuffs(other.slotIndex, [
        {
          id: `fugue_a6_be_${other.slotIndex}`,
          label: `璣星の太素(BE+${beAdd}%/層)`,
          target: "self",
          durationTurns: 2,
          maxStacks: 2,
          mods: { be: beAdd },
        },
      ]);
    }
  };

  if (fugueActor) {
    // 秘技「照照たる光輝」：開幕行動順40%前進＆敵全体防御-18%(2T)
    fugueActor.nextAv = Math.max(0, fugueActor.nextAv * 0.6);
    applyDynamicBuffs(fugueActor.slotIndex, [
      { id: "fugue_def_down", label: "狐の祈り(敵防御-18%)", target: "enemy", durationTurns: 2, mods: { defIgnore: 18 } },
    ]);
  }

  // === #39 サンデー 動的状態（A4開幕EP+25・秘技初回与ダメ+50%・スキル30%/召喚物80%＆天賦CR+20%＆祝福中SP+1・必殺最大EP20%/最低40＆3T祝福されし者・大地より天を目指して） ===
  const sundayActor = actors.find((a) => a.char.id === "sunday");
  const sundayCarryActor = sundayActor
    ? actors.find((a) => a.slotIndex === 0 && a.slotIndex !== sundayActor.slotIndex) ??
      actors.find((a) => a.slotIndex !== sundayActor.slotIndex)
    : undefined;
  let sundayBeatifiedTurns = 0; // 祝福されし者(3T)
  let sundayFirstSkillUsed = false;
  let sundayE2FirstUltUsed = false;
  const groundedLcCount = actors.map(() => 0);

  const hasSummonUnit = (a: ActorRuntime): boolean =>
    a.char.path === "remembrance" ||
    (dhtBondActor !== undefined && a.slotIndex === dhtBondActor.slotIndex) ||
    a.char.id === "jing_yuan" ||
    a.char.id === "topaz" ||
    a.char.id === "lingsha";

  const triggerGroundedAscentLc = (caster: ActorRuntime, targetSlot: number) => {
    if (caster.lc.id !== "a_grounded_ascent") return;
    const s = Math.max(1, Math.min(5, caster.slot.superimpose));
    const epAdd = 6 + ((8 - 6) * (s - 1)) / 4;
    const dmgPerStack = 15 + ((24 - 15) * (s - 1)) / 4;
    gainEp(caster, epAdd, false);
    applyDynamicBuffs(targetSlot, [
      {
        id: `lc_grounded_hymn_${targetSlot}`,
        label: `聖なる詠唱(与ダメ+${dmgPerStack}%/層)`,
        target: "self",
        durationTurns: 3,
        maxStacks: 3,
        mods: { dmgBonus: dmgPerStack },
      },
    ]);
    groundedLcCount[caster.slotIndex] += 1;
    if (groundedLcCount[caster.slotIndex] % 2 === 0) {
      sp = Math.min(maxSp, sp + 1);
      spGenerated += 1;
      caster.spGenCount += 1;
      checkArcherA6SpGain();
    }
  };

  const syncSundayBeatified = () => {
    if (!sundayActor || !sundayCarryActor) return;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id === "_sunday_beatified") activeBuffs.splice(i, 1);
    }
    if (sundayBeatifiedTurns > 0) {
      const cdShare = sundayActor.stats.cd * 0.3 + 12;
      activeBuffs.push({
        id: "_sunday_beatified",
        label: `祝福されし者(CD+${cdShare.toFixed(1)}%)`,
        sourceSlot: sundayCarryActor.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: {
          cd: cdShare,
          dmgBonus: sundayActor.slot.eidolon >= 2 ? 30 : 0,
        },
      });
    }
  };

  const applySundayTalentCr = () => {
    if (!sundayActor || !sundayCarryActor) return;
    const isE6 = sundayActor.slot.eidolon >= 6;
    applyDynamicBuffs(sundayCarryActor.slotIndex, [
      {
        id: "sunday_talent_cr",
        label: "肉体の告解(CR+20%)",
        target: "self",
        durationTurns: isE6 ? 4 : 3,
        maxStacks: isE6 ? 3 : 1,
        mods: { cr: 20 },
      },
    ]);
    if (isE6) {
      // E6：対象の会心率が100%を超えている場合、超過1%毎に会心ダメ+2%
      const curEff = getEffectiveModsAndStats(sundayCarryActor, activeBuffs);
      // raw CR before cap
      let dynCr = 0;
      for (const b of activeBuffs) {
        if (b.target === "team" || (b.target === "self" && b.sourceSlot === sundayCarryActor.slotIndex)) {
          dynCr += (b.mods.cr ?? 0) * b.stacks;
        }
      }
      const rawCr = sundayCarryActor.stats.cr + dynCr;
      const overCr = Math.max(0, rawCr - 100);
      for (let i = activeBuffs.length - 1; i >= 0; i--) {
        if (activeBuffs[i].id === "_sunday_e6_overcr") activeBuffs.splice(i, 1);
      }
      if (overCr > 0 && curEff.cr >= 100) {
        activeBuffs.push({
          id: "_sunday_e6_overcr",
          label: `E6超過CR変換(CD+${(overCr * 2).toFixed(0)}%)`,
          sourceSlot: sundayCarryActor.slotIndex,
          target: "self",
          remainingTurns: 4,
          stacks: 1,
          maxStacks: 1,
          mods: { cd: overCr * 2 },
        });
      }
    }
  };

  if (sundayActor) {
    // A4「崇高なる浄化」：開幕EP+25
    sundayActor.ep = Math.min(sundayActor.maxEp, sundayActor.ep + 25);
  }

  // === #40 乱破(Enhanced V1) 動的状態（結印彩墨3・BE+30%/撃破効率+50%/超撃破60%/A4 CR+50%/CD+60%・天賦チャージ上限20/E6:25＆1層毎BE+4%/逆撃破+2%最大15層・終焉逆撃破対応） ===
  const rappaActor = actors.find((a) => a.char.id === "rappa");
  let rappaSealActive = false;
  let rappaCharge = 0; // 最大20 / E6:25
  let rappaChargeBuffStacks = 0; // チャージ獲得累積バフ(最大15層: BE+4%/層・逆撃破与ダメ+2%/層)
  const rappaLcRaitonCount = actors.map(() => -1); // -1=未所持, 0..2=通常回数カウント

  const addRappaCharge = (n: number) => {
    if (!rappaActor || n <= 0) return;
    const cap = rappaActor.slot.eidolon >= 6 ? 25 : 20;
    rappaCharge = Math.min(cap, rappaCharge + n);
    rappaChargeBuffStacks = Math.min(15, rappaChargeBuffStacks + n);
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id === "_rappa_charge_buff") activeBuffs.splice(i, 1);
    }
    if (rappaChargeBuffStacks > 0) {
      activeBuffs.push({
        id: "_rappa_charge_buff",
        label: `忍具・堪忍袋(BE+${rappaChargeBuffStacks * 4}%/逆撃破+${rappaChargeBuffStacks * 2}%)`,
        sourceSlot: rappaActor.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: rappaChargeBuffStacks,
        maxStacks: 15,
        mods: { be: 4, revBreakDmg: 2 },
      });
    }
  };

  if (rappaActor) {
    const initCharge = (rappaActor.slot.eidolon >= 6 ? 5 : 0) + (hasFinalityParty && rappaActor.slot.eidolon >= 2 ? 5 : 0);
    if (initCharge > 0) addRappaCharge(initCharge);
  }

  const syncRappaSealBuffs = () => {
    if (!rappaActor) return;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id === "_rappa_seal_self" || activeBuffs[i].id === "_rappa_e4_team") {
        activeBuffs.splice(i, 1);
      }
    }
    if (rappaSealActive) {
      activeBuffs.push({
        id: "_rappa_seal_self",
        label: "結印(BE+30%/撃破効率+50%/超撃破60%/A4 CR+50%/CD+60%)",
        sourceSlot: rappaActor.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: {
          be: 30,
          breakEff: 50,
          superBreakMult: 60,
          cr: 50,
          cd: 60,
          defIgnore: rappaActor.slot.eidolon >= 1 ? 20 : 0,
        },
      });
      if (rappaActor.slot.eidolon >= 4) {
        activeBuffs.push({
          id: "_rappa_e4_team",
          label: "E4結印(味方速度+12%)",
          sourceSlot: rappaActor.slotIndex,
          target: "team",
          remainingTurns: 99,
          stacks: 1,
          maxStacks: 1,
          mods: { spdPct: 12 },
        });
      }
    }
  };

  // 忍法帖・繚乱破魔（乱破餅）：開幕EP+30(S5:40)
  for (const a of actors) {
    if (a.lc.id === "lc_23033") {
      const s = Math.max(1, Math.min(5, a.slot.superimpose));
      const initEp = 30 + ((40 - 30) * (s - 1)) / 4;
      a.ep = Math.min(a.maxEp, a.ep + initEp);
    }
  }

  // === #41 霊砂 動的状態（浮元速度90=111.1AV/回数3~5・スキル20%/必殺100%前進・2T芳酔breakVuln+25%・A2 BE→ATK最大+50%・E1撃破敵防御-20%・昔日の香りは今も猶） ===
  const lingshaActor = actors.find((a) => a.char.id === "lingsha");
  let lingshaFuyuanCount = lingshaActor ? 3 : 0; // 秘技で開幕召喚(回数3、上限5)
  let lingshaFuyuanAv = lingshaActor ? 10000 / 90 : Infinity;

  const syncLingshaE6Buff = () => {
    if (!lingshaActor) return;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id === "_lingsha_e6_res" || activeBuffs[i].id === "_lingsha_a6_crit") activeBuffs.splice(i, 1);
    }
    if (lingshaFuyuanCount > 0) {
      // Enhanced V1 A6「蘭煙の余韻」：浮元存在中、霊砂のCR+50%/CD+100%
      activeBuffs.push({
        id: "_lingsha_a6_crit",
        label: "蘭煙の余韻(CR+50%/CD+100%)",
        sourceSlot: lingshaActor.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { cr: 50, cd: 100 },
      });
      if (lingshaActor.slot.eidolon >= 6) {
        activeBuffs.push({
          id: "_lingsha_e6_res",
          label: "E6浮元(敵全耐性-20%)",
          sourceSlot: lingshaActor.slotIndex,
          target: "enemy",
          remainingTurns: 99,
          stacks: 1,
          maxStacks: 1,
          mods: { resPen: 20 },
        });
      }
    }
  };

  if (lingshaActor) {
    // A2「朱炎」：BE25%分ATK+最大50%＆10%分治癒量+最大20%
    const a2Atk = Math.min(50, lingshaActor.stats.be * 0.25);
    const a2Heal = Math.min(20, lingshaActor.stats.be * 0.1);
    if (a2Atk > 0) {
      activeBuffs.push({
        id: "_lingsha_a2",
        label: `朱炎(ATK+${a2Atk.toFixed(1)}%)`,
        sourceSlot: lingshaActor.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { atkPct: a2Atk, healBonus: a2Heal },
      });
    }
    // 秘技「流翠散雲」：開幕浮元召喚(回数3)＆敵全体2T「芳酔」(被撃破ダメ+25%)
    applyDynamicBuffs(lingshaActor.slotIndex, [
      { id: "lingsha_befog", label: "芳酔(被撃破ダメ+25%)", target: "enemy", durationTurns: 2, mods: { breakVuln: 25 } },
    ]);
    syncLingshaE6Buff();
  }

  // === #42 飛霄 動的状態（A2開幕飛黄+3/秘技+1=4上限12・味方2回攻撃で+1/E2追撃直接+1・A4追撃/必殺CD+36%・A6スキル3T ATK+48%・天賦2T与ダメ+60%＆追撃・E1/E4/E6・我が征く巡狩の道） ===
  const feixiaoActor = actors.find((a) => a.char.id === "feixiao");
  let feixiaoAttackHalf = 0;
  let feixiaoFuaUsedThisTurn = false;
  let feixiaoFuaTriggeredSinceLastTurn = true;
  let feixiaoE2CountThisTurn = 0;
  const feixiaoLcLuminflux: number[] = actors.map(() => 0);

  const addFeixiaoStack = (n: number) => {
    if (!feixiaoActor || n <= 0) return;
    feixiaoActor.specialStacks = Math.min(12, feixiaoActor.specialStacks + n);
  };

  if (feixiaoActor) {
    // A2「天通」開幕+3 ＋ 秘技「嵐身」+1 ＝ 初期「飛黄」4層（上限12）
    feixiaoActor.specialStacks = 4;
  }

  // === #43 モゼ 動的状態（スキル「獲物」チャージ9＆一時離脱・味方攻撃で付加30%＆3消費ごと追撃160%/E6:185%・A2追撃SP+1・A4開幕30%/離脱解除20%前進・A6必殺追撃扱い＆獲物被追撃+25%・秘技2T与ダメ+30%・E1/E2/E4/E6） ===
  const mozeActor = actors.find((a) => a.char.id === "moze");
  let mozePreyCharge = 0;
  let mozeChargeSpentSinceFua = 0;
  let mozeA2SpReady = true;
  let mozeDepartedRemainingAv = 0;

  if (mozeActor) {
    // A4「忍び寄る匕首」：開幕行動順+30%
    mozeActor.nextAv = Math.max(0, mozeActor.nextAv * 0.7);
    // 秘技「見えざる脅威」：開幕2T 与ダメージ+30%
    applyDynamicBuffs(mozeActor.slotIndex, [
      { id: "moze_tech_dmg", label: "見えざる脅威(与ダメ+30%)", target: "self", durationTurns: 2, mods: { dmgBonus: 30 } },
    ]);
    // E1「立志」：開幕EP+20
    if (mozeActor.slot.eidolon >= 1) {
      mozeActor.ep = Math.min(mozeActor.maxEp, mozeActor.ep + 20);
    }
  }

  // === #44 椒丘 動的状態（A2開幕EP+15・A4 EHR>80%毎15%でATK+60%最大240%・焼尽最大5/E6:9層＆燃焼・結界3T必殺被ダメ+15%＆敵行動時焼尽最大6回・E1/E2/E6・幾度目かの春） ===
  const jiaoqiuActor = actors.find((a) => a.char.id === "jiaoqiu");
  let jiaoqiuAshenStacks = 0;
  let jiaoqiuAshenTurns = 0;
  let jiaoqiuZoneTurns = 0;
  let jiaoqiuZoneTriggersLeft = 0;

  const syncJiaoqiuAshenBuffs = () => {
    if (!jiaoqiuActor) return;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id === "_jiaoqiu_ashen_enemy" || activeBuffs[i].id === "_jiaoqiu_e1_team") {
        activeBuffs.splice(i, 1);
      }
    }
    if (jiaoqiuAshenStacks > 0) {
      const vuln = 15 + Math.max(0, jiaoqiuAshenStacks - 1) * 5;
      const resPen = jiaoqiuActor.slot.eidolon >= 6 ? jiaoqiuAshenStacks * 3 : 0;
      activeBuffs.push({
        id: "_jiaoqiu_ashen_enemy",
        label: `焼尽${jiaoqiuAshenStacks}層(被ダメ+${vuln}%${resPen > 0 ? `/耐性-${resPen}%` : ""})`,
        sourceSlot: jiaoqiuActor.slotIndex,
        target: "enemy",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { vuln, ...(resPen > 0 ? { resPen } : {}) },
      });
      if (jiaoqiuActor.slot.eidolon >= 1) {
        activeBuffs.push({
          id: "_jiaoqiu_e1_team",
          label: "E1五味五臓(焼尽敵へ与ダメ+40%)",
          sourceSlot: jiaoqiuActor.slotIndex,
          target: "team",
          remainingTurns: 99,
          stacks: 1,
          maxStacks: 1,
          mods: { dmgBonus: 40 },
        });
      }
    }
  };

  const addJiaoqiuAshen = (layers: number, isTalent = true) => {
    if (!jiaoqiuActor || layers <= 0) return;
    const cap = jiaoqiuActor.slot.eidolon >= 6 ? 9 : 5;
    const e1Bonus = isTalent && jiaoqiuActor.slot.eidolon >= 1 ? 1 : 0;
    jiaoqiuAshenStacks = Math.min(cap, jiaoqiuAshenStacks + layers + e1Bonus);
    jiaoqiuAshenTurns = 2;
    syncJiaoqiuAshenBuffs();
  };

  if (jiaoqiuActor) {
    // A2「火祓い」：開幕EP+15
    jiaoqiuActor.ep = Math.min(jiaoqiuActor.maxEp, jiaoqiuActor.ep + 15);
    // A4「炊事」：効果命中80%超過15%につきATK+60%（最大+240%）
    const excessEhr = Math.max(0, jiaoqiuActor.stats.ehr - 80);
    const a4Atk = Math.min(240, Math.floor(excessEhr / 15) * 60);
    if (a4Atk > 0) {
      activeBuffs.push({
        id: "_jiaoqiu_a4",
        label: `炊事(ATK+${a4Atk}%)`,
        sourceSlot: jiaoqiuActor.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { atkPct: a4Atk },
      });
    }
  }

  // === #45 雲璃 動的状態（EP上限240/消費120・構え→看破・滅/看破・斬・A2炎輪・A6カウンターATK+30% 1T・秘技開幕看破・滅与ダメ+80%・E1/E2/E6・夕日に舞う） ===
  const yunliActor = actors.find((a) => a.char.id === "yunli");
  let yunliA2NextCull = false;
  let yunliNextCounterUltCd = false;

  const triggerYunliCounter = (kind: "normal" | "slash" | "cull", extraDmgPct = 0) => {
    if (!yunliActor) return;
    // A6「真鋼」：カウンター発動時ATK+30%(1T)
    applyDynamicBuffs(yunliActor.slotIndex, [
      { id: "yunli_a6_atk", label: "真鋼(ATK+30%)", target: "self", durationTurns: 1, mods: { atkPct: 30 } },
    ]);
    const isIntuit = kind === "slash" || kind === "cull";
    const cdBonus = yunliNextCounterUltCd ? 100 : 0;
    yunliNextCounterUltCd = false;
    const e1Dmg = isIntuit && yunliActor.slot.eidolon >= 1 ? 20 : 0;
    const e2Def = yunliActor.slot.eidolon >= 2 ? 20 : 0;
    const e6Cr = isIntuit && yunliActor.slot.eidolon >= 6 ? 15 : 0;
    const e6Res = isIntuit && yunliActor.slot.eidolon >= 6 ? 20 : 0;

    if (kind === "normal") {
      executeSkill(
        yunliActor,
        {
          label: "閃熔(カウンター)",
          category: "fua",
          scaleStat: "atk",
          multiplier: 1.2,
          blastRatio: 0.5,
          toughness: 10,
          epGain: 10,
          spDelta: 0,
          extraCd: cdBonus,
          extraDefIgnore: e2Def,
        },
        true,
      );
    } else {
      executeSkill(
        yunliActor,
        {
          label: kind === "cull" ? "看破・滅(拡散)" : "看破・斬",
          category: "ultimate",
          scaleStat: "atk",
          multiplier: 2.2,
          blastRatio: 0.5,
          toughness: 20,
          epGain: 0,
          spDelta: 0,
          extraCd: cdBonus,
          extraDmgPct: extraDmgPct + e1Dmg,
          extraDefIgnore: e2Def,
          extraCr: e6Cr,
          extraResPen: e6Res,
        },
        true,
      );
      if (kind === "cull") {
        const bounceHits = yunliActor.slot.eidolon >= 1 ? 9 : 6;
        executeSkill(
          yunliActor,
          {
            label: `看破・滅(バウンス${bounceHits}回)`,
            category: "ultimate",
            scaleStat: "atk",
            multiplier: 0.72 * bounceHits,
            toughness: 10,
            epGain: 0,
            spDelta: 0,
            extraCd: cdBonus,
            extraDmgPct: extraDmgPct + e1Dmg,
            extraDefIgnore: e2Def,
            extraCr: e6Cr,
            extraResPen: e6Res,
          },
          true,
        );
      }
    }
  };

  // === #46 三月なのか・巡狩 動的状態（A2開幕25%前進・秘技開幕チャージ+3＆EP+30・スキル師匠速度+10%＆運命分岐・チャージ7即行動強化通常・A6師匠CD+60%/BE+36% 2T・E1/E2/E4/E6） ===
  const m7HuntActor = actors.find((a) => a.char.id === "march7th_hunt");
  let m7HuntMasterSlot = -1;
  let m7HuntCharge = m7HuntActor ? Math.min(3, Math.max(0, actors.length - 1)) : 0;
  let m7HuntUltBuffNext = false;
  let m7HuntE2UsedThisTurn = false;
  let m7HuntInEnhBasic = false;
  const M7_DMG_PATHS = new Set(["erudition", "destruction", "hunt", "remembrance", "elation"]);
  const isM7MasterDmgPath = () =>
    m7HuntMasterSlot >= 0 && M7_DMG_PATHS.has(actors[m7HuntMasterSlot]?.char.path);

  const applyM7MasterPathAdditional = (hits: number) => {
    if (!m7HuntActor || !isM7MasterDmgPath() || hits <= 0) return;
    const addSpec: CharacterSkillSpec = {
      label: "師匠運命付加ダメ",
      category: "additional",
      scaleStat: "atk",
      multiplier: 0.2 * hits,
      toughness: 0,
      epGain: 0,
      spDelta: 0,
    };
    const { mainDmg, trueDmg } = calcSkillDamage({
      actor: m7HuntActor,
      spec: addSpec,
      settings,
      enemyBroken,
      activeBuffs,
    });
    addDamage(m7HuntActor, "additional", mainDmg, "師匠運命付加ダメ", false);
    if (trueDmg > 0) addDamage(m7HuntActor, "trueDmg", trueDmg, "師匠付加(確定)", false);
  };

  const triggerM7EnhancedBasic = () => {
    if (!m7HuntActor || m7HuntInEnhBasic) return;
    m7HuntInEnhBasic = true;
    m7HuntCharge = Math.max(0, m7HuntCharge - 7);
    const ultBoost = m7HuntUltBuffNext;
    m7HuntUltBuffNext = false;
    const expectedHits = ultBoost ? 6.952 : 4.176;
    const breakMult = m7HuntMasterSlot >= 0 && !isM7MasterDmgPath() ? 2 : 1;
    executeSkill(
      m7HuntActor,
      {
        label: ultBoost ? "一に眉間、二に心臓(必殺強化)" : "一に眉間、二に心臓",
        category: "enhancedBasic",
        scaleStat: "atk",
        multiplier: 0.8 * expectedHits,
        toughness: Math.round(5 * expectedHits * breakMult),
        epGain: 30,
        spDelta: 0,
        extraDmgPct: 80,
        extraCd: ultBoost && m7HuntActor.slot.eidolon >= 6 ? 50 : 0,
      },
      true,
    );
    applyM7MasterPathAdditional(expectedHits);
    if (m7HuntMasterSlot >= 0) {
      applyDynamicBuffs(m7HuntMasterSlot, [
        {
          id: "m7hunt_a6_master",
          label: "破浪(師匠CD+60%/BE+36%)",
          target: "self",
          durationTurns: 2,
          mods: { cd: 60, be: 36 },
        },
      ]);
    }
    m7HuntInEnhBasic = false;
  };

  const addM7HuntCharge = (n: number) => {
    if (!m7HuntActor || n <= 0) return;
    m7HuntCharge = Math.min(10, m7HuntCharge + n);
    if (m7HuntCharge >= 7) {
      triggerM7EnhancedBasic();
    }
  };

  if (m7HuntActor) {
    // A2「驚鴻」：開幕行動順+25%
    m7HuntActor.nextAv = Math.max(0, m7HuntActor.nextAv * 0.75);
    // 秘技「一気に三食」：開幕EP+30
    m7HuntActor.ep = Math.min(m7HuntActor.maxEp, m7HuntActor.ep + 30);
  }

  // === #47 ジェイド 動的状態（スキル3T債権回収者速度+30＆付加25%/HP2%消費・天賦チャージ8全体追撃120%/必殺強化200%×2・質草最大50層CD2.4%+ATK0.5%/層・A2/A4/A6・E1/E2/E4/E6・されど希望の銘は無価） ===
  const jadeActor = actors.find((a) => a.char.id === "jade");
  let jadeCollectorSlot = -1;
  let jadeCollectorTurns = 0;
  let jadeCharge = 0;
  let jadePawned = 0;
  let jadeEnhancedFuaCharges = 0;

  const syncJadeBuffs = () => {
    if (!jadeActor) return;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id === "_jade_pawned_self" || activeBuffs[i].id === "_jade_e6_res") {
        activeBuffs.splice(i, 1);
      }
    }
    if (jadePawned > 0) {
      const cd = jadePawned * 2.4;
      const atkPct = jadePawned * 0.5;
      const e2Cr = jadeActor.slot.eidolon >= 2 && jadePawned >= 15 ? 18 : 0;
      activeBuffs.push({
        id: "_jade_pawned_self",
        label: `質草${jadePawned}層(CD+${cd.toFixed(1)}%/ATK+${atkPct.toFixed(1)}%${e2Cr > 0 ? "/CR+18%" : ""})`,
        sourceSlot: jadeActor.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { cd, atkPct, ...(e2Cr > 0 ? { cr: e2Cr } : {}) },
      });
    }
    if (jadeActor.slot.eidolon >= 6 && jadeCollectorTurns > 0) {
      activeBuffs.push({
        id: "_jade_e6_res",
        label: "E6(量子耐性貫通+20%)",
        sourceSlot: jadeActor.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { resPen: 20 },
      });
    }
  };

  const addJadePawned = (n: number) => {
    if (!jadeActor || n <= 0) return;
    jadePawned = Math.min(50, jadePawned + n);
    syncJadeBuffs();
  };

  const addJadeCharge = (n: number) => {
    if (!jadeActor || n <= 0) return;
    jadeCharge += n;
    while (jadeCharge >= 8) {
      jadeCharge -= 8;
      const isEnh = jadeEnhancedFuaCharges > 0;
      if (isEnh) jadeEnhancedFuaCharges -= 1;
      addJadePawned(5);
      executeSkill(
        jadeActor,
        {
          label: isEnh ? "富を削ぐ毒牙(必殺強化追撃)" : "富を削ぐ毒牙(追撃)",
          category: "fua",
          scaleStat: "atk",
          multiplier: isEnh ? 2.0 : 1.2,
          aoe: true,
          toughness: 10,
          epGain: 10,
          spDelta: 0,
          extraDmgPct: jadeActor.slot.eidolon >= 1 ? 32 : 0,
        },
        true,
      );
    }
  };

  if (jadeActor) {
    // A4「質札」：開幕行動順+50%
    jadeActor.nextAv = Math.max(0, jadeActor.nextAv * 0.5);
    // 秘技「ハンターの視界」質草+15層 ＋ A2「リバースレポ」敵登場1層×敵数
    addJadePawned(15 + Math.max(1, settings.enemyCount));
  }
  // されど希望の銘は無価 (lc_23028)：開幕2T 追撃・必殺防御無視バフ
  for (const a of actors) {
    if (a.lc.id === "lc_23028") {
      applyDynamicBuffs(a.slotIndex, [
        { id: "lc_23028_def", label: "希望の銘(追撃/必殺防御無視)", target: "self", durationTurns: 2, mods: {} },
      ]);
    }
  }

  // === #48 ホタル 動的状態（完全燃焼中速度+60/撃破効率+50%/ホタル限定被撃破+20%・A4 BE200/360%超撃破35/50%・A6 ATK→BE変換・通常スキルHP40%消費＆EP144固定・E1 SP0/防御無視15%・E2撃破追加ターン・E4/E6・夢が帰り着く場所） ===
  const fireflyActor = actors.find((a) => a.char.id === "firefly");
  let fireflyE2Cooldown = false;
  let fireflyE2JustTriggered = false;
  let fireflyA2DelayCount = 0; // 強化版A2「αモジュール-アンチラグバースト」：1回の完全燃焼につき最大3回までカウントダウン10%遅延
  let fireflyLcRoutTurns = 0;
  let fireflyLcRoutOwnerSlot = -1;
  let fireflyLcRoutVuln = 0;

  const syncFireflyA6Be = () => {
    if (!fireflyActor) return;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id === "_firefly_a6_be") activeBuffs.splice(i, 1);
    }
    const curAtk = getEffectiveModsAndStats(fireflyActor, activeBuffs).atk;
    const bonusBe = Math.floor(Math.max(0, curAtk - 1800) / 10) * 0.8;
    if (bonusBe > 0) {
      activeBuffs.push({
        id: "_firefly_a6_be",
        label: `過負荷コア(BE+${bonusBe.toFixed(1)}%)`,
        sourceSlot: fireflyActor.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { be: bonusBe },
      });
    }
  };

  const syncFireflyCombustionBuff = (active: boolean) => {
    if (!fireflyActor) return;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id === "_firefly_combustion_self") activeBuffs.splice(i, 1);
    }
    if (active) {
      activeBuffs.push({
        id: "_firefly_combustion_self",
        label: "完全燃焼(速度+60/BE+25%/抵抗+30%)",
        sourceSlot: fireflyActor.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: {
          spdFlat: 60,
          be: 25,
          effRes: 30 + (fireflyActor.slot.eidolon >= 4 ? 50 : 0),
          ...(fireflyActor.slot.eidolon >= 6 ? { resPen: 20 } : {}),
        },
      });
    }
  };

  if (fireflyActor) {
    syncFireflyA6Be();
  }

  // === #49 ブートヒル(Enhanced V1) 動的状態（黄昏の狩場2T撃破ダメ+20%・ポケット最大3層+超過トリックショット確定[速度+15/層・倍率+20%/層]・天賦180%+20%/層・終焉逆撃破対応） ===
  const boothillActor = actors.find((a) => a.char.id === "boothill");
  let boothillPocket = boothillActor && boothillActor.slot.eidolon >= 1 ? 3 : 0; // Enhanced V1 E1: 開幕3層
  let boothillOverflowStacks = 0; // ポケット超過「トリックショット確定」(速度+15/層、強化通常発動後消費)
  let boothillDuelTurns = 0;
  let boothillE2UsedThisTurn = false;

  const syncBoothillOverflowBuff = () => {
    if (!boothillActor) return;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id === "_boothill_overflow_spd") activeBuffs.splice(i, 1);
    }
    if (boothillOverflowStacks > 0) {
      activeBuffs.push({
        id: "_boothill_overflow_spd",
        label: `トリックショット確定(速度+${boothillOverflowStacks * 15})`,
        sourceSlot: boothillActor.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: boothillOverflowStacks,
        maxStacks: 10,
        mods: { spdFlat: 15 },
      });
    }
  };

  const syncBoothillA2 = () => {
    if (!boothillActor) return;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id === "_boothill_a2") activeBuffs.splice(i, 1);
    }
    const curBe = getEffectiveModsAndStats(boothillActor, activeBuffs).be;
    const cr = Math.min(30, curBe * 0.1);
    const cd = Math.min(150, curBe * 0.5);
    if (cr > 0 || cd > 0) {
      activeBuffs.push({
        id: "_boothill_a2",
        label: `ゴーストロード(CR+${cr.toFixed(1)}%/CD+${cd.toFixed(1)}%)`,
        sourceSlot: boothillActor.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { cr, cd },
      });
    }
  };

  const grantBoothillPocket = () => {
    if (!boothillActor) return;
    if (boothillPocket >= 3) {
      boothillOverflowStacks += 1;
      syncBoothillOverflowBuff();
    } else {
      boothillPocket += 1;
    }
    boothillDuelTurns = 0;
    // A6「ポイントブランク」：決闘中にポケット獲得時EP+10（上限超過時も発動）
    gainEp(boothillActor, 10, false);
    if (boothillActor.slot.eidolon >= 2 && !boothillE2UsedThisTurn) {
      boothillE2UsedThisTurn = true;
      sp = Math.min(maxSp, sp + 1);
      spGenerated += 1;
      boothillActor.spGenCount += 1;
      checkArcherA6SpGain();
      applyDynamicBuffs(boothillActor.slotIndex, [
        { id: "boothill_e2_be", label: "E2(BE+50%)", target: "self", durationTurns: 2, mods: { be: 50 } },
      ]);
    }
  };

  const syncSecondLifeLcSpd = () => {
    for (const a of actors) {
      if (a.lc.id !== "lc_23027") continue;
      const id = `_lc_23027_spd_${a.slotIndex}`;
      for (let i = activeBuffs.length - 1; i >= 0; i--) {
        if (activeBuffs[i].id === id) activeBuffs.splice(i, 1);
      }
      const curBe = getEffectiveModsAndStats(a, activeBuffs).be;
      if (curBe >= 150) {
        const s = Math.max(1, Math.min(5, a.slot.superimpose));
        const spdPct = 12 + ((20 - 12) * (s - 1)) / 4;
        activeBuffs.push({
          id,
          label: `二度目の生(速度+${spdPct}%)`,
          sourceSlot: a.slotIndex,
          target: "self",
          remainingTurns: 99,
          stacks: 1,
          maxStacks: 1,
          mods: { spdPct },
        });
      }
    }
  };

  if (boothillActor) {
    // Enhanced V1 秘技：開幕2T「黄昏の狩場」(撃破ダメ+20%・敵全体物理弱点)
    applyDynamicBuffs(boothillActor.slotIndex, [
      { id: "boothill_twilight", label: "黄昏の狩場(撃破ダメ+20%)", target: "self", durationTurns: 2, mods: { breakDmgBonus: 20 } },
    ]);
    syncBoothillA2();
  }
  syncSecondLifeLcSpd();

  // === #50 ロビン 動的状態（A2開幕25%前進・秘技開幕EP+5・スキル3T味方与ダメ+50%・協奏中ATK22.8%+200＆A4追撃CD+25%＆固定CR100/CD150付加ダメ・天賦EP+2/E2:+3・E1/E2/E4/E6・光あふれる夜） ===
  const robinActor = actors.find((a) => a.char.id === "robin");
  let robinSkillTurns = 0;
  let robinE6HitsLeft = 0;
  const nightglowCantillation: number[] = actors.map(() => 0);

  const syncNightglowCantillation = (slotIndex: number) => {
    const a = actors[slotIndex];
    if (!a || a.lc.id !== "lc_23026") return;
    const id = `_lc_23026_cant_${slotIndex}`;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id === id) activeBuffs.splice(i, 1);
    }
    const stacks = nightglowCantillation[slotIndex];
    if (stacks > 0) {
      const s = Math.max(1, Math.min(5, a.slot.superimpose));
      const perStack = 3 + ((5 - 3) * (s - 1)) / 4;
      activeBuffs.push({
        id,
        label: `朗唱${stacks}層(ERR+${(stacks * perStack).toFixed(1)}%)`,
        sourceSlot: slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { err: stacks * perStack },
      });
    }
  };

  const applyNightglowCadenza = (a: ActorRuntime) => {
    if (a.lc.id !== "lc_23026") return;
    nightglowCantillation[a.slotIndex] = 0;
    syncNightglowCantillation(a.slotIndex);
    const s = Math.max(1, Math.min(5, a.slot.superimpose));
    const atkPct = 48 + ((96 - 48) * (s - 1)) / 4;
    const teamDmg = 24 + ((40 - 24) * (s - 1)) / 4;
    applyDynamicBuffs(a.slotIndex, [
      { id: "lc_23026_cadenza_self", label: `華彩(ATK+${atkPct}%)`, target: "self", durationTurns: 1, mods: { atkPct } },
      { id: "lc_23026_cadenza_team", label: `華彩(味方与ダメ+${teamDmg}%)`, target: "team", durationTurns: 1, mods: { dmgBonus: teamDmg } },
    ]);
  };

  const syncRobinConcertoBuffs = (active: boolean) => {
    if (!robinActor) return;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id === "_robin_concerto_team") activeBuffs.splice(i, 1);
    }
    if (active) {
      const rEff = getEffectiveModsAndStats(robinActor, activeBuffs);
      const atkFlat = rEff.atk * 0.228 + 200;
      activeBuffs.push({
        id: "_robin_concerto_team",
        label: `協奏(味方ATK+${Math.round(atkFlat)})`,
        sourceSlot: robinActor.slotIndex,
        target: "team",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: {
          atkFlat,
          ...(robinActor.slot.eidolon >= 1 ? { resPen: 24 } : {}),
          ...(robinActor.slot.eidolon >= 2 ? { spdPct: 16 } : {}),
          ...(robinActor.slot.eidolon >= 4 ? { effRes: 50 } : {}),
        },
      });
    }
  };

  if (robinActor) {
    // A2「華彩のコロラトゥーラ」：開幕行動順+25%
    robinActor.nextAv = Math.max(0, robinActor.nextAv * 0.75);
    // 秘技「酩酊のオーバーチュア」：開幕EP+5
    robinActor.ep = Math.min(robinActor.maxEp, robinActor.ep + 5);
  }

  // === #51 開拓者・調和 動的状態（秘技2T BE+30%・必殺3TバックダンスBE+30%＆敵数別超撃破120〜160%・天賦撃破EP+10・A6撃破遅延30%・E1初回SP+1・E2 3T ERR+25%・E4他味方BE15%配布・E6スキル7ヒット） ===
  const tbhActor = actors.find((a) => a.char.id === "trailblazer_harmony");
  let tbhBackupTurns = 0;
  let tbhE1Used = false;

  const syncTbhBackupBuffs = () => {
    if (!tbhActor) return;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id === "_tbh_backup_team") activeBuffs.splice(i, 1);
    }
    if (tbhBackupTurns > 0) {
      const ec = Math.max(1, settings.enemyCount);
      const a2Bonus = ec >= 5 ? 20 : ec === 4 ? 30 : ec === 3 ? 40 : ec === 2 ? 50 : 60;
      const sbMult = 100 + a2Bonus;
      activeBuffs.push({
        id: "_tbh_backup_team",
        label: `バックダンス(BE+30%/超撃破${sbMult}%)`,
        sourceSlot: tbhActor.slotIndex,
        target: "team",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { be: 30, superBreakMult: sbMult },
      });
    }
  };

  const syncTbhE4Buff = () => {
    if (!tbhActor || tbhActor.slot.eidolon < 4) return;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id.startsWith("_tbh_e4_ally_")) activeBuffs.splice(i, 1);
    }
    const shareBe = getEffectiveModsAndStats(tbhActor, activeBuffs).be * 0.15;
    if (shareBe > 0) {
      for (const other of actors) {
        if (other.slotIndex === tbhActor.slotIndex) continue;
        activeBuffs.push({
          id: `_tbh_e4_ally_${other.slotIndex}`,
          label: `E4ハトを隠す冠(BE+${shareBe.toFixed(1)}%)`,
          sourceSlot: other.slotIndex,
          target: "self",
          remainingTurns: 99,
          stacks: 1,
          maxStacks: 1,
          mods: { be: shareBe },
        });
      }
    }
  };

  if (tbhActor) {
    // 秘技「即興！独奏団」：開幕2T 味方全体BE+30%
    applyDynamicBuffs(tbhActor.slotIndex, [
      { id: "tbh_tech_be", label: "即興！独奏団(味方BE+30%)", target: "team", durationTurns: 2, mods: { be: 30 } },
    ]);
    // E2「牢を打ち破る虹」：開幕3T ERR+25%
    if (tbhActor.slot.eidolon >= 2) {
      applyDynamicBuffs(tbhActor.slotIndex, [
        { id: "tbh_e2_err", label: "E2(ERR+25%)", target: "self", durationTurns: 3, mods: { err: 25 } },
      ]);
    }
    syncTbhE4Buff();
  }

  // === #52 アベンチュリン 動的状態（A2 DEF>1600→CR最大48%・A4開幕3Tバリア・秘技3T DEF+60%・天賦ブラインドベット7消費7段/E4:10段追撃＆A6味方追撃1T3回・必殺3T動揺CD+15%＆ベット+4・E1/E2/E4/E6・運命は常に不公平） ===
  const aventurineActor = actors.find((a) => a.char.id === "aventurine");
  let aventurineBet = 0;
  let aventurineA6FuaCount = 0;
  let aventurineShieldTurns = aventurineActor ? 3 : 0;

  const syncAventurineBuffs = () => {
    if (!aventurineActor) return;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (
        activeBuffs[i].id === "_aventurine_a2_cr" ||
        activeBuffs[i].id === "_aventurine_shield_team" ||
        activeBuffs[i].id === "_aventurine_e6_dmg"
      ) {
        activeBuffs.splice(i, 1);
      }
    }
    const curDef = getEffectiveModsAndStats(aventurineActor, activeBuffs).def;
    const a2Cr = Math.min(48, Math.floor(Math.max(0, curDef - 1600) / 100) * 2);
    if (a2Cr > 0) {
      activeBuffs.push({
        id: "_aventurine_a2_cr",
        label: `レバレッジ(CR+${a2Cr}%)`,
        sourceSlot: aventurineActor.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { cr: a2Cr },
      });
    }
    if (aventurineShieldTurns > 0) {
      activeBuffs.push({
        id: "_aventurine_shield_team",
        label: aventurineActor.slot.eidolon >= 1 ? "堅固なチップ(抵抗+50%/E1 CD+20%)" : "堅固なチップ(抵抗+50%)",
        sourceSlot: aventurineActor.slotIndex,
        target: "team",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { effRes: 50, ...(aventurineActor.slot.eidolon >= 1 ? { cd: 20 } : {}) },
      });
      if (aventurineActor.slot.eidolon >= 6) {
        const otherCount = Math.min(3, Math.max(0, actors.length - 1));
        if (otherCount > 0) {
          activeBuffs.push({
            id: "_aventurine_e6_dmg",
            label: `E6(与ダメ+${otherCount * 50}%)`,
            sourceSlot: aventurineActor.slotIndex,
            target: "self",
            remainingTurns: 99,
            stacks: 1,
            maxStacks: 1,
            mods: { dmgBonus: otherCount * 50 },
          });
        }
      }
    }
  };

  const triggerUnjustDestinyCd = (a: ActorRuntime) => {
    if (a.lc.id !== "lc_23023") return;
    const s = Math.max(1, Math.min(5, a.slot.superimpose));
    const cd = 40 + ((64 - 40) * (s - 1)) / 4;
    applyDynamicBuffs(a.slotIndex, [
      { id: "lc_23023_cd", label: `オールイン(CD+${cd}%)`, target: "self", durationTurns: 2, mods: { cd } },
    ]);
  };

  const grantAventurineShield = (a: ActorRuntime) => {
    aventurineShieldTurns = 3;
    syncAventurineBuffs();
    triggerUnjustDestinyCd(a);
  };

  const addAventurineBet = (n: number) => {
    if (!aventurineActor || n <= 0) return;
    aventurineBet = Math.min(10, aventurineBet + n);
    while (aventurineBet >= 7) {
      aventurineBet -= 7;
      const isE4 = aventurineActor.slot.eidolon >= 4;
      if (isE4) {
        applyDynamicBuffs(aventurineActor.slotIndex, [
          { id: "aventurine_e4_def", label: "E4(DEF+40%)", target: "self", durationTurns: 2, mods: { defPct: 40 } },
        ]);
        syncAventurineBuffs();
      }
      const hits = isE4 ? 10 : 7;
      executeSkill(
        aventurineActor,
        {
          label: `銃口の右には…(${hits}段追撃)`,
          category: "fua",
          scaleStat: "def",
          multiplier: 0.25 * hits,
          toughness: Math.round(hits * 3.33),
          epGain: hits,
          spDelta: 0,
        },
        true,
      );
      grantAventurineShield(aventurineActor);
    }
  };

  if (aventurineActor) {
    // 秘技「赤と黒の狭間で」：開幕3T 味方全体DEF+60%（厳選前提）
    applyDynamicBuffs(aventurineActor.slotIndex, [
      { id: "aventurine_tech_def", label: "赤と黒の狭間で(味方DEF+60%)", target: "team", durationTurns: 3, mods: { defPct: 60 } },
    ]);
    // A4「ホットハンド」：開幕3Tバリア付与
    grantAventurineShield(aventurineActor);
  }

  // === #53 ギャラガー 動的状態（秘技2T/必殺2T[E4:3T]「酩酊」被弱点撃破ダメ+12%・A2 BE→治癒量最大75%・E1開幕EP+20・E2スキル2T効果抵抗+30%） ===
  const gallagherActor = actors.find((a) => a.char.id === "gallagher");
  if (gallagherActor) {
    if (gallagherActor.slot.eidolon >= 1) {
      gallagherActor.ep = Math.min(gallagherActor.maxEp, gallagherActor.ep + 20);
    }
    const a2Heal = Math.min(75, gallagherActor.stats.be * 0.5);
    if (a2Heal > 0) {
      activeBuffs.push({
        id: "_gallagher_a2",
        label: `新レシピ(治癒+${a2Heal.toFixed(1)}%)`,
        sourceSlot: gallagherActor.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { healBonus: a2Heal },
      });
    }
  }

  // === #54 黄泉 動的状態（A2開幕残夢5＆四相断我最大3・A4虚無人数独立倍率1.15/1.60・A6雷心3T与ダメ+90%＆6hitバウンス・天賦必殺耐性貫通20%・敵デバフ連動残夢+1・E1/E2/E4/E6・流れ逝く岸を歩いて） ===
  const acheronActor = actors.find((a) => a.char.id === "acheron");
  const acheronKienOn = Boolean(acheronActor && acheronActor.slot.kienSeikon !== false);
  let acheronKienUsedThisTurn = false;
  let acheronKienFuaInProgress = false;
  let acheronQuadrivalent = acheronActor ? 1 : 0; // 秘技「四相断我」開幕+1（上限3）

  const addAcheronSlashedDream = (n: number) => {
    if (!acheronActor || n <= 0) return;
    const total = acheronActor.specialStacks + n;
    if (total > 9) {
      acheronQuadrivalent = Math.min(3, acheronQuadrivalent + (total - 9));
      acheronActor.specialStacks = 9;
    } else {
      acheronActor.specialStacks = total;
    }
  };

  const getAcheronAbyssMult = (): number => {
    if (!acheronActor) return 1.0;
    const otherNihility = actors.filter(
      (a) => a.slotIndex !== acheronActor.slotIndex && a.char.path === "nihility",
    ).length;
    // 奇縁星魂ON時は虚無0人でもA4第1段階(1.15倍)が有効（Asagi E0黄泉実測: damage rate 1.15）
    const effCount = otherNihility + (acheronActor.slot.eidolon >= 2 ? 1 : 0) + (acheronKienOn ? 1 : 0);
    return effCount >= 2 ? 1.6 : effCount === 1 ? 1.15 : 1.0;
  };

  if (acheronActor) {
    // A2「赤鬼」：開幕「残夢」5層
    acheronActor.specialStacks = 5;
  }

  // === #55 ミーシャ 動的状態（天賦SP消費ごと段数+1＆EP+2・秘技開幕段数+2＝初期5/上限10・スキル段数+1・必殺凍結＆A6凍結敵CD+30%・E1/E2/E4/E6） ===
  const mishaActor = actors.find((a) => a.char.id === "misha");
  let mishaUltHits = mishaActor ? 5 : 0; // 基礎3 + 秘技2
  let mishaFrozenTurns = 0;
  let mishaE6NextSkillSp = false;

  const onAllySpSpentForMisha = (spent: number) => {
    if (!mishaActor || spent <= 0) return;
    mishaUltHits = Math.min(10, mishaUltHits + spent);
    gainEp(mishaActor, spent * 2, false);
  };

  // === #56 花火（Ver.4.0強化後） 動的状態（秘技開幕SP+3・A6常時味方ATK+45%・スキル2T実効CD×24%[E6:54%]+45%・天賦SP消費3層敵被ダメ+6%[謎中+16%]/層＆E2防御無視8%/層・必殺SP+6＆超過SPストック・人生は遊び） ===
  const sparkleActor = actors.find((a) => a.char.id === "sparkle");
  let sparkleTalentStacks = 0;
  let sparkleTalentTurns = 0;
  let sparkleCipherTurns = 0;
  let sparkleLastSkillCd = 0;
  let sparkleOverflowSp = 0; // Ver.4.0強化版：必殺の超過SPストック
  let sparkleFreeSkill = false; // Ver.4.0強化版：味方が1ターンに3SP消費で次回スキルSP消費なし
  let sparkleTurnSpSpent = 0;
  const escapadeMaskTurns: number[] = actors.map((a) => (a.lc.id === "earthly_escapade" ? 3 : 0));
  const escapadeFlameStacks: number[] = actors.map(() => 0);

  const syncEscapadeMask = (slotIndex: number) => {
    const owner = actors[slotIndex];
    if (!owner || owner.lc.id !== "earthly_escapade") return;
    const prefix = `_lc_escapade_${slotIndex}_`;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id.startsWith(prefix)) activeBuffs.splice(i, 1);
    }
    if (escapadeMaskTurns[slotIndex] > 0) {
      const s = Math.max(1, Math.min(5, owner.slot.superimpose));
      const cr = 10 + ((14 - 10) * (s - 1)) / 4;
      const cd = 28 + ((56 - 28) * (s - 1)) / 4;
      for (const other of actors) {
        if (other.slotIndex === slotIndex) continue;
        activeBuffs.push({
          id: `${prefix}${other.slotIndex}`,
          label: `仮面(CR+${cr}%/CD+${cd}%)`,
          sourceSlot: other.slotIndex,
          target: "self",
          remainingTurns: 99,
          stacks: 1,
          maxStacks: 1,
          mods: { cr, cd },
        });
      }
    }
  };

  const onSpRecoveredByActor = (a: ActorRuntime, amount: number) => {
    if (a.lc.id !== "earthly_escapade" || amount <= 0) return;
    escapadeFlameStacks[a.slotIndex] += amount;
    if (escapadeFlameStacks[a.slotIndex] >= 4) {
      escapadeFlameStacks[a.slotIndex] %= 4;
      escapadeMaskTurns[a.slotIndex] = 4;
      syncEscapadeMask(a.slotIndex);
    }
  };

  const syncSparkleBuffs = () => {
    if (!sparkleActor) return;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (
        activeBuffs[i].id === "_sparkle_talent_team" ||
        activeBuffs[i].id === "_sparkle_talent_vuln" ||
        activeBuffs[i].id === "_sparkle_e1_atk"
      ) {
        activeBuffs.splice(i, 1);
      }
    }
    if (sparkleTalentStacks > 0) {
      // Ver.4.0強化版：天賦が与ダメバフ→敵全体被ダメージアップ（vuln）に変更
      const perStackVuln = 6 + (sparkleCipherTurns > 0 ? 10 : 0);
      const totalVuln = sparkleTalentStacks * perStackVuln;
      activeBuffs.push({
        id: "_sparkle_talent_vuln",
        label: `叙述トリック${sparkleTalentStacks}層(敵被ダメ+${totalVuln}%)`,
        sourceSlot: sparkleActor.slotIndex,
        target: "enemy",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { vuln: totalVuln },
      });
      const defIg = sparkleActor.slot.eidolon >= 2 ? sparkleTalentStacks * 8 : 0;
      if (defIg > 0) {
        activeBuffs.push({
          id: "_sparkle_talent_team",
          label: `E2叙述トリック(防御無視${defIg}%)`,
          sourceSlot: sparkleActor.slotIndex,
          target: "team",
          remainingTurns: 99,
          stacks: 1,
          maxStacks: 1,
          mods: { defIgnore: defIg },
        });
      }
    }
    if (sparkleCipherTurns > 0 && sparkleActor.slot.eidolon >= 1) {
      activeBuffs.push({
        id: "_sparkle_e1_atk",
        label: "E1奇怪な謎(味方ATK+40%)",
        sourceSlot: sparkleActor.slotIndex,
        target: "team",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { atkPct: 40 },
      });
    }
  };

  const onAllySpSpentForSparkle = (spent: number) => {
    if (!sparkleActor || spent <= 0) return;
    sparkleTalentStacks = Math.min(3, sparkleTalentStacks + spent);
    sparkleTalentTurns = 2;
    // Ver.4.0強化版：スキルバフ保有味方がSP消費時、花火EP+1（ERR適用）
    if (activeBuffs.some((b) => b.id === "sparkle_skill_cd")) {
      gainEp(sparkleActor, spent, false);
    }
    // Ver.4.0強化版：味方が1ターンに3SP以上消費で次回花火スキルSP消費なし
    sparkleTurnSpSpent += spent;
    if (sparkleTurnSpSpent >= 3) {
      sparkleFreeSkill = true;
    }
    // Ver.4.0強化版：超過SPストックがあれば自動補充
    if (sparkleOverflowSp > 0 && sp < maxSp) {
      const refill = Math.min(sparkleOverflowSp, maxSp - sp);
      sp += refill;
      sparkleOverflowSp -= refill;
    }
    syncSparkleBuffs();
  };

  if (sparkleActor) {
    // 秘技「信用できない語り手」：開幕SP+3（Ver.4.0強化版A6は常時全体ATK+45%としてrosterBに統合済み）
    sp = Math.min(maxSp, sp + 3);
  }
  for (const a of actors) {
    if (a.lc.id === "earthly_escapade") {
      syncEscapadeMask(a.slotIndex);
    }
  }

  // === #57 ブラックスワン 動的状態（アルカナ実層数最大50・3層隣接180%/7層防御無視20%・スキル3T防御-20.8%・必殺2T開示[敵ターン被ダメ+25%/リセット1回無効]・A6 EHR×60%与ダメ最大72%・E1/E4/E6・時間の記憶を再構築して） ===
  const bsActor = actors.find((a) => a.char.id === "black_swan");
  let bsArcanaStacks = bsActor ? 3 : 0; // 秘技期待値2 + A4開幕1
  let bsE6Frac = 0;
  let bsEpiphanyTurns = 0;
  let bsEpiphanyKeepReady = false;
  let bsE4EpReady = false;
  const reforgedProphetStacks: number[] = actors.map(() => 0);

  const getPresentDotTypesCount = (): number => {
    if (bsEpiphanyTurns > 0) return 4; // 開示中は4種すべて付与扱い
    const types = new Set<string>();
    for (const a of actors) {
      if (a.char.id === "hysilens") return 4;
      if (a.char.id === "black_swan" && bsArcanaStacks > 0) types.add("wind");
      else if (a.char.id === "jiaoqiu" && jiaoqiuAshenStacks > 0) types.add("fire");
      else if (a.char.dotSpec) types.add(a.char.element);
    }
    return Math.min(4, types.size);
  };

  const addBsArcana = (n: number) => {
    if (!bsActor || n <= 0) return;
    let totalAdd = n;
    if (bsActor.slot.eidolon >= 6) {
      bsE6Frac += n * 0.5;
      const bonus = Math.floor(bsE6Frac);
      bsE6Frac -= bonus;
      totalAdd += bonus;
    }
    bsArcanaStacks = Math.min(100, bsArcanaStacks + totalAdd);
  };

  const syncReforgedLcAtk = (slotIndex: number) => {
    const a = actors[slotIndex];
    if (!a || a.lc.id !== "reforged_remembrance") return;
    const id = `_lc_reforged_atk_${slotIndex}`;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id === id) activeBuffs.splice(i, 1);
    }
    const st = reforgedProphetStacks[slotIndex];
    if (st > 0) {
      const s = Math.max(1, Math.min(5, a.slot.superimpose));
      const atkPer = 5 + ((9 - 5) * (s - 1)) / 4;
      activeBuffs.push({
        id,
        label: `予見${st}層(ATK+${(st * atkPer).toFixed(1)}%)`,
        sourceSlot: slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { atkPct: st * atkPer },
      });
    }
  };

  const getReforgedLcDotDefIgnore = (a: ActorRuntime): number => {
    if (a.lc.id !== "reforged_remembrance") return 0;
    const st = reforgedProphetStacks[a.slotIndex];
    if (st <= 0) return 0;
    const s = Math.max(1, Math.min(5, a.slot.superimpose));
    const per = 7.2 + ((10 - 7.2) * (s - 1)) / 4;
    return st * per;
  };

  const syncBsDynamicBuffs = () => {
    if (!bsActor) return;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id === "_bs_a6_dmg" || activeBuffs[i].id === "_bs_e1_res") {
        activeBuffs.splice(i, 1);
      }
    }
    const curEhr = bsActor.stats.ehr;
    const a6Dmg = Math.min(72, curEhr * 0.6);
    if (a6Dmg > 0) {
      // Ver.4.0強化版A6「ロウソクの影」：自身の効果命中×60%(最大+72%)を味方全体へ付与
      activeBuffs.push({
        id: "_bs_a6_dmg",
        label: `ロウソクの影(味方与ダメ+${a6Dmg.toFixed(1)}%)`,
        sourceSlot: bsActor.slotIndex,
        target: "team",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { dmgBonus: a6Dmg },
      });
    }
    if (bsActor.slot.eidolon >= 1 && bsArcanaStacks > 0) {
      activeBuffs.push({
        id: "_bs_e1_res",
        label: "E1知恵の七柱(持続敵耐性-25%)",
        sourceSlot: bsActor.slotIndex,
        target: "team",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { resPen: 25 },
      });
    }
  };

  if (bsActor) {
    syncBsDynamicBuffs();
  }

  // === #58 Dr.レイシオ 動的状態（秘技2T敵速度-15%・A4スキル2T効果抵抗-10%・A2帰納累積CR/CD・A6デバフ3+与ダメ最大50%・天賦追撃＆必殺智者の短慮2[E6:3]回・E1/E2/E4/E6・純粋なる思惟の洗礼） ===
  const ratioActor = actors.find((a) => a.char.id === "dr_ratio");
  let ratioSummationStacks = ratioActor && ratioActor.slot.eidolon >= 1 ? 4 : 0;
  let ratioWisemanCharges = 0;
  let ratioTechSlowTurns = ratioActor ? 2 : 0;

  const getEnemyDebuffCount = (): number => {
    let cnt = activeBuffs.filter((b) => b.target === "enemy").length;
    if (bsArcanaStacks > 0) cnt += 1;
    if (mishaFrozenTurns > 0) cnt += 1;
    if (mozePreyCharge > 0) cnt += 1;
    if (fireflyLcRoutTurns > 0) cnt += 1;
    return cnt;
  };

  const syncRatioSummationBuff = () => {
    if (!ratioActor) return;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id === "_ratio_a2_sum") activeBuffs.splice(i, 1);
    }
    if (ratioSummationStacks > 0) {
      activeBuffs.push({
        id: "_ratio_a2_sum",
        label: `帰納${ratioSummationStacks}層(CR+${(ratioSummationStacks * 2.5).toFixed(1)}%/CD+${ratioSummationStacks * 5}%)`,
        sourceSlot: ratioActor.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { cr: ratioSummationStacks * 2.5, cd: ratioSummationStacks * 5 },
      });
    }
  };

  const triggerRatioTalentFua = (label: string, probScale = 1.0) => {
    if (!ratioActor || probScale <= 0) return;
    const epGain = (5 + (ratioActor.slot.eidolon >= 4 ? 15 : 0)) * probScale;
    executeSkill(
      ratioActor,
      {
        label,
        category: "fua",
        scaleStat: "atk",
        multiplier: 2.7 * probScale,
        toughness: 10 * probScale,
        epGain,
        spDelta: 0,
        extraDmgPct: ratioActor.slot.eidolon >= 6 ? 50 : 0,
      },
      true,
    );
    if (ratioActor.slot.eidolon >= 2) {
      const dbHits = Math.min(4, getEnemyDebuffCount());
      if (dbHits > 0) {
        const e2Res = calcSkillDamage({
          actor: ratioActor,
          spec: {
            label: "E2微を顕にして(付加)",
            category: "additional",
            scaleStat: "atk",
            multiplier: 0.2 * dbHits * probScale,
            toughness: 0,
            epGain: 0,
            spDelta: 0,
          },
          settings,
          enemyBroken,
          activeBuffs,
        });
        addDamage(ratioActor, "additional", e2Res.mainDmg, `E2付加(${dbHits}デバフ)`, false, e2Res.buffCount);
        if (e2Res.trueDmg > 0) addDamage(ratioActor, "trueDmg", e2Res.trueDmg, "E2付加(確定)", false, e2Res.buffCount);
      }
    }
  };

  if (ratioActor) {
    // 秘技「偶像の誕生」：開幕2T敵速度-15%デバフ
    applyDynamicBuffs(ratioActor.slotIndex, [
      { id: "ratio_tech_slow", label: "偶像の誕生(敵速度-15%)", target: "enemy", durationTurns: 2, mods: {} },
    ]);
    syncRatioSummationBuff();
  }

  // === #59 雪衣 動的状態（A2 BE100%与ダメ最大240%・A4残り靭性50%以上必殺+10%・必殺削靭与ダメ最大+60%・天賦悪業8[E6:6]層＆A6超過6層保持＆3hit追撃270%・E1/E4/E6） ===
  const xueyiActor = actors.find((a) => a.char.id === "xueyi");
  let xueyiKarma = 0;
  let xueyiKarmaOverflow = 0;

  const syncXueyiA2Dmg = () => {
    if (!xueyiActor) return;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id === "_xueyi_a2_dmg") activeBuffs.splice(i, 1);
    }
    const curBe = getEffectiveModsAndStats(xueyiActor, activeBuffs).be;
    const dmg = Math.min(240, curBe);
    if (dmg > 0) {
      activeBuffs.push({
        id: "_xueyi_a2_dmg",
        label: `予兆の絡繰り(与ダメ+${dmg.toFixed(1)}%)`,
        sourceSlot: xueyiActor.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { dmgBonus: dmg },
      });
    }
  };

  const addXueyiKarma = (n: number) => {
    if (!xueyiActor || n <= 0) return;
    const cap = xueyiActor.slot.eidolon >= 6 ? 6 : 8;
    const total = xueyiKarma + n;
    if (total >= cap) {
      xueyiKarmaOverflow = Math.min(6, xueyiKarmaOverflow + (total - cap));
      xueyiKarma = 0;
      executeSkill(
        xueyiActor,
        {
          label: "十王の聖裁(3hit追撃)",
          category: "fua",
          scaleStat: "atk",
          multiplier: 2.7,
          toughness: 15,
          epGain: 6,
          spDelta: 0,
          extraDmgPct: xueyiActor.slot.eidolon >= 1 ? 40 : 0,
        },
        true,
      );
      if (xueyiKarmaOverflow > 0) {
        const restore = xueyiKarmaOverflow;
        xueyiKarmaOverflow = 0;
        xueyiKarma = Math.min(cap - 1, restore);
      }
    } else {
      xueyiKarma = total;
    }
  };

  if (xueyiActor) {
    syncXueyiA2Dmg();
  }

  // === #60 ルアン・メェイ 動的状態（天賦他味方速度+10%＆撃破氷ダメ120%[E6:320%]・秘技開幕SP0自動スキル・スキル3T弦外の音[撃破効率+50%/与ダメ32%+A6最大36%]・必殺2T[E6:3T]結界[貫通25%/E1防御無視20%]・A4ターン開始EP+5・E2撃破中ATK+40%・鏡の中の私） ===
  const ruanMeiActor = actors.find((a) => a.char.id === "ruan_mei");
  let rmSkillTurns = 0;
  let rmZoneTurns = 0;
  let rmThanatoplumApplied = false;

  const syncRuanMeiBuffs = () => {
    if (!ruanMeiActor) return;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id === "_rm_skill_team" || activeBuffs[i].id === "_rm_zone_team") {
        activeBuffs.splice(i, 1);
      }
    }
    if (rmSkillTurns > 0) {
      const curBe = getEffectiveModsAndStats(ruanMeiActor, activeBuffs).be;
      const a6Dmg = Math.min(36, Math.floor(Math.max(0, curBe - 120) / 10) * 6);
      const totalDmg = 32 + a6Dmg;
      activeBuffs.push({
        id: "_rm_skill_team",
        label: `弦外の音(味方与ダメ+${totalDmg}%/撃破効率+50%)`,
        sourceSlot: ruanMeiActor.slotIndex,
        target: "team",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { dmgBonus: totalDmg, breakEff: 50 },
      });
    }
    if (rmZoneTurns > 0) {
      const e1Def = ruanMeiActor.slot.eidolon >= 1 ? 20 : 0;
      activeBuffs.push({
        id: "_rm_zone_team",
        label: `結界(貫通+25%${e1Def > 0 ? "/E1防御無視20%" : ""})`,
        sourceSlot: ruanMeiActor.slotIndex,
        target: "team",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { resPen: 25, ...(e1Def > 0 ? { defIgnore: e1Def } : {}) },
      });
    }
  };

  const syncRuanMeiE2Broken = () => {
    if (!ruanMeiActor || ruanMeiActor.slot.eidolon < 2) return;
    const idx = activeBuffs.findIndex((b) => b.id === "_rm_e2_atk");
    if (enemyBroken && idx < 0) {
      activeBuffs.push({
        id: "_rm_e2_atk",
        label: "E2(撃破敵へ味方ATK+40%)",
        sourceSlot: ruanMeiActor.slotIndex,
        target: "team",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { atkPct: 40 },
      });
    } else if (!enemyBroken && idx >= 0) {
      activeBuffs.splice(idx, 1);
    }
  };

  if (ruanMeiActor) {
    // 天賦：自身以外の味方全体速度+10%
    for (const other of actors) {
      if (other.slotIndex === ruanMeiActor.slotIndex) continue;
      activeBuffs.push({
        id: `_rm_talent_spd_${other.slotIndex}`,
        label: "フラクタルの螺旋(速度+10%)",
        sourceSlot: other.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { spdPct: 10 },
      });
    }
    // 秘技「琴拭い、霓裳撫でる」：開幕SP0で戦闘スキル自動発動（3T弦外の音＋EP+30）
    rmSkillTurns = 3;
    ruanMeiActor.ep = Math.min(
      ruanMeiActor.maxEp,
      ruanMeiActor.ep + 30 * (1 + ruanMeiActor.stats.err / 100),
    );
    syncRuanMeiBuffs();
  }
  // 鏡の中の私 (lc_23019)：開幕味方全体EP+10(S5:20)、重複不可のため最高重畳1つを適用
  const pastSelfHolders = actors.filter((a) => a.lc.id === "lc_23019");
  if (pastSelfHolders.length > 0) {
    const maxS = Math.max(...pastSelfHolders.map((a) => Math.max(1, Math.min(5, a.slot.superimpose))));
    const startEp = 10 + ((20 - 10) * (maxS - 1)) / 4;
    for (const a of actors) {
      a.ep = Math.min(a.maxEp, a.ep + startEp * (1 + a.stats.err / 100));
    }
  }

  // === #61 寒鴉 動的状態（秘技開幕＆スキル「承負」2攻撃毎SP+1×2回・天賦2T与ダメ+30%[E6:40%]・A2 ATK+10% 1T・A6 EP+2・必殺2T[E4:3T]速度20%&ATK+60%・E2 1T速度+20%） ===
  const hanyaActor = actors.find((a) => a.char.id === "hanya");
  let hanyaBurdenActive = Boolean(hanyaActor);
  let hanyaBurdenHits = 0;
  let hanyaBurdenSpLeft = hanyaActor ? 2 : 0;

  // === #62 アルジェンティ 動的状態（天賦命中敵毎EP+3＆栄達最大10[E4:12]層CR2.5%[E1:+CD4%]・A2ターン開始栄達+1・A4開幕敵数×EP2・秘技EP+15・A6後半与ダメ+15%・必殺280%全体+6hitバウンス570%・E2/E6・その一刻、目に焼き付けて） ===
  const argentiActor = actors.find((a) => a.char.id === "argenti");
  let argentiApotheosis = argentiActor && argentiActor.slot.eidolon >= 4 ? 2 : 0;

  const syncArgentiApotheosis = () => {
    if (!argentiActor) return;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id === "_argenti_apoth") activeBuffs.splice(i, 1);
    }
    if (argentiApotheosis > 0) {
      const cr = argentiApotheosis * 2.5;
      const cd = argentiActor.slot.eidolon >= 1 ? argentiApotheosis * 4 : 0;
      activeBuffs.push({
        id: "_argenti_apoth",
        label: `栄達${argentiApotheosis}層(CR+${cr.toFixed(1)}%${cd > 0 ? `/E1 CD+${cd}%` : ""})`,
        sourceSlot: argentiActor.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { cr, ...(cd > 0 ? { cd } : {}) },
      });
    }
  };

  const addArgentiApotheosis = (n: number) => {
    if (!argentiActor || n <= 0) return;
    const cap = argentiActor.slot.eidolon >= 4 ? 12 : 10;
    argentiApotheosis = Math.min(cap, argentiApotheosis + n);
    syncArgentiApotheosis();
  };

  if (argentiActor) {
    const startEp = 15 + 2 * Math.max(1, settings.enemyCount);
    argentiActor.ep = Math.min(
      argentiActor.maxEp,
      argentiActor.ep + startEp * (1 + argentiActor.stats.err / 100),
    );
    syncArgentiApotheosis();
  }

  // === #63 フォフォ（Ver.4.2強化後） 動的状態（A2開幕2T厄払い・スキル2T[E1:3T]厄払い・必殺で厄払い+1T延長＆他味方最大EP20%回復＆2T ATK+40%[最大EP160以上は+64%]・E1厄払い中速度+12%・驚魂の夜） ===
  const huohuoActor = actors.find((a) => a.char.id === "huohuo");
  let huohuoSacrificedTurns = huohuoActor ? 2 : 0;

  const syncHuohuoE1Spd = () => {
    if (!huohuoActor || huohuoActor.slot.eidolon < 1) return;
    const idx = activeBuffs.findIndex((b) => b.id === "_huohuo_e1_spd");
    if (huohuoSacrificedTurns > 0 && idx < 0) {
      activeBuffs.push({
        id: "_huohuo_e1_spd",
        label: "E1厄払い(味方速度+12%)",
        sourceSlot: huohuoActor.slotIndex,
        target: "team",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { spdPct: 12 },
      });
    } else if (huohuoSacrificedTurns <= 0 && idx >= 0) {
      activeBuffs.splice(idx, 1);
    }
  };

  const triggerNightOfFrightHealStack = (healer: ActorRuntime, targetSlot: number) => {
    if (healer.lc.id !== "night_of_fright") return;
    const s = Math.max(1, Math.min(5, healer.slot.superimpose));
    const atkPer = 2.4 + ((4.0 - 2.4) * (s - 1)) / 4;
    applyDynamicBuffs(targetSlot, [
      {
        id: `lc_nof_atk_${targetSlot}`,
        label: `驚魂の夜(ATK+${atkPer.toFixed(1)}%/層)`,
        target: "self",
        durationTurns: 2,
        maxStacks: 5,
        mods: { atkPct: atkPer },
      },
    ]);
  };

  const onHuohuoHealAlly = (targetSlot: number) => {
    if (!huohuoActor) return;
    if (huohuoActor.slot.eidolon >= 6) {
      applyDynamicBuffs(targetSlot, [
        { id: `huohuo_e6_dmg_${targetSlot}`, label: "E6(与ダメ+50%)", target: "self", durationTurns: 2, mods: { dmgBonus: 50 } },
      ]);
    }
    triggerNightOfFrightHealStack(huohuoActor, targetSlot);
  };

  const triggerHuohuoTalentHeal = (targetSlot: number) => {
    if (!huohuoActor || huohuoSacrificedTurns <= 0) return;
    gainEp(huohuoActor, 1, false); // A6「臆病者のストレス反応」
    onHuohuoHealAlly(targetSlot);
    if (robinSummerActor) addRobinSummerMood(1);
  };

  if (huohuoActor) {
    syncHuohuoE1Spd();
  }

  // === #64 トパーズ＆カブ 動的状態（負債証明被追撃+50%・A2通常追撃扱い・A4炎弱点+15%・カブ速度80独立召喚＆追撃50%前進・必殺心躍る上昇幅2[E6:3]回＆A6 EP+10・秘技初回EP+60・E1/E2/E4/E6・悩んで笑って） ===
  const topazActor = actors.find((a) => a.char.id === "topaz");
  let topazNumbyAv = topazActor ? 10000 / 80 : Infinity;
  let topazWindfallLeft = 0;
  let topazTechEpReady = Boolean(topazActor);
  let topazE1Stacks = 0;
  let topazNumbyActing = false;

  const advanceTopazNumby = () => {
    if (!topazActor || topazNumbyActing) return;
    topazNumbyAv = Math.max(currentAv, topazNumbyAv - (10000 / 80) * 0.5);
  };

  // === #65 桂乃芬 動的状態（A4開幕25%前進・A6燃焼敵与ダメ+20%・天賦火喰い3T最大3[E6:4]層×被ダメ+7%・必殺燃焼限定92%起爆・E1/E2/E4/E6） ===
  const guinaifenActor = actors.find((a) => a.char.id === "guinaifen");
  let guinaifenBurnTurns = 0;
  let guinaifenE2Enhanced = false;

  const applyGuinaifenFirekiss = (count = 1) => {
    if (!guinaifenActor || count <= 0) return;
    const cap = guinaifenActor.slot.eidolon >= 6 ? 4 : 3;
    for (let k = 0; k < count; k++) {
      applyDynamicBuffs(guinaifenActor.slotIndex, [
        {
          id: "guinaifen_firekiss",
          label: "火喰い(被ダメ+7%/層)",
          target: "enemy",
          durationTurns: 3,
          maxStacks: cap,
          mods: { vuln: 7 },
        },
      ]);
    }
  };

  if (guinaifenActor) {
    // A4「刃の輪くぐり」：開幕行動順+25%
    guinaifenActor.nextAv = Math.max(0, guinaifenActor.nextAv * 0.75);
  }

  // === #66 鏡流（Ver.3.4+強化後） 動的状態（最大HP参照・朔望上限4[E6:5]・転魄CR+50%/100%前進/A2必殺+20%/月光最大5層CD44%[E4:64%]・味方HP5%消費＆20回で朔望+1・A6超過防御無視25%・E1/E2/E4/E6・この身は剣なり） ===
  const jingliuActor = actors.find((a) => a.char.id === "jingliu");
  let jlSyzygy = jingliuActor ? 1 : 0; // 秘技開幕「朔望」+1
  let jlTransmigration = false;
  let jlMoonlight = 0;
  let jlAllyHpLossHits = 0;
  let jlA6DefIgnoreNext = false;
  let jlE2NextSkillDmg = false;
  let jlTechFreezeTurns = jingliuActor ? 1 : 0;
  const swordEclipseStacks: number[] = actors.map(() => 0);

  const syncJingliuBuffs = () => {
    if (!jingliuActor) return;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id === "_jl_trans_self") activeBuffs.splice(i, 1);
    }
    if (jlTransmigration) {
      const cdPer = jingliuActor.slot.eidolon >= 4 ? 64 : 44;
      const mlCd = jlMoonlight * cdPer;
      const e6Res = jingliuActor.slot.eidolon >= 6 ? 30 : 0;
      activeBuffs.push({
        id: "_jl_trans_self",
        label: `転魄(CR+50%/月光${jlMoonlight}層CD+${mlCd}%${e6Res > 0 ? "/氷貫通30%" : ""})`,
        sourceSlot: jingliuActor.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: {
          cr: 50,
          cd: mlCd,
          effRes: 35,
          categoryDmgBonus: { ultimate: 20 },
          ...(e6Res > 0 ? { resPen: e6Res } : {}),
        },
      });
    }
  };

  const addJlSyzygy = (n: number) => {
    if (!jingliuActor || n <= 0) return;
    const cap = jingliuActor.slot.eidolon >= 6 ? 5 : 4;
    if (jlSyzygy + n > cap) {
      jlA6DefIgnoreNext = true; // A6「霜魄」：上限超過獲得で次攻撃防御無視25%
    }
    jlSyzygy = Math.min(cap, jlSyzygy + n);
    if (!jlTransmigration && jlSyzygy >= 2) {
      jlTransmigration = true;
      const enterBonus = jingliuActor.slot.eidolon >= 6 ? 2 : 1;
      if (jlSyzygy + enterBonus > cap) jlA6DefIgnoreNext = true;
      jlSyzygy = Math.min(cap, jlSyzygy + enterBonus);
      jingliuActor.nextAv = currentAv; // 行動順100%前進
      syncJingliuBuffs();
    }
  };

  const onAllyHpLossForJingliuAndLc = (affectedAlliesCount: number, excludeOwnerSlot = -1) => {
    if (affectedAlliesCount <= 0) return;
    for (const a of actors) {
      if (a.lc.id === "lc_23014") {
        const gain = a.slotIndex === excludeOwnerSlot ? affectedAlliesCount : Math.max(0, affectedAlliesCount - 1);
        if (gain > 0) swordEclipseStacks[a.slotIndex] = Math.min(3, swordEclipseStacks[a.slotIndex] + gain);
      }
    }
    if (jingliuActor) {
      if (jlTransmigration) {
        jlMoonlight = Math.min(5, jlMoonlight + affectedAlliesCount);
        syncJingliuBuffs();
      }
      jlAllyHpLossHits += affectedAlliesCount;
      while (jlAllyHpLossHits >= 20) {
        jlAllyHpLossHits -= 20;
        addJlSyzygy(1);
      }
    }
  };

  if (jingliuActor) {
    // 秘技「神識照らす月影」：開幕EP+15（朔望+1＆1T凍結は初期値で設定済み）
    jingliuActor.ep = Math.min(
      jingliuActor.maxEp,
      jingliuActor.ep + 15 * (1 + jingliuActor.stats.err / 100),
    );
  }

  // === #68 符玄 動的状態（秘技2T/スキル3T窮観の陣[味方CR+12%/HP+符玄6%/E1 CD+30%]・A2陣中スキルEP+20・E4他味方被弾EP+5・E6累計失HP200%必殺加算・閉ざした瞳） ===
  const fuXuanActor = actors.find((a) => a.char.id === "fu_xuan");
  let fxMatrixTurns = fuXuanActor ? 2 : 0; // 秘技開幕2T
  let fxE6LostHp = 0;

  const syncFuXuanMatrix = () => {
    if (!fuXuanActor) return;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id === "_fx_matrix_team") activeBuffs.splice(i, 1);
    }
    if (fxMatrixTurns > 0) {
      const fxHp = getEffectiveModsAndStats(fuXuanActor, activeBuffs).hp;
      const hpFlat = fxHp * 0.06;
      const e1Cd = fuXuanActor.slot.eidolon >= 1 ? 30 : 0;
      activeBuffs.push({
        id: "_fx_matrix_team",
        label: `窮観の陣(CR+12%/HP+${Math.round(hpFlat)}${e1Cd > 0 ? "/E1 CD+30%" : ""})`,
        sourceSlot: fuXuanActor.slotIndex,
        target: "team",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { cr: 12, hpFlat, ...(e1Cd > 0 ? { cd: e1Cd } : {}) },
      });
    }
  };

  const triggerClosedEyesLc = (a: ActorRuntime) => {
    if (a.lc.id !== "lc_23011") return;
    const s = Math.max(1, Math.min(5, a.slot.superimpose));
    const dmg = 9 + ((15 - 9) * (s - 1)) / 4;
    applyDynamicBuffs(a.slotIndex, [
      { id: "lc_23011_team_dmg", label: `視界(味方与ダメ+${dmg}%)`, target: "team", durationTurns: 2, mods: { dmgBonus: dmg } },
    ]);
  };

  if (fuXuanActor) {
    syncFuXuanMatrix();
  }

  // === #69 丹恒・飲月 動的状態（逆鱗上限3[秘技+1/必殺+2/E2:+3]・1〜3段強化通常自動選択・天賦亢心最大6[E1:10]層＆叱咤最大4層・A2開幕EP+15・A6 CD+24%・E2 100%前進・E4叱咤延長・E6他味方必殺貫通最大60%・陽光より輝くもの） ===
  const dhilActor = actors.find((a) => a.char.id === "danheng_il");
  const dhilKienOn = Boolean(dhilActor && dhilActor.slot.kienSeikon !== false);
  let dhilSquama = dhilActor ? 1 : 0;
  let dhilKienSpSpentTracker = 0;
  let dhilKienSquamaSpent = 0; // 逆鱗消費もSP消費としてカウント
  let dhilKienFuaInProgress = false;
  let dhilHeartStacks = 0;
  let dhilOutburstStacks = 0;
  let dhilOutburstCarryTurns = 0;
  let dhilE6ResStacks = 0;

  if (dhilActor) {
    // A2「伏辰」：開幕EP+15
    dhilActor.ep = Math.min(
      dhilActor.maxEp,
      dhilActor.ep + 15 * (dhilActor.stats.err / 100),
    );
  }

  // === #70 カフカ（Ver.3.4+強化後） 動的状態（A2 EHR>=75%味方ATK+100%・天賦追撃上限2回＆ターン終了/必殺+1＆A6 80%起爆・必殺120%起爆・E1 2T持続被ダメ+30%・E4感電EP+2・E6感電446%/3T・待つのみ） ===
  const kafkaActor = actors.find((a) => a.char.id === "kafka");
  let kafkaFuaCharges = kafkaActor ? 2 : 0;
  let kafkaShockTurns = kafkaActor ? (kafkaActor.slot.eidolon >= 6 ? 3 : 2) : 0;
  let kafkaE1DotVulnTurns = 0;
  const patienceSpdStacks: number[] = actors.map(() => 0);
  const patienceErodeTurns: number[] = actors.map(() => 0);

  const calcPatienceErodeDmg = (owner: ActorRuntime, multScale: number, extraVuln = 0): number => {
    const s = Math.max(1, Math.min(5, owner.slot.superimpose));
    const erodeMult = 0.6 + ((1.0 - 0.6) * (s - 1)) / 4;
    const eff = getEffectiveModsAndStats(owner, activeBuffs);
    const defIg = (eff.effMods.defIgnore ?? 0) + getReforgedLcDotDefIgnore(owner);
    const defM = calcDefMult(settings.enemyLevel, defIg);
    const resM = calcResMult(settings.enemyBaseRes, eff.effMods.resPen ?? 0);
    const vulnM = 1 + ((eff.effMods.vuln ?? 0) + extraVuln) / 100;
    const toughM = enemyBroken ? 1.0 : 0.9;
    const dmgM = 1 + (eff.dmgBonus + (eff.effMods.categoryDmgBonus?.dot ?? 0)) / 100;
    const trueM = 1 + (eff.effMods.trueDmgMult ?? 0) / 100;
    return eff.atk * erodeMult * multScale * dmgM * defM * resM * vulnM * toughM * trueM;
  };

  if (kafkaActor) {
    // A2「苛み」：効果命中75%以上の味方（自身含む）の攻撃力+100%
    for (const a of actors) {
      if (a.stats.ehr >= 75) {
        activeBuffs.push({
          id: `_kafka_a2_atk_${a.slotIndex}`,
          label: "苛み(EHR75%+ ATK+100%)",
          sourceSlot: a.slotIndex,
          target: "self",
          remainingTurns: 99,
          stacks: 1,
          maxStacks: 1,
          mods: { atkPct: 100 },
        });
      }
    }
  }

  // === #71 ルカ 動的状態（闘志上限4[開幕天賦1+秘技1=2]・A4闘志獲得毎EP+3・強化通常A6期待170%+裂創限定85%[E6:121%]起爆・必殺3T被ダメ+20%・E1/E2/E4/E6） ===
  const lukaActor = actors.find((a) => a.char.id === "luka");
  let lukaFightingWill = lukaActor ? 2 : 0;
  let lukaBleedTurns = lukaActor ? 3 : 0;

  const syncLukaE4Atk = () => {
    if (!lukaActor || lukaActor.slot.eidolon < 4) return;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id === "_luka_e4_atk") activeBuffs.splice(i, 1);
    }
    if (lukaFightingWill > 0) {
      activeBuffs.push({
        id: "_luka_e4_atk",
        label: `E4不撓不屈(ATK+${lukaFightingWill * 5}%)`,
        sourceSlot: lukaActor.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { atkPct: lukaFightingWill * 5 },
      });
    }
  };

  const addLukaFightingWill = (n: number) => {
    if (!lukaActor || n <= 0) return;
    lukaFightingWill = Math.min(4, lukaFightingWill + n);
    gainEp(lukaActor, n * 3, false); // A4「循環制動」
    syncLukaE4Atk();
  };

  if (lukaActor) {
    syncLukaE4Atk();
  }

  // === #72 刃（Ver.3.4+強化後） 動的状態（地獄変3T与ダメ+40%/E2 CR+15%・強化通常HP130%/52%・必殺HP150%+失HP120%＆A2半分持ち越し・天賦チャージ5[E6:4]全体追撃HP130%[E6:180%]+A6与ダメ20%/EP+25・E1/E4・着かない彼岸） ===
  const bladeActor = actors.find((a) => a.char.id === "blade");
  let bladeHellscapeTurns = 0;
  let bladeCharge = 0;
  let bladeLostHpRatio = 0;
  let bladeE4Stacks = 0;
  const unreachableSideBuff: boolean[] = actors.map(() => false);

  const syncBladeBuffs = () => {
    if (!bladeActor) return;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id === "_blade_hellscape" || activeBuffs[i].id === "_blade_e4_hp") {
        activeBuffs.splice(i, 1);
      }
    }
    if (bladeHellscapeTurns > 0) {
      activeBuffs.push({
        id: "_blade_hellscape",
        label: bladeActor.slot.eidolon >= 2 ? "地獄変(与ダメ+40%/E2 CR+15%)" : "地獄変(与ダメ+40%)",
        sourceSlot: bladeActor.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { dmgBonus: 40, ...(bladeActor.slot.eidolon >= 2 ? { cr: 15 } : {}) },
      });
    }
    if (bladeActor.slot.eidolon >= 4 && bladeE4Stacks > 0) {
      activeBuffs.push({
        id: "_blade_e4_hp",
        label: `E4(最大HP+${bladeE4Stacks * 20}%)`,
        sourceSlot: bladeActor.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { hpPct: bladeE4Stacks * 20 },
      });
    }
  };

  const addBladeHpLoss = (lossRatio: number, gainCharge = true) => {
    if (!bladeActor) return;
    bladeLostHpRatio = Math.min(0.9, bladeLostHpRatio + lossRatio);
    if (bladeActor.lc.id === "lc_23009") unreachableSideBuff[bladeActor.slotIndex] = true;
    if (castoriceActor) applyCastoriceHpLossReaction(bladeActor.stats.hp * lossRatio);
    onAllyHpLossForJingliuAndLc(1, bladeActor.slotIndex);
    if (gainCharge) {
      const cap = bladeActor.slot.eidolon >= 6 ? 4 : 5;
      bladeCharge += 1;
      if (bladeCharge >= cap) {
        bladeCharge = 0;
        const mult = bladeActor.slot.eidolon >= 6 ? 1.8 : 1.3;
        executeSkill(
          bladeActor,
          {
            label: "倏忽の恩賜(追撃)",
            category: "fua",
            scaleStat: "hp",
            multiplier: mult,
            aoe: true,
            toughness: 10,
            epGain: 25, // 天賦10 + A6 15
            spDelta: 0,
            extraDmgPct: 20, // A6 壊劫滅亡
          },
          true,
        );
        // 追撃HP25%回復 → A4で回復量の25%を失HP累計に加算
        bladeLostHpRatio = Math.min(0.9, bladeLostHpRatio + 0.0625);
      }
    }
  };

  // === #73 羅刹（強化後） 動的状態（秘技開幕2T結界・白花の刻上限4＆終了時2層自動再展開・オートスキル2T CD・E1結界中ATK+20%・E6必殺2T全耐性-20%・終焉遡時の序曲・棺のこだま） ===
  const luochaActor = actors.find((a) => a.char.id === "luocha");
  let luochaFlowers = 0;
  let luochaZoneTurns = luochaActor ? 2 : 0;
  let luochaAutoSkillCd = 0;

  const syncLuochaZone = () => {
    if (!luochaActor || luochaActor.slot.eidolon < 1) return;
    const idx = activeBuffs.findIndex((b) => b.id === "_luocha_e1_atk");
    if (luochaZoneTurns > 0 && idx < 0) {
      activeBuffs.push({
        id: "_luocha_e1_atk",
        label: "E1結界(味方ATK+20%)",
        sourceSlot: luochaActor.slotIndex,
        target: "team",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { atkPct: 20 },
      });
    } else if (luochaZoneTurns <= 0 && idx >= 0) {
      activeBuffs.splice(idx, 1);
    }
  };

  const addLuochaFlower = (n: number) => {
    if (!luochaActor || n <= 0) return;
    luochaFlowers = Math.min(4, luochaFlowers + n);
    if (luochaZoneTurns <= 0 && luochaFlowers >= 2) {
      luochaFlowers -= 2;
      luochaZoneTurns = 2;
      syncLuochaZone();
    }
  };

  if (luochaActor) {
    syncLuochaZone();
    // 強化後「遡時の序曲」：PTに終焉キャラがいる場合、1枠目1T速度+20%/ATK+30%＆SP0自動スキル
    if (actors.some((a) => a.char.path === "finality")) {
      applyDynamicBuffs(luochaActor.slotIndex, [
        { id: "luocha_retro_prelude", label: "遡時の序曲(速度+20%/ATK+30%)", target: "carry", durationTurns: 1, mods: { spdPct: 20, atkPct: 30 } },
      ]);
      luochaActor.ep = Math.min(
        luochaActor.maxEp,
        luochaActor.ep + 30 * (luochaActor.stats.err / 100),
      );
      addLuochaFlower(1);
    }
  }

  // === #74 御空 動的状態（秘技開幕＆スキル「鳴弦号令」2層[味方ATK+80%/味方ターン終了-1]・必殺CR+28%/CD+65%・天賦通常+80%/削靭2倍・A4虚数味方+12%・A6行動毎EP+2・E1/E2/E4/E6） ===
  const yukongActor = actors.find((a) => a.char.id === "yukong");
  let yukongRoaringStacks = yukongActor ? 2 : 0;
  let yukongUltCritActive = false;
  let yukongJustCastSkill = false;
  let yukongTalentCd = false;
  const yukongE2Triggered = new Set<number>();

  const syncYukongBuffs = () => {
    if (!yukongActor) return;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id === "_yukong_roaring_team" || activeBuffs[i].id === "_yukong_e4_self") {
        activeBuffs.splice(i, 1);
      }
    }
    if (yukongRoaringStacks > 0) {
      activeBuffs.push({
        id: "_yukong_roaring_team",
        label: yukongUltCritActive ? "鳴弦号令+必殺(ATK+80%/CR+28%/CD+65%)" : "鳴弦号令(味方ATK+80%)",
        sourceSlot: yukongActor.slotIndex,
        target: "team",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: {
          atkPct: 80,
          ...(yukongUltCritActive ? { cr: 28, cd: 65 } : {}),
        },
      });
      if (yukongActor.slot.eidolon >= 4) {
        activeBuffs.push({
          id: "_yukong_e4_self",
          label: "E4(御空与ダメ+30%)",
          sourceSlot: yukongActor.slotIndex,
          target: "self",
          remainingTurns: 99,
          stacks: 1,
          maxStacks: 1,
          mods: { dmgBonus: 30 },
        });
      }
    }
  };

  if (yukongActor) {
    syncYukongBuffs();
    // A4「遅彝」：虚数属性の味方与ダメ+12%
    for (const a of actors) {
      if (a.char.element === "imaginary") {
        activeBuffs.push({
          id: `_yukong_a4_img_${a.slotIndex}`,
          label: "遅彝(虚数与ダメ+12%)",
          sourceSlot: a.slotIndex,
          target: "self",
          remainingTurns: 99,
          stacks: 1,
          maxStacks: 1,
          mods: { dmgBonus: 12 },
        });
      }
    }
    if (yukongActor.slot.eidolon >= 1) {
      applyDynamicBuffs(yukongActor.slotIndex, [
        { id: "yukong_e1_spd", label: "E1(味方速度+10%)", target: "team", durationTurns: 2, mods: { spdPct: 10 } },
      ]);
    }
  }

  // === #75 銀狼（強化後・Ver.3.4+）動的状態（スキル弱点耐性-20% 3T＆全耐性-13% 2T・必殺全体防御-45% 3T・天賦欠陥3種4T[A2]・A4開幕EP+20/ターン+5・A6効果命中→ATK最大+50%・E1/E2/E4/E6） ===
  const swActor = actors.find((a) => a.char.id === "silver_wolf");
  let swImplantedElem: string | null = null;
  const swBugSpecs: { id: string; label: string; mods: StatMods }[] = [
    { id: "sw_bug_def", label: "欠陥(防御-12%)", mods: { defIgnore: 12 } },
    { id: "sw_bug_atk", label: "欠陥(攻撃-10%)", mods: {} },
    { id: "sw_bug_spd", label: "欠陥(速度-6%)", mods: {} },
  ];
  const applySwRandomBug = (sourceSlot: number) => {
    // 未付与の欠陥を優先し、3種全て付与済みなら残りターン最小の欠陥を更新（A2「作成」で3+1=4T）
    let pick = swBugSpecs.find((sp) => !activeBuffs.some((b) => b.id === sp.id));
    if (!pick) {
      let minTurns = Infinity;
      for (const sp of swBugSpecs) {
        const cur = activeBuffs.find((b) => b.id === sp.id);
        const rem = cur ? cur.remainingTurns : 0;
        if (rem < minTurns) {
          minTurns = rem;
          pick = sp;
        }
      }
    }
    if (pick) {
      applyDynamicBuffs(sourceSlot, [
        { id: pick.id, label: pick.label, target: "enemy", durationTurns: 4, mods: pick.mods },
      ]);
    }
  };
  const syncSwA6Atk = () => {
    if (!swActor) return;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id === "_sw_a6_atk") activeBuffs.splice(i, 1);
    }
    const curEhr = swActor.stats.ehr + (getEffectiveModsAndStats(swActor, activeBuffs).effMods.ehr ?? 0);
    const atkPct = Math.min(50, Math.floor(curEhr / 10) * 10);
    if (atkPct > 0) {
      activeBuffs.push({
        id: "_sw_a6_atk",
        label: `アノテーション(ATK+${atkPct}%)`,
        sourceSlot: swActor.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { atkPct },
      });
    }
  };
  if (swActor) {
    // A4「注入」：戦闘開始時EP+20
    swActor.ep = Math.min(swActor.maxEp, swActor.ep + 20 * (1 + swActor.stats.err / 100));
    syncSwA6Atk();
    // E2「ボットネット」：敵が戦闘に入る時、受けるダメージ+20%
    if (swActor.slot.eidolon >= 2) {
      activeBuffs.push({
        id: "_sw_e2_vuln",
        label: "ボットネット(被ダメ+20%)",
        sourceSlot: swActor.slotIndex,
        target: "enemy",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { vuln: 20 },
      });
    }
  }

  // === #76 景元 動的状態（神君: 初期3段[秘技初回6段]/速度60+10/段[最大10段・奇縁星魂30段]/スキル+2[+6]/必殺+3[+12]・A2 6段以上CD+25%・A4開幕EP+15・A6スキルCR+10% 2T・E1/E2/E4/E6）＆ 夜明け前「夢身」 ===
  const jyActor = actors.find((a) => a.char.id === "jing_yuan");
  const jyKienOn = Boolean(jyActor && jyActor.slot.kienSeikon !== false);
  const jyMaxStacks = jyKienOn ? 30 : 10;
  let jyKienEnhTurns = 0;
  let jyLordStacks = jyActor ? 6 : 0; // 初期3段＋秘技「摂召威霊」で1T目+3段
  const getJyLordSpd = (s: number) => 60 + Math.max(0, Math.min(10, s) - 3) * 10;
  let jyLordAv = jyActor ? 10000 / getJyLordSpd(jyLordStacks) : Infinity;
  const activateJyKienEnh = () => {
    if (!jyActor || !jyKienOn) return;
    jyKienEnhTurns = 4;
    applyDynamicBuffs(jyActor.slotIndex, [
      { id: "jy_kien_dmg", label: "奇縁星魂(与ダメ+240%/段数UP)", target: "self", durationTurns: 4, mods: { dmgBonus: 240 } },
    ]);
  };
  const addJyLordStacks = (n: number) => {
    if (!jyActor || n <= 0) return;
    const oldStacks = jyLordStacks;
    jyLordStacks = Math.min(jyMaxStacks, jyLordStacks + n);
    const oldSpd = getJyLordSpd(oldStacks);
    const newSpd = getJyLordSpd(jyLordStacks);
    if (jyKienOn && jyLordStacks >= jyMaxStacks) {
      jyLordAv = currentAv; // 奇縁星魂：攻撃段数が上限(30段)に達した時、即座に行動
    } else if (newSpd !== oldSpd && jyLordAv > currentAv && Number.isFinite(jyLordAv)) {
      const remDist = (jyLordAv - currentAv) * oldSpd;
      jyLordAv = currentAv + remDist / newSpd;
    }
  };
  if (jyActor) {
    // A4「先見」：戦闘開始時EP+15
    jyActor.ep = Math.min(jyActor.maxEp, jyActor.ep + 15 * (1 + jyActor.stats.err / 100));
    if (jyKienOn) activateJyKienEnh();
  }
  const beforeDawnSomnus = new Set<number>();

  // === #77 開拓者・存護 動的状態（灼熱意志0-8層・強化通常切替・必殺ATK100%+DEF150%＆無料強化・A6バリア中ATK+15%/EP+5・E1/E4/E6） ===
  const tbpActor = actors.find((a) => a.char.id === "trailblazer_preservation");
  let tbpMagmaWill = tbpActor && tbpActor.slot.eidolon >= 4 ? 4 : 0;
  let tbpFreeEnhancedBasic = false;
  let tbpBarrierTurns = tbpActor ? 1 : 0; // 秘技「守護者命令」開幕1Tバリア
  let tbpE6Stacks = 0;
  const syncTbpE6 = () => {
    if (!tbpActor || tbpActor.slot.eidolon < 6 || tbpE6Stacks <= 0) return;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id === "_tbp_e6_def") activeBuffs.splice(i, 1);
    }
    activeBuffs.push({
      id: "_tbp_e6_def",
      label: `E6壁塁(DEF+${tbpE6Stacks * 10}%)`,
      sourceSlot: tbpActor.slotIndex,
      target: "self",
      remainingTurns: 99,
      stacks: tbpE6Stacks,
      maxStacks: 3,
      mods: { defPct: tbpE6Stacks * 10 },
    });
  };

  // === #78 開拓者・壊滅 動的状態（A2開幕EP+15・天賦/A4弱点撃破でATK+20%/DEF+10%最大2層・必殺単体/拡散最適切替・A6メイン与ダメ+25%・E4撃破中CR+25%） ===
  const tbdActor = actors.find((a) => a.char.id === "trailblazer_destruction");
  let tbdTalentStacks = 0;
  const syncTbdTalent = () => {
    if (!tbdActor || tbdTalentStacks <= 0) return;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id === "_tbd_talent") activeBuffs.splice(i, 1);
    }
    activeBuffs.push({
      id: "_tbd_talent",
      label: `盗塁牽制(ATK+${tbdTalentStacks * 20}%/DEF+${tbdTalentStacks * 10}%)`,
      sourceSlot: tbdActor.slotIndex,
      target: "self",
      remainingTurns: 99,
      stacks: tbdTalentStacks,
      maxStacks: 2,
      mods: { atkPct: tbdTalentStacks * 20, defPct: tbdTalentStacks * 10 },
    });
  };
  if (tbdActor) {
    // A2「力溜め」：戦闘開始時EP+15
    tbdActor.ep = Math.min(tbdActor.maxEp, tbdActor.ep + 15 * (1 + tbdActor.stats.err / 100));
  }

  // === #79 三月なのか・存護 動的状態（スキル4Tバリア[A4]・E2開幕3Tバリア・必殺凍結[A6 65%]＆凍結付加ダメ60%・E1凍結EP+6・天賦カウンター2回[E4:3回＆DEF30%加算]） ===
  const m7pActor = actors.find((a) => a.char.id === "march7th");
  let m7pBarrierTurns = m7pActor && m7pActor.slot.eidolon >= 2 ? 3 : 0;
  let m7pCounterUsed = 0;
  let m7pUltFreezePending = false;

  // === #80 丹恒 動的状態（秘技開幕3T ATK+40%・スキル2T減速-12%[E6:-20%]・必殺減速+120%・天賦味方対象で次攻撃風貫通+36%[CD2T/E2:1T]・A4攻撃後50%速度+20% 2T・A6減速通常+40%・E1敵HP50%以上CR+12%） ===
  const dh4Actor = actors.find((a) => a.char.id === "dan_heng");
  let dh4SlowTurns = 0;
  let dh4TalentReady = false;
  let dh4TalentCd = 0;
  let dh4A4Toggle = false;
  if (dh4Actor) {
    applyDynamicBuffs(dh4Actor.slotIndex, [
      { id: "dh4_tech_atk", label: "破敵の矛先(ATK+40%)", target: "self", durationTurns: 3, mods: { atkPct: 40 } },
    ]);
  }

  // === #81 姫子 動的状態（秘技2T炎被ダメ+10%・天賦チャージ開幕1/撃破+1/3層で全体140%追撃・A2燃焼2T・A4燃焼スキル+20%・A6 CR+15%・E1/E2/E4/E6）＆ 銀河鉄道の夜(lc_23000) ===
  const himekoActor = actors.find((a) => a.char.id === "himeko");
  let himekoCharge = himekoActor ? 1 : 0;
  let himekoBurnTurns = 0;
  let himekoFuaInProgress = false;
  if (himekoActor) {
    applyDynamicBuffs(himekoActor.slotIndex, [
      { id: "himeko_tech_fire_vuln", label: "不完全燃焼(炎被ダメ+10%)", target: "enemy", durationTurns: 2, mods: {} },
    ]);
    activeBuffs.push({
      id: "_himeko_a6_cr",
      label: "道標(CR+15%)",
      sourceSlot: himekoActor.slotIndex,
      target: "self",
      remainingTurns: 99,
      stacks: 1,
      maxStacks: 1,
      mods: { cr: 15 },
    });
  }
  for (const a of actors) {
    if (a.lc.id === "lc_23000") {
      const stacks = Math.min(5, Math.max(1, settings.enemyCount));
      const perStack = 9 + (a.slot.superimpose - 1) * 1.5;
      const totalAtk = stacks * perStack;
      activeBuffs.push({
        id: `_lc23000_atk_${a.slotIndex}`,
        label: `銀河鉄道の夜(ATK+${totalAtk.toFixed(1)}%)`,
        sourceSlot: a.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks,
        maxStacks: 5,
        mods: { atkPct: totalAtk },
      });
    }
  }

  // === #82 ヴェルト（強化後）動的状態（秘技禁錮1T・スキル減速-10% 2T・必殺禁錮1T＆無重力2T[防御-40%/速度-5%/E4全耐性-30%/被弾4%遅延最大8回]・天賦減速敵ATK100%付加・A2開幕EP+30＆無重力攻撃で味方与ダメ+10%最大10層・A4通常80%/スキル86.4%付加・A6効果命中>40%→ATK最大+80%＆必殺EP+5・E1/E2/E4/E6） ===
  const weltActor = actors.find((a) => a.char.id === "welt");
  let weltSlowTurns = 0;
  let weltImprisonTurns = weltActor ? 1 : 0; // 秘技「画地為牢」開幕1T禁錮(速度-10%/20%遅延)
  let weltZeroGravTurns = 0;
  let weltZeroGravDelayCount = 0;
  const syncWeltA6Atk = () => {
    if (!weltActor) return;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id === "_welt_a6_atk") activeBuffs.splice(i, 1);
    }
    const curEhr = weltActor.stats.ehr + (getEffectiveModsAndStats(weltActor, activeBuffs).effMods.ehr ?? 0);
    const atkPct = Math.min(80, Math.max(0, Math.floor((curEhr - 40) / 10) * 20));
    if (atkPct > 0) {
      activeBuffs.push({
        id: "_welt_a6_atk",
        label: `裁決(ATK+${atkPct}%)`,
        sourceSlot: weltActor.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { atkPct },
      });
    }
  };
  if (weltActor) {
    // A2「懲戒」：戦闘開始時EP+30
    weltActor.ep = Math.min(weltActor.maxEp, weltActor.ep + 30 * (weltActor.stats.err / 100));
    // 秘技「画地為牢」：開幕1T禁錮＆行動順20%遅延
    applyDynamicBuffs(weltActor.slotIndex, [
      { id: "welt_imprison", label: "画地為牢(禁錮)", target: "enemy", durationTurns: 1, mods: {} },
    ]);
    enemyNextAv += (10000 / Math.max(50, settings.enemySpd)) * 0.2;
    syncWeltA6Atk();
  }

  // === #83 アーラン 動的状態（スキル自傷15%・天賦失ったHP割合×72%与ダメ・E1 HP50%以下スキル+10%・E6 HP50%以下必殺+20%＆隣接100%） ===
  const arlanActor = actors.find((a) => a.char.id === "arlan");
  let arlanHpRatio = 1.0;

  // === #84 アスター 動的状態（天賦蓄エネ0-5層[味方ATK+14%/層・A6自身DEF+6%/層・2T目以降-3/-2層]・必殺2T味方速度+50・A2通常3T燃焼・A4炎味方+18%・E1/E2/E4/E6） ===
  const astaActor = actors.find((a) => a.char.id === "asta");
  let astaCharge = 0;
  let astaTurnCount = 0;
  let astaE2Hold = false;
  let astaBurnTurns = 0;
  const syncAstaCharge = () => {
    if (!astaActor) return;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (
        activeBuffs[i].id === "_asta_talent_atk" ||
        activeBuffs[i].id === "_asta_a6_def" ||
        activeBuffs[i].id === "_asta_e4_err"
      ) {
        activeBuffs.splice(i, 1);
      }
    }
    if (astaCharge > 0) {
      activeBuffs.push({
        id: "_asta_talent_atk",
        label: `天象学${astaCharge}層(味方ATK+${astaCharge * 14}%)`,
        sourceSlot: astaActor.slotIndex,
        target: "team",
        remainingTurns: 99,
        stacks: astaCharge,
        maxStacks: 5,
        mods: { atkPct: astaCharge * 14 },
      });
      activeBuffs.push({
        id: "_asta_a6_def",
        label: `星座(DEF+${astaCharge * 6}%)`,
        sourceSlot: astaActor.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: astaCharge,
        maxStacks: 5,
        mods: { defPct: astaCharge * 6 },
      });
    }
    if (astaActor.slot.eidolon >= 4 && astaCharge >= 2) {
      activeBuffs.push({
        id: "_asta_e4_err",
        label: "E4(EP回復効率+15%)",
        sourceSlot: astaActor.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { err: 15 },
      });
    }
  };
  if (astaActor) {
    // A4「点火」：炎属性の味方与ダメ+18%
    for (const a of actors) {
      if (a.char.element === "fire") {
        activeBuffs.push({
          id: `_asta_a4_fire_${a.slotIndex}`,
          label: "点火(炎与ダメ+18%)",
          sourceSlot: a.slotIndex,
          target: "self",
          remainingTurns: 99,
          stacks: 1,
          maxStacks: 1,
          mods: { dmgBonus: 18 },
        });
      }
    }
    // 秘技「着想の一閃」：開幕全体攻撃で敵数分の蓄エネ獲得（炎弱点想定で×2、上限5）
    const fireWeakMult = settings.enemyBaseRes <= 0 ? 2 : 1;
    astaCharge = Math.min(5, Math.max(1, settings.enemyCount) * fireWeakMult);
    syncAstaCharge();
  }

  // === #85 ヘルタ(★4) 動的状態（秘技開幕3T ATK+40%・スキルA2+25%/前半+20%・必殺A6凍結+20%・天賦敵HP50%以下で全体40%追撃・E1/E2/E4/E6） ===
  const herta4Actor = actors.find((a) => a.char.id === "herta");
  let herta4TalentCount = 0;
  let herta4E2Stacks = 0;
  let herta4FuaInProgress = false;
  if (herta4Actor) {
    applyDynamicBuffs(herta4Actor.slotIndex, [
      { id: "herta4_tech_atk", label: "改善すべきだよ(ATK+40%)", target: "self", durationTurns: 3, mods: { atkPct: 40 } },
    ]);
  }

  // === #86 ブローニャ 動的状態（秘技/A4開幕2T味方ATK+15%/DEF+20%・A2通常CR100%・スキル1T[E6:2T]与ダメ+66%・必殺2T味方ATK+55%/CD+16%+20%・E1/E2/E4/E6）＆ だが戦争は終わらない(lc_23003) ===
  const bronyaActor = actors.find((a) => a.char.id === "bronya");
  let bronyaE1Cd = false;
  let bronyaE1Toggle = false;
  let bronyaE4UsedThisTurn = false;
  if (bronyaActor) {
    applyDynamicBuffs(bronyaActor.slotIndex, [
      { id: "bronya_tech_a4", label: "旗の下で+陣地(味方ATK+15%/DEF+20%)", target: "team", durationTurns: 2, mods: { atkPct: 15, defPct: 20 } },
    ]);
  }
  const lc23003UltCount = new Map<number, number>();
  const lc23003PendingDmg = new Map<number, number>(); // sourceSlot -> dmgBonus%

  // === #87 ゼーレ（強化後）動的状態（秘技開幕増幅3T＆確定会心360%・スキル速度+25% 3T[E2:2層]＆後半50%味方攻撃後自動無料スキル1T1回・必殺増幅3T・E1敵HP80%以下CR+15%/防御無視20%・E6乱れ蝶3T攻撃毎必殺30%確定ダメ） ===
  const seeleActor = actors.find((a) => a.char.id === "seele");
  let seeleAutoSkillUsedThisTurn = false;
  let seeleAutoSkillInProgress = false;
  let seeleE6ButterflyTurns = 0;
  let seeleE6UltBaseDmg = 0;
  const grantSeeleBuffed = (slotIdx: number) => {
    applyDynamicBuffs(slotIdx, [
      { id: "seele_buffed", label: "増幅+斬裂(与ダメ+80%/量子貫通+25%)", target: "self", durationTurns: 3, mods: { dmgBonus: 80, resPen: 25 } },
    ]);
  };

  // === #88 セーバル 動的状態（A4開幕EP+15・秘技開幕3T感電・スキル2T感電・必殺感電+2T[E4未感電付与]・天賦感電敵全体ATK72%付加・E1通常隣接60%・E2天賦敵毎EP+4・E6感電敵与ダメ+30%） ===
  const servalActor = actors.find((a) => a.char.id === "serval");
  let servalShockTurns = servalActor ? 3 : 0; // 秘技「おやすみ、ベロブルグ」開幕3T感電
  if (servalActor) {
    servalActor.ep = Math.min(servalActor.maxEp, servalActor.ep + 15 * (1 + servalActor.stats.err / 100)); // A4「電子音」
    applyDynamicBuffs(servalActor.slotIndex, [
      { id: "serval_shock", label: "感電", target: "enemy", durationTurns: 3, mods: {} },
    ]);
  }

  // === #89 ジェパード 動的状態（A6戦意: DEF35%→ATK加算・スキル1T凍結[E1 100%]＆解除時氷60%付加・E2凍結解除後1T減速-20%・E4味方全体効果抵抗+20%）＆ 勝利の刹那(lc_23005) ===
  const gepardActor = actors.find((a) => a.char.id === "gepard");
  let gepardFreezePending = false;
  let gepardE2SlowTurns = 0;
  const syncGepardA6Atk = () => {
    if (!gepardActor) return;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id === "_gepard_a6_atk") activeBuffs.splice(i, 1);
    }
    const curDef = getEffectiveModsAndStats(gepardActor, activeBuffs).def;
    const atkBonus = curDef * 0.35;
    if (atkBonus > 0) {
      activeBuffs.push({
        id: "_gepard_a6_atk",
        label: `戦意(ATK+${Math.round(atkBonus)})`,
        sourceSlot: gepardActor.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { atkFlat: atkBonus },
      });
    }
  };
  if (gepardActor) {
    syncGepardA6Atk();
    if (gepardActor.slot.eidolon >= 4) {
      activeBuffs.push({
        id: "_gepard_e4_effres",
        label: "E4(味方効果抵抗+20%)",
        sourceSlot: gepardActor.slotIndex,
        target: "team",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { effRes: 20 },
      });
    }
  }

  // === #90 ナターシャ 動的状態（秘技開幕1T虚弱デバフ・E4被弾EP+5・E6通常に最大HP40%加算） ===
  const natashaActor = actors.find((a) => a.char.id === "natasha");
  if (natashaActor) {
    applyDynamicBuffs(natashaActor.slotIndex, [
      { id: "natasha_tech_weaken", label: "催眠研究(虚弱)", target: "enemy", durationTurns: 1, mods: {} },
    ]);
  }

  // === #91 ペラ 動的状態（秘技開幕2T防御-20%・必殺2T一般解防御-40%・天賦デバフ敵攻撃EP+10・A2デバフ敵与ダメ+20%・E4スキル2T氷耐性-12%・E6デバフ敵ATK40%氷付加） ===
  const pelaActor = actors.find((a) => a.char.id === "pela");
  if (pelaActor) {
    applyDynamicBuffs(pelaActor.slotIndex, [
      { id: "pela_tech_def", label: "先手必勝(防御-20%)", target: "enemy", durationTurns: 2, mods: { defIgnore: 20 } },
    ]);
  }

  // === #92 クラーラ 動的状態（反撃の印[E1非消費]・必殺強化反撃2回[E6:3回]・E2必殺後2T ATK+30%・天賦通常反撃160%/強化反撃320%拡散） ===
  const claraActor = actors.find((a) => a.char.id === "clara");
  let claraMarkActive = false;
  let claraUltEnhCount = 0;

  // === #93 サンポ 動的状態（秘技25%遅延・天賦風化0-5層[A2 4T/E6 67%]・必殺2T DoT被ダメ+30%＆A4 EP+10・E1スキル6hit 336%/EP+36・E4風化5層時スキル毎hit8%起爆） ===
  const sampoActor = actors.find((a) => a.char.id === "sampo");
  let sampoWindShearStacks = 0;
  let sampoWindShearTurns = 0;
  let sampoUltDotVulnTurns = 0;
  const syncSampoDotSpec = () => {
    if (!sampoActor) return;
    const perStack = sampoActor.slot.eidolon >= 6 ? 0.67 : 0.52;
    sampoActor.char = {
      ...sampoActor.char,
      dotSpec: {
        label: `風化(${sampoWindShearStacks}層)`,
        multiplier: sampoWindShearTurns > 0 ? perStack * sampoWindShearStacks : 0,
        stacks: 1,
      },
    };
  };
  if (sampoActor) {
    // 秘技「一番の輝きをあなたへ」：開幕敵行動順25%遅延
    enemyNextAv += (10000 / Math.max(50, settings.enemySpd)) * 0.25;
    syncSampoDotSpec();
  }

  // === #94 フック 動的状態（秘技開幕3T燃焼・スキル2T[E2:3T]燃焼・天賦燃焼敵へATK100%付加＆EP+5・A6必殺後行動順+20%/EP+5・E1強化スキル+20%・E6燃焼敵+20%） ===
  const hookActor = actors.find((a) => a.char.id === "hook");
  let hookBurnTurns = hookActor ? 3 : 0; // 秘技開幕3T燃焼
  if (hookActor) {
    applyDynamicBuffs(hookActor.slotIndex, [
      { id: "hook_burn", label: "燃焼(フック)", target: "enemy", durationTurns: 3, mods: {} },
    ]);
  }

  // === #95 青雀 動的状態（必殺暗カン確定・スキル動的SP消費＆A2初回SP+1＆A4与ダメ+38%/層・暗カンATK+72%・A6速度+10% 1T・E1必殺+10%・E2牌引きEP+1・E4門前ツモ追撃・E6強化通常後SP+1） ===
  const qqActor = actors.find((a) => a.char.id === "qingque");
  let qqHiddenHandReady = false;
  let qqA2FirstSkillUsed = false;
  let qqLastSkillDraws = 0;
  let qqTempAtkAdded = false;
  let qqE4FuaInProgress = false;
  if (qqActor && qqActor.slot.eidolon >= 2) {
    // 秘技「独奕の楽しみ」開幕2枚引き → E2 EP+2
    qqActor.ep = Math.min(qqActor.maxEp, qqActor.ep + 2 * (1 + qqActor.stats.err / 100));
  }

  // === #96 停雲 動的状態（秘技開幕EP+50・スキル3T賜福[ATK上限式＆キャリー攻撃後40%/E4:60%雷付加]＆A2速度+20% 1T・必殺2T与ダメ+50%＆E6 EP+10・天賦停雲攻撃時キャリー60%/E4:80%雷付加・A6ターン開始EP+5・E1キャリー必殺後速度+20% 1T） ===
  const tingyunActor = actors.find((a) => a.char.id === "tingyun");
  const tingyunCarryActor = tingyunActor
    ? (actors.find((a) => a.slotIndex !== tingyunActor.slotIndex) ?? tingyunActor)
    : undefined;
  if (tingyunActor) {
    // 秘技「恵風和暢」：戦闘開始時EP+50
    tingyunActor.ep = Math.min(tingyunActor.maxEp, tingyunActor.ep + 50 * (1 + tingyunActor.stats.err / 100));
  }

  // === #97 素裳 動的状態（スキル剣勢付加＆A4最大+25%・必殺2T ATK+30%＆剣勢+2判定・天賦撃破時速度+20% 2T[E6最大2層＆開幕1層]・A6撃破中通常/スキル行動順+15%・E1撃破中スキルSP+1） ===
  const sushangActor = actors.find((a) => a.char.id === "sushang");
  let sushangSwordStanceStacks = 0;
  if (sushangActor && sushangActor.slot.eidolon >= 6) {
    applyDynamicBuffs(sushangActor.slotIndex, [
      { id: "sushang_talent_spd", label: "游刃若水(速度+20%/層)", target: "self", durationTurns: 2, maxStacks: 2, mods: { spdPct: 20 } },
    ]);
  }

  // === #98 彦卿 動的状態（秘技2T敵HP50%以上+30%・智剣連心1T[CR+20%/CD+30%/A4抵抗+20%/E2 ERR+10%]・必殺1T CR+60%[智剣時CD+50%]・天賦60%追撃50%＆凍結・A2氷弱点30%付加・A6会心速度+10% 2T・E1凍結敵60%付加・E4氷貫通+12%）＆ 泥の如き眠り(lc_23012) ===
  const yanqingActor = actors.find((a) => a.char.id === "yanqing");
  let yanqingTechTurns = yanqingActor ? 2 : 0;
  let yanqingFreezePending = false;
  let yanqingFuaInProgress = false;
  const hasPreservationAlly = actors.some((a) => a.char.path === "preservation");
  if (yanqingActor && yanqingActor.slot.eidolon >= 4) {
    activeBuffs.push({
      id: "_yanqing_e4_pen",
      label: "E4霜厲(氷耐性貫通+12%)",
      sourceSlot: yanqingActor.slotIndex,
      target: "self",
      remainingTurns: 99,
      stacks: 1,
      maxStacks: 1,
      mods: { resPen: 12 },
    });
  }
  const lc23012CdMap = new Map<number, number>(); // slotIndex -> remaining CD turns

  // === #99 白露 動的状態（秘技開幕2T生生・必殺生生2T[既存+1T]・A2過剰治癒HP+10% 2T・E1生生終了時EP+8・E4スキル治癒与ダメ+10%最大3層2T）＆ 時節は居らず(lc_23013) ===
  const bailuActor = actors.find((a) => a.char.id === "bailu");
  const bailuInvigTurns = new Map<number, number>(); // slotIndex -> remaining Invigoration turns
  if (bailuActor) {
    for (const a of actors) {
      bailuInvigTurns.set(a.slotIndex, 2); // 秘技開幕2T「生生」
    }
  }
  const lc23013RecordedHeal = new Map<number, number>(); // healerSlot -> recorded heal
  const lc23013UsedThisTurn = new Set<number>(); // healerSlot used in current turn

  const getRound = (av: number) => (av <= 150 ? 0 : Math.ceil((av - 150) / 100));

  const addDamage = (
    actor: ActorRuntime,
    cat: DamageCategory,
    dmg: number,
    label: string,
    recordTimeline = true,
    buffCount = 0,
  ) => {
    if (dmg <= 0) return;
    const rd = getRound(currentAv);
    actor.totalDamage += dmg;
    actor.roundDamages[rd] = (actor.roundDamages[rd] ?? 0) + dmg;
    actor.breakdown[cat] = (actor.breakdown[cat] ?? 0) + dmg;
    // サフェル：味方が与えた確定ダメージ以外のダメージを動的記録（お得意様12%＋他敵8%の敵数加重平均 × A2 × E1）
    if (cipherActor && cat !== "trueDmg") {
      const n = Math.max(1, settings.enemyCount);
      const baseRate = (0.12 + 0.08 * (n - 1)) / n;
      const e6Extra =
        actor.char.id === "cipher" && cipherActor.slot.eidolon >= 6 && label === "親切なドロス人(追撃)"
          ? 0.16
          : 0;
      cipherRecordedDmg += dmg * (baseRate + e6Extra) * getCipherRecordMult();
    }
    if (recordTimeline) {
      timeline.push({
        av: Number(currentAv.toFixed(1)),
        round: rd,
        actorSlot: actor.slotIndex,
        actorName: actor.char.name,
        actionLabel: label,
        category: cat,
        damage: Math.round(dmg),
        spAfter: sp,
        epAfter: Math.round(actor.ep),
        enemyBroken,
        activeBuffCount: buffCount,
      });
    }
  };

  const applyToughness = (actor: ActorRuntime, toughness: number) => {
    if (toughness <= 0) return;
    const eff = getEffectiveModsAndStats(actor, activeBuffs);
    const effTough = toughness * (1 + eff.breakEff / 100);

    const dealBreakEvent = (isExo: boolean) => {
      breakCount += 1;
      const lcBreakDefIg =
        actor.lc.id === "lc_23027"
          ? 20 + ((32 - 20) * (Math.max(1, Math.min(5, actor.slot.superimpose)) - 1)) / 4
          : 0;
      const defMult = calcDefMult(settings.enemyLevel, (eff.effMods.defIgnore ?? 0) + lcBreakDefIg);
      const resMult = calcResMult(settings.enemyBaseRes, eff.effMods.resPen ?? 0);
      const breakVulnMult = 1 + ((eff.effMods.vuln ?? 0) + (eff.effMods.breakVuln ?? 0)) / 100;
      const breakDmgMult = 1 + (eff.effMods.breakDmgBonus ?? 0) / 100;
      let breakDmg = 0;
      if (hasRevBreakLeader) {
        const revMult = 1 + (eff.effMods.revBreakToughMultBonus ?? 0) / 100;
        const maxToughFactor = 0.5 + settings.enemyToughness / 40;
        const baseFinalMult =
          1 + ((eff.effMods.baseRetroDmg ?? 0) + (eff.effMods.baseRevBreakDmg ?? 0)) / 100;
        const finalDmgMult =
          1 + ((eff.effMods.retroDmg ?? 0) + (eff.effMods.revBreakDmg ?? 0)) / 100;
        const ampMult = 1 + (eff.effMods.finalAmp ?? 0) / 100;
        const critMult = 1 + (Math.min(100, eff.cr) / 100) * (eff.cd / 100);
        const revVulnMult =
          1 + ((eff.effMods.vuln ?? 0) + (eff.effMods.retroVuln ?? 0) + (eff.effMods.breakVuln ?? 0)) / 100;
        breakDmg =
          1600 *
          revMult *
          maxToughFactor *
          (1 + eff.be / 100) *
          breakDmgMult *
          baseFinalMult *
          finalDmgMult *
          ampMult *
          critMult *
          defMult *
          resMult *
          revVulnMult;
      } else {
        const elemMult = ELEMENT_BREAK_MULT[actor.char.element];
        const maxToughMult = 0.5 + settings.enemyToughness / 120;
        breakDmg =
          BREAK_BASE_DMG_LV80 *
          elemMult *
          maxToughMult *
          (1 + eff.be / 100) *
          breakDmgMult *
          defMult *
          resMult *
          breakVulnMult;
      }
      addDamage(
        actor,
        "break",
        breakDmg,
        isExo ? "雲火昭瑞(疑似撃破)" : hasRevBreakLeader ? "逆撃破(靭性破壊)" : "弱点撃破",
        true,
        eff.buffCount,
      );
      const enemyBaseAv = 10000 / Math.max(50, settings.enemySpd);
      let delayRatio = 0.25;
      if (actor.char.element === "quantum") {
        delayRatio += 0.2 * (1 + eff.be / 100);
      } else if (actor.char.element === "imaginary") {
        delayRatio += 0.3 * (1 + eff.be / 100);
      } else if (actor.char.element === "ice") {
        delayRatio += 0.5;
      }
      enemyNextAv += enemyBaseAv * delayRatio;
      ruanMeiRebreakUsed = false;
      if (ffPhosphorActor && currentAv < ffPhosphorChorusEndAv) {
        addFfPhosphorEmberglow(5); // A2(Selfhood Silhouette): 撃破/逆撃破で残火+1(+精鋭以上+4 = 計+5)
      }
      onEnemyWeaknessBroken();
    };

    if (!enemyBroken) {
      enemyToughness -= effTough;
      if (enemyToughness <= 0) {
        const leftover = Math.abs(enemyToughness);
        enemyToughness = 0;
        enemyBroken = true;
        dealBreakEvent(false);
        // 帰忘の流離人「雲火昭瑞」：初期靭性撃破後、余剰削靭があれば引き続き疑似靭性を削る
        if (fugueActor && fugueExoToughness > 0 && leftover > 0) {
          fugueExoToughness -= leftover;
          if (fugueExoToughness <= 0) {
            fugueExoToughness = 0;
            dealBreakEvent(true);
          }
        }
      }
    } else {
      if (fugueActor && fugueExoToughness > 0) {
        // 撃破状態で疑似靭性「雲火昭瑞」が残っている場合は引き続き削り、0で2回目の弱点撃破発生
        fugueExoToughness -= effTough;
        if (fugueExoToughness <= 0) {
          fugueExoToughness = 0;
          dealBreakEvent(true);
        }
      }
      // ホタル・燐光 終焉の巡唱中：逆靭性（Dreamwardで最大靭性-50%/E6:-70%）が満タンになるたびに逆撃破発動
      if (ffPhosphorActor && currentAv < ffPhosphorChorusEndAv) {
        const threshold = Math.max(
          20,
          settings.enemyToughness * (ffPhosphorActor.slot.eidolon >= 6 ? 0.3 : 0.5),
        );
        ffPhosphorContraToughness += effTough;
        while (ffPhosphorContraToughness >= threshold) {
          ffPhosphorContraToughness -= threshold;
          dealBreakEvent(false);
        }
      }
    }
  };

  const gainEp = (
    actor: ActorRuntime,
    amount: number,
    flat = false,
    fromFeiyinReward = false,
    fromFeiyinOverflow = false,
  ) => {
    if (amount <= 0) return;
    if (actor.char.specialUltStacks) return;
    const mult = flat ? 1 : actor.stats.err / 100;
    const gained = amount * mult;
    // 開拓者・記憶 天賦：味方全体でEP10回復毎にミュリオンチャージ+1%
    if (tbrActor && tbrMemActive && gained > 0) {
      addTbrMemCharge(gained / 10);
    }
    if (actor.char.id === "feiyin") {
      const space = Math.max(0, actor.maxEp - actor.ep);
      const toMain = Math.min(space, gained);
      const toOverflow = Math.max(0, gained - toMain);
      actor.ep += toMain;
      if (!fromFeiyinOverflow && toOverflow > 0) {
        feiyinOverflowEp = Math.min(60, feiyinOverflowEp + toOverflow);
      }
      // 天賦：EP獲得時、同量の「爆笑の褒美」を獲得（超過返還や褒美経由EPは非誘発）
      if (!fromFeiyinReward && !fromFeiyinOverflow) {
        addFeiyinReward(gained, false);
      }
      // 累計EP獲得240ごとに「キツネ先生」追加攻撃発動（1回の加算上限240）
      feiyinEpAccum += Math.min(240, gained);
      if (feiyinEpAccum >= 240 && !inFeiyinKitsune) {
        inFeiyinKitsune = true;
        while (feiyinEpAccum >= 240) {
          feiyinEpAccum -= 240;
          // A4「裁きを下す」：敵に被ダメ+12%(3T)
          applyDynamicBuffs(actor.slotIndex, [
            {
              id: "feiyin_a4_vuln",
              label: "裁きを下す(敵被ダメ+12%)",
              target: "enemy",
              durationTurns: 3,
              mods: { vuln: 12 },
            },
          ]);
          // 敵全体に攻撃力100%物理ダメージ
          const kitsuneAtkSpec: CharacterSkillSpec = {
            label: "キツネ先生(追撃)",
            category: "fua",
            scaleStat: "atk",
            multiplier: 1.0,
            aoe: true,
            toughness: 10,
            epGain: 0,
            spDelta: 0,
          };
          const kAtk = calcSkillDamage({
            actor,
            spec: kitsuneAtkSpec,
            settings,
            enemyBroken,
            activeBuffs,
          });
          addDamage(actor, "fua", kAtk.mainDmg, kitsuneAtkSpec.label, true, kAtk.buffCount);
          if (kAtk.trueDmg > 0) addDamage(actor, "trueDmg", kAtk.trueDmg, "キツネ先生(確定)", false, kAtk.buffCount);
          // 褒美所持時：敵全体に25%物理愉悦ダメージ
          const curReward = laughRewards[actor.slotIndex] ?? 0;
          if (curReward > 0) {
            const kElatSpec: CharacterSkillSpec = {
              label: "キツネ先生(愉悦)",
              category: "elation",
              scaleStat: "elation",
              multiplier: 0.25,
              aoe: true,
              toughness: 0,
              epGain: 0,
              spDelta: 0,
            };
            const kElat = calcSkillDamage({
              actor,
              spec: kElatSpec,
              settings,
              enemyBroken,
              activeBuffs,
              laughCount: curReward,
            });
            addDamage(actor, "elation", kElat.mainDmg, kElatSpec.label, false, kElat.buffCount);
          }
          // 緋英のEPを10回復
          actor.ep = Math.min(actor.maxEp, actor.ep + 10);
          addFeiyinReward(10, false);
          // E1：キツネ先生攻撃後に愉悦スキルを1回追加発動
          if (actor.slot.eidolon >= 1) {
            applyBloomingSeasonVuln(actor);
            const e1ElatSpec: CharacterSkillSpec = {
              label: "薄紅・不興なれば斬る(E1)",
              category: "elation",
              scaleStat: "elation",
              multiplier: 1.1,
              aoe: true,
              toughness: 10,
              epGain: 0,
              spDelta: 0,
            };
            const e1Res = calcSkillDamage({
              actor,
              spec: e1ElatSpec,
              settings,
              enemyBroken,
              activeBuffs,
              laughCount: Math.max(1, laughRewards[actor.slotIndex] ?? 0),
            });
            addDamage(actor, "elation", e1Res.mainDmg, e1ElatSpec.label, true, e1Res.buffCount);
            addFeiyinReward(15, true); // 愉悦スキル+5 & E1+10
          }
        }
        inFeiyinKitsune = false;
      }
      return;
    }
    if (actor.char.id === "saber") {
      const space = Math.max(0, actor.maxEp - actor.ep);
      const toMain = Math.min(space, gained);
      const toOver = Math.max(0, gained - toMain);
      actor.ep += toMain;
      if (!fromFeiyinOverflow && toOver > 0) {
        const overCap = actor.slot.eidolon >= 6 ? 200 : 120;
        saberOverflowEp = Math.min(overCap, saberOverflowEp + toOver);
      }
      checkSaberManaBurstTrigger();
      return;
    }
    actor.ep = Math.min(actor.maxEp, actor.ep + gained);
  };

  const executeSkill = (
    actor: ActorRuntime,
    specInput: CharacterSkillSpec,
    isFromAllyTrigger = false,
  ) => {
    let spec = specInput;
    // 不死途 A6「長の狼」：不死途がフィールドにいる時、味方全体の追加攻撃の会心ダメージ+80%
    const isYunliIntuit = actor.char.id === "yunli" && spec.category === "ultimate" && spec.label.includes("看破");
    const isTopazBasicFua = actor.char.id === "topaz" && spec.category === "basic";
    const isFuaTreat =
      spec.category === "fua" ||
      (actor.char.id === "moze" && spec.category === "ultimate") ||
      (actor.char.id === "feixiao" && spec.category === "ultimate") ||
      isYunliIntuit ||
      isTopazBasicFua;
    if (fushitoActor && isFuaTreat) {
      spec = { ...spec, extraCd: (spec.extraCd ?? 0) + 80 };
    }
    // 雲璃「看破・斬／滅」は必殺技かつ追加攻撃の両扱い：追加攻撃与ダメバフ（夕日に舞う「炎舞」等）も加算
    if (isYunliIntuit) {
      const fuaCatBonus = getEffectiveModsAndStats(actor, activeBuffs).effMods.categoryDmgBonus?.fua ?? 0;
      if (fuaCatBonus > 0) {
        spec = { ...spec, extraDmgPct: (spec.extraDmgPct ?? 0) + fuaCatBonus };
      }
    }
    // モゼ：E4必殺発動時与ダメ+30%(2T)、「獲物」中A6被追撃ダメ+25%(被ダメ枠)＆E2味方CD+40%
    if (actor.char.id === "moze" && spec.category === "ultimate" && actor.slot.eidolon >= 4) {
      applyDynamicBuffs(actor.slotIndex, [
        { id: "moze_e4_dmg", label: "E4隠密(与ダメ+30%)", target: "self", durationTurns: 2, mods: { dmgBonus: 30 } },
      ]);
    }
    if (mozeActor && mozePreyCharge > 0) {
      if (isFuaTreat) {
        spec = { ...spec, extraVuln: (spec.extraVuln ?? 0) + 25 };
      }
      if (mozeActor.slot.eidolon >= 2) {
        spec = { ...spec, extraCd: (spec.extraCd ?? 0) + 40 };
      }
    }
    // 椒丘 結界展開中：敵の受ける必殺技ダメージ+15%（被ダメ枠）
    if (jiaoqiuActor && jiaoqiuZoneTurns > 0 && spec.category === "ultimate") {
      spec = { ...spec, extraVuln: (spec.extraVuln ?? 0) + 15 };
    }
    // 三月なのか・巡狩：サポート系師匠の時、通常攻撃の削靭値+100%
    if (actor.char.id === "march7th_hunt" && spec.category === "basic" && m7HuntMasterSlot >= 0 && !isM7MasterDmgPath()) {
      spec = { ...spec, toughness: spec.toughness * 2 };
    }
      // されど希望の銘は無価 (lc_23028)：CD120%超過20%ごと追撃与ダメ+12%(S5:20%、最大4層)、2T追撃・必殺防御無視+20%(S5:36%)
    if (actor.lc.id === "lc_23028") {
      const s = Math.max(1, Math.min(5, actor.slot.superimpose));
      if (isFuaTreat) {
        const curCd = getEffectiveModsAndStats(actor, activeBuffs).cd;
        const stacks = Math.min(4, Math.floor(Math.max(0, curCd - 120) / 20));
        if (stacks > 0) {
          const perStack = 12 + ((20 - 12) * (s - 1)) / 4;
          spec = { ...spec, extraDmgPct: (spec.extraDmgPct ?? 0) + stacks * perStack };
        }
      }
      if (
        (isFuaTreat || spec.category === "ultimate") &&
        activeBuffs.some((b) => b.id === "lc_23028_def" && b.sourceSlot === actor.slotIndex)
      ) {
        const defIg = 20 + ((36 - 20) * (s - 1)) / 4;
        spec = { ...spec, extraDefIgnore: (spec.extraDefIgnore ?? 0) + defIg };
      }
    }
    // ホタル：A6(ATK→BE動的更新)、完全燃焼中の強化通常/強化スキル(撃破効率+50%/E6:+100%、被撃破+20%、A4超撃破35/50%、E1防御無視15%、強化スキルBE倍率)
    let addedFireflyTmpBuff = false;
    let addedWhereaboutsTmpBuff = false;
    if (actor.char.id === "firefly") {
      syncFireflyA6Be();
      if (currentAv >= fireflyCombustionEndAv) {
        syncFireflyCombustionBuff(false);
      }
      if (spec.category === "enhancedBasic" || spec.category === "enhancedSkill") {
        const curBe = getEffectiveModsAndStats(actor, activeBuffs).be;
        // Ver.4.2強化版A4「βモジュール-自己制限装甲」：BE150%/300%以上で超撃破100%/150%
        const a4Sb = curBe >= 300 ? 150 : curBe >= 150 ? 100 : 0;
        spec = {
          ...spec,
          ...(spec.category === "enhancedSkill"
            ? {
                multiplier: 2.0 + 0.2 * (Math.min(360, curBe) / 100),
                extraDefIgnore: (spec.extraDefIgnore ?? 0) + (actor.slot.eidolon >= 1 ? 15 : 0),
              }
            : {}),
          superBreakBonus: (spec.superBreakBonus ?? 0) + a4Sb,
        };
        activeBuffs.push({
          id: "_firefly_enh_atk_tmp",
          label: "完全燃焼強化攻撃",
          sourceSlot: actor.slotIndex,
          target: "self",
          remainingTurns: 99,
          stacks: 1,
          maxStacks: 1,
          mods: {
            breakEff: 50 + (actor.slot.eidolon >= 6 ? 50 : 0),
            breakVuln: 20,
          },
        });
        addedFireflyTmpBuff = true;
      }
    }
    // 夢が帰り着く場所 (whereabouts_should_dreams_rest)：敗走中の装備者限定で被弱点撃破ダメ+24%(S5:40%)
    if (fireflyLcRoutTurns > 0 && actor.slotIndex === fireflyLcRoutOwnerSlot) {
      activeBuffs.push({
        id: "_lc_whereabouts_rout_tmp",
        label: `敗走(被撃破+${fireflyLcRoutVuln}%)`,
        sourceSlot: actor.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { breakVuln: fireflyLcRoutVuln },
      });
      addedWhereaboutsTmpBuff = true;
    }
    // ブートヒル(強化V1)：A2更新、E1防御無視20%、九死の決闘(被ダメ+30%/E4:+42%)、強化通常ポケット削靭+50%/層、終焉・逆撃破モード変換
    if (actor.char.id === "boothill") {
      syncBoothillA2();
      syncSecondLifeLcSpd();
      if (spec.category === "enhancedBasic" && spec.spDelta < 0) {
        boothillDuelTurns = 2;
      }
      if (actor.slot.eidolon >= 1) {
        spec = { ...spec, extraDefIgnore: (spec.extraDefIgnore ?? 0) + 20 };
      }
      if (boothillDuelTurns > 0) {
        spec = {
          ...spec,
          extraVuln: (spec.extraVuln ?? 0) + 30 + (actor.slot.eidolon >= 4 ? 12 : 0),
        };
      }
      if (spec.category === "enhancedBasic" && boothillPocket > 0) {
        spec = { ...spec, toughness: spec.toughness * (1 + 0.5 * boothillPocket) };
      }
      if (hasFinalityParty) {
        if (spec.category === "enhancedBasic") {
          spec = { ...spec, scaleStat: "reverseBreak", multiplier: 2.2 };
        } else if (spec.category === "ultimate") {
          spec = { ...spec, scaleStat: "reverseBreak", multiplier: 2.0 };
        }
      }
    }
    // ロビン A4「アドリブの装飾曲」：協奏中のみ味方全体の追加攻撃CD+25%
    if (robinActor && currentAv < robinConcertoEndAv && isFuaTreat) {
      spec = { ...spec, extraCd: (spec.extraCd ?? 0) + 25 };
    }
    // 開拓者・調和 E6：戦闘スキルヒット数+2（5→7ヒット：倍率350%/削靭50/EP42）
    if (actor.char.id === "trailblazer_harmony" && spec.category === "skill" && actor.slot.eidolon >= 6) {
      spec = { ...spec, multiplier: 3.5, toughness: 50, epGain: 42 };
    }
    // 流れ逝く岸を歩いて (along_the_passing_shore)：攻撃命中時1T「泡影」デバフ付与＆与ダメ+24~40%+必殺追加+24~40%
    const isAcheronUltTreat =
      spec.category === "ultimate" ||
      (actor.char.id === "acheron" &&
        actor.slot.eidolon >= 6 &&
        (spec.category === "basic" || spec.category === "skill")) ||
      (actor.char.id === "acheron" && spec.label === "奇縁星魂(追撃)");
    if (actor.lc.id === "along_the_passing_shore" && spec.multiplier > 0 && spec.category !== "technique") {
      applyDynamicBuffs(actor.slotIndex, [
        { id: "lc_passing_shore_mirage", label: "泡影", target: "enemy", durationTurns: 1, mods: {} },
      ]);
      const s = Math.max(1, Math.min(5, actor.slot.superimpose));
      const bonus = 24 + ((40 - 24) * (s - 1)) / 4;
      spec = {
        ...spec,
        extraDmgPct: (spec.extraDmgPct ?? 0) + bonus + (isAcheronUltTreat ? bonus : 0),
      };
    }
    // 黄泉 E4：敵の必殺技被ダメージ+8%（被ダメ枠）
    if (acheronActor && acheronActor.slot.eidolon >= 4 && isAcheronUltTreat) {
      spec = { ...spec, extraVuln: (spec.extraVuln ?? 0) + 8 };
    }
    // 黄泉：A4奈落独立倍率(1.15/1.60)、E1デバフ敵CR+18%、必殺天賦全耐性貫通20%＆A6雷心90%(3T)、E6必殺扱い耐性貫通20%
    if (actor.char.id === "acheron") {
      if (spec.category === "basic" || spec.category === "skill" || spec.category === "ultimate") {
        spec = { ...spec, multiplier: spec.multiplier * getAcheronAbyssMult() };
      }
      if (actor.slot.eidolon >= 1 && activeBuffs.some((b) => b.target === "enemy")) {
        spec = { ...spec, extraCr: (spec.extraCr ?? 0) + 18 };
      }
      if (spec.category === "ultimate") {
        if (spec.label === "残夢染める繚乱の一太刀") {
          acheronInUlt = true;
          const hadA6 = activeBuffs.some((b) => b.id === "acheron_a6_dmg");
          if (!hadA6) {
            // 初回必殺は1〜4段で30%→60%→90%→90%と段階上昇（平均67.5%）、終了後に3層(+90%)を3T継続
            spec = { ...spec, extraDmgPct: (spec.extraDmgPct ?? 0) + 67.5 };
          }
        }
        spec = { ...spec, extraResPen: (spec.extraResPen ?? 0) + 20 };
      }
      if (actor.slot.eidolon >= 6 && isAcheronUltTreat) {
        spec = { ...spec, extraResPen: (spec.extraResPen ?? 0) + 20 };
      }
    }
    // ミーシャ：A6凍結敵CD+30%、必殺蓄積段数(上限10+E1敵数最大5)・E2防御-16%(3T)・E4各段+6%・E6与ダメ+30%(2T)
    if (actor.char.id === "misha") {
      if (mishaFrozenTurns > 0) {
        spec = { ...spec, extraCd: (spec.extraCd ?? 0) + 30 };
      }
      if (spec.category === "ultimate") {
        if (actor.slot.eidolon >= 2) {
          applyDynamicBuffs(actor.slotIndex, [
            { id: "misha_e2_def", label: "E2(敵防御-16%)", target: "enemy", durationTurns: 3, mods: { defIgnore: 16 } },
          ]);
        }
        if (actor.slot.eidolon >= 6) {
          applyDynamicBuffs(actor.slotIndex, [
            { id: "misha_e6_dmg", label: "E6(与ダメ+30%)", target: "self", durationTurns: 2, mods: { dmgBonus: 30 } },
          ]);
          mishaE6NextSkillSp = true;
        }
        const hits = mishaUltHits + (actor.slot.eidolon >= 1 ? Math.min(5, Math.max(1, settings.enemyCount)) : 0);
        const perHit = actor.slot.eidolon >= 4 ? 0.66 : 0.6;
        mishaUltHits = 3;
        mishaFrozenTurns = 1;
        spec = {
          ...spec,
          label: `ち…遅刻する！(${hits}段)`,
          multiplier: hits * perHit,
          toughness: 10 + 5 * Math.max(0, hits - 1),
        };
      }
    }
    // 純粋なる思惟の洗礼 (lc_23020)：敵デバフ最大3層×CD+8~12%、必殺攻撃時2T論弁(与ダメ+36~60%＆追撃防御無視24~40%)
    if (actor.lc.id === "lc_23020") {
      const s = Math.max(1, Math.min(5, actor.slot.superimpose));
      const dbStacks = Math.min(3, getEnemyDebuffCount());
      if (dbStacks > 0) {
        const cdPer = 8 + ((12 - 8) * (s - 1)) / 4;
        spec = { ...spec, extraCd: (spec.extraCd ?? 0) + dbStacks * cdPer };
      }
      if (spec.category === "ultimate" && spec.multiplier > 0) {
        const dmgB = 36 + ((60 - 36) * (s - 1)) / 4;
        applyDynamicBuffs(actor.slotIndex, [
          { id: "lc_23020_disputation", label: `論弁(与ダメ+${dmgB}%/追撃防御無視)`, target: "self", durationTurns: 2, mods: { dmgBonus: dmgB } },
        ]);
      }
      if (
        isFuaTreat &&
        activeBuffs.some((b) => b.id === "lc_23020_disputation" && b.sourceSlot === actor.slotIndex)
      ) {
        const defIg = 24 + ((40 - 24) * (s - 1)) / 4;
        spec = { ...spec, extraDefIgnore: (spec.extraDefIgnore ?? 0) + defIg };
      }
    }
    // Dr.レイシオ A6「推論」：敵デバフ3個以上でデバフ1つにつき与ダメ+10%(最大50%)
    if (actor.char.id === "dr_ratio") {
      const db = getEnemyDebuffCount();
      if (db >= 3) {
        spec = { ...spec, extraDmgPct: (spec.extraDmgPct ?? 0) + Math.min(50, db * 10) };
      }
    }
    // 雪衣：A2 BE→与ダメ更新、必殺E4 BE+40%(2T)＆削靭与ダメ最大+60%＆A4残り靭性50%以上+10%
    if (actor.char.id === "xueyi") {
      if (spec.category === "ultimate" && actor.slot.eidolon >= 4) {
        applyDynamicBuffs(actor.slotIndex, [
          { id: "xueyi_e4_be", label: "E4(BE+40%)", target: "self", durationTurns: 2, mods: { be: 40 } },
        ]);
      }
      syncXueyiA2Dmg();
      if (spec.category === "ultimate") {
        const xEff = getEffectiveModsAndStats(actor, activeBuffs);
        const effTough = spec.toughness * (1 + xEff.breakEff / 100);
        const dealtTough = enemyBroken ? 0 : Math.min(enemyToughness, effTough);
        const ultToughDmg = Math.min(60, (dealtTough / 40) * 60);
        const a4Bonus = !enemyBroken && enemyToughness >= settings.enemyToughness * 0.5 ? 10 : 0;
        spec = { ...spec, extraDmgPct: (spec.extraDmgPct ?? 0) + ultToughDmg + a4Bonus };
      }
    }
    // ルアン・メェイ E2：敵弱点撃破状態に連動して味方ATK+40%同期
    if (ruanMeiActor && ruanMeiActor.slot.eidolon >= 2) {
      syncRuanMeiE2Broken();
    }
    // トパーズ＆カブ：負債証明(被追撃+50%)、E1強制執行(追撃CD+25%×層数)、A4(+15%)、A2通常追撃与ダメ加算、スキル必殺強化適用
    if (topazActor && isFuaTreat) {
      spec = {
        ...spec,
        extraVuln: (spec.extraVuln ?? 0) + 50,
        extraCd: (spec.extraCd ?? 0) + topazE1Stacks * 25,
      };
    }
    if (actor.char.id === "topaz") {
      spec = { ...spec, extraDmgPct: (spec.extraDmgPct ?? 0) + 15 }; // A4 金融不安
      if (isTopazBasicFua) {
        const fuaCatBonus = getEffectiveModsAndStats(actor, activeBuffs).effMods.categoryDmgBonus?.fua ?? 0;
        if (fuaCatBonus > 0) {
          spec = { ...spec, extraDmgPct: (spec.extraDmgPct ?? 0) + fuaCatBonus };
        }
      }
      if (spec.label === "支払困難？" && topazWindfallLeft > 0) {
        spec = {
          ...spec,
          label: "支払困難？(心躍る上昇幅！)",
          multiplier: spec.multiplier + 1.5,
          extraCd: (spec.extraCd ?? 0) + 25,
          extraResPen: (spec.extraResPen ?? 0) + (actor.slot.eidolon >= 6 ? 10 : 0),
        };
      }
    }
    // その一刻、目に焼き付けて (lc_23018)：必殺発動時、最大EP(上限180)×0.36%(S5:0.60%)の必殺与ダメ加算
    if (actor.lc.id === "lc_23018" && spec.category === "ultimate") {
      const s = Math.max(1, Math.min(5, actor.slot.superimpose));
      const perEp = 0.36 + ((0.6 - 0.36) * (s - 1)) / 4;
      const bonus = Math.min(180, actor.maxEp) * perEp;
      spec = { ...spec, extraDmgPct: (spec.extraDmgPct ?? 0) + bonus };
    }
    // アルジェンティ：A6後半与ダメ+15%、必殺E2敵3体以上ATK+40%(1T)＆E6防御無視30%
    if (actor.char.id === "argenti") {
      if (currentAv >= settings.totalAv * 0.5) {
        spec = { ...spec, extraDmgPct: (spec.extraDmgPct ?? 0) + 15 };
      }
      if (spec.category === "ultimate") {
        if (actor.slot.eidolon >= 2 && settings.enemyCount >= 3 && spec.label === "「我」が授けし至上の勲章") {
          applyDynamicBuffs(actor.slotIndex, [
            { id: "argenti_e2_atk", label: "E2(ATK+40%)", target: "self", durationTurns: 1, mods: { atkPct: 40 } },
          ]);
        }
        if (actor.slot.eidolon >= 6) {
          spec = { ...spec, extraDefIgnore: (spec.extraDefIgnore ?? 0) + 30 };
        }
      }
    }
    // 桂乃芬 A6「裸足踏刀」：燃焼状態の敵に対して与ダメ+20%
    if (actor.char.id === "guinaifen" && (guinaifenBurnTurns > 0 || jiaoqiuAshenStacks > 0)) {
      spec = { ...spec, extraDmgPct: (spec.extraDmgPct ?? 0) + 20 };
    }
    // 鏡流（強化後）：転魄中攻撃で他味方HP5%消費（月光/月蝕/蕾連動）、E1 1T CD+36%、E2次強化スキル+80%、A6防御無視25%
    if (actor.char.id === "jingliu") {
      if (
        jlTransmigration &&
        spec.multiplier > 0 &&
        (spec.category === "enhancedSkill" || spec.category === "ultimate")
      ) {
        let totalDrained = 0;
        let drainedCount = 0;
        for (const other of actors) {
          if (other.slotIndex === actor.slotIndex) continue;
          const drain = other.stats.hp * 0.05;
          totalDrained += drain;
          drainedCount += 1;
          if (other.char.id === "mydei") addMydeiCharge(5);
        }
        if (castoriceActor && totalDrained > 0) applyCastoriceHpLossReaction(totalDrained);
        onAllyHpLossForJingliuAndLc(drainedCount, actor.slotIndex);
      }
      if (actor.slot.eidolon >= 1 && (spec.category === "enhancedSkill" || spec.category === "ultimate")) {
        applyDynamicBuffs(actor.slotIndex, [
          { id: "jl_e1_cd", label: "E1(CD+36%)", target: "self", durationTurns: 1, mods: { cd: 36 } },
        ]);
      }
      if (spec.category === "enhancedSkill" && jlE2NextSkillDmg) {
        jlE2NextSkillDmg = false;
        spec = { ...spec, extraDmgPct: (spec.extraDmgPct ?? 0) + 80 };
      }
      if (jlA6DefIgnoreNext && spec.multiplier > 0) {
        jlA6DefIgnoreNext = false;
        spec = { ...spec, extraDefIgnore: (spec.extraDefIgnore ?? 0) + 25 };
      }
    }
    // この身は剣なり (lc_23014)：月蝕1層毎与ダメ+14~24%(最大3層=+42~72%)＆3層で防御無視+12~20%
    if (actor.lc.id === "lc_23014" && spec.multiplier > 0 && spec.category !== "technique") {
      const st = swordEclipseStacks[actor.slotIndex];
      if (st > 0) {
        const s = Math.max(1, Math.min(5, actor.slot.superimpose));
        const dmgPer = 14 + ((24 - 14) * (s - 1)) / 4;
        const defIg = st >= 3 ? 12 + ((20 - 12) * (s - 1)) / 4 : 0;
        spec = {
          ...spec,
          extraDmgPct: (spec.extraDmgPct ?? 0) + st * dmgPer,
          extraDefIgnore: (spec.extraDefIgnore ?? 0) + defIg,
        };
      }
    }
    // 符玄 E6：窮観の陣中に蓄積した味方累計失HP(上限：符玄HP×120%)の200%分を必殺倍率に加算
    if (actor.char.id === "fu_xuan" && spec.category === "ultimate" && actor.slot.eidolon >= 6 && fxE6LostHp > 0) {
      const fxHp = Math.max(1, getEffectiveModsAndStats(actor, activeBuffs).hp);
      const extraMult = (fxE6LostHp * 2.0) / fxHp;
      fxE6LostHp = 0;
      spec = { ...spec, multiplier: spec.multiplier + extraMult };
    }
    // ルカ E1：裂創状態の敵へ行動時、2T与ダメ+15%
    if (actor.char.id === "luka" && actor.slot.eidolon >= 1 && lukaBleedTurns > 0) {
      applyDynamicBuffs(actor.slotIndex, [
        { id: "luka_e1_dmg", label: "E1(与ダメ+15%)", target: "self", durationTurns: 2, mods: { dmgBonus: 15 } },
      ]);
    }
    // 着かない彼岸 (lc_23009)：被弾/HP消費後の次攻撃与ダメ+24~40%
    if (actor.lc.id === "lc_23009" && unreachableSideBuff[actor.slotIndex] && spec.multiplier > 0 && spec.category !== "technique") {
      const s = Math.max(1, Math.min(5, actor.slot.superimpose));
      const dmgB = 24 + ((40 - 24) * (s - 1)) / 4;
      spec = { ...spec, extraDmgPct: (spec.extraDmgPct ?? 0) + dmgB };
    }
    // 刃（強化後）：秘技/スキル/強化通常HP消費＆必殺失HP加算＆E1単体失HP150%加算
    if (actor.char.id === "blade") {
      if (spec.category === "technique") {
        addBladeHpLoss(0.2, true);
      } else if (spec.category === "enhancedBasic") {
        if (spec.spDelta < 0) {
          bladeHellscapeTurns = 3;
          syncBladeBuffs();
          addBladeHpLoss(0.3, true);
        }
        addBladeHpLoss(0.1, true);
        if (actor.slot.eidolon >= 1 && bladeLostHpRatio > 0) {
          const baseMain = spec.multiplier;
          const newMain = baseMain + bladeLostHpRatio * 1.5;
          spec = { ...spec, multiplier: newMain, blastRatio: (baseMain * (spec.blastRatio ?? 0.4)) / newMain };
        }
      } else if (spec.category === "ultimate") {
        if (actor.slot.eidolon >= 4 && bladeE4Stacks < 2) {
          bladeE4Stacks += 1;
          syncBladeBuffs();
        }
        const mainMult = 1.5 + bladeLostHpRatio * (1.2 + (actor.slot.eidolon >= 1 ? 1.5 : 0));
        const adjMult = 0.6 + bladeLostHpRatio * 0.6;
        spec = { ...spec, multiplier: mainMult, blastRatio: adjMult / mainMult };
      }
    }
    // 御空：天賦通常+80%/削靭2倍(1T CD)、必殺時E6鳴弦+1＆CR+28%/CD+65%付与
    if (actor.char.id === "yukong") {
      if (spec.category === "basic" && !yukongTalentCd) {
        yukongTalentCd = true;
        spec = { ...spec, multiplier: spec.multiplier + 0.8, toughness: spec.toughness * 2 };
      } else if (spec.category === "ultimate") {
        if (actor.slot.eidolon >= 6) {
          yukongRoaringStacks = Math.min(2, yukongRoaringStacks + 1);
        }
        if (yukongRoaringStacks > 0) {
          yukongUltCritActive = true;
        }
        yukongE2Triggered.clear();
        syncYukongBuffs();
      }
    }
    // 銀狼（強化後）：スキル耐性デバフ・必殺全体防御-45%・A6攻撃力同期・E6デバフ数与ダメ・埋め込み弱点属性耐性-20%
    if (swActor) {
      if (actor.char.id === "silver_wolf") {
        syncSwA6Atk();
        if (spec.category === "skill") {
          const leadElem = actors[0]?.char.element ?? actor.char.element;
          swImplantedElem = leadElem;
          applyDynamicBuffs(actor.slotIndex, [
            { id: "sw_skill_weak_res", label: `弱点埋め込み(${leadElem}耐性-20%)`, target: "enemy", durationTurns: 3, mods: {} },
            { id: "sw_skill_all_res", label: "変更を許可(全耐性-13%)", target: "enemy", durationTurns: 2, mods: { resPen: 13 } },
          ]);
        } else if (spec.category === "ultimate") {
          applyDynamicBuffs(actor.slotIndex, [
            { id: "sw_ult_def", label: "BAN(防御-45%)", target: "enemy", durationTurns: 3, mods: { defIgnore: 45 } },
          ]);
        }
        if (actor.slot.eidolon >= 6 && spec.multiplier > 0) {
          const swDb = Math.min(5, getEnemyDebuffCount());
          if (swDb > 0) {
            spec = { ...spec, extraDmgPct: (spec.extraDmgPct ?? 0) + swDb * 20 };
          }
        }
      }
      if (
        spec.multiplier > 0 &&
        swImplantedElem &&
        actor.char.element === swImplantedElem &&
        activeBuffs.some((b) => b.id === "sw_skill_weak_res")
      ) {
        spec = { ...spec, extraResPen: (spec.extraResPen ?? 0) + 20 };
      }
    }
    // 光円錐「降りやまぬ雨」(lc_23007)：敵デバフ3つ以上で会心率+12%(S5:20%)
    if (actor.lc.id === "lc_23007" && spec.multiplier > 0 && getEnemyDebuffCount() >= 3) {
      const lcCr = 12 + (actor.slot.superimpose - 1) * 2;
      spec = { ...spec, extraCr: (spec.extraCr ?? 0) + lcCr };
    }
    // 光円錐「夜明け前」(before_dawn)：追加攻撃時に「夢身」を消費して与ダメ+48%(S5:80%)
    if (actor.lc.id === "before_dawn" && spec.category === "fua" && beforeDawnSomnus.has(actor.slotIndex)) {
      beforeDawnSomnus.delete(actor.slotIndex);
      const bdFua = 48 + (actor.slot.superimpose - 1) * 8;
      spec = { ...spec, extraDmgPct: (spec.extraDmgPct ?? 0) + bdFua };
    }
    // 開拓者・存護：灼熱意志4層 or 必殺後で強化通常切替、E1防御加算、必殺ATK100%+DEF150%
    if (actor.char.id === "trailblazer_preservation") {
      const eff = getEffectiveModsAndStats(actor, activeBuffs);
      if (spec.category === "basic") {
        const useEnh = tbpFreeEnhancedBasic || tbpMagmaWill >= 4;
        if (useEnh) {
          if (tbpFreeEnhancedBasic) tbpFreeEnhancedBasic = false;
          else tbpMagmaWill -= 4;
          const e1Add = actor.slot.eidolon >= 1 && eff.atk > 0 ? (eff.def * 0.5) / eff.atk : 0;
          spec = {
            ...spec,
            label: "堅氷を貫く烈火(強化)",
            category: "enhancedBasic",
            multiplier: 1.35 + e1Add,
            blastRatio: 0.4,
            toughness: 20,
            epGain: 30,
          };
        } else if (actor.slot.eidolon >= 1 && eff.atk > 0) {
          spec = { ...spec, multiplier: spec.multiplier + (eff.def * 0.25) / eff.atk };
        }
      } else if (spec.category === "ultimate") {
        const atkAdd = eff.def > 0 ? eff.atk / eff.def : 0;
        spec = { ...spec, multiplier: 1.5 + atkAdd };
      }
    }
    // 開拓者・壊滅：必殺単体/拡散最適切替、A6「闘志」メイン与ダメ+25%、E4撃破敵CR+25%
    if (actor.char.id === "trailblazer_destruction" && spec.multiplier > 0) {
      let isA6Target = false;
      if (spec.category === "skill") {
        isA6Target = true;
      } else if (spec.category === "ultimate" && settings.enemyCount >= 2) {
        spec = {
          ...spec,
          label: "全勝・安息ホームラン",
          multiplier: 2.7,
          blastRatio: 0.6,
          toughness: 20,
        };
        isA6Target = true;
      }
      if (isA6Target) {
        const adjCnt = Math.min(2, Math.max(0, settings.enemyCount - 1));
        const br = spec.blastRatio ?? 0;
        const mainShare = 1 / (1 + adjCnt * br);
        spec = { ...spec, extraDmgPct: (spec.extraDmgPct ?? 0) + 25 * mainShare };
      }
      if (actor.slot.eidolon >= 4 && enemyBroken) {
        spec = { ...spec, extraCr: (spec.extraCr ?? 0) + 25 };
      }
    }
    // 丹恒：必殺減速倍率+120%、A6減速通常+40%、天賦風貫通+36%消費、E1前半CR+12%
    if (actor.char.id === "dan_heng" && spec.multiplier > 0) {
      const enemySlowed =
        dh4SlowTurns > 0 ||
        ratioTechSlowTurns > 0 ||
        fireflyLcRoutTurns > 0 ||
        activeBuffs.some((b) => b.target === "enemy" && (b.id === "sw_bug_spd" || b.label.includes("減速") || b.label.includes("速度-")));
      if (spec.category === "ultimate" && enemySlowed) {
        spec = { ...spec, multiplier: spec.multiplier + 1.2 };
      }
      if (spec.category === "basic" && enemySlowed) {
        spec = { ...spec, extraDmgPct: (spec.extraDmgPct ?? 0) + 40 };
      }
      if (dh4TalentReady) {
        dh4TalentReady = false;
        spec = { ...spec, extraResPen: (spec.extraResPen ?? 0) + 36 };
      }
      if (actor.slot.eidolon >= 1 && currentAv <= settings.totalAv * 0.5) {
        spec = { ...spec, extraCr: (spec.extraCr ?? 0) + 12 };
      }
    }
    // セイバー＆報われぬ戴冠：発動時バフ（必殺前ATK+40/80%・天賦与ダメ+60%・スキル前A6 CD+50%）をダメージ計算前に反映
    if (actor.lc.id === "uncrowned_coronation" && spec.category === "ultimate") {
      const s = Math.max(1, Math.min(5, actor.slot.superimpose));
      const atkHalf = 40 + ((80 - 40) * (s - 1)) / 4;
      const isHighEp = actor.maxEp >= 300;
      applyDynamicBuffs(actor.slotIndex, [
        {
          id: `lc_coronation_atk_${actor.slotIndex}`,
          label: `騎士王(ATK+${isHighEp ? atkHalf * 2 : atkHalf}%)`,
          target: "self",
          durationTurns: 2,
          mods: { atkPct: isHighEp ? atkHalf * 2 : atkHalf },
        },
      ]);
    }
    if (actor.char.id === "saber" && spec.category === "skill") {
      applyDynamicBuffs(actor.slotIndex, [
        { id: "saber_a6_cd", label: "星の冠(CD+50%)", target: "self", durationTurns: 2, mods: { cd: 50 } },
      ]);
    }
    if (saberUnit && spec.category === "ultimate") {
      applyDynamicBuffs(saberUnit.slotIndex, [
        { id: "saber_talent_dmg", label: "竜の炉心(与ダメ+60%)", target: "self", durationTurns: 2, mods: { dmgBonus: 60 } },
      ]);
    }
    // 姫子：秘技炎被ダメ+10%、A4燃焼スキル+20%、E2後半与ダメ+15%、E6必殺+2hit×40%
    if (himekoActor && spec.multiplier > 0) {
      if (actor.char.element === "fire" && activeBuffs.some((b) => b.id === "himeko_tech_fire_vuln")) {
        spec = { ...spec, extraVuln: (spec.extraVuln ?? 0) + 10 };
      }
      if (actor.char.id === "himeko") {
        if (spec.category === "skill") {
          const enemyBurned =
            himekoBurnTurns > 0 ||
            activeBuffs.some((b) => b.target === "enemy" && (b.label.includes("燃焼") || b.id.includes("burn")));
          if (enemyBurned) {
            spec = { ...spec, extraDmgPct: (spec.extraDmgPct ?? 0) + 20 };
          }
        }
        if (actor.slot.eidolon >= 2 && currentAv > settings.totalAv * 0.5) {
          spec = { ...spec, extraDmgPct: (spec.extraDmgPct ?? 0) + 15 };
        }
        if (actor.slot.eidolon >= 6 && spec.category === "ultimate") {
          const e6Add = (2.3 * 0.4 * 2) / Math.max(1, settings.enemyCount);
          spec = { ...spec, multiplier: spec.multiplier + e6Add };
        }
      }
    }
    // 光円錐「世界の名を以て」(in_the_name_of_the_world)：デバフ敵与ダメ+24%(S5:40%)、スキル時ATK+24%(S5:40%)＆EHR+18%(S5:30%)
    let lcWeltSkillTempAdded = false;
    if (actor.lc.id === "in_the_name_of_the_world" && spec.multiplier > 0) {
      const s = actor.slot.superimpose;
      if (getEnemyDebuffCount() > 0) {
        const lcDmg = 24 + (s - 1) * 4;
        spec = { ...spec, extraDmgPct: (spec.extraDmgPct ?? 0) + lcDmg };
      }
      if (spec.category === "skill") {
        const lcAtk = 24 + (s - 1) * 4;
        const lcEhr = 18 + (s - 1) * 3;
        activeBuffs.push({
          id: "_lc_welt_skill_tmp",
          label: "世界の名を以て(スキルATK/EHR)",
          sourceSlot: actor.slotIndex,
          target: "self",
          remainingTurns: 1,
          stacks: 1,
          maxStacks: 1,
          mods: { atkPct: lcAtk, ehr: lcEhr },
        });
        lcWeltSkillTempAdded = true;
      }
    }
    // ヴェルト（強化後）：A6攻撃力同期、A2無重力攻撃者与ダメ累積(+10%/層・最大10層)、E6減速敵スキル/必殺CR+30%/CD+60%
    if (weltActor && spec.multiplier > 0 && spec.category !== "technique") {
      if (weltZeroGravTurns > 0) {
        applyDynamicBuffs(actor.slotIndex, [
          {
            id: `welt_a2_dmg_${actor.slotIndex}`,
            label: "懲戒(無重力与ダメ+10%/層)",
            target: "self",
            durationTurns: 2,
            maxStacks: 10,
            mods: { dmgBonus: 10 },
          },
        ]);
      }
      if (actor.char.id === "welt") {
        if (spec.category === "ultimate") {
          weltImprisonTurns = 1;
          weltZeroGravTurns = 2;
          weltZeroGravDelayCount = 0;
          applyDynamicBuffs(actor.slotIndex, [
            { id: "welt_imprison", label: "疑似ブラックホール(禁錮)", target: "enemy", durationTurns: 1, mods: {} },
            {
              id: "welt_zero_grav",
              label: actor.slot.eidolon >= 4 ? "無重力(防御-40%/全耐性-30%)" : "無重力(防御-40%)",
              target: "enemy",
              durationTurns: 2,
              mods: { defIgnore: 40, ...(actor.slot.eidolon >= 4 ? { resPen: 30 } : {}) },
            },
          ]);
        }
        syncWeltA6Atk();
        if (actor.slot.eidolon >= 6 && (spec.category === "skill" || spec.category === "ultimate")) {
          const isSlowed =
            weltSlowTurns > 0 ||
            weltImprisonTurns > 0 ||
            weltZeroGravTurns > 0 ||
            dh4SlowTurns > 0 ||
            ratioTechSlowTurns > 0 ||
            fireflyLcRoutTurns > 0 ||
            activeBuffs.some((b) => b.target === "enemy" && (b.id === "sw_bug_spd" || b.label.includes("減速") || b.label.includes("速度-")));
          if (isSlowed) {
            spec = { ...spec, extraCr: (spec.extraCr ?? 0) + 30, extraCd: (spec.extraCd ?? 0) + 60 };
          }
        }
      }
    }
    // アーラン：スキル自傷15%(最低1%)、天賦失ったHP割合×72%与ダメ、E1/E6 HP50%以下条件
    if (actor.char.id === "arlan" && spec.multiplier > 0) {
      if (spec.category === "skill") {
        const beforeHp = arlanHpRatio;
        arlanHpRatio = Math.max(0.01, arlanHpRatio - 0.15);
        const lostFrac = beforeHp - arlanHpRatio;
        if (lostFrac > 0) {
          applyCastoriceHpLossReaction(actor.stats.hp * lostFrac);
        }
      }
      const talentDmg = Math.min(72, (1 - arlanHpRatio) * 72);
      let arlanExtraDmg = talentDmg;
      if (arlanHpRatio <= 0.5) {
        if (actor.slot.eidolon >= 1 && spec.category === "skill") {
          arlanExtraDmg += 10;
        }
        if (actor.slot.eidolon >= 6 && spec.category === "ultimate") {
          arlanExtraDmg += 20;
          spec = { ...spec, blastRatio: 1.0 };
        }
      }
      if (arlanExtraDmg > 0) {
        spec = { ...spec, extraDmgPct: (spec.extraDmgPct ?? 0) + arlanExtraDmg };
      }
    }
    // アスター：E1スキル+1ヒット（6hit 300%/削靭35/EP+36）
    if (actor.char.id === "asta" && spec.category === "skill" && actor.slot.eidolon >= 1) {
      spec = { ...spec, multiplier: 3.0, toughness: 35, epGain: 36 };
    }
    // ヘルタ(★4)：スキルA2+25%/前半+20%、必殺A6凍結+20%
    if (actor.char.id === "herta" && spec.multiplier > 0) {
      if (spec.category === "skill") {
        const hpHighBonus = currentAv <= settings.totalAv * 0.5 ? 20 : 0;
        spec = { ...spec, extraDmgPct: (spec.extraDmgPct ?? 0) + 25 + hpHighBonus };
      } else if (spec.category === "ultimate") {
        const enemyFrozen =
          mishaFrozenTurns > 0 ||
          activeBuffs.some((b) => b.target === "enemy" && (b.label.includes("凍結") || b.id.includes("freeze")));
        if (enemyFrozen) {
          spec = { ...spec, extraDmgPct: (spec.extraDmgPct ?? 0) + 20 };
        }
      }
    }
    // ブローニャ：A2「号令」通常攻撃の会心率100%
    if (actor.char.id === "bronya" && spec.category === "basic") {
      spec = { ...spec, extraCr: (spec.extraCr ?? 0) + 100 };
    }
    // ゼーレ（強化後）：必殺前増幅3T付与、E1(戦闘20%AV以降CR+15%/防御無視20%)
    if (actor.char.id === "seele" && spec.multiplier > 0) {
      if (spec.category === "ultimate") {
        grantSeeleBuffed(actor.slotIndex);
      }
      if (actor.slot.eidolon >= 1 && currentAv >= settings.totalAv * 0.2) {
        spec = {
          ...spec,
          extraCr: (spec.extraCr ?? 0) + 15,
          extraDefIgnore: (spec.extraDefIgnore ?? 0) + 20,
        };
      }
    }
    // 光円錐「夜の帳の中で」(lc_23001)：速度100超過10毎(最大6層)、通常/スキル与ダメ+6~10%/層、必殺CD+12~20%/層
    if (actor.lc.id === "lc_23001" && spec.multiplier > 0) {
      const effMods = getEffectiveModsAndStats(actor, activeBuffs).effMods;
      const curSpd = actor.stats.spd + (effMods.spdFlat ?? 0) + actor.char.base.spd * ((effMods.spdPct ?? 0) / 100);
      const stacks = Math.min(6, Math.max(0, Math.floor((curSpd - 100) / 10)));
      if (stacks > 0) {
        const s = actor.slot.superimpose;
        if (spec.category === "basic" || spec.category === "enhancedBasic" || spec.category === "skill") {
          const perStack = 6 + (s - 1);
          spec = { ...spec, extraDmgPct: (spec.extraDmgPct ?? 0) + stacks * perStack };
        } else if (spec.category === "ultimate") {
          const perStack = 12 + (s - 1) * 2;
          spec = { ...spec, extraCd: (spec.extraCd ?? 0) + stacks * perStack };
        }
      }
    }
    // セーバル：E6感電状態の敵への与ダメ+30%
    if (actor.char.id === "serval" && actor.slot.eidolon >= 6 && spec.multiplier > 0) {
      const hasShock =
        servalShockTurns > 0 ||
        activeBuffs.some((b) => b.target === "enemy" && (b.label.includes("感電") || b.id.includes("shock")));
      if (hasShock) {
        spec = { ...spec, extraDmgPct: (spec.extraDmgPct ?? 0) + 30 };
      }
    }
    // ナターシャ：E6通常攻撃に最大HP40%分の物理ダメージを追加
    if (actor.char.id === "natasha" && actor.slot.eidolon >= 6 && spec.category === "basic") {
      const eff = getEffectiveModsAndStats(actor, activeBuffs);
      if (eff.atk > 0) {
        spec = { ...spec, multiplier: spec.multiplier + (eff.hp * 0.4) / eff.atk };
      }
    }
    // ペラ：必殺ダメージ前に一般解(防御-40% 2T)付与、A2デバフ敵与ダメ+20%、E4氷耐性-12%参照
    if (pelaActor && spec.multiplier > 0) {
      if (actor.char.id === "pela") {
        if (spec.category === "ultimate") {
          applyDynamicBuffs(actor.slotIndex, [
            { id: "pela_ult_def", label: "一般解(防御-40%)", target: "enemy", durationTurns: 2, mods: { defIgnore: 40 } },
          ]);
        }
        if (getEnemyDebuffCount() > 0) {
          spec = { ...spec, extraDmgPct: (spec.extraDmgPct ?? 0) + 20 }; // A2「痛撃」
        }
      }
      if (actor.char.element === "ice" && activeBuffs.some((b) => b.id === "pela_e4_ice_res")) {
        spec = { ...spec, extraResPen: (spec.extraResPen ?? 0) + 12 };
      }
    }
    // クラーラ：スキル「スヴァローグが見てる」反撃の印保持時+120%（計240%、E0消費/E1非消費）
    if (actor.char.id === "clara" && spec.category === "skill" && claraMarkActive) {
      spec = { ...spec, multiplier: spec.multiplier + 1.2 };
      if (actor.slot.eidolon < 1) {
        claraMarkActive = false;
      }
    }
    // サンポ：E1スキル+1ヒット（6hit 336%/削靭35/EP+36）
    if (actor.char.id === "sampo" && spec.category === "skill" && actor.slot.eidolon >= 1) {
      spec = { ...spec, multiplier: 3.36, toughness: 35, epGain: 36 };
    }
    // フック：E1強化スキル与ダメ+20%、E6燃焼敵与ダメ+20%
    if (actor.char.id === "hook" && spec.multiplier > 0) {
      if (actor.slot.eidolon >= 1 && spec.category === "enhancedSkill") {
        spec = { ...spec, extraDmgPct: (spec.extraDmgPct ?? 0) + 20 };
      }
      if (actor.slot.eidolon >= 6) {
        const hasBurn =
          hookBurnTurns > 0 ||
          himekoBurnTurns > 0 ||
          astaBurnTurns > 0 ||
          activeBuffs.some((b) => b.target === "enemy" && (b.label.includes("燃焼") || b.id.includes("burn")));
        if (hasBurn) {
          spec = { ...spec, extraDmgPct: (spec.extraDmgPct ?? 0) + 20 };
        }
      }
    }
    // 青雀：強化通常前の暗カン判定・動的スキル引き(SP消費・A2初回SP+1・A4与ダメ+38%/層・暗カンATK+72%)、E1必殺+10%
    if (actor.char.id === "qingque" && spec.multiplier > 0) {
      if (spec.category === "enhancedBasic") {
        let draws = 0;
        if (qqHiddenHandReady) {
          qqHiddenHandReady = false;
        } else {
          // 暗カン未成立：残りSPに応じて平均2回（SP不足なら可能回数）スキル「海底撈月」を実行
          const wantDraws = 2;
          for (let d = 0; d < wantDraws; d++) {
            if (sp <= 0) break;
            sp -= 1;
            spConsumed += 1;
            draws += 1;
            if (!qqA2FirstSkillUsed) {
              qqA2FirstSkillUsed = true;
              sp = Math.min(maxSp, sp + 1); // A2「争番」初回スキルSP+1
              spGenerated += 1;
              actor.spGenCount += 1;
              checkArcherA6SpGain();
            }
            if (actor.slot.eidolon >= 2) {
              gainEp(actor, 2, false); // E2: 牌2枚引きでEP+2
            }
          }
        }
        qqLastSkillDraws = draws;
        // 暗カンATK+72%を一時適用、スキル層数×38%(28%+A4 10%)を加算
        activeBuffs.push({
          id: "_qq_hidden_hand_atk",
          label: "暗カン(ATK+72%)",
          sourceSlot: actor.slotIndex,
          target: "self",
          remainingTurns: 1,
          stacks: 1,
          maxStacks: 1,
          mods: { atkPct: 72 },
        });
        qqTempAtkAdded = true;
        if (draws > 0) {
          spec = { ...spec, extraDmgPct: (spec.extraDmgPct ?? 0) + draws * 38 };
        }
      } else if (spec.category === "ultimate" && actor.slot.eidolon >= 1) {
        spec = { ...spec, extraDmgPct: (spec.extraDmgPct ?? 0) + 10 };
      }
    }
    // 彦卿：秘技2T(前半50%AV与ダメ+30%)、必殺前1T CR+60%(智剣連心ありならCD+50%)
    if (actor.char.id === "yanqing" && spec.multiplier > 0) {
      if (yanqingTechTurns > 0 && currentAv <= settings.totalAv * 0.5) {
        spec = { ...spec, extraDmgPct: (spec.extraDmgPct ?? 0) + 30 };
      }
      if (spec.category === "ultimate") {
        const hasSoulsteel = activeBuffs.some((b) => b.id === "yanqing_soulsteel");
        applyDynamicBuffs(actor.slotIndex, [
          {
            id: "yanqing_ult_crit",
            label: hasSoulsteel ? "快雨に戯れる燕(CR+60%/CD+50%)" : "快雨に戯れる燕(CR+60%)",
            target: "self",
            durationTurns: 1,
            mods: { cr: 60, ...(hasSoulsteel ? { cd: 50 } : {}) },
          },
        ]);
      }
    }
    // 丹恒・飲月：A6(CD+24%)、多段攻撃の天賦「亢心」＆「叱咤」動的加重平均、E6「躍動せし耀鱗」虚数貫通
    if (actor.char.id === "danheng_il" && spec.multiplier > 0 && spec.category !== "technique") {
      const hits = spec.label.includes("躍動せし耀鱗")
        ? 7
        : spec.label === "奇縁星魂(滄海に月沈み)"
          ? 6
          : spec.label.includes("天矢陰")
            ? 5
            : spec.label.includes("瞬華") || spec.category === "ultimate"
              ? 3
              : 2;
      const heartCap = actor.slot.eidolon >= 1 ? 10 : 6;
      const heartPerHit = actor.slot.eidolon >= 1 ? 2 : 1;
      let heartSum = 0;
      let curH = dhilHeartStacks;
      for (let h = 0; h < hits; h++) {
        heartSum += curH * 10;
        curH = Math.min(heartCap, curH + heartPerHit);
      }
      dhilHeartStacks = curH;
      const avgHeartDmg = heartSum / hits;

      let outburstSum = 0;
      let curO = dhilOutburstStacks;
      const gainOutburst = spec.label.includes("躍動せし耀鱗") || spec.label.includes("天矢陰");
      for (let h = 0; h < hits; h++) {
        if (gainOutburst && h >= 3) {
          curO = Math.min(4, curO + 1);
        }
        outburstSum += curO * 12;
      }
      if (gainOutburst) {
        dhilOutburstStacks = curO;
        dhilOutburstCarryTurns = actor.slot.eidolon >= 4 ? 2 : 1;
      }
      const avgOutburstCd = outburstSum / hits;
      let e6Res = 0;
      if (spec.label.includes("躍動せし耀鱗") && dhilE6ResStacks > 0) {
        e6Res = dhilE6ResStacks * 20;
        dhilE6ResStacks = 0;
      }
      spec = {
        ...spec,
        extraDmgPct: (spec.extraDmgPct ?? 0) + avgHeartDmg,
        extraCd: (spec.extraCd ?? 0) + 24 + avgOutburstCd,
        extraResPen: (spec.extraResPen ?? 0) + e6Res,
      };
    }
    if (fushitoActor && fushitoActor.slot.eidolon >= 1) {
      syncFushitoDynamicBuffs();
    }

    // 霊砂 E1：弱点撃破状態の敵に対して防御力-20%
    if (lingshaActor && lingshaActor.slot.eidolon >= 1 && enemyBroken) {
      spec = { ...spec, extraDefIgnore: (spec.extraDefIgnore ?? 0) + 20 };
    }
    // 飛霄：A4(追撃/必殺CD+36%)、必殺(未撃破削靭効率+100%・E1独立×1.307・E6耐性貫通+20%)、E6天賦追撃(必殺扱い耐性貫通+20%)
    const isFeixiaoE6TalentFua =
      actor.char.id === "feixiao" &&
      actor.slot.eidolon >= 6 &&
      spec.category === "fua" &&
      spec.label.includes("飛霄天賦");
    if (actor.char.id === "feixiao") {
      if (spec.category === "fua" || spec.category === "ultimate") {
        spec = { ...spec, extraCd: (spec.extraCd ?? 0) + 36 };
      }
      if (spec.category === "ultimate") {
        const e1Mult = actor.slot.eidolon >= 1 ? 1.307 : 1.0;
        spec = {
          ...spec,
          multiplier: spec.multiplier * e1Mult,
          toughness: enemyBroken ? spec.toughness : spec.toughness * 2,
          extraResPen: (spec.extraResPen ?? 0) + (actor.slot.eidolon >= 6 ? 20 : 0),
        };
      } else if (isFeixiaoE6TalentFua) {
        spec = {
          ...spec,
          extraResPen: (spec.extraResPen ?? 0) + 20,
        };
      }
    }
    // 我が征く巡狩の道 (lc_23031)：追加攻撃(飛霄必殺含む)で「流光」+1層(最大2層)、必殺ダメ防御無視27%(S5:39%)×層数
    if (actor.lc.id === "lc_23031") {
      const countsAsFua = spec.category === "fua" || (actor.char.id === "feixiao" && spec.category === "ultimate");
      if (countsAsFua) {
        feixiaoLcLuminflux[actor.slotIndex] = Math.min(2, feixiaoLcLuminflux[actor.slotIndex] + 1);
      }
      const countsAsUlt = spec.category === "ultimate" || isFeixiaoE6TalentFua;
      if (countsAsUlt && feixiaoLcLuminflux[actor.slotIndex] > 0) {
        const s = Math.max(1, Math.min(5, actor.slot.superimpose));
        const defPerStack = 27 + ((39 - 27) * (s - 1)) / 4;
        spec = {
          ...spec,
          extraDefIgnore: (spec.extraDefIgnore ?? 0) + feixiaoLcLuminflux[actor.slotIndex] * defPerStack,
        };
      }
    }
    // 乱破(強化V1)：E2単体削靭+50%(基礎25→35)＆終焉・逆撃破モード変換(1-2段目200%/160%×2 + 3段目全体200%・チャージ+3・CD+60%)
    if (actor.char.id === "rappa" && spec.category === "enhancedBasic") {
      const mainT = actor.slot.eidolon >= 2 ? 15 : 10;
      const totalT = mainT * 2 + 5; // E0:25, E2:35
      if (actor.slot.eidolon >= 2) {
        spec = { ...spec, toughness: totalT };
      }
      if (hasFinalityParty) {
        addRappaCharge(3);
        const n = Math.max(1, settings.enemyCount);
        const adj = Math.min(2, Math.max(0, n - 1));
        // 1-2段目: メイン200%(削靭mainT)/隣接160%(削靭5) ×2、3段目: 全体200%(削靭5) の(倍率×削靭)総和を(totalT×n)で正規化
        const exactMult = (4.0 * mainT + 16.0 * adj + 10.0 * n) / (totalT * n);
        spec = {
          ...spec,
          scaleStat: "reverseBreak",
          aoe: true,
          blastRatio: undefined,
          multiplier: exactMult,
          extraCd: (spec.extraCd ?? 0) + 60,
        };
      }
    }
    // 霊砂(強化V1)：終焉・逆撃破モード時、スキル(120%)・必殺(200%)を炎逆撃破ダメージに変換
    if (actor.char.id === "lingsha" && hasFinalityParty) {
      if (spec.category === "skill") {
        spec = { ...spec, scaleStat: "reverseBreak", multiplier: 1.2 };
      } else if (spec.category === "ultimate") {
        spec = { ...spec, scaleStat: "reverseBreak", multiplier: 2.0 };
      }
    }
    // サンデー E1：スキル対象2T防御無視16%(召喚物ダメ40%なのでmemo時は追加+24%)
    if (
      sundayActor &&
      sundayCarryActor &&
      sundayActor.slot.eidolon >= 1 &&
      actor.slotIndex === sundayCarryActor.slotIndex &&
      spec.category === "memo" &&
      activeBuffs.some((b) => b.id === "sunday_e1_def")
    ) {
      spec = { ...spec, extraDefIgnore: (spec.extraDefIgnore ?? 0) + 24 };
    }
    // 開拓者・記憶 E6：必殺技の会心率100%固定
    if (actor.char.id === "trailblazer_remembrance" && spec.category === "ultimate" && actor.slot.eidolon >= 6) {
      spec = { ...spec, extraCr: 100 };
    }
    // マダム・ヘルタ：強化スキル(実解読層数×8~16%＋42層時与ダメ+50%)＆必殺(200%+回答%+E6敵数別ボーナス)
    if (actor.char.id === "the_herta") {
      if (spec.category === "enhancedSkill") {
        const effStacks = hertaInterpretation * (actor.slot.eidolon >= 1 ? 1.5 : 1.0);
        const perMain = eruditionCount >= 2 ? 0.16 : 0.08;
        const perOther = eruditionCount >= 2 ? 0.08 : 0.04;
        const n = Math.max(1, settings.enemyCount);
        const mainMult = 2.8 + effStacks * perMain;
        const adjCount = Math.min(2, Math.max(0, n - 1));
        const farCount = Math.max(0, n - 1 - adjCount);
        const adjMult = 2.0 + effStacks * perOther;
        const farMult = 0.4 + effStacks * perOther;
        const aoeEquiv = (mainMult + adjCount * adjMult + farCount * farMult) / n;
        spec = {
          ...spec,
          label: `大胆なアイデア(解読${hertaInterpretation}層)`,
          multiplier: aoeEquiv,
          aoe: true,
          blastRatio: undefined,
          extraDmgPct: (spec.extraDmgPct ?? 0) + (hertaInterpretation >= 42 ? 50 : 0),
        };
      } else if (spec.category === "ultimate") {
        // 必殺発動時：ダメージ計算前にATK+80%(3T)および餅「触れてはならぬ領域へ」スキル/必殺与ダメ+60%(3T)を適用
        applyDynamicBuffs(actor.slotIndex, [
          { id: "the_herta_ult_atk", label: "魔法(ATK+80%)", target: "self", durationTurns: 3, mods: { atkPct: 80 } },
        ]);
        if (actor.lc.id === "into_the_unreachable_veil") {
          const s = Math.max(1, Math.min(5, actor.slot.superimpose));
          const dmgVal = 60 + ((100 - 60) * (s - 1)) / 4;
          applyDynamicBuffs(actor.slotIndex, [
            {
              id: `lc_veil_dmg_${actor.slotIndex}`,
              label: `触れてはならぬ領域へ(スキル/必殺+${dmgVal}%)`,
              target: "self",
              durationTurns: 3,
              mods: { categoryDmgBonus: { skill: dmgVal, enhancedSkill: dmgVal, ultimate: dmgVal } },
            },
          ]);
        }
        const e6Bonus =
          actor.slot.eidolon >= 6
            ? settings.enemyCount >= 3
              ? 1.4
              : settings.enemyCount === 2
                ? 2.5
                : 4.0
            : 0;
        spec = { ...spec, multiplier: 2.0 + hertaAnswer * 0.01 + e6Bonus };
      }
    }
    // 前途燃やす血の如き炎（モーディス餅）：スキル/必殺時に最大HP6%(S5:8%)消費＆その回の与ダメ+60%(S5:100%)
    if (
      actor.lc.id === "flame_of_blood_blaze_my_path" &&
      (spec.category === "skill" || spec.category === "enhancedSkill" || spec.category === "ultimate")
    ) {
      const s = Math.max(1, Math.min(5, actor.slot.superimpose));
      const hpPctCost = 6 + ((8 - 6) * (s - 1)) / 4;
      const halfDmg = 30 + ((50 - 30) * (s - 1)) / 4;
      const consumedHp = actor.stats.hp * (hpPctCost / 100);
      spec = { ...spec, extraDmgPct: (spec.extraDmgPct ?? 0) + (consumedHp > 500 ? halfDmg * 2 : halfDmg) };
      if (actor.char.id === "mydei") addMydeiCharge(hpPctCost);
      if (castoriceActor) applyCastoriceHpLossReaction(consumedHp);
    }
    // モーディス「血の報復」中：通常スキルが自動で「王を殺め王となる」(110%/66%)に変化
    if (actor.char.id === "mydei" && spec.category === "skill" && mydeiVendetta) {
      spec = {
        ...spec,
        label: "王を殺め王となる",
        category: "enhancedSkill",
        multiplier: 1.1,
        blastRatio: 0.6,
      };
    }
    // アナイクス スキル：敵1体毎にその回のスキル与ダメ+20%（キュレネ「理性に捧ぐ詩」発動中はバウンド5hit→8hit＝1.6倍）
    if (actor.char.id === "anaxa" && spec.category === "skill") {
      const bounceMult = anaxaCyreneBounceCharges > 0 ? 1.6 : 1.0;
      if (anaxaCyreneBounceCharges > 0) anaxaCyreneBounceCharges -= 1;
      spec = {
        ...spec,
        multiplier: spec.multiplier * bounceMult,
        extraDmgPct: (spec.extraDmgPct ?? 0) + settings.enemyCount * 20,
      };
    }
    // 銀狼LV.999 強化通常：全体100% + バウンド240% + 単体ボックス3×90%(270%) → 単体分510%を敵数で案分、シークレットスコア1毎に本来のダメ+0.3%
    if (actor.char.id === "silverwolf_999" && spec.category === "enhancedBasic") {
      const scoreMult = 1 + sw999SecretScore * 0.003;
      spec = {
        ...spec,
        multiplier: (1.0 + 5.1 / Math.max(1, settings.enemyCount)) * scoreMult,
      };
    }
    // 星神★アッハ 必殺：全体200% + バウンド5×60%(300%) → バウンド分300%を敵数で案分
    if (actor.char.id === "aeon_aha" && spec.label === actor.char.ultimate.label) {
      spec = {
        ...spec,
        multiplier: 2.0 + 3.0 / Math.max(1, settings.enemyCount),
      };
    }
    // 千冶・刃 戦闘スキル「葬り去る千刃」：全体72% + バウンド4×24%(96%) → バウンド分96%を敵数で案分
    if (actor.char.id === "blade_senji" && spec.label === actor.char.skill.label) {
      spec = {
        ...spec,
        multiplier: 0.72 + 0.96 / Math.max(1, settings.enemyCount),
      };
    }
    // セイバー：強化通常(敵数別倍率)、スキル(炉心消費満タン時+14%/E2:+21%×層数)、必殺(全体280%+バウンド10×110%＆E6風耐性貫通+20%)
    let saberSkillWillConsumeCore = false;
    if (actor.char.id === "saber") {
      if (spec.category === "enhancedBasic") {
        const extraAoe = settings.enemyCount === 1 ? 2.2 : settings.enemyCount === 2 ? 1.5 : 0;
        spec = { ...spec, multiplier: 1.5 + extraAoe };
      } else if (spec.category === "skill") {
        if (canSaberSkillFillEp()) {
          saberSkillWillConsumeCore = true;
          const perStack = actor.slot.eidolon >= 2 ? 0.21 : 0.14;
          spec = {
            ...spec,
            label: `風王鉄槌(炉心${saberCoreStacks}層)`,
            multiplier: 1.5 + saberCoreStacks * perStack,
          };
        }
      } else if (spec.category === "ultimate") {
        const baseUltMult = 2.8 + 11.0 / Math.max(1, settings.enemyCount);
        const multScale = actor.char.ultimate.multiplier > 0 ? spec.multiplier / actor.char.ultimate.multiplier : 1;
        spec = {
          ...spec,
          multiplier: baseUltMult * multScale,
          extraDefIgnore: spec.extraDefIgnore,
        };
      }
    }
    // ギルガメッシュ 必殺「天地乖離す開闢の星」：全体400% + バウンド10×100%(1000%) → バウンド分を敵数で案分
    if (actor.char.id === "gilgamesh" && spec.category === "ultimate") {
      spec = {
        ...spec,
        multiplier: 4.0 + 10.0 / Math.max(1, settings.enemyCount),
      };
    }
    // 姫子・旅立ち 支援スキル＆必殺のバウンド分を敵数で案分＋支援ストック補充
    if (actor.char.id === "himeko_departure") {
      const ec = Math.max(1, settings.enemyCount);
      if (spec.label === actor.char.skill.label) {
        // 支援スキル(自)：全体200% + バウンド4×32%(128%)
        spec = { ...spec, multiplier: 2.0 + 1.28 / ec, aoe: true };
      } else if (actor.char.fua && spec.label === actor.char.fua.spec.label) {
        // 支援スキル(味)：全体160% + バウンド3×24%(72%)
        spec = { ...spec, multiplier: 1.6 + 0.72 / ec, aoe: true };
      } else if (spec.category === "ultimate") {
        // 必殺「我ら、星を追う巨人」：全体(252%+80%=332%) + バウンド9×60%(540%)
        spec = { ...spec, multiplier: 3.32 + 5.4 / ec, aoe: true, blastRatio: undefined };
        himekoDepAssistCharges += actor.slot.eidolon >= 1 ? 3 : 2;
      }
    }
    // アーチャー「回路接続」：発動済み層数×100%スキル与ダメ＆E6スキル防御無視20%
    if (actor.char.id === "archer" && spec.category === "skill") {
      spec = {
        ...spec,
        extraDmgPct: (spec.extraDmgPct ?? 0) + archerCircuitStacks * 100,
        extraDefIgnore: (spec.extraDefIgnore ?? 0) + (actor.slot.eidolon >= 6 ? 20 : 0),
      };
    }
    // ケリュドラ「爵位」中：軍功対象の戦闘スキルにCD+72%＆E1防御無視+20%
    if (
      cerydraActor &&
      cerydraTarget &&
      actor.slotIndex === cerydraTarget.slotIndex &&
      cerydraCharge >= 6 &&
      (spec.category === "skill" || spec.category === "enhancedSkill")
    ) {
      spec = {
        ...spec,
        extraCd: (spec.extraCd ?? 0) + 72,
        extraDefIgnore: (spec.extraDefIgnore ?? 0) + (cerydraActor.slot.eidolon >= 1 ? 20 : 0),
      };
    }
    // ケリュドラ E4：必殺倍率+240%(計480%)
    if (actor.char.id === "cerydra" && spec.category === "ultimate" && actor.slot.eidolon >= 4) {
      spec = { ...spec, multiplier: spec.multiplier + 2.4 };
    }
    // 長夜月 E1：敵4+/3/2/1体で味方記憶の精霊ダメージ1.2/1.25/1.3/1.5倍
    if (evernightActor && evernightActor.slot.eidolon >= 1 && spec.category === "memo") {
      const e1Mult =
        settings.enemyCount >= 4 ? 1.2 : settings.enemyCount === 3 ? 1.25 : settings.enemyCount === 2 ? 1.3 : 1.5;
      spec = { ...spec, multiplier: spec.multiplier * e1Mult };
    }
    // キュレネ 強化通常「愛と明日へ向かって♪」：単体HP30%+全体HP30%（全体換算0.3 + 0.3/敵数）
    if (actor.char.id === "cyrene" && spec.category === "enhancedBasic") {
      spec = { ...spec, multiplier: 0.3 + 0.3 / Math.max(1, settings.enemyCount) };
    }

    // ダリア必殺「耽溺…墓場に舞い込む灰燼」：ATK300%を敵全体で均等分担
    if (actor.char.id === "dahlia" && spec.category === "ultimate") {
      spec = { ...spec, multiplier: 3.0 / Math.max(1, settings.enemyCount) };
    }

    // 火花：コラボ配信→手持ちSP＆衝撃ネタ全消費トラップ連打(最大20回)→強化通常清算＆SP+1
    let hibanaTrapCount = 0;
    if (actor.char.id === "hibana" && spec.category === "enhancedBasic") {
      while (hibanaTrapCount < 20 && (hibanaShockLaugh > 0 || sp > 0)) {
        if (hibanaShockLaugh > 0) {
          hibanaShockLaugh -= 1;
          if (actor.slot.eidolon >= 2) {
            applyDynamicBuffs(actor.slotIndex, [
              {
                id: "hibana_e2_cd",
                label: "E2衝撃ネタ(CD+10%)",
                target: "self",
                durationTurns: 2,
                maxStacks: 4,
                mods: { cd: 10 },
              },
            ]);
          }
        } else {
          sp -= 1;
          spConsumed += 1;
          actor.spConsumedCount += 1;
        }
        hibanaTrapCount += 1;
        if (actor.lc.id === "dazzling_world") {
          hibanaLcSpStacks = Math.min(4, hibanaLcSpStacks + 1);
        }
        // ギフト20%（5回に1回）大草原(ネタ+2＆SP+2＆万象時褒美10毎ネタ+1最大8) / 80%大爆笑(ネタ+1)
        hibanaGiftCounter += 1;
        if (hibanaGiftCounter % 5 === 0) {
          const rabbitBonus = aeonAhaActor
            ? Math.min(8, Math.floor((laughRewards[actor.slotIndex] ?? 0) / 10))
            : 0;
          addLaughPool(2 + rabbitBonus);
          sp = Math.min(maxSp, sp + 2);
          spGenerated += 2;
          actor.spGenCount += 2;
        } else {
          addLaughPool(1);
        }
      }
      if (hibanaTrapCount > 0) {
        grantRinSpReaction(actor, hibanaTrapCount);
        triggerRinLcCrownIfEligible(hibanaTrapCount);
      }
      if (actor.lc.id === "dazzling_world" && hibanaTrapCount >= 4) {
        const s = Math.max(1, Math.min(5, actor.slot.superimpose));
        const pushVal = 20 + ((36 - 20) * (s - 1)) / 4;
        applyDynamicBuffs(actor.slotIndex, [
          {
            id: "lc_dazzling_push",
            label: `配信プッシュ(味方愉悦度+${pushVal}%)`,
            target: "team",
            durationTurns: 2,
            mods: { elationPower: pushVal },
          },
        ]);
      }
      // 強化通常倍率：メイン(100%+20%×回数) / 隣接(50%+10%×回数)
      spec = {
        ...spec,
        label: `百花繚乱(${hibanaTrapCount}回)`,
        multiplier: 1.0 + 0.2 * hibanaTrapCount,
        blastRatio: 0.5,
      };
      // 強化通常清算によりSP+1回復
      sp = Math.min(maxSp, sp + 1);
      spGenerated += 1;
      actor.spGenCount += 1;
    }
    // 火花 必殺技：敵全体 ATK(0.6×愉悦度+50%)
    if (actor.char.id === "hibana" && spec.category === "ultimate") {
      const hEff = getEffectiveModsAndStats(actor, activeBuffs);
      const ultAtkMult = 0.6 * (hEff.elationPower / 100) + 0.5;
      spec = { ...spec, multiplier: ultAtkMult };
    }

    // ホタル・燐光：終焉の巡唱内外での通常スキル/強化スキル切替＆正確な(倍率×削靭)正規化
    if (actor.char.id === "firefly_phosphor") {
      const n = Math.max(1, settings.enemyCount);
      const inChorus = currentAv < ffPhosphorChorusEndAv;
      if (spec.category === "enhancedSkill" || spec.category === "skill") {
        const avgT = 20 + 25 / n; // AoE20 + バウンド5×5
        if (inChorus) {
          // 強化スキル「光となるまで」：全体160%(削靭20) + 5バウンド160%(削靭5)、SP消費なし
          spec = {
            ...spec,
            label: "光となるまで",
            category: "enhancedSkill",
            scaleStat: "reverseBreak",
            multiplier: 1.6,
            aoe: true,
            toughness: avgT,
            spDelta: 0,
          };
        } else {
          // 通常スキル「指先に灯る銀河」：全体50%(削靭20) + 5バウンド50%(削靭5)、SP-1
          spec = {
            ...spec,
            label: "指先に灯る銀河",
            category: "skill",
            scaleStat: "reverseBreak",
            multiplier: 0.5,
            aoe: true,
            toughness: avgT,
            spDelta: -1,
          };
        }
      } else if (spec.category === "ultimate") {
        // 必殺「恐れなき魂よ、共に飛ぼう」：全体320%(削靭30) + 6バウンド160%(削靭5)
        const avgT = 30 + 30 / n;
        const exactMult = (96 * n + 48) / (30 * n + 30);
        spec = {
          ...spec,
          scaleStat: "reverseBreak",
          multiplier: exactMult,
          aoe: true,
          toughness: avgT,
        };
      }
    }

    // 開拓者・終焉：パーティにホタル・燐光がいる場合は終焉・逆撃破モードに自動切替（いない場合は遡時モード）
    if (actor.char.id === "trailblazer_finality" && specInput.multiplier > 0) {
      if (hasRevBreakLeader && specInput.scaleStat !== "reverseBreak") {
        const revMult =
          specInput.category === "basic"
            ? 2.0
            : specInput.category === "fua"
              ? 4.0 // 全体300% + 弱点3個以上+100%
              : specInput.multiplier;
        spec = {
          ...specInput,
          scaleStat: "reverseBreak",
          multiplier: revMult,
          extraCd:
            (specInput.extraCd ?? 0) +
            (specInput.category === "fua" && actor.slot.eidolon >= 6 ? 100 : 0),
        };
      } else if (!hasRevBreakLeader && specInput.category === "fua") {
        spec = {
          ...specInput,
          extraDmgPct: (specInput.extraDmgPct ?? 0) + 100, // A2: 遡時追撃時与ダメ+100%
          extraCd: (specInput.extraCd ?? 0) + (actor.slot.eidolon >= 6 ? 100 : 0),
        };
      }
    }

    // 遠坂凛：宝石エネルギー15以上またはSP7以上でスキルが「第二魔法の実験」に動的強化
    if (actor.char.id === "rin_tohsaka" && specInput.category === "skill" && (rinGemEnergy >= 15 || sp >= 7)) {
      let extraSpSpent = 0;
      if (sp > 2) {
        extraSpSpent = sp - 2;
        sp = 2;
        spConsumed += extraSpSpent;
        actor.spConsumedCount += extraSpSpent;
        rinGemEnergy += extraSpSpent * 2;
      }
      const bounceHits = Math.min(33, Math.floor(rinGemEnergy / 3));
      const consumedGems = bounceHits * 3;
      rinGemEnergy = Math.max(0, rinGemEnergy - consumedGems);
      // 全体90% + バウンド(bounceHits×90%を敵数で分散 → 全体換算 0.9 + bounceHits*0.9/enemyCount)
      const totalMult = 0.9 + (bounceHits * 0.9) / Math.max(1, settings.enemyCount);
      spec = {
        ...specInput,
        label: `第二魔法の実験(${bounceHits}hit)`,
        category: "enhancedSkill",
        multiplier: totalMult,
        aoe: true,
        spDelta: 0, // SP>2の超過分のみ上で消費済み（SP<=2時はSP消費なし）
      };
      // A4: 強化スキル発動後3T速度+20%
      applyDynamicBuffs(actor.slotIndex, [
        {
          id: "rin_a4_spd",
          label: "淑女らしく(速度+20%)",
          target: "self",
          durationTurns: 3,
          mods: { spdPct: 20 },
        },
      ]);
      triggerRinLcCrownIfEligible(1 + extraSpSpent);
    }

    // 行動固有の動的バフ/デバフを先に付与（デバフ付与→ダメージ判定の順）
    applyDynamicBuffs(actor.slotIndex, spec.appliesBuffs);
    // 開拓者・終焉 A2（逆撃破時追撃BE+100%）を一時バフとして適用
    const tempBeBuff =
      actor.char.id === "trailblazer_finality" && hasRevBreakLeader && spec.category === "fua";
    if (tempBeBuff) {
      activeBuffs.push({
        id: "_tb_finality_a2_be",
        label: "A2追撃BE+100%",
        sourceSlot: actor.slotIndex,
        target: "self",
        remainingTurns: 1,
        stacks: 1,
        maxStacks: 1,
        mods: { be: 100 },
      });
    }

    // 遡時ダメージ判定：終焉パーティでナクシビト自身/航海士(1枠目)・羅刹(強化V1) または 遡時状態の終焉開拓者
    const isRetro =
      (hasFinalityParty && hasNakushibito && (actor.char.id === "nakushibito" || actor.slotIndex === 0)) ||
      (hasFinalityParty && actor.char.id === "luocha") ||
      (actor.char.id === "trailblazer_finality" && !hasRevBreakLeader);

    const { mainDmg, superBreakDmg, trueDmg, buffCount } = calcSkillDamage({
      actor,
      spec,
      settings,
      enemyBroken,
      activeBuffs,
      isRetro,
      laughCount: laughRewards[actor.slotIndex] ?? 10,
      allowUnbrokenSuperBreak: dahliaZoneTurns > 0,
    });
    if (tempBeBuff) {
      const idx = activeBuffs.findIndex((b) => b.id === "_tb_finality_a2_be");
      if (idx >= 0) activeBuffs.splice(idx, 1);
    }

    const totalHit = mainDmg + superBreakDmg + trueDmg;
    if (mainDmg > 0) {
      addDamage(actor, spec.category, mainDmg, spec.label, true, buffCount);
    } else if (totalHit <= 0 && !isFromAllyTrigger) {
      timeline.push({
        av: Number(currentAv.toFixed(1)),
        round: getRound(currentAv),
        actorSlot: actor.slotIndex,
        actorName: actor.char.name,
        actionLabel: spec.label,
        category: "buff",
        damage: 0,
        spAfter: sp,
        epAfter: Math.round(actor.ep),
        enemyBroken,
        activeBuffCount: buffCount,
      });
    }

    if (superBreakDmg > 0) {
      addDamage(actor, "superBreak", superBreakDmg, `${spec.label}(超撃破)`, mainDmg <= 0, buffCount);
    }
    if (trueDmg > 0) {
      addDamage(actor, "trueDmg", trueDmg, `${spec.label}(確定)`, false, buffCount);
    }

    const prevBreakCount = breakCount;
    applyToughness(actor, spec.toughness);
    const didBreakNow = breakCount > prevBreakCount;
    gainEp(actor, spec.epGain + (isFromAllyTrigger ? 0 : (actor.lc.epOnAction ?? 0)));

    // ホタル・燐光：終焉エネルギー蓄積(巡唱外: 削靭10毎20×2=4倍) ＆ 残火蓄積(巡唱中: 削靭の8%、1行動最大20)
    if (ffPhosphorActor && spec.toughness > 0) {
      const n = Math.max(1, settings.enemyCount);
      const hitTargets = spec.aoe ? n : spec.blastRatio ? Math.min(3, n) : 1;
      const aEff = getEffectiveModsAndStats(actor, activeBuffs);
      const totalEffTough = spec.toughness * (1 + aEff.breakEff / 100) * hitTargets;
      if (currentAv >= ffPhosphorChorusEndAv) {
        addFfPhosphorFinalityEnergy(totalEffTough * 4);
      } else {
        if (!(actor.char.id === "firefly_phosphor" && spec.category === "ultimate")) {
          addFfPhosphorEmberglow(Math.min(20, totalEffTough * 0.08));
        }
        if (
          actor.char.id === "firefly_phosphor" &&
          !isFromAllyTrigger &&
          ffPhosphorActor.slot.eidolon >= 1 &&
          ffPhosphorE1ChorusEnergy < 800
        ) {
          const g = Math.min(50, 800 - ffPhosphorE1ChorusEnergy);
          ffPhosphorE1ChorusEnergy += g;
          ffPhosphorFinalityEnergy = Math.min(1000, ffPhosphorFinalityEnergy + g);
        }
        if (actor.char.id === "trailblazer_finality" && spec.multiplier > 0 && tbFinA4ChorusCount < 4) {
          tbFinA4ChorusCount += 1;
          ffPhosphorFinalityEnergy = Math.min(1000, ffPhosphorFinalityEnergy + 25);
        }
      }
    }
    if (ffPhosphorActor && actor.char.id === "trailblazer_finality" && spec.category === "ultimate") {
      addFfPhosphorFinalityEnergy(100);
    }
    // 開拓者・終焉 天賦「止まった時よ、前進せよ！」：自身行動でチャージ+1(通常攻撃はA6でさらに+1＝計+2)、6層消費で追撃発動
    if (actor.char.id === "trailblazer_finality" && !isFromAllyTrigger && actor.char.fua) {
      const chargeGain = spec.category === "basic" ? 2 : 1;
      actor.fuaCounter += chargeGain;
      if (actor.fuaCounter >= 6) {
        actor.fuaCounter -= 6;
        executeSkill(actor, actor.char.fua.spec, true);
      }
    }

    if (actor.char.specialUltStacks && !isFromAllyTrigger && actor.char.id !== "cyrene" && actor.char.id !== "phainon" && actor.char.id !== "castorice") {
      actor.specialStacks += 1;
    }
    // キュレネ：通常+1/スキル+3＆2T結界/強化通常+3＆他味方「未来」消費で+1（記憶精霊は非消費+1）
    if (cyreneActor) {
      if (actor.slotIndex === cyreneActor.slotIndex && !isFromAllyTrigger) {
        if (spec.category === "basic") addCyreneMemory(1);
        else if (spec.category === "enhancedBasic") addCyreneMemory(3);
        else if (spec.category === "skill") {
          addCyreneMemory(3);
          if (!cyreneTransformed) {
            cyreneZoneTurns = 2;
            syncCyreneZoneBuff();
          }
        }
        grantCyreneFutureToAllies();
      } else if (actor.slotIndex !== cyreneActor.slotIndex) {
        if (spec.category === "memo" || (actor.char.id === "robin_summer" && spec.category === "fua")) {
          // A2「記憶の浄き子」：味方の記憶精霊行動時は未来非消費で追憶+1
          addCyreneMemory(1, actor.slotIndex);
          // 長夜月A4：ロビン夏空精霊など他記憶精霊行動時もEP+5＆憶質+1
          if (evernightActor && actor.slotIndex !== evernightActor.slotIndex && actor.char.id === "robin_summer") {
            gainEp(evernightActor, 5, false);
            addEvernightMemoria(1);
          }
        } else if (!isFromAllyTrigger && cyreneFuture[actor.slotIndex]) {
          cyreneFuture[actor.slotIndex] = false;
          addCyreneMemory(1, actor.slotIndex);
        }
      }
    }

    if (spec.triggersDotDetonate && spec.triggersDotDetonate > 0) {
      let detCount = 0;
      const kafkaE1Vuln = (kafkaE1DotVulnTurns > 0 ? 30 : 0) + (sampoUltDotVulnTurns > 0 ? 30 : 0) + (bsEpiphanyTurns > 0 ? 25 : 0);
      for (const a of actors) {
        if (a.char.dotSpec) {
          if (a.char.id === "jiaoqiu" && jiaoqiuAshenStacks <= 0) continue;
          if (a.char.id === "black_swan" && bsArcanaStacks <= 0) continue;
          if (a.char.id === "guinaifen" && guinaifenBurnTurns <= 0) continue;
          if (a.char.id === "kafka" && kafkaShockTurns <= 0) continue;
          if (a.char.id === "luka" && lukaBleedTurns <= 0) continue;
          const e1Mult = hysilensActor && hysilensActor.slot.eidolon >= 1 ? 1.16 : 1.0;
          const hE1Stack = a.char.id === "hysilens" && a.slot.eidolon >= 1 ? 2 : 1;
          const jqE2Mult = a.char.id === "jiaoqiu" && a.slot.eidolon >= 2 ? 480 / 180 : 1.0;
          const bsMult = a.char.id === "black_swan" ? (2.4 + Math.max(0, bsArcanaStacks - 1) * 0.12) / 2.4 : 1.0;
          const guiMult = a.char.id === "guinaifen" && guinaifenE2Enhanced ? 2.582 / 2.182 : 1.0;
          const kfMult = a.char.id === "kafka" && a.slot.eidolon >= 6 ? 4.46 / 2.9 : 1.0;
          const bs7Def = a.char.id === "black_swan" && bsArcanaStacks >= 7 ? 20 : 0;
          const lcDotDef = getReforgedLcDotDefIgnore(a);
          const detDmg = calcDotDamage(
            a,
            settings,
            enemyBroken,
            activeBuffs,
            spec.triggersDotDetonate * e1Mult * hE1Stack * jqE2Mult * bsMult * guiMult * kfMult,
            bs7Def + lcDotDef,
            kafkaE1Vuln,
          );
          addDamage(a, "dot", detDmg, `${a.char.dotSpec.label}(起爆)`, true);
          if (a.char.id === "guinaifen") {
            applyGuinaifenFirekiss(1);
            if (a.slot.eidolon >= 4) gainEp(a, 2, false);
          } else if (a.char.id === "jiaoqiu" && guinaifenActor) {
            applyGuinaifenFirekiss(1);
          } else if (a.char.id === "kafka" && a.slot.eidolon >= 4) {
            gainEp(a, 2, false);
          }
          detCount += a.char.id === "hysilens" ? (a.slot.eidolon >= 1 ? 8 : 4) : 1;
        }
        if (a.lc.id === "lc_23006" && patienceErodeTurns[a.slotIndex] > 0) {
          const e1Mult = hysilensActor && hysilensActor.slot.eidolon >= 1 ? 1.16 : 1.0;
          const erDmg = calcPatienceErodeDmg(a, spec.triggersDotDetonate * e1Mult, kafkaE1Vuln);
          addDamage(a, "dot", erDmg, "遊糸(起爆)", false);
          if (a.char.id === "kafka" && a.slot.eidolon >= 4) gainEp(a, 2, false);
          detCount += 1;
        }
      }
      if (bsActor && detCount > 0) {
        // 起爆されたDoT種数に応じてアルカナを蓄積（セイレンス4種はdetCountに計上済み）
        addBsArcana(detCount);
      }
      triggerHysilensZoneBonusDot(detCount, "起爆");
    }

    if (spec.actionAdvanceSelf && spec.actionAdvanceSelf > 0) {
      const baseAv = 10000 / actor.stats.spd;
      actor.nextAv = Math.max(currentAv, actor.nextAv - baseAv * (spec.actionAdvanceSelf / 100));
    }
    if (spec.actionAdvanceTarget && spec.actionAdvanceTarget > 0) {
      const carry = actors[0];
      if (carry && carry.slotIndex !== actor.slotIndex) {
        const baseAv = 10000 / carry.stats.spd;
        carry.nextAv = Math.max(currentAv, carry.nextAv - baseAv * (spec.actionAdvanceTarget / 100));
      }
    }
    if (spec.actionAdvanceParty && spec.actionAdvanceParty > 0) {
      for (const a of actors) {
        if (a.slotIndex === actor.slotIndex) continue;
        const baseAv = 10000 / a.stats.spd;
        a.nextAv = Math.max(currentAv, a.nextAv - baseAv * (spec.actionAdvanceParty / 100));
      }
    }

    if (spec.energyToTarget && actors[0]) {
      gainEp(actors[0], spec.energyToTarget, true);
    }
    if (spec.energyToParty) {
      for (const a of actors) gainEp(a, spec.energyToParty, true);
    }
    if (spec.spToParty && spec.spToParty > 0) {
      if (actor.char.id === "sparkle" && sp + spec.spToParty > maxSp) {
        sparkleOverflowSp += sp + spec.spToParty - maxSp;
        sp = maxSp;
      } else {
        sp = Math.min(maxSp, sp + spec.spToParty);
      }
      spGenerated += spec.spToParty;
      actor.spGenCount += spec.spToParty;
    }
    // ギルガメッシュ E1：王が認める(防御無視30%味方化・自身ATK+60%・スキルEP+40) & スキルで興クリア
    if (actor.char.id === "gilgamesh" && spec.category === "skill") {
      gilInterest = 0;
      syncGilInterestSpd();
      if (actor.slot.eidolon >= 1) {
        gainEp(actor, 40, true);
        applyDynamicBuffs(actor.slotIndex, [
          {
            id: "gil_e1_team_def",
            label: "E1王が認める(味方防御無視30%)",
            target: "team",
            durationTurns: 3,
            mods: { defIgnore: 30 },
          },
          {
            id: "gil_e1_self_atk",
            label: "E1王が認める(自身ATK+60%)",
            target: "self",
            durationTurns: 3,
            mods: { atkPct: 60 },
          },
        ]);
      }
    }
    // ギルガメッシュ「興」加算（味方行動+1）＆ セイバーとの連携「攻撃を許す」(累計8回)
    if (gilActor && actor.slotIndex !== gilActor.slotIndex && !isFromAllyTrigger) {
      addGilInterest(1);
    }
    if (
      gilActor &&
      saberActor &&
      spec.multiplier > 0 &&
      spec.label !== "攻撃を許す(連携・ギル)" &&
      spec.label !== "攻撃を許す(連携・セイバー)" &&
      (actor.char.id === "gilgamesh" || actor.char.id === "saber")
    ) {
      gilSaberJointCount += 1;
      if (gilSaberJointCount >= 8) {
        gilSaberJointCount = 0;
        executeSkill(
          gilActor,
          {
            label: "攻撃を許す(連携・ギル)",
            category: "fua",
            scaleStat: "atk",
            multiplier: 4.0,
            aoe: true,
            toughness: 20,
            epGain: 0,
            spDelta: 0,
          },
          true,
        );
        executeSkill(
          saberActor,
          {
            label: "攻撃を許す(連携・セイバー)",
            category: "fua",
            scaleStat: "atk",
            multiplier: 6.0,
            aoe: true,
            toughness: 20,
            epGain: 0,
            spDelta: 0,
          },
          true,
        );
        addGilInterest(3);
        addSaberCore(3);
        gainEp(saberActor, 120, true);
        saberNextUltDouble = true;
      }
    }
    // 煉獄に焼かれし新身（千冶・刃餅）：スキル攻撃後2T「煉獄」(敵被CD+30%＆装備者からさらに+30%)
    if (
      actor.lc.id === "new_body_forged_in_purgatory" &&
      (spec.category === "skill" || spec.category === "enhancedSkill" || spec.label === "因果清算(追撃)")
    ) {
      const s = Math.max(1, Math.min(5, actor.slot.superimpose));
      const cdVal = 30 + ((60 - 30) * (s - 1)) / 4;
      applyDynamicBuffs(actor.slotIndex, [
        {
          id: "lc_purgatory_team_cd",
          label: `煉獄(味方CD+${cdVal}%)`,
          target: "team",
          durationTurns: 2,
          mods: { cd: cdVal },
        },
        {
          id: "lc_purgatory_self_cd",
          label: `煉獄(自身CD+${cdVal}%)`,
          target: "self",
          durationTurns: 2,
          mods: { cd: cdVal },
        },
      ]);
    }
    // 千冶・刃：結界展開中に味方が攻撃すると修羅の炎更新＆チャージ+1（9層/E2:7層でEP+25＆追加攻撃扱いのスキル発動）
    if (
      bladeSenjiActor &&
      currentAv < bladeSenjiZoneEndAv &&
      spec.multiplier > 0 &&
      spec.label !== "因果清算(追撃)"
    ) {
      applyShuraFlame();
      bladeSenjiCharge += 1;
      const cap = bladeSenjiActor.slot.eidolon >= 2 ? 7 : 9;
      if (bladeSenjiCharge >= cap) {
        bladeSenjiCharge -= cap;
        gainEp(bladeSenjiActor, 25, true);
        if (bladeSenjiActor.slot.eidolon >= 1) {
          bladeSenjiZoneEndAv += (10000 / 70) * 0.15;
        }
        executeSkill(
          bladeSenjiActor,
          {
            label: "因果清算(追撃)",
            category: "fua",
            scaleStat: "hp",
            multiplier: 0.72 + 0.96 / Math.max(1, settings.enemyCount), // 全体72% + 4×24%バウンドを敵数で案分
            aoe: true,
            toughness: 15,
            epGain: 0,
            spDelta: 0,
          },
          true,
        );
      }
    }
    // 夜を照らす導きの星（姫子・旅立ち餅）：支援スキル発動時、EP+6＆動的スタック「出航」(2T/最大3層)
    if (actor.lc.id === "guiding_star_of_night" && spec.category === "skill") {
      gainEp(actor, 6, true);
      const sFactor = 1 + (Math.max(1, Math.min(5, actor.slot.superimpose)) - 1) / 4; // S1:1x -> S5:2x
      const perStack = 20 * sFactor;
      applyDynamicBuffs(actor.slotIndex, [
        {
          id: "lc_guiding_star_sail",
          label: "出航(支援スキル与ダメUP)",
          target: "self",
          durationTurns: 2,
          maxStacks: 3,
          mods: { categoryDmgBonus: { skill: perStack } },
        },
      ]);
      const sail = activeBuffs.find(
        (b) => b.id === "lc_guiding_star_sail" && b.sourceSlot === actor.slotIndex,
      );
      if (sail && sail.stacks >= 3) {
        applyDynamicBuffs(actor.slotIndex, [
          {
            id: "lc_guiding_star_sail_ult",
            label: "出航3層(必殺与ダメUP)",
            target: "self",
            durationTurns: 2,
            mods: { categoryDmgBonus: { ultimate: perStack * 3 } },
          },
        ]);
      }
    }
    // === 霊砂 ＆ 昔日の香りは今も猶 ===
    if (actor.lc.id === "scent_alone_stays_true" && spec.category === "ultimate" && spec.multiplier > 0) {
      const s = Math.max(1, Math.min(5, actor.slot.superimpose));
      const baseV = 10 + ((18 - 10) * (s - 1)) / 4;
      const extraV = 8 + ((16 - 8) * (s - 1)) / 4;
      const aEff = getEffectiveModsAndStats(actor, activeBuffs);
      const totalV = baseV + (aEff.be >= 150 ? extraV : 0);
      applyDynamicBuffs(actor.slotIndex, [
        { id: "lc_scent_vuln", label: `忘憂(敵被ダメ+${totalV}%)`, target: "enemy", durationTurns: 2, mods: { vuln: totalV } },
      ]);
    }
    if (actor.char.id === "lingsha") {
      if (spec.category === "skill") {
        const wasGone = lingshaFuyuanCount <= 0;
        lingshaFuyuanCount = Math.min(5, lingshaFuyuanCount + 3);
        if (wasGone) {
          lingshaFuyuanAv = currentAv + 10000 / 90;
        } else {
          lingshaFuyuanAv = Math.max(currentAv, lingshaFuyuanAv - (10000 / 90) * 0.2);
        }
        syncLingshaE6Buff();
      } else if (spec.category === "ultimate") {
        applyDynamicBuffs(actor.slotIndex, [
          { id: "lingsha_befog", label: "芳酔(被撃破ダメ+25%)", target: "enemy", durationTurns: 2, mods: { breakVuln: 25 } },
        ]);
        if (hasFinalityParty) {
          applyDynamicBuffs(actor.slotIndex, [
            { id: "lingsha_ult_be", label: "終焉必殺(味方BE+40%)", target: "team", durationTurns: 3, mods: { be: 40 } },
          ]);
        }
        if (lingshaFuyuanCount > 0) {
          lingshaFuyuanAv = currentAv; // 浮元行動順100%前進
        }
        if (actor.slot.eidolon >= 2) {
          applyDynamicBuffs(actor.slotIndex, [
            { id: "lingsha_e2_breakdmg", label: "E2(味方撃破ダメ+20%)", target: "team", durationTurns: 3, mods: { breakDmgBonus: 20 } },
          ]);
        }
      }
    }
    // === #42 飛霄（スキルA6 ATK+48% 3T＋天賦追撃即発動、味方攻撃で天賦追撃1T1回＆2回攻撃ごと飛黄+1/E2追撃直接+1） ===
    if (feixiaoActor) {
      const triggerFeixiaoTalentFua = (fuaLabel: string) => {
        feixiaoFuaTriggeredSinceLastTurn = true;
        const isE4 = feixiaoActor.slot.eidolon >= 4;
        const isE6 = feixiaoActor.slot.eidolon >= 6;
        applyDynamicBuffs(feixiaoActor.slotIndex, [
          { id: "feixiao_talent_dmg", label: "天賦(与ダメ+60%)", target: "self", durationTurns: 2, mods: { dmgBonus: 60 } },
          ...(isE4
            ? [{ id: "feixiao_e4_spd", label: "E4(速度+8%)", target: "self" as const, durationTurns: 2, mods: { spdPct: 8 } }]
            : []),
        ]);
        executeSkill(
          feixiaoActor,
          {
            label: fuaLabel,
            category: "fua",
            scaleStat: "atk",
            multiplier: isE6 ? 2.5 : 1.1,
            toughness: isE4 ? 20 : 10,
            epGain: 0,
            spDelta: 0,
          },
          true,
        );
      };

      if (actor.char.id === "feixiao" && spec.category === "skill") {
        applyDynamicBuffs(feixiaoActor.slotIndex, [
          { id: "feixiao_a6_atk", label: "電掣(ATK+48%)", target: "self", durationTurns: 3, mods: { atkPct: 48 } },
        ]);
        triggerFeixiaoTalentFua("飛霄天賦追撃(スキル)");
      }
      if (
        spec.multiplier > 0 &&
        spec.category !== "technique" &&
        !(actor.char.id === "feixiao" && spec.category === "ultimate")
      ) {
        if (
          feixiaoActor.slot.eidolon >= 2 &&
          (spec.category === "fua" || (actor.char.id === "moze" && spec.category === "ultimate")) &&
          feixiaoE2CountThisTurn < 6
        ) {
          feixiaoE2CountThisTurn += 1;
          addFeixiaoStack(1);
        } else {
          feixiaoAttackHalf += 1;
          if (feixiaoAttackHalf >= 2) {
            feixiaoAttackHalf -= 2;
            addFeixiaoStack(1);
          }
        }
        if (actor.slotIndex !== feixiaoActor.slotIndex && !feixiaoFuaUsedThisTurn) {
          feixiaoFuaUsedThisTurn = true;
          triggerFeixiaoTalentFua("飛霄天賦追撃");
        }
      }
    }
    // === #43 モゼ（スキル「獲物」チャージ9＆一時離脱、必殺直後天賦追撃、味方攻撃で付加ダメ30%＆3消費ごと天賦追撃＆チャージ0で離脱解除+20%前進） ===
    if (mozeActor) {
      const triggerMozeTalentFua = (fuaLabel: string) => {
        const mult = mozeActor.slot.eidolon >= 6 ? 1.85 : 1.6;
        executeSkill(
          mozeActor,
          {
            label: fuaLabel,
            category: "fua",
            scaleStat: "atk",
            multiplier: mult,
            toughness: 10,
            epGain: 10,
            spDelta: 0,
          },
          true,
        );
        if (mozeA2SpReady) {
          mozeA2SpReady = false;
          sp = Math.min(maxSp, sp + 1);
          spGenerated += 1;
          mozeActor.spGenCount += 1;
          checkArcherA6SpGain();
        }
      };

      if (actor.char.id === "moze" && spec.category === "skill") {
        mozePreyCharge = 9;
        mozeChargeSpentSinceFua = 0;
        mozeDepartedRemainingAv = Math.max(0, mozeActor.nextAv - currentAv);
        mozeActor.nextAv = Infinity; // 一時離脱：AV進行停止
      } else if (actor.char.id === "moze" && spec.category === "ultimate") {
        triggerMozeTalentFua("翼を折りて鋒鋩とす(必殺)");
      } else if (
        mozePreyCharge > 0 &&
        actor.slotIndex !== mozeActor.slotIndex &&
        spec.multiplier > 0 &&
        spec.category !== "technique"
      ) {
        const addSpec: CharacterSkillSpec = {
          label: "獲物付加ダメ",
          category: "additional",
          scaleStat: "atk",
          multiplier: 0.3,
          toughness: 0,
          epGain: 0,
          spDelta: 0,
          extraCd: mozeActor.slot.eidolon >= 2 ? 40 : 0,
        };
        const { mainDmg, trueDmg } = calcSkillDamage({
          actor: mozeActor,
          spec: addSpec,
          settings,
          enemyBroken,
          activeBuffs,
        });
        addDamage(mozeActor, "additional", mainDmg, "獲物付加ダメ", false);
        if (trueDmg > 0) addDamage(mozeActor, "trueDmg", trueDmg, "獲物付加(確定)", false);
        if (mozeActor.slot.eidolon >= 1) {
          gainEp(mozeActor, 2, true);
        }
        mozePreyCharge -= 1;
        mozeChargeSpentSinceFua += 1;
        if (mozeChargeSpentSinceFua >= 3) {
          mozeChargeSpentSinceFua = 0;
          triggerMozeTalentFua("翼を折りて鋒鋩とす");
        }
        if (mozePreyCharge <= 0) {
          mozePreyCharge = 0;
          mozeChargeSpentSinceFua = 0;
          const bAv = 10000 / mozeActor.stats.spd;
          mozeActor.nextAv = currentAv + Math.max(0, mozeDepartedRemainingAv - bAv * 0.2);
        }
      }
    }
    // === #44 椒丘 ＆ 幾度目かの春 (lc_23029) ===
    if (actor.char.id === "jiaoqiu") {
      if (spec.category === "technique" || spec.category === "basic") {
        addJiaoqiuAshen(1, true);
      } else if (spec.category === "skill") {
        addJiaoqiuAshen(2, true); // スキル1層 + 天賦1層 (E1時は+1層)
      } else if (spec.category === "ultimate") {
        addJiaoqiuAshen(1, true);
        jiaoqiuZoneTurns = 3;
        jiaoqiuZoneTriggersLeft = 6;
      }
    }
    if (
      actor.lc.id === "lc_23029" &&
      (spec.category === "basic" || spec.category === "skill" || spec.category === "ultimate")
    ) {
      const s = Math.max(1, Math.min(5, actor.slot.superimpose));
      const unarmored = 10 + ((18 - 10) * (s - 1)) / 4;
      const corneredBonus = 14 + ((22 - 14) * (s - 1)) / 4;
      const hasOwnDot = Boolean(actor.char.dotSpec) && (actor.char.id !== "jiaoqiu" || jiaoqiuAshenStacks > 0);
      const totalVuln = hasOwnDot ? unarmored + corneredBonus : unarmored;
      applyDynamicBuffs(actor.slotIndex, [
        {
          id: "lc_23029_vuln",
          label: hasOwnDot ? `窮寇(被ダメ+${totalVuln}%)` : `甲卸(被ダメ+${totalVuln}%)`,
          target: "enemy",
          durationTurns: 2,
          mods: { vuln: totalVuln },
        },
      ]);
    }
    // === #45 夕日に舞う (lc_23030)：必殺発動後2T「炎舞」+1層(最大2層、追撃与ダメ+36%/S5:60%×層数) ===
    if (
      actor.lc.id === "lc_23030" &&
      spec.category === "ultimate" &&
      !spec.label.includes("看破")
    ) {
      const s = Math.max(1, Math.min(5, actor.slot.superimpose));
      const fuaDmg = 36 + ((60 - 36) * (s - 1)) / 4;
      applyDynamicBuffs(actor.slotIndex, [
        {
          id: "lc_23030_firedance",
          label: `炎舞(追撃+${fuaDmg}%/層)`,
          target: "self",
          durationTurns: 2,
          maxStacks: 2,
          mods: { categoryDmgBonus: { fua: fuaDmg } },
        },
      ]);
    }
    // === #46 三月なのか・巡狩（スキル師匠指定・通常チャージ+1＆付加・必殺次強化通常バフ・師匠攻撃チャージ+1＆E2追撃） ===
    if (m7HuntActor) {
      if (actor.char.id === "march7th_hunt") {
        if (spec.category === "skill") {
          const master = actors.find((a) => a.slotIndex !== actor.slotIndex);
          if (master) {
            m7HuntMasterSlot = master.slotIndex;
            for (let i = activeBuffs.length - 1; i >= 0; i--) {
              if (activeBuffs[i].id === "_m7hunt_master_spd" || activeBuffs[i].id === "_m7hunt_e1_spd") {
                activeBuffs.splice(i, 1);
              }
            }
            activeBuffs.push({
              id: "_m7hunt_master_spd",
              label: "師匠(速度+10%)",
              sourceSlot: master.slotIndex,
              target: "self",
              remainingTurns: 99,
              stacks: 1,
              maxStacks: 1,
              mods: { spdPct: 10 },
            });
            if (actor.slot.eidolon >= 1) {
              activeBuffs.push({
                id: "_m7hunt_e1_spd",
                label: "E1(自身速度+10%)",
                sourceSlot: actor.slotIndex,
                target: "self",
                remainingTurns: 99,
                stacks: 1,
                maxStacks: 1,
                mods: { spdPct: 10 },
              });
            }
          }
        } else if (spec.category === "basic") {
          applyM7MasterPathAdditional(1);
          addM7HuntCharge(1);
        } else if (spec.category === "ultimate") {
          m7HuntUltBuffNext = true;
        }
      } else if (m7HuntMasterSlot >= 0 && actor.slotIndex === m7HuntMasterSlot && spec.category !== "technique") {
        if (spec.multiplier > 0 || spec.category === "ultimate") {
          addM7HuntCharge(1);
        }
        const isMasterBasicOrSkill =
          spec.category === "basic" ||
          spec.category === "enhancedBasic" ||
          spec.category === "skill" ||
          spec.category === "enhancedSkill";
        if (m7HuntActor.slot.eidolon >= 2 && isMasterBasicOrSkill && spec.multiplier > 0 && !m7HuntE2UsedThisTurn) {
          m7HuntE2UsedThisTurn = true;
          const breakMult = !isM7MasterDmgPath() ? 2 : 1;
          executeSkill(
            m7HuntActor,
            {
              label: "E2雪白の刃(追撃)",
              category: "fua",
              scaleStat: "atk",
              multiplier: 0.6,
              toughness: 10 * breakMult,
              epGain: 0,
              spDelta: 0,
            },
            true,
          );
          applyM7MasterPathAdditional(1);
          addM7HuntCharge(1);
        }
      }
    }
    // === #47 ジェイド ＆ されど希望の銘は無価 (lc_23028) ===
    if (actor.lc.id === "lc_23028" && (spec.category === "basic" || spec.category === "enhancedBasic")) {
      applyDynamicBuffs(actor.slotIndex, [
        { id: "lc_23028_def", label: "希望の銘(追撃/必殺防御無視)", target: "self", durationTurns: 2, mods: {} },
      ]);
    }
    // ホタル一時バフ解除＆通常スキルHP40%消費/EP144固定回復＆E2撃破時追加ターン＆夢が帰り着く場所「敗走」付与
    if (addedFireflyTmpBuff || addedWhereaboutsTmpBuff) {
      for (let i = activeBuffs.length - 1; i >= 0; i--) {
        if (
          (addedFireflyTmpBuff && activeBuffs[i].id === "_firefly_enh_atk_tmp") ||
          (addedWhereaboutsTmpBuff && activeBuffs[i].id === "_lc_whereabouts_rout_tmp")
        ) {
          activeBuffs.splice(i, 1);
        }
      }
    }
    if (actor.char.id === "firefly" && spec.category === "skill") {
      gainEp(actor, actor.maxEp * 0.6, true); // 最大EP60%(144)固定回復
      if (castoriceActor) applyCastoriceHpLossReaction(actor.stats.hp * 0.4);
    }
    if (
      actor.lc.id === "whereabouts_should_dreams_rest" &&
      (didBreakNow || superBreakDmg > 0)
    ) {
      const s = Math.max(1, Math.min(5, actor.slot.superimpose));
      fireflyLcRoutTurns = 2;
      fireflyLcRoutOwnerSlot = actor.slotIndex;
      fireflyLcRoutVuln = 24 + ((40 - 24) * (s - 1)) / 4;
    }
    // ホタル強化版A2「αモジュール-アンチラグバースト」：完全燃焼中の強化攻撃で弱点撃破時、カウントダウン10%遅延（最大3回）
    if (
      actor.char.id === "firefly" &&
      currentAv < fireflyCombustionEndAv &&
      (spec.category === "enhancedBasic" || spec.category === "enhancedSkill") &&
      didBreakNow &&
      fireflyA2DelayCount < 3
    ) {
      fireflyA2DelayCount += 1;
      fireflyCombustionEndAv += (10000 / 70) * 0.1;
    }
    if (
      actor.char.id === "firefly" &&
      actor.slot.eidolon >= 2 &&
      currentAv < fireflyCombustionEndAv &&
      (spec.category === "enhancedBasic" || spec.category === "enhancedSkill") &&
      didBreakNow &&
      !fireflyE2Cooldown
    ) {
      fireflyE2Cooldown = true;
      fireflyE2JustTriggered = true;
      actor.nextAv = currentAv; // E2追加ターン獲得
    }
    // === #49 ブートヒル(強化V1)：必殺40%遅延＆黄昏の狩場・敵撃破で天賦+1＆決闘敵撃破でスキル+1・天賦「5発の銃弾」180%+20%/層(終焉逆撃破時は会心＆未撃破発動) ===
    if (boothillActor && didBreakNow) {
      grantBoothillPocket(); // 天賦：敵撃破でポケット+1(超過時は的中スタック)
      if (boothillDuelTurns > 0) {
        grantBoothillPocket(); // スキル：決闘対象撃破でさらにポケット+1
      }
    }
    if (actor.char.id === "boothill") {
      if (spec.category === "ultimate") {
        enemyNextAv += (10000 / Math.max(50, settings.enemySpd)) * 0.4;
        applyDynamicBuffs(actor.slotIndex, [
          {
            id: "boothill_twilight",
            label: "黄昏の狩場(撃破ダメ+20%)",
            target: "self",
            durationTurns: 2,
            mods: { breakDmgBonus: 20 },
          },
        ]);
      } else if (spec.category === "enhancedBasic" && (enemyBroken || hasFinalityParty)) {
        const bEff = getEffectiveModsAndStats(actor, activeBuffs);
        const totalStacks = boothillPocket + boothillOverflowStacks;
        const pocketMult = 1.8 + 0.2 * totalStacks;
        const maxToughCap = Math.min(160, settings.enemyToughness);
        const toughFactor = maxToughCap / 40 + 0.5;
        const lcDefIg =
          actor.lc.id === "lc_23027"
            ? 20 + ((32 - 20) * (Math.max(1, Math.min(5, actor.slot.superimpose)) - 1)) / 4
            : 0;
        const defIg = (bEff.effMods.defIgnore ?? 0) + (actor.slot.eidolon >= 1 ? 20 : 0) + lcDefIg;
        const defM = calcDefMult(settings.enemyLevel, defIg);
        const resM = calcResMult(settings.enemyBaseRes, bEff.effMods.resPen ?? 0);
        const duelVuln = boothillDuelTurns > 0 ? 30 + (actor.slot.eidolon >= 4 ? 12 : 0) : 0;
        const retroVuln = hasFinalityParty ? (bEff.effMods.retroVuln ?? 0) : 0;
        const vulnM =
          1 + ((bEff.effMods.vuln ?? 0) + (bEff.effMods.breakVuln ?? 0) + duelVuln + retroVuln) / 100;
        const revBonusMult = hasFinalityParty
          ? (1 + ((bEff.effMods.baseRetroDmg ?? 0) + (bEff.effMods.baseRevBreakDmg ?? 0)) / 100) *
            (1 + ((bEff.effMods.retroDmg ?? 0) + (bEff.effMods.revBreakDmg ?? 0)) / 100) *
            (1 + (bEff.effMods.finalAmp ?? 0) / 100)
          : 1.0;
        const critMult = hasFinalityParty
          ? 1 + (Math.min(100, bEff.cr) / 100) * (bEff.cd / 100)
          : 1.0;
        const baseBreak =
          BREAK_BASE_DMG_LV80 *
          2.0 *
          toughFactor *
          (1 + bEff.be / 100) *
          (1 + (bEff.effMods.breakDmgBonus ?? 0) / 100) *
          revBonusMult *
          critMult *
          defM *
          resM *
          vulnM;
        const singleBreak = baseBreak * pocketMult;
        const adjCount = Math.min(2, Math.max(0, settings.enemyCount - 1));
        const e6Extra =
          actor.slot.eidolon >= 6 ? singleBreak * (0.4 + 0.7 * adjCount) : 0;
        const totalTalentBreak = singleBreak + e6Extra;
        addDamage(actor, "break", totalTalentBreak, `5発の銃弾(${totalStacks}層)`, true, bEff.buffCount);
        const trueMult = (bEff.effMods.trueDmgMult ?? 0) / 100;
        if (trueMult > 0) {
          addDamage(actor, "trueDmg", totalTalentBreak * trueMult, "5発の銃弾(確定)", false, bEff.buffCount);
        }
        if (boothillOverflowStacks > 0) {
          boothillOverflowStacks = 0;
          syncBoothillOverflowBuff();
        }
      }
    }
    // === #50 ロビン ＆ 光あふれる夜 (lc_23026) ===
    if (spec.multiplier > 0 && spec.category !== "technique") {
      for (const a of actors) {
        if (a.lc.id === "lc_23026") {
          nightglowCantillation[a.slotIndex] = Math.min(5, nightglowCantillation[a.slotIndex] + 1);
          syncNightglowCantillation(a.slotIndex);
        }
      }
    }
    if (actor.lc.id === "lc_23026" && spec.category === "ultimate" && actor.char.id !== "robin") {
      applyNightglowCadenza(actor);
    }
    if (robinActor) {
      if (actor.char.id === "robin" && spec.category === "skill") {
        robinSkillTurns = 3;
        for (let i = activeBuffs.length - 1; i >= 0; i--) {
          if (activeBuffs[i].id === "_robin_skill_team") activeBuffs.splice(i, 1);
        }
        activeBuffs.push({
          id: "_robin_skill_team",
          label: "飛翔のアリア(味方与ダメ+50%)",
          sourceSlot: robinActor.slotIndex,
          target: "team",
          remainingTurns: 99,
          stacks: 1,
          maxStacks: 1,
          mods: { dmgBonus: 50 },
        });
      }
      if (spec.multiplier > 0 && spec.category !== "technique" && actor.slotIndex !== robinActor.slotIndex) {
        // 天賦：味方攻撃ごとにEP+2(E2:+3)
        gainEp(robinActor, robinActor.slot.eidolon >= 2 ? 3 : 2, false);
        // 協奏中：ロビンATK 120% 物理付加ダメ（CR100%・CD150%固定、E6は8回までCD600%固定）
        if (currentAv < robinConcertoEndAv) {
          const rEff = getEffectiveModsAndStats(robinActor, activeBuffs);
          const isE6Boost = robinE6HitsLeft > 0;
          if (isE6Boost) robinE6HitsLeft -= 1;
          const fixedCd = isE6Boost ? 6.0 : 1.5;
          const defM = calcDefMult(settings.enemyLevel, rEff.effMods.defIgnore ?? 0);
          const resM = calcResMult(settings.enemyBaseRes, rEff.effMods.resPen ?? 0);
          const vulnM = 1 + (rEff.effMods.vuln ?? 0) / 100;
          const toughM = enemyBroken ? 1.0 : 0.9;
          const dmgM = 1 + (rEff.dmgBonus + (rEff.effMods.categoryDmgBonus?.additional ?? 0)) / 100;
          const concertoDmg = rEff.atk * 1.2 * (1 + fixedCd) * dmgM * defM * resM * vulnM * toughM;
          addDamage(robinActor, "additional", concertoDmg, isE6Boost ? "協奏付加ダメ(E6)" : "協奏付加ダメ", false, rEff.buffCount);
          const trueMult = (rEff.effMods.trueDmgMult ?? 0) / 100;
          if (trueMult > 0) {
            addDamage(robinActor, "trueDmg", concertoDmg * trueMult, "協奏付加(確定)", false, rEff.buffCount);
          }
        }
      }
    }
    // === #51 開拓者・調和（E1初回スキルSP+1・必殺3Tバックダンス） ===
    if (actor.char.id === "trailblazer_harmony") {
      if (spec.category === "skill" && actor.slot.eidolon >= 1 && !tbhE1Used) {
        tbhE1Used = true;
        sp = Math.min(maxSp, sp + 1);
        spGenerated += 1;
        actor.spGenCount += 1;
        checkArcherA6SpGain();
      } else if (spec.category === "ultimate") {
        tbhBackupTurns = 3;
        syncTbhBackupBuffs();
        syncTbhE4Buff();
      }
    }
    // === #52 アベンチュリン ＆ 運命は常に不公平 (lc_23023) ===
    if (actor.lc.id === "lc_23023") {
      if (actor.char.path === "preservation" && spec.category === "skill" && actor.char.id !== "aventurine") {
        triggerUnjustDestinyCd(actor);
      }
      if (isFuaTreat && spec.multiplier > 0) {
        const s = Math.max(1, Math.min(5, actor.slot.superimpose));
        const vuln = 10 + ((16 - 10) * (s - 1)) / 4;
        applyDynamicBuffs(actor.slotIndex, [
          { id: "lc_23023_vuln", label: `オールイン(敵被ダメ+${vuln}%)`, target: "enemy", durationTurns: 2, mods: { vuln } },
        ]);
      }
    }
    if (aventurineActor) {
      if (actor.char.id === "aventurine") {
        syncAventurineBuffs();
        if (spec.category === "basic" && actor.slot.eidolon >= 2) {
          applyDynamicBuffs(actor.slotIndex, [
            { id: "aventurine_e2_res", label: "E2(敵全耐性-12%)", target: "enemy", durationTurns: 3, mods: { resPen: 12 } },
          ]);
        } else if (spec.category === "skill") {
          grantAventurineShield(actor);
        } else if (spec.category === "ultimate") {
          applyDynamicBuffs(actor.slotIndex, [
            { id: "aventurine_unnerved", label: "動揺(被弾時CD+15%)", target: "enemy", durationTurns: 3, mods: { cd: 15 } },
          ]);
          if (actor.slot.eidolon >= 1) {
            grantAventurineShield(actor);
          }
          addAventurineBet(4); // ランダム1〜7の期待値4
        }
      } else if (
        aventurineShieldTurns > 0 &&
        isFuaTreat &&
        spec.multiplier > 0 &&
        aventurineA6FuaCount < 3
      ) {
        aventurineA6FuaCount += 1;
        addAventurineBet(1);
      }
    }
    // === #53 ギャラガー（秘技2T/必殺2T[E4:3T]「酩酊」被弱点撃破+12%、E2スキル2T効果抵抗+30%） ===
    if (actor.char.id === "gallagher") {
      if (spec.category === "technique" || spec.category === "ultimate") {
        const dur = spec.category === "ultimate" && actor.slot.eidolon >= 4 ? 3 : 2;
        applyDynamicBuffs(actor.slotIndex, [
          {
            id: "gallagher_besotted",
            label: "酩酊(被撃破ダメ+12%)",
            target: "enemy",
            durationTurns: dur,
            mods: { breakVuln: 12 },
          },
        ]);
      } else if (spec.category === "skill" && actor.slot.eidolon >= 2) {
        applyDynamicBuffs(actor.slotIndex, [
          { id: "gallagher_e2_res", label: "E2(効果抵抗+30%)", target: "carry", durationTurns: 2, mods: { effRes: 30 } },
        ]);
      }
    }
    // ロビン・夏空の歌の精霊攻撃は敵被ダメデバフ付与/更新扱い（黄泉残夢連動）
    if (actor.char.id === "robin_summer" && spec.category === "memo") {
      acheronDebuffFlagInSkill = true;
    }
    // === #54 黄泉（スキル残夢+1、必殺単体72%+A6バウンス150%＆四相断我還元、デバフ付与連動残夢+1） ===
    if (acheronActor) {
      if (actor.char.id === "acheron") {
        if (spec.category === "skill") {
          addAcheronSlashedDream(1);
        } else if (spec.category === "ultimate" && spec.label === "残夢染める繚乱の一太刀") {
          const hadA6 = activeBuffs.some((b) => b.id === "acheron_a6_dmg");
          const lcBonus =
            actor.lc.id === "along_the_passing_shore"
              ? (24 + ((40 - 24) * (Math.max(1, Math.min(5, actor.slot.superimpose)) - 1)) / 4) * 2
              : 0;
          const subRes = calcSkillDamage({
            actor,
            spec: {
              label: "啼沢斬り(単体)+雷心(6hit)",
              category: "ultimate",
              scaleStat: "atk",
              multiplier: 2.22 * getAcheronAbyssMult(),
              toughness: 0,
              epGain: 0,
              spDelta: 0,
              extraCr: actor.slot.eidolon >= 1 && activeBuffs.some((b) => b.target === "enemy") ? 18 : 0,
              extraDmgPct: lcBonus + (hadA6 ? 0 : 67.5),
              extraResPen: 20 + (actor.slot.eidolon >= 6 ? 20 : 0),
              extraVuln: actor.slot.eidolon >= 4 ? 8 : 0,
            },
            settings,
            enemyBroken,
            activeBuffs,
          });
          addDamage(actor, "ultimate", subRes.mainDmg, "啼沢斬り(単体)+雷心(6hit)", false, subRes.buffCount);
          if (subRes.trueDmg > 0) addDamage(actor, "trueDmg", subRes.trueDmg, "黄泉必殺単体(確定)", false, subRes.buffCount);
          applyDynamicBuffs(actor.slotIndex, [
            { id: "acheron_a6_dmg", label: "雷心(与ダメ+90%)", target: "self", durationTurns: 3, mods: { dmgBonus: 90 } },
          ]);
          acheronInUlt = false;
          acheronDebuffFlagInSkill = false;
          if (acheronQuadrivalent > 0) {
            const restore = acheronQuadrivalent;
            acheronQuadrivalent = 0;
            addAcheronSlashedDream(restore);
          }
        }
      }
      if (
        !acheronInUlt &&
        spec.category !== "technique" &&
        (acheronDebuffFlagInSkill ||
          (actor.char.path === "nihility" &&
            actor.char.id !== "acheron" &&
            spec.multiplier > 0 &&
            (spec.category === "basic" || spec.category === "skill" || spec.category === "ultimate")))
      ) {
        acheronDebuffFlagInSkill = false;
        addAcheronSlashedDream(1);
      } else {
        acheronDebuffFlagInSkill = false;
      }
      // 黄泉 奇縁星魂「虚空の狭間を一瞥…霜に眠る枯骨」：味方が集真赤敵を攻撃後、1T1回追加攻撃(必殺扱い・全体300%+ランダム単体80%×6hit・残夢+1・削靭10)
      if (
        acheronKienOn &&
        !acheronKienUsedThisTurn &&
        !acheronKienFuaInProgress &&
        !acheronInUlt &&
        spec.multiplier > 0 &&
        spec.category !== "technique" &&
        spec.label !== "奇縁星魂(追撃)"
      ) {
        acheronKienUsedThisTurn = true;
        acheronKienFuaInProgress = true;
        const aoeEquiv = 3.0 + 4.8 / Math.max(1, settings.enemyCount);
        executeSkill(
          acheronActor,
          {
            label: "奇縁星魂(追撃)",
            category: "fua",
            scaleStat: "atk",
            multiplier: aoeEquiv,
            aoe: true,
            toughness: 10,
            epGain: 0,
            spDelta: 0,
          },
          true,
        );
        addAcheronSlashedDream(1);
        acheronKienFuaInProgress = false;
      }
    }
    // === #55 ミーシャ（スキル段数+1＆E6次スキル後SP+1） ===
    if (actor.char.id === "misha" && spec.category === "skill") {
      mishaUltHits = Math.min(10, mishaUltHits + 1);
      if (mishaE6NextSkillSp) {
        mishaE6NextSkillSp = false;
        sp = Math.min(maxSp, sp + 1);
        spGenerated += 1;
        actor.spGenCount += 1;
        checkArcherA6SpGain();
      }
    }
    // === #56 花火（スキル実効CD×24%[E6:54%]+45%・必殺2T[E1:3T]奇怪な謎＆E4 SP+1追加＆人生は遊びSP回復カウント） ===
    if (actor.char.id === "sparkle") {
      if (spec.category === "skill") {
        if (actor.relic.id === "sacerdos" && actors[0]) {
          applyDynamicBuffs(actors[0].slotIndex, [
            { id: `sacerdos_cd_${actor.slotIndex}`, label: "司祭4pc(CD+18%)", target: "self", durationTurns: 2, maxStacks: 2, mods: { cd: 18 } },
          ]);
        }
        const spEff = getEffectiveModsAndStats(actor, activeBuffs);
        const ratio = actor.slot.eidolon >= 6 ? 0.54 : 0.24;
        const cdBonus = spEff.cd * ratio + 45;
        sparkleLastSkillCd = cdBonus;
        const spreadTeam = actor.slot.eidolon >= 6 && sparkleCipherTurns > 0;
        applyDynamicBuffs(actor.slotIndex, [
          {
            id: "sparkle_skill_cd",
            label: `夢を泳ぐ魚(CD+${cdBonus.toFixed(1)}%/全耐性貫通+10%)`,
            target: spreadTeam ? "team" : "carry",
            durationTurns: 2,
            mods: { cd: cdBonus, resPen: 10 }, // Ver.4.0強化版A6「夜想曲」：スキルCDバフ保有味方に全属性耐性貫通+10%
          },
        ]);
      } else if (spec.category === "ultimate") {
        sparkleCipherTurns = actor.slot.eidolon >= 1 ? 3 : 2;
        const baseUltSp = (spec.spToParty ?? 6) + (actor.slot.eidolon >= 4 ? 1 : 0);
        if (actor.slot.eidolon >= 4) {
          if (sp + 1 > maxSp) {
            sparkleOverflowSp += 1;
          } else {
            sp += 1;
          }
          spGenerated += 1;
          actor.spGenCount += 1;
          checkArcherA6SpGain();
        }
        onSpRecoveredByActor(actor, baseUltSp);
        syncSparkleBuffs();
        if (actor.slot.eidolon >= 6 && sparkleLastSkillCd > 0) {
          applyDynamicBuffs(actor.slotIndex, [
            {
              id: "sparkle_skill_cd",
              label: `夢を泳ぐ魚E6拡散(CD+${sparkleLastSkillCd.toFixed(1)}%)`,
              target: "team",
              durationTurns: 2,
              mods: { cd: sparkleLastSkillCd },
            },
          ]);
        }
      }
    }
    // === #57 ブラックスワン ＆ 時間の記憶を再構築して (reforged_remembrance) ===
    if (actor.lc.id === "reforged_remembrance" && spec.multiplier > 0 && spec.category !== "technique") {
      const dotTypes = getPresentDotTypesCount();
      if (dotTypes > reforgedProphetStacks[actor.slotIndex]) {
        reforgedProphetStacks[actor.slotIndex] = Math.min(4, dotTypes);
        syncReforgedLcAtk(actor.slotIndex);
      }
    }
    if (bsActor) {
      if (actor.char.id === "black_swan") {
        if (spec.category === "basic") {
          // Ver.4.0強化版：通常攻撃でもアルカナ5層＆防御ダウン維持
          applyDynamicBuffs(actor.slotIndex, [
            { id: "bs_skill_def", label: "偽神の黄昏(敵防御-20.8%)", target: "enemy", durationTurns: 3, mods: { defIgnore: 20.8 } },
          ]);
          addBsArcana(1 + getPresentDotTypesCount());
        } else if (spec.category === "skill") {
          applyDynamicBuffs(actor.slotIndex, [
            { id: "bs_skill_def", label: "偽神の黄昏(敵防御-20.8%)", target: "enemy", durationTurns: 3, mods: { defIgnore: 20.8 } },
          ]);
          addBsArcana(1 + getPresentDotTypesCount());
        } else if (spec.category === "ultimate") {
          bsEpiphanyTurns = 2;
          bsEpiphanyKeepReady = true;
          bsE4EpReady = true;
          syncBsDynamicBuffs();
        }
      } else if (bsActor.slot.eidolon >= 6 && spec.multiplier > 0 && spec.category !== "technique") {
        addBsArcana(1);
      }
    }
    // === #58 Dr.レイシオ（スキルA4デバフ＆A2帰納累積＆天賦追撃、必殺智者の短慮2[E6:3]回＆他味方攻撃連動追撃） ===
    if (ratioActor) {
      if (actor.char.id === "dr_ratio") {
        if (spec.category === "skill") {
          applyDynamicBuffs(actor.slotIndex, [
            { id: "ratio_a4_res", label: "演繹(敵効果抵抗-10%)", target: "enemy", durationTurns: 2, mods: {} },
          ]);
          const db = getEnemyDebuffCount();
          const cap = actor.slot.eidolon >= 1 ? 10 : 6;
          ratioSummationStacks = Math.min(cap, ratioSummationStacks + db);
          syncRatioSummationBuff();
          const prob = Math.min(1, 0.4 + 0.2 * db);
          triggerRatioTalentFua("我思う、故に我あり(スキル)", prob);
        } else if (spec.category === "ultimate") {
          ratioWisemanCharges = actor.slot.eidolon >= 6 ? 3 : 2;
        }
      } else if (
        ratioWisemanCharges > 0 &&
        spec.multiplier > 0 &&
        spec.category !== "technique"
      ) {
        ratioWisemanCharges -= 1;
        triggerRatioTalentFua("我思う、故に我あり(智者の短慮)", 1.0);
      }
    }
    // === #59 雪衣（削靭連動で「悪業」蓄積→上限で3hit追撃発動） ===
    if (xueyiActor && spec.toughness > 0 && !(actor.char.id === "xueyi" && spec.category === "fua")) {
      if (actor.char.id === "xueyi") {
        const hitEnemies = spec.aoe
          ? Math.max(1, settings.enemyCount)
          : spec.blastRatio
            ? 1 + Math.min(2, Math.max(0, settings.enemyCount - 1)) * 0.5
            : 1;
        const karmaGain = Math.max(1, Math.round((spec.toughness / 10) * hitEnemies));
        addXueyiKarma(karmaGain);
      } else {
        addXueyiKarma(1);
      }
    }
    // === #60 ルアン・メェイ ＆ 鏡の中の私 (lc_23019) ===
    if (actor.lc.id === "lc_23019" && spec.category === "ultimate") {
      const s = Math.max(1, Math.min(5, actor.slot.superimpose));
      const dmgB = 24 + ((40 - 24) * (s - 1)) / 4;
      applyDynamicBuffs(actor.slotIndex, [
        { id: "lc_23019_dmg", label: `鏡の中の私(味方与ダメ+${dmgB}%)`, target: "team", durationTurns: 3, mods: { dmgBonus: dmgB } },
      ]);
      if (getEffectiveModsAndStats(actor, activeBuffs).be >= 150) {
        sp = Math.min(maxSp, sp + 1);
        spGenerated += 1;
        actor.spGenCount += 1;
        checkArcherA6SpGain();
        onSpRecoveredByActor(actor, 1);
      }
    }
    if (ruanMeiActor) {
      if (actor.char.id === "ruan_mei") {
        if (spec.category === "skill") {
          rmSkillTurns = 3;
          syncRuanMeiBuffs();
        } else if (spec.category === "ultimate") {
          rmZoneTurns = actor.slot.eidolon >= 6 ? 3 : 2;
          syncRuanMeiBuffs();
        }
      }
      if (rmZoneTurns > 0 && spec.multiplier > 0 && spec.category !== "technique") {
        rmThanatoplumApplied = true;
      }
    }
    // === #61 寒鴉（スキル承負付与＆E2速度+20%、必殺2T[E4:3T]速度20%+ATK60%、承負2攻撃ごとSP+1＆天賦与ダメ+30/40%＆A2/A6） ===
    if (hanyaActor) {
      if (actor.char.id === "hanya") {
        if (spec.category === "skill") {
          hanyaBurdenActive = true;
          hanyaBurdenHits = 0;
          hanyaBurdenSpLeft = 2;
          if (actor.slot.eidolon >= 2) {
            applyDynamicBuffs(actor.slotIndex, [
              { id: "hanya_e2_spd", label: "E2(速度+20%)", target: "self", durationTurns: 1, mods: { spdPct: 20 } },
            ]);
          }
        } else if (spec.category === "ultimate") {
          const e2Spd = activeBuffs.some((b) => b.id === "hanya_e2_spd" && b.sourceSlot === actor.slotIndex)
            ? actor.char.base.spd * 0.2
            : 0;
          const spdShare = (actor.stats.spd + e2Spd) * 0.2;
          const dur = actor.slot.eidolon >= 4 ? 3 : 2;
          applyDynamicBuffs(actor.slotIndex, [
            {
              id: "hanya_ult_carry",
              label: `十王の勅令(速度+${spdShare.toFixed(1)}/ATK+60%)`,
              target: "carry",
              durationTurns: dur,
              mods: { spdFlat: spdShare, atkPct: 60 },
            },
          ]);
        }
      }
      const isTriggerAction =
        spec.multiplier > 0 &&
        (spec.category === "basic" ||
          spec.category === "enhancedBasic" ||
          spec.category === "skill" ||
          spec.category === "enhancedSkill" ||
          spec.category === "ultimate");
      if (hanyaBurdenActive && isTriggerAction) {
        const tDmg = hanyaActor.slot.eidolon >= 6 ? 40 : 30;
        applyDynamicBuffs(actor.slotIndex, [
          { id: `hanya_talent_dmg_${actor.slotIndex}`, label: `懲悪(与ダメ+${tDmg}%)`, target: "self", durationTurns: 2, mods: { dmgBonus: tDmg } },
        ]);
        hanyaBurdenHits += 1;
        if (hanyaBurdenHits >= 2 && hanyaBurdenSpLeft > 0) {
          hanyaBurdenHits = 0;
          hanyaBurdenSpLeft -= 1;
          sp = Math.min(maxSp, sp + 1);
          spGenerated += 1;
          hanyaActor.spGenCount += 1;
          checkArcherA6SpGain();
          onSpRecoveredByActor(hanyaActor, 1);
          applyDynamicBuffs(actor.slotIndex, [
            { id: `hanya_a2_atk_${actor.slotIndex}`, label: "録事(ATK+10%)", target: "self", durationTurns: 1, mods: { atkPct: 10 } },
          ]);
          gainEp(hanyaActor, 2, false);
          if (hanyaBurdenSpLeft <= 0) {
            hanyaBurdenActive = false;
          }
        }
      }
    }
    // === #62 アルジェンティ（命中敵毎EP+3＆栄達+1、必殺6hitバウンス570%追加実行） ===
    if (actor.char.id === "argenti") {
      if (
        spec.category === "basic" ||
        spec.category === "skill" ||
        (spec.category === "ultimate" && spec.label === "「我」が授けし至上の勲章")
      ) {
        const hitEnemies = spec.aoe ? Math.max(1, settings.enemyCount) : 1;
        gainEp(actor, hitEnemies * 3, false);
        addArgentiApotheosis(hitEnemies);
      }
      if (spec.category === "ultimate" && spec.label === "「我」が授けし至上の勲章") {
        executeSkill(
          actor,
          {
            label: "至上の勲章(6hitバウンス)",
            category: "ultimate",
            scaleStat: "atk",
            multiplier: 5.7, // 95% × 6ヒット
            toughness: 30,
            epGain: 0,
            spDelta: 0,
          },
          true,
        );
      }
    }
    // === #63 フォフォ ＆ 驚魂の夜 (night_of_fright) ===
    if (spec.category === "ultimate") {
      for (const a of actors) {
        if (a.lc.id === "night_of_fright") {
          triggerNightOfFrightHealStack(a, 0);
        }
      }
      if (huohuoActor && huohuoSacrificedTurns > 0) {
        triggerHuohuoTalentHeal(actor.slotIndex);
      }
    }
    if (actor.lc.id === "night_of_fright" && actor.char.path === "abundance" && actor.char.id !== "huohuo" && spec.category === "skill") {
      triggerNightOfFrightHealStack(actor, 0);
    }
    if (actor.char.id === "huohuo") {
      if (spec.category === "skill") {
        huohuoSacrificedTurns = actor.slot.eidolon >= 1 ? 3 : 2;
        syncHuohuoE1Spd();
        for (const ally of actors) {
          onHuohuoHealAlly(ally.slotIndex);
        }
      } else if (spec.category === "ultimate") {
        // Ver.4.2強化版：必殺技で厄払いの継続時間を+1T延長
        huohuoSacrificedTurns += 1;
        syncHuohuoE1Spd();
        for (const other of actors) {
          if (other.slotIndex === actor.slotIndex) continue;
          if (!other.char.specialUltStacks && other.maxEp > 0) {
            gainEp(other, other.maxEp * 0.2, true);
          }
          // Ver.4.2強化版：最大EP160以上の味方へ追加ATK+24%（合計ATK+64%）
          const atkBonus = other.maxEp >= 160 ? 64 : 40;
          applyDynamicBuffs(other.slotIndex, [
            { id: `huohuo_ult_atk_${other.slotIndex}`, label: `シッポ(ATK+${atkBonus}%)`, target: "self", durationTurns: 2, mods: { atkPct: atkBonus } },
          ]);
        }
      }
    }
    // === #64 トパーズ＆カブ ＆ 悩んで笑って (lc_23016) ===
    if (actor.lc.id === "lc_23016" && isFuaTreat && spec.multiplier > 0) {
      const s = Math.max(1, Math.min(5, actor.slot.superimpose));
      const cdPer = 12 + ((20 - 12) * (s - 1)) / 4;
      applyDynamicBuffs(actor.slotIndex, [
        {
          id: "lc_23016_tame",
          label: `従順(味方CD+${cdPer}%/層)`,
          target: "enemy",
          durationTurns: 99,
          maxStacks: 2,
          mods: { cd: cdPer },
        },
      ]);
    }
    if (topazActor) {
      if (actor.char.id === "topaz") {
        if (spec.category === "ultimate") {
          topazWindfallLeft = actor.slot.eidolon >= 6 ? 3 : 2;
        } else if (spec.label.startsWith("支払困難？")) {
          if (spec.label.includes("心躍る上昇幅")) {
            topazWindfallLeft = Math.max(0, topazWindfallLeft - 1);
            gainEp(actor, 10, false); // A6
          }
          if (topazTechEpReady) {
            topazTechEpReady = false;
            gainEp(actor, 60, false); // 秘技初回EP+60
          }
        }
      }
      if (spec.multiplier > 0 && spec.category !== "technique") {
        if (isFuaTreat) {
          if (topazActor.slot.eidolon >= 1) {
            topazE1Stacks = Math.min(2, topazE1Stacks + 1);
          }
          advanceTopazNumby();
        } else if (
          topazWindfallLeft > 0 &&
          (spec.category === "basic" ||
            spec.category === "enhancedBasic" ||
            spec.category === "skill" ||
            spec.category === "enhancedSkill" ||
            spec.category === "ultimate")
        ) {
          advanceTopazNumby();
        }
      }
    }
    // === #65 桂乃芬（秘技火喰い、通常/スキル燃焼＆E1/E2、必殺燃焼限定92%起爆） ===
    if (actor.char.id === "guinaifen") {
      if (spec.category === "technique") {
        const cap = actor.slot.eidolon >= 6 ? 4 : 3;
        applyGuinaifenFirekiss(Math.min(cap, Math.max(1, Math.round(4 / Math.max(1, settings.enemyCount)))));
      } else if (spec.category === "basic" || spec.category === "skill") {
        if ((guinaifenBurnTurns > 0 || jiaoqiuAshenStacks > 0) && actor.slot.eidolon >= 2) {
          guinaifenE2Enhanced = true;
        }
        guinaifenBurnTurns = 2;
        if (spec.category === "skill" && actor.slot.eidolon >= 1) {
          applyDynamicBuffs(actor.slotIndex, [
            { id: "guinaifen_e1_res", label: "E1(敵効果抵抗-10%)", target: "enemy", durationTurns: 2, mods: {} },
          ]);
        }
      } else if (spec.category === "ultimate") {
        // 燃焼状態のみ92%で起爆
        const e1Mult = hysilensActor && hysilensActor.slot.eidolon >= 1 ? 1.16 : 1.0;
        let burnDetCount = 0;
        for (const a of actors) {
          if (!a.char.dotSpec) continue;
          const isBurn = a.char.id === "guinaifen" || a.char.id === "jiaoqiu" || a.char.element === "fire";
          if (!isBurn) continue;
          if (a.char.id === "guinaifen" && guinaifenBurnTurns <= 0) continue;
          if (a.char.id === "jiaoqiu" && jiaoqiuAshenStacks <= 0) continue;
          const jqE2Mult = a.char.id === "jiaoqiu" && a.slot.eidolon >= 2 ? 480 / 180 : 1.0;
          const guiMult = a.char.id === "guinaifen" && guinaifenE2Enhanced ? 2.582 / 2.182 : 1.0;
          const lcDotDef = getReforgedLcDotDefIgnore(a);
          const detDmg = calcDotDamage(
            a,
            settings,
            enemyBroken,
            activeBuffs,
            0.92 * e1Mult * jqE2Mult * guiMult,
            lcDotDef,
            0,
          );
          addDamage(a, "dot", detDmg, `${a.char.dotSpec.label}(桂乃芬起爆)`, true);
          applyGuinaifenFirekiss(1);
          if (a.char.id === "guinaifen" && a.slot.eidolon >= 4) gainEp(a, 2, false);
          burnDetCount += 1;
        }
        if (burnDetCount > 0) {
          if (bsActor) addBsArcana(Math.min(3, burnDetCount));
          triggerHysilensZoneBonusDot(burnDetCount, "燃焼起爆");
        }
      }
    }
    // === #66 鏡流（強化後） ＆ この身は剣なり (lc_23014) ===
    if (actor.lc.id === "lc_23014" && spec.multiplier > 0 && spec.category !== "technique") {
      swordEclipseStacks[actor.slotIndex] = 0;
    }
    if (actor.char.id === "jingliu") {
      if (actor.slot.eidolon >= 1 && (spec.category === "enhancedSkill" || spec.category === "ultimate")) {
        const e1Res = calcSkillDamage({
          actor,
          spec: {
            label: "E1天関を犯す月(HP80%)",
            category: spec.category,
            scaleStat: "hp",
            multiplier: 0.8,
            toughness: 0,
            epGain: 0,
            spDelta: 0,
          },
          settings,
          enemyBroken,
          activeBuffs,
        });
        addDamage(actor, spec.category, e1Res.mainDmg, "E1天関を犯す月(HP80%)", false, e1Res.buffCount);
        if (e1Res.trueDmg > 0) addDamage(actor, "trueDmg", e1Res.trueDmg, "E1(確定)", false, e1Res.buffCount);
      }
      if (spec.category === "skill") {
        addJlSyzygy(1);
      } else if (spec.category === "ultimate") {
        addJlSyzygy(1);
        if (actor.slot.eidolon >= 2) jlE2NextSkillDmg = true;
      } else if (spec.category === "enhancedSkill") {
        jlSyzygy = Math.max(0, jlSyzygy - 1);
        if (jlSyzygy <= 0) {
          jlTransmigration = false;
          jlMoonlight = 0;
          syncJingliuBuffs();
        }
      }
    }
    // === #67 リンクス（スキル2Tサバイバル反応最大HP7.5%[E6:13.5%]+200＆E4 1T ATK+3%HP） ===
    if (actor.char.id === "lynx" && spec.category === "skill") {
      const lynxHp = getEffectiveModsAndStats(actor, activeBuffs).hp;
      const hpRatio = actor.slot.eidolon >= 6 ? 0.135 : 0.075;
      const hpFlat = lynxHp * hpRatio + 200;
      applyDynamicBuffs(actor.slotIndex, [
        {
          id: "lynx_survival",
          label: `サバイバル反応(HP+${Math.round(hpFlat)})`,
          target: "carry",
          durationTurns: 2,
          mods: { hpFlat, ...(actor.slot.eidolon >= 6 ? { effRes: 30 } : {}) },
        },
        ...(actor.slot.eidolon >= 4
          ? [
              {
                id: "lynx_e4_atk",
                label: `E4(ATK+${Math.round(lynxHp * 0.03)})`,
                target: "carry" as const,
                durationTurns: 1,
                mods: { atkFlat: lynxHp * 0.03 },
              },
            ]
          : []),
      ]);
    }
    // === #68 符玄（スキル3T窮観の陣＆A2陣中再発動EP+20） ===
    if (actor.char.id === "fu_xuan" && spec.category === "skill") {
      if (fxMatrixTurns > 0) {
        gainEp(actor, 20, false); // A2「太乙神数」
      }
      fxMatrixTurns = 3;
      syncFuXuanMatrix();
    }
    // === #69 丹恒・飲月 ＆ 陽光より輝くもの (brighter_than_the_sun) ===
    if (
      actor.lc.id === "brighter_than_the_sun" &&
      (spec.category === "basic" || spec.category === "enhancedBasic")
    ) {
      const s = Math.max(1, Math.min(5, actor.slot.superimpose));
      const atkPer = 18 + ((30 - 18) * (s - 1)) / 4;
      const errPer = 6 + ((10 - 6) * (s - 1)) / 4;
      applyDynamicBuffs(actor.slotIndex, [
        {
          id: "lc_brighter_sun_roar",
          label: `龍吟(ATK+${atkPer}%/ERR+${errPer}%/層)`,
          target: "self",
          durationTurns: 2,
          maxStacks: 2,
          mods: { atkPct: atkPer, err: errPer },
        },
      ]);
    }
    if (dhilActor) {
      const dhilSquamaCap = dhilKienOn ? 4 : 3;
      if (actor.char.id === "danheng_il" && spec.category === "ultimate") {
        const gainSq = actor.slot.eidolon >= 2 ? 3 : 2;
        dhilSquama = Math.min(dhilSquamaCap, dhilSquama + gainSq);
        if (actor.slot.eidolon >= 2) {
          actor.nextAv = currentAv; // E2：行動順100%前進
        }
      } else if (actor.slotIndex !== dhilActor.slotIndex && spec.category === "ultimate" && dhilActor.slot.eidolon >= 6) {
        dhilE6ResStacks = Math.min(3, dhilE6ResStacks + 1);
      }
      // 丹恒・飲月 奇縁星魂「滄海に月沈み、波静まる」：味方がSP（逆鱗含む）を5消費するたび、3T与ダメ+240%＆6段全体500%(通常扱い)＆逆鱗+1
      if (dhilKienOn && !dhilKienFuaInProgress && spConsumed + dhilKienSquamaSpent - dhilKienSpSpentTracker >= 5) {
        dhilKienFuaInProgress = true;
        while (spConsumed + dhilKienSquamaSpent - dhilKienSpSpentTracker >= 5) {
          dhilKienSpSpentTracker += 5;
          applyDynamicBuffs(dhilActor.slotIndex, [
            { id: "dhil_kien_dmg", label: "奇縁星魂(与ダメ+240%)", target: "self", durationTurns: 3, mods: { dmgBonus: 240 } },
          ]);
          executeSkill(
            dhilActor,
            {
              label: "奇縁星魂(滄海に月沈み)",
              category: "enhancedBasic",
              scaleStat: "atk",
              multiplier: 5.0,
              aoe: true,
              toughness: 10,
              epGain: 0,
              spDelta: 0,
            },
            true,
          );
          dhilSquama = Math.min(dhilSquamaCap, dhilSquama + 1);
        }
        dhilKienFuaInProgress = false;
      }
    }
    // === #70 カフカ（強化後） ＆ 待つのみ (lc_23006) ===
    if (actor.lc.id === "lc_23006" && spec.multiplier > 0 && spec.category !== "technique") {
      patienceSpdStacks[actor.slotIndex] = Math.min(3, patienceSpdStacks[actor.slotIndex] + 1);
      patienceErodeTurns[actor.slotIndex] = 1;
      const s = Math.max(1, Math.min(5, actor.slot.superimpose));
      const spdPer = 4.8 + ((8.0 - 4.8) * (s - 1)) / 4;
      const id = `_lc_23006_spd_${actor.slotIndex}`;
      for (let i = activeBuffs.length - 1; i >= 0; i--) {
        if (activeBuffs[i].id === id) activeBuffs.splice(i, 1);
      }
      activeBuffs.push({
        id,
        label: `待つのみ(速度+${(patienceSpdStacks[actor.slotIndex] * spdPer).toFixed(1)}%)`,
        sourceSlot: actor.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { spdPct: patienceSpdStacks[actor.slotIndex] * spdPer },
      });
    }
    if (kafkaActor) {
      if (actor.char.id === "kafka") {
        if (spec.multiplier > 0 && actor.slot.eidolon >= 1) {
          kafkaE1DotVulnTurns = 2;
        }
        if (spec.category === "technique" || spec.category === "ultimate") {
          kafkaShockTurns = actor.slot.eidolon >= 6 ? 3 : 2;
        }
        if (spec.category === "ultimate") {
          kafkaFuaCharges = Math.min(2, kafkaFuaCharges + 1); // A6：必殺後追撃回数+1
        }
      } else if (
        kafkaFuaCharges > 0 &&
        spec.multiplier > 0 &&
        spec.category !== "technique"
      ) {
        kafkaFuaCharges -= 1;
        kafkaShockTurns = kafkaActor.slot.eidolon >= 6 ? 3 : 2;
        executeSkill(
          kafkaActor,
          {
            label: "優しさもまた残酷(A6 80%起爆)",
            category: "fua",
            scaleStat: "atk",
            multiplier: 1.4,
            toughness: 10,
            epGain: 10,
            spDelta: 0,
            triggersDotDetonate: 0.8,
          },
          true,
        );
      }
    }
    // === #71 ルカ（闘志管理・必殺3T被ダメ+20%・強化通常裂創限定85%[E6:121%]起爆） ===
    if (actor.char.id === "luka") {
      if (spec.category === "basic") {
        addLukaFightingWill(1);
      } else if (spec.category === "skill") {
        lukaBleedTurns = 3;
        addLukaFightingWill(actor.slot.eidolon >= 2 ? 2 : 1);
      } else if (spec.category === "ultimate") {
        applyDynamicBuffs(actor.slotIndex, [
          { id: "luka_ult_vuln", label: "勝利の一撃(被ダメ+20%)", target: "enemy", durationTurns: 3, mods: { vuln: 20 } },
        ]);
        addLukaFightingWill(2);
      } else if (spec.category === "enhancedBasic") {
        lukaFightingWill = Math.max(0, lukaFightingWill - 2);
        syncLukaE4Atk();
        if (lukaBleedTurns > 0) {
          const detRatio = actor.slot.eidolon >= 6 ? 1.21 : 0.85;
          const e1Mult = hysilensActor && hysilensActor.slot.eidolon >= 1 ? 1.16 : 1.0;
          const kfVuln = (kafkaE1DotVulnTurns > 0 ? 30 : 0) + (sampoUltDotVulnTurns > 0 ? 30 : 0);
          const lcDotDef = getReforgedLcDotDefIgnore(actor);
          const bleedDmg = calcDotDamage(
            actor,
            settings,
            enemyBroken,
            activeBuffs,
            detRatio * e1Mult,
            lcDotDef,
            kfVuln,
          );
          addDamage(actor, "dot", bleedDmg, actor.slot.eidolon >= 6 ? "裂創(E6 121%起爆)" : "裂創(85%起爆)", true);
          if (bsActor) addBsArcana(1);
          triggerHysilensZoneBonusDot(1, "裂創起爆");
        }
      }
    }
    // === #72 刃（強化後） ＆ 着かない彼岸 (lc_23009) ===
    if (actor.lc.id === "lc_23009" && spec.multiplier > 0 && spec.category !== "technique") {
      unreachableSideBuff[actor.slotIndex] = false;
    }
    if (actor.char.id === "blade" && spec.category === "ultimate") {
      bladeLostHpRatio *= 0.5; // A2「無尽形寿」：クリアされる累計失HPが50%のみ
      addBladeHpLoss(0.15, true); // HP50%化によるHP変動
    }
    // === #73 羅刹 ＆ 棺のこだま (lc_23008) ===
    if (actor.lc.id === "lc_23008") {
      const s = Math.max(1, Math.min(5, actor.slot.superimpose));
      if (spec.multiplier > 0 && spec.category !== "technique") {
        const hitEnemies = Math.min(
          3,
          spec.aoe ? Math.max(1, settings.enemyCount) : spec.blastRatio ? Math.min(3, Math.max(1, settings.enemyCount)) : 1,
        );
        const epPer = 3 + ((5 - 3) * (s - 1)) / 4;
        gainEp(actor, hitEnemies * epPer, false);
      }
      if (spec.category === "ultimate") {
        const spdB = 12 + ((20 - 12) * (s - 1)) / 4;
        applyDynamicBuffs(actor.slotIndex, [
          { id: "lc_23008_spd", label: `棺のこだま(味方速度+${spdB})`, target: "team", durationTurns: 1, mods: { spdFlat: spdB } },
        ]);
      }
    }
    if (actor.char.id === "luocha") {
      if (spec.category === "skill") {
        addLuochaFlower(1);
      } else if (spec.category === "ultimate") {
        addLuochaFlower(1);
        if (actor.slot.eidolon >= 6) {
          applyDynamicBuffs(actor.slotIndex, [
            { id: "luocha_e6_res", label: "E6(敵全耐性-20%)", target: "enemy", durationTurns: 2, mods: { resPen: 20 } },
          ]);
        }
      }
    }
    // === #74 御空（スキル鳴弦2層・A6鳴弦中味方行動EP+2・E2味方EP満タンEP+5） ===
    if (yukongActor) {
      if (actor.char.id === "yukong" && spec.category === "skill") {
        yukongRoaringStacks = 2;
        yukongJustCastSkill = true;
        syncYukongBuffs();
      }
      if (yukongRoaringStacks > 0 && !isFromAllyTrigger && spec.category !== "technique") {
        gainEp(yukongActor, 2, false); // A6「気壮」
      }
      if (yukongActor.slot.eidolon >= 2) {
        for (const a of actors) {
          if (a.maxEp > 0 && a.ep >= a.maxEp - 0.01 && !yukongE2Triggered.has(a.slotIndex)) {
            yukongE2Triggered.add(a.slotIndex);
            gainEp(yukongActor, 5, false);
          }
        }
      }
    }
    // === #75 銀狼（強化後：天賦欠陥・A2撃破時欠陥・E2味方攻撃時欠陥・E1必殺EP回復・E4必殺付加ダメ） ===
    if (swActor) {
      if (spec.multiplier > 0 && spec.category !== "technique") {
        if (actor.char.id === "silver_wolf") {
          applySwRandomBug(swActor.slotIndex);
        } else if (swActor.slot.eidolon >= 2) {
          applySwRandomBug(swActor.slotIndex);
        }
      }
      if (didBreakNow) {
        applySwRandomBug(swActor.slotIndex); // A2「作成」
      }
      if (actor.char.id === "silver_wolf" && spec.category === "ultimate") {
        const swDb = Math.min(5, getEnemyDebuffCount());
        if (actor.slot.eidolon >= 1 && swDb > 0) {
          gainEp(actor, 7 * swDb, false); // E1「社会工学」
        }
        if (actor.slot.eidolon >= 4 && swDb > 0) {
          const e4Res = calcSkillDamage({
            actor,
            spec: {
              label: "E4バウンス攻撃(付加)",
              category: "additional",
              scaleStat: "atk",
              multiplier: 0.2 * swDb,
              aoe: true,
              toughness: 0,
              epGain: 0,
              spDelta: 0,
            },
            settings,
            enemyBroken,
            activeBuffs,
          });
          addDamage(actor, "additional", e4Res.mainDmg, `E4付加(${swDb}デバフ)`, false, e4Res.buffCount);
          if (e4Res.trueDmg > 0) addDamage(actor, "trueDmg", e4Res.trueDmg, "E4付加(確定)", false, e4Res.buffCount);
        }
      }
    }
    // 光円錐「降りやまぬ雨」(lc_23007)：通常/スキル/必殺発動後、1Tエーテルコード(被ダメ+12%/S5:20%)
    if (
      actor.lc.id === "lc_23007" &&
      (spec.category === "basic" || spec.category === "enhancedBasic" || spec.category === "skill" || spec.category === "ultimate")
    ) {
      const lcVuln = 12 + (actor.slot.superimpose - 1) * 2;
      applyDynamicBuffs(actor.slotIndex, [
        { id: "lc23007_aether_code", label: `エーテルコード(被ダメ+${lcVuln}%)`, target: "enemy", durationTurns: 1, mods: { vuln: lcVuln } },
      ]);
    }
    // === #76 景元（スキル神君+2[奇縁+6]段＆A6 CR+10% 2T、必殺神君+3[奇縁+12]段）＆ 光円錐「夜明け前」夢身獲得 ===
    if (actor.char.id === "jing_yuan") {
      if (spec.category === "skill") {
        addJyLordStacks(2 + (jyKienOn && jyKienEnhTurns > 0 ? 6 : 0));
        applyDynamicBuffs(actor.slotIndex, [
          { id: "jy_a6_cr", label: "遣将(CR+10%)", target: "self", durationTurns: 2, mods: { cr: 10 } },
        ]);
      } else if (spec.category === "ultimate") {
        addJyLordStacks(3 + (jyKienOn && jyKienEnhTurns > 0 ? 12 : 0));
      }
    }
    if (actor.lc.id === "before_dawn" && (spec.category === "skill" || spec.category === "ultimate")) {
      beforeDawnSomnus.add(actor.slotIndex);
    }
    // === #77 開拓者・存護（灼熱意志・挑発デバフ・バリア更新・必殺強化予約・E6防御累積） ===
    if (actor.char.id === "trailblazer_preservation") {
      if (spec.category === "basic") {
        tbpMagmaWill = Math.min(8, tbpMagmaWill + 1);
        tbpBarrierTurns = 2;
      } else if (spec.category === "enhancedBasic") {
        tbpBarrierTurns = 2;
        if (actor.slot.eidolon >= 6 && tbpE6Stacks < 3) {
          tbpE6Stacks += 1;
          syncTbpE6();
        }
      } else if (spec.category === "skill") {
        tbpMagmaWill = Math.min(8, tbpMagmaWill + 1);
        tbpBarrierTurns = 2;
        applyDynamicBuffs(actor.slotIndex, [
          { id: "tbp_skill_taunt", label: "不滅のアンバー(挑発)", target: "enemy", durationTurns: 1, mods: {} },
        ]);
      } else if (spec.category === "ultimate") {
        tbpFreeEnhancedBasic = true;
        tbpBarrierTurns = 2;
        if (actor.slot.eidolon >= 6 && tbpE6Stacks < 3) {
          tbpE6Stacks += 1;
          syncTbpE6();
        }
      }
    }
    // === #78 開拓者・壊滅（天賦「盗塁牽制」：弱点撃破でATK+20%/DEF+10%最大2層） ===
    if (actor.char.id === "trailblazer_destruction" && didBreakNow && tbdTalentStacks < 2) {
      tbdTalentStacks += 1;
      syncTbdTalent();
    }
    // === #79 三月なのか・存護（スキル4Tバリア・必殺凍結＆E1凍結EP+6） ===
    if (actor.char.id === "march7th") {
      if (spec.category === "skill") {
        m7pBarrierTurns = 4; // 基礎3T + A4「加護」1T
      } else if (spec.category === "ultimate") {
        m7pUltFreezePending = true;
        applyDynamicBuffs(actor.slotIndex, [
          { id: "m7p_ult_freeze", label: "氷刻矢雨(凍結)", target: "enemy", durationTurns: 1, mods: {} },
        ]);
        if (actor.slot.eidolon >= 1) {
          const effEhr = actor.stats.ehr + (getEffectiveModsAndStats(actor, activeBuffs).effMods.ehr ?? 0);
          const freezeProb = Math.min(1, 0.65 * (1 + effEhr / 100) * 0.7); // 基礎50%+A6 15%=65%, 敵抵抗30%想定
          gainEp(actor, 6 * settings.enemyCount * freezeProb, false);
        }
      }
    }
    // === #80 丹恒（スキル2T減速・A4 50%速度+20% 2T・天賦味方バフ/回復対象トリガー） ===
    if (dh4Actor) {
      if (actor.char.id === "dan_heng" && spec.multiplier > 0 && spec.category !== "technique") {
        if (spec.category === "skill") {
          dh4SlowTurns = 2;
          const slowPct = actor.slot.eidolon >= 6 ? 20 : 12;
          applyDynamicBuffs(actor.slotIndex, [
            { id: "dh4_skill_slow", label: `疾雨(減速-${slowPct}%)`, target: "enemy", durationTurns: 2, mods: {} },
          ]);
        }
        dh4A4Toggle = !dh4A4Toggle;
        if (dh4A4Toggle) {
          applyDynamicBuffs(actor.slotIndex, [
            { id: "dh4_a4_spd", label: "絶影(速度+20%)", target: "self", durationTurns: 2, mods: { spdPct: 20 } },
          ]);
        }
      } else if (
        actor.slotIndex !== dh4Actor.slotIndex &&
        (spec.category === "skill" || spec.category === "ultimate") &&
        (actor.char.path === "harmony" || actor.char.path === "abundance" || actor.char.path === "preservation") &&
        dh4TalentCd <= 0 &&
        !dh4TalentReady
      ) {
        dh4TalentReady = true;
        dh4TalentCd = dh4Actor.slot.eidolon >= 2 ? 1 : 2;
      }
    }
    // === #81 姫子（A2燃焼2T・弱点撃破チャージ＆天賦3層全体追撃＆E1速度+20%/E4スキル撃破+1）＆ 銀河鉄道の夜(lc_23000)撃破与ダメ1T ===
    if (didBreakNow) {
      for (const a of actors) {
        if (a.lc.id === "lc_23000") {
          const lcDmg = 30 + (a.slot.superimpose - 1) * 5;
          applyDynamicBuffs(a.slotIndex, [
            { id: `lc23000_break_dmg_${a.slotIndex}`, label: `銀河鉄道の夜(与ダメ+${lcDmg}%)`, target: "self", durationTurns: 1, mods: { dmgBonus: lcDmg } },
          ]);
        }
      }
      if (himekoActor) {
        const breakAdd = spec.aoe
          ? Math.min(3, settings.enemyCount)
          : spec.blastRatio
            ? Math.min(2, settings.enemyCount)
            : 1;
        const e4Add = actor.char.id === "himeko" && spec.category === "skill" && himekoActor.slot.eidolon >= 4 ? 1 : 0;
        himekoCharge = Math.min(3, himekoCharge + breakAdd + e4Add);
      }
    }
    if (himekoActor && spec.multiplier > 0 && spec.category !== "technique") {
      if (actor.char.id === "himeko") {
        himekoBurnTurns = 2;
        applyDynamicBuffs(actor.slotIndex, [
          { id: "himeko_a2_burn", label: "星火(燃焼)", target: "enemy", durationTurns: 2, mods: {} },
        ]);
      }
      if (himekoCharge >= 3 && !himekoFuaInProgress) {
        himekoCharge = 0;
        himekoFuaInProgress = true;
        executeSkill(
          himekoActor,
          {
            label: "乗勝追撃(追撃)",
            category: "fua",
            scaleStat: "atk",
            multiplier: 1.4,
            aoe: true,
            toughness: 10,
            epGain: 10,
            spDelta: 0,
          },
          true,
        );
        if (himekoActor.slot.eidolon >= 1) {
          applyDynamicBuffs(himekoActor.slotIndex, [
            { id: "himeko_e1_spd", label: "E1(速度+20%)", target: "self", durationTurns: 2, mods: { spdPct: 20 } },
          ]);
        }
        himekoFuaInProgress = false;
      }
    }
    // 光円錐「世界の名を以て」スキル一時バフ解除
    if (lcWeltSkillTempAdded) {
      for (let i = activeBuffs.length - 1; i >= 0; i--) {
        if (activeBuffs[i].id === "_lc_welt_skill_tmp") activeBuffs.splice(i, 1);
      }
    }
    // === #82 ヴェルト（強化後：スキル減速・必殺禁錮＆無重力＆A6 EP+5・天賦減速付加100%＆E2 EP+3・A4通常80%/スキル86.4%付加・E1無重力付加60%・無重力被弾4%遅延） ===
    if (weltActor && spec.multiplier > 0 && spec.category !== "technique") {
      if (weltZeroGravTurns > 0 && weltZeroGravDelayCount < 8) {
        weltZeroGravDelayCount += 1;
        const delayScale = spec.aoe ? 1 : 1 / Math.max(1, settings.enemyCount);
        enemyNextAv += (10000 / Math.max(50, settings.enemySpd)) * 0.04 * delayScale;
      }
      if (actor.char.id === "welt") {
        const wasSlowed =
          weltSlowTurns > 0 ||
          weltImprisonTurns > 0 ||
          weltZeroGravTurns > 0 ||
          dh4SlowTurns > 0 ||
          ratioTechSlowTurns > 0 ||
          fireflyLcRoutTurns > 0 ||
          activeBuffs.some((b) => b.target === "enemy" && (b.id === "sw_bug_spd" || b.label.includes("減速") || b.label.includes("速度-")));
        const wasZeroGrav = weltZeroGravTurns > 0;
        if (spec.category === "skill") {
          weltSlowTurns = 2;
          applyDynamicBuffs(actor.slotIndex, [
            { id: "welt_skill_slow", label: "虚空断界(減速-10%)", target: "enemy", durationTurns: 2, mods: {} },
          ]);
        } else if (spec.category === "ultimate") {
          enemyNextAv += (10000 / Math.max(50, settings.enemySpd)) * 0.12; // 禁錮12%遅延
          gainEp(actor, 5, false); // A6「裁決」必殺時さらにEP+5
        }
        // 天賦「時空の歪み」：減速敵に命中時ATK100%付加ダメージ＆E2 EP+3
        // 強化後スキル「虚空断界」は5hitバウンドのため各hitで天賦が発動（5×100%=500%）
        if (wasSlowed || spec.category === "skill" || spec.category === "ultimate") {
          const talentHits = spec.category === "skill" ? 5 : 1;
          const tRes = calcSkillDamage({
            actor,
            spec: {
              label: "時空の歪み(付加)",
              category: "additional",
              scaleStat: "atk",
              multiplier: 1.0 * talentHits,
              aoe: spec.category === "ultimate",
              toughness: 0,
              epGain: 0,
              spDelta: 0,
            },
            settings,
            enemyBroken,
            activeBuffs,
          });
          addDamage(actor, "additional", tRes.mainDmg, "時空の歪み(付加)", false, tRes.buffCount);
          if (tRes.trueDmg > 0) addDamage(actor, "trueDmg", tRes.trueDmg, "時空の歪み(確定)", false, tRes.buffCount);
          if (actor.slot.eidolon >= 2) {
            const e2Triggers = spec.category === "ultimate" ? settings.enemyCount : talentHits;
            gainEp(actor, 3 * e2Triggers, false);
          }
        }
        // A4「審判」：通常時80%、スキル時86.4%(72%×120%)付加ダメージ
        if (spec.category === "basic" || spec.category === "skill") {
          const a4Mult = spec.category === "basic" ? 0.8 : 0.72 * 1.2;
          const a4Res = calcSkillDamage({
            actor,
            spec: {
              label: "審判(付加)",
              category: "additional",
              scaleStat: "atk",
              multiplier: a4Mult,
              toughness: 0,
              epGain: 0,
              spDelta: 0,
            },
            settings,
            enemyBroken,
            activeBuffs,
          });
          addDamage(actor, "additional", a4Res.mainDmg, "審判(付加)", false, a4Res.buffCount);
          if (a4Res.trueDmg > 0) addDamage(actor, "trueDmg", a4Res.trueDmg, "審判(確定)", false, a4Res.buffCount);
        }
        // E1「名の継承」：スキル/必殺が無重力敵に命中後、必殺倍率40%(ATK60%)の虚数付加ダメ
        if (actor.slot.eidolon >= 1 && wasZeroGrav && (spec.category === "skill" || spec.category === "ultimate")) {
          const e1Res = calcSkillDamage({
            actor,
            spec: {
              label: "E1名の継承(付加)",
              category: "additional",
              scaleStat: "atk",
              multiplier: 0.6,
              aoe: spec.category === "ultimate",
              toughness: 0,
              epGain: 0,
              spDelta: 0,
            },
            settings,
            enemyBroken,
            activeBuffs,
          });
          addDamage(actor, "additional", e1Res.mainDmg, "E1名の継承(付加)", false, e1Res.buffCount);
          if (e1Res.trueDmg > 0) addDamage(actor, "trueDmg", e1Res.trueDmg, "E1名の継承(確定)", false, e1Res.buffCount);
        }
      }
    }
    // === #84 アスター（通常A2燃焼3T・天賦蓄エネ獲得・必殺2T味方速度+50＆E2次ターン減少無効） ===
    if (actor.char.id === "asta") {
      const fireWeakMult = settings.enemyBaseRes <= 0 ? 2 : 1;
      if (spec.category === "basic") {
        astaBurnTurns = 3;
        applyDynamicBuffs(actor.slotIndex, [
          { id: "asta_a2_burn", label: "火花(燃焼)", target: "enemy", durationTurns: 3, mods: {} },
        ]);
        astaCharge = Math.min(5, astaCharge + 1 * fireWeakMult);
        syncAstaCharge();
      } else if (spec.category === "skill") {
        const distinctEnemies = Math.min(settings.enemyCount, actor.slot.eidolon >= 1 ? 6 : 5);
        astaCharge = Math.min(5, astaCharge + Math.max(1, distinctEnemies) * fireWeakMult);
        syncAstaCharge();
      } else if (spec.category === "ultimate") {
        applyDynamicBuffs(actor.slotIndex, [
          { id: "asta_ult_spd", label: "星空祝言(速度+50)", target: "team", durationTurns: 2, mods: { spdFlat: 50 } },
        ]);
        if (actor.slot.eidolon >= 2) {
          astaE2Hold = true;
        }
      }
    }
    // === #85 ヘルタ(★4)（E1後半通常40%付加・E6必殺後1T ATK+25%・天賦敵HP50%以下で全体40%追撃＆E2 CR+3%×5/E4与ダメ+10%） ===
    if (herta4Actor && spec.multiplier > 0 && spec.category !== "technique") {
      if (actor.char.id === "herta") {
        if (spec.category === "basic" && actor.slot.eidolon >= 1 && currentAv > settings.totalAv * 0.5) {
          const e1Res = calcSkillDamage({
            actor,
            spec: {
              label: "E1弱みは付け込み(付加)",
              category: "additional",
              scaleStat: "atk",
              multiplier: 0.4,
              toughness: 0,
              epGain: 0,
              spDelta: 0,
            },
            settings,
            enemyBroken,
            activeBuffs,
          });
          addDamage(actor, "additional", e1Res.mainDmg, "E1付加(40%)", false, e1Res.buffCount);
          if (e1Res.trueDmg > 0) addDamage(actor, "trueDmg", e1Res.trueDmg, "E1付加(確定)", false, e1Res.buffCount);
        }
        if (spec.category === "ultimate" && actor.slot.eidolon >= 6) {
          applyDynamicBuffs(actor.slotIndex, [
            { id: "herta4_e6_atk", label: "E6(ATK+25%)", target: "self", durationTurns: 1, mods: { atkPct: 25 } },
          ]);
        }
      }
      // 天賦「やっぱり私がやる」：敵HP50%以下到達タイミングで敵数分トリガー（戦闘35%〜85%AVに均等分布想定）
      const maxTriggers = Math.max(1, settings.enemyCount);
      if (!herta4FuaInProgress && herta4TalentCount < maxTriggers) {
        const nextThresholdAv = settings.totalAv * (0.35 + (0.5 * herta4TalentCount) / maxTriggers);
        if (currentAv >= nextThresholdAv) {
          herta4FuaInProgress = true;
          while (herta4TalentCount < maxTriggers) {
            const thAv = settings.totalAv * (0.35 + (0.5 * herta4TalentCount) / maxTriggers);
            if (currentAv < thAv) break;
            herta4TalentCount += 1;
            if (herta4Actor.slot.eidolon >= 2 && herta4E2Stacks < 5) {
              herta4E2Stacks += 1;
              for (let i = activeBuffs.length - 1; i >= 0; i--) {
                if (activeBuffs[i].id === "_herta4_e2_cr") activeBuffs.splice(i, 1);
              }
              activeBuffs.push({
                id: "_herta4_e2_cr",
                label: `E2勝てば追い打ち(CR+${herta4E2Stacks * 3}%)`,
                sourceSlot: herta4Actor.slotIndex,
                target: "self",
                remainingTurns: 99,
                stacks: herta4E2Stacks,
                maxStacks: 5,
                mods: { cr: herta4E2Stacks * 3 },
              });
            }
            executeSkill(
              herta4Actor,
              {
                label: "やっぱり私がやる(追撃)",
                category: "fua",
                scaleStat: "atk",
                multiplier: 0.4,
                aoe: true,
                toughness: 5,
                epGain: 5,
                spDelta: 0,
                extraDmgPct: herta4Actor.slot.eidolon >= 4 ? 10 : 0,
              },
              true,
            );
          }
          herta4FuaInProgress = false;
        }
      }
    }
    // === #86 ブローニャ（スキル与ダメ+66%[1T/E6:2T]＆E1 SP+1＆E2速度+30%・必殺2T ATK+55%/CD+16%+20%・E4他味方通常時風追撃80%） ===
    if (bronyaActor) {
      if (actor.char.id === "bronya") {
        if (spec.category === "skill") {
          const dur = actor.slot.eidolon >= 6 ? 2 : 1;
          applyDynamicBuffs(actor.slotIndex, [
            { id: "bronya_skill_dmg", label: "作戦再展開(与ダメ+66%)", target: "carry", durationTurns: dur, mods: { dmgBonus: 66 } },
          ]);
          if (actor.slot.eidolon >= 1 && !bronyaE1Cd) {
            bronyaE1Toggle = !bronyaE1Toggle;
            if (bronyaE1Toggle) {
              sp = Math.min(maxSp, sp + 1);
              spGenerated += 1;
              actor.spGenCount += 1;
              checkArcherA6SpGain();
              bronyaE1Cd = true;
            }
          }
          if (actor.slot.eidolon >= 2) {
            applyDynamicBuffs(actor.slotIndex, [
              { id: "bronya_e2_spd", label: "E2急行軍(速度+30%)", target: "carry", durationTurns: 1, mods: { spdPct: 30 } },
            ]);
          }
        } else if (spec.category === "ultimate") {
          const bCd = getEffectiveModsAndStats(actor, activeBuffs).cd;
          const teamCd = bCd * 0.16 + 20;
          applyDynamicBuffs(actor.slotIndex, [
            {
              id: "bronya_ult_team",
              label: `ベロブルグ行進曲(ATK+55%/CD+${teamCd.toFixed(1)}%)`,
              target: "team",
              durationTurns: 2,
              mods: { atkPct: 55, cd: teamCd },
            },
          ]);
        }
      } else if (
        bronyaActor.slot.eidolon >= 4 &&
        !bronyaE4UsedThisTurn &&
        (spec.category === "basic" || spec.category === "enhancedBasic") &&
        spec.multiplier > 0
      ) {
        bronyaE4UsedThisTurn = true;
        executeSkill(
          bronyaActor,
          {
            label: "E4不意打ち(追撃)",
            category: "fua",
            scaleStat: "atk",
            multiplier: 0.8,
            toughness: 10,
            epGain: 5,
            spDelta: 0,
          },
          true,
        );
      }
    }
    // 光円錐「だが戦争は終わらない」(lc_23003)：味方対象必殺2回毎SP+1、スキル後次行動の他味方与ダメ+30%(S5:50%) 1T
    if (actor.lc.id === "lc_23003") {
      if (spec.category === "ultimate" && spec.multiplier === 0) {
        const cnt = (lc23003UltCount.get(actor.slotIndex) ?? 0) + 1;
        lc23003UltCount.set(actor.slotIndex, cnt);
        if (cnt % 2 === 1) {
          sp = Math.min(maxSp, sp + 1);
          spGenerated += 1;
          actor.spGenCount += 1;
          checkArcherA6SpGain();
        }
      } else if (spec.category === "skill") {
        const lcDmg = 30 + (actor.slot.superimpose - 1) * 5;
        lc23003PendingDmg.set(actor.slotIndex, lcDmg);
      }
    }
    // === #87 ゼーレ（強化後：スキル速度+25% 3T[E2:2層]・後半50%味方攻撃後自動無料スキル1T1回・E6乱れ蝶3T確定ダメ30%） ===
    if (seeleActor && spec.multiplier > 0 && spec.category !== "technique") {
      if (actor.char.id === "seele") {
        if (spec.category === "skill") {
          const maxSpdStacks = actor.slot.eidolon >= 2 ? 2 : 1;
          applyDynamicBuffs(actor.slotIndex, [
            { id: "seele_skill_spd", label: "還刃(速度+25%/層)", target: "self", durationTurns: 3, maxStacks: maxSpdStacks, mods: { spdPct: 25 } },
          ]);
        } else if (spec.category === "ultimate" && actor.slot.eidolon >= 6) {
          seeleE6ButterflyTurns = 3;
          seeleE6UltBaseDmg = mainDmg;
          applyDynamicBuffs(actor.slotIndex, [
            { id: "seele_e6_butterfly", label: "E6乱れ蝶(被弾時確定ダメ30%)", target: "enemy", durationTurns: 3, mods: {} },
          ]);
        }
      }
      // E6「乱れ蝶」：敵が攻撃を受けた後、ゼーレ必殺ダメの30%分の確定ダメージ
      if (seeleActor.slot.eidolon >= 6 && seeleE6ButterflyTurns > 0 && seeleE6UltBaseDmg > 0 && !(actor.char.id === "seele" && spec.category === "ultimate")) {
        addDamage(seeleActor, "trueDmg", seeleE6UltBaseDmg * 0.3, "E6乱れ蝶(確定30%)", false, 0);
      }
      // 強化後スキル自動発動：後半50%AVで味方攻撃後、1T1回無料スキル(SP0/EP0)
      if (
        !seeleAutoSkillInProgress &&
        !seeleAutoSkillUsedThisTurn &&
        currentAv > settings.totalAv * 0.5
      ) {
        seeleAutoSkillUsedThisTurn = true;
        seeleAutoSkillInProgress = true;
        executeSkill(
          seeleActor,
          {
            label: "還刃(自動追撃スキル)",
            category: "skill",
            scaleStat: "atk",
            multiplier: 3.6,
            toughness: 20,
            epGain: 0,
            spDelta: 0,
          },
          true,
        );
        seeleAutoSkillInProgress = false;
      }
    }
    // === #88 セーバル（スキル2T感電・必殺感電+2T[E4未感電付与]・E1通常隣接60%付加・天賦感電敵全体ATK72%付加＆E2敵毎EP+4） ===
    if (actor.char.id === "serval" && spec.multiplier > 0 && spec.category !== "technique") {
      if (spec.category === "skill") {
        servalShockTurns = Math.max(servalShockTurns, 2);
        applyDynamicBuffs(actor.slotIndex, [
          { id: "serval_shock", label: "感電", target: "enemy", durationTurns: servalShockTurns, mods: {} },
        ]);
      } else if (spec.category === "ultimate") {
        if (servalShockTurns > 0) {
          servalShockTurns += 2;
        } else if (actor.slot.eidolon >= 4) {
          servalShockTurns = 2;
        }
        if (servalShockTurns > 0) {
          applyDynamicBuffs(actor.slotIndex, [
            { id: "serval_shock", label: "感電", target: "enemy", durationTurns: servalShockTurns, mods: {} },
          ]);
        }
      } else if (spec.category === "basic" && actor.slot.eidolon >= 1 && settings.enemyCount >= 2) {
        const e1Res = calcSkillDamage({
          actor,
          spec: {
            label: "E1いつまでも鳴り響け(隣接60%)",
            category: "additional",
            scaleStat: "atk",
            multiplier: 0.6,
            toughness: 0,
            epGain: 0,
            spDelta: 0,
          },
          settings,
          enemyBroken,
          activeBuffs,
        });
        addDamage(actor, "additional", e1Res.mainDmg, "E1隣接付加(60%)", false, e1Res.buffCount);
        if (e1Res.trueDmg > 0) addDamage(actor, "trueDmg", e1Res.trueDmg, "E1隣接付加(確定)", false, e1Res.buffCount);
      }
      const hasShock =
        servalShockTurns > 0 ||
        activeBuffs.some((b) => b.target === "enemy" && (b.label.includes("感電") || b.id.includes("shock")));
      if (hasShock) {
        const tRes = calcSkillDamage({
          actor,
          spec: {
            label: "情熱コード(付加)",
            category: "additional",
            scaleStat: "atk",
            multiplier: 0.72,
            aoe: true,
            toughness: 0,
            epGain: 0,
            spDelta: 0,
          },
          settings,
          enemyBroken,
          activeBuffs,
        });
        addDamage(actor, "additional", tRes.mainDmg, "情熱コード(付加72%)", false, tRes.buffCount);
        if (tRes.trueDmg > 0) addDamage(actor, "trueDmg", tRes.trueDmg, "情熱コード(確定)", false, tRes.buffCount);
        if (actor.slot.eidolon >= 2) {
          gainEp(actor, 4 * Math.max(1, settings.enemyCount), false); // E2「アンコール！」
        }
      }
    }
    // === #89 ジェパード（スキル1T凍結付与） ===
    if (actor.char.id === "gepard" && spec.category === "skill") {
      gepardFreezePending = true;
      applyDynamicBuffs(actor.slotIndex, [
        { id: "gepard_skill_freeze", label: "震撼の一撃(凍結)", target: "enemy", durationTurns: 1, mods: {} },
      ]);
    }
    // === #91 ペラ（E4スキル2T氷耐性-12%・天賦デバフ敵攻撃EP+10・E6デバフ敵ATK40%氷付加） ===
    if (actor.char.id === "pela" && spec.multiplier > 0 && spec.category !== "technique") {
      if (spec.category === "skill" && actor.slot.eidolon >= 4) {
        applyDynamicBuffs(actor.slotIndex, [
          { id: "pela_e4_ice_res", label: "E4(氷耐性-12%)", target: "enemy", durationTurns: 2, mods: {} },
        ]);
      }
      if (getEnemyDebuffCount() > 0) {
        gainEp(actor, 10, false); // 天賦「データ採取」
        if (actor.slot.eidolon >= 6) {
          const e6Res = calcSkillDamage({
            actor,
            spec: {
              label: "E6疲弱追撃(付加)",
              category: "additional",
              scaleStat: "atk",
              multiplier: 0.4,
              aoe: spec.aoe,
              toughness: 0,
              epGain: 0,
              spDelta: 0,
            },
            settings,
            enemyBroken,
            activeBuffs,
          });
          addDamage(actor, "additional", e6Res.mainDmg, "E6疲弱追撃(40%)", false, e6Res.buffCount);
          if (e6Res.trueDmg > 0) addDamage(actor, "trueDmg", e6Res.trueDmg, "E6疲弱追撃(確定)", false, e6Res.buffCount);
        }
      }
    }
    // === #92 クラーラ（必殺強化反撃2回[E6:3回]＆E2 ATK+30% 2T） ===
    if (actor.char.id === "clara" && spec.category === "ultimate") {
      claraUltEnhCount = actor.slot.eidolon >= 6 ? 3 : 2;
      if (actor.slot.eidolon >= 2) {
        applyDynamicBuffs(actor.slotIndex, [
          { id: "clara_e2_atk", label: "E2(ATK+30%)", target: "self", durationTurns: 2, mods: { atkPct: 30 } },
        ]);
      }
    }
    // === #93 サンポ（天賦風化4T累積・必殺2T DoT被ダメ+30%＆A4 EP+10・E4風化5層スキル毎hit8%起爆） ===
    if (actor.char.id === "sampo" && spec.multiplier > 0 && spec.category !== "technique") {
      const hits = spec.category === "skill" ? (actor.slot.eidolon >= 1 ? 6 : 5) : spec.category === "ultimate" ? 4 : 3;
      const addStacks = Math.max(1, Math.round(hits * 0.7));
      sampoWindShearStacks = Math.min(5, sampoWindShearStacks + addStacks);
      sampoWindShearTurns = 4; // 基礎3T + A2「ワナ」1T
      syncSampoDotSpec();
      applyDynamicBuffs(actor.slotIndex, [
        { id: "sampo_wind_shear", label: `風化(${sampoWindShearStacks}層)`, target: "enemy", durationTurns: 4, mods: {} },
      ]);
      if (spec.category === "ultimate") {
        sampoUltDotVulnTurns = 2;
        applyDynamicBuffs(actor.slotIndex, [
          { id: "sampo_ult_dot_vuln", label: "サプライズボックス(DoT被ダメ+30%)", target: "enemy", durationTurns: 2, mods: {} },
        ]);
        gainEp(actor, 10, false); // A4「予備プラン」
      }
      if (spec.category === "skill" && actor.slot.eidolon >= 4 && sampoWindShearStacks >= 5) {
        const detMult = 0.08 * hits; // 各ヒットごとに8%（5hit:40% / E1 6hit:48%）
        const dotVuln = (kafkaE1DotVulnTurns > 0 ? 30 : 0) + (sampoUltDotVulnTurns > 0 ? 30 : 0);
        const detDmg = calcDotDamage(actor, settings, enemyBroken, activeBuffs, detMult, 0, dotVuln);
        if (detDmg > 0) {
          addDamage(actor, "dot", detDmg, `E4風化起爆(${Math.round(detMult * 100)}%)`, false, 0);
        }
      }
    }
    // === #94 フック（スキル/強化スキル燃焼付与[2T/E2:3T]・必殺A6 EP+5・天賦燃焼敵へATK100%付加＆EP+5） ===
    if (actor.char.id === "hook" && spec.multiplier > 0 && spec.category !== "technique") {
      const wasBurned =
        hookBurnTurns > 0 ||
        himekoBurnTurns > 0 ||
        astaBurnTurns > 0 ||
        activeBuffs.some((b) => b.target === "enemy" && (b.label.includes("燃焼") || b.id.includes("burn")));
      if (spec.category === "skill" || spec.category === "enhancedSkill") {
        const burnDur = actor.slot.eidolon >= 2 ? 3 : 2;
        hookBurnTurns = Math.max(hookBurnTurns, burnDur);
        applyDynamicBuffs(actor.slotIndex, [
          { id: "hook_burn", label: "燃焼(フック)", target: "enemy", durationTurns: hookBurnTurns, mods: {} },
        ]);
      } else if (spec.category === "ultimate") {
        gainEp(actor, 5, false); // A6「火遊び」さらにEP+5
      }
      if (wasBurned) {
        const tRes = calcSkillDamage({
          actor,
          spec: {
            label: "火に油を注ぐ(付加)",
            category: "additional",
            scaleStat: "atk",
            multiplier: 1.0,
            toughness: 0,
            epGain: 0,
            spDelta: 0,
          },
          settings,
          enemyBroken,
          activeBuffs,
        });
        addDamage(actor, "additional", tRes.mainDmg, "火に油を注ぐ(付加100%)", false, tRes.buffCount);
        if (tRes.trueDmg > 0) addDamage(actor, "trueDmg", tRes.trueDmg, "火に油を注ぐ(確定)", false, tRes.buffCount);
        gainEp(actor, 5, false);
      }
    }
    // === #95 青雀（必殺暗カン確定・強化通常後A6速度+10% 1T・E6 SP+1・E4門前ツモ追撃） ===
    if (actor.char.id === "qingque") {
      if (spec.category === "ultimate") {
        qqHiddenHandReady = true;
      } else if (spec.category === "enhancedBasic") {
        if (actor.slot.eidolon >= 4 && qqLastSkillDraws > 0 && !qqE4FuaInProgress) {
          const autarkyProb = 1 - Math.pow(0.76, qqLastSkillDraws); // 24%/回
          qqE4FuaInProgress = true;
          executeSkill(
            actor,
            {
              label: "E4門前ツモ(追撃)",
              category: "fua",
              scaleStat: "atk",
              multiplier: 2.4 * autarkyProb,
              blastRatio: 0.4167,
              toughness: 20 * autarkyProb,
              epGain: 0,
              spDelta: 0,
              extraDmgPct: qqLastSkillDraws * 38,
            },
            true,
          );
          qqE4FuaInProgress = false;
        }
        if (qqTempAtkAdded) {
          qqTempAtkAdded = false;
          for (let i = activeBuffs.length - 1; i >= 0; i--) {
            if (activeBuffs[i].id === "_qq_hidden_hand_atk") activeBuffs.splice(i, 1);
          }
        }
        applyDynamicBuffs(actor.slotIndex, [
          { id: "qq_a6_spd", label: "チャンカン(速度+10%)", target: "self", durationTurns: 1, mods: { spdPct: 10 } },
        ]);
        if (actor.slot.eidolon >= 6) {
          sp = Math.min(maxSp, sp + 1);
          spGenerated += 1;
          actor.spGenCount += 1;
          checkArcherA6SpGain();
        }
      }
    }
    // === #96 停雲（スキル3T賜福＆A2速度+20% 1T・必殺2T与ダメ+50%＆E6 EP+10・賜福付加ダメ[キャリー攻撃40%/停雲攻撃60%、E4各+20%]・E1キャリー必殺後速度+20% 1T） ===
    if (tingyunActor && tingyunCarryActor) {
      if (actor.char.id === "tingyun") {
        if (spec.category === "skill") {
          const tyAtk = getEffectiveModsAndStats(actor, activeBuffs).atk;
          const carryBaseAtk = tingyunCarryActor.char.base.atk + tingyunCarryActor.lc.baseAtk;
          const atkAdd = Math.min(carryBaseAtk * 0.5, tyAtk * 0.25);
          applyDynamicBuffs(tingyunCarryActor.slotIndex, [
            { id: "tingyun_benediction", label: `賜福(ATK+${Math.round(atkAdd)})`, target: "self", durationTurns: 3, mods: { atkFlat: atkAdd } },
          ]);
          applyDynamicBuffs(actor.slotIndex, [
            { id: "tingyun_a2_spd", label: "留晴(速度+20%)", target: "self", durationTurns: 1, mods: { spdPct: 20 } },
          ]);
        } else if (spec.category === "ultimate") {
          applyDynamicBuffs(tingyunCarryActor.slotIndex, [
            { id: "tingyun_ult_dmg", label: "慶雲光覆儀祷(与ダメ+50%)", target: "self", durationTurns: 2, mods: { dmgBonus: 50 } },
          ]);
          if (actor.slot.eidolon >= 6) {
            gainEp(tingyunCarryActor, 10, true); // E6: さらにEP+10
          }
        } else if (spec.multiplier > 0 && spec.category !== "technique") {
          // 天賦「揺れる紫電」：停雲の攻撃後、賜福対象キャリーがATK60%(E4:80%)雷付加ダメ
          if (activeBuffs.some((b) => b.id === "tingyun_benediction")) {
            const mult = actor.slot.eidolon >= 4 ? 0.8 : 0.6;
            const tRes = calcSkillDamage({
              actor: tingyunCarryActor,
              spec: {
                label: "揺れる紫電(賜福付加)",
                category: "additional",
                scaleStat: "atk",
                multiplier: mult,
                toughness: 0,
                epGain: 0,
                spDelta: 0,
              },
              settings,
              enemyBroken,
              activeBuffs,
            });
            addDamage(tingyunCarryActor, "additional", tRes.mainDmg, `揺れる紫電(${Math.round(mult * 100)}%)`, false, tRes.buffCount);
            if (tRes.trueDmg > 0) addDamage(tingyunCarryActor, "trueDmg", tRes.trueDmg, "揺れる紫電(確定)", false, tRes.buffCount);
          }
        }
      } else if (
        actor.slotIndex === tingyunCarryActor.slotIndex &&
        activeBuffs.some((b) => b.id === "tingyun_benediction")
      ) {
        if (spec.multiplier > 0 && spec.category !== "technique") {
          const mult = tingyunActor.slot.eidolon >= 4 ? 0.6 : 0.4;
          const bRes = calcSkillDamage({
            actor: tingyunCarryActor,
            spec: {
              label: "賜福(付加ダメ)",
              category: "additional",
              scaleStat: "atk",
              multiplier: mult,
              toughness: 0,
              epGain: 0,
              spDelta: 0,
            },
            settings,
            enemyBroken,
            activeBuffs,
          });
          addDamage(tingyunCarryActor, "additional", bRes.mainDmg, `賜福付加(${Math.round(mult * 100)}%)`, false, bRes.buffCount);
          if (bRes.trueDmg > 0) addDamage(tingyunCarryActor, "trueDmg", bRes.trueDmg, "賜福付加(確定)", false, bRes.buffCount);
        }
        if (spec.category === "ultimate" && tingyunActor.slot.eidolon >= 1) {
          applyDynamicBuffs(tingyunCarryActor.slotIndex, [
            { id: "tingyun_e1_spd", label: "E1(速度+20%)", target: "self", durationTurns: 1, mods: { spdPct: 20 } },
          ]);
        }
      }
    }
    // === #97 素裳（天賦撃破速度+20%・必殺2T ATK+30%＆剣勢+2回・スキル剣勢＆A4＆E1 SP+1・A6撃破中行動順+15%） ===
    if (sushangActor) {
      if (didBreakNow) {
        applyDynamicBuffs(sushangActor.slotIndex, [
          {
            id: "sushang_talent_spd",
            label: "游刃若水(速度+20%/層)",
            target: "self",
            durationTurns: 2,
            maxStacks: sushangActor.slot.eidolon >= 6 ? 2 : 1,
            mods: { spdPct: 20 },
          },
        ]);
      }
      if (actor.char.id === "sushang") {
        if (spec.category === "ultimate") {
          applyDynamicBuffs(actor.slotIndex, [
            { id: "sushang_ult_buff", label: "太虚形蘊(ATK+30%/剣勢+2)", target: "self", durationTurns: 2, mods: { atkPct: 30 } },
          ]);
        } else if (spec.category === "skill") {
          const prob = enemyBroken ? 1.0 : 0.33;
          const hasUltBuff = activeBuffs.some((b) => b.id === "sushang_ult_buff");
          const totalMult = (1.0 + (hasUltBuff ? 1.0 : 0)) * prob; // 基本100% + 必殺中50%×2
          const triggerCount = (hasUltBuff ? 3 : 1) * prob;
          sushangSwordStanceStacks = Math.min(10, sushangSwordStanceStacks + triggerCount);
          const a4Bonus = Math.floor(sushangSwordStanceStacks) * 2.5;
          const ssRes = calcSkillDamage({
            actor,
            spec: {
              label: "剣勢(付加)",
              category: "additional",
              scaleStat: "atk",
              multiplier: totalMult,
              toughness: 0,
              epGain: 0,
              spDelta: 0,
              extraDmgPct: a4Bonus,
            },
            settings,
            enemyBroken,
            activeBuffs,
          });
          addDamage(actor, "additional", ssRes.mainDmg, `剣勢(${Math.round(totalMult * 100)}%)`, false, ssRes.buffCount);
          if (ssRes.trueDmg > 0) addDamage(actor, "trueDmg", ssRes.trueDmg, "剣勢(確定)", false, ssRes.buffCount);
          if (actor.slot.eidolon >= 1 && enemyBroken) {
            sp = Math.min(maxSp, sp + 1);
            spGenerated += 1;
            actor.spGenCount += 1;
            checkArcherA6SpGain();
          }
        }
        if ((spec.category === "basic" || spec.category === "skill") && enemyBroken) {
          // A6「破敵」：弱点撃破敵存在時、行動順+15%
          const effMods = getEffectiveModsAndStats(actor, activeBuffs).effMods;
          const curSpd = actor.stats.spd + (effMods.spdFlat ?? 0) + actor.char.base.spd * ((effMods.spdPct ?? 0) / 100);
          actor.nextAv = Math.max(currentAv, actor.nextAv - (10000 / Math.max(1, curSpd)) * 0.15);
        }
      }
    }
    // === #98 彦卿（スキル智剣連心1T・A2氷弱点30%付加・E1凍結敵60%付加・A6速度+10% 2T・天賦60%呼影剣追撃＆凍結） ===
    if (actor.char.id === "yanqing" && spec.multiplier > 0 && spec.category !== "technique") {
      if (spec.category === "skill") {
        applyDynamicBuffs(actor.slotIndex, [
          {
            id: "yanqing_soulsteel",
            label: "智剣連心(CR+20%/CD+30%)",
            target: "self",
            durationTurns: 1,
            mods: { cr: 20, cd: 30, effRes: 20, ...(actor.slot.eidolon >= 2 ? { err: 10 } : {}) },
          },
        ]);
      }
      // A6「軽呂」：会心発生時2T速度+10%
      applyDynamicBuffs(actor.slotIndex, [
        { id: "yanqing_a6_spd", label: "軽呂(速度+10%)", target: "self", durationTurns: 2, mods: { spdPct: 10 } },
      ]);
      // A2「頒氷」：氷弱点敵へATK30%氷付加ダメ
      if (settings.enemyBaseRes <= 0) {
        const a2Res = calcSkillDamage({
          actor,
          spec: { label: "頒氷(付加)", category: "additional", scaleStat: "atk", multiplier: 0.3, toughness: 0, epGain: 0, spDelta: 0 },
          settings,
          enemyBroken,
          activeBuffs,
        });
        addDamage(actor, "additional", a2Res.mainDmg, "頒氷(付加30%)", false, a2Res.buffCount);
        if (a2Res.trueDmg > 0) addDamage(actor, "trueDmg", a2Res.trueDmg, "頒氷(確定)", false, a2Res.buffCount);
      }
      // E1「素刃」：凍結状態の敵へATK60%氷付加ダメ
      if (actor.slot.eidolon >= 1) {
        const isFrozen =
          yanqingFreezePending ||
          mishaFrozenTurns > 0 ||
          activeBuffs.some((b) => b.target === "enemy" && (b.label.includes("凍結") || b.id.includes("freeze")));
        if (isFrozen) {
          const e1Res = calcSkillDamage({
            actor,
            spec: { label: "E1素刃(付加)", category: "additional", scaleStat: "atk", multiplier: 0.6, toughness: 0, epGain: 0, spDelta: 0 },
            settings,
            enemyBroken,
            activeBuffs,
          });
          addDamage(actor, "additional", e1Res.mainDmg, "E1素刃(付加60%)", false, e1Res.buffCount);
          if (e1Res.trueDmg > 0) addDamage(actor, "trueDmg", e1Res.trueDmg, "E1素刃(確定)", false, e1Res.buffCount);
        }
      }
      // 天賦「呼影剣」：智剣連心中に攻撃後60%確率で追撃(ATK50%/削靭10/EP+10)＆1T凍結
      if (!yanqingFuaInProgress && spec.category !== "fua" && activeBuffs.some((b) => b.id === "yanqing_soulsteel")) {
        yanqingFuaInProgress = true;
        executeSkill(
          actor,
          {
            label: "呼影剣(追撃60%期待値)",
            category: "fua",
            scaleStat: "atk",
            multiplier: 0.5 * 0.6,
            toughness: 10 * 0.6,
            epGain: 10 * 0.6,
            spDelta: 0,
          },
          true,
        );
        yanqingFreezePending = true;
        applyDynamicBuffs(actor.slotIndex, [
          { id: "yanqing_fua_freeze", label: "呼影剣(凍結)", target: "enemy", durationTurns: 1, mods: {} },
        ]);
        yanqingFuaInProgress = false;
      }
    }
    // 光円錐「泥の如き眠り」(lc_23012)：通常/スキルで非会心発生時、1T会心率+36%(S5:60%)（CD 3T）
    if (actor.lc.id === "lc_23012" && (spec.category === "basic" || spec.category === "enhancedBasic" || spec.category === "skill")) {
      const cdLeft = lc23012CdMap.get(actor.slotIndex) ?? 0;
      const curCr = getEffectiveModsAndStats(actor, activeBuffs).cr;
      if (cdLeft <= 0 && curCr < 100) {
        const lcCr = 36 + (actor.slot.superimpose - 1) * 6;
        applyDynamicBuffs(actor.slotIndex, [
          { id: `lc23012_cr_${actor.slotIndex}`, label: `泥の如き眠り(CR+${lcCr}%)`, target: "self", durationTurns: 1, mods: { cr: lcCr } },
        ]);
        lc23012CdMap.set(actor.slotIndex, 3);
      }
    }
    // === #99 白露（スキルA2 HP+10%/E4与ダメ+10%最大3層2T・必殺生生2T/既存+1T＆A2全体HP+10%）＆ 光円錐「時節は居らず」(lc_23013) ===
    if (actor.char.id === "bailu") {
      if (spec.category === "skill") {
        applyDynamicBuffs(actor.slotIndex, [
          { id: "bailu_a2_hp", label: "岐黄精義(HP+10%)", target: "carry", durationTurns: 2, mods: { hpPct: 10 } },
        ]);
        if (actor.slot.eidolon >= 4) {
          applyDynamicBuffs(actor.slotIndex, [
            { id: "bailu_e4_dmg", label: "E4(与ダメ+10%/層)", target: "carry", durationTurns: 2, maxStacks: 3, mods: { dmgBonus: 10 } },
          ]);
        }
      } else if (spec.category === "ultimate") {
        applyDynamicBuffs(actor.slotIndex, [
          { id: "bailu_a2_hp_team", label: "岐黄精義(全体HP+10%)", target: "team", durationTurns: 2, mods: { hpPct: 10 } },
        ]);
        for (const a of actors) {
          const cur = bailuInvigTurns.get(a.slotIndex) ?? 0;
          bailuInvigTurns.set(a.slotIndex, cur > 0 ? cur + 1 : 2);
        }
      }
    }
    // 光円錐「時節は居らず」(lc_23013)：治癒スキル/必殺時に治癒量を記録し、味方攻撃後(1T1回)に36%(S5:60%)分の付加ダメージ(バフ影響なし)
    if (actor.lc.id === "lc_23013" && actor.char.path === "abundance" && (spec.category === "skill" || spec.category === "ultimate")) {
      const effHp = getEffectiveModsAndStats(actor, activeBuffs).hp;
      const healBonus = 1 + (0.12 + (actor.slot.superimpose - 1) * 0.02 + 0.345); // 光円錐治癒12~20% + 治癒胴34.5%想定
      const healAmt =
        spec.category === "ultimate"
          ? (effHp * 0.135 + 360) * actors.length * healBonus
          : (effHp * 0.117 + 312) * 2.5725 * healBonus; // 1 + 0.85 + 0.7225
      lc23013RecordedHeal.set(actor.slotIndex, (lc23013RecordedHeal.get(actor.slotIndex) ?? 0) + healAmt);
    }
    if (spec.multiplier > 0 && spec.category !== "technique") {
      for (const healer of actors) {
        if (healer.lc.id !== "lc_23013") continue;
        if (lc23013UsedThisTurn.has(healer.slotIndex)) continue;
        const rec = lc23013RecordedHeal.get(healer.slotIndex) ?? 0;
        if (rec <= 0) continue;
        lc23013UsedThisTurn.add(healer.slotIndex);
        lc23013RecordedHeal.set(healer.slotIndex, 0);
        const ratio = 0.36 + (healer.slot.superimpose - 1) * 0.06;
        const effMods = getEffectiveModsAndStats(healer, activeBuffs).effMods;
        const defMult = calcDefMult(settings.enemyLevel, effMods.defIgnore ?? 0);
        const resMult = calcResMult(settings.enemyBaseRes, effMods.resPen ?? 0);
        const vulnMult = 1 + (effMods.vuln ?? 0) / 100;
        const toughMult = enemyBroken ? 1.0 : 0.9;
        const dmg = rec * ratio * defMult * resMult * vulnMult * toughMult;
        addDamage(healer, "additional", dmg, "時節は居らず(治癒付加)", false, 0);
      }
    }
    if (jadeActor) {
      if (actor.char.id === "jade") {
        if (spec.category === "skill") {
          const targetAlly = actors.find((a) => a.slotIndex !== actor.slotIndex) ?? actor;
          jadeCollectorSlot = targetAlly.slotIndex;
          jadeCollectorTurns = 3;
          for (let i = activeBuffs.length - 1; i >= 0; i--) {
            if (activeBuffs[i].id === "_jade_collector_spd") activeBuffs.splice(i, 1);
          }
          if (targetAlly.slotIndex !== actor.slotIndex) {
            activeBuffs.push({
              id: "_jade_collector_spd",
              label: "債権回収者(速度+30)",
              sourceSlot: targetAlly.slotIndex,
              target: "self",
              remainingTurns: 99,
              stacks: 1,
              maxStacks: 1,
              mods: { spdFlat: 30 },
            });
          }
          syncJadeBuffs();
        } else if (spec.category === "ultimate") {
          jadeEnhancedFuaCharges += 2;
          if (actor.slot.eidolon >= 4) {
            applyDynamicBuffs(actor.slotIndex, [
              { id: "jade_e4_def", label: "E4(防御無視+12%)", target: "self", durationTurns: 3, mods: { defIgnore: 12 } },
            ]);
          }
        }
      }
      const isJadeSelfAttack = actor.char.id === "jade" && spec.category !== "fua" && spec.category !== "technique";
      const isCollectorAttack =
        jadeCollectorTurns > 0 && actor.slotIndex === jadeCollectorSlot && spec.category !== "technique";
      const isE6JadeCollector =
        jadeActor.slot.eidolon >= 6 && jadeCollectorTurns > 0 && isJadeSelfAttack;
      if (spec.multiplier > 0 && (isJadeSelfAttack || isCollectorAttack)) {
        const hitCount = spec.aoe
          ? Math.max(1, settings.enemyCount)
          : spec.blastRatio
            ? Math.min(3, Math.max(1, settings.enemyCount))
            : 1;
        if (isCollectorAttack || isE6JadeCollector) {
          const addSpec: CharacterSkillSpec = {
            label: "債権回収付加ダメ",
            category: "additional",
            scaleStat: "atk",
            multiplier: 0.25 * hitCount,
            toughness: 0,
            epGain: 0,
            spDelta: 0,
          };
          const { mainDmg, trueDmg } = calcSkillDamage({
            actor: jadeActor,
            spec: addSpec,
            settings,
            enemyBroken,
            activeBuffs,
          });
          addDamage(jadeActor, "additional", mainDmg, "債権回収付加ダメ", false);
          if (trueDmg > 0) addDamage(jadeActor, "trueDmg", trueDmg, "債権付加(確定)", false);
          if (isCollectorAttack && actor.slotIndex !== jadeActor.slotIndex) {
            if (castoriceActor) applyCastoriceHpLossReaction(actor.stats.hp * 0.02);
            if (actor.char.id === "mydei") addMydeiCharge(2);
          }
        }
        let chargeGain = hitCount;
        if (jadeActor.slot.eidolon >= 1 && (isCollectorAttack || isE6JadeCollector)) {
          if (hitCount === 2) chargeGain += 1;
          else if (hitCount === 1) chargeGain += 2;
        }
        addJadeCharge(chargeGain);
      }
    }
    // === 乱破 ＆ 忍法帖・繚乱破魔 ===
    if (actor.lc.id === "lc_23033") {
      if (spec.category === "ultimate") {
        rappaLcRaitonCount[actor.slotIndex] = 0; // 「雷遁」獲得/リセット
      } else if (
        rappaLcRaitonCount[actor.slotIndex] >= 0 &&
        (spec.category === "basic" || spec.category === "enhancedBasic")
      ) {
        rappaLcRaitonCount[actor.slotIndex] += 1;
        if (rappaLcRaitonCount[actor.slotIndex] >= 2) {
          rappaLcRaitonCount[actor.slotIndex] = -1;
          const s = Math.max(1, Math.min(5, actor.slot.superimpose));
          const adv = 0.5 + ((0.7 - 0.5) * (s - 1)) / 4;
          const bAv = 10000 / actor.stats.spd;
          actor.nextAv = Math.max(currentAv, actor.nextAv - bAv * adv);
        }
      }
    }
    if (actor.char.id === "rappa") {
      if (spec.category === "ultimate") {
        rappaSealActive = true;
        syncRappaSealBuffs();
      } else if (spec.category === "enhancedBasic") {
        // 強化通常3段目(強化V1)：全チャージ消費して敵全体に虚数撃破ダメ×(100% + 消費チャージ×100%)＆追加削靭(2+消費チャージ)
        const consumed = rappaCharge;
        rappaCharge = 0;
        const rEff = getEffectiveModsAndStats(actor, activeBuffs);
        const defMult = calcDefMult(settings.enemyLevel, rEff.effMods.defIgnore ?? 0);
        const resMult = calcResMult(settings.enemyBaseRes, rEff.effMods.resPen ?? 0);
        const retroVuln = hasFinalityParty ? (rEff.effMods.retroVuln ?? 0) : 0;
        const breakVulnMult =
          1 + ((rEff.effMods.vuln ?? 0) + (rEff.effMods.breakVuln ?? 0) + retroVuln) / 100;
        const breakDmgMult = 1 + (rEff.effMods.breakDmgBonus ?? 0) / 100;
        const revBonusMult = hasFinalityParty
          ? (1 + ((rEff.effMods.baseRetroDmg ?? 0) + (rEff.effMods.baseRevBreakDmg ?? 0)) / 100) *
            (1 + ((rEff.effMods.retroDmg ?? 0) + (rEff.effMods.revBreakDmg ?? 0)) / 100) *
            (1 + (rEff.effMods.finalAmp ?? 0) / 100)
          : 1.0;
        const critMult = hasFinalityParty
          ? 1 + (Math.min(100, rEff.cr) / 100) * ((rEff.cd + 60) / 100)
          : 1.0;
        const maxToughMult = 0.5 + settings.enemyToughness / 120;
        const imgBreakBase =
          BREAK_BASE_DMG_LV80 *
          ELEMENT_BREAK_MULT.imaginary *
          maxToughMult *
          (1 + rEff.be / 100) *
          breakDmgMult *
          revBonusMult *
          critMult *
          defMult *
          resMult *
          breakVulnMult;
        const talentMult = 1.0 + consumed * 1.0;
        const talentBreakDmg = imgBreakBase * talentMult * Math.max(1, settings.enemyCount);
        addDamage(actor, "break", talentBreakDmg, `堪忍袋・3段目(チャージ${consumed})`, true, rEff.buffCount);
        applyToughness(actor, 2 + consumed);
        if (actor.slot.eidolon >= 6) {
          addRappaCharge(5);
        }
        // 彩墨0で結印終了＆E1 EP+20
        if (actor.enhancedCharges <= 0 && rappaSealActive) {
          rappaSealActive = false;
          syncRappaSealBuffs();
          if (actor.slot.eidolon >= 1) gainEp(actor, 20, false);
        }
      }
    }
    // === サンデー ＆ 大地より天を目指して ===
    if (actor.char.id === "sunday" && sundayCarryActor) {
      if (spec.category === "skill") {
        if (actor.relic.id === "sacerdos") {
          applyDynamicBuffs(sundayCarryActor.slotIndex, [
            { id: `sacerdos_cd_${actor.slotIndex}`, label: "司祭4pc(CD+18%)", target: "self", durationTurns: 2, maxStacks: 2, mods: { cd: 18 } },
          ]);
        }
        triggerGroundedAscentLc(actor, sundayCarryActor.slotIndex);
        // 調和以外なら対象＆召喚物を即行動
        if (sundayCarryActor.char.path !== "harmony") {
          sundayCarryActor.nextAv = currentAv;
          if (sundayCarryActor.char.id === "aglaea" && aglaeaGarmentActive) aglaeaGarmentAv = currentAv;
          if (sundayCarryActor.char.id === "evernight" && evernightActive) evernightMemoAv = currentAv;
          if (sundayCarryActor.char.id === "jing_yuan") jyLordAv = currentAv;
          if (dhtBondActor && sundayCarryActor.slotIndex === dhtBondActor.slotIndex) dhtDragonAv = currentAv;
        }
        const dmgVal = hasSummonUnit(sundayCarryActor) ? 80 : 30;
        applyDynamicBuffs(sundayCarryActor.slotIndex, [
          { id: "sunday_skill_dmg", label: `紙と式典(与ダメ+${dmgVal}%)`, target: "self", durationTurns: 2, mods: { dmgBonus: dmgVal } },
        ]);
        if (!sundayFirstSkillUsed) {
          sundayFirstSkillUsed = true;
          // 秘技「栄光の秘儀」：初回スキル時対象与ダメ+50%(2T)
          applyDynamicBuffs(sundayCarryActor.slotIndex, [
            { id: "sunday_tech_dmg", label: "栄光の秘儀(与ダメ+50%)", target: "self", durationTurns: 2, mods: { dmgBonus: 50 } },
          ]);
        }
        applySundayTalentCr();
        if (actor.slot.eidolon >= 1) {
          applyDynamicBuffs(sundayCarryActor.slotIndex, [
            { id: "sunday_e1_def", label: "E1(防御無視16%/召喚40%)", target: "self", durationTurns: 2, mods: { defIgnore: 16 } },
          ]);
        }
        // 「祝福されし者」状態の対象にスキル発動でSP+1回復
        if (sundayBeatifiedTurns > 0) {
          sp = Math.min(maxSp, sp + 1);
          spGenerated += 1;
          actor.spGenCount += 1;
          checkArcherA6SpGain();
        }
      } else if (spec.category === "ultimate") {
        if (actor.relic.id === "sacerdos") {
          applyDynamicBuffs(sundayCarryActor.slotIndex, [
            { id: `sacerdos_cd_${actor.slotIndex}`, label: "司祭4pc(CD+18%)", target: "self", durationTurns: 2, maxStacks: 2, mods: { cd: 18 } },
          ]);
        }
        triggerGroundedAscentLc(actor, sundayCarryActor.slotIndex);
        // 対象の最大EP20%回復（A2: 最低40保証）
        const epRestore = Math.max(40, sundayCarryActor.maxEp * 0.2);
        gainEp(sundayCarryActor, epRestore, true);
        if (sundayCarryActor.char.id === "phainon") addPhainonCore(2); // ターゲット+1 & EP回復A4 +1
        sundayBeatifiedTurns = 3;
        syncSundayBeatified();
        if (actor.slot.eidolon >= 2 && !sundayE2FirstUltUsed) {
          sundayE2FirstUltUsed = true;
          sp = Math.min(maxSp, sp + 2);
          spGenerated += 2;
          actor.spGenCount += 2;
          checkArcherA6SpGain();
        }
        if (actor.slot.eidolon >= 6) {
          applySundayTalentCr();
        }
      }
    }
    // 他キャラが「大地より天を目指して」装備時に味方単体スキル/必殺を発動した場合も適用
    if (
      actor.lc.id === "a_grounded_ascent" &&
      actor.char.id !== "sunday" &&
      (spec.category === "skill" || spec.category === "ultimate") &&
      spec.multiplier === 0
    ) {
      const tSlot = actors[0]?.slotIndex ?? actor.slotIndex;
      triggerGroundedAscentLc(actor, tSlot);
    }
    // === 帰忘の流離人 ===
    if (actor.char.id === "fugue") {
      if (spec.category === "skill") {
        fugueScorchTurns = 3;
        syncFugueFoxBuff();
        if (!fugueFirstSkillUsed) {
          fugueFirstSkillUsed = true;
          sp = Math.min(maxSp, sp + 1); // A4: 初回スキル後SP+1
          spGenerated += 1;
          actor.spGenCount += 1;
        }
      } else if (spec.category === "ultimate" && actor.slot.eidolon >= 2) {
        // E2：必殺後味方全体行動順24%前進
        for (const a of actors) {
          const bAv = 10000 / a.stats.spd;
          a.nextAv = Math.max(currentAv, a.nextAv - bAv * 0.24);
        }
      }
    }
    // 帰忘の流離人：狐の祈り対象（E6時は全員）が攻撃時、敵防御-18%(2T)
    if (
      fugueActor &&
      fugueScorchTurns > 0 &&
      spec.multiplier > 0 &&
      (fugueActor.slot.eidolon >= 6 || (fugueFoxTarget && actor.slotIndex === fugueFoxTarget.slotIndex))
    ) {
      applyDynamicBuffs(fugueActor.slotIndex, [
        { id: "fugue_def_down", label: "狐の祈り(敵防御-18%)", target: "enemy", durationTurns: 2, mods: { defIgnore: 18 } },
      ]);
    }
    // === 開拓者・記憶 ＆ 尽きぬ追憶 ===
    if (actor.lc.id === "memories_curtain" && (spec.category === "skill" || spec.category === "enhancedSkill")) {
      const s = Math.max(1, Math.min(5, actor.slot.superimpose));
      const dmgVal = 8 + ((16 - 8) * (s - 1)) / 4;
      applyDynamicBuffs(actor.slotIndex, [
        { id: "lc_memories_curtain_dmg", label: `尽きぬ追憶(味方与ダメ+${dmgVal}%)`, target: "team", durationTurns: 3, mods: { dmgBonus: dmgVal } },
      ]);
    }
    if (actor.char.id === "trailblazer_remembrance") {
      if (spec.category === "skill") {
        if (tbrMemActive) addTbrMemCharge(10);
        else summonTbrMem();
      } else if (spec.category === "ultimate") {
        summonTbrMem();
        addTbrMemCharge(40);
        tbrEpicStacks = Math.min(2, tbrEpicStacks + 1);
      } else if (spec.category === "enhancedBasic") {
        addTbrMemCharge(10);
        // キュレネ「創世に捧ぐ詩」：開拓者・記憶の強化通常後、デミウルゴスが自動で花と矢の舞曲を発動
        if (cyreneActor && cyreneGiftedSlots.has(actor.slotIndex)) {
          castDemiurgeFlowerArrow(false);
        }
      }
    }
    // 開拓者・記憶 E2(他味方精霊行動時EP+8 1T1回) / E4(最大EP0味方スキル時チャージ+3%)
    if (tbrActor && actor.slotIndex !== tbrActor.slotIndex) {
      if (tbrActor.slot.eidolon >= 2 && spec.category === "memo" && !tbrE2UsedThisTurn) {
        tbrE2UsedThisTurn = true;
        gainEp(tbrActor, 8, false);
      }
      if (
        tbrActor.slot.eidolon >= 4 &&
        actor.char.specialUltStacks &&
        (spec.category === "skill" || spec.category === "enhancedSkill")
      ) {
        addTbrMemCharge(3);
      }
    }
    // === マダム・ヘルタ ＆ 触れてはならぬ領域へ ===
    if (actor.lc.id === "into_the_unreachable_veil" && spec.category === "ultimate") {
      const s = Math.max(1, Math.min(5, actor.slot.superimpose));
      const dmgVal = 60 + ((100 - 60) * (s - 1)) / 4;
      applyDynamicBuffs(actor.slotIndex, [
        {
          id: `lc_veil_dmg_${actor.slotIndex}`,
          label: `マインドゲーム(スキル/必殺+${dmgVal}%)`,
          target: "self",
          durationTurns: 3,
          mods: { categoryDmgBonus: { skill: dmgVal, enhancedSkill: dmgVal, ultimate: dmgVal } },
        },
      ]);
      if (actor.maxEp >= 140) {
        sp = Math.min(maxSp, sp + 1);
        spGenerated += 1;
        actor.spGenCount += 1;
      }
    }
    if (actor.char.id === "the_herta") {
      if (spec.category === "ultimate") {
        applyDynamicBuffs(actor.slotIndex, [
          { id: "the_herta_ult_atk", label: "魔法(ATK+80%)", target: "self", durationTurns: 3, mods: { atkPct: 80 } },
        ]);
        if (actor.slot.eidolon >= 2) {
          actor.enhancedCharges = Math.min(4, actor.enhancedCharges + 1); // 計+2層
        }
      } else if (spec.category === "enhancedSkill") {
        hertaInterpretation = actor.slot.eidolon >= 1 ? 15 : 1;
        if (actor.slot.eidolon >= 2) {
          const bAv = 10000 / actor.stats.spd;
          actor.nextAv = Math.max(currentAv, actor.nextAv - bAv * 0.35);
        }
      } else if (spec.category === "skill") {
        addHertaInterpretation(1);
      }
    }
    // マダム・ヘルタ A2＆A4：味方が攻撃後、解読付与＆命中敵1体毎固定EP+3(最大5体、知恵2名以上時最低3体保証)
    if (theHertaActor && spec.multiplier > 0) {
      const rawHits = spec.aoe
        ? Math.max(1, settings.enemyCount)
        : spec.blastRatio
          ? Math.min(3, Math.max(1, settings.enemyCount))
          : 1;
      const epTargets = Math.min(5, eruditionCount >= 2 ? Math.max(3, rawHits) : rawHits);
      gainEp(theHertaActor, epTargets * 3, true);
      const stackAdd =
        1 + (eruditionCount >= 2 ? 1 + (actor.char.path === "erudition" ? 2 : 0) : 0);
      addHertaInterpretation(stackAdd);
    }
    // === アグライア ＆ 光陰を織り黄金と成す ===
    if (actor.lc.id === "time_woven_into_gold" && spec.multiplier > 0) {
      addGoldLcBrocade(actor);
    }
    if (aglaeaActor && actor.slotIndex !== aglaeaActor.slotIndex && (spec.category === "skill" || spec.category === "enhancedSkill")) {
      if (aglaeaE2Stacks > 0) {
        aglaeaE2Stacks = 0;
        syncAglaeaBuffs();
      }
    }
    if (actor.char.id === "aglaea") {
      if (spec.category === "skill" && !aglaeaGarmentActive) {
        aglaeaGarmentActive = true;
        aglaeaGarmentAv = currentAv; // 召喚時即行動
        actor.nextAv = currentAv; // アグライアも即行動
      } else if (spec.category === "ultimate") {
        aglaeaGarmentActive = true;
        aglaeaSupreme = true;
        aglaeaCountdownAv = currentAv + 100; // 速度100カウントダウン開始／リセット
        if (aglaeaGarmentAv === Infinity) aglaeaGarmentAv = currentAv;
        syncAglaeaBuffs();
      } else if (spec.multiplier > 0) {
        // 天賦：隙を縫う糸の敵攻撃後にATK30%雷付加ダメ
        const aAdd = calcSkillDamage({
          actor,
          spec: { label: "薔薇色の指先(付加30%)", category: "additional", scaleStat: "atk", multiplier: 0.3, aoe: false, toughness: 0, epGain: 0, spDelta: 0 },
          settings,
          enemyBroken,
          activeBuffs,
        });
        addDamage(actor, "additional", aAdd.mainDmg, "薔薇色の指先(付加30%)", false, aAdd.buffCount);
        if (actor.slot.eidolon >= 1) gainEp(actor, 20, false);
        if (actor.slot.eidolon >= 2) {
          aglaeaE2Stacks = Math.min(3, aglaeaE2Stacks + 1);
        }
        // 強化通常「剣先より千の口付けを」はラフトラとの連携攻撃：速度層数+1＆記憶精霊攻撃扱い
        if (spec.category === "enhancedBasic" && aglaeaGarmentActive) {
          const maxSpdStacks = actor.slot.eidolon >= 4 ? 7 : 6;
          aglaeaSpdStacks = Math.min(maxSpdStacks, aglaeaSpdStacks + 1);
          if (evernightActor) {
            gainEp(evernightActor, 5, false);
            addEvernightMemoria(1);
          }
        } else if (actor.slot.eidolon >= 4 && aglaeaGarmentActive) {
          aglaeaSpdStacks = Math.min(7, aglaeaSpdStacks + 1);
        }
        syncAglaeaBuffs();
      }
    }
    // === トリビー ＆ もしも時が花だったら ===
    if (actor.lc.id === "if_time_were_a_flower" && spec.category === "fua") {
      applyTimeFlowerLc(actor, true);
    }
    if (actor.char.id === "tribbie") {
      if (spec.category === "skill") {
        tribbieNuminosityTurns = 3;
        syncTribbieBuffs();
      } else if (spec.category === "ultimate") {
        tribbieZoneTurns = 2;
        for (let i = 0; i < tribbieAllyFuaUsed.length; i++) tribbieAllyFuaUsed[i] = false;
        syncTribbieBuffs();
        if (actor.slot.eidolon >= 6) {
          castTribbieTalentFua();
        }
      }
    }
    if (tribbieActor && spec.multiplier > 0) {
      const hitEnemies = spec.aoe
        ? Math.max(1, settings.enemyCount)
        : spec.blastRatio
          ? Math.min(3, Math.max(1, settings.enemyCount))
          : 1;
      // A6：トリビー以外の味方が攻撃後、命中した敵1体につきトリビーEP+1.5
      if (actor.slotIndex !== tribbieActor.slotIndex) {
        gainEp(tribbieActor, 1.5 * hitEnemies, false);
      }
      // 結界展開中：味方が攻撃後、命中敵1体につきHP12%量子付加ダメ（E2: 1.2倍＆さらに+1回、キュレネ詩: トリビー追撃時+1回）
      if (tribbieZoneTurns > 0) {
        const isE2 = tribbieActor.slot.eidolon >= 2;
        const cyreneExtra =
          cyreneActor &&
          cyreneGiftedSlots.has(tribbieActor.slotIndex) &&
          actor.slotIndex === tribbieActor.slotIndex &&
          spec.category === "fua"
            ? 1
            : 0;
        const procs = hitEnemies + (isE2 ? 1 : 0) + cyreneExtra;
        const multPerProc = 0.12 * (isE2 ? 1.2 : 1.0);
        const tzRes = calcSkillDamage({
          actor: tribbieActor,
          spec: {
            label: "トリビー結界(付加)",
            category: "additional",
            scaleStat: "hp",
            multiplier: multPerProc * procs,
            aoe: false,
            toughness: 0,
            epGain: 0,
            spDelta: 0,
          },
          settings,
          enemyBroken,
          activeBuffs,
        });
        addDamage(tribbieActor, "additional", tzRes.mainDmg, "トリビー結界(付加)", false, tzRes.buffCount);
      }
    }
    // トリビー天賦追撃：他味方必殺後、各味方1回限り発動（必殺でリセット）
    if (
      tribbieActor &&
      actor.slotIndex !== tribbieActor.slotIndex &&
      spec.category === "ultimate" &&
      !tribbieAllyFuaUsed[actor.slotIndex]
    ) {
      tribbieAllyFuaUsed[actor.slotIndex] = true;
      castTribbieTalentFua();
    }
    // === モーディス ===
    if (actor.char.id === "mydei") {
      if (spec.category === "skill") {
        // 万死に悔いなし：残りHP50%消費→チャージ+50
        addMydeiCharge(50);
        if (castoriceActor) applyCastoriceHpLossReaction(actor.stats.hp * 0.5);
        if (hyacineActor && hyacineIcaSummoned) {
          addHyacineHeal((getHyacineEffHp() * 0.02 + 20) * (hyacineAfterRainTurns > 0 ? 2 : 1));
        }
      } else if (spec.label === "王を殺め王となる") {
        // 王を殺め王となる：残りHP35%消費→チャージ+35
        addMydeiCharge(35);
        if (castoriceActor) applyCastoriceHpLossReaction(actor.stats.hp * 0.35);
        if (hyacineActor && hyacineIcaSummoned) {
          addHyacineHeal((getHyacineEffHp() * 0.02 + 20) * (hyacineAfterRainTurns > 0 ? 2 : 1));
        }
      } else if (spec.category === "ultimate") {
        addMydeiCharge(20);
      }
    }
    // モーディス E2：味方の治癒行動で治癒量40%分をチャージ変換(最大40)
    if (
      mydeiActor &&
      mydeiActor.slot.eidolon >= 2 &&
      (actor.char.path === "abundance" || actor.char.id === "hyacine" || actor.char.id === "pearl")
    ) {
      addMydeiCharge(16);
    }
    // === キャストリス ＆ 永訣よ美しくあれ ===
    if (actor.char.id === "castorice" && spec.category === "skill") {
      // 味方全員（記憶精霊含む）のHP30%消費 → 新蕾加算＆天賦与ダメ＆冥花防御無視＆長夜月憶質+2＆ヒアンシーE2連動
      let totalLost = 0;
      for (const ally of actors) {
        totalLost += getEffectiveModsAndStats(ally, activeBuffs).hp * 0.3;
        if (hyacineActor && hyacineActor.slot.eidolon >= 2) {
          applyDynamicBuffs(ally.slotIndex, [
            { id: `hyacine_e2_spd_${ally.slotIndex}`, label: "E2(速度+30%)", target: "self", durationTurns: 2, mods: { spdPct: 30 } },
          ]);
        }
      }
      const activeMemosForCast = getOtherMemospriteCount() + (hyacineIcaSummoned ? 1 : 0);
      if (activeMemosForCast > 0) {
        totalLost += getEffectiveModsAndStats(actor, activeBuffs).hp * 0.5 * activeMemosForCast * 0.3;
      }
      applyCastoriceHpLossReaction(totalLost);
      if (hyacineActor && hyacineIcaSummoned) {
        const totalTargets = actors.length + getOtherMemospriteCount() + 1;
        addHyacineHeal((getHyacineEffHp() * 0.02 + 20) * totalTargets * (hyacineAfterRainTurns > 0 ? 2 : 1));
      }
      if (evernightActor) {
        // 長夜月・長夜のHP減少により天賦CD+60%＆憶質+2
        applyDynamicBuffs(evernightActor.slotIndex, [
          { id: "en_hp_loss_cd", label: "今夜、アタシと共に(CD+60%)", target: "self", durationTurns: 2, mods: { cd: 60 } },
        ]);
        addEvernightMemoria(evernightActive ? 4 : 2);
      }
      applyFarewellLcFlower(actor);
      if (castoriceE2NextSkillBud) {
        castoriceE2NextSkillBud = false;
        applyCastoriceHpLossReaction(CASTORICE_BUD_MAX * 0.3);
      }
    }
    // 他味方の治癒行動（霊砂・フォフォ・羅刹・ギャラガー等）でもキャストリスA2新蕾変換
    if (
      castoriceActor &&
      actor.char.id !== "hyacine" &&
      (actor.char.path === "abundance" || actor.char.id === "pearl")
    ) {
      const approxHeal = actor.stats.hp * 0.25 * actors.length;
      const capPerAction = CASTORICE_BUD_MAX * 0.12 * actors.length;
      const capRatio = cyreneActor && cyreneGiftedSlots.has(castoriceActor.slotIndex) ? 2.0 : 1.0;
      castoriceBud = Math.min(CASTORICE_BUD_MAX * capRatio, castoriceBud + Math.min(capPerAction, approxHeal));
      castoriceActor.specialStacks = Math.floor((castoriceBud / CASTORICE_BUD_MAX) * 100);
    }
    // === アナイクス ＆ 生命、焼滅すべし ===
    if (actor.lc.id === "life_should_be_cast_to_flames" && spec.multiplier > 0) {
      const s = Math.max(1, Math.min(5, actor.slot.superimpose));
      const defVal = 12 + ((24 - 12) * (s - 1)) / 4;
      applyDynamicBuffs(actor.slotIndex, [
        { id: "lc_flames_def", label: `溶錬(敵防御-${defVal}%)`, target: "enemy", durationTurns: 2, mods: { defIgnore: defVal } },
      ]);
    }
    if (actor.char.id === "anaxa") {
      if (spec.category === "ultimate") {
        anaxaWeaknessCount = 7;
        anaxaHasImplanted = true;
        syncAnaxaWeaknessBuffs();
      } else if (spec.multiplier > 0) {
        const hitAdd = spec.category === "skill" ? 2 : 1;
        anaxaWeaknessCount = Math.min(7, anaxaWeaknessCount + hitAdd);
        anaxaHasImplanted = true;
        syncAnaxaWeaknessBuffs();
      }
      if (spec.category === "skill") {
        if (actor.slot.eidolon >= 1) {
          if (!anaxaE1FirstSkillUsed) {
            anaxaE1FirstSkillUsed = true;
            sp = Math.min(maxSp, sp + 1);
            spGenerated += 1;
            actor.spGenCount += 1;
          }
          applyDynamicBuffs(actor.slotIndex, [
            { id: "anaxa_e1_def", label: "E1(敵防御-16%)", target: "enemy", durationTurns: 2, mods: { defIgnore: 16 } },
          ]);
        }
        if (actor.slot.eidolon >= 4) {
          applyDynamicBuffs(actor.slotIndex, [
            { id: "anaxa_e4_atk", label: "E4(ATK+30%)", target: "self", durationTurns: 2, maxStacks: 2, mods: { atkPct: 30 } },
          ]);
        }
      }
      // 本質暴露(弱点5個以上)：通常またはスキル後にSP非消費で戦闘スキルを追加1回発動
      if (
        !inAnaxaExtraSkill &&
        anaxaWeaknessCount >= 5 &&
        (spec.category === "basic" || spec.category === "skill")
      ) {
        inAnaxaExtraSkill = true;
        executeSkill(actor, { ...actor.char.skill, label: "分形、誤謬の駆逐(本質暴露)", spDelta: 0 }, true);
        inAnaxaExtraSkill = false;
      }
    }
    // === ヒアンシー ＆ 空の虹が消えぬように ===
    if (
      actor.lc.id === "may_rainbows_stay_in_the_sky" &&
      (spec.category === "basic" || spec.category === "skill" || spec.category === "ultimate")
    ) {
      const s = Math.max(1, Math.min(5, actor.slot.superimpose));
      const hpRatio = 0.01 + ((0.02 - 0.01) * (s - 1)) / 4;
      let totalConsumed = 0;
      for (const ally of actors) {
        totalConsumed += getEffectiveModsAndStats(ally, activeBuffs).hp * hpRatio;
        // ヒアンシーE2：味方HP減少時、その味方の速度+30%(2T)
        if (hyacineActor && hyacineActor.slot.eidolon >= 2) {
          applyDynamicBuffs(ally.slotIndex, [
            { id: `hyacine_e2_spd_${ally.slotIndex}`, label: "E2(速度+30%)", target: "self", durationTurns: 2, mods: { spdPct: 30 } },
          ]);
        }
      }
      // 場にいる記憶精霊もHP1%消費対象（平均HP ≒ ヒアンシー実効HPの65%換算）
      const activeMemos = getOtherMemospriteCount() + (hyacineIcaSummoned ? 1 : 0);
      if (activeMemos > 0 && hyacineActor) {
        totalConsumed += getHyacineEffHp() * 0.65 * activeMemos * hpRatio;
      }
      rainbowLcHpConsumed[actor.slotIndex] += totalConsumed;
      // 空の虹が消えぬように：行動時のデバフ/HP消費トリガー（Asagi実測：Hyacine行動で黄泉残夢+1）
      if (acheronActor && !acheronInUlt && actor.char.id === "hyacine") {
        acheronDebuffFlagInSkill = true;
      }
      // 味方HP減少によるキャストリス新蕾＆長夜月憶質＆モーディスチャージ連動
      if (castoriceActor && totalConsumed > 0) {
        applyCastoriceHpLossReaction(totalConsumed);
      }
      if (mydeiActor && totalConsumed > 0) {
        addMydeiCharge(1);
      }
      if (evernightActor && totalConsumed > 0) {
        applyDynamicBuffs(evernightActor.slotIndex, [
          { id: "en_hp_loss_cd", label: "今夜、アタシと共に(CD+60%)", target: "self", durationTurns: 2, mods: { cd: 60 } },
        ]);
        addEvernightMemoria(evernightActive ? 4 : 2);
      }
      // 千冶・刃：結界展開中にHP減少すると因果清算チャージ+1
      if (bladeSenjiActor && totalConsumed > 0 && currentAv < bladeSenjiZoneEndAv) {
        bladeSenjiCharge += 1;
        const cap = bladeSenjiActor.slot.eidolon >= 2 ? 7 : 9;
        if (bladeSenjiCharge >= cap) {
          bladeSenjiCharge -= cap;
          gainEp(bladeSenjiActor, 25, true);
          if (bladeSenjiActor.slot.eidolon >= 1) {
            bladeSenjiZoneEndAv += (10000 / 70) * 0.15;
          }
          executeSkill(
            bladeSenjiActor,
            {
              label: "因果清算(追撃)",
              category: "fua",
              scaleStat: "hp",
              multiplier: 0.72 + 0.96 / Math.max(1, settings.enemyCount),
              aoe: true,
              toughness: 15,
              epGain: 0,
              spDelta: 0,
            },
            true,
          );
        }
      }
      // イカルン精霊天賦の自動回復（味方＋記憶精霊HP減少時）
      if (hyacineActor && hyacineIcaSummoned) {
        const hHp = getHyacineEffHp();
        const totalTargets = actors.length + activeMemos;
        const autoHeal = (hHp * 0.02 + 20) * totalTargets * (hyacineAfterRainTurns > 0 ? 2 : 1);
        addHyacineHeal(autoHeal);
      }
    }
    if (actor.char.id === "hyacine") {
      if (spec.category === "skill") {
        summonHyacineIcaIfNeeded();
        const hHp = getHyacineEffHp();
        const nonIcaTargets = actors.length + getOtherMemospriteCount();
        // 全体(HP8%+160)×(キャラ+他記憶精霊) + イカルン(HP10%+200)
        addHyacineHeal((hHp * 0.08 + 160) * nonIcaTargets + (hHp * 0.1 + 200), true);
        if (hyacineAfterRainTurns > 0) castHyacineIcaSkill();
      } else if (spec.category === "basic") {
        if (hyacineAfterRainTurns > 0) castHyacineIcaSkill();
      } else if (spec.category === "ultimate") {
        summonHyacineIcaIfNeeded();
        hyacineAfterRainTurns = 3;
        syncHyacineAfterRain();
        const hHp = getHyacineEffHp();
        const nonIcaTargets = actors.length + getOtherMemospriteCount();
        addHyacineHeal((hHp * 0.1 + 200) * nonIcaTargets + (hHp * 0.12 + 240), true);
        castHyacineIcaSkill();
      }
    }
    // ヒアンシー E1：雨上がり中、味方が攻撃後にヒアンシーHP8%回復（累計治癒量加算）
    if (hyacineActor && hyacineActor.slot.eidolon >= 1 && hyacineAfterRainTurns > 0 && spec.multiplier > 0) {
      addHyacineHeal(hyacineActor.stats.hp * 0.08);
    }
    // === サフェル ＆ 風に揺蕩う虚言 ===
    if (actor.lc.id === "lc_23043" && spec.multiplier > 0) {
      const s = Math.max(1, Math.min(5, actor.slot.superimpose));
      const d1 = 16 + ((24 - 16) * (s - 1)) / 4;
      const d2 = actor.stats.spd >= 170 ? 8 + ((12 - 8) * (s - 1)) / 4 : 0;
      applyDynamicBuffs(actor.slotIndex, [
        {
          id: "lc_23043_def",
          label: d2 > 0 ? `茫然+盗難(防御-${d1 + d2}%)` : `茫然(防御-${d1}%)`,
          target: "enemy",
          durationTurns: 2,
          mods: { defIgnore: d1 + d2 },
        },
      ]);
    }
    if (actor.char.id === "cipher") {
      if (actor.slot.eidolon >= 2 && spec.multiplier > 0) {
        applyDynamicBuffs(actor.slotIndex, [
          { id: "cipher_e2_vuln", label: "E2(敵被ダメ+30%)", target: "enemy", durationTurns: 2, mods: { vuln: 30 } },
        ]);
      }
      if (spec.category === "ultimate" && cipherRecordedDmg > 0) {
        // 必殺技：記録したダメージの100%分を確定ダメージとして解放→クリア（E6は20%返還）
        const released = cipherRecordedDmg;
        cipherRecordedDmg = actor.slot.eidolon >= 6 ? released * 0.2 : 0;
        addDamage(actor, "trueDmg", released, "怪盗ニャンコ(記録解放)", true, 0);
      }
    }
    if (cipherActor && actor.slotIndex !== cipherActor.slotIndex && spec.multiplier > 0 && !inCipherFua) {
      // E4：味方攻撃後にお得意様へATK50%量子付加ダメ
      if (cipherActor.slot.eidolon >= 4) {
        const cE4 = calcSkillDamage({
          actor: cipherActor,
          spec: { label: "E4量子付加(50%)", category: "additional", scaleStat: "atk", multiplier: 0.5, aoe: false, toughness: 0, epGain: 0, spDelta: 0 },
          settings,
          enemyBroken,
          activeBuffs,
        });
        addDamage(cipherActor, "additional", cE4.mainDmg, "E4量子付加(50%)", false, cE4.buffCount);
      }
      // 天賦追撃（サフェル1T1回）：ATK150%・EP+5・A6 CD+100%・E6与ダメ+350%・E1 ATK+80%(2T)
      if (!cipherFuaUsedThisTurn) {
        cipherFuaUsedThisTurn = true;
        inCipherFua = true;
        if (cipherActor.slot.eidolon >= 1) {
          applyDynamicBuffs(cipherActor.slotIndex, [
            { id: "cipher_e1_atk", label: "E1追撃(ATK+80%)", target: "self", durationTurns: 2, mods: { atkPct: 80 } },
          ]);
        }
        executeSkill(
          cipherActor,
          {
            label: "親切なドロス人(追撃)",
            category: "fua",
            scaleStat: "atk",
            multiplier: 1.5,
            toughness: 10,
            epGain: 5,
            spDelta: 0,
            extraCd: 100, // A6: 天賦追撃CD+100%
            extraDmgPct: cipherActor.slot.eidolon >= 6 ? 350 : 0,
          },
          true,
        );
        inCipherFua = false;
      }
    }
    // === ファイノン ＆ 燃え盛る黎明のように ===
    if (actor.lc.id === "thus_burns_the_dawn" && spec.category === "ultimate") {
      dawnLcSunActive[actor.slotIndex] = true;
      syncDawnLcSun(actor);
    }
    if (phainonActor) {
      if (actor.slotIndex === phainonActor.slotIndex && spec.category === "skill" && !phainonTransformed) {
        addPhainonCore(2);
      } else if (actor.slotIndex !== phainonActor.slotIndex && spec.multiplier === 0) {
        // 味方のサポートスキル／必殺対象で火種+1＆CD+30%(3T)（EP回復スキルならA4でさらに+1）
        const epBonus = (spec.energyToTarget ?? 0) > 0 || (spec.energyToParty ?? 0) > 0 ? 1 : 0;
        addPhainonCore(1 + epBonus);
        applyDynamicBuffs(phainonActor.slotIndex, [
          { id: "phainon_talent_cd", label: "炬火(CD+30%)", target: "self", durationTurns: 3, mods: { cd: 30 } },
        ]);
        // A4：味方の治癒／バリア受領時、与ダメ+45%(4T)
        if (actor.char.path === "abundance" || actor.char.path === "preservation" || actor.char.id === "hyacine" || actor.char.id === "pearl") {
          applyDynamicBuffs(phainonActor.slotIndex, [
            { id: "phainon_a4_dmg", label: "幾千万の炎(与ダメ+45%)", target: "self", durationTurns: 4, mods: { dmgBonus: 45 } },
          ]);
        }
      }
    }
    // === セイバー ＆ 報われぬ戴冠（発動後EP回復・炉心・超過EP返還） ===
    if (actor.lc.id === "uncrowned_coronation" && spec.category === "ultimate") {
      if (actor.maxEp >= 300) {
        gainEp(actor, actor.maxEp * 0.1, true);
      }
    }
    if (actor.char.id === "saber") {
      if (spec.category === "enhancedBasic") {
        addSaberCore(2);
        saberManaBurst = true;
        if (actor.slot.eidolon >= 1) addSaberCore(1);
        checkSaberManaBurstTrigger();
      } else if (spec.category === "basic") {
        if (actor.slot.eidolon >= 1) addSaberCore(1);
      } else if (spec.category === "skill") {
        if (saberSkillWillConsumeCore) {
          const used = saberCoreStacks;
          saberCoreStacks = 0;
          gainEp(actor, used * 8, true);
        } else {
          addSaberCore(3);
        }
        if (actor.slot.eidolon >= 1) addSaberCore(1);
      } else if (spec.category === "ultimate") {
        saberForceEnhBasic = true;
        saberUltCount += 1;
        // セイバー必殺時、同PTギルガメッシュのEP回復（Asagi実測: Gilgamesh +42.00 EP）
        if (gilActor) {
          gainEp(gilActor, 42, true);
        }
        if (actor.slot.eidolon >= 4) {
          saberE4Stacks = Math.min(3, saberE4Stacks + 1);
          syncSaberCumulativeBuffs();
        }
        // A4超過EP返還
        if (saberOverflowEp > 0) {
          const ref = saberOverflowEp;
          saberOverflowEp = 0;
          gainEp(actor, ref, true, false, true);
        }
        // E6：初回必殺＆以降3回毎に固定EP+300回復
        if (actor.slot.eidolon >= 6 && (saberUltCount === 1 || (saberUltCount - 1) % 3 === 0)) {
          gainEp(actor, 300, true);
        }
      }
    }
    // セイバー天賦：任意の味方が必殺発動時、炉心+3層（与ダメ+60%は発動前付与済み）
    if (saberUnit && spec.category === "ultimate") {
      addSaberCore(3);
    }
    // === アーチャー ＆ 理想を焼く奈落で ===
    if (actor.lc.id === "hell_where_ideals_burn" && (spec.category === "skill" || spec.category === "enhancedSkill")) {
      if (hellLcSkillStacks[actor.slotIndex] < 4) {
        hellLcSkillStacks[actor.slotIndex] += 1;
        const s = Math.max(1, Math.min(5, actor.slot.superimpose));
        const perStack = 10 + ((20 - 10) * (s - 1)) / 4;
        const bid = `_lc_hell_sk_${actor.slotIndex}`;
        for (let i = activeBuffs.length - 1; i >= 0; i--) {
          if (activeBuffs[i].id === bid) activeBuffs.splice(i, 1);
        }
        activeBuffs.push({
          id: bid,
          label: `赤原猟兵スキル(ATK+${(perStack * hellLcSkillStacks[actor.slotIndex]).toFixed(0)}%)`,
          sourceSlot: actor.slotIndex,
          target: "self",
          remainingTurns: 99,
          stacks: 1,
          maxStacks: 1,
          mods: { atkPct: perStack * hellLcSkillStacks[actor.slotIndex] },
        });
      }
    }
    if (actor.char.id === "archer") {
      if (spec.category === "skill") {
        const cap = actor.slot.eidolon >= 6 ? 3 : 2;
        archerCircuitStacks = Math.min(cap, archerCircuitStacks + 1);
      }
      if (spec.category === "ultimate") {
        archerCharge = Math.min(4, archerCharge + 2);
        if (actor.slot.eidolon >= 2) {
          applyDynamicBuffs(actor.slotIndex, [
            {
              id: "archer_e2_respen",
              label: "E2量子弱点(量子耐性-20%)",
              target: "enemy",
              durationTurns: 2,
              mods: { resPen: 20 },
            },
          ]);
          triggerDahliaWeaknessImplant(actor);
        }
      }
    }
    // アーチャー天賦「心眼（真）」：他味方が敵攻撃後、チャージ1消費してATK200%追撃(EP+5)＆SP+1
    if (
      archerUnit &&
      actor.slotIndex !== archerUnit.slotIndex &&
      spec.multiplier > 0 &&
      archerCharge >= 1 &&
      !inArcherFua
    ) {
      archerCharge -= 1;
      inArcherFua = true;
      executeSkill(
        archerUnit,
        {
          label: "心眼（真）",
          category: "fua",
          scaleStat: "atk",
          multiplier: 2.0,
          toughness: 10,
          epGain: 5,
          spDelta: 0,
          spToParty: 1,
        },
        true,
      );
      inArcherFua = false;
      checkArcherA6SpGain();
    }
    // === 丹恒・騰荒 ＆ 万里の山河を越えて ===
    if (actor.lc.id === "beyond_mountains_and_rivers" && spec.category === "ultimate") {
      const s = Math.max(1, Math.min(5, actor.slot.superimpose));
      const baseDmg = 24 + ((48 - 24) * (s - 1)) / 4;
      const summonBonus = 12 + ((24 - 12) * (s - 1)) / 4;
      for (const a of actors) {
        const hasSummon =
          a.char.path === "remembrance" ||
          (dhtBondActor && a.slotIndex === dhtBondActor.slotIndex) ||
          a.char.id === "jing_yuan" ||
          a.char.id === "topaz" ||
          a.char.id === "lingsha";
        applyDynamicBuffs(a.slotIndex, [
          {
            id: `lc_beyond_mtn_${a.slotIndex}`,
            label: `守護(与ダメ+${baseDmg + (hasSummon ? summonBonus : 0)}%)`,
            target: "self",
            durationTurns: 3,
            mods: { dmgBonus: baseDmg + (hasSummon ? summonBonus : 0) },
          },
        ]);
      }
    }
    if (actor.char.id === "danheng_terravox") {
      if (spec.category === "skill") applyDhtBond();
      if (spec.category === "ultimate") {
        dhtDragonEnhanced += actor.slot.eidolon >= 2 ? 4 : 2;
        if (actor.slot.eidolon >= 1) {
          sp = Math.min(maxSp, sp + 1);
          spGenerated += 1;
          actor.spGenCount += 1;
          if (dhtBondActor) {
            applyDynamicBuffs(dhtBondActor.slotIndex, [
              { id: "dht_e1_respen", label: "E1同袍(全耐性貫通+18%)", target: "self", durationTurns: 3, mods: { resPen: 18 } },
            ]);
          }
        }
        if (actor.slot.eidolon >= 2) {
          dhtDragonAv = currentAv; // E2: 龍霊行動順100%前進
        }
        if (actor.slot.eidolon >= 6 && dhtBondActor) {
          const e6Res = calcSkillDamage({
            actor: dhtBondActor,
            spec: { label: "E6同袍付加(330%)", category: "additional", scaleStat: "atk", multiplier: 3.3, aoe: true, toughness: 0, epGain: 0, spDelta: 0 },
            settings,
            enemyBroken,
            activeBuffs,
          });
          addDamage(dhtBondActor, "additional", e6Res.mainDmg, "E6同袍付加(330%)", true, e6Res.buffCount);
        }
      }
    }
    if (dhtActor && dhtBondActor && actor.slotIndex === dhtBondActor.slotIndex && spec.multiplier > 0) {
      // A4「百花」：同袍攻撃時に丹恒EP+6＆龍霊行動順15%前進
      gainEp(dhtActor, 6, false);
      dhtDragonAv = Math.max(currentAv, dhtDragonAv - (10000 / 165) * 0.15);
    }

    // === 長夜月 ＆ 長き夜に輝く星へ ===
    if (actor.char.id === "evernight") {
      if (spec.category === "skill") {
        if (!evernightActive) {
          evernightActive = true;
          evernightMemoAv = currentAv;
        }
        // HP減少(10%+A2 5%)により天賦CD+60%(2T)&憶質+2 + A2 CD+15%(2T) + スキル憶質+2(至暗の謎中+12)
        applyDynamicBuffs(actor.slotIndex, [
          { id: "en_hp_loss_cd", label: "今夜、アタシと共に(CD+60%)", target: "self", durationTurns: 2, mods: { cd: 60 } },
          { id: "en_a2_cd", label: "暗い夜の孤独な月(CD+15%)", target: "self", durationTurns: 2, mods: { cd: 15 } },
        ]);
        // 天賦CD+60%＆A2 CD+15%を反映した実効CDで味方記憶精霊全員へCD共有バフを付与
        applyEvernightSkillCdBuff();
        const cyreneEnExtra = cyreneActor && cyreneGiftedSlots.has(actor.slotIndex) ? 1 : 0;
        // Asagi実測: スキル+2 / スキルHP消費+2 / A2 HP5%消費+2 / A4召喚連動+1 / キュレネ詩+1 / 至暗の謎+12 (計+20)
        addEvernightMemoria(2 + 2 + 2 + 1 + cyreneEnExtra + (evernightDarkCharges > 0 ? 12 : 0));
        if (castoriceActor) {
          applyCastoriceHpLossReaction(getEffectiveModsAndStats(actor, activeBuffs).hp * 0.15);
        }
        if (hyacineActor && hyacineIcaSummoned) {
          addHyacineHeal((getHyacineEffHp() * 0.02 + 20) * (hyacineAfterRainTurns > 0 ? 2 : 1));
        }
        syncEvernightBuffs();
      }
      // 長夜月必殺の「至暗の謎」召喚・チャージ加算は castReadyUlts() の executeSkill 前に適用済み
    }
    if (evernightActor && spec.category === "memo" && actor.slotIndex !== evernightActor.slotIndex) {
      // A4：味方の記憶精霊がスキル発動時、長夜月EP+5＆憶質+1
      gainEp(evernightActor, 5, false);
      addEvernightMemoria(1);
    }

    // === ケリュドラ ＆ 黄金の血で刻む時代 ===
    if (actor.char.id === "cerydra") {
      if (spec.category === "skill") castCerydraSkillEffect(false);
      if (spec.category === "ultimate") {
        cerydraCharge = Math.min(8, cerydraCharge + 2);
        cerydraAddDmgLeft = 20;
        syncCerydraBuffs();
      }
    }
    if (cerydraActor && cerydraTarget && actor.slotIndex === cerydraTarget.slotIndex) {
      if (spec.category === "ultimate" && !cerydraA4UltChargeUsed && cerydraCharge < 8) {
        cerydraA4UltChargeUsed = true;
        cerydraCharge = Math.min(8, cerydraCharge + 1);
        syncCerydraBuffs();
      }
      if (!inCerydraAmbush && (spec.category === "basic" || spec.category === "enhancedBasic" || spec.category === "skill" || spec.category === "enhancedSkill")) {
        cerydraCharge = Math.min(8, cerydraCharge + 1);
        gainEp(cerydraActor, 5, false); // A6 EP+5
        syncCerydraBuffs();
      }
      // 天賦：軍功対象攻撃後にATK60%(E6:360%)風付加ダメ（最大20回）
      if (spec.multiplier > 0 && cerydraAddDmgLeft > 0) {
        cerydraAddDmgLeft -= 1;
        const cAddMult = cerydraActor.slot.eidolon >= 6 ? 3.6 : 0.6;
        const cAdd = calcSkillDamage({
          actor: cerydraActor,
          spec: { label: "栄光をカイザーに(付加)", category: "additional", scaleStat: "atk", multiplier: cAddMult, aoe: false, toughness: 0, epGain: 0, spDelta: 0 },
          settings,
          enemyBroken,
          activeBuffs,
        });
        addDamage(cerydraActor, "additional", cAdd.mainDmg, "栄光をカイザーに(付加)", false, cAdd.buffCount);
      }
      // 爵位(チャージ>=6)中に戦闘スキル発動→奇襲（スキルをもう1回コピー発動！）＆チャージ6消費
      if (!inCerydraAmbush && cerydraCharge >= 6 && (spec.category === "skill" || spec.category === "enhancedSkill")) {
        inCerydraAmbush = true;
        executeSkill(cerydraTarget, { ...spec, label: `${spec.label}(奇襲コピー)`, spDelta: 0 }, true);
        inCerydraAmbush = false;
        cerydraCharge = Math.max(0, cerydraCharge - 6);
        // キュレネ「法に捧ぐ詩」：奇襲終了後にケリュドラチャージ+1
        if (cyreneActor && cyreneGiftedSlots.has(cerydraActor.slotIndex)) {
          cerydraCharge = Math.min(8, cerydraCharge + 1);
        }
        syncCerydraBuffs();
      }
    }

    // === セイレンス ＆ 海の歌は何がため ===
    if (actor.char.id === "hysilens" && spec.category === "ultimate") {
      applyHysilensZone();
    }
    if (hysilensActor && spec.multiplier > 0) {
      // 天賦：味方攻撃時に持続デバフ付与 → 海の歌は何がため「魂迷」累積
      if (hysilensActor.lc.id === "why_does_the_ocean_sing") {
        applyOceanSongLc(hysilensActor, hysilensActor.slot.eidolon >= 1 ? 2 : 1);
        // 魂迷状態の敵を攻撃した味方の速度+10%(S5:20%) 3T
        const s = Math.max(1, Math.min(5, hysilensActor.slot.superimpose));
        const spdVal = 10 + ((20 - 10) * (s - 1)) / 4;
        applyDynamicBuffs(actor.slotIndex, [
          { id: `lc_ocean_spd_${actor.slotIndex}`, label: `魂迷(速度+${spdVal}%)`, target: "self", durationTurns: 3, mods: { spdPct: spdVal } },
        ]);
      }
    }
    // ダリア：スキル3T結界更新、必殺で弱点付与＆彼女の炎SP回数リセット、相方攻撃後1T1回5hit(E4:10hit)追撃(超撃破200%)、耐久行動でA2 BE3T更新
    if (actor.lc.id === "never_forget_her_flame" && spec.category === "ultimate") {
      flameLcSpReady[actor.slotIndex] = true;
    }
    if (actor.char.id === "dahlia" && spec.category === "skill") {
      applyDahliaZone();
    }
    if (actor.char.id === "dahlia" && spec.category === "ultimate") {
      triggerDahliaWeaknessImplant(actor);
    }
    // ホタル秘技・強化スキル・ブートヒル必殺・アナイクス等の弱点付与でダリアA6発動
    if (
      dahliaActor &&
      ((actor.char.id === "firefly" && (spec.category === "enhancedSkill" || spec.category === "technique")) ||
        (actor.char.id === "boothill" && spec.category === "ultimate") ||
        (actor.char.id === "anaxa" && spec.category === "ultimate") ||
        (actor.char.id === "silverwolf" && spec.category === "skill"))
    ) {
      triggerDahliaWeaknessImplant(actor);
    }
    // 耐久キャラの治癒／バリア行動でダリアA2 BEバフ(3T)を更新
    if (
      dahliaActor &&
      actor.slotIndex !== dahliaActor.slotIndex &&
      (actor.char.path === "abundance" || actor.char.path === "preservation" || actor.char.id === "hyacine" || actor.char.id === "pearl")
    ) {
      applyDahliaA2BeBuff(3);
    }
    // ダリア天賦：共に舞う者（相方）の攻撃後に1T1回、5hit(E4:10hit)×ATK30%追撃＆超撃破200%
    if (
      dahliaActor &&
      dahliaPartner &&
      actor.slotIndex === dahliaPartner.slotIndex &&
      spec.multiplier > 0 &&
      !dahliaFuaUsedThisTurn
    ) {
      dahliaFuaUsedThisTurn = true;
      dahliaFuaTotalCount += 1;
      // E1：敵最大靭性25%追加削靭（最小10/最大300、1回）
      if (dahliaActor.slot.eidolon >= 1 && !dahliaE1Used) {
        dahliaE1Used = true;
        const extraTough = Math.max(10, Math.min(300, settings.enemyToughness * 0.25));
        applyToughness(dahliaPartner, extraTough);
      }
      if (dahliaActor.slot.eidolon >= 4) {
        applyDynamicBuffs(dahliaActor.slotIndex, [
          {
            id: "dahlia_e4_vuln",
            label: "E4追撃(敵被ダメ+12%)",
            target: "enemy",
            durationTurns: 2,
            mods: { vuln: 12 },
          },
        ]);
      }
      // A4「故人に哀悼を」：天賦追撃2回毎に味方SP+1
      if (dahliaFuaTotalCount % 2 === 0) {
        sp = Math.min(maxSp, sp + 1);
        spGenerated += 1;
        dahliaActor.spGenCount += 1;
      }
      const hits = dahliaActor.slot.eidolon >= 4 ? 10 : 5;
      executeSkill(
        dahliaActor,
        {
          label: `コンスタンス追撃(${hits}hit)`,
          category: "fua",
          scaleStat: "atk",
          multiplier: 0.3 * hits,
          toughness: 3 * hits,
          epGain: 2 * hits,
          spDelta: 0,
          superBreakBonus: 140, // 基礎60% + 140% = 200%超撃破転換
        },
        true,
      );
      // E6：天賦追撃時、共に舞う者全員の行動順20%前進
      if (dahliaActor.slot.eidolon >= 6) {
        for (const d of [dahliaActor, dahliaPartner]) {
          const bAv = 10000 / d.stats.spd;
          d.nextAv = Math.max(currentAv, d.nextAv - bAv * 0.2);
        }
      }
    }
    // 火花：強化通常＆必殺の天賦炎愉悦追撃＋必殺A4/E4ネタ＆衝撃ネタ加算
    if (actor.char.id === "hibana" && spec.category === "enhancedBasic") {
      const hReward = laughRewards[actor.slotIndex] ?? 0;
      if (hReward > 0) {
        const hDefIg =
          getHibanaElationDefIgnore(actor) + (yaoguangActor && yaoguangActor.slot.eidolon >= 1 ? 20 : 0);
        // 拡散(メイン40%/隣接20%)
        const hBlast = calcSkillDamage({
          actor,
          spec: {
            label: "百花繚乱(愉悦拡散)",
            category: "elation",
            scaleStat: "elation",
            multiplier: 0.4,
            blastRatio: 0.5,
            toughness: 0,
            epGain: 0,
            spDelta: 0,
          },
          settings,
          enemyBroken,
          activeBuffs,
          laughCount: hReward,
          elationDefIgnoreBonus: hDefIg,
        });
        addDamage(actor, "elation", hBlast.mainDmg, "百花繚乱(愉悦拡散)", false, hBlast.buffCount);
        // トラップ回数×ランダム単体20%
        if (hibanaTrapCount > 0) {
          const hTrap = calcSkillDamage({
            actor,
            spec: {
              label: `トラップ愉悦(${hibanaTrapCount}hit)`,
              category: "elation",
              scaleStat: "elation",
              multiplier: 0.2 * hibanaTrapCount,
              aoe: false,
              toughness: 0,
              epGain: 0,
              spDelta: 0,
            },
            settings,
            enemyBroken,
            activeBuffs,
            laughCount: hReward,
            elationDefIgnoreBonus: hDefIg,
          });
          addDamage(actor, "elation", hTrap.mainDmg, `トラップ愉悦(${hibanaTrapCount}hit)`, false, hTrap.buffCount);
        }
      }
    }
    if (actor.char.id === "hibana" && spec.category === "ultimate") {
      const a4Laugh = elationAllyCount >= 3 ? 8 : elationAllyCount === 2 ? 4 : 2;
      const a4Shock = elationAllyCount >= 3 ? 4 : 1;
      addLaughPool(2 + a4Laugh + (actor.slot.eidolon >= 4 ? 5 : 0));
      hibanaShockLaugh += a4Shock;
      if (actor.slot.eidolon >= 4) {
        applyDynamicBuffs(actor.slotIndex, [
          {
            id: "hibana_e4_elation",
            label: "E4表情管理(愉悦度+36%)",
            target: "self",
            durationTurns: 3,
            mods: { elationPower: 36 },
          },
        ]);
      }
      const hReward = laughRewards[actor.slotIndex] ?? 0;
      if (hReward > 0) {
        const hDefIg =
          getHibanaElationDefIgnore(actor) + (yaoguangActor && yaoguangActor.slot.eidolon >= 1 ? 20 : 0);
        const hUltElat = calcSkillDamage({
          actor,
          spec: {
            label: "カメラは止めないで(愉悦)",
            category: "elation",
            scaleStat: "elation",
            multiplier: 0.48,
            aoe: true,
            toughness: 0,
            epGain: 0,
            spDelta: 0,
          },
          settings,
          enemyBroken,
          activeBuffs,
          laughCount: hReward,
          elationDefIgnoreBonus: hDefIg,
        });
        addDamage(actor, "elation", hUltElat.mainDmg, "カメラは止めないで(愉悦)", false, hUltElat.buffCount);
      }
    }
    // 彼女が視ると決めた時（爻光餅）：味方対象必殺（非攻撃必殺）発動時に3T「超大吉」付与
    if (actor.lc.id === "when_she_decides_to_see" && spec.category === "ultimate" && spec.multiplier === 0) {
      applySheDecidesGreatLuck(actor);
    }
    // 爻光：スキル3T結界展開、通常/スキルで結界中ネタ+3、必殺でネタ+5＆3T耐性貫通+20%＆万象EP+12/ネタ+10＆ネタ非消費アッハ追加ターン即発動
    if (actor.char.id === "yaoguang") {
      if (spec.category === "skill") {
        applyYaoguangZone();
      }
      if ((spec.category === "basic" || spec.category === "skill") && yaoguangZoneTurns > 0) {
        addLaughPool(3);
      }
      if (spec.category === "ultimate") {
        addLaughPool(5);
        applyDynamicBuffs(actor.slotIndex, [
          {
            id: "yaoguang_ult_respen",
            label: "六爻はすべて吉(味方耐性貫通+20%)",
            target: "team",
            durationTurns: 3,
            mods: { resPen: 20 },
          },
        ]);
        if (aeonAhaActor) {
          gainEp(actor, 12, true);
          addLaughPool(10);
        }
        if (hasElationParty) {
          triggerAhaTime({
            fixedLaugh: actor.slot.eidolon >= 1 ? 40 : 20,
            consumeLaugh: false,
            dmgBoost: actor.slot.eidolon >= 4 ? 1.5 : 1.0,
          });
        }
      }
    }
    // 爻光 天賦「大吉大利」：爻光が褒美所持時、味方攻撃後にランダム単体へ20%(万象24%)対応属性愉悦ダメ（SP消費攻撃なら2回、攻撃者愉悦<爻光なら爻光愉悦参照）
    if (
      yaoguangActor &&
      spec.multiplier > 0 &&
      (laughRewards[yaoguangActor.slotIndex] ?? 0) > 0 &&
      spec.label !== "大吉大利(愉悦)"
    ) {
      const ygReward = laughRewards[yaoguangActor.slotIndex] ?? 0;
      const ygElation = getYaoguangElationPower();
      const hits = spec.spDelta < 0 ? 2 : 1;
      const multPerHit = 0.2 * (aeonAhaActor ? 1.2 : 1.0);
      const dkjSpec: CharacterSkillSpec = {
        label: "大吉大利(愉悦)",
        category: "elation",
        scaleStat: "elation",
        multiplier: multPerHit * hits,
        aoe: false,
        toughness: 0,
        epGain: 0,
        spDelta: 0,
      };
      const dRes = calcSkillDamage({
        actor,
        spec: dkjSpec,
        settings,
        enemyBroken,
        activeBuffs,
        laughCount: ygReward,
        elationPowerOverride: ygElation,
        elationDefIgnoreBonus: yaoguangActor.slot.eidolon >= 1 ? 20 : 0,
      });
      addDamage(yaoguangActor, "elation", dRes.mainDmg, dkjSpec.label, false, dRes.buffCount);
    }
    // 星神★アッハ：通常・スキルで願力+1（上限10）、戦闘スキルで爆笑ネタ+10
    if (actor.char.id === "aeon_aha") {
      if (spec.category === "basic" || spec.label === actor.char.skill.label) {
        actor.specialStacks = Math.min(10, actor.specialStacks + 1);
      }
      if (spec.label === actor.char.skill.label) {
        addLaughPool(10);
      }
    }
    // パール：愉悦スキル「理性の描画、愉悦の脱構築」で付与された味方次回攻撃への追加愉悦ダメージ
    if (pearlActor && spec.multiplier > 0 && pearlElationFollowReady[actor.slotIndex] && pearlElationFollowMult > 0) {
      pearlElationFollowReady[actor.slotIndex] = false;
      const pFollowSpec: CharacterSkillSpec = {
        label: "理性の描画(追撃愉悦)",
        category: "elation",
        scaleStat: "elation",
        multiplier: pearlElationFollowMult,
        aoe: false,
        toughness: 0,
        epGain: 0,
        spDelta: 0,
      };
      const pfRes = calcSkillDamage({
        actor,
        spec: pFollowSpec,
        settings,
        enemyBroken,
        activeBuffs,
        laughCount: Math.max(1, laughRewards[actor.slotIndex] ?? laughRewards[pearlActor.slotIndex] ?? 0),
      });
      addDamage(actor, "elation", pfRes.mainDmg, pFollowSpec.label, false, pfRes.buffCount);
    }
    // パール：スキル褒美+15、強化通常(星月の幻造)でパール15%＋美学の底本ステータス参照60%(E6:+240%)氷愉悦、必殺で深層学習チャージ3＆行動順短縮/愉悦4名追加ターン
    if (actor.char.id === "pearl" && spec.category === "skill") {
      addPearlReward(15);
    }
    if (actor.char.id === "pearl" && spec.category === "enhancedBasic") {
      const pReward = laughRewards[actor.slotIndex] ?? 0;
      if (pReward > 0) {
        const pSelfElat = calcSkillDamage({
          actor,
          spec: {
            label: "星月の幻造(パール愉悦15%)",
            category: "elation",
            scaleStat: "elation",
            multiplier: 0.15,
            aoe: true,
            toughness: 0,
            epGain: 0,
            spDelta: 0,
          },
          settings,
          enemyBroken,
          activeBuffs,
          laughCount: pReward,
        });
        addDamage(actor, "elation", pSelfElat.mainDmg, "星月の幻造(パール愉悦15%)", false, pSelfElat.buffCount);
      }
      if (pearlModelActor && pearlModelActor.char.path === "elation") {
        const modelMult = 0.6 + (actor.slot.eidolon >= 6 ? 2.4 : 0);
        const pModelElat = calcSkillDamage({
          actor: pearlModelActor,
          spec: {
            label: "星月の幻造(底本参照愉悦)",
            category: "elation",
            scaleStat: "elation",
            multiplier: modelMult,
            aoe: true,
            toughness: 0,
            epGain: 0,
            spDelta: 0,
          },
          settings,
          enemyBroken,
          activeBuffs,
          laughCount: Math.max(1, laughRewards[pearlModelActor.slotIndex] ?? pReward),
        });
        addDamage(actor, "elation", pModelElat.mainDmg, "星月の幻造(底本参照愉悦)", false, pModelElat.buffCount);
      }
    }
    if (actor.char.id === "pearl" && spec.category === "ultimate") {
      addPearlReward(20);
      actor.enhancedCharges = 3;
      syncPearlDeepLearningBuff();
      if (pearlModelActor) {
        if (pearlModelActor.char.path === "elation") {
          pearlA6Ready = true;
        }
        if (elationAllyCount >= 4) {
          // 愉悦4名以上：美学の底本に追加ターン+1（褒美+30＆ネタ+60、E2は2倍）
          const savedNextAv = pearlModelActor.nextAv;
          pearlModelActor.nextAv = currentAv;
          const mult2 = actor.slot.eidolon >= 2 ? 2 : 1;
          const rAdd = 30 * mult2;
          const lAdd = 60 * mult2;
          if (pearlModelActor.char.id === "feiyin") {
            addFeiyinReward(rAdd, true);
          } else {
            laughRewards[pearlModelActor.slotIndex] = (laughRewards[pearlModelActor.slotIndex] ?? 0) + rAdd;
            if (pearlModelActor.char.id === "silverwolf_999" && aeonAhaActor) {
              const cap = aeonAhaActor.slot.eidolon >= 2 ? 999 : 360;
              const rate = aeonAhaActor.slot.eidolon >= 2 ? 0.4 : 0.2;
              sw999SecretScore = Math.min(cap, sw999SecretScore + Math.floor(rAdd * rate));
              pearlModelActor.specialStacks = sw999SecretScore;
              syncSw999ScoreBuff();
            }
          }
          addLaughPool(lAdd);
          pearlExtraTurnState = {
            slotIndex: pearlModelActor.slotIndex,
            rewardBonus: rAdd,
            laughBonus: lAdd,
            savedNextAv,
          };
        } else {
          const adv = elationAllyCount === 3 ? 0.3 : elationAllyCount === 2 ? 0.15 : 0.1;
          const baseAv = 10000 / pearlModelActor.stats.spd;
          pearlModelActor.nextAv = Math.max(currentAv, pearlModelActor.nextAv - baseAv * adv);
          if (actor.slot.eidolon >= 2) {
            for (const other of actors) {
              if (
                other.slotIndex !== actor.slotIndex &&
                other.slotIndex !== pearlModelActor.slotIndex &&
                other.char.path === "elation"
              ) {
                const oBase = 10000 / other.stats.spd;
                other.nextAv = Math.max(currentAv, other.nextAv - oBase * adv);
              }
            }
          }
        }
      }
    }
    // パール A6「芸術という壁」：愉悦の美学の底本が必殺発動時、パールのEP固定+90回復
    if (
      pearlActor &&
      pearlModelActor &&
      pearlA6Ready &&
      actor.slotIndex === pearlModelActor.slotIndex &&
      spec.category === "ultimate"
    ) {
      pearlA6Ready = false;
      gainEp(pearlActor, 90, true);
    }
    // 或る嘘の終幕（不死途餅）：追加攻撃を累計4回発動するたびに3T「影喰い」付与
    if (actor.lc.id === "end_of_a_certain_lie" && spec.category === "fua") {
      lieLcFuaCounts[actor.slotIndex] += 1;
      if (lieLcFuaCounts[actor.slotIndex] >= 4) {
        lieLcFuaCounts[actor.slotIndex] = 0;
        applyEndOfLieShadow(actor);
      }
    }
    // 不死途：スキルA2暴食+1、必殺A2暴食+2＆E4ATK+40%(3T)＆チャージ+3＆暴食4層毎の強化追撃連打
    if (actor.char.id === "fushito" && spec.category === "skill") {
      addFushitoGluttony(1);
    }
    if (actor.char.id === "fushito" && spec.category === "ultimate") {
      addFushitoGluttony(2);
      if (actor.slot.eidolon >= 4) {
        applyDynamicBuffs(actor.slotIndex, [
          {
            id: "fushito_e4_atk",
            label: "E4真実(ATK+40%)",
            target: "self",
            durationTurns: 3,
            mods: { atkPct: 40 },
          },
        ]);
      }
      fushitoCharge = Math.min(3, fushitoCharge + 3);
      let consumedTotal = 0;
      inFushitoFua = true;
      while (fushitoGluttony >= 4) {
        // 暴食4層消費ごとに強化追撃（Asagi Sim準拠：200%×2連撃＝400%）
        for (let hit = 0; hit < 2; hit++) {
          executeSkill(
            actor,
            {
              label: "饗宴・強化追撃(暴食-4)",
              category: "fua",
              scaleStat: "atk",
              multiplier: 2.0,
              toughness: 5,
              epGain: 0,
              spDelta: 0,
            },
            true,
          );
        }
        fushitoGluttony -= 4;
        consumedTotal += 4;
        syncFushitoDynamicBuffs();
      }
      inFushitoFua = false;
      if (actor.slot.eidolon >= 2 && consumedTotal > 0) {
        addFushitoGluttony(Math.floor(consumedTotal * 0.35));
      }
    }
    // 不死途 天賦「深き怨み、牙で晴らそう」：他味方が攻撃後EP+8、チャージ1消費してATK200%追撃＆暴食+2
    if (
      fushitoActor &&
      actor.slotIndex !== fushitoActor.slotIndex &&
      spec.multiplier > 0 &&
      !inFushitoFua
    ) {
      gainEp(fushitoActor, 8, false);
      if (fushitoCharge >= 1) {
        fushitoCharge -= 1;
        inFushitoFua = true;
        executeSkill(
          fushitoActor,
          {
            label: "深き怨み、牙で晴らそう",
            category: "fua",
            scaleStat: "atk",
            multiplier: 2.0,
            toughness: 10,
            epGain: 5,
            spDelta: 0,
          },
          true,
        );
        inFushitoFua = false;
        addFushitoGluttony(2);
      }
    }
    // 銀狼LV.999：戦闘スキルで爆笑ネタ+5、強化通常でSSSサプライボックス(爆笑ネタ+9)＆3回終了後に無敵プレイヤー解除・スコアクリア
    if (actor.char.id === "silverwolf_999" && spec.category === "skill") {
      addLaughPool(5);
    }
    // アベンチュリン・夏：熱気(上限30)蓄積→熱気10到達で「灼熱の夏に乾杯！」即時発動＆次アッハタイムを強化愉悦スキル(オールイン5.0倍)化
    const addAveSummerHeat = (n: number) => {
      if (!aveSummerActor || n <= 0) return;
      const maxHeat = aveSummerActor.slot.eidolon >= 2 ? 50 : 30;
      aveSummerHeat = Math.min(maxHeat, aveSummerHeat + n);
      if (!aveSummerAllInReady && aveSummerHeat >= 10 && !inAveSummerCheer) {
        aveSummerAllInReady = true;
        inAveSummerCheer = true;
        executeSkill(
          aveSummerActor,
          {
            label: "灼熱の夏に乾杯！(熱気10)",
            category: "elation",
            scaleStat: "elation",
            multiplier: 1.6,
            aoe: true,
            toughness: 10,
            epGain: 0,
            spDelta: 0,
          },
          true,
        );
        inAveSummerCheer = false;
      }
    };
    if (aveSummerActor && actor.slotIndex !== aveSummerActor.slotIndex && spec.multiplier > 0) {
      addAveSummerHeat(1);
    }
    // アベンチュリン・夏：スキル後に天賦追撃愉悦＋熱気蓄積、必殺後に天賦追撃愉悦＋熱気蓄積＆アッハタイム行動順前進
    // executeSkill経由で発動することで、不死途(EP+8＆追撃)・千冶刃(チャージ+1)・水着ロビン(ムード＆EP+3)へ正しく連携
    if (actor.char.id === "aventurine_summer" && spec.category === "skill") {
      addLaughPool(5);
      executeSkill(
        actor,
        {
          label: "灼熱の夏に乾杯！(天賦追撃)",
          category: "fua",
          scaleStat: "elation",
          multiplier: 1.0,
          aoe: true,
          toughness: 10,
          epGain: 0,
          spDelta: 0,
        },
        true,
      );
      addAveSummerHeat(7);
      if (hasElationParty && !aeonAhaActor) {
        // 単独愉悦時のアッハタイム回転（Asagi Sim準拠：250AVで4回発動）
        ahaTimeNextAv = Math.max(currentAv, ahaTimeNextAv - ahaBaseAv * 0.14);
      }
    }
    if (actor.char.id === "aventurine_summer" && spec.category === "ultimate") {
      addLaughPool(8);
      applyDynamicBuffs(actor.slotIndex, [
        { id: "ave_summer_ult_spd", label: "波乗り(速度+30%)", target: "self", durationTurns: 4, mods: { spdPct: 30 } },
      ]);
      executeSkill(
        actor,
        {
          label: "灼熱の夏に乾杯！(必殺天賦追撃)",
          category: "fua",
          scaleStat: "elation",
          multiplier: 1.2,
          aoe: true,
          toughness: 10,
          epGain: 0,
          spDelta: 0,
        },
        true,
      );
      addAveSummerHeat(7);
      if (hasElationParty && !aeonAhaActor) {
        // 単独愉悦時のアッハタイム回転（Asagi Sim準拠：250AVで4回発動）
        ahaTimeNextAv = Math.max(currentAv, ahaTimeNextAv - ahaBaseAv * 0.14);
      }
      if (hasElationParty) {
        ahaTimeNextAv = Math.max(currentAv, ahaTimeNextAv - ahaBaseAv * 0.45);
      }
    }
    if (actor.char.id === "silverwolf_999" && spec.category === "enhancedBasic") {
      addLaughPool(9);
      if (actor.enhancedCharges <= 0 && sw999Invincible) {
        sw999Invincible = false;
        sw999SecretScore = actor.slot.eidolon >= 1 ? Math.floor(sw999SecretScore * 0.2) : 0;
        actor.specialStacks = sw999SecretScore;
        syncSw999ScoreBuff();
      }
    }
    // 開拓者・愉悦：攻撃後EP+10＆ネタ+3、スキルで褒美+20(A6:+2)＆味方最大褒美参照の全体30%雷愉悦ダメ
    if (actor.char.id === "trailblazer_elation" && (spec.category === "basic" || spec.category === "skill")) {
      gainEp(actor, 10, true);
      addLaughPool(3);
      if (spec.category === "skill") {
        const gainR = 20 + (tbElationA6Ready ? 2 : 0);
        tbElationA6Ready = false;
        laughRewards[actor.slotIndex] = (laughRewards[actor.slotIndex] ?? 0) + gainR;
        if (actor.slot.eidolon >= 1) {
          tbElationE1Stacks = Math.min(3, tbElationE1Stacks + 1);
        }
        const maxReward = Math.max(0, ...laughRewards);
        if (maxReward > 0) {
          const tbSkillElatSpec: CharacterSkillSpec = {
            label: "風が騒がしい(愉悦)",
            category: "elation",
            scaleStat: "elation",
            multiplier: 0.3,
            aoe: true,
            toughness: 0,
            epGain: 0,
            spDelta: 0,
          };
          const tRes = calcSkillDamage({
            actor,
            spec: tbSkillElatSpec,
            settings,
            enemyBroken,
            activeBuffs,
            laughCount: maxReward,
          });
          addDamage(actor, "elation", tRes.mainDmg, tbSkillElatSpec.label, false, tRes.buffCount);
        }
      }
    }
    // 開拓者・愉悦：必殺技「飛べ、開拓と共に！」
    if (actor.char.id === "trailblazer_elation" && spec.category === "ultimate") {
      addLaughPool(5);
      // A4「はじけよう！」：必殺後に味方SP+1
      sp = Math.min(maxSp, sp + 1);
      actor.spGenCount += 1;
      const targetActor =
        actors.find((a) => a.slotIndex !== actor.slotIndex && a.slotIndex === 0) ??
        actors.find((a) => a.slotIndex !== actor.slotIndex && a.char.elationSpec) ??
        actors.find((a) => a.slotIndex !== actor.slotIndex) ??
        actor;
      // 愉悦溢れる祝福(lc_24006)：味方単体必殺で対象愉悦度+12%(S5:24%) 2T
      applyElationBlessingLc(actor, targetActor.slotIndex);
      // 会心ダメバフ3T（星神アッハ/万象昇格時：+70%味方全体化、通常時：対象単体+50%）
      if (aeonAhaActor) {
        applyDynamicBuffs(actor.slotIndex, [
          {
            id: "tb_elation_ult_cd_team",
            label: "主人公補正(味方CD+70%)",
            target: "team",
            durationTurns: 3,
            mods: { cd: 70 },
          },
        ]);
      } else {
        applyDynamicBuffs(targetActor.slotIndex, [
          {
            id: `tb_elation_ult_cd_${targetActor.slotIndex}`,
            label: "飛べ、開拓と共に(CD+50%)",
            target: "self",
            durationTurns: 3,
            mods: { cd: 50 },
          },
        ]);
      }
      // E2：対象単体の愉悦度+12% 2T
      if (actor.slot.eidolon >= 2) {
        applyDynamicBuffs(targetActor.slotIndex, [
          {
            id: `tb_elation_e2_${targetActor.slotIndex}`,
            label: "E2名シーン準備中(愉悦度+12%)",
            target: "self",
            durationTurns: 2,
            mods: { elationPower: 12 },
          },
        ]);
      }
      if (targetActor.char.elationSpec) {
        const rewardAdd = 10 + tbElationE1Stacks * 2;
        tbElationE1Stacks = 0;
        if (targetActor.char.id === "feiyin") {
          addFeiyinReward(rewardAdd, true);
        } else {
          laughRewards[targetActor.slotIndex] = (laughRewards[targetActor.slotIndex] ?? 0) + rewardAdd;
        }
        // 万象★主人公補正：対象が星神★アッハの場合、直前に開拓者の愉悦スキルを3倍＆味方最大褒美で発動し、その20%をアッハ確定ダメへ加算
        let protagonistExtraTrue = 0;
        if (targetActor.char.id === "aeon_aha") {
          if (actor.slot.eidolon >= 4) {
            applyDynamicBuffs(actor.slotIndex, [
              { id: "tb_elation_e4_vuln", label: "E4(敵被ダメ+10%)", target: "enemy", durationTurns: 2, mods: { vuln: 10 } },
            ]);
          }
          if (actor.slot.eidolon >= 6) {
            applyDynamicBuffs(actor.slotIndex, [
              { id: "tb_elation_e6_cd", label: "E6(自身CD+100%)", target: "self", durationTurns: 3, mods: { cd: 100 } },
            ]);
          }
          const maxR = Math.max(20, ...laughRewards);
          const tbProtagSpec: CharacterSkillSpec = {
            label: "愉悦って言ったの聞こえなかった？(主人公補正3倍)",
            category: "elation",
            scaleStat: "elation",
            multiplier: (2.2 * 3) / Math.max(1, settings.enemyCount),
            aoe: true,
            toughness: 10,
            epGain: 5,
            spDelta: 0,
          };
          const pRes = calcSkillDamage({
            actor,
            spec: tbProtagSpec,
            settings,
            enemyBroken,
            activeBuffs,
            laughCount: maxR,
          });
          addDamage(actor, "elation", pRes.mainDmg, tbProtagSpec.label, true, pRes.buffCount);
          protagonistExtraTrue = pRes.mainDmg * 0.2;
        }
        // 対象の愉悦スキルを爆笑ネタ固定20で即座に1回発動
        applyBloomingSeasonVuln(targetActor);
        tbElationA6Ready = true;
        if (targetActor.char.id === "pearl") {
          triggerPearlElationSkill(targetActor);
        } else {
          const instantMult =
            targetActor.char.id === "trailblazer_elation"
              ? 2.2 / Math.max(1, settings.enemyCount)
              : targetActor.char.elationSpec.ahaTimeMultiplier;
          const instSpec: CharacterSkillSpec = {
            label: `${targetActor.char.name}・即愉悦スキル(ネタ20)`,
            category: "elation",
            scaleStat: "elation",
            multiplier: instantMult,
            aoe: true,
            toughness: 10,
            epGain: 0,
            spDelta: 0,
          };
          const instRes = calcSkillDamage({
            actor: targetActor,
            spec: instSpec,
            settings,
            enemyBroken,
            activeBuffs,
            isAhaTime: true,
            laughCount: 20,
          });
          addDamage(targetActor, "elation", instRes.mainDmg, instSpec.label, true, instRes.buffCount);
          if (protagonistExtraTrue > 0) {
            addDamage(targetActor, "trueDmg", protagonistExtraTrue, "主人公補正(アッハ確定)", false, instRes.buffCount);
          }
          if (targetActor.char.id === "feiyin") {
            addFeiyinReward(5 + (targetActor.slot.eidolon >= 1 ? 10 : 0), true);
          }
        }
      } else {
        // 愉悦スキルを持たない味方：行動順50%前進
        const baseAv = 10000 / targetActor.stats.spd;
        targetActor.nextAv = Math.max(currentAv, targetActor.nextAv - baseAv * 0.5);
      }
    }
    // 緋英：戦闘スキルで爆笑ネタ+10＆褒美所持時に攻撃対象へ16%物理愉悦ダメージ
    if (actor.char.id === "feiyin" && spec.category === "skill") {
      addLaughPool(10);
      const curReward = laughRewards[actor.slotIndex] ?? 0;
      if (curReward > 0) {
        const blastTargets = Math.min(3, settings.enemyCount);
        const fSkillElatSpec: CharacterSkillSpec = {
          label: "風紀・量刀にて裁かん(愉悦)",
          category: "elation",
          scaleStat: "elation",
          multiplier: 0.16 * (blastTargets / Math.max(1, settings.enemyCount)),
          aoe: true,
          toughness: 0,
          epGain: 0,
          spDelta: 0,
        };
        const fRes = calcSkillDamage({
          actor,
          spec: fSkillElatSpec,
          settings,
          enemyBroken,
          activeBuffs,
          laughCount: curReward,
        });
        addDamage(actor, "elation", fRes.mainDmg, fSkillElatSpec.label, false, fRes.buffCount);
      }
    }
    // 緋英：必殺技「剣歌・神鬼無赦」の動的バウンド(A2)・累計480の1.75倍・最低480褒美参照の愉悦ダメージ
    if (actor.char.id === "feiyin" && spec.category === "ultimate") {
      const a2ExtraBounces = settings.enemyCount >= 3 ? 1 : settings.enemyCount === 2 ? 2 : 4;
      const bounceHits = 5 + a2ExtraBounces;
      const boost = feiyinNextUltBoosted ? 1.75 : 1;
      // 既に加算された全体160%分に対し、1.75倍差分＋バウンド(bounceHits×120%)を追加計算
      const extraAtkMult = 1.6 * (boost - 1) + (bounceHits * 1.2 * boost) / Math.max(1, settings.enemyCount);
      const fUltBounceSpec: CharacterSkillSpec = {
        label: "剣歌・神鬼無赦(バウンド)",
        category: "ultimate",
        scaleStat: "atk",
        multiplier: extraAtkMult,
        aoe: true,
        toughness: 0,
        epGain: 0,
        spDelta: 0,
      };
      const bRes = calcSkillDamage({
        actor,
        spec: fUltBounceSpec,
        settings,
        enemyBroken,
        activeBuffs,
      });
      addDamage(actor, "ultimate", bRes.mainDmg, fUltBounceSpec.label, false, bRes.buffCount);
      // 必殺技の天賦愉悦ダメージ：全体24%＋バウンド各28%（褒美カウントは最低480）
      const ultReward = Math.max(actor.maxEp, laughRewards[actor.slotIndex] ?? 0);
      const ultElatMult = (0.24 + (bounceHits * 0.28) / Math.max(1, settings.enemyCount)) * boost;
      const fUltElatSpec: CharacterSkillSpec = {
        label: "剣歌・神鬼無赦(愉悦)",
        category: "elation",
        scaleStat: "elation",
        multiplier: ultElatMult,
        aoe: true,
        toughness: 0,
        epGain: 0,
        spDelta: 0,
      };
      const uElatRes = calcSkillDamage({
        actor,
        spec: fUltElatSpec,
        settings,
        enemyBroken,
        activeBuffs,
        laughCount: ultReward,
      });
      addDamage(actor, "elation", uElatRes.mainDmg, fUltElatSpec.label, false, uElatRes.buffCount);
      feiyinNextUltBoosted = false;
      feiyinUltCount += 1;
      // 万象：超過EP(最大60)を返還（褒美非誘発）
      if (feiyinOverflowEp > 0) {
        const refund = feiyinOverflowEp;
        feiyinOverflowEp = 0;
        gainEp(actor, refund, true, true, true);
      }
      // E6：初回必殺および必殺4回ごとにEP+120固定回復
      if (actor.slot.eidolon >= 6 && (feiyinUltCount === 1 || (feiyinUltCount - 1) % 4 === 0)) {
        gainEp(actor, 120, true, false, false);
      }
    }
    if (isFromAllyTrigger && (spec.category === "fua" || spec.category === "memo" || spec.category === "elation")) {
      actor.fuaCount += 1;
    }
    // ロビン・夏空の歌：動的ムード加算（スキル+6、味方攻撃+1、スペシャルゲスト+2、E2+2）
    if (robinSummerActor) {
      if (actor.char.id === "robin_summer" && spec.category === "skill") {
        addRobinSummerMood(6);
        gainEp(actor, 20, false); // 精霊「夏空フライト」召喚・連携天賦によるEP+20回復(ERR適用)
      } else if (actor.char.id === "robin_summer" && spec.category === "ultimate") {
        robinSummerSpecialGuestTurns = 2;
        const carryTarget = actors.find((a) => a.slotIndex === 0 && a.slotIndex !== actor.slotIndex) ?? actors.find((a) => a.slotIndex !== actor.slotIndex);
        if (carryTarget && !carryTarget.char.specialUltStacks && carryTarget.maxEp > 0) {
          // 必殺技：指定味方の最大EPの20%(最低40)を回復（アグライア350→+70 EP）
          gainEp(carryTarget, Math.max(40, carryTarget.maxEp * 0.2), true);
        }
      } else if (spec.multiplier > 0 && actor.slotIndex !== robinSummerActor.slotIndex) {
        onAllyAttackForRobinSummer(actor);
      }
    }
  };

  const triggerAllyReactions = (actingSlot: number, isUlt: boolean) => {
    for (const other of actors) {
      if (other.slotIndex !== actingSlot && other.char.gainStackOnAllyAction) {
        other.specialStacks += other.char.gainStackOnAllyAction;
      }
      // ロビンの協奏付加ダメは「協奏」カウントダウン中のみ発生（スタレWiki仕様）
      const robinInactive = other.char.id === "robin" && currentAv > robinConcertoEndAv;
      if (!robinInactive && other.char.additionalPerAllyAction && (other.slotIndex !== actingSlot || isUlt)) {
        const { mainDmg, superBreakDmg, trueDmg } = calcSkillDamage({
          actor: other,
          spec: other.char.additionalPerAllyAction,
          settings,
          enemyBroken,
          activeBuffs,
        });
        addDamage(
          other,
          other.char.additionalPerAllyAction.category,
          mainDmg,
          other.char.additionalPerAllyAction.label,
          false,
        );
        if (superBreakDmg > 0) addDamage(other, "superBreak", superBreakDmg, "付加(超撃破)", false);
        if (trueDmg > 0) addDamage(other, "trueDmg", trueDmg, "付加(確定)", false);
      }
      if (isUlt && other.char.fua?.trigger === "onAllyUltimate" && other.slotIndex !== actingSlot) {
        executeSkill(other, other.char.fua.spec, true);
      }
      if (!isUlt && other.char.fua?.trigger === "everyNActions" && other.char.id !== "trailblazer_finality") {
        other.fuaCounter += 1;
        if (other.fuaCounter >= (other.char.fua.everyN ?? 2)) {
          other.fuaCounter = 0;
          executeSkill(other, other.char.fua.spec, true);
        }
      }
      if (!isUlt && other.char.fua?.trigger === "onAllyAction" && other.slotIndex !== actingSlot) {
        if (other.char.id === "himeko_departure") {
          if (himekoDepAssistCharges > 0) {
            himekoDepAssistCharges -= 1;
            executeSkill(other, other.char.fua.spec, true);
          }
        } else {
          other.fuaCounter += 1;
          if (other.fuaCounter >= (other.char.fua.everyN ?? 2)) {
            other.fuaCounter = 0;
            executeSkill(other, other.char.fua.spec, true);
          }
        }
      }
    }
  };

  const canCastUlt = (a: ActorRuntime): boolean => {
    // ホタル完全燃焼カウントダウン中（固定速度70 = 142.86AV）は必殺発動不可（スタレWiki仕様）
    if (a.char.id === "firefly" && currentAv < fireflyCombustionEndAv) {
      return false;
    }
    // ホタル・燐光：終焉の巡唱中かつ残火100以上で必殺発動可能
    if (a.char.id === "firefly_phosphor") {
      return currentAv < ffPhosphorChorusEndAv && ffPhosphorEmberglow >= 100 - 0.01;
    }
    // 乱破「結印」中は必殺技発動不可
    if (a.char.id === "rappa" && rappaSealActive) {
      return false;
    }
    if (a.char.id === "phainon") {
      // 特殊AI「ファイノン(0Rキュレネ起動)」時はキュレネの「世負いに捧ぐ詩」付与を待ってから永続変身する
      if (phainon0RMode && cyreneActor && !cyreneGiftedSlots.has(a.slotIndex)) {
        return false;
      }
      return !phainonTransformed && a.specialStacks >= 12;
    }
    if (a.char.id === "cyrene") {
      const need = cyreneTransformed ? 12 : 24;
      if (a.specialStacks < need) return false;
      // 2回目以降の必殺で100%AA詩対象(アナイクス)が既に行動待機中なら重複回避のため待つ
      if (cyreneTransformed) {
        const slot0 = actors.find((x) => x.slotIndex === 0 && x.slotIndex !== a.slotIndex);
        if (slot0 && slot0.char.id === "anaxa" && slot0.nextAv <= currentAv + 0.01) {
          return false;
        }
      }
      return true;
    }
    // ギルガメッシュ：初回スキルで「王が認める(防御無視30%)」を付与してから必殺を発動（Asagi実測準拠）
    if (a.char.id === "gilgamesh" && a.skillCount === 0 && currentAv < 70) {
      return false;
    }
    // ヴェルト：サンデー編成時はサンデーの初回スキル/必殺バフ(栄光の秘儀+50%・司祭・祝福)を待ってから初回必殺を発動
    if (a.char.id === "welt" && sundayActor && sundayActor.skillCount === 0 && currentAv < 70) {
      return false;
    }
    // ロビン・夏空の歌：必殺の100%行動順短縮対象(スロット0)が既に行動待機中なら重複回避のため待つ
    if (a.char.id === "robin_summer") {
      if (!(a.maxEp > 0 && a.ep >= a.maxEp - 0.01)) return false;
      const carryTarget = actors.find((x) => x.slotIndex === 0 && x.slotIndex !== a.slotIndex) ?? actors.find((x) => x.slotIndex !== a.slotIndex);
      if (carryTarget && carryTarget.nextAv <= currentAv + 0.01) return false;
      return true;
    }
    // 銀狼LV.999：無敵プレイヤー変身中は必殺発動不可、通常時にシークレットスコア60以上で発動可能
    if (a.char.id === "silverwolf_999") {
      return !sw999Invincible && sw999SecretScore >= 60;
    }
    // 緋英：最大EP480（2ゲージストック可能）、必殺発動消費EPは240
    if (a.char.id === "feiyin") {
      return a.ep >= 240 - 0.01;
    }
    // トリビー：AV 0.00の開幕フェーズでは必殺を撃たず最初の味方行動時に発動（Asagi実測準拠）
    if (a.char.id === "tribbie" && currentAv <= 0.001) {
      return false;
    }
    if (a.char.id === "yunli") {
      return a.ep >= 220;
    }
    if (a.char.specialUltStacks) {
      return a.specialStacks >= a.char.specialUltStacks;
    }
    return a.maxEp > 0 && a.ep >= a.maxEp - 0.01;
  };

  const triggerAhaTime = (opts?: { fixedLaugh?: number; consumeLaugh?: boolean; dmgBoost?: number }) => {
    let ahaTimeNonTrueTotal = 0;
    const usedLaugh = opts?.fixedLaugh ?? laughPool;
    const consumeLaugh = opts?.consumeLaugh ?? true;
    const dmgBoost = opts?.dmgBoost ?? 1.0;
    const ygE1DefIgnore = yaoguangActor && yaoguangActor.slot.eidolon >= 1 ? 20 : 0;
    // 星神★アッハは常にアッハタイムの最後に発動するため、他の愉悦キャラを先に処理
    const orderedActors = [
      ...actors.filter((a) => a.char.id !== "aeon_aha"),
      ...actors.filter((a) => a.char.id === "aeon_aha"),
    ];
    for (const a of orderedActors) {
      if (!a.char.elationSpec) continue;
      applyBloomingSeasonVuln(a);
      if (tbElationActor) tbElationA6Ready = true;
      if (a.char.id === "trailblazer_elation") {
        if (a.slot.eidolon >= 4) {
          applyDynamicBuffs(a.slotIndex, [
            { id: "tb_elation_e4_vuln", label: "E4(敵被ダメ+10%)", target: "enemy", durationTurns: 2, mods: { vuln: 10 } },
          ]);
        }
        if (a.slot.eidolon >= 6) {
          applyDynamicBuffs(a.slotIndex, [
            { id: "tb_elation_e6_cd", label: "E6(自身CD+100%)", target: "self", durationTurns: 3, mods: { cd: 100 } },
          ]);
        }
      }
      if (a.char.id === "pearl") {
        triggerPearlElationSkill(a);
        gainEp(a, 5);
        continue;
      }
      if (a.char.id === "yaoguang") {
        // 爻光 愉悦スキル「君に卦を贈る」：凶星の囁き(敵被ダメ+16% 3T)＆A4 SP+1
        applyDynamicBuffs(a.slotIndex, [
          {
            id: "yaoguang_elation_vuln",
            label: "凶星の囁き(敵被ダメ+16%)",
            target: "enemy",
            durationTurns: 3,
            mods: { vuln: 16 },
          },
        ]);
        sp = Math.min(maxSp, sp + 1);
        a.spGenCount += 1;
      }
      const baseAhaMult =
        a.char.id === "trailblazer_elation"
          ? 2.2 / Math.max(1, settings.enemyCount)
          : a.char.id === "yaoguang"
            ? (1.0 + 1.0 / Math.max(1, settings.enemyCount)) * (a.slot.eidolon >= 6 ? 2 : 1)
            : a.char.id === "hibana"
              ? (0.5 +
                  (0.25 * (20 + (a.slot.eidolon >= 6 ? Math.min(40, Math.floor(usedLaugh)) : 0))) /
                    Math.max(1, settings.enemyCount)) *
                (aeonAhaActor ? 1.5 : 1.0)
              : a.char.id === "silverwolf_999"
                ? 5.4 / Math.max(1, settings.enemyCount) // 崩壊級ダメージ実演：ランダム単体6ヒット×90%=540%を敵数で案分
                : a.char.id === "aventurine_summer"
                  ? aveSummerAllInReady || a.slot.eidolon >= 6
                    ? a.char.elationSpec.ahaTimeMultiplier // 強化愉悦スキル「灼熱の夏にオールイン！」(5.0)
                    : 1.6 // 通常愉悦スキル「灼熱の夏に乾杯！」(1.6)
                  : a.char.elationSpec.ahaTimeMultiplier;
      if (a.char.id === "aventurine_summer" && aveSummerAllInReady && a.slot.eidolon < 6) {
        aveSummerAllInReady = false;
        aveSummerHeat = a.slot.eidolon >= 2 ? 4 : 0;
      }
      if (a.char.id === "hibana") {
        hibanaShockLaugh += 2;
      }
      const ahaSpec: CharacterSkillSpec = {
        label: a.char.id === "aeon_aha" ? "月満ちる時に神はあり" : "アッハタイム",
        category: "elation",
        scaleStat: "elation",
        multiplier: baseAhaMult * dmgBoost,
        aoe: true,
        toughness: 15,
        epGain: 10,
        spDelta: 0,
      };
      const { mainDmg, trueDmg, buffCount } = calcSkillDamage({
        actor: a,
        spec: ahaSpec,
        settings,
        enemyBroken,
        activeBuffs,
        isAhaTime: true,
        laughCount:
          a.char.id === "silverwolf_999" && a.slot.eidolon >= 4 ? usedLaugh * 5 : usedLaugh,
        elationDefIgnoreBonus: ygE1DefIgnore + getHibanaElationDefIgnore(a),
      });
      addDamage(a, "elation", mainDmg, ahaSpec.label, true, buffCount);
      ahaTimeNonTrueTotal += mainDmg;
      if (trueDmg > 0) addDamage(a, "trueDmg", trueDmg, "アッハ(確定)", false, buffCount);
      // アッハタイム中の愉悦スキル攻撃も「味方の攻撃」として千冶・刃チャージ / 不死途EP+8＆追撃を誘発
      if (bladeSenjiActor && currentAv < bladeSenjiZoneEndAv) {
        applyShuraFlame();
        bladeSenjiCharge += 1;
        const cap = bladeSenjiActor.slot.eidolon >= 2 ? 7 : 9;
        if (bladeSenjiCharge >= cap) {
          bladeSenjiCharge -= cap;
          gainEp(bladeSenjiActor, 25, true);
          if (bladeSenjiActor.slot.eidolon >= 1) {
            bladeSenjiZoneEndAv += (10000 / 70) * 0.15;
          }
          executeSkill(
            bladeSenjiActor,
            {
              label: "因果清算(追撃)",
              category: "fua",
              scaleStat: "hp",
              multiplier: 0.72 + 0.96 / Math.max(1, settings.enemyCount),
              aoe: true,
              toughness: 15,
              epGain: 0,
              spDelta: 0,
            },
            true,
          );
        }
      }
      // 緋英：愉悦スキル発動で自身に「爆笑の褒美」+5（E1:+10追加）
      if (a.char.id === "feiyin") {
        addFeiyinReward(5 + (a.slot.eidolon >= 1 ? 10 : 0), true);
      }
      // 銀狼LV.999 A4「トゥルーエンドの解放条件」：爆笑ネタ20/40以上でシークレットスコア+20/+40
      if (a.char.id === "silverwolf_999" && sw999Actor) {
        const bonusScore = laughPool >= 40 ? 40 : laughPool >= 20 ? 20 : 0;
        if (bonusScore > 0) {
          const cap = aeonAhaActor ? 360 : 240;
          sw999SecretScore = Math.min(cap, sw999SecretScore + bonusScore);
          sw999Actor.specialStacks = sw999SecretScore;
          syncSw999ScoreBuff();
        }
      }
      // 星神★アッハ：今回のアッハタイム合計ダメの20%（E4: 25%）を確定ダメージとして最後に発動＋味方全体CD+40%(3T)動的付与
      if (a.char.id === "aeon_aha") {
        const trueRatio = a.slot.eidolon >= 4 ? 0.25 : 0.2;
        const ahaTrueDmg = ahaTimeNonTrueTotal * trueRatio;
        if (ahaTrueDmg > 0) {
          addDamage(a, "trueDmg", ahaTrueDmg, "月満ちる時に神はあり(確定)", false, buffCount);
        }
        a.specialStacks = Math.min(10, a.specialStacks + 1);
        applyDynamicBuffs(a.slotIndex, [
          {
            id: "aeon_aha_talent_cd",
            label: "爆笑ネタ40達成(味方CD+40%)",
            target: "team",
            durationTurns: 3,
            mods: { cd: 40 },
          },
        ]);
      }
      gainEp(a, 10);
    }
    // アッハタイム終了：爆笑ネタを各キャラの「爆笑の褒美」へ変換（爻光必殺の追加ターンはネタ非消費、星神アッハがいれば10%保持）
    for (let i = 0; i < actors.length; i++) {
      const prevReward = laughRewards[i] ?? 0;
      // 緋英 A6「咲きても散らず」：他味方の褒美終了時に50%を緋英へ転換（E2でさらに+100%＝計100%）
      if (feiyinActor && i !== feiyinActor.slotIndex && prevReward > 0) {
        const a6Mult = feiyinActor.slot.eidolon >= 2 ? 1.0 : 0.5;
        addFeiyinReward(prevReward * a6Mult, true);
      }
      if (actors[i].char.id === "feiyin") {
        addFeiyinReward(usedLaugh, true);
      } else {
        laughRewards[i] = Math.max(laughRewards[i], usedLaugh);
      }
      // 銀狼LV.999 昇格効果：大爆笑の褒美獲得時、20%(アッハE2:40%)分のシークレットスコアを追加獲得
      if (actors[i].char.id === "silverwolf_999" && aeonAhaActor && usedLaugh > 0) {
        const cap = aeonAhaActor.slot.eidolon >= 2 ? 999 : 360;
        const rate = aeonAhaActor.slot.eidolon >= 2 ? 0.4 : 0.2;
        sw999SecretScore = Math.min(cap, sw999SecretScore + Math.floor(usedLaugh * rate));
        actors[i].specialStacks = sw999SecretScore;
        syncSw999ScoreBuff();
      }
      // 緋英 A2「楽しむ大衆を眺めて」：出演番号が緋英(146)より小さい味方（星神★アッハ以外の他愉悦キャラ）が褒美獲得時に50%獲得（E2で1.5倍＝75%）
      if (
        feiyinActor &&
        actors[i].char.id !== "feiyin" &&
        actors[i].char.id !== "aeon_aha" &&
        (actors[i].char.path === "elation" || actors[i].char.elationSpec) &&
        usedLaugh > 0
      ) {
        const a2Mult = feiyinActor.slot.eidolon >= 2 ? 0.75 : 0.5;
        addFeiyinReward(usedLaugh * a2Mult, true);
      }
    }
    if (feiyinActor) syncFeiyinDynamicBuffs();
    if (consumeLaugh) {
      laughPool = aeonAhaActor ? Math.floor(laughPool * 0.1) : 0;
      aeonAhaLaugh40Triggered = false;
    }
    if (hibanaActor) {
      if (hibanaActor.slot.eidolon >= 1) {
        addLaughPool(5);
      }
      if (hibanaActor.slot.eidolon >= 2) {
        hibanaActor.nextAv = currentAv;
        hibanaShockLaugh += 2;
      }
      syncHibanaLaughBuffs();
    }
  };

  const castReadyUlts = () => {
    let safety = 0;
    while (safety < 12) {
      const ready = actors.find((a) => canCastUlt(a));
      if (!ready) break;
      safety += 1;
      if (ready.char.id === "castorice") {
        const overflowPct = Math.max(0, (castoriceBud / CASTORICE_BUD_MAX - 1) * 100);
        castoriceBud = 0;
        ready.specialStacks = 0;
        farewellLcAdvReady = true;
        if (ready.slot.eidolon >= 2) {
          ready.nextAv = currentAv; // E2: 死竜召喚時キャストリス行動順100%前進
          castoriceE2NextSkillBud = true;
        }
        triggerCastoriceDragonCycle(1.0, overflowPct);
      } else if (ready.char.id === "phainon") {
        ready.specialStacks -= 12;
        phainonTransformed = true;
        phainonTransformStartAv = currentAv;
        phainonExtraTurnsLeft = 8;
        phainonScourge += 4;
        if (ready.slot.eidolon >= 1) {
          applyDynamicBuffs(ready.slotIndex, [
            { id: "phainon_e1_cd", label: "E1変身(CD+50%)", target: "self", durationTurns: 3, mods: { cd: 50 } },
          ]);
        }
        const khaslanaRatio = ready.slot.eidolon >= 1 ? 0.66 : 0.6;
        const pBaseSpd =
          ready.char.base.spd +
          (ready.lc.id === "thus_burns_the_dawn"
            ? 12 + (8 * (Math.max(1, Math.min(5, ready.slot.superimpose)) - 1)) / 4
            : (ready.lc.selfMods?.spdFlat ?? 0));
        const khaslanaSpd = pBaseSpd * khaslanaRatio;
        // カウントダウン(基礎速度60%=約157AV)内に8回の追加ターンが等間隔配置される（1ターン約19.6AV）
        phainonKhaslanaAv = currentAv + (10000 / Math.max(30, khaslanaSpd)) / 8;
        syncPhainonBuffs();
      } else if (ready.char.id === "cyrene") {
        // 初回必殺は追憶24で起動し12消費（残り12で即座に2連発目のデミウルゴス必殺を発動：Asagi Sim準拠）
        ready.specialStacks -= 12;
        const wasFirst = !cyreneTransformed;
        if (wasFirst) {
          cyreneTransformed = true;
          cyreneZoneTurns = 999;
          syncCyreneZoneBuff();
          // デミウルゴス召喚：キュレネ＆デミウルゴスHP+24%・CR+50%
          activeBuffs.push({
            id: "_cyrene_demiurge_self",
            label: "過去のさざ波(HP+24%/CR+50%)",
            sourceSlot: ready.slotIndex,
            target: "self",
            remainingTurns: 99,
            stacks: 1,
            maxStacks: 1,
            mods: { hpPct: 24, cr: 50 },
          });
          // 初回必殺：自身以外の全味方の必殺技を即座に発動可能にする
          for (const other of actors) {
            if (other.slotIndex === ready.slotIndex) continue;
            if (other.char.specialUltStacks) {
              other.specialStacks = Math.max(other.specialStacks, other.char.specialUltStacks);
            } else {
              other.ep = other.maxEp;
            }
          }
          // E6：初回必殺時に味方全体行動順100%前進
          if (ready.slot.eidolon >= 6) {
            for (const a of actors) {
              a.nextAv = currentAv;
            }
          }
          cyreneStories += 1; // 召喚時物語+1
        }
        // 必殺発動後物語+1＆デミウルゴス追加ターン（詩付与または花と矢の舞曲）
        cyreneStories += 1;
        castDemiurgePoem();
        if (cyreneStories >= 3) {
          cyreneStories = 0;
          castDemiurgeFlowerArrow(true);
        }
      } else if (ready.char.id === "silverwolf_999") {
        // 銀狼LV.999：必殺発動時はスコア消費せず保持（無敵プレイヤー終了時にリセット）
      } else if (ready.char.id === "feiyin") {
        ready.ep = Math.max(0, ready.ep - 240);
      } else if (ready.char.id === "firefly_phosphor") {
        ffPhosphorEmberglow = Math.max(0, ffPhosphorEmberglow - 100);
      } else if (ready.char.id === "yunli") {
        ready.ep = Math.max(0, ready.ep - 120);
        yunliNextCounterUltCd = true;
      } else if (ready.char.specialUltStacks) {
        ready.specialStacks -= ready.char.specialUltStacks;
      } else {
        ready.ep = 0;
      }
      ready.ultCount += 1;
      // 固定速度カウントダウン起動（ホタル: 速度70=142.86AV / ロビン: 速度90=111.11AV）
      if (ready.char.id === "firefly") {
        fireflyCombustionEndAv = currentAv + 10000 / 70;
        fireflyA2DelayCount = 0;
        syncFireflyCombustionBuff(true);
        rescaleActorAvsForSpeedChange();
      }
      if (ready.char.id === "robin") {
        applyNightglowCadenza(ready);
        robinConcertoEndAv = currentAv + 10000 / 90;
        ready.nextAv = robinConcertoEndAv;
        robinE6HitsLeft = ready.slot.eidolon >= 6 ? 8 : 0;
        syncRobinConcertoBuffs(true);
      }
      if (ready.char.enhancedChargesOnUlt) {
        ready.enhancedCharges = Math.max(ready.enhancedCharges, ready.char.enhancedChargesOnUlt);
      }
      // 「在るがままの我」必殺発動時：消費EP×0.2%(最大72%/S5:144%)の必殺与ダメ＆3T味方全体CD+24%(S5:48%)
      let ultSpecToCast = ready.char.ultimate;
      if (ready.lc.id === "as_i_am") {
        const sFactor = 1 + (Math.max(1, Math.min(5, ready.slot.superimpose)) - 1) / 4;
        const ultBonus = Math.min(72 * sFactor, ready.maxEp * 0.2 * sFactor);
        ultSpecToCast = {
          ...ultSpecToCast,
          extraDmgPct: (ultSpecToCast.extraDmgPct ?? 0) + ultBonus,
        };
        applyDynamicBuffs(ready.slotIndex, [
          {
            id: "lc_as_i_am_cd",
            label: `王の娯楽(味方CD+${24 * sFactor}%)`,
            target: "team",
            durationTurns: 3,
            mods: { cd: 24 * sFactor },
          },
        ]);
      }
      // セイバー：ギルガメッシュ連携後の次必殺与ダメ200%
      if (ready.char.id === "saber" && saberNextUltDouble) {
        saberNextUltDouble = false;
        ultSpecToCast = { ...ultSpecToCast, multiplier: ultSpecToCast.multiplier * 2.0 };
      }
      // 千冶・刃：結界未展開なら「骨は炉に、血肉は薪にす」（結界展開・速度70カウントダウン）、結界中なら全体350%HP（E6:×1.5）
      if (ready.char.id === "blade_senji") {
        if (currentAv >= bladeSenjiZoneEndAv) {
          bladeSenjiZoneEndAv = currentAv + 10000 / 70;
          syncBladeSenjiZoneBuffs(true);
          applyShuraFlame();
          ultSpecToCast = {
            label: "骨は炉に、血肉は薪にす(結界展開)",
            category: "ultimate",
            scaleStat: "hp",
            multiplier: 0,
            toughness: 0,
            epGain: 5,
            spDelta: 0,
          };
        } else if (ready.slot.eidolon >= 6) {
          ultSpecToCast = { ...ultSpecToCast, multiplier: ultSpecToCast.multiplier * 1.5 };
        }
      }
      // トリビー必殺：ダメージ計算前に結界（敵被ダメ+30%・A4 HP+9%・付加ダメ）を展開（Asagi実測準拠）
      if (ready.char.id === "tribbie") {
        tribbieZoneTurns = 2;
        for (let i = 0; i < tribbieAllyFuaUsed.length; i++) tribbieAllyFuaUsed[i] = false;
        syncTribbieBuffs();
      }
      // 長夜月必殺：ダメージ計算前に「長夜」召喚＆至暗の謎（与ダメ+60%/被ダメ+30%/スキル憶質+12）を付与
      if (ready.char.id === "evernight") {
        if (!evernightActive) {
          evernightActive = true;
          evernightMemoAv = currentAv;
        }
        evernightDarkCharges += ready.slot.eidolon >= 2 ? 4 : 2;
        syncEvernightBuffs();
      }
      executeSkill(ready, ultSpecToCast, false);
      // 長夜月必殺は精霊スキル扱いのためA4(EP+5＆憶質+1)＋天賦憶質+2を追加獲得（Asagi実測）
      if (ready.char.id === "evernight") {
        gainEp(ready, 5, false);
        addEvernightMemoria(3);
        if (hyacineActor && hyacineIcaSummoned) {
          addHyacineHeal((getHyacineEffHp() * 0.02 + 20) * (hyacineAfterRainTurns > 0 ? 2 : 1));
        }
      }
      // 雲璃：敵ターン外の構え終了時は「看破・斬」（A2炎輪発動中なら「看破・滅」に昇格）
      if (ready.char.id === "yunli") {
        if (yunliA2NextCull) {
          yunliA2NextCull = false;
          triggerYunliCounter("cull", 0);
        } else {
          yunliA2NextCull = true;
          triggerYunliCounter("slash", 0);
        }
      }
      // 遠坂凛 A6: 必殺時宝石エネルギー+12（E6: +24＆追加ターン）
      if (ready.char.id === "rin_tohsaka") {
        rinGemEnergy += ready.slot.eidolon >= 6 ? 24 : 12;
        if (ready.slot.eidolon >= 6) {
          ready.nextAv = currentAv;
        }
      }
      // ギルガメッシュ：自身必殺で興+2(E2:+5)、味方必殺で「王が背負う」(3T必殺+40%)＆A2興+2＆消費EP30%固定回復
      if (gilActor) {
        if (ready.char.id === "gilgamesh") {
          addGilInterest(2 + (ready.slot.eidolon >= 2 ? 5 : 0));
        } else {
          addGilInterest(2);
          gainEp(gilActor, ready.maxEp * 0.3, true);
          applyDynamicBuffs(gilActor.slotIndex, [
            {
              id: "gil_king_burden",
              label: "王が背負う(必殺与ダメ+40%)",
              target: "self",
              durationTurns: 3,
              mods: { categoryDmgBonus: { ultimate: 40 } },
            },
          ]);
        }
      }

      if (ready.lc.spOnUlt) {
        sp = Math.min(maxSp, sp + ready.lc.spOnUlt);
        spGenerated += ready.lc.spOnUlt;
        ready.spGenCount += ready.lc.spOnUlt;
      }
      // 立ち上がり高らかな歌を（lc_23063）：必殺技発動時にも味方全体速度+20%(S5:40%) 2Tを更新
      if (ready.lc.id === "lc_23063") {
        const s = Math.max(1, Math.min(5, ready.slot.superimpose));
        const spdVal = 20 + ((40 - 20) * (s - 1)) / 4;
        applyDynamicBuffs(ready.slotIndex, [
          {
            id: "lc_23063_team_spd",
            label: `立ち上がり高らかな歌を(味方速度+${spdVal}%)`,
            target: "team",
            durationTurns: 2,
            mods: { spdPct: spdVal },
          },
        ]);
        rescaleActorAvsForSpeedChange();
      }
      if (ready.lc.actionAdvancePartyOnUlt) {
        for (const a of actors) {
          const baseAv = 10000 / a.stats.spd;
          a.nextAv = Math.max(
            currentAv,
            a.nextAv - baseAv * (ready.lc.actionAdvancePartyOnUlt / 100),
          );
        }
      }
      if (ready.relic.actionAdvanceOnUlt) {
        const baseAv = 10000 / ready.stats.spd;
        ready.nextAv = Math.max(
          currentAv,
          ready.nextAv - baseAv * (ready.relic.actionAdvanceOnUlt / 100),
        );
      }
      if (ready.char.ultimate.triggersElationTime && hasElationParty) {
        triggerAhaTime();
      }
      // 星神★アッハ必殺：アッハタイム行動順20%前進（E6初回は100%前進）
      if (ready.char.id === "aeon_aha" && hasElationParty) {
        if (ready.slot.eidolon >= 6 && !aeonAhaE6Used) {
          aeonAhaE6Used = true;
          ahaTimeNextAv = currentAv;
          addLaughPool(100);
        } else {
          ahaTimeNextAv = Math.max(currentAv, ahaTimeNextAv - ahaBaseAv * 0.2);
        }
      }
      // 銀狼LV.999 必殺「無敵プレイヤー」：A6でスコア+20、銀狼餅で爆笑ネタ+20(S5:40)、E1結界被ダメ+20%
      if (ready.char.id === "silverwolf_999") {
        sw999Invincible = true;
        const cap = aeonAhaActor ? 360 : 240;
        sw999SecretScore = Math.min(cap, sw999SecretScore + 20);
        if (ready.lc.id === "welcome_to_galaxy_city") {
          const s = Math.max(1, Math.min(5, ready.slot.superimpose));
          addLaughPool(20 + ((40 - 20) * (s - 1)) / 4);
        }
        if (ready.slot.eidolon >= 1) {
          applyDynamicBuffs(ready.slotIndex, [
            {
              id: "sw999_e1_vuln",
              label: "E1結界(敵被ダメ+20%)",
              target: "enemy",
              durationTurns: 3,
              mods: { vuln: 20 },
            },
          ]);
        }
        syncSw999ScoreBuff();
      }
      // ホタル・燐光 × 開拓者・終焉 連携追加攻撃「色褪せぬ誓い」（終焉・逆撃破中のみ発動）
      if (
        (ready.char.id === "firefly_phosphor" || ready.char.id === "trailblazer_finality") &&
        currentAv < ffPhosphorChorusEndAv
      ) {
        const ffActor = actors.find((a) => a.char.id === "firefly_phosphor");
        const tbActor = actors.find((a) => a.char.id === "trailblazer_finality");
        if (ffActor && tbActor) {
          const hasMatsuro = tbActor.lc.id === "lc_23070";
          starWishStacks += hasMatsuro ? 2 : 1;
          while (starWishStacks >= 2) {
            starWishStacks -= 2;
            const matsuroJointBreakBonus = hasMatsuro
              ? 30 + ((70 - 30) * (Math.max(1, Math.min(5, tbActor.slot.superimpose)) - 1)) / 4
              : 0;
            if (matsuroJointBreakBonus > 0) {
              activeBuffs.push({
                id: "_matsuro_joint_break",
                label: "末路連携弱点撃破ダメ",
                sourceSlot: tbActor.slotIndex,
                target: "team",
                remainingTurns: 1,
                stacks: 1,
                maxStacks: 1,
                mods: { breakDmgBonus: matsuroJointBreakBonus },
              });
            }
            executeSkill(
              ffActor,
              {
                label: "色褪せぬ誓い(連携・ホタル)",
                category: "fua",
                scaleStat: "reverseBreak",
                multiplier: 3.5,
                aoe: true,
                toughness: 10,
                epGain: 0,
                spDelta: 0,
              },
              true,
            );
            executeSkill(
              tbActor,
              {
                label: "色褪せぬ誓い(連携・開拓者)",
                category: "fua",
                scaleStat: "reverseBreak",
                multiplier: 2.5,
                aoe: true,
                toughness: 10,
                epGain: 0,
                spDelta: 0,
              },
              true,
            );
            if (matsuroJointBreakBonus > 0) {
              const jIdx = activeBuffs.findIndex((b) => b.id === "_matsuro_joint_break");
              if (jIdx >= 0) activeBuffs.splice(jIdx, 1);
            }
          }
        }
      }
      // エレン × アストラ・ヤオ 連携「零号リンク」（各自の個別ステータスで計算）
      if (ready.char.id === "ellen" || ready.char.id === "astra_yao") {
        const ellenActor = actors.find((a) => a.char.id === "ellen");
        const astraActor = actors.find((a) => a.char.id === "astra_yao");
        if (ellenActor && astraActor) {
          const jointDiveSpec: CharacterSkillSpec = {
            label: "極海潜水式(零号リンク)",
            category: "enhancedBasic",
            scaleStat: "atk",
            multiplier: 10.0, // 400%/240%拡散 + 3×200%バウンド
            blastRatio: 0.45,
            toughness: 30,
            epGain: 20,
            spDelta: 0,
          };
          if (ready.char.id === "astra_yao") {
            // アストラ必殺後：アストラ強化通常(160%全体) → エレン通常(100%) → エレン極海潜水式
            executeSkill(astraActor, astraActor.char.basic, true);
            executeSkill(ellenActor, ellenActor.char.basic, true);
            executeSkill(ellenActor, jointDiveSpec, true);
          } else {
            // エレン必殺後：エレン極海潜水式 → アストラ拡散通常(180%/90%) → アストラ追加ターン(100%前進)
            executeSkill(ellenActor, jointDiveSpec, true);
            executeSkill(
              astraActor,
              {
                label: "ダンス、弾む音色(零号リンク)",
                category: "enhancedBasic",
                scaleStat: "atk",
                multiplier: 1.8,
                blastRatio: 0.5,
                toughness: 15,
                epGain: 20,
                spDelta: 0,
                actionAdvanceSelf: 100,
              },
              true,
            );
          }
        } else if (ready.char.id === "astra_yao" && !ellenActor) {
          // エレン不在時：アストラ・ヤオは必殺後にEP+40回復
          gainEp(ready, 40, true);
        }
      }
      triggerAllyReactions(ready.slotIndex, true);
    }
  };

  // 千冶・刃 動的状態（無量忿怒結界 速度70カウントダウン・修羅の炎・A6万淬の心・因果清算チャージ9）
  const bladeSenjiActor = actors.find((a) => a.char.id === "blade_senji");
  let bladeSenjiZoneEndAv = -1;
  let bladeSenjiCharge = 0;

  const syncBladeSenjiZoneBuffs = (active: boolean) => {
    if (!bladeSenjiActor) return;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id.startsWith("_bs_zone_")) activeBuffs.splice(i, 1);
    }
    if (!active) return;
    const hasOtherNihility = actors.some(
      (a) => a.slotIndex !== bladeSenjiActor.slotIndex && a.char.path === "nihility",
    );
    // 無量忿怒：自身CR+20%/CD+60% + 他虚無不在ならA6自身与ダメ+75%
    activeBuffs.push({
      id: "_bs_zone_self",
      label: "無量忿怒(自身CR+20%/CD+60%)",
      sourceSlot: bladeSenjiActor.slotIndex,
      target: "self",
      remainingTurns: 99,
      stacks: 1,
      maxStacks: 1,
      mods: { cr: 20, cd: 60, dmgBonus: hasOtherNihility ? 0 : 75 },
    });
    // A6万淬の心：味方与ダメ+50%(E4:+100%) + 他虚無ありなら味方必殺+75% + E1全属性耐性-20%
    activeBuffs.push({
      id: "_bs_zone_team",
      label: "万淬の心(結界)",
      sourceSlot: bladeSenjiActor.slotIndex,
      target: "team",
      remainingTurns: 99,
      stacks: 1,
      maxStacks: 1,
      mods: {
        dmgBonus: bladeSenjiActor.slot.eidolon >= 4 ? 100 : 50,
        categoryDmgBonus: hasOtherNihility ? { ultimate: 75 } : undefined,
        resPen: bladeSenjiActor.slot.eidolon >= 1 ? 20 : 0,
      },
    });
  };

  const applyShuraFlame = () => {
    if (!bladeSenjiActor) return;
    applyDynamicBuffs(bladeSenjiActor.slotIndex, [
      {
        id: "bs_shura_flame",
        label: "修羅の炎(防御-30%/被ダメ+50%)",
        target: "enemy",
        durationTurns: 2,
        mods: { defIgnore: 30, vuln: 50 },
      },
    ]);
  };

  // 遠坂凛 動的状態（A2優雅たれ・A4速度20% 3T・宝石エネルギー・自在遠坂流連携・静かに瞬く小さな火）
  const rinActor = actors.find((a) => a.char.id === "rin_tohsaka");
  const archerActor = actors.find((a) => a.char.id === "archer");
  let rinGemEnergy = rinActor ? 30 : 0; // 開幕20 + 秘技10
  let rinJointUsedThisTurn = false;

  const grantRinSpReaction = (actingActor: ActorRuntime, spChangedAbs: number) => {
    if (!rinActor || spChangedAbs <= 0) return;
    rinGemEnergy += spChangedAbs;
    const isRinSelf = actingActor.slotIndex === rinActor.slotIndex;
    applyDynamicBuffs(actingActor.slotIndex, [
      {
        id: `rin_gem_cd_${actingActor.slotIndex}`,
        label: "宝石魔術(CD+70%)",
        target: "self",
        durationTurns: 2,
        maxStacks: isRinSelf && rinActor.slot.eidolon >= 4 ? 2 : 1,
        mods: { cd: 70 },
      },
    ]);
    if (archerActor && actingActor.slotIndex === archerActor.slotIndex) {
      applyDynamicBuffs(archerActor.slotIndex, [
        {
          id: "rin_talent_archer_dmg",
          label: "遠坂流魔術(与ダメ+24%)",
          target: "self",
          durationTurns: 2,
          mods: { dmgBonus: 24 },
        },
      ]);
    }
  };

  const triggerRinLcCrownIfEligible = (spSpentThisTurn: number) => {
    if (spSpentThisTurn < 4) return;
    for (const a of actors) {
      if (a.lc.id !== "quietly_flickering_small_fire") continue;
      const s = Math.max(1, Math.min(5, a.slot.superimpose));
      const defIg = 20 + ((36 - 20) * (s - 1)) / 4;
      const skDmg = 72 + ((120 - 72) * (s - 1)) / 4;
      applyDynamicBuffs(a.slotIndex, [
        {
          id: "lc_rin_crown_def",
          label: `輝く王冠(味方防御無視${defIg}%)`,
          target: "team",
          durationTurns: 3,
          mods: { defIgnore: defIg },
        },
        {
          id: "lc_rin_crown_skill",
          label: `輝く王冠(スキル与ダメ+${skDmg}%)`,
          target: "self",
          durationTurns: 3,
          mods: { categoryDmgBonus: { skill: skDmg, enhancedSkill: skDmg } },
        },
      ]);
    }
  };

  if (rinActor) {
    // A2「優雅たれ」：戦闘開始時、遠坂凛（＆同PTアーチャー）にATK+150%・量子耐性貫通+15%
    const targets = [rinActor, ...(archerActor ? [archerActor] : [])];
    for (const t of targets) {
      activeBuffs.push({
        id: `_rin_a2_grace_${t.slotIndex}`,
        label: "優雅たれ(ATK+150%/量子貫通15%)",
        sourceSlot: t.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { atkPct: 150, resPen: 15 },
      });
    }
    // A4「淑女らしく」：開幕3T速度+20%
    applyDynamicBuffs(rinActor.slotIndex, [
      {
        id: "rin_a4_spd",
        label: "淑女らしく(速度+20%)",
        target: "self",
        durationTurns: 3,
        mods: { spdPct: 20 },
      },
    ]);
  }

  if (rappaActor) {
    // 秘技「シノビ・歩血義理」：開幕全体削靭30＆虚数撃破ダメ(200%+隣接180%)＆EP+10
    applyToughness(rappaActor, 30);
    gainEp(rappaActor, 10, false);
    const rEff = getEffectiveModsAndStats(rappaActor, activeBuffs);
    const defMult = calcDefMult(settings.enemyLevel, rEff.effMods.defIgnore ?? 0);
    const resMult = calcResMult(settings.enemyBaseRes, rEff.effMods.resPen ?? 0);
    const breakVulnMult = 1 + ((rEff.effMods.vuln ?? 0) + (rEff.effMods.breakVuln ?? 0)) / 100;
    const breakDmgMult = 1 + (rEff.effMods.breakDmgBonus ?? 0) / 100;
    const maxToughMult = 0.5 + settings.enemyToughness / 120;
    const imgBreakBase =
      BREAK_BASE_DMG_LV80 *
      ELEMENT_BREAK_MULT.imaginary *
      maxToughMult *
      (1 + rEff.be / 100) *
      breakDmgMult *
      defMult *
      resMult *
      breakVulnMult;
    const n = Math.max(1, settings.enemyCount);
    const techDmg = imgBreakBase * (2.0 * n + 1.8 * Math.min(2, n - 1));
    addDamage(rappaActor, "break", techDmg, "歩血義理(秘技撃破)", true, rEff.buffCount);
  }

  if (tbrActor) {
    // 秘技「こだまする記憶」：開幕敵全体ATK100%
    const trTech = calcSkillDamage({
      actor: tbrActor,
      spec: { label: "こだまする記憶(秘技)", category: "basic", scaleStat: "atk", multiplier: 1.0, aoe: true, toughness: 10, epGain: 0, spDelta: 0 },
      settings,
      enemyBroken,
      activeBuffs,
    });
    addDamage(tbrActor, "basic", trTech.mainDmg, "こだまする記憶(秘技)", true, trTech.buffCount);
  }

  if (castoriceActor) {
    // 秘技「慟哭、死の兆しを贈る」：開幕死竜HP50%で即召喚＆味方HP40%消費
    let techHpLost = 0;
    for (const ally of actors) techHpLost += ally.stats.hp * 0.4;
    applyCastoriceHpLossReaction(techHpLost);
    triggerCastoriceDragonCycle(0.5, 0);
  }

  if (cipherActor) {
    // 秘技「長靴をはいた猫」：開幕敵全体ATK100%（このダメージの記録値+200%＝追加で2倍加算）
    const cTech = calcSkillDamage({
      actor: cipherActor,
      spec: { label: "長靴をはいた猫(秘技)", category: "basic", scaleStat: "atk", multiplier: 1.0, aoe: true, toughness: 10, epGain: 0, spDelta: 0 },
      settings,
      enemyBroken,
      activeBuffs,
    });
    addDamage(cipherActor, "basic", cTech.mainDmg, "長靴をはいた猫(秘技)", true, cTech.buffCount);
    const n = Math.max(1, settings.enemyCount);
    cipherRecordedDmg += cTech.mainDmg * ((0.12 + 0.08 * (n - 1)) / n) * 2 * getCipherRecordMult();
  }

  if (phainonActor) {
    // 秘技「終わりの始まり」：開幕敵全体ATK200%
    const pTech = calcSkillDamage({
      actor: phainonActor,
      spec: { label: "終わりの始まり(秘技)", category: "basic", scaleStat: "atk", multiplier: 2.0, aoe: true, toughness: 10, epGain: 0, spDelta: 0 },
      settings,
      enemyBroken,
      activeBuffs,
    });
    addDamage(phainonActor, "basic", pTech.mainDmg, "終わりの始まり(秘技)", true, pTech.buffCount);
  }

  if (archerUnit) {
    // 秘技「千里眼」：開幕敵全体ATK200%（チャージ+1は初期2に反映済）
    const aTech = calcSkillDamage({
      actor: archerUnit,
      spec: { label: "千里眼(秘技)", category: "basic", scaleStat: "atk", multiplier: 2.0, aoe: true, toughness: 10, epGain: 0, spDelta: 0 },
      settings,
      enemyBroken,
      activeBuffs,
    });
    addDamage(archerUnit, "basic", aTech.mainDmg, "千里眼(秘技)", true, aTech.buffCount);
    checkArcherA6SpGain();
  }

  if (hibanaActor) {
    // 秘技「収益化」：開幕敵全体ATK50%＆SP+2
    const hTechSpec: CharacterSkillSpec = {
      label: "収益化(秘技)",
      category: "basic",
      scaleStat: "atk",
      multiplier: 0.5,
      aoe: true,
      toughness: 10,
      epGain: 0,
      spDelta: 0,
    };
    const htRes = calcSkillDamage({
      actor: hibanaActor,
      spec: hTechSpec,
      settings,
      enemyBroken,
      activeBuffs,
    });
    addDamage(hibanaActor, "basic", htRes.mainDmg, hTechSpec.label, true, htRes.buffCount);
    sp = Math.min(maxSp, sp + 2);
    spGenerated += 2;
    hibanaActor.spGenCount += 2;
    syncHibanaLaughBuffs();
  }

  if (fushitoActor) {
    syncFushitoDynamicBuffs();
    // 秘技「憎き手よ、食らうがいい」：開幕敵全体ATK100%（チャージ+1は初期3に反映済）
    const fTechSpec: CharacterSkillSpec = {
      label: "憎き手よ、食らうがいい(秘技)",
      category: "basic",
      scaleStat: "atk",
      multiplier: 1.0,
      aoe: true,
      toughness: 10,
      epGain: 0,
      spDelta: 0,
    };
    const ftRes = calcSkillDamage({
      actor: fushitoActor,
      spec: fTechSpec,
      settings,
      enemyBroken,
      activeBuffs,
    });
    addDamage(fushitoActor, "basic", ftRes.mainDmg, fTechSpec.label, true, ftRes.buffCount);
  }

  if (feiyinActor) {
    syncFeiyinDynamicBuffs();
    // 秘技「落英・思い出も散りて」：開幕敵全体ATK100%＋「爆笑の褒美」20獲得（天賦でEP+20連動）
    const techSpec: CharacterSkillSpec = {
      label: "落英・思い出も散りて(秘技)",
      category: "basic",
      scaleStat: "atk",
      multiplier: 1.0,
      aoe: true,
      toughness: 10,
      epGain: 0,
      spDelta: 0,
    };
    const tRes = calcSkillDamage({
      actor: feiyinActor,
      spec: techSpec,
      settings,
      enemyBroken,
      activeBuffs,
    });
    addDamage(feiyinActor, "basic", tRes.mainDmg, techSpec.label, true, tRes.buffCount);
    addFeiyinReward(20, true);
  }

  // ギルガメッシュ 動的状態（A6王の争覇・興・A4孤高の英雄・セイバー連携8回・在るがままの我）
  const gilActor = actors.find((a) => a.char.id === "gilgamesh");
  const saberActor = actors.find((a) => a.char.id === "saber");
  let gilInterest = 0; // 興
  let gilA4Stacks = 0; // A4 孤高の英雄（最大6層: 各CD+25%）
  let gilSaberJointCount = 0; // 攻撃を許す 累計攻撃回数（8で発動）
  let saberNextUltDouble = false;

  const syncGilInterestSpd = () => {
    if (!gilActor) return;
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      if (activeBuffs[i].id === "_gil_interest_spd") activeBuffs.splice(i, 1);
    }
    if (gilInterest > 0) {
      activeBuffs.push({
        id: "_gil_interest_spd",
        label: `興${gilInterest}層(速度+${gilInterest * 10}%)`,
        sourceSlot: gilActor.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { spdPct: gilInterest * 10 },
      });
    }
    rescaleActorAvsForSpeedChange();
  };

  const addGilInterest = (n: number) => {
    if (!gilActor || n <= 0) return;
    gilInterest += n;
    syncGilInterestSpd();
    const prevA4 = gilA4Stacks;
    gilA4Stacks = Math.min(6, gilA4Stacks + n);
    if (gilA4Stacks > prevA4) {
      for (let i = activeBuffs.length - 1; i >= 0; i--) {
        if (activeBuffs[i].id === "_gil_a4_cd") activeBuffs.splice(i, 1);
      }
      activeBuffs.push({
        id: "_gil_a4_cd",
        label: `孤高の英雄(CD+${gilA4Stacks * 25}%)`,
        sourceSlot: gilActor.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { cd: gilA4Stacks * 25 },
      });
    }
  };

  if (gilActor) {
    // 秘技で興+3（E2でさらに+5）、セイバー同時編成時は秘技攻撃も連携カウント+1
    addGilInterest(3 + (gilActor.slot.eidolon >= 2 ? 5 : 0));
    if (saberActor) gilSaberJointCount += 1;
    // A6「王の争覇」：各味方の最大EP140超過分に応じてATK&CD+20%〜120%を個別付与
    for (const a of actors) {
      const epOver = Math.max(0, Math.min(100, a.char.base.maxEp - 140));
      const bonus = 20 + epOver;
      activeBuffs.push({
        id: `_gil_a6_ep_${a.slotIndex}`,
        label: `王の争覇(ATK/CD+${bonus}%)`,
        sourceSlot: a.slotIndex,
        target: "self",
        remainingTurns: 99,
        stacks: 1,
        maxStacks: 1,
        mods: { atkPct: bonus, cd: bonus },
      });
    }
  }
  // 「在るがままの我」開幕3T 味方全体CD+24%(S5:48%)
  for (const a of actors) {
    if (a.lc.id === "as_i_am") {
      const cdVal = 24 * (1 + (Math.max(1, Math.min(5, a.slot.superimpose)) - 1) / 4);
      applyDynamicBuffs(a.slotIndex, [
        {
          id: "lc_as_i_am_cd",
          label: `王の娯楽(味方CD+${cdVal}%)`,
          target: "team",
          durationTurns: 3,
          mods: { cd: cdVal },
        },
      ]);
    }
  }

  // 姫子・旅立ち：PT内に他の開拓仲間（開拓者・丹恒・三月なのか・ヴェルト）がいる場合のみ同行協定を動的発動
  const himekoDepActor = actors.find((a) => a.char.id === "himeko_departure");
  let himekoDepAssistCharges = himekoDepActor ? 2 : 0; // 支援スキル(味)の誘発回数ストック（開幕2＋必殺+2/E1:+3）
  if (himekoDepActor) {
    const EXPRESS_IDS = new Set([
      "trailblazer_destruction",
      "trailblazer_preservation",
      "trailblazer_harmony",
      "trailblazer_remembrance",
      "trailblazer_elation",
      "trailblazer_finality",
      "dan_heng",
      "danheng_il",
      "danheng_terravox",
      "march7th",
      "march7th_hunt",
      "welt",
    ]);
    const hasExpressAlly = actors.some(
      (a) => a.slotIndex !== himekoDepActor.slotIndex && EXPRESS_IDS.has(a.char.id),
    );
    if (hasExpressAlly) {
      applyDynamicBuffs(himekoDepActor.slotIndex, [
        {
          id: "himeko_dep_agreement",
          label: "同行協定：裁決(与ダメ+100%/必殺+100%)",
          target: "self",
          durationTurns: 99,
          mods: { dmgBonus: 100, categoryDmgBonus: { ultimate: 100 } },
        },
      ]);
    }
  }
  // 立ち上がり高らかな歌を（ロビン・夏空の歌餅）：戦闘開始時、装備者行動順30%前進＆味方全体速度+20%(S5:40%) 2T限定
  for (const a of actors) {
    if (a.lc.id !== "lc_23063") continue;
    const s = Math.max(1, Math.min(5, a.slot.superimpose));
    const spdVal = 20 + ((40 - 20) * (s - 1)) / 4;
    a.nextAv = Math.max(0, a.nextAv - (10000 / a.stats.spd) * 0.3);
    applyDynamicBuffs(a.slotIndex, [
      {
        id: "lc_23063_team_spd",
        label: `立ち上がり高らかな歌を(味方速度+${spdVal}%)`,
        target: "team",
        durationTurns: 2,
        mods: { spdPct: spdVal },
      },
    ]);
    rescaleActorAvsForSpeedChange();
  }
  for (const a of actors) {
    applyDynamicBuffs(a.slotIndex, a.char.onStartBuffs);
    if (a.char.technique) {
      executeSkill(a, a.char.technique, true);
    }
  }
  // 銀狼LV.999 秘技：開幕サプライボックス発動（褒美99扱い愉悦90%単体＆爆笑ネタ+3）
  if (sw999Actor) {
    const swTechSpec: CharacterSkillSpec = {
      label: "サプライボックス(秘技)",
      category: "elation",
      scaleStat: "elation",
      multiplier: 0.9,
      aoe: false,
      toughness: 10,
      epGain: 0,
      spDelta: 0,
    };
    const swtRes = calcSkillDamage({
      actor: sw999Actor,
      spec: swTechSpec,
      settings,
      enemyBroken,
      activeBuffs,
      laughCount: 99,
    });
    addDamage(sw999Actor, "elation", swtRes.mainDmg, swTechSpec.label, true, swtRes.buffCount);
    addLaughPool(3);
  }
  // 爻光 秘技「移りゆく時光」：開幕ネタ+3（全キャラ初期化後に実行）
  if (yaoguangActor) {
    addLaughPool(3);
  }
  // 星神★アッハ 秘技：開幕AV 0.00で即座にアッハタイム（固定ネタ20、ネタ非消費）
  if (aeonAhaActor && hasElationParty) {
    triggerAhaTime({ fixedLaugh: 20, consumeLaugh: false });
  }
  // ヒアンシー 秘技「お日様ぽかぽか」：開幕全体治癒（全キャラ＋場にいる記憶精霊）
  if (hyacineActor) {
    const hHp = getHyacineEffHp();
    const totalTargets = actors.length + getOtherMemospriteCount();
    addHyacineHeal((hHp * 0.3 + 600) * totalTargets);
  }
  // 雲璃 秘技「後の先」：開幕即座に「看破・滅」（与ダメ+80%）
  if (yunliActor) {
    triggerYunliCounter("cull", 80);
  }
  // ゼーレ（強化後）秘技「幻身」：開幕増幅3T＆確定会心360%攻撃
  if (seeleActor) {
    grantSeeleBuffed(seeleActor.slotIndex);
    executeSkill(
      seeleActor,
      {
        label: "幻身(秘技・確定会心)",
        category: "technique",
        scaleStat: "atk",
        multiplier: 3.6,
        toughness: 20,
        epGain: 0,
        spDelta: 0,
        extraCr: 100,
      },
      true,
    );
  }
  castReadyUlts();

  // メインAVループ
  let iter = 0;
  const MAX_ITER = 600;

  while (iter < MAX_ITER) {
    iter += 1;

    let minAv = Math.min(
      enemyNextAv,
      phainonTransformed ? Infinity : ahaTimeNextAv,
      phainonTransformed ? Infinity : robinSummerCountdownAv,
      phainonTransformed ? Infinity : dhtDragonAv,
      phainonTransformed ? Infinity : evernightMemoAv,
      phainonTransformed ? Infinity : aglaeaGarmentAv,
      phainonTransformed ? Infinity : aglaeaCountdownAv,
      phainonTransformed ? Infinity : tbrMemAv,
      phainonTransformed ? Infinity : lingshaFuyuanAv,
      phainonTransformed ? Infinity : topazNumbyAv,
      phainonTransformed ? Infinity : jyLordAv,
      phainonKhaslanaAv,
      bladeSenjiZoneEndAv > currentAv ? bladeSenjiZoneEndAv : Infinity,
      fireflyCombustionEndAv > currentAv + 0.005 ? fireflyCombustionEndAv : Infinity,
      ffPhosphorChorusEndAv > currentAv + 0.005 ? ffPhosphorChorusEndAv : Infinity,
    );
    for (const a of actors) {
      if (phainonTransformed && a.char.id !== "phainon") continue;
      if (phainonTransformed && a.char.id === "phainon") continue; // カスライナは追加ターン(phainonKhaslanaAv)のみ行動
      if (a.nextAv < minAv) minAv = a.nextAv;
      if (a.periodicFuaAv < minAv) minAv = a.periodicFuaAv;
    }

    if (minAv > settings.totalAv + 0.001) break;
    currentAv = minAv;

    // ホタル「完全燃焼」カウントダウン終了（速度+60解除＆残りAV再スケーリング）
    if (fireflyCombustionEndAv > 0 && Math.abs(currentAv - fireflyCombustionEndAv) < 0.01) {
      fireflyCombustionEndAv = -1;
      syncFireflyCombustionBuff(false);
      rescaleActorAvsForSpeedChange();
      castReadyUlts();
      continue;
    }

    // ホタル・燐光「終焉の巡唱」カウントダウン終了（速度+60/CR+20%/BE+30%解除＆残りAV再スケーリング）
    if (ffPhosphorChorusEndAv > 0 && Math.abs(currentAv - ffPhosphorChorusEndAv) < 0.01) {
      ffPhosphorChorusEndAv = -1;
      syncFfPhosphorChorusBuff(false);
      rescaleActorAvsForSpeedChange();
      if (ffPhosphorFinalityEnergy >= 1000) {
        enterFfPhosphorChorus();
      }
      castReadyUlts();
      continue;
    }

    // 千冶・刃「無量忿怒」カウントダウン終了（結界解除＆A2: EP75%未満なら75%回復）
    if (bladeSenjiActor && bladeSenjiZoneEndAv > 0 && Math.abs(currentAv - bladeSenjiZoneEndAv) < 0.01) {
      bladeSenjiZoneEndAv = -1;
      syncBladeSenjiZoneBuffs(false);
      if (bladeSenjiActor.ep < bladeSenjiActor.maxEp * 0.75) {
        bladeSenjiActor.ep = bladeSenjiActor.maxEp * 0.75;
      }
      castReadyUlts();
      continue;
    }

    // ロビン・夏空の歌 フィーバーカウントダウン（速度140：現在ムードの50%/最低12消費、0で終了＆50%前進）
    if (robinSummerActor && Math.abs(currentAv - robinSummerCountdownAv) < 0.01) {
      const consume = Math.max(12, Math.floor(robinSummerMood * 0.5));
      robinSummerMood = Math.max(0, robinSummerMood - consume);
      if (robinSummerMood <= 0) {
        robinSummerFever = false;
        robinSummerCountdownAv = Infinity;
        const baseAv = 10000 / Math.max(30, getEffectiveActorSpd(robinSummerActor));
        robinSummerActor.nextAv = currentAv + baseAv * 0.5;
      } else {
        robinSummerCountdownAv = currentAv + 10000 / 140;
        if (robinSummerActor.slot.eidolon >= 6) gainEp(robinSummerActor, 140, true);
      }
      syncRobinSummerDynamicBuffs();
      castReadyUlts();
      continue;
    }

    // 霊砂「浮元」行動（速度90=111.1AV・回数-1：全体ATK75%+単体ATK75%、E6はさらに4hit×50%＆削靭+20）
    if (lingshaActor && lingshaFuyuanCount > 0 && Math.abs(currentAv - lingshaFuyuanAv) < 0.01) {
      lingshaFuyuanCount -= 1;
      const isE6 = lingshaActor.slot.eidolon >= 6;
      const n = Math.max(1, settings.enemyCount);
      const totalT = 20 + (isE6 ? 20 : 0);
      const aoeEquiv = hasFinalityParty
        ? (10 * n + 10 + (isE6 ? 40 : 0)) / (totalT * n)
        : 0.75 + (0.75 + (isE6 ? 2.0 : 0)) / n;
      executeSkill(
        lingshaActor,
        {
          label: isE6 ? "浮元(E6追撃)" : "浮元(追撃)",
          category: "fua",
          scaleStat: hasFinalityParty ? "reverseBreak" : "atk",
          multiplier: aoeEquiv,
          aoe: true,
          toughness: totalT,
          epGain: 0,
          spDelta: 0,
        },
        true,
      );
      if (lingshaFuyuanCount > 0) {
        lingshaFuyuanAv = currentAv + 10000 / 90;
      } else {
        lingshaFuyuanAv = Infinity;
        syncLingshaE6Buff();
      }
      castReadyUlts();
      continue;
    }

    // トパーズ＆カブ 召喚物「カブ」行動（速度80、E4行動順20%前進、必殺強化+150%/CD+25%/A6 EP+10、E2 EP+5、秘技初回EP+60）
    if (topazActor && Math.abs(currentAv - topazNumbyAv) < 0.01) {
      topazNumbyActing = true;
      if (topazActor.slot.eidolon >= 4) {
        const tBaseAv = 10000 / topazActor.stats.spd;
        topazActor.nextAv = Math.max(currentAv, topazActor.nextAv - tBaseAv * 0.2);
      }
      const isEnh = topazWindfallLeft > 0;
      if (isEnh) topazWindfallLeft -= 1;
      executeSkill(
        topazActor,
        {
          label: isEnh ? "カブ(心躍る上昇幅！)" : "カブ(追撃)",
          category: "fua",
          scaleStat: "atk",
          multiplier: isEnh ? 3.0 : 1.5,
          toughness: 20,
          epGain: 0,
          spDelta: 0,
          extraCd: isEnh ? 25 : 0,
          extraResPen: isEnh && topazActor.slot.eidolon >= 6 ? 10 : 0,
        },
        true,
      );
      if (isEnh) gainEp(topazActor, 10, false); // A6
      if (topazActor.slot.eidolon >= 2) gainEp(topazActor, 5, false); // E2
      if (topazTechEpReady) {
        topazTechEpReady = false;
        gainEp(topazActor, 60, false); // 秘技初回EP+60
      }
      topazNumbyActing = false;
      topazNumbyAv = currentAv + 10000 / 80;
      castReadyUlts();
      continue;
    }

    // 景元 召喚物「神君」行動（1段66%+隣接25%[E1:50%]、A2 6段以上CD+25%、E2行動後2T通常/スキル/必殺+20%、E4 1段毎EP+2、E6累積被ダメ）
    if (jyActor && Math.abs(currentAv - jyLordAv) < 0.01) {
      const hits = jyLordStacks;
      const extraCd = hits >= 6 ? 25 : 0;
      let e6AvgVuln = 0;
      if (jyActor.slot.eidolon >= 6 && hits > 0) {
        let sum = 0;
        for (let h = 0; h < hits; h++) sum += Math.min(3, h) * 12;
        e6AvgVuln = sum / hits;
      }
      executeSkill(
        jyActor,
        {
          label: `神君(${hits}段)`,
          category: "fua",
          scaleStat: "atk",
          multiplier: 0.66 * hits,
          blastRatio: jyActor.slot.eidolon >= 1 ? 0.5 : 0.25,
          toughness: 5 * hits,
          epGain: 0,
          spDelta: 0,
          extraCd,
          extraVuln: e6AvgVuln,
        },
        true,
      );
      if (jyActor.slot.eidolon >= 4) {
        gainEp(jyActor, 2 * hits, false);
      }
      if (jyActor.slot.eidolon >= 2) {
        applyDynamicBuffs(jyActor.slotIndex, [
          {
            id: "jy_e2_dmg",
            label: "E2(通常/スキル/必殺与ダメ+20%)",
            target: "self",
            durationTurns: 2,
            mods: { categoryDmgBonus: { basic: 20, skill: 20, ultimate: 20 } },
          },
        ]);
      }
      jyLordStacks = 3;
      jyLordAv = currentAv + 10000 / 60;
      if (jyKienOn) activateJyKienEnh();
      castReadyUlts();
      continue;
    }

    // 開拓者・記憶「ミュリオン」行動（速度130：チャージ100%で「あたしが助ける！」即前進＆確定ダメ28~48% 3T、未満で「厄介な悪者さん！」＆A4チャージ+5%）
    if (tbrActor && tbrMemActive && Math.abs(currentAv - tbrMemAv) < 0.01) {
      if (tbrMemCharge >= 100 && tbrCarryActor) {
        tbrMemCharge = 0;
        // 特殊AI「ファイノン(0Rキュレネ起動)」時、未変身キュレネがいればミュリオンの応援で即再行動させる
        const memSupportTarget =
          phainon0RMode && cyreneActor && !cyreneTransformed ? cyreneActor : tbrCarryActor;
        memSupportTarget.nextAv = currentAv; // 行動順100%前進
        // 確定ダメ：基礎28% + A6(対象最大EP100超過10毎+2%、最大+20%) + E4(最大EP0対象+6%)
        const isZeroEp = Boolean(memSupportTarget.char.specialUltStacks);
        const a6Bonus = isZeroEp
          ? 0
          : Math.min(20, Math.floor(Math.max(0, memSupportTarget.char.base.maxEp - 100) / 10) * 2);
        const e4Bonus = tbrActor.slot.eidolon >= 4 && isZeroEp ? 6 : 0;
        const trueMult = 28 + a6Bonus + e4Bonus;
        applyDynamicBuffs(memSupportTarget.slotIndex, [
          {
            id: `tbr_mem_support_${memSupportTarget.slotIndex}`,
            label: `ミュリオンの応援(確定+${trueMult}%)`,
            target: "self",
            durationTurns: 3,
            mods: {
              trueDmgMult: trueMult,
              cr: tbrActor.slot.eidolon >= 1 ? 10 : 0,
            },
          },
        ]);
      } else {
        // 厄介な悪者さん！：4×36%バウンド + 90%全体
        const memMult = 0.9 + (0.36 * 4) / Math.max(1, settings.enemyCount);
        const mRes = calcSkillDamage({
          actor: tbrActor,
          spec: { label: "厄介な悪者さん！(ミュリオン)", category: "memo", scaleStat: "atk", multiplier: memMult, aoe: true, toughness: 10, epGain: 0, spDelta: 0 },
          settings,
          enemyBroken,
          activeBuffs,
        });
        addDamage(tbrActor, "memo", mRes.mainDmg, "厄介な悪者さん！(ミュリオン)", true, mRes.buffCount);
        applyToughness(tbrActor, 10);
        addTbrMemCharge(5); // A4チャージ+5%
        onAllyAttackForRobinSummer(tbrActor);
      }
      tbrMemAv = currentAv + 10000 / 130;
      if (cyreneActor) addCyreneMemory(1, tbrActor.slotIndex);
      if (evernightActor) {
        gainEp(evernightActor, 5, false);
        addEvernightMemoria(1);
      }
      castReadyUlts();
      continue;
    }

    // アグライア「至高の姿」カウントダウン終了（速度100）：ラフトラ退場＆EP+20＆A4で速度層数1層保持
    if (aglaeaActor && aglaeaSupreme && Math.abs(currentAv - aglaeaCountdownAv) < 0.01) {
      aglaeaSupreme = false;
      aglaeaGarmentActive = false;
      aglaeaCountdownAv = Infinity;
      aglaeaGarmentAv = Infinity;
      aglaeaSpdStacks = Math.min(1, aglaeaSpdStacks);
      gainEp(aglaeaActor, 20, false);
      syncAglaeaBuffs();
      castReadyUlts();
      continue;
    }

    // アグライア精霊「ラフトラ」行動（サイフォスの罠110%/66%・EP+10・速度+55最大6/E4:7層・E1 EP+20）
    if (aglaeaActor && aglaeaGarmentActive && Math.abs(currentAv - aglaeaGarmentAv) < 0.01) {
      if (aglaeaActor.lc.id === "time_woven_into_gold") addGoldLcBrocade(aglaeaActor);
      const gRes = calcSkillDamage({
        actor: aglaeaActor,
        spec: { label: "サイフォスの罠(ラフトラ)", category: "memo", scaleStat: "atk", multiplier: 1.1, blastRatio: 0.6, toughness: 10, epGain: 0, spDelta: 0 },
        settings,
        enemyBroken,
        activeBuffs,
      });
      addDamage(aglaeaActor, "memo", gRes.mainDmg, "サイフォスの罠(ラフトラ)", true, gRes.buffCount);
      if (gRes.trueDmg > 0) addDamage(aglaeaActor, "trueDmg", gRes.trueDmg, "ラフトラ(確定)", false, gRes.buffCount);
      applyToughness(aglaeaActor, 10);
      gainEp(aglaeaActor, 10 + (aglaeaActor.slot.eidolon >= 1 ? 20 : 0), false);
      const maxSpdStacks = aglaeaActor.slot.eidolon >= 4 ? 7 : 6;
      aglaeaSpdStacks = Math.min(maxSpdStacks, aglaeaSpdStacks + 1);
      if (aglaeaActor.slot.eidolon >= 2) aglaeaE2Stacks = Math.min(3, aglaeaE2Stacks + 1);
      syncAglaeaBuffs();
      const { gmSpd } = getAglaeaEffectiveSpds();
      aglaeaGarmentAv = currentAv + 10000 / Math.max(30, gmSpd);
      if (cyreneActor) addCyreneMemory(1, aglaeaActor.slotIndex);
      if (evernightActor) {
        gainEp(evernightActor, 5, false);
        addEvernightMemoria(1);
      }
      onAllyAttackForRobinSummer(aglaeaActor);
      castReadyUlts();
      continue;
    }

    // ファイノン「カスライナ」追加ターン行動（壊傷4層以上で隕石1170%・未満で血荊、最終ターンにラストアタック960%＆変身解除※キュレネ詩保有時は永続継続）
    if (phainonActor && phainonTransformed && Math.abs(currentAv - phainonKhaslanaAv) < 0.01) {
      const hasCyrenePhainonPoem = Boolean(cyreneActor && cyreneGiftedSlots.has(phainonActor.slotIndex));
      if (phainonScourge >= 4) {
        phainonScourge -= 4;
        const meteorMult = 11.7 / Math.max(1, settings.enemyCount);
        executeSkill(
          phainonActor,
          {
            label: "支柱・死星の天裁(隕石)",
            category: "enhancedSkill",
            scaleStat: "atk",
            multiplier: meteorMult,
            aoe: true,
            toughness: 30,
            epGain: 0,
            spDelta: 0,
          },
          false,
        );
        if (phainonActor.slot.eidolon >= 2) {
          phainonExtraTurnsLeft += 1; // E2: 壊傷4層消費で追加ターン+1
        }
      } else {
        phainonScourge += 2;
        executeSkill(
          phainonActor,
          {
            label: "創生・血荊の葬送",
            category: "enhancedBasic",
            scaleStat: "atk",
            multiplier: 2.5,
            blastRatio: 0.3,
            toughness: 20,
            epGain: 0,
            spDelta: 0,
          },
          false,
        );
      }
      // キュレネ「世負いに捧ぐ詩」：カスライナ攻撃時に炎属性付加ダメ（5×10%=ATK50%均等分担）
      if (hasCyrenePhainonPoem) {
        const pPoemRes = calcSkillDamage({
          actor: phainonActor,
          spec: {
            label: "世負いの詩(炎付加)",
            category: "additional",
            scaleStat: "atk",
            multiplier: 0.5 / Math.max(1, settings.enemyCount),
            aoe: true,
            toughness: 0,
            epGain: 0,
            spDelta: 0,
          },
          settings,
          enemyBroken,
          activeBuffs,
        });
        addDamage(phainonActor, "additional", pPoemRes.mainDmg, "世負いの詩(炎付加)", false, pPoemRes.buffCount);
      }
      phainonExtraTurnsLeft -= 1;
      if (phainonExtraTurnsLeft <= 0 && !hasCyrenePhainonPoem) {
        // ラストアタック（均等分担ATK960%）＆変身解除
        const lastMult = 9.6 / Math.max(1, settings.enemyCount);
        executeSkill(
          phainonActor,
          {
            label: "ラストアタック(960%)",
            category: "ultimate",
            scaleStat: "atk",
            multiplier: lastMult,
            aoe: true,
            toughness: 30,
            epGain: 0,
            spDelta: 0,
          },
          false,
        );

        const elapsed = currentAv - phainonTransformStartAv;
        phainonTransformed = false;
        phainonKhaslanaAv = Infinity;
        for (const a of actors) {
          if (a.char.id !== "phainon") {
            a.nextAv += elapsed;
          } else {
            a.nextAv = currentAv + 10000 / a.stats.spd;
          }
        }
        // 変身終了時：味方速度+15%(1T)、A2火種+3＆保存超過火種反映、A6 ATK+50% 2層目
        applyDynamicBuffs(phainonActor.slotIndex, [
          { id: "phainon_end_spd", label: "変身終了(味方速度+15%)", target: "team", durationTurns: 1, mods: { spdPct: 15 } },
        ]);
        phainonA6Stacks = Math.min(2, phainonA6Stacks + 1);
        syncPhainonBuffs();
        const refundCore = phainonOverflowCore;
        phainonOverflowCore = 0;
        addPhainonCore(3 + refundCore);
      } else {
        if (phainonExtraTurnsLeft <= 0 && hasCyrenePhainonPoem) {
          // キュレネ「世負いに捧ぐ詩」：変身解除せず永続継続（追加ターン+8＆壊傷+4）
          phainonExtraTurnsLeft = 8;
          phainonScourge += 4;
        }
        const khaslanaRatio = phainonActor.slot.eidolon >= 1 ? 0.66 : 0.6;
        const pBaseSpd =
          phainonActor.char.base.spd +
          (phainonActor.lc.id === "thus_burns_the_dawn"
            ? 12 + (8 * (Math.max(1, Math.min(5, phainonActor.slot.superimpose)) - 1)) / 4
            : (phainonActor.lc.selfMods?.spdFlat ?? 0));
        const khaslanaSpd = pBaseSpd * khaslanaRatio;
        phainonKhaslanaAv = currentAv + (10000 / Math.max(30, khaslanaSpd)) / 8;
      }
      castReadyUlts();
      continue;
    }

    // 丹恒・騰荒「龍霊」行動（速度165：通常はデバフ解除＆バリアのみ、必殺強化中のみATK80%全体＋同袍ATK80%+単体40%付加ダメ、E2は同袍付加2倍）
    if (dhtActor && Math.abs(currentAv - dhtDragonAv) < 0.01) {
      if (dhtDragonEnhanced > 0) {
        dhtDragonEnhanced -= 1;
        executeSkill(
          dhtActor,
          { label: "龍霊(強化追撃)", category: "fua", scaleStat: "atk", multiplier: 0.8, aoe: true, toughness: 15, epGain: 0, spDelta: 0 },
          true,
        );
        if (dhtBondActor) {
          const e2Mult = dhtActor.slot.eidolon >= 2 ? 2 : 1;
          const bondMult = (0.8 + 0.4 / Math.max(1, settings.enemyCount)) * e2Mult;
          const bRes = calcSkillDamage({
            actor: dhtBondActor,
            spec: { label: "龍霊・同袍付加", category: "additional", scaleStat: "atk", multiplier: bondMult, aoe: true, toughness: 0, epGain: 0, spDelta: 0 },
            settings,
            enemyBroken,
            activeBuffs,
          });
          addDamage(dhtActor, "additional", bRes.mainDmg, "龍霊・同袍付加", false, bRes.buffCount);
        }
      }
      dhtDragonAv = currentAv + 10000 / 165;
      castReadyUlts();
      continue;
    }

    // 長夜月 精霊「長夜」行動（速度160：憶質16以上で自爆「露のように儚い夢」＋A2 SP+1＋退場、16未満は「雨のように降る記憶」）
    if (evernightActor && evernightActive && Math.abs(currentAv - evernightMemoAv) < 0.01) {
      applyEvernightStarsLc(evernightActor);
      gainEp(evernightActor, 5, false); // A4 EP+5
      if (evernightMemoria >= 16) {
        const memUsed = evernightMemoria;
        evernightMemoria = 5; // Asagi実測: 自爆退場時のHP消費・天賦/A4連動でリセット後5憶質から再開
        evernightInstantUsed = false;
        gainEp(evernightActor, 20, false); // 長夜「露のように儚い夢」EP+20 (Asagi実測)
        // 長夜HP = 長夜月HP×50%：メイン12%×憶質(=6%×憶質) + 他6%×憶質(=3%×憶質)
        const totalMult =
          (0.06 * memUsed + 0.03 * memUsed * Math.max(0, settings.enemyCount - 1)) /
          Math.max(1, settings.enemyCount);
        const e1Mult =
          evernightActor.slot.eidolon >= 1
            ? settings.enemyCount >= 4
              ? 1.2
              : settings.enemyCount === 3
                ? 1.25
                : settings.enemyCount === 2
                  ? 1.3
                  : 1.5
            : 1.0;
        const mRes = calcSkillDamage({
          actor: evernightActor,
          spec: { label: `露のように儚い夢(憶質${memUsed})`, category: "memo", scaleStat: "hp", multiplier: totalMult * e1Mult, aoe: true, toughness: 20, epGain: 0, spDelta: 0 },
          settings,
          enemyBroken,
          activeBuffs,
        });
        addDamage(evernightActor, "memo", mRes.mainDmg, `露のように儚い夢(憶質${memUsed})`, true, mRes.buffCount);
        if (mRes.trueDmg > 0) addDamage(evernightActor, "trueDmg", mRes.trueDmg, "露のように儚い夢(確定)", false, mRes.buffCount);
        // A2：味方SP+1
        sp = Math.min(maxSp, sp + 1);
        spGenerated += 1;
        evernightActor.spGenCount += 1;
        // 至暗の謎チャージ-1
        if (evernightDarkCharges > 0) evernightDarkCharges -= 1;
        // 退場＆長夜月速度+10%+min(40,憶質)% (1T)
        evernightActive = false;
        evernightMemoAv = Infinity;
        // 長夜自爆（長夜HP全消費＝長夜月HP×50%）→ キャストリス新蕾＆ヒアンシーイカルン自動回復に加算
        if (castoriceActor) {
          applyCastoriceHpLossReaction(getEffectiveModsAndStats(evernightActor, activeBuffs).hp * 0.5);
        }
        if (hyacineActor && hyacineIcaSummoned) {
          addHyacineHeal((getHyacineEffHp() * 0.02 + 20) * (hyacineAfterRainTurns > 0 ? 2 : 1));
        }
        const spdBonus = 10 + Math.min(40, memUsed);
        applyDynamicBuffs(evernightActor.slotIndex, [
          { id: "en_depart_spd", label: `さようなら(速度+${spdBonus}%)`, target: "self", durationTurns: 2, mods: { spdPct: spdBonus } },
        ]);
        rescaleActorAvsForSpeedChange();
        // 長夜月餅：精霊退場時EP+8(S5:16)
        if (evernightActor.lc.id === "to_evernights_stars") {
          const s = Math.max(1, Math.min(5, evernightActor.slot.superimpose));
          gainEp(evernightActor, 8 + ((16 - 8) * (s - 1)) / 4, false);
        }
        // E6：消費憶質の30%返還
        if (evernightActor.slot.eidolon >= 6) {
          addEvernightMemoria(Math.floor(memUsed * 0.3));
        }
        syncEvernightBuffs();
      } else {
        // 雨のように降る記憶：長夜HP(50% + floor(憶質/4)*10%)単体 → 長夜月HPの半分
        gainEp(evernightActor, 10, false); // 長夜「雨のように降る記憶」EP+10 (Asagi実測)
        const singleMult = (0.5 + Math.floor(evernightMemoria / 4) * 0.1) * 0.5;
        const e1Mult =
          evernightActor.slot.eidolon >= 1
            ? settings.enemyCount >= 4
              ? 1.2
              : settings.enemyCount === 3
                ? 1.25
                : settings.enemyCount === 2
                  ? 1.3
                  : 1.5
            : 1.0;
        const rRes = calcSkillDamage({
          actor: evernightActor,
          spec: { label: "雨のように降る記憶", category: "memo", scaleStat: "hp", multiplier: singleMult * e1Mult, aoe: false, toughness: 10, epGain: 0, spDelta: 0 },
          settings,
          enemyBroken,
          activeBuffs,
        });
        addDamage(evernightActor, "memo", rRes.mainDmg, "雨のように降る記憶", true, rRes.buffCount);
        if (rRes.trueDmg > 0) addDamage(evernightActor, "trueDmg", rRes.trueDmg, "雨のように降る記憶(確定)", false, rRes.buffCount);
        addEvernightMemoria(2); // スキル+1 & A4+1
        if (evernightActive && !evernightInstantUsed) {
          const enEffSpdPct = getEffectiveModsAndStats(evernightActor, activeBuffs).effMods.spdPct ?? 0;
          const eveySpd = 160 * (1 + Math.max(0, enEffSpdPct) / 100);
          evernightMemoAv = currentAv + 10000 / Math.max(160, eveySpd);
        }
      }
      onAllyAttackForRobinSummer(evernightActor);
      if (cyreneActor) addCyreneMemory(1, evernightActor.slotIndex);
      castReadyUlts();
      continue;
    }

    if (Math.abs(ahaTimeNextAv - currentAv) < 0.01) {
      triggerAhaTime();
      ahaTimeNextAv = currentAv + ahaBaseAv;
      castReadyUlts();
      continue;
    }

    const periodicActor = actors.find((a) => Math.abs(a.periodicFuaAv - currentAv) < 0.01);
    if (periodicActor && periodicActor.char.fua?.periodicAv) {
      executeSkill(periodicActor, periodicActor.char.fua.spec, true);
      const nextPeriod =
        periodicActor.char.id === "robin_summer"
          ? 10000 / Math.max(50, getEffectiveActorSpd(periodicActor) * 1.8)
          : periodicActor.char.fua.periodicAv;
      periodicActor.periodicFuaAv = currentAv + nextPeriod;
      castReadyUlts();
      continue;
    }

    const nextActor = actors.find((a) => Math.abs(a.nextAv - currentAv) < 0.01);
    if (nextActor) {
      nextActor.actionCount += 1;
      sparkleTurnSpSpent = 0;
      // サンデー：ターン開始時に「祝福されし者」-1T＆E4 EP+8
      if (nextActor.char.id === "sunday") {
        if (sundayBeatifiedTurns > 0) {
          sundayBeatifiedTurns -= 1;
          syncSundayBeatified();
        }
        if (nextActor.slot.eidolon >= 4) {
          gainEp(nextActor, 8, false);
        }
      }
      // 帰忘の流離人：ターン開始時に「灼熱＆狐の祈り」-1T
      if (nextActor.char.id === "fugue" && fugueScorchTurns > 0) {
        fugueScorchTurns -= 1;
        syncFugueFoxBuff();
      }
      // 開拓者・記憶：ターン開始時にE2 1T1回リセット
      if (nextActor.char.id === "trailblazer_remembrance") {
        tbrE2UsedThisTurn = false;
      }
      // トリビー：ターン開始時に「神の啓示」-1T＆「結界」-1T
      if (nextActor.char.id === "tribbie") {
        if (tribbieNuminosityTurns > 0) tribbieNuminosityTurns -= 1;
        if (tribbieZoneTurns > 0) tribbieZoneTurns -= 1;
        syncTribbieBuffs();
      }
      // 生命、焼滅すべし（アナイクス餅）：ターン開始時EP+10
      if (nextActor.lc.id === "life_should_be_cast_to_flames") {
        gainEp(nextActor, 10, false);
      }
      // アナイクス A2「流浪の記号」：ターン開始時に本質暴露の敵がいなければEP+30
      if (nextActor.char.id === "anaxa" && anaxaWeaknessCount < 5) {
        gainEp(nextActor, 30, false);
      }
      // ヒアンシー：ターン開始時に「雨上がり」-1T
      if (nextActor.char.id === "hyacine" && hyacineAfterRainTurns > 0) {
        hyacineAfterRainTurns -= 1;
        syncHyacineAfterRain();
      }
      // サフェル：ターン開始時に天賦追撃1T1回リセット
      if (nextActor.char.id === "cipher") {
        cipherFuaUsedThisTurn = false;
      }
      // 燃え盛る黎明のように（ファイノン餅）：通常ターン開始時に「烈日」解除
      if (nextActor.lc.id === "thus_burns_the_dawn" && dawnLcSunActive[nextActor.slotIndex]) {
        dawnLcSunActive[nextActor.slotIndex] = false;
        syncDawnLcSun(nextActor);
      }
      // アーチャー E6：ターン開始時SP+1
      if (nextActor.char.id === "archer" && nextActor.slot.eidolon >= 6) {
        sp = Math.min(maxSp, sp + 1);
        spGenerated += 1;
        nextActor.spGenCount += 1;
        checkArcherA6SpGain();
      }
      // パール A4「感受性の許容差」：味方のターン開始時にパールが「爆笑の褒美」+5
      if (pearlActor) {
        addPearlReward(5);
      }
      // 星神★アッハ 天賦：愉悦の使令(メインキャリー)のターン開始時に願力+1（上限10）
      if (aeonAhaActor && nextActor.slotIndex === 0 && nextActor.slotIndex !== aeonAhaActor.slotIndex) {
        aeonAhaActor.specialStacks = Math.min(10, aeonAhaActor.specialStacks + 1);
      }
      // 飛霄：ターン開始時に天賦追撃1T1回・E2上限リセット（A2前ターン追撃未発動なら飛黄+1）
      if (nextActor.char.id === "feixiao") {
        if (!feixiaoFuaTriggeredSinceLastTurn) {
          addFeixiaoStack(1);
        }
        feixiaoFuaTriggeredSinceLastTurn = false;
        feixiaoFuaUsedThisTurn = false;
        feixiaoE2CountThisTurn = 0;
      }
      // モゼ：ターン開始時にA2「烏羽の衣」SP回復CDリセット
      if (nextActor.char.id === "moze") {
        mozeA2SpReady = true;
      }
      // 椒丘：ターン開始時に結界継続時間-1T
      if (nextActor.char.id === "jiaoqiu" && jiaoqiuZoneTurns > 0) {
        jiaoqiuZoneTurns -= 1;
      }
      // 三月なのか・巡狩：ターン開始時にE2追撃CDリセット＆E4 EP+5
      if (nextActor.char.id === "march7th_hunt") {
        m7HuntE2UsedThisTurn = false;
        if (nextActor.slot.eidolon >= 4) {
          gainEp(nextActor, 5);
        }
      }
      // ジェイド：ターン開始時に債権回収者-1T、債権回収者のターン開始時にA2質草+3層
      if (nextActor.char.id === "jade" && jadeCollectorTurns > 0) {
        jadeCollectorTurns -= 1;
        if (jadeCollectorTurns <= 0) {
          for (let i = activeBuffs.length - 1; i >= 0; i--) {
            if (activeBuffs[i].id === "_jade_collector_spd") activeBuffs.splice(i, 1);
          }
          syncJadeBuffs();
        }
      }
      if (jadeActor && jadeCollectorTurns > 0 && nextActor.slotIndex === jadeCollectorSlot) {
        addJadePawned(3);
      }
      // ブートヒル：ターン開始時にE2 CDリセット＆九死の決闘-1T
      if (nextActor.char.id === "boothill") {
        boothillE2UsedThisTurn = false;
        if (boothillDuelTurns > 0) boothillDuelTurns -= 1;
      }
      // ロビン：ターン開始時に協奏解除＆スキル「飛翔のアリア」-1T
      if (nextActor.char.id === "robin") {
        if (currentAv >= robinConcertoEndAv) {
          syncRobinConcertoBuffs(false);
        }
        if (robinSkillTurns > 0) {
          robinSkillTurns -= 1;
          if (robinSkillTurns <= 0) {
            for (let i = activeBuffs.length - 1; i >= 0; i--) {
              if (activeBuffs[i].id === "_robin_skill_team") activeBuffs.splice(i, 1);
            }
          }
        }
      }
      // 開拓者・調和：ターン開始時にバックダンス-1T＆E4 BE配布更新
      if (nextActor.char.id === "trailblazer_harmony") {
        if (tbhBackupTurns > 0) {
          tbhBackupTurns -= 1;
          syncTbhBackupBuffs();
        }
        syncTbhE4Buff();
      }
      // アベンチュリン：ターン開始時にA6追撃カウントリセット＆バリア-1T＆A2レバレッジ更新
      if (nextActor.char.id === "aventurine") {
        aventurineA6FuaCount = 0;
        if (aventurineShieldTurns > 0) aventurineShieldTurns -= 1;
        syncAventurineBuffs();
      }
      // 黄泉 E2：ターン開始時に「残夢」+1
      if (nextActor.char.id === "acheron" && nextActor.slot.eidolon >= 2) {
        addAcheronSlashedDream(1);
      }
      // ルアン・メェイ：ターン開始時A4 EP+5＆弦外の音・結界-1T
      if (nextActor.char.id === "ruan_mei") {
        gainEp(nextActor, 5, false);
        if (rmSkillTurns > 0) rmSkillTurns -= 1;
        if (rmZoneTurns > 0) rmZoneTurns -= 1;
        syncRuanMeiBuffs();
      }
      // アルジェンティ A2「敬虔」：ターン開始時に「栄達」+1層
      if (nextActor.char.id === "argenti") {
        addArgentiApotheosis(1);
      }
      // フォフォ：ターン開始時に厄払い-1T、厄払い中の全味方ターン開始時にA6 EP+1＆治癒反応
      if (nextActor.char.id === "huohuo" && huohuoSacrificedTurns > 0) {
        huohuoSacrificedTurns -= 1;
        syncHuohuoE1Spd();
      }
      if (huohuoActor && huohuoSacrificedTurns > 0) {
        triggerHuohuoTalentHeal(nextActor.slotIndex);
      }
      // 符玄：ターン開始時に窮観の陣-1T
      if (nextActor.char.id === "fu_xuan" && fxMatrixTurns > 0) {
        fxMatrixTurns -= 1;
        syncFuXuanMatrix();
      }
      // 刃：ターン開始時に地獄変-1T
      if (nextActor.char.id === "blade" && bladeHellscapeTurns > 0) {
        bladeHellscapeTurns -= 1;
        syncBladeBuffs();
      }
      // 羅刹：ターン開始時にオートスキルCD-1T＆結界-1T(終了時白花の刻2層で自動再展開)
      if (nextActor.char.id === "luocha") {
        if (luochaAutoSkillCd > 0) luochaAutoSkillCd -= 1;
        if (luochaZoneTurns > 0) {
          luochaZoneTurns -= 1;
          if (luochaZoneTurns <= 0 && luochaFlowers >= 2) {
            luochaFlowers -= 2;
            luochaZoneTurns = 2;
          }
          syncLuochaZone();
        }
      }
      // 御空：ターン開始時に天賦通常強化CDリセット
      if (nextActor.char.id === "yukong") {
        yukongTalentCd = false;
      }
      // 銀狼（強化後）：A4「注入」ターン開始時EP+5
      if (nextActor.char.id === "silver_wolf") {
        gainEp(nextActor, 5, false);
      }
      // 開拓者・存護：A6「考えるより行動」バリア保持時に行動終了までATK+15%＆EP+5
      if (nextActor.char.id === "trailblazer_preservation") {
        if (tbpBarrierTurns > 0) {
          applyDynamicBuffs(nextActor.slotIndex, [
            { id: "tbp_a6_atk", label: "考えるより行動(ATK+15%)", target: "self", durationTurns: 1, mods: { atkPct: 15 } },
          ]);
          gainEp(nextActor, 5, false);
          tbpBarrierTurns = Math.max(0, tbpBarrierTurns - 1);
        }
      }
      // 三月なのか・存護：ターン開始時にカウンター回数リセット＆バリア経過
      if (nextActor.char.id === "march7th") {
        m7pCounterUsed = 0;
        if (m7pBarrierTurns > 0) m7pBarrierTurns -= 1;
      }
      // 丹恒：ターン開始時に天賦CD経過
      if (nextActor.char.id === "dan_heng" && dh4TalentCd > 0) {
        dh4TalentCd -= 1;
      }
      // アスター：2ターン目以降のターン開始時に蓄エネ-3層（E6で-2層、E2必殺後次ターン減少無効）
      if (nextActor.char.id === "asta") {
        astaTurnCount += 1;
        if (astaTurnCount >= 2) {
          if (astaE2Hold) {
            astaE2Hold = false;
          } else {
            const decay = nextActor.slot.eidolon >= 6 ? 2 : 3;
            astaCharge = Math.max(0, astaCharge - decay);
            syncAstaCharge();
          }
        }
      }
      // ブローニャ：ターン開始時にE1 CD＆E4回数リセット
      if (nextActor.char.id === "bronya") {
        bronyaE1Cd = false;
        bronyaE4UsedThisTurn = false;
      }
      // ゼーレ（強化後）：ターン開始時に自動スキル発動回数リセット
      if (nextActor.char.id === "seele") {
        seeleAutoSkillUsedThisTurn = false;
      }
      // ジェパード：A6「戦意」毎ターン開始時に防御力35%→攻撃力更新
      if (nextActor.char.id === "gepard") {
        syncGepardA6Atk();
      }
      // 青雀：E2 味方のターン開始時に牌を1枚取るたびにEP+1
      if (qqActor && qqActor.slot.eidolon >= 2) {
        gainEp(qqActor, 1, false);
      }
      // 停雲：A6「亨通」自身のターン開始時EP+5
      if (nextActor.char.id === "tingyun") {
        gainEp(nextActor, 5, false);
      }
      // 奇縁星魂ターン開始更新（黄泉1T1回リセット、景元4T強化経過）
      if (nextActor.char.id === "acheron") {
        acheronKienUsedThisTurn = false;
      }
      if (nextActor.char.id === "jing_yuan" && jyKienEnhTurns > 0) {
        jyKienEnhTurns -= 1;
      }
      // 彦卿：秘技2T経過＆泥の如き眠りCD経過
      if (nextActor.char.id === "yanqing" && yanqingTechTurns > 0) {
        yanqingTechTurns -= 1;
      }
      const lc23012Cd = lc23012CdMap.get(nextActor.slotIndex) ?? 0;
      if (lc23012Cd > 0) lc23012CdMap.set(nextActor.slotIndex, lc23012Cd - 1);
      // 白露：生生ターン経過＆E1生生終了時EP+8、時節は居らず1T1回リセット
      lc23013UsedThisTurn.clear();
      if (bailuActor) {
        const inv = bailuInvigTurns.get(nextActor.slotIndex) ?? 0;
        if (inv > 0) {
          const nextInv = inv - 1;
          bailuInvigTurns.set(nextActor.slotIndex, nextInv);
          if (nextInv === 0 && bailuActor.slot.eidolon >= 1) {
            gainEp(nextActor, 8, false); // E1「百脈静める甘露」
          }
        }
      }
      // 光円錐「だが戦争は終わらない」(lc_23003)：スキル後、次に行動する他味方へ1T与ダメ+30%(S5:50%)
      for (const [srcSlot, dmgVal] of Array.from(lc23003PendingDmg.entries())) {
        if (srcSlot !== nextActor.slotIndex) {
          lc23003PendingDmg.delete(srcSlot);
          applyDynamicBuffs(nextActor.slotIndex, [
            { id: `lc23003_next_dmg_${srcSlot}`, label: `だが戦争は終わらない(与ダメ+${dmgVal}%)`, target: "self", durationTurns: 1, mods: { dmgBonus: dmgVal } },
          ]);
        }
      }
      // 爻光：ターン開始時に結界継続時間-1T（0で解除）
      if (nextActor.char.id === "yaoguang" && yaoguangZoneTurns > 0) {
        yaoguangZoneTurns -= 1;
        if (yaoguangZoneTurns <= 0) {
          for (let i = activeBuffs.length - 1; i >= 0; i--) {
            if (activeBuffs[i].id === "_yaoguang_zone_team") activeBuffs.splice(i, 1);
          }
        }
      }
      // ダリア：ターン開始時に結界-1T＆天賦追撃1T1回リセット
      if (nextActor.char.id === "dahlia") {
        dahliaFuaUsedThisTurn = false;
        if (dahliaZoneTurns > 0) {
          dahliaZoneTurns -= 1;
          if (dahliaZoneTurns <= 0) {
            for (let i = activeBuffs.length - 1; i >= 0; i--) {
              if (activeBuffs[i].id === "_dahlia_zone_team") activeBuffs.splice(i, 1);
            }
          }
        }
      }
      // セイレンス：ターン開始時に結界-1T（0で解除）
      if (nextActor.char.id === "hysilens" && hysilensZoneTurns > 0) {
        hysilensZoneTurns -= 1;
        if (hysilensZoneTurns <= 0) {
          for (let i = activeBuffs.length - 1; i >= 0; i--) {
            if (activeBuffs[i].id === "_hysilens_zone_enemy" || activeBuffs[i].id === "_hysilens_e2_team") {
              activeBuffs.splice(i, 1);
            }
          }
        }
      }
      const ai = nextActor.slot.aiPolicy;
      const inFireflyCombustion =
        nextActor.char.id === "firefly" && currentAv < fireflyCombustionEndAv;
      if (nextActor.char.id === "firefly") {
        syncFireflyCombustionBuff(inFireflyCombustion);
        if (fireflyE2JustTriggered) {
          fireflyE2JustTriggered = false;
        } else {
          fireflyE2Cooldown = false;
        }
      }
      const hasEnhanced = Boolean(
        nextActor.char.enhancedSkill &&
          (nextActor.enhancedCharges > 0 ||
            inFireflyCombustion ||
            (nextActor.char.id === "jingliu" && jlTransmigration)),
      );
      // キュレネ：変身前はターン開始時に結界-1T、変身後は強化通常のみ発動
      if (nextActor.char.id === "cyrene" && !cyreneTransformed && cyreneZoneTurns > 0) {
        cyreneZoneTurns -= 1;
        syncCyreneZoneBuff();
      }
      const hasEnhancedBasic = Boolean(
        (nextActor.char.id === "pearl" && nextActor.char.enhancedBasic && nextActor.enhancedCharges > 0) ||
          (nextActor.char.id === "cyrene" && nextActor.char.enhancedBasic && cyreneTransformed) ||
          (nextActor.char.id === "saber" && nextActor.char.enhancedBasic && saberForceEnhBasic) ||
          (nextActor.char.id === "aglaea" && nextActor.char.enhancedBasic && aglaeaSupreme) ||
          (nextActor.char.id === "trailblazer_remembrance" && nextActor.char.enhancedBasic && tbrMemActive && tbrEpicStacks > 0) ||
          (nextActor.char.id === "fugue" && nextActor.char.enhancedBasic && fugueScorchTurns > 0),
      );

      let chosen: CharacterSkillSpec = nextActor.char.basic;
      if (hasEnhancedBasic && nextActor.char.enhancedBasic) {
        chosen = nextActor.char.enhancedBasic;
        if (nextActor.char.id === "pearl") {
          nextActor.enhancedCharges -= 1;
          syncPearlDeepLearningBuff();
        } else if (nextActor.char.id === "saber") {
          saberForceEnhBasic = false;
        } else if (nextActor.char.id === "trailblazer_remembrance") {
          tbrEpicStacks -= 1;
        }
      } else if (hasEnhanced && nextActor.char.enhancedSkill) {
        const isFireflyE1Free = nextActor.char.id === "firefly" && nextActor.slot.eidolon >= 1;
        const cost = isFireflyE1Free ? 0 : Math.max(0, -nextActor.char.enhancedSkill.spDelta);
        if (sp >= cost) {
          chosen = isFireflyE1Free
            ? { ...nextActor.char.enhancedSkill, spDelta: 0 }
            : nextActor.char.enhancedSkill;
          if (!inFireflyCombustion && nextActor.char.id !== "jingliu") nextActor.enhancedCharges -= 1;
        } else if (inFireflyCombustion && nextActor.char.enhancedBasic) {
          chosen = nextActor.char.enhancedBasic;
        }
      } else {
        const skillCost = Math.max(0, -nextActor.char.skill.spDelta);
        if (nextActor.char.id === "march7th_hunt" && m7HuntMasterSlot < 0 && sp >= skillCost) {
          chosen = nextActor.char.skill;
        } else if (nextActor.char.id === "jade") {
          chosen = jadeCollectorTurns <= 0 && sp >= skillCost ? nextActor.char.skill : nextActor.char.basic;
        } else if (nextActor.char.id === "boothill") {
          if (boothillDuelTurns > 0 && nextActor.char.enhancedBasic) {
            chosen = nextActor.char.enhancedBasic;
          } else {
            chosen = sp >= skillCost ? nextActor.char.skill : nextActor.char.basic;
          }
        } else if (nextActor.char.id === "aglaea") {
          chosen = !aglaeaGarmentActive && sp >= skillCost ? nextActor.char.skill : nextActor.char.basic;
        } else if (nextActor.char.id === "tribbie") {
          chosen = tribbieNuminosityTurns <= 0 && sp >= skillCost ? nextActor.char.skill : nextActor.char.basic;
        } else if (nextActor.char.id === "ruan_mei") {
          chosen = rmSkillTurns <= 0 && sp >= skillCost ? nextActor.char.skill : nextActor.char.basic;
        } else if (nextActor.char.id === "hanya") {
          chosen = !hanyaBurdenActive && sp >= skillCost ? nextActor.char.skill : nextActor.char.basic;
        } else if (nextActor.char.id === "huohuo" && huohuoSacrificedTurns <= 0 && sp >= skillCost) {
          chosen = nextActor.char.skill;
        } else if (nextActor.char.id === "fu_xuan") {
          chosen = fxMatrixTurns <= 0 && sp >= skillCost ? nextActor.char.skill : nextActor.char.basic;
        } else if (nextActor.char.id === "luka") {
          if (lukaBleedTurns <= 0 && sp >= skillCost) {
            chosen = nextActor.char.skill;
          } else if (lukaFightingWill >= 2 && nextActor.char.enhancedBasic) {
            chosen = nextActor.char.enhancedBasic;
          } else {
            chosen = sp >= skillCost ? nextActor.char.skill : nextActor.char.basic;
          }
        } else if (nextActor.char.id === "blade") {
          if (bladeHellscapeTurns > 0 && nextActor.char.enhancedBasic) {
            chosen = nextActor.char.enhancedBasic;
          } else {
            chosen = sp >= skillCost ? nextActor.char.skill : nextActor.char.basic;
          }
        } else if (nextActor.char.id === "danheng_il") {
          const totalRes = sp + dhilSquama;
          const level = Math.min(3, totalRes);
          if (level === 3) {
            const sqUsed = Math.min(3, dhilSquama);
            dhilSquama -= sqUsed;
            chosen = { ...nextActor.char.skill, spDelta: -(3 - sqUsed) };
            if (sqUsed > 0) {
              dhilKienSquamaSpent += sqUsed;
              grantRinSpReaction(nextActor, sqUsed);
              onAllySpSpentForMisha(sqUsed);
              onAllySpSpentForSparkle(sqUsed);
            }
          } else if (level === 2) {
            const sqUsed = Math.min(2, dhilSquama);
            dhilSquama -= sqUsed;
            chosen = {
              label: "天矢陰(2SP)",
              category: "enhancedBasic",
              scaleStat: "atk",
              multiplier: 3.8,
              blastRatio: 0.1579,
              toughness: 30,
              epGain: 35,
              spDelta: -(2 - sqUsed),
            };
            if (sqUsed > 0) {
              dhilKienSquamaSpent += sqUsed;
              grantRinSpReaction(nextActor, sqUsed);
              onAllySpSpentForMisha(sqUsed);
              onAllySpSpentForSparkle(sqUsed);
            }
          } else if (level === 1) {
            const sqUsed = Math.min(1, dhilSquama);
            dhilSquama -= sqUsed;
            chosen = {
              label: "瞬華(1SP)",
              category: "enhancedBasic",
              scaleStat: "atk",
              multiplier: 2.6,
              toughness: 20,
              epGain: 30,
              spDelta: -(1 - sqUsed),
            };
            if (sqUsed > 0) {
              dhilKienSquamaSpent += sqUsed;
              grantRinSpReaction(nextActor, sqUsed);
              onAllySpSpentForMisha(sqUsed);
              onAllySpSpentForSparkle(sqUsed);
            }
          } else {
            chosen = nextActor.char.basic;
          }
        } else if (nextActor.char.id === "rin_tohsaka" && (rinGemEnergy >= 15 || sp >= 7)) {
          // 遠坂凛：宝石15以上またはSP7以上なら「第二魔法の実験」（SP<=2でもSP消費0で発動可）を優先発動
          chosen = { ...nextActor.char.skill, spDelta: 0 };
        } else if (cyreneActor && !cyreneTransformed && nextActor.char.id === "cyrene" && nextActor.slot.aiPolicy !== "alwaysBasic") {
          // 未変身キュレネは追憶+3のためスキル最優先（変身後は自動で強化通常発動）
          chosen = sp >= skillCost ? nextActor.char.skill : nextActor.char.basic;
        } else if (phainon0RMode && cyreneActor && !cyreneTransformed && nextActor.char.id === "phainon") {
          // 特殊AI「ファイノン(0Rキュレネ起動)」：キュレネ起動前は通常でSP供給＆未来消費（SP潤沢時のみスキル）
          chosen = sp >= 4 && sp >= skillCost ? nextActor.char.skill : nextActor.char.basic;
        } else if (
          phainon0RMode &&
          cyreneActor &&
          !cyreneTransformed &&
          nextActor.char.id === "trailblazer_remembrance"
        ) {
          // 特殊AI「ファイノン(0Rキュレネ起動)」：記憶開拓者はミュリオン未召喚時のみスキル、以降は通常でSP供給
          chosen = !tbrMemActive && sp >= skillCost ? nextActor.char.skill : nextActor.char.basic;
        } else if (nextActor.char.id === "sparkle" && sparkleFreeSkill && nextActor.slot.aiPolicy !== "alwaysBasic") {
          // 花火 Ver.4.0強化版：3SP消費トリガー時はSP消費0でスキル発動
          sparkleFreeSkill = false;
          chosen = { ...nextActor.char.skill, spDelta: 0 };
        } else {
          // 行動AI（alwaysSkill / spPositive / buffMaintain / alwaysBasic）＋ 任意のスキル優先度(0〜100)
          const rawAi = nextActor.slot.aiPolicy as string;
          const effAi = rawAi === "auto" ? nextActor.char.defaultAI : rawAi === "phainonCyrene0R" ? "alwaysSkill" : rawAi;
          const getActorPriority = (a: ActorRuntime): number => {
            if (typeof a.slot.skillPriority === "number" && Number.isFinite(a.slot.skillPriority)) {
              return Math.max(0, Math.min(100, a.slot.skillPriority));
            }
            const aRaw = a.slot.aiPolicy as string;
            const aAi = aRaw === "auto" ? a.char.defaultAI : aRaw;
            const cost = Math.max(0, -a.char.skill.spDelta);
            if (cost === 0 && aAi !== "alwaysBasic") return 100;
            if (aAi === "buffMaintain") return a.actionCount % 3 === 1 ? 90 : 0;
            if (aAi === "alwaysSkill") return a.slotIndex === 0 ? 80 : 75;
            if (aAi === "spPositive") return 20;
            return 0;
          };

          const myPrio = getActorPriority(nextActor);
          const hasManualPrio = typeof nextActor.slot.skillPriority === "number" && Number.isFinite(nextActor.slot.skillPriority);

          if (hasManualPrio) {
            if (myPrio <= 0 || sp < skillCost) {
              chosen = nextActor.char.basic;
            } else if (myPrio >= 90 || skillCost === 0) {
              chosen = nextActor.char.skill;
            } else {
              let reservedSp = 0;
              for (const other of actors) {
                if (other === nextActor) continue;
                const oCost = Math.max(0, -other.char.skill.spDelta);
                if (oCost > 0 && getActorPriority(other) > myPrio) {
                  reservedSp += oCost;
                }
              }
              chosen = sp >= skillCost + Math.min(reservedSp, 2) ? nextActor.char.skill : nextActor.char.basic;
            }
          } else {
            const wantSkill =
              effAi === "alwaysSkill"
                ? true
                : effAi === "alwaysBasic"
                  ? false
                  : effAi === "spPositive"
                    ? sp >= Math.max(skillCost + 2, 3) || (nextActor.actionCount === 1 && nextActor.char.id !== "lingsha" && nextActor.char.id !== "danheng_terravox")
                    : nextActor.actionCount % 3 === 1;
            chosen = wantSkill && sp >= skillCost ? nextActor.char.skill : nextActor.char.basic;
          }
        }
      }

      if (chosen.spDelta > 0) {
        sp = Math.min(maxSp, sp + chosen.spDelta);
        spGenerated += chosen.spDelta;
        nextActor.spGenCount += chosen.spDelta;
        grantRinSpReaction(nextActor, chosen.spDelta);
        checkArcherA6SpGain();
        onSpRecoveredByActor(nextActor, chosen.spDelta);
      } else if (chosen.spDelta < 0) {
        const spent = Math.min(sp, -chosen.spDelta);
        sp -= spent;
        spConsumed += spent;
        nextActor.spConsumedCount += spent;
        grantRinSpReaction(nextActor, spent);
        onAllySpSpentForMisha(spent);
        onAllySpSpentForSparkle(spent);
        triggerRinLcCrownIfEligible(sparkleTurnSpSpent);
      }

      if (chosen.category === "basic" || chosen.category === "enhancedBasic") {
        nextActor.normalCount += 1;
      } else {
        nextActor.skillCount += 1;
      }

      const robinE2SpdBonus =
        robinActor && robinActor.slot.eidolon >= 2 && currentAv < robinConcertoEndAv
          ? nextActor.char.base.spd * 0.16
          : 0;
      const agCurSpd =
        (nextActor.char.id === "aglaea" && aglaeaSupreme
          ? getAglaeaEffectiveSpds().agSpd + getDynamicSpdBonus(nextActor)
          : getEffectiveActorSpd(nextActor)) + robinE2SpdBonus;
      actorLastEffSpd[nextActor.slotIndex] = agCurSpd;
      nextActor.nextAv = currentAv + 10000 / agCurSpd;

      executeSkill(nextActor, chosen, false);

      // パール 愉悦4名以上追加ターン終了時：一時付与した褒美・爆笑ネタをクリア（星神アッハ昇格時は10%保持）＆元の行動順を復元
      const pExtra = pearlExtraTurnState as { slotIndex: number; rewardBonus: number; laughBonus: number; savedNextAv: number } | null;
      if (pExtra && pExtra.slotIndex === nextActor.slotIndex) {
        const keepRatio = aeonAhaActor ? 0.1 : 0;
        const removeR = pExtra.rewardBonus * (1 - keepRatio);
        const removeL = pExtra.laughBonus * (1 - keepRatio);
        laughRewards[nextActor.slotIndex] = Math.max(0, (laughRewards[nextActor.slotIndex] ?? 0) - removeR);
        laughPool = Math.max(0, laughPool - removeL);
        nextActor.nextAv = pExtra.savedNextAv;
        pearlExtraTurnState = null;
      }

      // アーチャー「回路接続」：1発目のスキルに続き、SPが2以上ある限り最大5発まで連続発動（SP不足時は花火/凛の必殺割り込みを許可）
      if (nextActor.char.id === "archer" && chosen.category === "skill") {
        let shots = 1;
        while (shots < 5) {
          if (sp < 2) {
            castReadyUlts();
            if (sp < 2) break;
          }
          sp -= 2;
          spConsumed += 2;
          nextActor.spConsumedCount += 2;
          grantRinSpReaction(nextActor, 2);
          onAllySpSpentForMisha(2);
          onAllySpSpentForSparkle(2);
          triggerRinLcCrownIfEligible(sparkleTurnSpSpent);
          shots += 1;
          nextActor.skillCount += 1;
          executeSkill(nextActor, { ...chosen, label: `偽・螺旋剣(${shots}発目)` }, false);
          if (shots === 3 && nextActor.slot.eidolon >= 1) {
            sp = Math.min(maxSp, sp + 2);
            spGenerated += 2;
            nextActor.spGenCount += 2;
            checkArcherA6SpGain();
          }
        }
        archerCircuitStacks = 0;
      }

      // 遠坂凛 × アーチャー 連携「自在遠坂流」（アーチャーのスキル連射終了後に発動→味方SP+4）
      if (
        rinActor &&
        archerActor &&
        nextActor.char.id === "archer" &&
        chosen.category === "skill" &&
        !rinJointUsedThisTurn
      ) {
        rinJointUsedThisTurn = true;
        executeSkill(
          rinActor,
          {
            label: "自在遠坂流(連携・凛)",
            category: "fua",
            scaleStat: "atk",
            multiplier: 3.0,
            aoe: true,
            toughness: 15,
            epGain: 10,
            spDelta: 0,
            spToParty: 4,
          },
          true,
        );
        executeSkill(
          archerActor,
          {
            label: "自在遠坂流(連携・アーチャー)",
            category: "fua",
            scaleStat: "atk",
            multiplier: 3.0,
            aoe: true,
            toughness: 15,
            epGain: 10,
            spDelta: 0,
          },
          true,
        );
        grantRinSpReaction(rinActor, 4);
      }
      if (rinActor && nextActor.char.id === "rin_tohsaka") {
        rinJointUsedThisTurn = false;
      }

      if (nextActor.char.fua?.trigger === "onOwnTurn") {
        executeSkill(nextActor, nextActor.char.fua.spec, true);
      }

      triggerAllyReactions(nextActor.slotIndex, false);
      if (feixiaoLcLuminflux[nextActor.slotIndex] > 0) {
        feixiaoLcLuminflux[nextActor.slotIndex] -= 1;
      }
      if (escapadeMaskTurns[nextActor.slotIndex] > 0) {
        escapadeMaskTurns[nextActor.slotIndex] -= 1;
        syncEscapadeMask(nextActor.slotIndex);
      }
      if (nextActor.char.id === "sparkle") {
        if (sparkleTalentTurns > 0) {
          sparkleTalentTurns -= 1;
          if (sparkleTalentTurns <= 0) sparkleTalentStacks = 0;
        }
        if (sparkleCipherTurns > 0) sparkleCipherTurns -= 1;
        syncSparkleBuffs();
      }
      if (nextActor.char.id === "danheng_il") {
        dhilHeartStacks = 0;
        if (dhilOutburstCarryTurns > 0) {
          dhilOutburstCarryTurns -= 1;
          if (dhilOutburstCarryTurns <= 0) dhilOutburstStacks = 0;
        }
      }
      if (nextActor.char.id === "kafka") {
        kafkaFuaCharges = Math.min(2, kafkaFuaCharges + 1);
      }
      if (yukongActor && yukongRoaringStacks > 0) {
        if (nextActor.char.id === "yukong" && yukongJustCastSkill) {
          yukongJustCastSkill = false;
        } else {
          yukongRoaringStacks -= 1;
          if (yukongRoaringStacks <= 0) yukongUltCritActive = false;
          syncYukongBuffs();
        }
      }
      tickBuffsOnActorTurnEnd(nextActor.slotIndex);
      castReadyUlts();
      continue;
    }

    if (Math.abs(enemyNextAv - currentAv) < 0.01) {
      // ルアン・メェイ「残梅」：撃破復帰時に1度だけ再遅延（20%×(1+BE)+10%）＆復帰阻止（スタレWiki仕様）
      const ruanMei = actors.find((a) => a.char.id === "ruan_mei");
      if (enemyBroken && ruanMei && !ruanMeiRebreakUsed && rmThanatoplumApplied) {
        ruanMeiRebreakUsed = true;
        rmThanatoplumApplied = false;
        const rmEff = getEffectiveModsAndStats(ruanMei, activeBuffs);
        const rmDelay = 0.2 * (1 + rmEff.be / 100) + 0.1;
        enemyNextAv = currentAv + (10000 / Math.max(50, settings.enemySpd)) * rmDelay;
        const rmDef = calcDefMult(settings.enemyLevel, rmEff.effMods.defIgnore ?? 0);
        const rmRes = calcResMult(settings.enemyBaseRes, rmEff.effMods.resPen ?? 0);
        const rmVuln = 1 + (rmEff.effMods.vuln ?? 0) / 100;
        const rmDmg =
          BREAK_BASE_DMG_LV80 *
          0.5 *
          (0.5 + settings.enemyToughness / 120) *
          (1 + rmEff.be / 100) *
          rmDef *
          rmRes *
          rmVuln;
        addDamage(ruanMei, "break", rmDmg, "残梅(撃破遅延)", true, rmEff.buffCount);
        continue;
      }

      if (enemyBroken) {
        enemyBroken = false;
        enemyToughness = settings.enemyToughness;
        if (fugueActor) fugueExoToughness = settings.enemyToughness * 0.4;
      }
      let enemyTurnDotCount = 0;
      const bsEnemyTurnVuln = (bsEpiphanyTurns > 0 ? 25 : 0) + (kafkaE1DotVulnTurns > 0 ? 30 : 0) + (sampoUltDotVulnTurns > 0 ? 30 : 0);
      for (const a of actors) {
        if (a.char.dotSpec) {
          if (a.char.id === "jiaoqiu" && jiaoqiuAshenStacks <= 0) continue;
          if (a.char.id === "black_swan" && bsArcanaStacks <= 0) continue;
          if (a.char.id === "guinaifen" && guinaifenBurnTurns <= 0) continue;
          if (a.char.id === "kafka" && kafkaShockTurns <= 0) continue;
          if (a.char.id === "luka" && lukaBleedTurns <= 0) continue;
          const e1Mult = hysilensActor && hysilensActor.slot.eidolon >= 1 ? 1.16 : 1.0;
          const hE1Stack = a.char.id === "hysilens" && a.slot.eidolon >= 1 ? 2 : 1;
          const jqE2Mult = a.char.id === "jiaoqiu" && a.slot.eidolon >= 2 ? 480 / 180 : 1.0;
          const bsMult = a.char.id === "black_swan" ? (2.4 + Math.max(0, bsArcanaStacks - 1) * 0.12) / 2.4 : 1.0;
          const guiMult = a.char.id === "guinaifen" && guinaifenE2Enhanced ? 2.582 / 2.182 : 1.0;
          const kfMult = a.char.id === "kafka" && a.slot.eidolon >= 6 ? 4.46 / 2.9 : 1.0;
          const bs7Def = a.char.id === "black_swan" && bsArcanaStacks >= 7 ? 20 : 0;
          const lcDotDef = getReforgedLcDotDefIgnore(a);
          const dotDmg = calcDotDamage(
            a,
            settings,
            enemyBroken,
            activeBuffs,
            1.0 * e1Mult * hE1Stack * jqE2Mult * bsMult * guiMult * kfMult,
            bs7Def + lcDotDef,
            bsEnemyTurnVuln,
          );
          addDamage(a, "dot", dotDmg, `${a.char.dotSpec.label}(敵ターン)`, true);
          if (a.char.id === "guinaifen") {
            applyGuinaifenFirekiss(1);
            if (a.slot.eidolon >= 4) gainEp(a, 2, false);
          } else if (a.char.id === "jiaoqiu" && guinaifenActor) {
            applyGuinaifenFirekiss(1);
          } else if (a.char.id === "kafka" && a.slot.eidolon >= 4) {
            gainEp(a, 2, false);
          }
          if (a.char.id === "black_swan" && bsArcanaStacks >= 3 && settings.enemyCount > 1) {
            const adjCnt = Math.min(2, settings.enemyCount - 1);
            const adjDmg = calcDotDamage(
              a,
              settings,
              enemyBroken,
              activeBuffs,
              (1.8 / 2.4) * adjCnt * e1Mult,
              bs7Def + lcDotDef,
              bsEnemyTurnVuln,
            );
            addDamage(a, "dot", adjDmg, "アルカナ3層隣接拡散", false);
          }
          enemyTurnDotCount += a.char.id === "hysilens" ? (a.slot.eidolon >= 1 ? 8 : 4) : 1;
        }
        if (a.lc.id === "lc_23006" && patienceErodeTurns[a.slotIndex] > 0) {
          const e1Mult = hysilensActor && hysilensActor.slot.eidolon >= 1 ? 1.16 : 1.0;
          const erDmg = calcPatienceErodeDmg(a, 1.0 * e1Mult, bsEnemyTurnVuln);
          addDamage(a, "dot", erDmg, "遊糸(敵ターン)", false);
          if (a.char.id === "kafka" && a.slot.eidolon >= 4) gainEp(a, 2, false);
          enemyTurnDotCount += 1;
        }
      }
      if (kafkaShockTurns > 0) kafkaShockTurns -= 1;
      if (kafkaE1DotVulnTurns > 0) kafkaE1DotVulnTurns -= 1;
      if (sampoUltDotVulnTurns > 0) sampoUltDotVulnTurns -= 1;
      if (sampoWindShearTurns > 0) {
        sampoWindShearTurns -= 1;
        if (sampoWindShearTurns <= 0) {
          sampoWindShearStacks = 0;
          syncSampoDotSpec();
        }
      }
      if (hookBurnTurns > 0) hookBurnTurns -= 1;
      if (lukaBleedTurns > 0) lukaBleedTurns -= 1;
      for (let pi = 0; pi < patienceErodeTurns.length; pi++) {
        if (patienceErodeTurns[pi] > 0) patienceErodeTurns[pi] -= 1;
      }
      // ブラックスワン：敵ターン時アルカナリセット(開示保護1回)＆他DoTで再蓄積＆E4開示EP+8＆開示-1T
      if (guinaifenBurnTurns > 0) {
        guinaifenBurnTurns -= 1;
        if (guinaifenBurnTurns <= 0) guinaifenE2Enhanced = false;
      }
      if (bsActor) {
        if (bsEpiphanyTurns > 0 && bsEpiphanyKeepReady) {
          bsEpiphanyKeepReady = false;
        } else if (bsArcanaStacks > 1) {
          // Ver.4.0強化版：敵ターン時のアルカナリセットが1層→現在層数の半分（端数切捨て、最低1）に緩和
          bsArcanaStacks = Math.max(1, Math.floor(bsArcanaStacks / 2));
        }
        const otherDots = Math.max(0, enemyTurnDotCount - 1);
        if (otherDots > 0) addBsArcana(otherDots);
        if (bsEpiphanyTurns > 0) {
          if (bsActor.slot.eidolon >= 4 && bsE4EpReady) {
            bsE4EpReady = false;
            gainEp(bsActor, 8, false);
          }
          bsEpiphanyTurns -= 1;
          syncBsDynamicBuffs();
        }
      }
      // 椒丘：敵ターン経過による「焼尽」2T減衰＆結界展開中の敵行動時「焼尽」+1層（最大6回）
      if (jiaoqiuActor) {
        if (jiaoqiuAshenTurns > 0) {
          jiaoqiuAshenTurns -= 1;
          if (jiaoqiuAshenTurns <= 0) {
            jiaoqiuAshenStacks = 0;
            syncJiaoqiuAshenBuffs();
          }
        }
        if (jiaoqiuZoneTurns > 0 && jiaoqiuZoneTriggersLeft > 0) {
          jiaoqiuZoneTriggersLeft -= 1;
          addJiaoqiuAshen(1, true);
          if (acheronActor && !acheronInUlt) {
            addAcheronSlashedDream(1); // 椒丘結界の敵ターン焼尽付与→黄泉残夢+1
          }
        }
      }
      // ミーシャ：凍結状態の敵ターン時、氷属性付加ダメ ATK 30%＆凍結解除
      if (mishaActor && mishaFrozenTurns > 0) {
        mishaFrozenTurns -= 1;
        const fRes = calcSkillDamage({
          actor: mishaActor,
          spec: {
            label: "凍結解除ダメ",
            category: "additional",
            scaleStat: "atk",
            multiplier: 0.3,
            toughness: 0,
            epGain: 0,
            spDelta: 0,
          },
          settings,
          enemyBroken,
          activeBuffs,
        });
        addDamage(mishaActor, "additional", fRes.mainDmg, "凍結付加ダメ", false, fRes.buffCount);
      }
      // 鏡流：秘技1T凍結解除時HP80%氷付加ダメ＆敵全体攻撃被弾による月光/月蝕/朔望カウント
      if (jingliuActor && jlTechFreezeTurns > 0) {
        jlTechFreezeTurns -= 1;
        const jfRes = calcSkillDamage({
          actor: jingliuActor,
          spec: {
            label: "秘技凍結付加ダメ",
            category: "additional",
            scaleStat: "hp",
            multiplier: 0.8,
            toughness: 0,
            epGain: 0,
            spDelta: 0,
          },
          settings,
          enemyBroken,
          activeBuffs,
        });
        addDamage(jingliuActor, "additional", jfRes.mainDmg, "鏡流秘技凍結ダメ", false, jfRes.buffCount);
      }
      onAllyHpLossForJingliuAndLc(actors.length, -1);
      triggerHysilensZoneBonusDot(enemyTurnDotCount, "敵ターン");
      for (const a of actors) {
        gainEp(a, 10);
        // モーディス：挑発により敵攻撃の被弾でチャージ獲得（HP15%被弾 × A6倍率）
        if (a.char.id === "mydei") {
          // 血の報復中は挑発により複数敵の攻撃を引き受けるため敵数に応じてチャージ獲得
          const hitFactor = mydeiVendetta ? Math.min(1.8, Math.max(1, settings.enemyCount * 0.6)) : 1.0;
          addMydeiCharge(15 * hitFactor * mydeiA6HitChargeMult);
        }
        // アベンチュリン：バリア持ち味方被弾でブラインドベット+(味方人数+自身1)
        if (a.char.id === "aventurine" && aventurineShieldTurns > 0) {
          addAventurineBet(actors.length + 1);
        }
        // リンクス A2「事前調査」：サバイバル反応持ちの味方被弾時EP+2
        if (a.char.id === "lynx" && activeBuffs.some((b) => b.id === "lynx_survival")) {
          gainEp(a, 2, false);
        }
        // 閉ざした瞳 (lc_23011)：敵攻撃被弾でHP減少→2T味方全体与ダメ+9~15%
        if (a.lc.id === "lc_23011") {
          triggerClosedEyesLc(a);
        }
        // 着かない彼岸 (lc_23009)：敵攻撃被弾で次攻撃与ダメ+24~40%
        if (a.lc.id === "lc_23009") {
          unreachableSideBuff[a.slotIndex] = true;
        }
        // 刃：被弾でE4チェック＆失HP/チャージ+1
        if (a.char.id === "blade") {
          if (a.slot.eidolon >= 4 && bladeE4Stacks < 2) {
            bladeE4Stacks += 1;
            syncBladeBuffs();
          }
          addBladeHpLoss(0.2, true);
        }
        // 羅刹：敵攻撃被弾でオートスキル発動(2T CD、SP0、EP+30、白花の刻+1)
        if (a.char.id === "luocha" && luochaAutoSkillCd <= 0) {
          luochaAutoSkillCd = 2;
          gainEp(a, 30, false);
          addLuochaFlower(1);
        }
        // 符玄：窮観の陣中の被弾時 E4他味方EP+5＆E6累計失HP蓄積(上限120%)
        if (a.char.id === "fu_xuan" && fxMatrixTurns > 0) {
          if (a.slot.eidolon >= 4) {
            gainEp(a, Math.max(0, actors.length - 1) * 5, false);
          }
          if (a.slot.eidolon >= 6) {
            const fxHp = getEffectiveModsAndStats(a, activeBuffs).hp;
            const estPartyLoss = actors.reduce((sum, x) => sum + x.stats.hp * 0.15, 0);
            fxE6LostHp = Math.min(fxHp * 1.2, fxE6LostHp + estPartyLoss);
          }
        }
        // 雲璃：被弾時EP+15。EP>=120なら敵行動に割り込んで「構え」→「看破・滅」、未満なら天賦カウンター「閃熔」
        if (a.char.id === "yunli") {
          gainEp(a, 15);
          if (a.ep >= 120) {
            a.ep = Math.max(0, a.ep - 120);
            a.ultCount += 1;
            yunliNextCounterUltCd = true;
            executeSkill(a, a.char.ultimate, false);
            triggerYunliCounter("cull", 0);
            triggerAllyReactions(a.slotIndex, true);
          } else {
            triggerYunliCounter("normal", 0);
          }
        }
        if (a.char.id === "trailblazer_preservation") {
          tbpMagmaWill = Math.min(8, tbpMagmaWill + 1);
        }
        // 三月なのか・存護：必殺凍結解除付加ダメ(ATK60%)＆バリア保持中の天賦カウンター(上限2回/E4:3回＆DEF30%加算)
        if (a.char.id === "march7th") {
          if (m7pUltFreezePending) {
            m7pUltFreezePending = false;
            const effEhr = a.stats.ehr + (getEffectiveModsAndStats(a, activeBuffs).effMods.ehr ?? 0);
            const freezeProb = Math.min(1, 0.65 * (1 + effEhr / 100) * 0.7);
            const frzRes = calcSkillDamage({
              actor: a,
              spec: {
                label: "氷刻矢雨(凍結付加)",
                category: "additional",
                scaleStat: "atk",
                multiplier: 0.6 * freezeProb,
                aoe: true,
                toughness: 0,
                epGain: 0,
                spDelta: 0,
              },
              settings,
              enemyBroken,
              activeBuffs,
            });
            addDamage(a, "additional", frzRes.mainDmg, "氷刻矢雨(凍結付加)", false, frzRes.buffCount);
          }
          const maxCnt = a.slot.eidolon >= 4 ? 3 : 2;
          if (m7pBarrierTurns > 0 && m7pCounterUsed < maxCnt) {
            m7pCounterUsed += 1;
            const eff = getEffectiveModsAndStats(a, activeBuffs);
            const e4Add = a.slot.eidolon >= 4 && eff.atk > 0 ? (eff.def * 0.3) / eff.atk : 0;
            executeSkill(
              a,
              {
                label: "少女の特権(カウンター)",
                category: "fua",
                scaleStat: "atk",
                multiplier: 1.0 + e4Add,
                toughness: 10,
                epGain: 10,
                spDelta: 0,
              },
              true,
            );
          }
        }
        // 姫子：A2「星火」燃焼DoT（ATK 30%×敵数、2T）
        if (a.char.id === "himeko" && himekoBurnTurns > 0) {
          himekoBurnTurns -= 1;
          const eff = getEffectiveModsAndStats(a, activeBuffs);
          const defMult = calcDefMult(settings.enemyLevel, eff.effMods.defIgnore ?? 0);
          const resMult = calcResMult(settings.enemyBaseRes, eff.effMods.resPen ?? 0);
          const vulnMult = 1 + ((eff.effMods.vuln ?? 0) + (activeBuffs.some((b) => b.id === "himeko_tech_fire_vuln") ? 10 : 0)) / 100;
          const toughMult = enemyBroken ? 1.0 : 0.9;
          const dmgBonusMult = 1 + (eff.dmgBonus + (eff.effMods.categoryDmgBonus?.dot ?? 0)) / 100;
          const burnDmg = eff.atk * 0.3 * dmgBonusMult * defMult * resMult * vulnMult * toughMult * Math.max(1, settings.enemyCount);
          addDamage(a, "dot", burnDmg, "星火(燃焼DoT)", false, eff.buffCount);
        }
        // アスター：A2「火花」燃焼DoT（通常攻撃の50%＝ATK 50%、3T）
        if (a.char.id === "asta" && astaBurnTurns > 0) {
          astaBurnTurns -= 1;
          const eff = getEffectiveModsAndStats(a, activeBuffs);
          const defMult = calcDefMult(settings.enemyLevel, eff.effMods.defIgnore ?? 0);
          const resMult = calcResMult(settings.enemyBaseRes, eff.effMods.resPen ?? 0);
          const vulnMult = 1 + (eff.effMods.vuln ?? 0) / 100;
          const toughMult = enemyBroken ? 1.0 : 0.9;
          const dmgBonusMult = 1 + (eff.dmgBonus + (eff.effMods.categoryDmgBonus?.dot ?? 0)) / 100;
          const burnDmg = eff.atk * 0.5 * dmgBonusMult * defMult * resMult * vulnMult * toughMult;
          addDamage(a, "dot", burnDmg, "火花(燃焼DoT)", false, eff.buffCount);
        }
        // ジェパード：スキル凍結解除付加ダメ(ATK60%)＆E2凍結解除後1T減速-20%
        if (a.char.id === "gepard" && gepardFreezePending) {
          gepardFreezePending = false;
          const baseProb = a.slot.eidolon >= 1 ? 1.0 : 0.65;
          const effEhr = a.stats.ehr + (getEffectiveModsAndStats(a, activeBuffs).effMods.ehr ?? 0);
          const freezeProb = Math.min(1, baseProb * (1 + effEhr / 100) * 0.7);
          const frzRes = calcSkillDamage({
            actor: a,
            spec: {
              label: "震撼の一撃(凍結付加)",
              category: "additional",
              scaleStat: "atk",
              multiplier: 0.6 * freezeProb,
              toughness: 0,
              epGain: 0,
              spDelta: 0,
            },
            settings,
            enemyBroken,
            activeBuffs,
          });
          addDamage(a, "additional", frzRes.mainDmg, "震撼の一撃(凍結付加)", false, frzRes.buffCount);
          if (a.slot.eidolon >= 2) {
            gepardE2SlowTurns = 1;
            applyDynamicBuffs(a.slotIndex, [
              { id: "gepard_e2_slow", label: "E2余寒(減速-20%)", target: "enemy", durationTurns: 1, mods: {} },
            ]);
          }
        }
        // 光円錐「勝利の刹那」(lc_23005)：被弾後、自身のターン終了までDEF+24%(S5:40%)
        if (a.lc.id === "lc_23005") {
          const lcDef = 24 + (a.slot.superimpose - 1) * 4;
          applyDynamicBuffs(a.slotIndex, [
            { id: `lc23005_hit_def_${a.slotIndex}`, label: `勝利の刹那(被弾DEF+${lcDef}%)`, target: "self", durationTurns: 1, mods: { defPct: lcDef } },
          ]);
        }
        // ナターシャ：E4被弾後さらにEP+5
        if (a.char.id === "natasha" && a.slot.eidolon >= 4) {
          gainEp(a, 5, false);
        }
        // クラーラ：敵行動時カウンター（強化残りありなら320%拡散、なければ160%単体）＆「反撃の印」付与
        if (a.char.id === "clara") {
          claraMarkActive = true;
          if (claraUltEnhCount > 0) {
            claraUltEnhCount -= 1;
            executeSkill(
              a,
              {
                label: "スヴァローグ強化反撃",
                category: "fua",
                scaleStat: "atk",
                multiplier: 3.2,
                blastRatio: 0.5,
                toughness: 10,
                epGain: 5,
                spDelta: 0,
              },
              true,
            );
          } else {
            executeSkill(
              a,
              {
                label: "スヴァローグ反撃",
                category: "fua",
                scaleStat: "atk",
                multiplier: 1.6,
                toughness: 10,
                epGain: 5,
                spDelta: 0,
              },
              true,
            );
          }
        }
        // 光円錐「かけがえのないもの」(lc_23002)：被弾後1T与ダメ+24%(S5:40%)
        if (a.lc.id === "lc_23002") {
          const lcDmg = 24 + (a.slot.superimpose - 1) * 4;
          applyDynamicBuffs(a.slotIndex, [
            { id: `lc23002_hit_dmg_${a.slotIndex}`, label: `かけがえのないもの(与ダメ+${lcDmg}%)`, target: "self", durationTurns: 1, mods: { dmgBonus: lcDmg } },
          ]);
        }
        // 彦卿：呼影剣凍結解除付加ダメ(ATK50%)＆存護不在時の被弾による智剣連心解除
        if (a.char.id === "yanqing") {
          if (yanqingFreezePending) {
            yanqingFreezePending = false;
            const effEhr = a.stats.ehr + (getEffectiveModsAndStats(a, activeBuffs).effMods.ehr ?? 0);
            const freezeProb = Math.min(1, 0.65 * (1 + effEhr / 100) * 0.7) * 0.6;
            const frzRes = calcSkillDamage({
              actor: a,
              spec: { label: "呼影剣(凍結付加)", category: "additional", scaleStat: "atk", multiplier: 0.5 * freezeProb, toughness: 0, epGain: 0, spDelta: 0 },
              settings,
              enemyBroken,
              activeBuffs,
            });
            addDamage(a, "additional", frzRes.mainDmg, "呼影剣(凍結付加)", false, frzRes.buffCount);
          }
          if (!hasPreservationAlly) {
            for (let i = activeBuffs.length - 1; i >= 0; i--) {
              if (activeBuffs[i].id === "yanqing_soulsteel") activeBuffs.splice(i, 1);
            }
          }
        }
        if (a.char.fua?.trigger === "onEnemyHit") {
          executeSkill(a, a.char.fua.spec, true);
        }
        // ヒアンシー：全体被弾時にイカルン召喚中ならイカルン被弾分のEP+10も獲得＆味方全体被弾に対する自動回復
        if (a.char.id === "hyacine" && hyacineIcaSummoned) {
          gainEp(a, 10, false);
          const totalTargets = actors.length + getOtherMemospriteCount() + 1;
          addHyacineHeal((getHyacineEffHp() * 0.02 + 20) * totalTargets * (hyacineAfterRainTurns > 0 ? 2 : 1));
        }
        // 黄泉：敵行動時のデバフ発動連動で残夢獲得（Asagi実測：8必殺準拠）
        if (a.char.id === "acheron" && !acheronInUlt && acheronKienOn) {
          addAcheronSlashedDream(Math.min(2, Math.max(1, settings.enemyCount)));
        }
        // 長夜月：全体被弾によるHP減少で天賦発動（憶質+2、長夜がいれば+4＆CD+60% 2T）
        if (a.char.id === "evernight") {
          applyDynamicBuffs(a.slotIndex, [
            { id: "en_hp_loss_cd", label: "今夜、アタシと共に(CD+60%)", target: "self", durationTurns: 2, mods: { cd: 60 } },
          ]);
          addEvernightMemoria(evernightActive ? 4 : 2);
        }
        // キャストリス：敵攻撃による味方全体（＋記憶精霊）被弾HP減少を新蕾へ加算
        if (a.char.id === "castorice") {
          let totalHitLost = 0;
          for (const ally of actors) {
            totalHitLost += getEffectiveModsAndStats(ally, activeBuffs).hp * 0.12;
          }
          const activeMemos = getOtherMemospriteCount() + (hyacineIcaSummoned ? 1 : 0);
          if (activeMemos > 0) {
            totalHitLost += getEffectiveModsAndStats(a, activeBuffs).hp * 0.08 * activeMemos;
          }
          applyCastoriceHpLossReaction(totalHitLost);
        }
        // 千冶・刃：結界展開中に被弾すると因果清算チャージ+1（複数敵時は敵数分の被弾を考慮）
        if (a.char.id === "blade_senji" && currentAv < bladeSenjiZoneEndAv) {
          bladeSenjiCharge += Math.min(3, Math.max(1, settings.enemyCount));
          const cap = a.slot.eidolon >= 2 ? 7 : 9;
          if (bladeSenjiCharge >= cap) {
            bladeSenjiCharge -= cap;
            gainEp(a, 25, true);
            if (a.slot.eidolon >= 1) {
              bladeSenjiZoneEndAv += (10000 / 70) * 0.15;
            }
            executeSkill(
              a,
              {
                label: "因果清算(追撃)",
                category: "fua",
                scaleStat: "hp",
                multiplier: 0.72 + 0.96 / Math.max(1, settings.enemyCount),
                aoe: true,
                toughness: 15,
                epGain: 0,
                spDelta: 0,
              },
              true,
            );
          }
        }
      }
      timeline.push({
        av: Number(currentAv.toFixed(1)),
        round: getRound(currentAv),
        actorSlot: -1,
        actorName: "敵",
        actionLabel: enemyBroken ? "靭性復帰・攻撃" : "敵行動(被弾EP+10)",
        category: "enemy",
        damage: 0,
        spAfter: sp,
        epAfter: 0,
        enemyBroken,
      });
      tickEnemyDebuffs();
      const dh4SlowMult = dh4SlowTurns > 0 && dh4Actor ? (dh4Actor.slot.eidolon >= 6 ? 0.8 : 0.88) : 1.0;
      const rawWeltSlow = (weltSlowTurns > 0 ? 0.9 : 1.0) * (weltImprisonTurns > 0 ? 0.9 : 1.0) * (weltZeroGravTurns > 0 ? 0.95 : 1.0);
      // 複数敵環境では単体/バウンド減速が全敵の被弾EP供給を同時停止させないため平均減速に補正
      const weltSlowMult = settings.enemyCount > 1 ? 1 - (1 - rawWeltSlow) / settings.enemyCount : rawWeltSlow;
      const gepardSlowMult = gepardE2SlowTurns > 0 ? 0.8 : 1.0;
      const routSpdMult = (fireflyLcRoutTurns > 0 ? 0.8 : 1.0) * (ratioTechSlowTurns > 0 ? 0.85 : 1.0) * dh4SlowMult * weltSlowMult * gepardSlowMult;
      if (fireflyLcRoutTurns > 0) fireflyLcRoutTurns -= 1;
      if (ratioTechSlowTurns > 0) ratioTechSlowTurns -= 1;
      if (dh4SlowTurns > 0) dh4SlowTurns -= 1;
      if (weltSlowTurns > 0) weltSlowTurns -= 1;
      if (weltImprisonTurns > 0) weltImprisonTurns -= 1;
      if (weltZeroGravTurns > 0) {
        weltZeroGravTurns -= 1;
        weltZeroGravDelayCount = 0;
      }
      if (seeleE6ButterflyTurns > 0) seeleE6ButterflyTurns -= 1;
      if (servalShockTurns > 0) servalShockTurns -= 1;
      if (gepardE2SlowTurns > 0) gepardE2SlowTurns -= 1;
      enemyNextAv = currentAv + 10000 / Math.max(50, settings.enemySpd * routSpdMult);
      castReadyUlts();
    }
  }

  const totalDamage = actors.reduce((acc, a) => acc + a.totalDamage, 0);
  const partyDpa = settings.totalAv > 0 ? totalDamage / settings.totalAv : 0;

  if (sp === 0 && spConsumed > spGenerated + settings.startSp) {
    warnings.push("SPが枯渇気味です。サポーターの行動AIを「SP温存」や「通常優先」にすると安定します。");
  }

  const charSummaries: CharSimSummary[] = actors.map((a) => ({
    slotIndex: a.slotIndex,
    charId: a.char.id,
    charName: a.char.name,
    element: a.char.element,
    totalDamage: Math.round(a.totalDamage),
    dpa: Math.round(a.totalDamage / Math.max(1, settings.totalAv)),
    sharePct: totalDamage > 0 ? (a.totalDamage / totalDamage) * 100 : 0,
    actionCount: a.actionCount,
    ultCount: a.ultCount,
    actionCounts: {
      normal: a.normalCount,
      skill: a.skillCount,
      ultimate: a.ultCount,
      fua: a.fuaCount,
      spGenerated: a.spGenCount,
      spConsumed: a.spConsumedCount,
      spNet: a.spGenCount - a.spConsumedCount,
    },
    roundDamages: a.roundDamages,
    breakdown: a.breakdown,
    stats: a.stats,
  }));

  return {
    totalDamage: Math.round(totalDamage),
    totalAv: settings.totalAv,
    partyDpa: Math.round(partyDpa),
    charSummaries,
    timeline,
    spGenerated,
    spConsumed,
    breakCount,
    warnings,
  };
}
