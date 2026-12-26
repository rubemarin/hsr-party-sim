import { Sparkles } from "lucide-react";
import { ALL_CHARACTERS, getCharacterById } from "../data/characters";
import { LIGHT_CONES } from "../data/lightCones";
import { CAVERN_RELICS, PLANAR_ORNAMENTS } from "../data/relics";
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
  FeetMainStat,
  OrbMainStat,
  PartySlotConfig,
  RelicMains,
  RopeMainStat,
} from "../types/sim";

interface Props {
  slots: PartySlotConfig[];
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

export function PartySetup({
  slots,
  onChangeSlot,
  autoOptimizeMains,
  resolvedMainsList,
  onToggleAutoOptimizeMains,
}: Props) {
  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-white">パーティ編成 & 行動AI設定</h2>
          <p className="text-[11px] text-slate-400">
            1枠目がメインアタッカー（サンデー/花火/ルサカ等の単体バフ対象）として計算されます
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

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
        {slots.map((slot, idx) => {
          const char = getCharacterById(slot.charId);
          const elemColor = char ? ELEMENT_COLORS[char.element] : "#94a3b8";
          const samePathLcs = LIGHT_CONES.filter((lc) => !char || lc.path === char.path);
          const otherLcs = LIGHT_CONES.filter((lc) => char && lc.path !== char.path);
          const mains = resolvedMainsList[idx] ?? slot.mains;

          const handleCharChange = (nextCharId: string) => {
            const nextChar = getCharacterById(nextCharId);
            if (!nextChar) return;
            const matchingLc = LIGHT_CONES.find((lc) => lc.path === nextChar.path);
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
              className="flex flex-col gap-2.5 rounded-xl border border-slate-800 bg-slate-950/80 p-3"
              style={{ borderTopColor: elemColor, borderTopWidth: "3px" }}
            >
              {/* スロットヘッダー */}
              <div className="flex items-center justify-between gap-2">
                <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold text-slate-300">
                  {idx === 0 ? "SLOT 1 (MAIN)" : `SLOT ${idx + 1}`}
                </span>
                {char && (
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold">
                    <span
                      className="rounded px-1.5 py-0.5"
                      style={{ backgroundColor: `${elemColor}22`, color: elemColor }}
                    >
                      {ELEMENT_LABELS[char.element]}
                    </span>
                    <span className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-300">
                      {PATH_LABELS[char.path]}
                    </span>
                  </div>
                )}
              </div>

              {/* キャラ & 凸 */}
              <div className="flex gap-1.5">
                <select
                  aria-label={`スロット${idx + 1} キャラクター`}
                  value={slot.charId}
                  onChange={(e) => handleCharChange(e.target.value)}
                  className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs font-semibold text-white focus:border-sky-400 focus:outline-none"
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
                  className="w-16 rounded-lg border border-slate-700 bg-slate-900 px-1.5 py-1.5 text-xs font-bold text-amber-300 focus:border-amber-400 focus:outline-none"
                >
                  {[0, 1, 2, 3, 4, 5, 6].map((e) => (
                    <option key={e} value={e}>
                      {e}凸
                    </option>
                  ))}
                </select>
              </div>

              {/* 光円錐 & 重畳 */}
              <div className="flex gap-1.5">
                <select
                  aria-label={`スロット${idx + 1} 光円錐`}
                  value={slot.lcId}
                  onChange={(e) => onChangeSlot(idx, { ...slot, lcId: e.target.value })}
                  className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-slate-100 focus:border-sky-400 focus:outline-none"
                >
                  <optgroup label="同運命の光円錐">
                    {samePathLcs.map((lc) => (
                      <option key={lc.id} value={lc.id}>
                        {lc.name}
                      </option>
                    ))}
                  </optgroup>
                  {otherLcs.length > 0 && (
                    <optgroup label="他運命の光円錐">
                      {otherLcs.map((lc) => (
                        <option key={lc.id} value={lc.id}>
                          {lc.name} ({PATH_LABELS[lc.path]})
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
                  className="w-16 rounded-lg border border-slate-700 bg-slate-900 px-1.5 py-1.5 text-xs font-semibold text-sky-300 focus:border-sky-400 focus:outline-none"
                >
                  {[1, 2, 3, 4, 5].map((s) => (
                    <option key={s} value={s}>
                      S{s}
                    </option>
                  ))}
                </select>
              </div>

              {/* 遺物 & オーナメント */}
              <div className="grid grid-cols-1 gap-1.5">
                <select
                  aria-label={`スロット${idx + 1} トンネル遺物`}
                  value={slot.relicId}
                  onChange={(e) => onChangeSlot(idx, { ...slot, relicId: e.target.value })}
                  className="w-full rounded-lg border border-slate-800 bg-slate-900/90 px-2 py-1 text-[11px] text-slate-200 focus:border-sky-400 focus:outline-none"
                >
                  {CAVERN_RELICS.map((r) => (
                    <option key={r.id} value={r.id}>
                      遺物: {r.name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label={`スロット${idx + 1} オーナメント`}
                  value={slot.planarId}
                  onChange={(e) => onChangeSlot(idx, { ...slot, planarId: e.target.value })}
                  className="w-full rounded-lg border border-slate-800 bg-slate-900/90 px-2 py-1 text-[11px] text-slate-200 focus:border-sky-400 focus:outline-none"
                >
                  {PLANAR_ORNAMENTS.map((p) => (
                    <option key={p.id} value={p.id}>
                      装飾: {p.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* 行動AI & 目標速度 */}
              <div className="grid grid-cols-2 gap-1.5">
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
                    className="w-full rounded border border-slate-800 bg-slate-900 px-1.5 py-1 text-[11px] text-slate-200"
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
                    className="w-full rounded border border-slate-800 bg-slate-900 px-2 py-1 text-[11px] text-slate-200"
                  />
                </div>
              </div>

              {/* メインステ4部位 */}
              <div className="grid grid-cols-2 gap-1 border-t border-slate-800/80 pt-2">
                <select
                  disabled={autoOptimizeMains}
                  value={mains.body}
                  onChange={(e) =>
                    onChangeSlot(idx, {
                      ...slot,
                      mains: { ...slot.mains, body: e.target.value as BodyMainStat },
                    })
                  }
                  className="rounded border border-slate-800 bg-slate-900 px-1.5 py-0.5 text-[10px] text-slate-300 disabled:opacity-60"
                  title="胴体メインステ"
                >
                  {Object.entries(BODY_MAIN_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      胴: {v}
                    </option>
                  ))}
                </select>
                <select
                  disabled={autoOptimizeMains}
                  value={mains.feet}
                  onChange={(e) =>
                    onChangeSlot(idx, {
                      ...slot,
                      mains: { ...slot.mains, feet: e.target.value as FeetMainStat },
                    })
                  }
                  className="rounded border border-slate-800 bg-slate-900 px-1.5 py-0.5 text-[10px] text-slate-300 disabled:opacity-60"
                  title="脚部メインステ"
                >
                  {Object.entries(FEET_MAIN_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      脚: {v}
                    </option>
                  ))}
                </select>
                <select
                  disabled={autoOptimizeMains}
                  value={mains.orb}
                  onChange={(e) =>
                    onChangeSlot(idx, {
                      ...slot,
                      mains: { ...slot.mains, orb: e.target.value as OrbMainStat },
                    })
                  }
                  className="rounded border border-slate-800 bg-slate-900 px-1.5 py-0.5 text-[10px] text-slate-300 disabled:opacity-60"
                  title="オーブメインステ"
                >
                  {Object.entries(ORB_MAIN_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      球: {v}
                    </option>
                  ))}
                </select>
                <select
                  disabled={autoOptimizeMains}
                  value={mains.rope}
                  onChange={(e) =>
                    onChangeSlot(idx, {
                      ...slot,
                      mains: { ...slot.mains, rope: e.target.value as RopeMainStat },
                    })
                  }
                  className="rounded border border-slate-800 bg-slate-900 px-1.5 py-0.5 text-[10px] text-slate-300 disabled:opacity-60"
                  title="連結縄メインステ"
                >
                  {Object.entries(ROPE_MAIN_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      縄: {v}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
