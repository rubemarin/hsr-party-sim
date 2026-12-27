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

  // ② 第1段階：主要速度帯×脚の「4人完全同時」全探索（最大 ~1,000通り）
  type CoarseCand = { feet: FeetMainStat; target: number };
  const coarseLists: CoarseCand[][] = bestSlots.map((slot, idx) => {
    const char = getChar(slot.charId);
    if (!char) return [{ feet: slot.mains.feet, target: 1 }];
    const feetOpts = unique(getMainCandidates(char).feet);
    const dmgFeet = feetOpts.find((f) => f !== "spd");
    const hasSpdFeet = feetOpts.includes("spd");
    const cands: CoarseCand[] = [];
    const seen = new Set<string>();
    const pushCand = (feet: FeetMainStat, target: number) => {
      const key = `${feet}:${target}`;
      if (!seen.has(key)) {
        seen.add(key);
        cands.push({ feet, target });
      }
    };

    const bp120 = actionBreakpoints.find((b) => b >= 119) ?? 120.1;
    const bp160 = actionBreakpoints.find((b) => b >= 159) ?? 160.1;
    const bp200 = actionBreakpoints.find((b) => b >= 199) ?? 200.1;

    if (dmgFeet) {
      pushCand(dmgFeet, 1); // 火力靴・速度サブステ0
      const zRes = evalSlots(
        bestSlots.map((s, i) => (i === idx ? { ...s, mains: { ...s.mains, feet: dmgFeet }, targetSpdOverride: 1 } : s)),
      );
      const zSpd = zRes.charSummaries[idx]?.stats.spd ?? 100;
      const maxR = Math.min(settings.freeRolls, maxFreeRollsForSub("spd", { ...slot.mains, feet: dmgFeet }));
      if (bp120 > zSpd + 0.5 && bp120 <= zSpd + maxR * SUB_ROLL_AVG.spd) {
        pushCand(dmgFeet, bp120);
      }
    }
    if (hasSpdFeet) {
      const zRes = evalSlots(
        bestSlots.map((s, i) => (i === idx ? { ...s, mains: { ...s.mains, feet: "spd" }, targetSpdOverride: 1 } : s)),
      );
      const zSpd = zRes.charSummaries[idx]?.stats.spd ?? 120;
      const maxR = Math.min(settings.freeRolls, maxFreeRollsForSub("spd", { ...slot.mains, feet: "spd" }));
      const maxReach = zSpd + maxR * SUB_ROLL_AVG.spd;
      pushCand("spd", 1); // 速度靴・サブステ0
      if (bp160 > zSpd + 0.5 && bp160 <= maxReach + 0.1) pushCand("spd", bp160);
      if (bp200 > zSpd + 0.5 && bp200 <= maxReach + 0.1) pushCand("spd", bp200);
      // 行動順調整・-1調整用の中間帯（135 / 145 など）も1つ追加（総数上限を超えない範囲）
      if (cands.length < 5 && 135 > zSpd + 2 && 135 < bp160 - 5 && 135 <= maxReach) {
        pushCand("spd", 135);
      }
    }
    // 5候補上限に収める（最大 5^4 = 625通りで高速に4人同時全探索）
    return cands.slice(0, 5);
  });

  type TopEntry = { slots: PartySlotConfig[]; dpa: number };
  const topSeeds: TopEntry[] = [{ slots: bestSlots, dpa: bestRes.partyDpa }];
  const recordSeed = (candSlots: PartySlotConfig[], dpa: number) => {
    if (topSeeds.length < 3) {
      topSeeds.push({ slots: candSlots, dpa });
      topSeeds.sort((a, b) => b.dpa - a.dpa);
    } else if (dpa > topSeeds[topSeeds.length - 1].dpa) {
      topSeeds[topSeeds.length - 1] = { slots: candSlots, dpa };
      topSeeds.sort((a, b) => b.dpa - a.dpa);
    }
  };

  // 再帰で全スロット同時探索（最大 5^4 = 625回、重い編成でも画面が固まらないよう時間上限付き）
  const coarseStart = Date.now();
  const COARSE_BUDGET_MS = 1800;
  let coarseTimedOut = false;
  const curChoice: CoarseCand[] = new Array(bestSlots.length);
  const dfsCoarse = (slotIdx: number) => {
    if (coarseTimedOut) return;
    if (slotIdx === bestSlots.length) {
      if (Date.now() - coarseStart > COARSE_BUDGET_MS) {
        coarseTimedOut = true;
        return;
      }
      const trialSlots = bestSlots.map((s, i) => ({
        ...s,
        mains: { ...s.mains, feet: curChoice[i].feet },
        targetSpdOverride: curChoice[i].target,
      }));
      const trialRes = evalSlots(trialSlots);
      recordSeed(trialSlots, trialRes.partyDpa);
      return;
    }
    for (const c of coarseLists[slotIdx]) {
      curChoice[slotIdx] = c;
      dfsCoarse(slotIdx + 1);
      if (coarseTimedOut) return;
    }
  };
  dfsCoarse(0);

  // ③ 第2段階：初期解＋上位3起点それぞれから「脚 × 1ロール刻み速度」の精密仕上げ（重い編成は上位1起点＋初期解）
  const seedsToRun: PartySlotConfig[][] = [bestSlots];
  const maxCoarseSeeds = coarseTimedOut ? 1 : topSeeds.length;
  for (let si = 0; si < maxCoarseSeeds; si++) {
    seedsToRun.push(topSeeds[si].slots);
  }
  const refineCandidate = (seedSlots: PartySlotConfig[]) => {
    let curSlots = seedSlots.map((s) => ({ ...s, mains: { ...s.mains } }));
    let curRes = evalSlots(curSlots);

    for (let pass = 0; pass < 6; pass++) {
      let improvedInPass = false;
      for (let idx = 0; idx < curSlots.length; idx++) {
        const char = getChar(curSlots[idx].charId);
        if (!char) continue;
        const feetOptions = unique(getMainCandidates(char).feet);

        const prevFeet = curSlots[idx].mains.feet;
        const prevTarget = curSlots[idx].targetSpdOverride;
        let localBestFeet = prevFeet;
        let localBestTarget = prevTarget;
        let localBestDpa = curRes.partyDpa;
        let localBestSpdRoll = curRes.charSummaries[idx]?.stats.subRolls.spd ?? 0;

        for (const feetOpt of feetOptions) {
          const maxSpdRoll = Math.min(
            settings.freeRolls,
            maxFreeRollsForSub("spd", { ...curSlots[idx].mains, feet: feetOpt }),
          );
          const zeroSlots = curSlots.map((s, i) =>
            i === idx ? { ...s, mains: { ...s.mains, feet: feetOpt }, targetSpdOverride: 1 } : s,
          );
          const zeroRes = evalSlots(zeroSlots);
          const zeroSpd = zeroRes.charSummaries[idx]?.stats.spd ?? 100;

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
            const trialSlots = curSlots.map((s, i) =>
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
              curRes = trialRes;
            }
          }
        }

        if (localBestFeet !== prevFeet || localBestTarget !== prevTarget) {
          improvedInPass = true;
          curSlots = curSlots.map((s, i) =>
            i === idx
              ? { ...s, mains: { ...s.mains, feet: localBestFeet }, targetSpdOverride: localBestTarget }
              : s,
          );
        }
      }
      if (!improvedInPass) break;
    }

    // 速度決定後に胴・珠・縄の最適メインステを1パスだけ再確認
    for (let idx = 0; idx < curSlots.length; idx++) {
      const char = getChar(curSlots[idx].charId);
      if (!char) continue;
      const cand = getMainCandidates(char);
      for (const part of ["body", "orb", "rope"] as const) {
        const options = unique(cand[part]);
        if (options.length <= 1) continue;
        let bestOpt = curSlots[idx].mains[part];
        for (const opt of options) {
          const trialSlots = curSlots.map((s, i) =>
            i === idx ? { ...s, mains: { ...s.mains, [part]: opt } } : s,
          );
          const trialRes = evalSlots(trialSlots);
          if (trialRes.partyDpa > curRes.partyDpa) {
            curRes = trialRes;
            bestOpt = opt;
          }
        }
        curSlots = curSlots.map((s, i) =>
          i === idx ? { ...s, mains: { ...s.mains, [part]: bestOpt } } : s,
        );
      }
    }

    return { slots: curSlots, res: curRes };
  };

  for (const seedSlots of seedsToRun) {
    const refined = refineCandidate(seedSlots);
    if (refined.res.partyDpa > bestRes.partyDpa) {
      bestRes = refined.res;
      bestSlots = refined.slots;
    }
  }

  const finalRes = evalSlots(bestSlots);
  return {
    slots: bestSlots,
    beforeDpa,
    afterDpa: finalRes.partyDpa,
  };
}
