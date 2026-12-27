import { ChevronDown, ChevronUp, ImagePlus, Sparkles } from "lucide-react";
import { useRef, useState } from "react";
import { getCharacterById } from "../data/characters";
import { getDefaultBuild } from "../data/defaultBuilds";
import { getLightConeById, LIGHT_CONES } from "../data/lightCones";
import { getRelicById } from "../data/relics";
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
import {
  CharacterPickerModal,
  LightConePickerModal,
  RelicPickerModal,
  SubStatPickerModal,
} from "./PickerModals";

interface Props {
  slots: PartySlotConfig[];
  charSummaries: CharSimSummary[];
  fixedRollsPerStat: number;
  freeRolls: number;
  onChangeSlot: (index: number, next: PartySlotConfig) => void;
  onOptimizeSubstats: () => void;
  subOptToast?: string;
  resolvedMainsList: RelicMains[];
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

type OpenModal =
  | { slot: number; kind: "char" | "lc" | "planar" | "cavern" | "substat" }
  | null;

const KIEN_SEIKON_CHAR_IDS = new Set(["acheron", "danheng_il", "jing_yuan"]);

export function PartySetup({
  slots,
  charSummaries,
  fixedRollsPerStat,
  freeRolls,
  onChangeSlot,
  onOptimizeSubstats,
  subOptToast,
  resolvedMainsList,
}: Props) {
  const [openModal, setOpenModal] = useState<OpenModal>(null);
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

  const handleCharChange = (idx: number, nextCharId: string) => {
    const slot = slots[idx];
    const nextChar = getCharacterById(nextCharId);
    if (!nextChar) return;
    const build = getDefaultBuild(nextCharId);
    const matchingLc = LIGHT_CONES.find((item) => item.path === nextChar.path);
    // Asagi準拠：キャラ変更時に推奨光円錐・推奨遺物・推奨オーナメント・推奨メインステ・推奨サブステ最適化へ自動切替
    onChangeSlot(idx, {
      ...slot,
      charId: nextCharId,
      lcId: build?.lcId ?? (matchingLc ? matchingLc.id : slot.lcId),
      superimpose: build?.superimpose ?? 1,
      relicId: build?.relicId ?? slot.relicId,
      planarId: build?.planarId ?? slot.planarId,
      mains: build?.mains ? { ...build.mains } : { ...nextChar.defaultMains },
      aiPolicy: "auto",
      targetSpdOverride: undefined,
      manualSubRolls: undefined,
    });
  };

  const activeSlot = openModal ? slots[openModal.slot] : null;
  const activeChar = activeSlot ? getCharacterById(activeSlot.charId) : undefined;

  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900/60 p-3 sm:p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-white">パーティ編成</h2>
          <p className="text-[11px] text-slate-400">
            キャラ・光円錐・遺物アイコンをクリックして画像一覧から選択できます（1枠目がメインアタッカー）
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {subOptToast && (
            <span className="text-xs font-semibold text-emerald-400">{subOptToast}</span>
          )}
          <button
            type="button"
            onClick={onOptimizeSubstats}
            title="速度とメインステは固定のまま、残りの自由サブステを実戦DPA最大になるよう配分"
            className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-sky-500 to-indigo-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 shadow-sm transition hover:from-sky-400 hover:to-indigo-400 active:scale-[0.98]"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>サブステ最適化</span>
          </button>
        </div>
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
                      onClick={() => setOpenModal({ slot: idx, kind: "char" })}
                      title="キャラ・星魂を変更"
                      className="block rounded-full transition hover:ring-2 hover:ring-sky-400"
                    >
                      <CharacterAvatar char={char} variant="md" />
                    </button>
                    <button
                      type="button"
                      onClick={() => charFileRefs.current[idx]?.click()}
                      title={`キャラ画像を手動設定 (${char.id}.png / .webp)`}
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
                  onClick={() => setOpenModal({ slot: idx, kind: "char" })}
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

              {/* 奇縁星魂トグル（黄泉 / 丹恒・飲月 / 景元のみ） */}
              {char && KIEN_SEIKON_CHAR_IDS.has(char.id) && (() => {
                const kienOn = slot.kienSeikon !== false;
                return (
                  <button
                    type="button"
                    onClick={() =>
                      onChangeSlot(idx, { ...slot, kienSeikon: !kienOn })
                    }
                    className={`flex w-full items-center justify-between rounded-md border px-2 py-1 text-[10px] font-bold transition ${
                      kienOn
                        ? "border-amber-400/60 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25"
                        : "border-slate-700/80 bg-slate-900/60 text-slate-400 hover:border-slate-600 hover:text-slate-200"
                    }`}
                  >
                    <span>✨ 奇縁星魂</span>
                    <span
                      className={`rounded px-1.5 py-0.2 text-[9px] ${
                        kienOn ? "bg-amber-400 text-slate-950" : "bg-slate-700 text-slate-300"
                      }`}
                    >
                      {kienOn ? "ON" : "OFF"}
                    </span>
                  </button>
                );
              })()}

              {/* ② 光円錐バナー枠 */}
              {lc && (
                <LightConeBanner
                  lc={lc}
                  superimpose={slot.superimpose}
                  onClickSelect={() => setOpenModal({ slot: idx, kind: "lc" })}
                />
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
                        <RelicIcon
                          relic={planar}
                          onClick={() => setOpenModal({ slot: idx, kind: "planar" })}
                        />
                      )}
                      {cavern && (
                        <>
                          <RelicIcon
                            relic={cavern}
                            onClick={() => setOpenModal({ slot: idx, kind: "cavern" })}
                          />
                          <RelicIcon
                            relic={cavern}
                            onClick={() => setOpenModal({ slot: idx, kind: "cavern" })}
                          />
                        </>
                      )}
                    </div>

                    {/* ④ Main Status (胴/脚/珠/縄) */}
                    <div>
                      <div className="mb-1 text-[10px] font-semibold text-slate-400">
                        Main Status
                      </div>
                      <div className="grid grid-cols-2 gap-x-2 gap-y-1.5">
                        <div>
                          <div className="text-[9px] text-slate-400">胴</div>
                          <select
                            value={mains.body}
                            onChange={(e) =>
                              onChangeSlot(idx, {
                                ...slot,
                                mains: { ...slot.mains, body: e.target.value as BodyMainStat },
                              })
                            }
                            className="w-full border-b border-slate-700 bg-[#14171f] py-0.5 text-[11px] font-medium text-white focus:border-sky-400 focus:outline-none"
                          >
                            {Object.entries(BODY_MAIN_LABELS).map(([k, v]) => (
                              <option key={k} value={k} className="bg-slate-900 text-white">
                                {v}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <div className="text-[9px] text-slate-400">脚</div>
                          <select
                            value={mains.feet}
                            onChange={(e) =>
                              onChangeSlot(idx, {
                                ...slot,
                                mains: { ...slot.mains, feet: e.target.value as FeetMainStat },
                              })
                            }
                            className="w-full border-b border-slate-700 bg-[#14171f] py-0.5 text-[11px] font-medium text-white focus:border-sky-400 focus:outline-none"
                          >
                            {Object.entries(FEET_MAIN_LABELS).map(([k, v]) => (
                              <option key={k} value={k} className="bg-slate-900 text-white">
                                {v}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <div className="text-[9px] text-slate-400">珠</div>
                          <select
                            value={mains.orb}
                            onChange={(e) =>
                              onChangeSlot(idx, {
                                ...slot,
                                mains: { ...slot.mains, orb: e.target.value as OrbMainStat },
                              })
                            }
                            className="w-full border-b border-slate-700 bg-[#14171f] py-0.5 text-[11px] font-medium text-white focus:border-sky-400 focus:outline-none"
                          >
                            {Object.entries(ORB_MAIN_LABELS).map(([k, v]) => (
                              <option key={k} value={k} className="bg-slate-900 text-white">
                                {v}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <div className="text-[9px] text-slate-400">縄</div>
                          <select
                            value={mains.rope}
                            onChange={(e) =>
                              onChangeSlot(idx, {
                                ...slot,
                                mains: { ...slot.mains, rope: e.target.value as RopeMainStat },
                              })
                            }
                            className="w-full border-b border-slate-700 bg-[#14171f] py-0.5 text-[11px] font-medium text-white focus:border-sky-400 focus:outline-none"
                          >
                            {Object.entries(ROPE_MAIN_LABELS).map(([k, v]) => (
                              <option key={k} value={k} className="bg-slate-900 text-white">
                                {v}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>

                    {/* ⑤ Sub Status 12マス（タップで手動編集モーダルを開く） */}
                    <div>
                      <div className="mb-1 flex items-center justify-between text-[10px] font-semibold text-slate-400">
                        <span>Sub Status</span>
                        {slot.manualSubRolls ? (
                          <span className="rounded bg-orange-500/20 px-1 py-0.2 text-[9px] text-orange-300">
                            手動
                          </span>
                        ) : (
                          <span className="text-[9px] text-slate-500">タップで変更</span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setOpenModal({ slot: idx, kind: "substat" })}
                        title="クリックしてサブステータスロール数を編集"
                        className="grid w-full grid-cols-3 gap-1 rounded-md p-0.5 text-left transition hover:ring-1 hover:ring-sky-400/70"
                      >
                        {SUB_GRID_ORDER.map(({ key, short }) => {
                          const total = summary?.stats.subRolls[key] ?? 0;
                          const freeAllocated =
                            key === "spd" ? total : Math.max(0, total - fixedRollsPerStat);
                          const highlighted = freeAllocated > 0;
                          return (
                            <div
                              key={key}
                              className={`truncate rounded px-1 py-1 text-center text-[10px] font-semibold ${
                                highlighted
                                  ? "bg-orange-500 text-white shadow-sm"
                                  : "bg-slate-800/90 text-slate-300"
                              }`}
                            >
                              {short} * {freeAllocated}
                            </div>
                          );
                        })}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* ⑥ Speed 表示（戦闘前速度） & 追加設定 */}
              <div className="mt-auto border-t border-slate-800/80 pt-2 text-center">
                <div
                  className="text-xs font-bold text-slate-200"
                  title={
                    summary
                      ? `戦闘前速度: ${summary.stats.preCombatSpd.toFixed(2)} / 戦闘中速度: ${summary.stats.spd.toFixed(2)}`
                      : undefined
                  }
                >
                  Speed {summary ? summary.stats.preCombatSpd.toFixed(2) : "-"}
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
                    {slot.aiPolicy === "auto" && (
                      <div>
                        <label className="mb-0.5 block text-[10px] text-slate-400">
                          スキル優先度 (0〜100 / 空欄=自動)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          step={5}
                          placeholder="自動 (SP0:100 / バフ:90 / 短縮:80 / 主:70 / 副:50 / 耐久:15-30)"
                          value={slot.skillPriority ?? ""}
                          onChange={(e) => {
                            const raw = e.target.value.trim();
                            onChangeSlot(idx, {
                              ...slot,
                              skillPriority: raw === "" ? undefined : Math.max(0, Math.min(100, Number(raw))),
                            });
                          }}
                          className="w-full rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-[11px] text-slate-200"
                        />
                      </div>
                    )}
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

      {/* ビジュアル選択モーダル群（キャラ・光円錐・遺物/オーナメント） */}
      {openModal && activeSlot && (
        <>
          <CharacterPickerModal
            open={openModal.kind === "char"}
            currentCharId={activeSlot.charId}
            currentEidolon={activeSlot.eidolon}
            usedCharIds={slots.map((s) => s.charId)}
            onSelect={(charId) => handleCharChange(openModal.slot, charId)}
            onChangeEidolon={(eidolon) =>
              onChangeSlot(openModal.slot, { ...activeSlot, eidolon })
            }
            onClose={() => setOpenModal(null)}
          />

          <LightConePickerModal
            open={openModal.kind === "lc"}
            charPath={activeChar?.path}
            currentLcId={activeSlot.lcId}
            currentSuperimpose={activeSlot.superimpose}
            onSelect={(lcId) => onChangeSlot(openModal.slot, { ...activeSlot, lcId })}
            onChangeSuperimpose={(superimpose) =>
              onChangeSlot(openModal.slot, { ...activeSlot, superimpose })
            }
            onClose={() => setOpenModal(null)}
          />

          <RelicPickerModal
            open={openModal.kind === "planar" || openModal.kind === "cavern"}
            kind={openModal.kind === "planar" ? "planar" : "cavern"}
            currentRelicId={
              openModal.kind === "planar" ? activeSlot.planarId : activeSlot.relicId
            }
            onSelect={(id) =>
              onChangeSlot(
                openModal.slot,
                openModal.kind === "planar"
                  ? { ...activeSlot, planarId: id }
                  : { ...activeSlot, relicId: id },
              )
            }
            onClose={() => setOpenModal(null)}
          />

          <SubStatPickerModal
            open={openModal.kind === "substat"}
            charName={activeChar?.name ?? activeSlot.charId}
            mains={activeSlot.mains}
            maxFreeRolls={freeRolls}
            isManual={Boolean(activeSlot.manualSubRolls)}
            initialFreeRolls={(() => {
              if (activeSlot.manualSubRolls) return activeSlot.manualSubRolls;
              const sum = charSummaries[openModal.slot];
              const res: Partial<Record<SubStatKey, number>> = {};
              if (sum) {
                for (const { key } of SUB_GRID_ORDER) {
                  const total = sum.stats.subRolls[key] ?? 0;
                  res[key] = key === "spd" ? total : Math.max(0, total - fixedRollsPerStat);
                }
              }
              return res;
            })()}
            onSave={(rolls) =>
              onChangeSlot(openModal.slot, { ...activeSlot, manualSubRolls: rolls })
            }
            onResetAuto={() =>
              onChangeSlot(openModal.slot, { ...activeSlot, manualSubRolls: undefined })
            }
            onClose={() => setOpenModal(null)}
          />
        </>
      )}
    </section>
  );
}
