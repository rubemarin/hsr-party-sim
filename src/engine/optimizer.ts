import type {
  CharacterDef,
  LightConeDef,
  PartySlotConfig,
  RelicSetDef,
  SimSettings,
} from "../types/sim";
import { SUB_ROLL_AVG } from "./constants";
import { runSimulation } from "./simulator";

export interface SpeedOptResult {
  slots: PartySlotConfig[];
  beforeDpa: number;
  afterDpa: number;
  changes: { charName: string; beforeSpd: number; afterSpd: number; beforeAct: number; afterAct: number }[];
}

/**
 * 現在のパーティ・総AV条件で、各キャラの速度ロールを探索し、
 * 「行動回数が増えるor変わらないギリギリ」でパーティDPAが最大化する最適速度を算出する。
 */
export function optimizePartySpeeds(params: {
  slots: PartySlotConfig[];
  settings: SimSettings;
  getChar: (id: string) => CharacterDef | undefined;
  getLc: (id: string) => LightConeDef | undefined;
  getRelic: (id: string) => RelicSetDef | undefined;
  /** trueの場合、手動サブステや手動目標速度が設定されたスロットはそのまま維持する */
  respectManual?: boolean;
}): SpeedOptResult {
  const { slots, settings, getChar, getLc, getRelic, respectManual = false } = params;

  const evalSlots = (candidate: PartySlotConfig[]) =>
    runSimulation({ slots: candidate, settings, getChar, getLc, getRelic });

  const initialRes = evalSlots(slots);
  const beforeDpa = initialRes.partyDpa;

  let bestSlots: PartySlotConfig[] = slots.map((s) => ({
    ...s,
    mains: { ...s.mains },
    manualSubRolls: respectManual ? s.manualSubRolls : undefined,
  }));
  let bestRes = evalSlots(bestSlots);

  // 元の入力時点で手動指定があるスロットだけを記録（最適化ループ内で書き込んだ targetSpdOverride で自分をスキップしないようにする）
  const lockedSlots = slots.map(
    (s) =>
      respectManual &&
      Boolean(s.manualSubRolls || (s.targetSpdOverride && s.targetSpdOverride > 0)),
  );

  // 座標探索（1パスで誰も改善しなくなる＝収束するまで最大6パス実行）
  const maxSpdRoll = Math.min(22, settings.freeRolls);

  for (let pass = 0; pass < 6; pass++) {
    let improvedInPass = false;
    for (let idx = 0; idx < bestSlots.length; idx++) {
      // 手動指定があるスロットは尊重してスキップ
      if (lockedSlots[idx]) {
        continue;
      }

      // まず SPDロール=0 のときの基準戦闘中速度を測る
      const zeroSlots = bestSlots.map((s, i) =>
        i === idx ? { ...s, targetSpdOverride: 1 } : s,
      );
      const zeroRes = evalSlots(zeroSlots);
      const zeroSpd = zeroRes.charSummaries[idx]?.stats.spd ?? 100;

      const prevTarget = bestSlots[idx].targetSpdOverride;
      let localBestTarget = prevTarget;
      let localBestDpa = bestRes.partyDpa;
      let localBestSpdRoll = bestRes.charSummaries[idx]?.stats.subRolls.spd ?? 0;

      for (let r = 0; r <= maxSpdRoll; r++) {
        // rロールちょうどの目標戦闘中速度を指定
        const target = r === 0 ? 1 : Number((zeroSpd + r * SUB_ROLL_AVG.spd - 0.05).toFixed(2));
        const trialSlots = bestSlots.map((s, i) =>
          i === idx ? { ...s, targetSpdOverride: target } : s,
        );
        const trialRes = evalSlots(trialSlots);
        const trialSpdRoll = trialRes.charSummaries[idx]?.stats.subRolls.spd ?? 0;

        // DPAが上回るか、同点ならより少ないSPDロール（ギリギリ）を採用
        if (
          trialRes.partyDpa > localBestDpa ||
          (trialRes.partyDpa === localBestDpa && trialSpdRoll < localBestSpdRoll)
        ) {
          localBestDpa = trialRes.partyDpa;
          localBestTarget = target;
          localBestSpdRoll = trialSpdRoll;
          bestRes = trialRes;
        }
      }

      if (localBestTarget !== prevTarget) {
        improvedInPass = true;
        bestSlots = bestSlots.map((s, i) =>
          i === idx ? { ...s, targetSpdOverride: localBestTarget } : s,
        );
      }
    }
    if (!improvedInPass) break;
  }

  const finalRes = evalSlots(bestSlots);
  const changes = finalRes.charSummaries.map((c, idx) => ({
    charName: c.charName,
    beforeSpd: initialRes.charSummaries[idx]?.stats.preCombatSpd ?? 0,
    afterSpd: c.stats.preCombatSpd,
    beforeAct: initialRes.charSummaries[idx]?.actionCount ?? 0,
    afterAct: c.actionCount,
  }));

  return {
    slots: bestSlots,
    beforeDpa,
    afterDpa: finalRes.partyDpa,
    changes,
  };
}
