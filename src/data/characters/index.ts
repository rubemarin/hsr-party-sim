import type { CharacterDef } from "../../types/sim";
import { ROSTER_A } from "./rosterA";
import { ROSTER_B } from "./rosterB";

export const ALL_CHARACTERS: CharacterDef[] = [...ROSTER_A, ...ROSTER_B].sort(
  (a, b) => b.releaseOrder - a.releaseOrder,
);

const CHAR_MAP = new Map<string, CharacterDef>(ALL_CHARACTERS.map((c) => [c.id, c]));

export function getCharacterById(id: string): CharacterDef | undefined {
  return CHAR_MAP.get(id);
}
