import type {
  CharacterDef,
  LightConeDef,
  PartySlotConfig,
  RelicSetDef,
  SimSettings,
  SubStatKey,
} from "../types/sim";
import { runSimulation } from "./simulator";
import { maxFreeRollsForSub } from "./stats";

export interface SubstatOptResult {
  slots: PartySlotConfig[];
  beforeDpa: number;
  afterDpa: number;
}

function getCandidateSubs(char: CharacterDef): SubStatKey[] {
  const arch = char.archetype;
  if (arch === "superBreak") {
    return ["be", "atkPct", "cr", "cd", "hpPct"];
  }
  if (arch === "dot") {
    return ["atkPct", "ehr", "cr", "cd", "be"];
  }
  if (arch === "critHp") {
    return ["cr", "cd", "hpPct", "hpFlat"];
  }
  if (arch === "critDef" || arch === "elationDef") {
    return ["cr", "cd", "defPct", "defFlat"];
  }
  if (arch === "supportHp") {
    return ["hpPct", "cd", "cr", "be", "ehr"];
  }
  if (arch === "supportAtk") {
    return ["atkPct", "cd", "cr", "ehr", "be"];
  }
  if (arch === "supportSpd") {
    return ["cd", "cr", "atkPct", "ehr", "be", "hpPct", "defPct"];
  }
  // critAtk / elationAtk
  return ["cr", "cd", "atkPct", "be", "ehr", "atkFlat"];
}

/**
 * 速度（spdロール数）とメインステータスは一切変更せず、
 * 残りの自由サブステロールのみを実戦パーティDPA最大化に向けて最適配分する。
 */
export function optimizePartySubstats(params: {
  slots: PartySlotConfig[];
  settings: SimSettings;
  getChar: (id: string) => CharacterDef | undefined;
  getLc: (id: string) => LightConeDef | undefined;
  getRelic: (id: string) => RelicSetDef | undefined;
}): SubstatOptResult {
  const { slots, settings, getChar, getLc, getRelic } = params;

  const evalSlots = (candidate: PartySlotConfig[]) =>
    runSimulation({ slots: candidate, settings, getChar, getLc, getRelic });

  const initialRes = evalSlots(slots);
  const beforeDpa = initialRes.partyDpa;

  // 現在の各キャラの自由サブステ配分（速度ロール数を含む）をそのまま初期値として抽出
  let bestSlots: PartySlotConfig[] = slots.map((slot, idx) => {
    const summary = initialRes.charSummaries[idx];
    const subRolls = summary?.stats.subRolls ?? {};
    const manual: Partial<Record<SubStatKey, number>> = {};
    for (const [k, v] of Object.entries(subRolls)) {
      const key = k as SubStatKey;
      const freeCount = key === "spd" ? (v ?? 0) : Math.max(0, (v ?? 0) - settings.fixedRollsPerStat);
      if (freeCount > 0) manual[key] = freeCount;
    }
    return {
      ...slot,
      mains: { ...slot.mains },
      manualSubRolls: manual,
    };
  });

  let bestDpa = beforeDpa;
  const startTime = Date.now();
  const TIME_BUDGET_MS = 2500;

  // 各キャラについて、速度ロール数を固定したまま非速度サブステを山登り最適化
  for (let idx = 0; idx < bestSlots.length; idx++) {
    if (Date.now() - startTime > TIME_BUDGET_MS) break;
    const slot = bestSlots[idx];
    const char = getChar(slot.charId);
    if (!char) continue;

    const cands = getCandidateSubs(char);
    const curManual: Partial<Record<SubStatKey, number>> = { ...(slot.manualSubRolls ?? {}) };
    const fixedSpd = curManual.spd ?? 0;

    // 1) もし自由ロール枠に余りがあれば、DPAが最も伸びる非速度サブステで埋める
    const sumUsed = () =>
      Object.values(curManual).reduce((acc, v) => acc + (v ?? 0), 0);

    while (sumUsed() < settings.freeRolls) {
      if (Date.now() - startTime > TIME_BUDGET_MS) break;
      let bestAddKey: SubStatKey | null = null;
      let bestAddDpa = -1;
      for (const k of cands) {
        const cur = curManual[k] ?? 0;
        if (cur >= maxFreeRollsForSub(k, slot.mains)) continue;
        const nextManual = { ...curManual, [k]: cur + 1, spd: fixedSpd };
        const trialSlots = bestSlots.map((s, i) =>
          i === idx ? { ...s, manualSubRolls: nextManual } : s,
        );
        const dpa = evalSlots(trialSlots).partyDpa;
        if (dpa > bestAddDpa) {
          bestAddDpa = dpa;
          bestAddKey = k;
        }
      }
      if (!bestAddKey) break;
      curManual[bestAddKey] = (curManual[bestAddKey] ?? 0) + 1;
      bestSlots = bestSlots.map((s, i) =>
        i === idx ? { ...s, manualSubRolls: { ...curManual, spd: fixedSpd } } : s,
      );
      if (bestAddDpa > bestDpa) bestDpa = bestAddDpa;
    }

    // 2) 1ロール付け替え（from -> to、どちらも spd 以外）でDPAが伸びる限り反復
    for (let step = 0; step < 30; step++) {
      if (Date.now() - startTime > TIME_BUDGET_MS) break;
      const activeFromKeys = (Object.keys(curManual) as SubStatKey[]).filter(
        (k) => k !== "spd" && (curManual[k] ?? 0) > 0,
      );
      if (activeFromKeys.length === 0) break;

      let bestPair: { from: SubStatKey; to: SubStatKey; dpa: number } | null = null;

      for (const from of activeFromKeys) {
        for (const to of cands) {
          if (from === to) continue;
          const toCur = curManual[to] ?? 0;
          if (toCur >= maxFreeRollsForSub(to, slot.mains)) continue;

          const nextManual: Partial<Record<SubStatKey, number>> = {
            ...curManual,
            [from]: (curManual[from] ?? 0) - 1,
            [to]: toCur + 1,
            spd: fixedSpd,
          };
          if ((nextManual[from] ?? 0) <= 0) delete nextManual[from];

          const trialSlots = bestSlots.map((s, i) =>
            i === idx ? { ...s, manualSubRolls: nextManual } : s,
          );
          const dpa = evalSlots(trialSlots).partyDpa;
          if (dpa > bestDpa + 0.01 && (!bestPair || dpa > bestPair.dpa)) {
            bestPair = { from, to, dpa };
          }
        }
      }

      if (!bestPair) break;
      curManual[bestPair.from] = (curManual[bestPair.from] ?? 0) - 1;
      if ((curManual[bestPair.from] ?? 0) <= 0) delete curManual[bestPair.from];
      curManual[bestPair.to] = (curManual[bestPair.to] ?? 0) + 1;
      bestDpa = bestPair.dpa;
      bestSlots = bestSlots.map((s, i) =>
        i === idx ? { ...s, manualSubRolls: { ...curManual, spd: fixedSpd } } : s,
      );
    }
  }

  return {
    slots: bestSlots,
    beforeDpa,
    afterDpa: bestDpa,
  };
}
