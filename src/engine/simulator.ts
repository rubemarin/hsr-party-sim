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
}): { mainDmg: number; superBreakDmg: number; trueDmg: number; buffCount: number } {
  const { actor, spec, settings, enemyBroken, activeBuffs, isAhaTime } = params;
  const eff = getEffectiveModsAndStats(actor, activeBuffs);

  const defIgnore = (eff.effMods.defIgnore ?? 0) + (spec.extraDefIgnore ?? 0);
  const defMult = calcDefMult(settings.enemyLevel, defIgnore);
  const resMult = calcResMult(settings.enemyBaseRes, eff.effMods.resPen ?? 0);
  const vulnMult = 1 + (eff.effMods.vuln ?? 0) / 100;
  const toughMult = enemyBroken ? 1.0 : 0.9;
  const targetMult = calcTargetMult(spec, settings.enemyCount);
  const catBonus = eff.effMods.categoryDmgBonus?.[spec.category] ?? 0;
  const dmgBonusMult = 1 + (eff.dmgBonus + catBonus + (spec.extraDmgPct ?? 0)) / 100;

  let mainDmg = 0;

  if (spec.scaleStat === "break") {
    mainDmg = 0;
  } else if (spec.scaleStat === "elation" || isAhaTime) {
    const elSpec = actor.char.elationSpec;
    const elPower = 1 + eff.elationPower / 100;
    const elCoeff = ((elSpec?.elationCoeff ?? 1.5) + (eff.effMods.elationCoeff ?? 0)) * 0.42;
    const laughMult = 1 + (elSpec?.laughAvg ?? 10) * 0.02;
    const cr = Math.min(100, eff.cr + (spec.extraCr ?? 0)) / 100;
    const cd = (eff.cd + (spec.extraCd ?? 0)) / 100;
    const critMult = 1 + cr * cd;
    const baseVal = actor.char.archetype === "elationDef" ? eff.def : eff.atk;
    mainDmg =
      baseVal *
      spec.multiplier *
      elPower *
      elCoeff *
      laughMult *
      dmgBonusMult *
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

    mainDmg =
      scaleVal *
      spec.multiplier *
      dmgBonusMult *
      critMult *
      defMult *
      resMult *
      vulnMult *
      toughMult *
      targetMult *
      actor.eidolonDmgMult;
  }

  // 超撃破ダメージ（スタレWiki公式式：基礎値 × 削靭/10 × (1+撃破特攻) × 超撃破倍率 × (1+撃破与ダメ枠) × 防御 × 耐性 × 被ダメ）
  let superBreakDmg = 0;
  const totalSbMult = eff.superBreakMult + (spec.superBreakBonus ?? 0);
  const canSuperBreak = enemyBroken || totalSbMult >= 150;
  if (canSuperBreak && totalSbMult > 0 && spec.toughness > 0) {
    const effToughness = spec.toughness * (1 + eff.breakEff / 100);
    const breakDmgMult = 1 + (eff.effMods.breakDmgBonus ?? 0) / 100;
    superBreakDmg =
      BREAK_BASE_DMG_LV80 *
      (effToughness / 10) *
      (1 + eff.be / 100) *
      (totalSbMult / 100) *
      breakDmgMult *
      defMult *
      resMult *
      vulnMult *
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
): number {
  const dot = actor.char.dotSpec;
  if (!dot) return 0;
  const eff = getEffectiveModsAndStats(actor, activeBuffs);
  const stacks = dot.stacks ?? 1;
  const defIgnore = (eff.effMods.defIgnore ?? 0) + (dot.defIgnore ?? 0);
  const defMult = calcDefMult(settings.enemyLevel, defIgnore);
  const resMult = calcResMult(settings.enemyBaseRes, eff.effMods.resPen ?? 0);
  const vulnMult = 1 + (eff.effMods.vuln ?? 0) / 100;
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

  // 常時パーティバフ＆キャリー限定バフを集計
  const sharedTeamModsList: (StatMods | undefined)[] = [];
  const carryOnlyModsList: (StatMods | undefined)[] = [];
  let maxSp = settings.maxSp;

  for (const r of resolved) {
    const char = r.char!;
    const lc = r.lc!;
    const relic = r.relic!;
    const planar = r.planar!;
    const eid = getEidolonMods(char, r.slot.eidolon);

    sharedTeamModsList.push(
      char.teamBuffs,
      scaleLcMods(lc.teamBuffs, r.slot.superimpose, lc.superimposeScale),
      relic.teamBuffs,
      planar.teamBuffs,
      eid.team,
    );
    carryOnlyModsList.push(char.carryBuffs, eid.carry);
    if (planar.firstSlotAtkPct && r.idx !== 0) {
      carryOnlyModsList.push({ atkPct: planar.firstSlotAtkPct });
    }
    if (char.id === "sparkle") maxSp = Math.max(maxSp, 7);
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
    const startEp = char.base.maxEp * (char.startEpRatio ?? 0.5) + (lc.epOnStart ?? 0);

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

  const applyDynamicBuffs = (sourceSlot: number, defs?: DynamicBuffDef[]) => {
    if (!defs || defs.length === 0) return;
    for (const def of defs) {
      const existing = activeBuffs.find(
        (b) => b.id === def.id && b.sourceSlot === sourceSlot,
      );
      const maxStacks = def.maxStacks ?? 1;
      if (existing) {
        existing.remainingTurns = Math.max(existing.remainingTurns, def.durationTurns);
        existing.stacks = Math.min(maxStacks, existing.stacks + 1);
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
  };

  const tickBuffsOnActorTurnEnd = (slotIndex: number) => {
    for (let i = activeBuffs.length - 1; i >= 0; i--) {
      const b = activeBuffs[i];
      const shouldTick =
        (b.target === "self" && b.sourceSlot === slotIndex) ||
        (b.target === "carry" && slotIndex === 0) ||
        (b.target === "team" && b.sourceSlot === slotIndex);
      if (shouldTick) {
        b.remainingTurns -= 1;
        if (b.remainingTurns <= 0) activeBuffs.splice(i, 1);
      }
    }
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

  const hasElationParty = actors.some(
    (a) => a.char.path === "elation" || a.char.elationSpec,
  );
  let ahaTimeNextAv = hasElationParty ? 80 : Infinity;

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
    if (toughness <= 0 || enemyBroken) return;
    const eff = getEffectiveModsAndStats(actor, activeBuffs);
    const effTough = toughness * (1 + eff.breakEff / 100);
    enemyToughness -= effTough;
    if (enemyToughness <= 0) {
      enemyToughness = 0;
      enemyBroken = true;
      breakCount += 1;
      const defMult = calcDefMult(settings.enemyLevel, eff.effMods.defIgnore ?? 0);
      const resMult = calcResMult(settings.enemyBaseRes, eff.effMods.resPen ?? 0);
      const vulnMult = 1 + (eff.effMods.vuln ?? 0) / 100;
      const breakDmgMult = 1 + (eff.effMods.breakDmgBonus ?? 0) / 100;
      const elemMult = ELEMENT_BREAK_MULT[actor.char.element];
      const maxToughMult = 0.5 + settings.enemyToughness / 120;
      const breakDmg =
        BREAK_BASE_DMG_LV80 *
        elemMult *
        maxToughMult *
        (1 + eff.be / 100) *
        breakDmgMult *
        defMult *
        resMult *
        vulnMult;
      addDamage(actor, "break", breakDmg, "弱点撃破", true, eff.buffCount);

      // スタレWiki準拠：基本遅延25% ＋ 属性別追加遅延（量子もつれ20%×(1+BE) / 虚数禁錮30%×(1+BE) / 氷凍結50%）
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
    }
  };

  const gainEp = (actor: ActorRuntime, amount: number, flat = false) => {
    if (amount <= 0) return;
    if (actor.char.specialUltStacks) return;
    const mult = flat ? 1 : actor.stats.err / 100;
    actor.ep = Math.min(actor.maxEp, actor.ep + amount * mult);
  };

  const executeSkill = (
    actor: ActorRuntime,
    spec: CharacterSkillSpec,
    isFromAllyTrigger = false,
  ) => {
    // 行動固有の動的バフ/デバフを先に付与（デバフ付与→ダメージ判定の順）
    applyDynamicBuffs(actor.slotIndex, spec.appliesBuffs);

    const { mainDmg, superBreakDmg, trueDmg, buffCount } = calcSkillDamage({
      actor,
      spec,
      settings,
      enemyBroken,
      activeBuffs,
    });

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

    applyToughness(actor, spec.toughness);
    gainEp(actor, spec.epGain + (isFromAllyTrigger ? 0 : (actor.lc.epOnAction ?? 0)));

    if (actor.char.specialUltStacks && !isFromAllyTrigger) {
      actor.specialStacks += 1;
    }

    if (spec.triggersDotDetonate && spec.triggersDotDetonate > 0) {
      for (const a of actors) {
        if (a.char.dotSpec) {
          const detDmg = calcDotDamage(a, settings, enemyBroken, activeBuffs, spec.triggersDotDetonate);
          addDamage(a, "dot", detDmg, `${a.char.dotSpec.label}(起爆)`, true);
        }
      }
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
      sp = Math.min(maxSp, sp + spec.spToParty);
      spGenerated += spec.spToParty;
      actor.spGenCount += spec.spToParty;
    }
    if (isFromAllyTrigger && (spec.category === "fua" || spec.category === "memo" || spec.category === "elation")) {
      actor.fuaCount += 1;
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
      if (!isUlt && other.char.fua?.trigger === "everyNActions") {
        other.fuaCounter += 1;
        if (other.fuaCounter >= (other.char.fua.everyN ?? 2)) {
          other.fuaCounter = 0;
          executeSkill(other, other.char.fua.spec, true);
        }
      }
      if (!isUlt && other.char.fua?.trigger === "onAllyAction" && other.slotIndex !== actingSlot) {
        other.fuaCounter += 1;
        if (other.fuaCounter >= (other.char.fua.everyN ?? 2)) {
          other.fuaCounter = 0;
          executeSkill(other, other.char.fua.spec, true);
        }
      }
    }
  };

  const canCastUlt = (a: ActorRuntime): boolean => {
    // ホタル完全燃焼カウントダウン中（固定速度70 = 142.86AV）は必殺発動不可（スタレWiki仕様）
    if (a.char.id === "firefly" && currentAv < fireflyCombustionEndAv) {
      return false;
    }
    if (a.char.specialUltStacks) {
      return a.specialStacks >= a.char.specialUltStacks;
    }
    return a.maxEp > 0 && a.ep >= a.maxEp - 0.01;
  };

  const triggerAhaTime = () => {
    for (const a of actors) {
      if (!a.char.elationSpec) continue;
      const ahaSpec: CharacterSkillSpec = {
        label: "アッハタイム",
        category: "elation",
        scaleStat: "elation",
        multiplier: a.char.elationSpec.ahaTimeMultiplier,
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
      });
      addDamage(a, "elation", mainDmg, "アッハタイム", true, buffCount);
      if (trueDmg > 0) addDamage(a, "trueDmg", trueDmg, "アッハ(確定)", false, buffCount);
      gainEp(a, 10);
    }
  };

  const castReadyUlts = () => {
    let safety = 0;
    while (safety < 12) {
      const ready = actors.find((a) => canCastUlt(a));
      if (!ready) break;
      safety += 1;
      if (ready.char.specialUltStacks) {
        ready.specialStacks -= ready.char.specialUltStacks;
      } else {
        ready.ep = 0;
      }
      ready.ultCount += 1;
      // 固定速度カウントダウン起動（ホタル: 速度70=142.86AV / ロビン: 速度90=111.11AV）
      if (ready.char.id === "firefly") {
        fireflyCombustionEndAv = currentAv + 10000 / 70;
      }
      if (ready.char.id === "robin") {
        robinConcertoEndAv = currentAv + 10000 / 90;
        ready.nextAv = robinConcertoEndAv;
      }
      if (ready.char.enhancedChargesOnUlt) {
        ready.enhancedCharges = Math.max(ready.enhancedCharges, ready.char.enhancedChargesOnUlt);
      }
      executeSkill(ready, ready.char.ultimate, false);

      if (ready.lc.spOnUlt) {
        sp = Math.min(maxSp, sp + ready.lc.spOnUlt);
        spGenerated += ready.lc.spOnUlt;
        ready.spGenCount += ready.lc.spOnUlt;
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
      triggerAllyReactions(ready.slotIndex, true);
    }
  };

  // 開幕バフ & 秘技フェーズ (AV = 0)
  for (const a of actors) {
    applyDynamicBuffs(a.slotIndex, a.char.onStartBuffs);
    if (a.char.technique) {
      executeSkill(a, a.char.technique, true);
    }
  }
  castReadyUlts();

  // メインAVループ
  let iter = 0;
  const MAX_ITER = 600;

  while (iter < MAX_ITER) {
    iter += 1;

    let minAv = Math.min(enemyNextAv, ahaTimeNextAv);
    for (const a of actors) {
      if (a.nextAv < minAv) minAv = a.nextAv;
      if (a.periodicFuaAv < minAv) minAv = a.periodicFuaAv;
    }

    if (minAv > settings.totalAv + 0.001) break;
    currentAv = minAv;

    if (Math.abs(ahaTimeNextAv - currentAv) < 0.01) {
      triggerAhaTime();
      ahaTimeNextAv = currentAv + 80;
      castReadyUlts();
      continue;
    }

    const periodicActor = actors.find((a) => Math.abs(a.periodicFuaAv - currentAv) < 0.01);
    if (periodicActor && periodicActor.char.fua?.periodicAv) {
      executeSkill(periodicActor, periodicActor.char.fua.spec, true);
      periodicActor.periodicFuaAv = currentAv + periodicActor.char.fua.periodicAv;
      castReadyUlts();
      continue;
    }

    const nextActor = actors.find((a) => Math.abs(a.nextAv - currentAv) < 0.01);
    if (nextActor) {
      nextActor.actionCount += 1;
      const ai = nextActor.slot.aiPolicy;
      const inFireflyCombustion =
        nextActor.char.id === "firefly" && currentAv < fireflyCombustionEndAv;
      const hasEnhanced = Boolean(
        nextActor.char.enhancedSkill &&
          (nextActor.enhancedCharges > 0 || inFireflyCombustion),
      );

      let chosen: CharacterSkillSpec = nextActor.char.basic;
      if (hasEnhanced && nextActor.char.enhancedSkill) {
        const cost = Math.max(0, -nextActor.char.enhancedSkill.spDelta);
        if (sp >= cost) {
          chosen = nextActor.char.enhancedSkill;
          if (!inFireflyCombustion) nextActor.enhancedCharges -= 1;
        }
      } else {
        const skillCost = Math.max(0, -nextActor.char.skill.spDelta);
        if (ai !== "auto") {
          const wantSkill =
            ai === "alwaysSkill"
              ? true
              : ai === "alwaysBasic"
                ? false
                : ai === "spPositive"
                  ? sp >= Math.max(skillCost + 2, 3) || nextActor.actionCount === 1
                  : nextActor.actionCount % 3 === 1;
          chosen = wantSkill && sp >= skillCost ? nextActor.char.skill : nextActor.char.basic;
        } else {
          // 自動AI SP消費優先度:
          // 1. SP0の攻撃 > 2. バフ維持 > 3. メイン行動短縮 > 4. メインアタッカー > 5. サブアタッカー > 6. 耐久キャラ
          const isSustain = (a: ActorRuntime) =>
            a.char.path === "abundance" ||
            a.char.path === "preservation" ||
            a.char.id === "hyacine";
          const isAdvancer = (a: ActorRuntime) =>
            (a.char.skill.actionAdvanceTarget ?? 0) > 0;
          const isBuffRefreshTurn = (a: ActorRuntime) =>
            a.char.defaultAI === "buffMaintain" && a.actionCount % 3 === 1;

          const getSpPriority = (a: ActorRuntime): number => {
            const cost = Math.max(0, -a.char.skill.spDelta);
            if (cost === 0 && a.char.defaultAI !== "alwaysBasic") return 1; // SP0の攻撃
            if (isBuffRefreshTurn(a)) return 2; // バフ維持
            if (isAdvancer(a)) return 3; // メインの行動短縮
            if (a.slotIndex === 0 && a.char.defaultAI !== "alwaysBasic") return 4; // アタッカーのスキル
            if (!isSustain(a) && a.char.defaultAI === "alwaysSkill") return 5; // サブアタスキル
            if (isSustain(a)) return 6; // 耐久キャラのスキル
            return 5;
          };

          const myRank = getSpPriority(nextActor);

          // そもそもスキルを撃つべきタイミングか（バフ維持の非更新ターン・通常特化は通常攻撃）
          const wantsSkillThisTurn =
            skillCost === 0
              ? nextActor.char.defaultAI !== "alwaysBasic"
              : nextActor.char.defaultAI === "alwaysBasic"
                ? false
                : nextActor.char.defaultAI === "buffMaintain"
                  ? isBuffRefreshTurn(nextActor)
                  : true;

          if (!wantsSkillThisTurn || sp < skillCost) {
            chosen = nextActor.char.basic;
          } else if (myRank <= 2) {
            // 1. SP0の攻撃 / 2. バフ維持 → 最優先で発動
            chosen = nextActor.char.skill;
          } else {
            // 自分より高優先（Rankが小さい）の味方が直近で必要とするSPを予約する
            let reservedSp = 0;
            for (const other of actors) {
              if (other === nextActor) continue;
              const oCost = Math.max(0, -other.char.skill.spDelta);
              if (oCost <= 0) continue;
              const oRank = getSpPriority(other);
              // 次に行動する高優先キャラ（あるいは1枠目メインアタッカー）のSPを確保
              if (oRank < myRank) {
                const nextActionIsBuffRefresh =
                  other.char.defaultAI === "buffMaintain" && (other.actionCount + 1) % 3 === 1;
                const otherNeedsSp =
                  oRank === 2
                    ? nextActionIsBuffRefresh
                    : oRank === 3 || oRank === 4 || other.char.defaultAI === "alwaysSkill";
                if (otherNeedsSp) {
                  reservedSp += oCost;
                }
              }
            }

            if (myRank === 3) {
              // メイン行動短縮（サンデー・花火・ブローニャ）：バフ維持分のみ意識し、基本は発動
              chosen = nextActor.char.skill;
            } else if (myRank === 4) {
              // メインアタッカー：基本は発動（バフ維持・行動短縮にSPが必要でもSP残っていれば撃つ）
              chosen = nextActor.char.skill;
            } else if (myRank === 5) {
              // サブアタッカー：高優先キャラのSPを最低1残せる場合のみスキル
              const needReserve = Math.min(reservedSp, 2);
              chosen = sp >= skillCost + needReserve ? nextActor.char.skill : nextActor.char.basic;
            } else {
              // 6. 耐久キャラ：
              // ・spPositive耐久は初手またはSPに十分余裕がある時(reservedSp+2以上)のみ
              // ・ヒアンシー等スキル型耐久は高優先キャラのSPを確保した上で余裕があればスキル
              const isSpPositiveSustain = nextActor.char.defaultAI === "spPositive";
              const extraBuffer = isSpPositiveSustain ? 2 : 1;
              const requiredSp =
                reservedSp > 0
                  ? skillCost + Math.min(reservedSp, 2) + (isSpPositiveSustain ? 1 : 0)
                  : isSpPositiveSustain && nextActor.actionCount > 1
                    ? skillCost + extraBuffer
                    : skillCost;
              chosen = sp >= requiredSp ? nextActor.char.skill : nextActor.char.basic;
            }
          }
        }
      }

      if (chosen.spDelta > 0) {
        sp = Math.min(maxSp, sp + chosen.spDelta);
        spGenerated += chosen.spDelta;
        nextActor.spGenCount += chosen.spDelta;
      } else if (chosen.spDelta < 0) {
        const spent = Math.min(sp, -chosen.spDelta);
        sp -= spent;
        spConsumed += spent;
        nextActor.spConsumedCount += spent;
      }

      if (chosen.category === "basic" || chosen.category === "enhancedBasic") {
        nextActor.normalCount += 1;
      } else {
        nextActor.skillCount += 1;
      }

      nextActor.nextAv = currentAv + 10000 / nextActor.stats.spd;

      executeSkill(nextActor, chosen, false);

      if (nextActor.char.fua?.trigger === "onOwnTurn") {
        executeSkill(nextActor, nextActor.char.fua.spec, true);
      }

      triggerAllyReactions(nextActor.slotIndex, false);
      tickBuffsOnActorTurnEnd(nextActor.slotIndex);
      castReadyUlts();
      continue;
    }

    if (Math.abs(enemyNextAv - currentAv) < 0.01) {
      // ルアン・メェイ「残梅」：撃破復帰時に1度だけ再遅延（20%×(1+BE)+10%）＆復帰阻止（スタレWiki仕様）
      const ruanMei = actors.find((a) => a.char.id === "ruan_mei");
      if (enemyBroken && ruanMei && !ruanMeiRebreakUsed) {
        ruanMeiRebreakUsed = true;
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
      }
      for (const a of actors) {
        if (a.char.dotSpec) {
          const dotDmg = calcDotDamage(a, settings, enemyBroken, activeBuffs, 1.0);
          addDamage(a, "dot", dotDmg, `${a.char.dotSpec.label}(敵ターン)`, true);
        }
      }
      for (const a of actors) {
        gainEp(a, 10);
        if (a.char.fua?.trigger === "onEnemyHit") {
          executeSkill(a, a.char.fua.spec, true);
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
      enemyNextAv = currentAv + 10000 / Math.max(50, settings.enemySpd);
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
