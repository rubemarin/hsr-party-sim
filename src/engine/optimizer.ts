import type {
  BodyMainStat,
  CharacterDef,
  FeetMainStat,
  LightConeDef,
  OrbMainStat,
  PartySlotConfig,
  RelicSetDef,
  RopeMainStat,
  SimSettings,
} from "../types/sim";
import { SUB_ROLL_AVG } from "./constants";
import { runSimulation } from "./simulator";
import { maxFreeRollsForSub } from "./stats";

export interface StatsOptResult {
  slots: PartySlotConfig[];
  beforeDpa: number;
  afterDpa: number;
}

function getMainCandidates(char: CharacterDef): {
  body: BodyMainStat[];
  feet: FeetMainStat[];
  orb: OrbMainStat[];
  rope: RopeMainStat[];
} {
  const arch = char.archetype;
  if (arch === "superBreak") {
    return {
      body: [char.defaultMains.body, "atkPct", "hpPct"],
      feet: ["spd", "atkPct"],
      orb: [char.defaultMains.orb, "atkPct", "hpPct"],
      rope: ["be", "err"],
    };
  }
  if (arch === "dot") {
    return {
      body: ["ehr", "atkPct"],
      feet: ["spd", "atkPct"],
      orb: ["elemDmg", "atkPct"],
      rope: ["atkPct", "err"],
    };
  }
  if (arch === "critHp") {
    return {
      body: ["cr", "cd", "hpPct"],
      feet: ["spd", "hpPct"],
      orb: ["elemDmg", "hpPct"],
      rope: ["hpPct", "err"],
    };
  }
  if (arch === "critDef" || arch === "elationDef") {
    return {
      body: [char.defaultMains.body, "cr", "cd", "defPct"],
      feet: ["spd", "defPct"],
      orb: ["elemDmg", "defPct"],
      rope: ["err", "defPct"],
    };
  }
  if (arch === "supportSpd" || arch === "supportHp" || arch === "supportAtk") {
    return {
      body: [char.defaultMains.body],
      feet: ["spd", char.defaultMains.feet],
      orb: [char.defaultMains.orb],
      rope: ["err", char.defaultMains.rope],
    };
  }
  // critAtk / elationAtk
  return {
    body: ["cr", "cd", "atkPct"],
    feet: ["spd", "atkPct"],
    orb: ["elemDmg", "atkPct"],
    rope: ["atkPct", "err"],
  };
}

function unique<T>(arr: T[]): T[] {
  return [...new Set(arr)];
}

/**
 * メインステータス（胴・脚・珠・縄）＋速度ブレークポイント＋サブステータスを一括最適化し、
 * 現在のパーティ＆総AV条件でパーティDPAが最大化するステータス構成を返す。
 */
export function optimizePartyStats(params: {
  slots: PartySlotConfig[];
  settings: SimSettings;
  getChar: (id: string) => CharacterDef | undefined;
  getLc: (id: string) => LightConeDef | undefined;
  getRelic: (id: string) => RelicSetDef | undefined;
}): StatsOptResult {
  const { slots, settings, getChar, getLc, getRelic } = params;

  const evalSlots = (candidate: PartySlotConfig[]) =>
    runSimulation({ slots: candidate, settings, getChar, getLc, getRelic });

  const initialRes = evalSlots(slots);
  const beforeDpa = initialRes.partyDpa;

  // 手動サブステと手動速度をリセットして最適化開始
  let bestSlots: PartySlotConfig[] = slots.map((s) => ({
    ...s,
    mains: { ...s.mains },
    targetSpdOverride: undefined,
    manualSubRolls: undefined,
  }));
  let bestRes = evalSlots(bestSlots);

  // ① メインステータス最適化（胴・珠・縄をまず最適化。脚はステップ②で速度ブレークポイントと同時探索）
  for (let idx = 0; idx < bestSlots.length; idx++) {
    const char = getChar(bestSlots[idx].charId);
    if (!char) continue;
    const cand = getMainCandidates(char);

    for (const part of ["body", "orb", "rope"] as const) {
      const options = unique(cand[part]);
      if (options.length <= 1) continue;
      let bestOpt = bestSlots[idx].mains[part];
      for (const opt of options) {
        const trialSlots = bestSlots.map((s, i) =>
          i === idx ? { ...s, mains: { ...s.mains, [part]: opt } } : s,
        );
        const trialRes = evalSlots(trialSlots);
        if (trialRes.partyDpa > bestRes.partyDpa) {
          bestRes = trialRes;
          bestOpt = opt;
        }
      }
      bestSlots = bestSlots.map((s, i) =>
        i === idx ? { ...s, mains: { ...s.mains, [part]: bestOpt } } : s,
      );
    }
  }

  // 総AVに応じた行動回数増加ブレークポイント（250AVなら 120.1 / 160.1 / 200.1 / 240.1 / 280.1）
  const totalAv = Math.max(50, settings.totalAv);
  const actionBreakpoints: number[] = [];
  for (let k = 2; k <= 9; k++) {
    actionBreakpoints.push(Number(((10000 * k) / totalAv + 0.1).toFixed(1)));
  }

  // ② 脚メインステ × 速度ブレークポイント＆サブステ同時最適化（収束するまで最大6パス）
  for (let pass = 0; pass < 6; pass++) {
    let improvedInPass = false;
    for (let idx = 0; idx < bestSlots.length; idx++) {
      const char = getChar(bestSlots[idx].charId);
      if (!char) continue;
      const feetOptions = unique(getMainCandidates(char).feet);

      const prevFeet = bestSlots[idx].mains.feet;
      const prevTarget = bestSlots[idx].targetSpdOverride;
      let localBestFeet = prevFeet;
      let localBestTarget = prevTarget;
      let localBestDpa = bestRes.partyDpa;
      let localBestSpdRoll = bestRes.charSummaries[idx]?.stats.subRolls.spd ?? 0;

      for (const feetOpt of feetOptions) {
        const maxSpdRoll = Math.min(
          settings.freeRolls,
          maxFreeRollsForSub("spd", { ...bestSlots[idx].mains, feet: feetOpt }),
        );
        const zeroSlots = bestSlots.map((s, i) =>
          i === idx ? { ...s, mains: { ...s.mains, feet: feetOpt }, targetSpdOverride: 1 } : s,
        );
        const zeroRes = evalSlots(zeroSlots);
        const zeroSpd = zeroRes.charSummaries[idx]?.stats.spd ?? 100;

        // 探索候補：速度0ロール + 全ロール刻み + 行動数境界速度（120.1 / 160.1 / 200.1 / 240.1 等）
        const targetSet = new Set<number>([1]);
        for (let r = 1; r <= maxSpdRoll; r++) {
          targetSet.add(Number((zeroSpd + r * SUB_ROLL_AVG.spd - 0.05).toFixed(2)));
        }
        const maxReach = zeroSpd + maxSpdRoll * SUB_ROLL_AVG.spd;
        for (const bp of actionBreakpoints) {
          if (bp > zeroSpd && bp <= maxReach + 0.1) {
            targetSet.add(bp);
          }
        }

        for (const target of targetSet) {
          const trialSlots = bestSlots.map((s, i) =>
            i === idx ? { ...s, mains: { ...s.mains, feet: feetOpt }, targetSpdOverride: target } : s,
          );
          const trialRes = evalSlots(trialSlots);
          const trialSpdRoll = trialRes.charSummaries[idx]?.stats.subRolls.spd ?? 0;

          if (
            trialRes.partyDpa > localBestDpa ||
            (trialRes.partyDpa === localBestDpa && trialSpdRoll < localBestSpdRoll)
          ) {
            localBestDpa = trialRes.partyDpa;
            localBestFeet = feetOpt;
            localBestTarget = target;
            localBestSpdRoll = trialSpdRoll;
            bestRes = trialRes;
          }
        }
      }

      if (localBestFeet !== prevFeet || localBestTarget !== prevTarget) {
        improvedInPass = true;
        bestSlots = bestSlots.map((s, i) =>
          i === idx
            ? { ...s, mains: { ...s.mains, feet: localBestFeet }, targetSpdOverride: localBestTarget }
            : s,
        );
      }
    }
    if (!improvedInPass) break;
  }

  const finalRes = evalSlots(bestSlots);
  return {
    slots: bestSlots,
    beforeDpa,
    afterDpa: finalRes.partyDpa,
  };
}
