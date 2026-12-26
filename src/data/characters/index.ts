import type { CharacterDef } from "../../types/sim";
import { CHAR_DEFAULT_BUILDS } from "../defaultBuilds";
import { EXTRA_CHAR_DEFAULT_BUILDS } from "../defaultBuildsExtra";
import { getCharReleaseRank } from "../nanokaAssets";
import { NANOKA_CHAR_OVERRIDES } from "../nanokaOverrides";
import { ROSTER_A } from "./rosterA";
import { ROSTER_B } from "./rosterB";
import { ROSTER_C } from "./rosterC";

/** nanoka.cc v4.8.51 ステータスボーナス小軌跡（SpeedDelta） */
const TRACE_SPD_MAP: Record<string, number> = {
  dahlia: 5,
  danheng_terravox: 5,
  hyacine: 14,
  fugue: 14,
  firefly: 5,
  the_herta: 5,
  phainon: 5,
  mydei: 5,
  robin_summer: 14,
  cyrene: 9,
  hysilens: 14,
  silverwolf_999: 9,
  feiyin: 5,
  yaoguang: 9,
  aeon_aha: 5,
  aventurine_summer: 9,
  huohuo: 5,
  pearl: 9,
};

const MERGED_CHARACTERS: CharacterDef[] = [...ROSTER_A, ...ROSTER_B, ...ROSTER_C].map((c) => {
  const ov = NANOKA_CHAR_OVERRIDES[c.id];
  const build = CHAR_DEFAULT_BUILDS[c.id] ?? EXTRA_CHAR_DEFAULT_BUILDS[c.id];
  return {
    ...c,
    base: ov
      ? {
          hp: ov.hp,
          atk: ov.atk,
          def: ov.def,
          spd: ov.spd,
          // sp_need < 80 は特殊必殺スタック制（キュレネ24、愉悦キャラ等）のため通常EP上限で上書きしない
          maxEp: ov.maxEp && ov.maxEp >= 80 ? ov.maxEp : c.base.maxEp,
        }
      : c.base,
    traceSpd: TRACE_SPD_MAP[c.id] ?? c.traceSpd,
    targetSpd: build?.targetSpd ?? c.targetSpd,
    defaultMains: build?.mains ?? c.defaultMains,
    basic:
      ov &&
      c.basic.category === "basic" &&
      ov.basicParam0 &&
      ov.basicParam0 >= 0.3 &&
      ov.basicParam0 <= 3.0
        ? { ...c.basic, multiplier: ov.basicParam0 }
        : c.basic,
  };
});

// 実装順（新しいキャラが先頭＝左上）
export const ALL_CHARACTERS: CharacterDef[] = MERGED_CHARACTERS.sort(
  (a, b) => getCharReleaseRank(a.id) - getCharReleaseRank(b.id),
);

const CHAR_MAP = new Map<string, CharacterDef>(ALL_CHARACTERS.map((c) => [c.id, c]));

export function getCharacterById(id: string): CharacterDef | undefined {
  return CHAR_MAP.get(id);
}
