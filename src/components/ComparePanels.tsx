import { Download, ExternalLink, Trash2, Upload } from "lucide-react";
import { useMemo, useState } from "react";
import { getCharacterById } from "../data/characters";
import { getLightConeById, LIGHT_CONES } from "../data/lightCones";
import { getRelicById } from "../data/relics";
import { ELEMENT_COLORS, PATH_LABELS } from "../engine/constants";
import { runSimulation } from "../engine/simulator";
import type { PartySlotConfig, SavedTeam, SimSettings } from "../types/sim";
import { CharacterAvatar } from "./CharacterAvatar";

/* ===== 1. 光円錐比較 ===== */
export function LightConeComparePanel({
  slots,
  settings,
}: {
  slots: PartySlotConfig[];
  settings: SimSettings;
}) {
  const [targetSlot, setTargetSlot] = useState(0);
  const [compareSuperimpose, setCompareSuperimpose] = useState(1);

  const curSlot = slots[targetSlot];
  const curChar = getCharacterById(curSlot.charId);

  const rows = useMemo(() => {
    if (!curChar) return [];
    const baseResult = runSimulation({
      slots,
      settings,
      getChar: getCharacterById,
      getLc: getLightConeById,
      getRelic: getRelicById,
    });
    const baseDpa = baseResult.partyDpa || 1;

    const candidates = LIGHT_CONES.filter((lc) => lc.path === curChar.path);
    return candidates
      .map((lc) => {
        const nextSlots = slots.map((s, i) =>
          i === targetSlot
            ? { ...s, lcId: lc.id, superimpose: lc.rarity === 4 ? 5 : compareSuperimpose }
            : s,
        );
        const res = runSimulation({
          slots: nextSlots,
          settings,
          getChar: getCharacterById,
          getLc: getLightConeById,
          getRelic: getRelicById,
        });
        const charDpa = res.charSummaries[targetSlot]?.dpa ?? 0;
        return {
          lc,
          partyDpa: res.partyDpa,
          charDpa,
          ratio: (res.partyDpa / baseDpa) * 100,
          isCurrent: lc.id === curSlot.lcId,
        };
      })
      .sort((a, b) => b.partyDpa - a.partyDpa);
  }, [slots, settings, targetSlot, compareSuperimpose, curChar, curSlot.lcId]);

  const maxDpa = rows[0]?.partyDpa || 1;

  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-white">光円錐比較（同運命）</h2>
          <p className="text-[11px] text-slate-400">
            対象キャラの光円錐を差し替えた際のパーティ全体DPAを比較します
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <select
            value={targetSlot}
            onChange={(e) => setTargetSlot(Number(e.target.value))}
            className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white"
          >
            {slots.map((s, i) => {
              const c = getCharacterById(s.charId);
              return (
                <option key={i} value={i}>
                  枠{i + 1}: {c?.name ?? s.charId}
                </option>
              );
            })}
          </select>
          <select
            value={compareSuperimpose}
            onChange={(e) => setCompareSuperimpose(Number(e.target.value))}
            className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-sky-300"
          >
            {[1, 2, 3, 4, 5].map((s) => (
              <option key={s} value={s}>
                ★5重畳 S{s}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="space-y-2">
        {rows.map((r) => (
          <div
            key={r.lc.id}
            className={`rounded-lg border p-3 ${
              r.isCurrent
                ? "border-sky-500/70 bg-sky-950/30"
                : "border-slate-800 bg-slate-950/70"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-bold text-white">{r.lc.name}</span>
                <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300">
                  ★{r.lc.rarity} {PATH_LABELS[r.lc.path]}
                </span>
                {r.isCurrent && (
                  <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-bold text-sky-300">
                    装備中
                  </span>
                )}
              </div>
              <div className="flex items-baseline gap-3">
                <span className="text-slate-400">
                  個人: {r.charDpa.toLocaleString()}
                </span>
                <span className="font-black text-sky-300">
                  {r.partyDpa.toLocaleString()} DPA
                </span>
                <span
                  className={`font-bold ${
                    r.ratio >= 100 ? "text-emerald-400" : "text-rose-400"
                  }`}
                >
                  {r.ratio.toFixed(1)}%
                </span>
              </div>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-sky-500 to-indigo-400"
                style={{ width: `${(r.partyDpa / maxDpa) * 100}%` }}
              />
            </div>
            {r.lc.notes && (
              <p className="mt-1.5 text-[11px] text-slate-400">{r.lc.notes}</p>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

/* ===== 2. 星魂（凸）比較 ===== */
export function EidolonComparePanel({
  slots,
  settings,
}: {
  slots: PartySlotConfig[];
  settings: SimSettings;
}) {
  const [targetSlot, setTargetSlot] = useState(0);
  const curChar = getCharacterById(slots[targetSlot].charId);

  const rows = useMemo(() => {
    const list = [0, 1, 2, 3, 4, 5, 6].map((e) => {
      const nextSlots = slots.map((s, i) =>
        i === targetSlot ? { ...s, eidolon: e } : s,
      );
      const res = runSimulation({
        slots: nextSlots,
        settings,
        getChar: getCharacterById,
        getLc: getLightConeById,
        getRelic: getRelicById,
      });
      return {
        eidolon: e,
        partyDpa: res.partyDpa,
        charDpa: res.charSummaries[targetSlot]?.dpa ?? 0,
      };
    });
    const base = list[0]?.partyDpa || 1;
    return list.map((item, idx) => ({
      ...item,
      vsE0: (item.partyDpa / base) * 100,
      vsPrev: idx > 0 ? ((item.partyDpa - list[idx - 1].partyDpa) / (list[idx - 1].partyDpa || 1)) * 100 : 0,
    }));
  }, [slots, settings, targetSlot]);

  const maxDpa = rows[rows.length - 1]?.partyDpa || 1;

  const getNote = (e: number) => {
    if (!curChar?.eidolons) return e === 0 ? "無凸基準" : e === 3 || e === 5 ? "軌跡Lv+2" : "";
    if (e === 0) return "無凸基準";
    if (e === 1) return curChar.eidolons.e1?.note ?? "";
    if (e === 2) return curChar.eidolons.e2?.note ?? "";
    if (e === 3) return "必殺/通常またはスキルLv+2";
    if (e === 4) return curChar.eidolons.e4?.note ?? "";
    if (e === 5) return "スキル/天賦Lv+2";
    if (e === 6) return curChar.eidolons.e6?.note ?? "";
    return "";
  };

  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-white">星魂（凸数 E0〜E6）比較</h2>
          <p className="text-[11px] text-slate-400">
            対象キャラを0凸から6凸まで変化させた際のパーティDPA推移を比較します
          </p>
        </div>
        <select
          value={targetSlot}
          onChange={(e) => setTargetSlot(Number(e.target.value))}
          className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
        >
          {slots.map((s, i) => {
            const c = getCharacterById(s.charId);
            return (
              <option key={i} value={i}>
                枠{i + 1}: {c?.name ?? s.charId}
              </option>
            );
          })}
        </select>
      </div>

      <div className="space-y-2">
        {rows.map((r) => {
          const isCurrent = slots[targetSlot].eidolon === r.eidolon;
          return (
            <div
              key={r.eidolon}
              className={`rounded-lg border p-3 ${
                isCurrent
                  ? "border-amber-500/70 bg-amber-950/25"
                  : "border-slate-800 bg-slate-950/70"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="w-10 font-black text-amber-300">{r.eidolon}凸</span>
                  <span className="text-slate-300">{getNote(r.eidolon)}</span>
                </div>
                <div className="flex items-baseline gap-3">
                  <span className="font-black text-white">
                    {r.partyDpa.toLocaleString()} DPA
                  </span>
                  <span className="font-bold text-emerald-400">
                    {r.vsE0.toFixed(1)}%
                  </span>
                  {r.eidolon > 0 && (
                    <span className="text-[11px] text-sky-300">
                      (前凸比 +{r.vsPrev.toFixed(1)}%)
                    </span>
                  )}
                </div>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-500 to-orange-400"
                  style={{ width: `${(r.partyDpa / maxDpa) * 100}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/* ===== 3. 編成比較ランキング ===== */
export function TeamComparePanel({
  teams,
  settings,
  onLoadTeam,
}: {
  teams: SavedTeam[];
  settings: SimSettings;
  onLoadTeam: (team: SavedTeam) => void;
}) {
  const [sortBy, setSortBy] = useState<"simDpa" | "sheetDpa">("simDpa");

  const ranked = useMemo(() => {
    return teams
      .map((team) => {
        const res = runSimulation({
          slots: team.slots,
          settings,
          getChar: getCharacterById,
          getLc: getLightConeById,
          getRelic: getRelicById,
        });
        return { team, res };
      })
      .sort((a, b) =>
        sortBy === "simDpa"
          ? b.res.partyDpa - a.res.partyDpa
          : (b.team.sheetRefDpa ?? 0) - (a.team.sheetRefDpa ?? 0),
      );
  }, [teams, settings, sortBy]);

  const maxDpa = Math.max(...ranked.map((r) => r.res.partyDpa), 1);

  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-white">
            編成DPA比較ランキング（全 {ranked.length} 編成）
          </h2>
          <p className="text-[11px] text-slate-400">
            裏庭2R（{settings.totalAv}AV / 敵{settings.enemyCount}体）条件でのシミュレーション比較
          </p>
        </div>

        <div className="flex gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => setSortBy("simDpa")}
            className={`rounded-lg px-2.5 py-1 font-semibold ${
              sortBy === "simDpa"
                ? "bg-sky-500 text-slate-950"
                : "border border-slate-700 bg-slate-950 text-slate-300"
            }`}
          >
            Sim DPA順
          </button>
          <button
            type="button"
            onClick={() => setSortBy("sheetDpa")}
            className={`rounded-lg px-2.5 py-1 font-semibold ${
              sortBy === "sheetDpa"
                ? "bg-emerald-500 text-slate-950"
                : "border border-slate-700 bg-slate-950 text-slate-300"
            }`}
          >
            シート参考DPA順
          </button>
        </div>
      </div>

      <div className="space-y-2">
        {ranked.map(({ team, res }, idx) => (
          <div
            key={team.id}
            className="rounded-lg border border-slate-800 bg-slate-950/70 p-3 hover:border-slate-700"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-6 text-center text-xs font-black text-slate-400">
                  #{idx + 1}
                </span>
                <div className="flex -space-x-1.5">
                  {team.slots.map((s, si) => {
                    const c = getCharacterById(s.charId);
                    return c ? <CharacterAvatar key={si} char={c} variant="sm" /> : null;
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => onLoadTeam(team)}
                  className="text-left text-xs font-bold text-white hover:text-sky-400"
                >
                  {team.name}
                </button>
                {team.asagiUrl && (
                  <a
                    href={team.asagiUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-slate-400 hover:text-sky-400"
                    title="Asagiレポート"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>

              <div className="flex items-baseline gap-3 text-xs">
                {team.sheetRefDpa && (
                  <span className="text-[11px] text-emerald-400">
                    シート: {team.sheetRefDpa.toLocaleString()}
                  </span>
                )}
                <span className="font-black text-sky-300">
                  {res.partyDpa.toLocaleString()} DPA
                </span>
              </div>
            </div>

            {/* キャラ比率スタックバー */}
            <div className="mt-2 flex h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
              {res.charSummaries.map((c) => {
                const width = (c.dpa / maxDpa) * 100;
                return (
                  <div
                    key={c.slotIndex}
                    title={`${c.charName}: ${c.dpa.toLocaleString()} DPA (${c.sharePct.toFixed(1)}%)`}
                    style={{
                      width: `${width}%`,
                      backgroundColor: ELEMENT_COLORS[c.element],
                    }}
                  />
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ===== 4. 編成DB（保存済み管理・JSON入出力） ===== */
export function TeamDatabasePanel({
  savedTeams,
  presetTeams,
  onLoadTeam,
  onDeleteTeam,
  onImportTeams,
}: {
  savedTeams: SavedTeam[];
  presetTeams: SavedTeam[];
  onLoadTeam: (team: SavedTeam) => void;
  onDeleteTeam: (id: string) => void;
  onImportTeams: (teams: SavedTeam[]) => void;
}) {
  const handleExport = () => {
    const blob = new Blob([JSON.stringify(savedTeams, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "hsr-party-sim-teams.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (Array.isArray(parsed)) onImportTeams(parsed);
      } catch {
        /* ignore */
      }
    };
    reader.readAsText(file);
  };

  return (
    <section className="space-y-4">
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-white">
            保存済みカスタム編成 ({savedTeams.length}件)
          </h2>
          <div className="flex gap-2 text-xs">
            <button
              type="button"
              onClick={handleExport}
              disabled={savedTeams.length === 0}
              className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-slate-200 hover:bg-slate-800 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              JSON書き出し
            </button>
            <label className="flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-slate-200 hover:bg-slate-800">
              <Upload className="h-3.5 w-3.5" />
              JSON読込
              <input type="file" accept=".json" onChange={handleImport} className="hidden" />
            </label>
          </div>
        </div>

        {savedTeams.length === 0 ? (
          <p className="text-xs text-slate-500">
            まだ保存されたカスタム編成はありません。計算画面の「編成を保存」から登録できます。
          </p>
        ) : (
          <div className="space-y-2">
            {savedTeams.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs"
              >
                <button
                  type="button"
                  onClick={() => onLoadTeam(t)}
                  className="font-semibold text-white hover:text-sky-400"
                >
                  {t.name}
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteTeam(t.id)}
                  className="rounded p-1 text-slate-400 hover:bg-rose-950 hover:text-rose-400"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
        <h2 className="mb-3 text-sm font-bold text-white">
          収録プリセット編成（裏庭2R 全 {presetTeams.length} 編成）
        </h2>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {presetTeams.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onLoadTeam(t)}
              className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 text-left text-xs hover:border-sky-500/60"
            >
              <span className="font-semibold text-slate-100">{t.name}</span>
              {t.sheetRefDpa && (
                <span className="shrink-0 font-mono text-[11px] text-emerald-400">
                  {t.sheetRefDpa.toLocaleString()}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
