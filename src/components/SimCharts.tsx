import { getCharacterById } from "../data/characters";
import type { SimResult } from "../types/sim";
import { CharacterAvatar } from "./CharacterAvatar";

const ACTION_SERIES = [
  { key: "normal" as const, label: "normal", color: "#16a34a" },
  { key: "skill" as const, label: "skill", color: "#ea580c" },
  { key: "ultimate" as const, label: "ultimate", color: "#0284c7" },
  { key: "spNet" as const, label: "sp", color: "#facc15" },
  { key: "fua" as const, label: "follow_up", color: "#c026d3" },
];

const SLOT_ROUND_COLORS = ["#dc2626", "#16a34a", "#0284c7", "#eab308"];

function niceMax(val: number, steps = 4): number {
  if (val <= 0) return steps;
  const rawStep = val / steps;
  const mag = 10 ** Math.floor(Math.log10(rawStep));
  const norm = rawStep / mag;
  const step = norm <= 1 ? mag : norm <= 2 ? 2 * mag : norm <= 5 ? 5 * mag : 10 * mag;
  return Math.ceil(val / step) * step;
}

export function SimCharts({ result }: { result: SimResult }) {
  const chars = result.charSummaries;

  // ===== 1. アクションチャート計算 =====
  const maxActionVal = Math.max(
    4,
    ...chars.flatMap((c) => ACTION_SERIES.map((s) => Math.abs(c.actionCounts[s.key]))),
  );
  const actionYMax = niceMax(maxActionVal, 4);
  const actionTicks = [0, 1, 2, 3, 4].map((i) => Math.round((actionYMax * i) / 4));

  // ===== 2. ラウンドチャート計算 =====
  const maxRound = Math.max(
    1,
    result.totalAv <= 150 ? 0 : Math.ceil((result.totalAv - 150) / 100),
  );
  const rounds = Array.from({ length: maxRound + 1 }, (_, i) => i);
  const roundTotals = rounds.map((r) =>
    chars.reduce((sum, c) => sum + Math.round(c.roundDamages[r] ?? 0), 0),
  );
  const roundYMax = niceMax(Math.max(1000, ...roundTotals), 4);
  const roundTicks = [0, 1, 2, 3, 4].map((i) => Math.round((roundYMax * i) / 4));

  return (
    <div className="space-y-4">
      {/* アクションチャート */}
      <div className="rounded-xl border border-slate-800 bg-[#14171f] p-4">
        <h3 className="mb-3 text-sm font-bold text-white">アクションチャート</h3>

        <div className="relative flex gap-2">
          {/* Y軸目盛り */}
          <div className="flex h-48 w-8 flex-col justify-between pb-1 text-right font-mono text-[10px] text-slate-400">
            {[...actionTicks].reverse().map((t) => (
              <span key={t}>{t}</span>
            ))}
          </div>

          {/* グラフエリア */}
          <div className="relative flex-1">
            {/* 水平グリッド線 */}
            <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">
              {actionTicks.map((t) => (
                <div key={t} className="w-full border-t border-slate-700/70" />
              ))}
            </div>

            {/* 4キャラのグループ棒 */}
            <div className="relative grid h-48 grid-cols-4 divide-x divide-slate-800/80 border-b border-l border-r border-slate-700/80">
              {chars.map((c) => (
                <div
                  key={c.slotIndex}
                  className="flex h-full items-end justify-center gap-1 px-2 sm:gap-1.5 sm:px-4"
                >
                  {ACTION_SERIES.map((s) => {
                    const val = c.actionCounts[s.key];
                    const absVal = Math.abs(val);
                    const hPct = actionYMax > 0 ? (absVal / actionYMax) * 100 : 0;
                    const isSp = s.key === "spNet";
                    const barColor = isSp ? (val < 0 ? "#f87171" : "#facc15") : s.color;
                    const labelText = isSp
                      ? val > 0
                        ? `+${val}`
                        : `${val}`
                      : `${val}`;
                    const tooltip = isSp
                      ? `${c.charName} - SP収支: ${val > 0 ? `+${val}` : val} (生成 +${c.actionCounts.spGenerated} / 消費 -${c.actionCounts.spConsumed})`
                      : `${c.charName} - ${s.label}: ${val}回`;
                    return (
                      <div
                        key={s.key}
                        title={tooltip}
                        className="group relative flex h-full w-4 flex-col justify-end sm:w-6"
                      >
                        {absVal > 0 && (
                          <span
                            className={`mb-0.5 text-center font-mono text-[9px] font-bold ${
                              isSp
                                ? val < 0
                                  ? "text-rose-400"
                                  : "text-yellow-300"
                                : "text-slate-200"
                            }`}
                          >
                            {labelText}
                          </span>
                        )}
                        <div
                          className="w-full rounded-t-[2px] transition-all"
                          style={{
                            height: `${Math.max(absVal > 0 ? 3 : 0, hPct)}%`,
                            backgroundColor: barColor,
                          }}
                        />
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>

            {/* X軸：キャラアイコン */}
            <div className="mt-2 grid grid-cols-4">
              {chars.map((c) => {
                const def = getCharacterById(c.charId);
                return (
                  <div key={c.slotIndex} className="flex flex-col items-center gap-1">
                    {def && <CharacterAvatar char={def} variant="sm" />}
                    <span className="max-w-full truncate px-1 text-[10px] text-slate-400">
                      {c.charName}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* 凡例 */}
        <div className="mt-3 flex flex-wrap items-center justify-center gap-4 text-[11px] font-semibold">
          {ACTION_SERIES.map((s) =>
            s.key === "spNet" ? (
              <div key={s.key} className="flex items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <span className="inline-block h-2.5 w-2.5 rounded-[2px] bg-[#facc15]" />
                  <span className="text-[#facc15]">sp(+)</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="inline-block h-2.5 w-2.5 rounded-[2px] bg-[#f87171]" />
                  <span className="text-[#f87171]">sp(-)</span>
                </div>
              </div>
            ) : (
              <div key={s.key} className="flex items-center gap-1.5">
                <span
                  className="inline-block h-2.5 w-2.5 rounded-[2px]"
                  style={{ backgroundColor: s.color }}
                />
                <span style={{ color: s.color }}>{s.label}</span>
              </div>
            ),
          )}
        </div>
      </div>

      {/* ラウンドチャート */}
      <div className="rounded-xl border border-slate-800 bg-[#14171f] p-4">
        <h3 className="mb-3 text-sm font-bold text-white">ラウンドチャート</h3>

        <div className="relative flex gap-2">
          {/* Y軸目盛り */}
          <div className="flex h-52 w-16 flex-col justify-between pb-1 text-right font-mono text-[10px] text-slate-400">
            {[...roundTicks].reverse().map((t) => (
              <span key={t}>{t.toLocaleString()}</span>
            ))}
          </div>

          {/* 積み上げ棒グラフエリア */}
          <div className="relative flex-1">
            {/* 水平グリッド線 */}
            <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">
              {roundTicks.map((t) => (
                <div key={t} className="w-full border-t border-slate-700/70" />
              ))}
            </div>

            <div
              className="relative grid h-52 border-b border-l border-r border-slate-700/80 px-2 sm:px-6"
              style={{ gridTemplateColumns: `repeat(${rounds.length}, minmax(0, 1fr))` }}
            >
              {rounds.map((r, rIdx) => {
                const total = roundTotals[rIdx];
                return (
                  <div
                    key={r}
                    className="flex h-full flex-col items-center justify-end px-2 sm:px-5"
                  >
                    {total > 0 && (
                      <div className="mb-1 rounded bg-black/75 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white shadow">
                        {total.toLocaleString()}
                      </div>
                    )}
                    <div
                      className="flex w-full max-w-24 flex-col-reverse overflow-hidden rounded-t-[2px]"
                      style={{
                        height: `${roundYMax > 0 ? (total / roundYMax) * 100 : 0}%`,
                      }}
                    >
                      {chars.map((c, cIdx) => {
                        const dmg = Math.round(c.roundDamages[r] ?? 0);
                        const segPct = total > 0 ? (dmg / total) * 100 : 0;
                        if (dmg <= 0) return null;
                        return (
                          <div
                            key={c.slotIndex}
                            title={`Round ${r} / ${c.charName}: ${dmg.toLocaleString()}`}
                            style={{
                              height: `${segPct}%`,
                              backgroundColor: SLOT_ROUND_COLORS[cIdx % SLOT_ROUND_COLORS.length],
                            }}
                          />
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* X軸：Roundラベル */}
            <div
              className="mt-2 grid px-2 text-center text-[11px] font-semibold text-slate-300 sm:px-6"
              style={{ gridTemplateColumns: `repeat(${rounds.length}, minmax(0, 1fr))` }}
            >
              {rounds.map((r) => (
                <div key={r}>
                  Round {r}{" "}
                  <span className="text-[10px] font-normal text-slate-500">
                    ({r === 0 ? "0-150AV" : `${150 + (r - 1) * 100}-${150 + r * 100}AV`})
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* キャラ色凡例 */}
        <div className="mt-3 flex flex-wrap items-center justify-center gap-4 text-[11px] font-semibold text-slate-300">
          {chars.map((c, idx) => (
            <div key={c.slotIndex} className="flex items-center gap-1.5">
              <span
                className="inline-block h-2.5 w-2.5 rounded-[2px]"
                style={{ backgroundColor: SLOT_ROUND_COLORS[idx % SLOT_ROUND_COLORS.length] }}
              />
              <span>{c.charName}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
