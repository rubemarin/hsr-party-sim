import { useEffect, useState } from "react";
import { ALL_CHARACTERS } from "../data/characters";
import { LIGHT_CONES } from "../data/lightCones";
import {
  getNanokaCharIcon,
  getNanokaLcIconFallback,
  getNanokaRelicIcon,
} from "../data/nanokaAssets";
import { CAVERN_RELICS, PLANAR_ORNAMENTS } from "../data/relics";
import { ELEMENT_COLORS, PATH_LABELS } from "../engine/constants";
import { maxFreeRollsForSub } from "../engine/stats";
import type { PathType, RelicMains, SubStatKey } from "../types/sim";

const PATH_ORDER: PathType[] = [
  "finality",
  "elation",
  "remembrance",
  "destruction",
  "erudition",
  "hunt",
  "harmony",
  "nihility",
  "preservation",
  "abundance",
];

/* ===== 1. Select Character モーダル（運命別丸アイコングリッド） ===== */
export function CharacterPickerModal({
  open,
  currentCharId,
  currentEidolon,
  usedCharIds,
  onSelect,
  onChangeEidolon,
  onClose,
}: {
  open: boolean;
  currentCharId: string;
  currentEidolon: number;
  usedCharIds: string[];
  onSelect: (charId: string) => void;
  onChangeEidolon: (eidolon: number) => void;
  onClose: () => void;
}) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[86vh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-slate-700 bg-[#2b2d31] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ヘッダー */}
        <div className="border-b border-slate-700/80 px-5 py-3.5">
          <h2 className="text-base font-bold text-white">Select Character</h2>
          <div className="mt-2.5 flex items-center gap-3">
            <label className="text-xs text-slate-300">
              星魂
              <select
                value={currentEidolon}
                onChange={(e) => onChangeEidolon(Number(e.target.value))}
                className="ml-2 rounded border border-slate-600 bg-[#1e1f22] px-3 py-1 text-xs font-bold text-amber-300 focus:border-sky-400 focus:outline-none"
              >
                {[0, 1, 2, 3, 4, 5, 6].map((e) => (
                  <option key={e} value={e}>
                    E{e} ({e}凸)
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {/* 運命別アイコングリッド */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {PATH_ORDER.map((path) => {
            const chars = ALL_CHARACTERS.filter((c) => c.path === path);
            if (chars.length === 0) return null;
            return (
              <div key={path}>
                <div className="mb-2 text-xs font-bold text-slate-300">
                  {PATH_LABELS[path]}
                </div>
                <div className="grid grid-cols-5 gap-3 sm:grid-cols-6">
                  {chars.map((c) => {
                    const icon = getNanokaCharIcon(c.id);
                    const isSelected = c.id === currentCharId;
                    const isUsedOther = !isSelected && usedCharIds.includes(c.id);
                    const elemColor = ELEMENT_COLORS[c.element];
                    return (
                      <button
                        key={c.id}
                        type="button"
                        title={`${c.name} (${PATH_LABELS[c.path]})`}
                        onClick={() => {
                          onSelect(c.id);
                          onClose();
                        }}
                        className={`group relative flex h-14 w-14 items-center justify-center overflow-hidden rounded-full border-2 transition hover:scale-105 ${
                          isSelected
                            ? "ring-2 ring-sky-400 ring-offset-2 ring-offset-[#2b2d31]"
                            : ""
                        } ${isUsedOther ? "opacity-40 hover:opacity-80" : ""}`}
                        style={{
                          borderColor: isSelected ? "#38bdf8" : `${elemColor}88`,
                          backgroundColor: "#181a20",
                        }}
                      >
                        {icon ? (
                          <img
                            src={icon}
                            alt={c.name}
                            loading="lazy"
                            className="h-full w-full scale-110 object-cover object-center"
                          />
                        ) : (
                          <span className="text-xs font-bold text-white">
                            {c.name.slice(0, 2)}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* フッター */}
        <div className="flex justify-end border-t border-slate-700/80 px-5 py-2.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded px-3 py-1 text-xs font-bold tracking-wider text-sky-400 hover:bg-slate-700/60"
          >
            CLOSE
          </button>
        </div>
      </div>
    </div>
  );
}

/* ===== 2. Select Light Cone モーダル（画像カードグリッド） ===== */
export function LightConePickerModal({
  open,
  charPath,
  currentLcId,
  currentSuperimpose,
  onSelect,
  onChangeSuperimpose,
  onClose,
}: {
  open: boolean;
  charPath?: PathType;
  currentLcId: string;
  currentSuperimpose: number;
  onSelect: (lcId: string) => void;
  onChangeSuperimpose: (s: number) => void;
  onClose: () => void;
}) {
  const [showAllPaths, setShowAllPaths] = useState(false);

  if (!open) return null;

  const list =
    showAllPaths || !charPath
      ? LIGHT_CONES
      : LIGHT_CONES.filter((lc) => lc.path === charPath);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[86vh] w-full max-w-xl flex-col overflow-hidden rounded-xl border border-slate-700 bg-[#2b2d31] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="border-b border-slate-700/80 px-5 py-3.5">
          <h2 className="text-base font-bold text-white">Select Light Cone</h2>
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <label className="text-slate-300">
              重畳ランク
              <select
                value={currentSuperimpose}
                onChange={(e) => onChangeSuperimpose(Number(e.target.value))}
                className="ml-2 rounded border border-slate-600 bg-[#1e1f22] px-3 py-1 font-bold text-sky-300 focus:border-sky-400 focus:outline-none"
              >
                {[1, 2, 3, 4, 5].map((s) => (
                  <option key={s} value={s}>
                    S{s}
                  </option>
                ))}
              </select>
            </label>

            {charPath && (
              <label className="flex cursor-pointer items-center gap-1.5 text-slate-300">
                <input
                  type="checkbox"
                  checked={showAllPaths}
                  onChange={(e) => setShowAllPaths(e.target.checked)}
                  className="accent-sky-400"
                />
                <span>他運命も表示</span>
              </label>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
            {list.map((lc) => {
              const icon = getNanokaLcIconFallback(lc.id);
              const isSelected = lc.id === currentLcId;
              return (
                <button
                  key={lc.id}
                  type="button"
                  title={`${lc.name}${lc.notes ? ` — ${lc.notes}` : ""}`}
                  onClick={() => {
                    onSelect(lc.id);
                    onClose();
                  }}
                  className={`group flex flex-col items-center rounded-lg border p-2 transition hover:scale-[1.03] ${
                    isSelected
                      ? "border-sky-400 bg-sky-950/50 ring-1 ring-sky-400"
                      : "border-slate-700/70 bg-[#1e1f22] hover:border-slate-500"
                  }`}
                >
                  <div className="h-24 w-20 overflow-hidden rounded">
                    {icon ? (
                      <img
                        src={icon}
                        alt={lc.name}
                        loading="lazy"
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-slate-800 text-[10px] text-slate-400">
                        LC
                      </div>
                    )}
                  </div>
                  <span className="mt-1.5 line-clamp-2 text-center text-[10px] font-semibold leading-tight text-slate-200">
                    {lc.name}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex justify-end border-t border-slate-700/80 px-5 py-2.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded px-3 py-1 text-xs font-bold tracking-wider text-sky-400 hover:bg-slate-700/60"
          >
            CLOSE
          </button>
        </div>
      </div>
    </div>
  );
}

/* ===== 3. Select Relic モーダル（画像のみ5列グリッド・名前非表示） ===== */
export function RelicPickerModal({
  open,
  kind,
  currentRelicId,
  onSelect,
  onClose,
}: {
  open: boolean;
  kind: "cavern" | "planar";
  currentRelicId: string;
  onSelect: (relicId: string) => void;
  onClose: () => void;
}) {
  if (!open) return null;

  const list = kind === "planar" ? PLANAR_ORNAMENTS : CAVERN_RELICS;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[84vh] w-full max-w-md flex-col overflow-hidden rounded-xl border border-slate-700 bg-[#2b2d31] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="border-b border-slate-700/80 px-5 py-3.5">
          <h2 className="text-base font-bold text-white">
            {kind === "planar" ? "Select Planar Ornament" : "Select Relic"}
          </h2>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          <div className="grid grid-cols-5 gap-3.5">
            {list.map((r) => {
              const icon = getNanokaRelicIcon(r.id);
              const isSelected = r.id === currentRelicId;
              return (
                <button
                  key={r.id}
                  type="button"
                  title={`${r.name}${r.notes ? `\n${r.notes}` : ""}`}
                  onClick={() => {
                    onSelect(r.id);
                    onClose();
                  }}
                  className={`flex h-14 w-14 items-center justify-center overflow-hidden rounded-full border-2 bg-[#1a1c20] transition hover:scale-110 ${
                    isSelected
                      ? "border-sky-400 ring-2 ring-sky-400 ring-offset-2 ring-offset-[#2b2d31]"
                      : "border-slate-700/80 hover:border-slate-400"
                  }`}
                >
                  {icon ? (
                    <img
                      src={icon}
                      alt={r.name}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="text-[11px] font-bold text-slate-300">
                      {r.name.slice(0, 2)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex justify-end border-t border-slate-700/80 px-5 py-2.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded px-3 py-1 text-xs font-bold tracking-wider text-sky-400 hover:bg-slate-700/60"
          >
            CLOSE
          </button>
        </div>
      </div>
    </div>
  );
}

/* ===== 4. Set Relic Sub Status モーダル（Asagi風 3×4 手動ロール入力） ===== */
const SUB_EDIT_FIELDS: { key: SubStatKey; label: string }[] = [
  { key: "atkFlat", label: "ATK" },
  { key: "atkPct", label: "ATK%" },
  { key: "hpFlat", label: "HP" },
  { key: "hpPct", label: "HP%" },
  { key: "defFlat", label: "DEF" },
  { key: "defPct", label: "DEF%" },
  { key: "spd", label: "SPD" },
  { key: "cd", label: "C Dmg" },
  { key: "cr", label: "C Rate" },
  { key: "ehr", label: "HIT" },
  { key: "res", label: "RES" },
  { key: "be", label: "Break" },
];

export function SubStatPickerModal({
  open,
  charName,
  mains,
  maxFreeRolls,
  initialFreeRolls,
  isManual,
  onSave,
  onResetAuto,
  onClose,
}: {
  open: boolean;
  charName: string;
  mains: RelicMains;
  maxFreeRolls: number;
  initialFreeRolls: Partial<Record<SubStatKey, number>>;
  isManual: boolean;
  onSave: (rolls: Partial<Record<SubStatKey, number>>) => void;
  onResetAuto: () => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<Record<SubStatKey, number>>(() => {
    const init = {} as Record<SubStatKey, number>;
    for (const f of SUB_EDIT_FIELDS) init[f.key] = initialFreeRolls[f.key] ?? 0;
    return init;
  });

  useEffect(() => {
    if (!open) return;
    const init = {} as Record<SubStatKey, number>;
    for (const f of SUB_EDIT_FIELDS) init[f.key] = initialFreeRolls[f.key] ?? 0;
    setDraft(init);
  }, [open, initialFreeRolls]);

  if (!open) return null;

  const used = Object.values(draft).reduce((a, b) => a + b, 0);
  const left = maxFreeRolls - used;
  const hasOverCap = SUB_EDIT_FIELDS.some(({ key }) => (draft[key] ?? 0) > maxFreeRollsForSub(key, mains));
  const isInvalid = left < 0 || hasOverCap;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-xl border border-slate-700 bg-[#2b2d31] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 pt-5 pb-3">
          <h2 className="text-lg font-bold text-white">
            Set Relic Sub Status{" "}
            <span className="text-sm font-normal text-slate-400">({charName})</span>
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-slate-200">
            サブステータスの上昇回数を入力してください。（実数値ではなくロール数）
            <br />
            全体で {maxFreeRolls} 回の自由ロールを割り振ることが出来ます。
          </p>
          <div
            className={`mt-2.5 text-sm font-bold ${
              left < 0 ? "text-rose-400" : left === 0 ? "text-emerald-400" : "text-slate-100"
            }`}
          >
            {left} times left
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 px-6 py-3">
          {SUB_EDIT_FIELDS.map(({ key, label }) => {
            const val = draft[key] ?? 0;
            const cap = maxFreeRollsForSub(key, mains);
            const maxAllowed = Math.min(cap, val + Math.max(0, left));
            return (
              <div
                key={key}
                className={`relative rounded-md border px-3 pb-2 pt-3 ${
                  val > cap
                    ? "border-rose-500 bg-rose-950/30"
                    : val > 0
                      ? "border-orange-400/80 bg-[#24262a]"
                      : "border-slate-600/80 bg-[#2b2d31]"
                }`}
              >
                <label className="absolute -top-2 left-2.5 bg-[#2b2d31] px-1 text-[10px] font-semibold text-slate-300">
                  {label} <span className="text-[9px] text-slate-500">/{cap}</span>
                </label>
                <input
                  type="number"
                  min={0}
                  max={maxAllowed}
                  value={val}
                  onChange={(e) => {
                    const raw = Math.floor(Number(e.target.value) || 0);
                    const next = Math.max(0, Math.min(maxAllowed, raw));
                    setDraft((prev) => ({ ...prev, [key]: next }));
                  }}
                  className="w-full bg-transparent text-sm font-semibold text-white focus:outline-none"
                />
              </div>
            );
          })}
        </div>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-700/80 px-6 py-3">
          <button
            type="button"
            onClick={() => {
              onResetAuto();
              onClose();
            }}
            className={`rounded px-2.5 py-1 text-xs font-bold ${
              isManual
                ? "bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30"
                : "text-slate-400 hover:bg-slate-700/60"
            }`}
          >
            自動最適化に戻す
          </button>

          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={isInvalid}
              onClick={() => {
                if (isInvalid) return;
                onSave(draft);
                onClose();
              }}
              className={`rounded px-3 py-1 text-xs font-bold tracking-wider ${
                isInvalid
                  ? "cursor-not-allowed text-slate-500"
                  : "text-sky-400 hover:bg-slate-700/60"
              }`}
            >
              SAVE AND CLOSE
            </button>
            <button
              type="button"
              onClick={() => {
                const zeros = {} as Record<SubStatKey, number>;
                for (const f of SUB_EDIT_FIELDS) zeros[f.key] = 0;
                setDraft(zeros);
              }}
              className="rounded px-3 py-1 text-xs font-bold tracking-wider text-sky-400 hover:bg-slate-700/60"
            >
              RESET
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
