import { ChevronDown, ChevronUp, ImagePlus, Sparkles } from "lucide-react";
import { useRef, useState } from "react";
import { ALL_CHARACTERS, getCharacterById } from "../data/characters";
import { getLightConeById, LIGHT_CONES } from "../data/lightCones";
import { CAVERN_RELICS, getRelicById, PLANAR_ORNAMENTS } from "../data/relics";
import {
  BODY_MAIN_LABELS,
  ELEMENT_COLORS,
  ELEMENT_LABELS,
  FEET_MAIN_LABELS,
  ORB_MAIN_LABELS,
  PATH_LABELS,
  ROPE_MAIN_LABELS,
} from "../engine/constants";
import type {
  ActionAIPolicy,
  BodyMainStat,
  CharSimSummary,
  FeetMainStat,
  OrbMainStat,
  PartySlotConfig,
  RelicMains,
  RopeMainStat,
  SubStatKey,
} from "../types/sim";
import { CharacterAvatar } from "./CharacterAvatar";
import { LightConeBanner, RelicIcon } from "./MediaSlots";

interface Props {
  slots: PartySlotConfig[];
  charSummaries: CharSimSummary[];
  fixedRollsPerStat: number;
  onChangeSlot: (index: number, next: PartySlotConfig) => void;
  autoOptimizeMains: boolean;
  resolvedMainsList: RelicMains[];
  onToggleAutoOptimizeMains: (next: boolean) => void;
}

const AI_LABELS: Record<ActionAIPolicy, string> = {
  auto: "自動（推奨）",
  alwaysSkill: "スキル優先",
  spPositive: "SP温存",
  buffMaintain: "バフ維持(3T毎)",
  alwaysBasic: "通常優先",
};

const SUB_GRID_ORDER: { key: SubStatKey; short: string }[] = [
  { key: "atkFlat", short: "ATK" },
  { key: "atkPct", short: "ATK%" },
  { key: "hpFlat", short: "HP" },
  { key: "hpPct", short: "HP%" },
  { key: "defFlat", short: "DEF" },
  { key: "defPct", short: "DEF%" },
  { key: "spd", short: "SPD" },
  { key: "cd", short: "C Dmg" },
  { key: "cr", short: "C Rate" },
  { key: "ehr", short: "HIT" },
  { key: "res", short: "RES" },
  { key: "be", short: "Break" },
];

type OpenPicker =
  | { slot: number; kind: "char" | "lc" | "planar" | "cavern" }
  | null;

export function PartySetup({
  slots,
  charSummaries,
  fixedRollsPerStat,
  onChangeSlot,
  autoOptimizeMains,
  resolvedMainsList,
  onToggleAutoOptimizeMains,
}: Props) {
  const [openPicker, setOpenPicker] = useState<OpenPicker>(null);
  const [relicExpanded, setRelicExpanded] = useState<boolean[]>([true, true, true, true]);
  const [extraExpanded, setExtraExpanded] = useState<boolean[]>([false, false, false, false]);
  const charFileRefs = useRef<(HTMLInputElement | null)[]>([null, null, null, null]);

  const handleUploadCharImg = (charId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        localStorage.setItem(`hsr-party-sim:char-img:${charId}`, String(reader.result));
        window.dispatchEvent(new CustomEvent("hsr-char-img-changed", { detail: { charId } }));
      } catch {
        /* ignore */
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900/60 p-3 sm:p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-white">パーティ編成</h2>
          <p className="text-[11px] text-slate-400">
            キャラ・光円錐・遺物アイコンをクリックして変更できます（1枠目がメインアタッカー）
          </p>
        </div>

        <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-200 hover:border-sky-500/60">
          <input
            type="checkbox"
            checked={autoOptimizeMains}
            onChange={(e) => onToggleAutoOptimizeMains(e.target.checked)}
            className="accent-sky-400"
          />
          <Sparkles className="h-3.5 w-3.5 text-sky-400" />
          <span>メインステ自動最適化</span>
        </label>
      </div>

      {/* 横4人（lg以上）、狭い時は2人×2人 */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {slots.map((slot, idx) => {
          const char = getCharacterById(slot.charId);
          const lc = getLightConeById(slot.lcId);
          const cavern = getRelicById(slot.relicId);
          const planar = getRelicById(slot.planarId);
          const summary = charSummaries[idx];
          const mains = resolvedMainsList[idx] ?? slot.mains;
          const elemColor = char ? ELEMENT_COLORS[char.element] : "#94a3b8";

          const samePathLcs = LIGHT_CONES.filter((item) => !char || item.path === char.path);
          const otherLcs = LIGHT_CONES.filter((item) => char && item.path !== char.path);

          const isPicker = (kind: NonNullable<OpenPicker>["kind"]) =>
            openPicker?.slot === idx && openPicker.kind === kind;

          const togglePicker = (kind: NonNullable<OpenPicker>["kind"]) =>
            setOpenPicker((prev) =>
              prev?.slot === idx && prev.kind === kind ? null : { slot: idx, kind },
            );

          const handleCharChange = (nextCharId: string) => {
            const nextChar = getCharacterById(nextCharId);
            if (!nextChar) return;
            const matchingLc = LIGHT_CONES.find((item) => item.path === nextChar.path);
            onChangeSlot(idx, {
              ...slot,
              charId: nextCharId,
              lcId: matchingLc ? matchingLc.id : slot.lcId,
              mains: { ...nextChar.defaultMains },
              aiPolicy: nextChar.defaultAI,
            });
          };

          return (
            <div
              key={idx}
              className="flex flex-col gap-2.5 rounded-xl border border-slate-800/90 bg-[#14171f] p-2.5 shadow-lg sm:p-3"
              style={{ borderTopColor: elemColor, borderTopWidth: "2px" }}
            >
              {/* ① キャラヘッダー（丸アイコン + 名前 (E0)） */}
              <div className="flex items-center gap-2.5">
                {char && (
                  <div className="group relative shrink-0">
                    <button
                      type="button"
                      onClick={() => togglePicker("char")}
                      title="キャラ・星魂を変更"
                      className="block rounded-full transition hover:ring-2 hover:ring-sky-400"
                    >
                      <CharacterAvatar char={char} variant="md" />
                    </button>
                    <button
                      type="button"
                      onClick={() => charFileRefs.current[idx]?.click()}
                      title={`キャラ画像を設定 (${char.id}.png / .webp)`}
                      className="absolute -bottom-1 -right-1 rounded-full bg-slate-950/90 p-0.5 text-sky-300 opacity-0 ring-1 ring-slate-700 transition hover:bg-sky-500 hover:text-slate-950 group-hover:opacity-100"
                    >
                      <ImagePlus className="h-2.5 w-2.5" />
                    </button>
                    <input
                      ref={(el) => {
                        charFileRefs.current[idx] = el;
                      }}
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleUploadCharImg(char.id, e)}
                      className="hidden"
                    />
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => togglePicker("char")}
                  className="min-w-0 flex-1 text-left hover:opacity-85"
                >
                  <div className="truncate text-xs font-bold text-sky-200 sm:text-sm">
                    {char?.name ?? slot.charId}{" "}
                    <span className="font-semibold text-slate-300">(E{slot.eidolon})</span>
                  </div>
                  {char && (
                    <div className="mt-0.5 flex items-center gap-1 text-[10px]">
                      <span style={{ color: elemColor }}>{ELEMENT_LABELS[char.element]}</span>
                      <span className="text-slate-500">/</span>
                      <span className="text-slate-400">{PATH_LABELS[char.path]}</span>
                    </div>
                  )}
                </button>
              </div>

              {/* キャラ選択ドロワー */}
              {isPicker("char") && (
                <div className="space-y-1.5 rounded-lg border border-sky-500/40 bg-slate-950 p-2">
                  <div className="flex gap-1.5">
                    <select
                      aria-label={`スロット${idx + 1} キャラクター`}
                      value={slot.charId}
                      onChange={(e) => handleCharChange(e.target.value)}
                      className="min-w-0 flex-1 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-white"
                    >
                      {ALL_CHARACTERS.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({ELEMENT_LABELS[c.element]}/{PATH_LABELS[c.path]})
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label={`スロット${idx + 1} 星魂`}
                      value={slot.eidolon}
                      onChange={(e) =>
                        onChangeSlot(idx, { ...slot, eidolon: Number(e.target.value) })
                      }
                      className="w-16 rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-xs font-bold text-amber-300"
                    >
                      {[0, 1, 2, 3, 4, 5, 6].map((e) => (
                        <option key={e} value={e}>
                          E{e}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {/* ② 光円錐バナー枠 */}
              {lc && (
                <LightConeBanner
                  lc={lc}
                  superimpose={slot.superimpose}
                  onClickSelect={() => togglePicker("lc")}
                />
              )}

              {/* 光円錐選択ドロワー */}
              {isPicker("lc") && (
                <div className="flex gap-1.5 rounded-lg border border-sky-500/40 bg-slate-950 p-2">
                  <select
                    aria-label={`スロット${idx + 1} 光円錐`}
                    value={slot.lcId}
                    onChange={(e) => onChangeSlot(idx, { ...slot, lcId: e.target.value })}
                    className="min-w-0 flex-1 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-white"
                  >
                    <optgroup label="同運命の光円錐">
                      {samePathLcs.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </optgroup>
                    {otherLcs.length > 0 && (
                      <optgroup label="他運命の光円錐">
                        {otherLcs.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.name} ({PATH_LABELS[item.path]})
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </select>
                  <select
                    aria-label={`スロット${idx + 1} 重畳ランク`}
                    value={slot.superimpose}
                    onChange={(e) =>
                      onChangeSlot(idx, { ...slot, superimpose: Number(e.target.value) })
                    }
                    className="w-14 rounded border border-slate-700 bg-slate-900 px-1 py-1 text-xs font-semibold text-sky-300"
                  >
                    {[1, 2, 3, 4, 5].map((s) => (
                      <option key={s} value={s}>
                        S{s}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* ③ 遺物・オーナメント（画像アイコンのみ・名前非表示） */}
              <div>
                <button
                  type="button"
                  onClick={() =>
                    setRelicExpanded((prev) => prev.map((v, i) => (i === idx ? !v : v)))
                  }
                  className="mb-2 flex w-full items-center justify-between text-[11px] font-semibold text-slate-400 hover:text-slate-200"
                >
                  <span>遺物</span>
                  {relicExpanded[idx] ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </button>

                {relicExpanded[idx] && (
                  <div className="space-y-2.5">
                    {/* オーナメント1個 + トンネル遺物2個（Asagiスタイル） */}
                    <div className="flex items-center justify-around py-1">
                      {planar && (
                        <RelicIcon relic={planar} onClick={() => togglePicker("planar")} />
                      )}
                      {cavern && (
                        <>
                          <RelicIcon relic={cavern} onClick={() => togglePicker("cavern")} />
                          <RelicIcon relic={cavern} onClick={() => togglePicker("cavern")} />
                        </>
                      )}
                    </div>

                    {/* オーナメント選択ドロワー */}
                    {isPicker("planar") && (
                      <div className="rounded-lg border border-sky-500/40 bg-slate-950 p-2">
                        <label className="mb-1 block text-[10px] text-slate-400">
                          次元界オーナメントを変更
                        </label>
                        <select
                          value={slot.planarId}
                          onChange={(e) => {
                            onChangeSlot(idx, { ...slot, planarId: e.target.value });
                            setOpenPicker(null);
                          }}
                          className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-white"
                        >
                          {PLANAR_ORNAMENTS.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {/* トンネル遺物選択ドロワー */}
                    {isPicker("cavern") && (
                      <div className="rounded-lg border border-sky-500/40 bg-slate-950 p-2">
                        <label className="mb-1 block text-[10px] text-slate-400">
                          トンネル遺物を変更
                        </label>
                        <select
                          value={slot.relicId}
                          onChange={(e) => {
                            onChangeSlot(idx, { ...slot, relicId: e.target.value });
                            setOpenPicker(null);
                          }}
                          className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-white"
                        >
                          {CAVERN_RELICS.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {/* ④ Main Status (胴/脚/珠/縄) */}
                    <div>
                      <div className="mb-1 text-[10px] font-semibold text-slate-400">
                        Main Status
                      </div>
                      <div className="grid grid-cols-2 gap-x-2 gap-y-1.5">
                        <div>
                          <div className="text-[9px] text-slate-500">胴</div>
                          <select
                            disabled={autoOptimizeMains}
                            value={mains.body}
                            onChange={(e) =>
                              onChangeSlot(idx, {
                                ...slot,
                                mains: { ...slot.mains, body: e.target.value as BodyMainStat },
                              })
                            }
                            className="w-full border-b border-slate-700 bg-transparent py-0.5 text-[11px] font-medium text-slate-100 focus:border-sky-400 focus:outline-none disabled:opacity-75"
                          >
                            {Object.entries(BODY_MAIN_LABELS).map(([k, v]) => (
                              <option key={k} value={k} className="bg-slate-900">
                                {v}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <div className="text-[9px] text-slate-500">脚</div>
                          <select
                            disabled={autoOptimizeMains}
                            value={mains.feet}
                            onChange={(e) =>
                              onChangeSlot(idx, {
                                ...slot,
                                mains: { ...slot.mains, feet: e.target.value as FeetMainStat },
                              })
                            }
                            className="w-full border-b border-slate-700 bg-transparent py-0.5 text-[11px] font-medium text-slate-100 focus:border-sky-400 focus:outline-none disabled:opacity-75"
                          >
                            {Object.entries(FEET_MAIN_LABELS).map(([k, v]) => (
                              <option key={k} value={k} className="bg-slate-900">
                                {v}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <div className="text-[9px] text-slate-500">珠</div>
                          <select
                            disabled={autoOptimizeMains}
                            value={mains.orb}
                            onChange={(e) =>
                              onChangeSlot(idx, {
                                ...slot,
                                mains: { ...slot.mains, orb: e.target.value as OrbMainStat },
                              })
                            }
                            className="w-full border-b border-slate-700 bg-transparent py-0.5 text-[11px] font-medium text-slate-100 focus:border-sky-400 focus:outline-none disabled:opacity-75"
                          >
                            {Object.entries(ORB_MAIN_LABELS).map(([k, v]) => (
                              <option key={k} value={k} className="bg-slate-900">
                                {v}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <div className="text-[9px] text-slate-500">縄</div>
                          <select
                            disabled={autoOptimizeMains}
                            value={mains.rope}
                            onChange={(e) =>
                              onChangeSlot(idx, {
                                ...slot,
                                mains: { ...slot.mains, rope: e.target.value as RopeMainStat },
                              })
                            }
                            className="w-full border-b border-slate-700 bg-transparent py-0.5 text-[11px] font-medium text-slate-100 focus:border-sky-400 focus:outline-none disabled:opacity-75"
                          >
                            {Object.entries(ROPE_MAIN_LABELS).map(([k, v]) => (
                              <option key={k} value={k} className="bg-slate-900">
                                {v}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>

                    {/* ⑤ Sub Status 12マス（自由ロール振分ありはオレンジハイライト） */}
                    <div>
                      <div className="mb-1 text-[10px] font-semibold text-slate-400">
                        Sub Status
                      </div>
                      <div className="grid grid-cols-3 gap-1">
                        {SUB_GRID_ORDER.map(({ key, short }) => {
                          const total = summary?.stats.subRolls[key] ?? 0;
                          const freeAllocated =
                            key === "spd" ? total : Math.max(0, total - fixedRollsPerStat);
                          const highlighted = freeAllocated > 0;
                          return (
                            <div
                              key={key}
                              title={`合計 ${total} ロール（自由 +${freeAllocated}）`}
                              className={`truncate rounded px-1 py-1 text-center text-[10px] font-semibold ${
                                highlighted
                                  ? "bg-orange-500 text-white shadow-sm"
                                  : "bg-slate-800/90 text-slate-400"
                              }`}
                            >
                              {short} * {freeAllocated}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* ⑥ Speed 表示 & 追加設定 */}
              <div className="mt-auto border-t border-slate-800/80 pt-2 text-center">
                <div className="text-xs font-bold text-slate-200">
                  Speed {summary ? summary.stats.spd.toFixed(2) : "-"}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setExtraExpanded((prev) => prev.map((v, i) => (i === idx ? !v : v)))
                  }
                  className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400 hover:text-sky-300"
                >
                  <span>追加設定</span>
                  {extraExpanded[idx] ? (
                    <ChevronUp className="h-3 w-3" />
                  ) : (
                    <ChevronDown className="h-3 w-3" />
                  )}
                </button>

                {extraExpanded[idx] && (
                  <div className="mt-2 space-y-1.5 rounded-lg border border-slate-800 bg-slate-950/90 p-2 text-left">
                    <div>
                      <label className="mb-0.5 block text-[10px] text-slate-400">行動AI</label>
                      <select
                        value={slot.aiPolicy}
                        onChange={(e) =>
                          onChangeSlot(idx, {
                            ...slot,
                            aiPolicy: e.target.value as ActionAIPolicy,
                          })
                        }
                        className="w-full rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-[11px] text-slate-200"
                      >
                        {Object.entries(AI_LABELS).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-0.5 block text-[10px] text-slate-400">
                        目標速度 (0=自動)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={300}
                        value={slot.targetSpdOverride ?? 0}
                        onChange={(e) =>
                          onChangeSlot(idx, {
                            ...slot,
                            targetSpdOverride: Number(e.target.value) || undefined,
                          })
                        }
                        className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-200"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
