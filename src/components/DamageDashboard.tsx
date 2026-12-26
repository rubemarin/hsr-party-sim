import { AlertTriangle, ExternalLink, Flame, Gauge, ShieldAlert, Zap } from "lucide-react";
import { getCharacterById } from "../data/characters";
import {
  DAMAGE_CATEGORY_LABELS,
  ELEMENT_COLORS,
  SUB_STAT_LABELS,
} from "../engine/constants";
import type { DamageCategory, SimResult, SimSettings, SubStatKey } from "../types/sim";
import { CharacterAvatar } from "./CharacterAvatar";

interface Props {
  result: SimResult;
  settings: SimSettings;
  teamName: string;
  sheetRefDpa?: number;
  asagiUrl?: string;
}

export function DamageDashboard({
  result,
  settings,
  teamName,
  sheetRefDpa,
  asagiUrl,
}: Props) {
  const diffPct =
    sheetRefDpa && sheetRefDpa > 0
      ? ((result.partyDpa - sheetRefDpa) / sheetRefDpa) * 100
      : null;

  return (
    <section className="space-y-4">
      {/* サマリーKPIカード */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-sky-500/40 bg-gradient-to-br from-sky-950/70 to-slate-950 p-4">
          <div className="flex items-center justify-between text-xs text-sky-300">
            <span className="font-semibold">パーティ全体 DPA</span>
            <Flame className="h-4 w-4" />
          </div>
          <div className="mt-1 text-3xl font-black tracking-tight text-white">
            {result.partyDpa.toLocaleString()}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
            <span>総ダメ: {result.totalDamage.toLocaleString()}</span>
            <span>({result.totalAv} AV)</span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="font-semibold">計算条件</span>
            <Gauge className="h-4 w-4 text-indigo-400" />
          </div>
          <div className="mt-1 text-lg font-bold text-slate-100">
            敵{settings.enemyCount}体 / Lv.{settings.enemyLevel}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            敵速度 {settings.enemySpd} / 耐性 {settings.enemyBaseRes}% / 自由{settings.freeRolls}ロール
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="font-semibold">SP収支 & 弱点撃破</span>
            <Zap className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-1 text-lg font-bold text-slate-100">
            +{result.spGenerated} / -{result.spConsumed} SP
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            弱点撃破回数: {result.breakCount}回
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="font-semibold">スプレッドシート参考値</span>
            <ShieldAlert className="h-4 w-4 text-emerald-400" />
          </div>
          {sheetRefDpa ? (
            <>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-xl font-bold text-emerald-300">
                  {sheetRefDpa.toLocaleString()}
                </span>
                {diffPct !== null && (
                  <span
                    className={`text-xs font-semibold ${
                      Math.abs(diffPct) <= 20 ? "text-emerald-400" : "text-amber-400"
                    }`}
                  >
                    ({diffPct >= 0 ? "+" : ""}
                    {diffPct.toFixed(1)}%)
                  </span>
                )}
              </div>
              {asagiUrl && (
                <a
                  href={asagiUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 inline-flex items-center gap-1 text-[11px] text-sky-400 hover:underline"
                >
                  <span>Asagiレポートを開く</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </>
          ) : (
            <div className="mt-2 text-xs text-slate-500">
              {teamName}（カスタム編成）
            </div>
          )}
        </div>
      </div>

      {/* 警告表示 */}
      {result.warnings.length > 0 && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-950/40 p-3 text-xs text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <div className="space-y-0.5">
            {result.warnings.map((w, i) => (
              <div key={i}>{w}</div>
            ))}
          </div>
        </div>
      )}

      {/* キャラ別貢献度 & ダメージ内訳 */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
        <h3 className="mb-3 text-sm font-bold text-white">キャラクター別 DPA・ダメージ内訳</h3>
        <div className="space-y-3">
          {result.charSummaries.map((c) => {
            const color = ELEMENT_COLORS[c.element];
            const breakdownEntries = Object.entries(c.breakdown)
              .filter(([, val]) => (val ?? 0) > 0)
              .sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0));

            const charDef = getCharacterById(c.charId);
            return (
              <div
                key={c.slotIndex}
                className="flex gap-3 rounded-lg border border-slate-800/90 bg-slate-950/70 p-3"
              >
                {charDef && <CharacterAvatar char={charDef} variant="md" />}
                <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: color }}
                    />
                    <span className="text-sm font-bold text-white">{c.charName}</span>
                    <span className="text-[11px] text-slate-400">
                      行動 {c.actionCount}回 / 必殺 {c.ultCount}回
                    </span>
                  </div>
                  <div className="flex items-baseline gap-3">
                    <span className="text-xs font-semibold text-slate-300">
                      {c.sharePct.toFixed(1)}%
                    </span>
                    <span className="text-sm font-black text-sky-300">
                      {c.dpa.toLocaleString()} DPA
                    </span>
                    <span className="text-xs text-slate-400">
                      ({c.totalDamage.toLocaleString()})
                    </span>
                  </div>
                </div>

                {/* 貢献度バー */}
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${Math.min(100, c.sharePct)}%`,
                      backgroundColor: color,
                    }}
                  />
                </div>

                {/* スキル種別チップ */}
                {breakdownEntries.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {breakdownEntries.map(([cat, dmg]) => (
                      <span
                        key={cat}
                        className="rounded bg-slate-900 px-2 py-0.5 text-[10px] text-slate-300"
                      >
                        {DAMAGE_CATEGORY_LABELS[cat as DamageCategory] ?? cat}:{" "}
                        <strong className="text-slate-100">
                          {Math.round(dmg ?? 0).toLocaleString()}
                        </strong>{" "}
                        ({Math.round((dmg ?? 0) / Math.max(1, result.totalAv)).toLocaleString()}/AV)
                      </span>
                    ))}
                  </div>
                )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 戦闘中最終ステータス & 配分サブステ */}
      <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900/70 p-4">
        <h3 className="mb-3 text-sm font-bold text-white">
          戦闘中最終ステータス & 自動配分サブステ（固定{settings.fixedRollsPerStat}×11 + 自由{settings.freeRolls}）
        </h3>
        <table className="w-full min-w-[780px] text-left text-xs">
          <thead>
            <tr className="border-b border-slate-800 text-[11px] text-slate-400">
              <th className="py-2 pr-3">キャラ</th>
              <th className="px-2 py-2 text-right">HP</th>
              <th className="px-2 py-2 text-right">攻撃力</th>
              <th className="px-2 py-2 text-right">防御力</th>
              <th className="px-2 py-2 text-right">速度</th>
              <th className="px-2 py-2 text-right">会心率</th>
              <th className="px-2 py-2 text-right">会心ダメ</th>
              <th className="px-2 py-2 text-right">与ダメ</th>
              <th className="px-2 py-2 text-right">撃破特攻</th>
              <th className="px-2 py-2 text-right">EP効率</th>
              <th className="pl-3 py-2">自由ロール内訳</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {result.charSummaries.map((c) => {
              const s = c.stats;
              const freeEntries = (Object.entries(s.subRolls) as [SubStatKey, number][])
                .map(([k, v]) => [k, k === "spd" ? v : v - settings.fixedRollsPerStat] as const)
                .filter(([, v]) => v > 0)
                .sort((a, b) => b[1] - a[1]);

              return (
                <tr key={c.slotIndex} className="hover:bg-slate-800/30">
                  <td className="py-2 pr-3 font-semibold text-white">{c.charName}</td>
                  <td className="px-2 py-2 text-right text-slate-300">
                    {Math.round(s.hp).toLocaleString()}
                  </td>
                  <td className="px-2 py-2 text-right text-slate-300">
                    {Math.round(s.atk).toLocaleString()}
                  </td>
                  <td className="px-2 py-2 text-right text-slate-300">
                    {Math.round(s.def).toLocaleString()}
                  </td>
                  <td className="px-2 py-2 text-right font-semibold text-sky-300">
                    {s.spd.toFixed(1)}
                  </td>
                  <td className="px-2 py-2 text-right text-amber-200">{s.cr.toFixed(1)}%</td>
                  <td className="px-2 py-2 text-right text-amber-200">{s.cd.toFixed(1)}%</td>
                  <td className="px-2 py-2 text-right text-slate-300">
                    {s.dmgBonus.toFixed(1)}%
                  </td>
                  <td className="px-2 py-2 text-right text-emerald-300">{s.be.toFixed(1)}%</td>
                  <td className="px-2 py-2 text-right text-slate-300">{s.err.toFixed(1)}%</td>
                  <td className="pl-3 py-2 text-[11px] text-slate-400">
                    {freeEntries
                      .map(([k, v]) => `${SUB_STAT_LABELS[k]}×${v}`)
                      .join(", ")}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
