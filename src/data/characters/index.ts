import type { CharacterDef } from "../../types/sim";
import { NANOKA_CHAR_OVERRIDES } from "../nanokaOverrides";
import { ROSTER_A } from "./rosterA";
import { ROSTER_B } from "./rosterB";

const MERGED_CHARACTERS: CharacterDef[] = [...ROSTER_A, ...ROSTER_B].map((c) => {
  const ov = NANOKA_CHAR_OVERRIDES[c.id];
  if (!ov) return c;
  return {
    ...c,
    base: {
      hp: ov.hp,
      atk: ov.atk,
      def: ov.def,
      spd: ov.spd,
      // sp_need < 80 は特殊必殺スタック制（キュレネ24、愉悦キャラ等）のため通常EP上限で上書きしない
      maxEp: ov.maxEp && ov.maxEp >= 80 ? ov.maxEp : c.base.maxEp,
    },
    basic:
      c.basic.category === "basic" && ov.basicParam0 && ov.basicParam0 >= 0.3 && ov.basicParam0 <= 3.0
        ? { ...c.basic, multiplier: ov.basicParam0 }
        : c.basic,
  };
});

export const ALL_CHARACTERS: CharacterDef[] = MERGED_CHARACTERS.sort(
  (a, b) => b.releaseOrder - a.releaseOrder,
);

const CHAR_MAP = new Map<string, CharacterDef>(ALL_CHARACTERS.map((c) => [c.id, c]));

export function getCharacterById(id: string): CharacterDef | undefined {
  return CHAR_MAP.get(id);
}
