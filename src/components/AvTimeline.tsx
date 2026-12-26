import { Clock, Filter } from "lucide-react";
import { useState } from "react";
import { DAMAGE_CATEGORY_LABELS } from "../engine/constants";
import type { DamageCategory, SimResult } from "../types/sim";

interface Props {
  result: SimResult;
}

export function AvTimeline({ result }: Props) {
  const [slotFilter, setSlotFilter] = useState<number | "all">("all");
  const [onlyDamage, setOnlyDamage] = useState(false);

  const filtered = result.timeline.filter((ev) => {
    if (slotFilter !== "all" && ev.actorSlot !== slotFilter) return false;
    if (onlyDamage && ev.damage <= 0) return false;
    return true;
  });

  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-sky-400" />
          <h3 className="text-sm font-bold text-white">
            AV（行動値）タイムライン（全 {filtered.length} イベント）
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="flex items-center gap-1">
            <Filter className="h-3.5 w-3.5 text-slate-400" />
            <select
              value={slotFilter}
              onChange={(e) =>
                setSlotFilter(e.target.value === "all" ? "all" : Number(e.target.value))
              }
              className="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-200"
            >
              <option value="all">全員表示</option>
              {result.charSummaries.map((c) => (
                <option key={c.slotIndex} value={c.slotIndex}>
                  {c.charName}
                </option>
              ))}
              <option value={-1}>敵行動</option>
            </select>
          </div>

          <label className="flex cursor-pointer items-center gap-1.5 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-slate-300">
            <input
              type="checkbox"
              checked={onlyDamage}
              onChange={(e) => setOnlyDamage(e.target.checked)}
              className="accent-sky-400"
            />
            <span>ダメージありのみ</span>
          </label>
        </div>
      </div>

      <div className="max-h-96 overflow-y-auto rounded-lg border border-slate-800">
        <table className="w-full text-left text-xs">
          <thead className="sticky top-0 bg-slate-950 text-[11px] text-slate-400">
            <tr>
              <th className="px-3 py-2">R</th>
              <th className="px-3 py-2 text-right">AV</th>
              <th className="px-3 py-2">行動者</th>
              <th className="px-3 py-2">アクション</th>
              <th className="px-3 py-2">種別</th>
              <th className="px-3 py-2 text-right">ダメージ</th>
              <th className="px-3 py-2 text-right">SP</th>
              <th className="px-3 py-2 text-center">撃破</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70 bg-slate-950/50">
            {filtered.map((ev, i) => (
              <tr
                key={i}
                className={
                  ev.actorSlot === -1
                    ? "bg-rose-950/20 text-rose-200"
                    : "hover:bg-slate-800/40"
                }
              >
                <td className="px-3 py-1.5 font-mono text-[11px] text-slate-400">
                  {ev.round}R
                </td>
                <td className="px-3 py-1.5 text-right font-mono font-semibold text-sky-300">
                  {ev.av.toFixed(1)}
                </td>
                <td className="px-3 py-1.5 font-semibold text-slate-100">
                  {ev.actorName}
                </td>
                <td className="px-3 py-1.5 text-slate-200">{ev.actionLabel}</td>
                <td className="px-3 py-1.5 text-[11px] text-slate-400">
                  {ev.category === "enemy"
                    ? "敵"
                    : ev.category === "buff"
                      ? "バフ/回復"
                      : DAMAGE_CATEGORY_LABELS[ev.category as DamageCategory] ?? ev.category}
                </td>
                <td className="px-3 py-1.5 text-right font-mono font-bold text-amber-200">
                  {ev.damage > 0 ? ev.damage.toLocaleString() : "-"}
                </td>
                <td className="px-3 py-1.5 text-right font-mono text-slate-300">
                  {ev.spAfter}
                </td>
                <td className="px-3 py-1.5 text-center text-[10px]">
                  {ev.enemyBroken ? (
                    <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-bold text-amber-300">
                      撃破中
                    </span>
                  ) : (
                    <span className="text-slate-600">-</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
