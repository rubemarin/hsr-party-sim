import type {
  CharacterDef,
  CharacterSkillSpec,
  CharSimSummary,
  ComputedCharStats,
  DamageCategory,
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

interface ActorRuntime {
  slotIndex: number;
  slot: PartySlotConfig;
  char: CharacterDef;
  lc: LightConeDef;
  relic: RelicSetDef;
  planar: RelicSetDef;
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

function calcSkillDamage(params: {
  actor: ActorRuntime;
  spec: CharacterSkillSpec;
  settings: SimSettings;
  enemyBroken: boolean;
  isAhaTime?: boolean;
}): { mainDmg: number; superBreakDmg: number; trueDmg: number } {
  const { actor, spec, settings, enemyBroken, isAhaTime } = params;
  const { stats, allMods } = actor;

  const defIgnore = (allMods.defIgnore ?? 0) + (spec.extraDefIgnore ?? 0);
  const defMult = calcDefMult(settings.enemyLevel, defIgnore);
  const resMult = calcResMult(settings.enemyBaseRes, allMods.resPen ?? 0);
  const vulnMult = 1 + (allMods.vuln ?? 0) / 100;
  const toughMult = enemyBroken ? 1.0 : 0.9;
  const targetMult = calcTargetMult(spec, settings.enemyCount);
  const catBonus = allMods.categoryDmgBonus?.[spec.category] ?? 0;
  const dmgBonusMult = 1 + (stats.dmgBonus + catBonus + (spec.extraDmgPct ?? 0)) / 100;

  let mainDmg = 0;

  if (spec.scaleStat === "break") {
    // 純粋撃破系スキルは超撃破枠で主計算
    mainDmg = 0;
  } else if (spec.scaleStat === "elation" || isAhaTime) {
    // 愉悦・アッハタイム計算式: 基準値 × 愉悦係数 × (1 + 愉悦度) × 会心期待値 × 防御/耐性/被ダメ
    const elSpec = actor.char.elationSpec;
    const elPower = 1 + stats.elationPower / 100;
    const elCoeff = ((elSpec?.elationCoeff ?? 1.5) + (allMods.elationCoeff ?? 0)) * 0.45;
    const laughMult = 1 + (elSpec?.laughAvg ?? 10) * 0.02;
    const cr = Math.min(100, stats.cr + (spec.extraCr ?? 0)) / 100;
    const cd = (stats.cd + (spec.extraCd ?? 0)) / 100;
    const critMult = 1 + cr * cd;
    const baseVal =
      actor.char.archetype === "elationDef" ? stats.def : stats.atk;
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
        ? stats.hp
        : spec.scaleStat === "def"
          ? stats.def
          : stats.atk;
    const cr = Math.min(100, stats.cr + (spec.extraCr ?? 0)) / 100;
    const cd = (stats.cd + (spec.extraCd ?? 0)) / 100;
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

  // 超撃破ダメージ（敵撃破中、またはダリア等の非撃破時超撃破付与時は常時発動）
  let superBreakDmg = 0;
  const totalSbMult = stats.superBreakMult + (spec.superBreakBonus ?? 0);
  const canSuperBreak = enemyBroken || totalSbMult >= 150;
  if (canSuperBreak && totalSbMult > 0 && spec.toughness > 0) {
    const effToughness = spec.toughness * (1 + stats.breakEff / 100);
    superBreakDmg =
      BREAK_BASE_DMG_LV80 *
      (effToughness / 10) *
      (1 + stats.be / 100) *
      (totalSbMult / 100) *
      defMult *
      resMult *
      vulnMult *
      targetMult *
      actor.eidolonDmgMult;
  }

  // 確定ダメージ（キュレネ・ロビン夏空・アッハ等の真ダメ枠）
  const trueDmgMult = (allMods.trueDmgMult ?? 0) / 100;
  const trueDmg = trueDmgMult > 0 ? (mainDmg + superBreakDmg) * trueDmgMult : 0;

  return { mainDmg, superBreakDmg, trueDmg };
}

function calcDotDamage(actor: ActorRuntime, settings: SimSettings, enemyBroken: boolean, detonateMult = 1.0): number {
  const dot = actor.char.dotSpec;
  if (!dot) return 0;
  const stacks = dot.stacks ?? 1;
  const defIgnore = (actor.allMods.defIgnore ?? 0) + (dot.defIgnore ?? 0);
  const defMult = calcDefMult(settings.enemyLevel, defIgnore);
  const resMult = calcResMult(settings.enemyBaseRes, actor.allMods.resPen ?? 0);
  const vulnMult = 1 + (actor.allMods.vuln ?? 0) / 100;
  const toughMult = enemyBroken ? 1.0 : 0.9;
  const catBonus = actor.allMods.categoryDmgBonus?.dot ?? 0;
  const dmgBonusMult = 1 + (actor.stats.dmgBonus + catBonus) / 100;
  const trueMult = 1 + (actor.allMods.trueDmgMult ?? 0) / 100;

  return (
    actor.stats.atk *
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

  // 1. 解決済み定義を取得
  const resolved = slots.map((slot, idx) => {
    const char = getChar(slot.charId);
    const lc = getLc(slot.lcId);
    const relic = getRelic(slot.relicId);
    const planar = getRelic(slot.planarId);
    return { idx, slot, char, lc, relic, planar };
  });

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

  // 2. パーティ全体バフ＆キャリー（スロット0）限定バフを集計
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
    // 花火がいる場合は最大SP+2
    if (char.id === "sparkle") maxSp = Math.max(maxSp, 7);
  }

  const sharedTeamMods = mergeStatMods(sharedTeamModsList);
  const carryMods = mergeStatMods([sharedTeamMods, ...carryOnlyModsList]);

  // 3. 各キャラのステータス計算＆ランタイム初期化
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
    const startEp =
      char.base.maxEp * (char.startEpRatio ?? 0.5) + (lc.epOnStart ?? 0);

    return {
      slotIndex: r.idx,
      slot: r.slot,
      char,
      lc,
      relic,
      planar,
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
      fuaCounter: 0,
      periodicFuaAv:
        char.fua?.trigger === "periodicAv" && char.fua.periodicAv
          ? char.fua.periodicAv
          : Infinity,
      totalDamage: 0,
      breakdown: {},
    };
  });

  // 4. 戦闘状態初期化
  const timeline: TimelineEvent[] = [];
  let currentAv = 0;
  let sp = Math.min(maxSp, settings.startSp);
  let spGenerated = 0;
  let spConsumed = 0;
  let enemyToughness = settings.enemyToughness;
  let enemyBroken = false;
  let breakCount = 0;
  let enemyNextAv = 10000 / Math.max(50, settings.enemySpd);

  // 愉悦（アッハタイム）管理：パーティ内に愉悦キャラがいる場合、80AVごとにアッハタイム発生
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
  ) => {
    if (dmg <= 0) return;
    actor.totalDamage += dmg;
    actor.breakdown[cat] = (actor.breakdown[cat] ?? 0) + dmg;
    if (recordTimeline) {
      timeline.push({
        av: Number(currentAv.toFixed(1)),
        round: getRound(currentAv),
        actorSlot: actor.slotIndex,
        actorName: actor.char.name,
        actionLabel: label,
        category: cat,
        damage: Math.round(dmg),
        spAfter: sp,
        epAfter: Math.round(actor.ep),
        enemyBroken,
      });
    }
  };

  const applyToughness = (actor: ActorRuntime, toughness: number) => {
    if (toughness <= 0 || enemyBroken) return;
    const eff = toughness * (1 + actor.stats.breakEff / 100);
    enemyToughness -= eff;
    if (enemyToughness <= 0) {
      enemyToughness = 0;
      enemyBroken = true;
      breakCount += 1;
      // 撃破ダメージ計上
      const defMult = calcDefMult(settings.enemyLevel, actor.allMods.defIgnore ?? 0);
      const resMult = calcResMult(settings.enemyBaseRes, actor.allMods.resPen ?? 0);
      const vulnMult = 1 + (actor.allMods.vuln ?? 0) / 100;
      const elemMult = ELEMENT_BREAK_MULT[actor.char.element];
      const maxToughMult = 0.5 + settings.enemyToughness / 120;
      const breakDmg =
        BREAK_BASE_DMG_LV80 *
        elemMult *
        maxToughMult *
        (1 + actor.stats.be / 100) *
        defMult *
        resMult *
        vulnMult;
      addDamage(actor, "break", breakDmg, "弱点撃破", true);
      // 撃破による敵行動遅延 (+25% AV)
      enemyNextAv += (10000 / Math.max(50, settings.enemySpd)) * 0.25;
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
    const { mainDmg, superBreakDmg, trueDmg } = calcSkillDamage({
      actor,
      spec,
      settings,
      enemyBroken,
    });

    const totalHit = mainDmg + superBreakDmg + trueDmg;
    if (mainDmg > 0) {
      addDamage(actor, spec.category, mainDmg, spec.label, true);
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
      });
    }

    if (superBreakDmg > 0) {
      addDamage(actor, "superBreak", superBreakDmg, `${spec.label}(超撃破)`, mainDmg <= 0);
    }
    if (trueDmg > 0) {
      addDamage(actor, "trueDmg", trueDmg, `${spec.label}(確定)`, false);
    }

    applyToughness(actor, spec.toughness);
    gainEp(actor, spec.epGain + (isFromAllyTrigger ? 0 : (actor.lc.epOnAction ?? 0)));

    // 特殊必殺スタック加算
    if (actor.char.specialUltStacks && !isFromAllyTrigger) {
      actor.specialStacks += 1;
    }

    // 持続ダメージ起爆
    if (spec.triggersDotDetonate && spec.triggersDotDetonate > 0) {
      for (const a of actors) {
        if (a.char.dotSpec) {
          const detDmg = calcDotDamage(a, settings, enemyBroken, spec.triggersDotDetonate);
          addDamage(a, "dot", detDmg, `${a.char.dotSpec.label}(起爆)`, true);
        }
      }
    }

    // 行動順引き上げ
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

    // EP / SP 配布
    if (spec.energyToTarget && actors[0]) {
      gainEp(actors[0], spec.energyToTarget, true);
    }
    if (spec.energyToParty) {
      for (const a of actors) gainEp(a, spec.energyToParty, true);
    }
    if (spec.spToParty && spec.spToParty > 0) {
      sp = Math.min(maxSp, sp + spec.spToParty);
      spGenerated += spec.spToParty;
    }
  };

  const triggerAllyReactions = (actingSlot: number, isUlt: boolean) => {
    for (const other of actors) {
      // 特殊必殺スタック（黄泉/キャストリス等）
      if (other.slotIndex !== actingSlot && other.char.gainStackOnAllyAction) {
        other.specialStacks += other.char.gainStackOnAllyAction;
      }
      // 味方攻撃ごとの付加ダメージ（トリビー・ロビン・ヒアンシー餅・爻光など）
      if (other.char.additionalPerAllyAction && (other.slotIndex !== actingSlot || isUlt)) {
        const { mainDmg, superBreakDmg, trueDmg } = calcSkillDamage({
          actor: other,
          spec: other.char.additionalPerAllyAction,
          settings,
          enemyBroken,
        });
        addDamage(other, other.char.additionalPerAllyAction.category, mainDmg, other.char.additionalPerAllyAction.label, false);
        if (superBreakDmg > 0) addDamage(other, "superBreak", superBreakDmg, "付加(超撃破)", false);
        if (trueDmg > 0) addDamage(other, "trueDmg", trueDmg, "付加(確定)", false);
      }
      // 味方必殺連動の追撃（トリビー等）
      if (isUlt && other.char.fua?.trigger === "onAllyUltimate" && other.slotIndex !== actingSlot) {
        executeSkill(other, other.char.fua.spec, true);
      }
      // 味方行動N回ごとの追撃（ダリア・カフカ・不死途・千治刃等）
      if (!isUlt && other.char.fua?.trigger === "everyNActions") {
        other.fuaCounter += 1;
        const n = other.char.fua.everyN ?? 2;
        if (other.fuaCounter >= n) {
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
    if (a.char.specialUltStacks) {
      return a.specialStacks >= a.char.specialUltStacks;
    }
    return a.maxEp > 0 && a.ep >= a.maxEp - 0.01;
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
      if (ready.char.enhancedChargesOnUlt) {
        ready.enhancedCharges = Math.max(ready.enhancedCharges, ready.char.enhancedChargesOnUlt);
      }
      executeSkill(ready, ready.char.ultimate, false);

      // 必殺後SP回復（光円錐効果）
      if (ready.lc.spOnUlt) {
        sp = Math.min(maxSp, sp + ready.lc.spOnUlt);
        spGenerated += ready.lc.spOnUlt;
      }
      // 鷹4セット 25%行動順引き上げ
      if (ready.relic.actionAdvanceOnUlt) {
        const baseAv = 10000 / ready.stats.spd;
        ready.nextAv = Math.max(
          currentAv,
          ready.nextAv - baseAv * (ready.relic.actionAdvanceOnUlt / 100),
        );
      }
      // アッハタイム即時発動
      if (ready.char.ultimate.triggersElationTime && hasElationParty) {
        triggerAhaTime();
      }
      triggerAllyReactions(ready.slotIndex, true);
    }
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
      const { mainDmg, trueDmg } = calcSkillDamage({
        actor: a,
        spec: ahaSpec,
        settings,
        enemyBroken,
        isAhaTime: true,
      });
      addDamage(a, "elation", mainDmg, "アッハタイム", true);
      if (trueDmg > 0) addDamage(a, "trueDmg", trueDmg, "アッハ(確定)", false);
      gainEp(a, 10);
    }
  };

  // 5. 秘技フェーズ (AV = 0)
  for (const a of actors) {
    if (a.char.technique) {
      executeSkill(a, a.char.technique, true);
    }
  }
  castReadyUlts();

  // 6. メインAVシミュレーションループ
  let iter = 0;
  const MAX_ITER = 600;

  while (iter < MAX_ITER) {
    iter += 1;

    // 次に到来する最小AVを探す
    let minAv = Math.min(enemyNextAv, ahaTimeNextAv);
    for (const a of actors) {
      if (a.nextAv < minAv) minAv = a.nextAv;
      if (a.periodicFuaAv < minAv) minAv = a.periodicFuaAv;
    }

    if (minAv > settings.totalAv + 0.001) break;
    currentAv = minAv;

    // 優先度1: アッハタイム
    if (Math.abs(ahaTimeNextAv - currentAv) < 0.01) {
      triggerAhaTime();
      ahaTimeNextAv = currentAv + 80;
      castReadyUlts();
      continue;
    }

    // 優先度2: 定期召喚物 / 精霊（神君・龍霊・イカルン等）
    const periodicActor = actors.find((a) => Math.abs(a.periodicFuaAv - currentAv) < 0.01);
    if (periodicActor && periodicActor.char.fua?.periodicAv) {
      executeSkill(periodicActor, periodicActor.char.fua.spec, true);
      periodicActor.periodicFuaAv = currentAv + periodicActor.char.fua.periodicAv;
      castReadyUlts();
      continue;
    }

    // 優先度3: キャラターン
    const nextActor = actors.find((a) => Math.abs(a.nextAv - currentAv) < 0.01);
    if (nextActor) {
      nextActor.actionCount += 1;
      const ai = nextActor.slot.aiPolicy;
      const hasEnhanced = Boolean(nextActor.char.enhancedSkill && nextActor.enhancedCharges > 0);

      let chosen: CharacterSkillSpec = nextActor.char.basic;
      if (hasEnhanced && nextActor.char.enhancedSkill) {
        const cost = Math.max(0, -nextActor.char.enhancedSkill.spDelta);
        if (sp >= cost) {
          chosen = nextActor.char.enhancedSkill;
          nextActor.enhancedCharges -= 1;
        }
      } else {
        const skillCost = Math.max(0, -nextActor.char.skill.spDelta);
        const wantSkill =
          ai === "alwaysSkill"
            ? true
            : ai === "alwaysBasic"
              ? false
              : ai === "spPositive"
                ? sp >= Math.max(skillCost + 2, 3) || nextActor.actionCount === 1
                : ai === "buffMaintain"
                  ? nextActor.actionCount % 3 === 1
                  : // auto: スロット0は常にスキル優先、他はSP余裕時または初回
                    nextActor.slotIndex === 0 || sp >= skillCost + 1 || nextActor.actionCount === 1;

        if (wantSkill && sp >= skillCost) {
          chosen = nextActor.char.skill;
        } else {
          chosen = nextActor.char.basic;
        }
      }

      // SP収支更新
      if (chosen.spDelta > 0) {
        sp = Math.min(maxSp, sp + chosen.spDelta);
        spGenerated += chosen.spDelta;
      } else if (chosen.spDelta < 0) {
        const spent = Math.min(sp, -chosen.spDelta);
        sp -= spent;
        spConsumed += spent;
      }

      // 次ターンAVを先に設定（スキル内の自身行動順引き上げが反映されるように）
      nextActor.nextAv = currentAv + 10000 / nextActor.stats.spd;

      executeSkill(nextActor, chosen, false);

      // 自身ターン連動追撃
      if (nextActor.char.fua?.trigger === "onOwnTurn") {
        executeSkill(nextActor, nextActor.char.fua.spec, true);
      }

      triggerAllyReactions(nextActor.slotIndex, false);
      castReadyUlts();
      continue;
    }

    // 優先度4: 敵ターン
    if (Math.abs(enemyNextAv - currentAv) < 0.01) {
      if (enemyBroken) {
        enemyBroken = false;
        enemyToughness = settings.enemyToughness;
      }
      // 敵ターン開始時の持続ダメージ処理
      for (const a of actors) {
        if (a.char.dotSpec) {
          const dotDmg = calcDotDamage(a, settings, enemyBroken, 1.0);
          addDamage(a, "dot", dotDmg, `${a.char.dotSpec.label}(敵ターン)`, true);
        }
      }
      // 敵行動による味方被弾EP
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
      enemyNextAv = currentAv + 10000 / Math.max(50, settings.enemySpd);
      castReadyUlts();
    }
  }

  // 7. 結果集計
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
